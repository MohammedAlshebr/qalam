/* Qalam — shapes (Insert › Shapes, Text Box), like Microsoft Word.
 *
 * A shape lives in the document as <span class="shape" contenteditable="false" data-shape="…"> placed at the
 * start of its anchor paragraph. Floating shapes ("In Front of Text" — Word's default — and "Behind Text") are
 * positioned absolutely relative to that paragraph, so they move with the text; "In Line with Text" shapes
 * sit in the line like a picture. The look is drawn as SVG from App.shapeDefs; settings are data-* attributes:
 *   data-shape  type (see shape-defs.js)    data-wrap  front | behind | inline
 *   data-fill / data-line  colour or none   data-lw    outline width (px)   data-dash  solid | dot | dash …
 *   data-rot    degrees                     data-flip  h | v | hv            data-adj   yellow-handle values
 *   data-arrows none | end | start | both (lines)   data-valign  top | middle | bottom   data-z  stacking order
 * Text inside a shape is a <span class="shape-text"> (inline content, lines separated by <br>).
 * Drawing, selection handles, moving/resizing/rotating, text editing and the Shape Format commands are here;
 * Word import/export is in io/docx.js. */
(function () {
  'use strict';
  const U = App.util, Sel = App.sel, t = App.t, el = U.el;
  const D = () => App.shapeDefs;
  const E = () => App.editor;
  const L = () => App.layout;
  const DEF_FILL = '#4472C4', DEF_LINE = '#2F528F', DEF_LW = 1.33; // Word: Accent 1 fill, darker outline, 1 pt
  const MIN = 4;
  const zoomOf = () => (L().view === 'web' ? 1 : L().zoom);
  const isMod = (e) => (App.isMac ? e.metaKey : e.ctrlKey);
  const num = (v, d) => (v == null || v === '' || isNaN(+v) ? d : +v);
  const rot2 = (x, y, deg) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
  const DASH = {
    solid: null,
    dot: (w) => `${U.round(w * 0.01, 2)} ${U.round(w * 2, 2)}`,
    sqdot: (w) => `${w} ${w}`,
    dash: (w) => `${w * 4} ${w * 3}`,
    dashdot: (w) => `${w * 4} ${w * 3} ${w} ${w * 3}`,
    longdash: (w) => `${w * 8} ${w * 3}`,
  };
  const THEME = [['#4472C4', '#2F528F'], ['#ED7D31', '#AE5A21'], ['#A5A5A5', '#787878'], ['#FFC000', '#BC8C00'], ['#5B9BD5', '#41719C'], ['#70AD47', '#507E32'], ['#000000', '#000000']];

  /** Lighten (amt > 0) or darken (amt < 0) a #RRGGBB colour. */
  function shade(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)));
    return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  const S = (App.shapes = {
    selected: null,
    editing: null,
    drawType: null,
    ui: null,
    shade, THEME, DEF_FILL, DEF_LINE, DEF_LW,

    init() {
      const docroot = document.getElementById('docroot');
      docroot.addEventListener('mousedown', (e) => S.onMouseDown(e), true);
      docroot.addEventListener('dblclick', (e) => S.onDblClick(e), true);
      document.getElementById('workspace').addEventListener('mousedown', (e) => { if (S.drawType && !e.target.closest('#docroot')) S.cancelDraw(); });
      const upd = U.rafThrottle(() => S.updateUI());
      App.on('layout', upd);
      App.on('zoom', upd);
      App.on('change', upd);
      App.on('selection', () => S.onSelection());
    },

    /* ---------------- model ---------------- */
    defOf: (sh) => D().get(sh.dataset.shape) || D().get('rect'),
    isLine: (sh) => S.defOf(sh).kind === 'line',
    size: (sh) => ({ w: parseFloat(sh.style.width) || 0, h: parseFloat(sh.style.height) || 0 }),
    adj(sh) {
      const d = S.defOf(sh), a = (sh.dataset.adj || '').split(',').map((x) => (x === '' ? NaN : +x));
      return (d.adj || []).map((v, i) => (a[i] != null && !isNaN(a[i]) ? a[i] : v));
    },
    rot: (sh) => num(sh.dataset.rot, 0),
    flips: (sh) => ({ h: /h/.test(sh.dataset.flip || ''), v: /v/.test(sh.dataset.flip || '') }),
    wrap: (sh) => sh.dataset.wrap || 'front',
    all: () => (E().el ? Array.from(E().el.querySelectorAll('.shape')) : []),
    current: () => S.selected || S.editing,
    nextZ() { return S.all().reduce((m, s) => Math.max(m, num(s.dataset.z, 0)), 0) + 1; },
    textOf: (sh) => sh.querySelector(':scope > .shape-text'),

    /* ---------------- drawing the SVG ---------------- */
    render(sh) {
      const def = S.defOf(sh);
      const { w, h } = S.size(sh);
      const fill = sh.dataset.fill || 'none', line = sh.dataset.line || 'none';
      const lw = num(sh.dataset.lw, DEF_LW);
      const fl = S.flips(sh);
      const dashFn = DASH[sh.dataset.dash || 'solid'];
      const dash = dashFn ? dashFn(lw) : '';
      const stroke = line === 'none' ? 'stroke="none"' : `stroke="${line}" stroke-width="${lw}" stroke-linejoin="round"${dash ? ` stroke-dasharray="${dash}" stroke-linecap="${sh.dataset.dash === 'dot' ? 'round' : 'butt'}"` : ''}`;
      let body = '';
      if (def.kind === 'line') {
        const ar = sh.dataset.arrows || def.arrows || 'none';
        const atEnd = /end|both/.test(ar), atStart = /start|both/.test(ar);
        const len = Math.max(7, lw * 4.5), half = Math.max(3.5, lw * 2.4);
        body += `<path d="${S.linePath(def, w, h, atStart ? len * 0.7 : 0, atEnd ? len * 0.7 : 0)}" fill="none" ${stroke}/>`;
        const head = (x, y, d) => { const bx = x - d[0] * len, by = y - d[1] * len, nx = -d[1], ny = d[0]; return `<path d="M${U.round(x, 2)} ${U.round(y, 2)}L${U.round(bx + nx * half, 2)} ${U.round(by + ny * half, 2)}L${U.round(bx - nx * half, 2)} ${U.round(by - ny * half, 2)}Z" fill="${line}" stroke="none"/>`; };
        if (line !== 'none') {
          if (atEnd) body += head(w, h, D().lineEndDir(def, w, h, false));
          if (atStart) body += head(0, 0, D().lineEndDir(def, w, h, true));
        }
      } else {
        for (const p of D().parts(def.id, w, h, S.adj(sh))) {
          const pf = p.fill === 'none' || fill === 'none' ? 'none' : p.fill === 'dark' ? shade(fill, -0.22) : p.fill === 'light' ? shade(fill, 0.25) : fill;
          body += `<path d="${p.d}" fill="${pf}"${p.evenodd ? ' fill-rule="evenodd"' : ''} ${stroke}/>`;
        }
      }
      const tf = fl.h || fl.v ? ` style="transform:scale(${fl.h ? -1 : 1},${fl.v ? -1 : 1})"` : '';
      const svg = `<svg class="shape-svg" xmlns="http://www.w3.org/2000/svg" width="${U.round(w, 2)}" height="${U.round(h, 2)}" overflow="visible" aria-hidden="true"${tf}>${body}</svg>`;
      const tmp = document.createElement('span');
      tmp.innerHTML = svg;
      const old = sh.querySelector(':scope > svg');
      if (old) old.replaceWith(tmp.firstChild); else sh.insertBefore(tmp.firstChild, sh.firstChild);
      const r = S.rot(sh);
      sh.style.transform = r ? `rotate(${U.round(r, 2)}deg)` : '';
      const z = num(sh.dataset.z, 1);
      sh.style.zIndex = S.wrap(sh) === 'behind' ? String(-1000 + z) : S.wrap(sh) === 'inline' ? '' : String(10 + z);
      sh.classList.toggle('sh-shadow', sh.dataset.shadow === '1');
      const tx = S.textOf(sh);
      if (tx) {
        const box = def.text ? def.text(Math.max(1, w), Math.max(1, h), S.adj(sh)) : [0, 0, w, h];
        Object.assign(tx.style, { left: U.round(box[0], 2) + 'px', top: U.round(box[1], 2) + 'px', width: U.round(Math.max(0, box[2] - box[0]), 2) + 'px', height: U.round(Math.max(0, box[3] - box[1]), 2) + 'px' });
      }
    },
    /** Line/connector path with the ends pulled in under arrow heads. */
    linePath(def, w, h, s0, s1) {
      const f = (n) => U.round(n, 2);
      if (def.route === 'elbow') return `M${f(s0)} 0H${f(w / 2)}V${f(h)}H${f(w - s1)}`;
      if (def.route === 'curve') return `M${f(s0)} 0C${f(w / 2)} 0 ${f(w / 2)} ${f(h)} ${f(w - s1)} ${f(h)}`;
      const L2 = Math.hypot(w, h) || 1, ux = w / L2, uy = h / L2;
      return `M${f(ux * s0)} ${f(uy * s0)}L${f(w - ux * s1)} ${f(h - uy * s1)}`;
    },

    /** A new shape element (not yet in the document). */
    build(type, o) {
      o = o || {};
      const def = D().get(type) || D().get('rect');
      const sh = document.createElement('span');
      sh.className = 'shape';
      sh.setAttribute('contenteditable', 'false');
      sh.dataset.shape = def.id;
      sh.dataset.wrap = o.wrap || 'front';
      const tb = def.style === 'textbox', line = def.kind === 'line';
      const outlineOnly = !line && D().parts(def.id, 40, 40, def.adj).every((p) => p.fill === 'none');
      sh.dataset.fill = o.fill || (line || outlineOnly ? 'none' : tb ? '#FFFFFF' : DEF_FILL);
      sh.dataset.line = o.line || (tb ? '#000000' : line || outlineOnly ? DEF_FILL : DEF_LINE);
      sh.dataset.lw = String(o.lw || (tb ? 1 : DEF_LW));
      if (def.adj) sh.dataset.adj = (o.adj || def.adj).join(',');
      if (line && def.arrows && def.arrows !== 'none') sh.dataset.arrows = def.arrows;
      sh.dataset.z = String(o.z || S.nextZ());
      sh.style.width = U.round(o.w || 96, 2) + 'px';
      sh.style.height = U.round(o.h == null ? 96 : o.h, 2) + 'px';
      if (tb || def.callout) S.ensureText(sh);
      S.render(sh);
      return sh;
    },
    ensureText(sh) {
      let tx = S.textOf(sh);
      if (tx) return tx;
      const def = S.defOf(sh), tb = def.style === 'textbox';
      tx = document.createElement('span');
      tx.className = 'shape-text';
      const dark = sh.dataset.fill === 'none' || tb || /^#(F|E|D)/i.test(sh.dataset.fill || '');
      tx.style.color = dark ? '#000000' : '#FFFFFF';
      tx.style.textAlign = tb ? 'start' : 'center';
      tx.style.fontSize = (App.doc.settings.fontSize || 14) + 'pt';
      tx.setAttribute('dir', 'auto');
      if (!sh.dataset.valign) sh.dataset.valign = tb ? 'top' : 'middle';
      tx.appendChild(document.createElement('br'));
      sh.appendChild(tx);
      S.render(sh);
      return tx;
    },

    /* ---------------- geometry in document coordinates ---------------- */
    toDoc: (x, y) => L().toDoc(x, y),
    anchorOf(sh) {
      for (let n = sh.parentNode; n && n !== E().el; n = n.parentNode) if (Sel.isLeafBlock(n)) return n;
      return null;
    },
    /** Top-left of the box the shape is positioned in (its paragraph), in document px. */
    origin(sh) {
      const p = sh.offsetParent && E().el.contains(sh.offsetParent) ? sh.offsetParent : S.anchorOf(sh);
      if (!p) return { x: 0, y: 0 };
      const r = p.getBoundingClientRect(), d = S.toDoc(r.left, r.top);
      return { x: d.x + p.clientLeft, y: d.y + p.clientTop };
    },
    box(sh) {
      const { w, h } = S.size(sh);
      if (S.wrap(sh) === 'inline') {
        const r = sh.getBoundingClientRect(), d = S.toDoc(r.left + r.width / 2, r.top + r.height / 2);
        return { x: d.x - w / 2, y: d.y - h / 2, w, h };
      }
      const o = S.origin(sh);
      return { x: o.x + (parseFloat(sh.style.left) || 0), y: o.y + (parseFloat(sh.style.top) || 0), w, h };
    },
    setBox(sh, b) {
      sh.style.width = U.round(Math.max(0, b.w), 2) + 'px';
      sh.style.height = U.round(Math.max(0, b.h), 2) + 'px';
      if (S.wrap(sh) !== 'inline') {
        const o = S.origin(sh);
        sh.style.left = U.round(b.x - o.x, 2) + 'px';
        sh.style.top = U.round(b.y - o.y, 2) + 'px';
      }
    },
    /** The paragraph a floating shape at height y (document px) should be anchored to. */
    anchorFor(y) {
      let best = null, bestD = Infinity;
      const consider = (b) => {
        const r = b.getBoundingClientRect();
        if (!r.height && !r.width) return;
        const top = S.toDoc(0, r.top).y, bot = S.toDoc(0, r.bottom).y;
        const d = y < top ? top - y : y > bot ? y - bot : 0;
        if (d < bestD - 0.01) { bestD = d; best = b; }
      };
      for (const c of E().el.children) {
        if (c.tagName === 'UL' || c.tagName === 'OL') c.querySelectorAll('li').forEach((li) => { if (Sel.isLeafBlock(li)) consider(li); });
        else if (Sel.isLeafBlock(c)) consider(c);
      }
      return best;
    },
    /** Put a shape into the document so that its box is at b (document px). */
    place(sh, b) {
      const p = S.anchorFor(b.y);
      if (!p) return false;
      p.insertBefore(sh, p.firstChild);
      S.setBox(sh, b);
      return true;
    },
    reanchor(sh) {
      if (S.wrap(sh) === 'inline') return;
      const b = S.box(sh), p = S.anchorFor(b.y);
      if (p && p !== S.anchorOf(sh)) { p.insertBefore(sh, p.firstChild); S.setBox(sh, b); }
    },

    /* ---------------- selection ---------------- */
    select(sh) {
      if (!sh || !sh.isConnected) return;
      if (S.editing) S.exitText(true);
      if (App.images && App.images.selected) App.images.deselect();
      S.selected = sh;
      S.all().forEach((x) => x.classList.toggle('sel', x === sh));
      E().el.focus({ preventScroll: true });
      const r = document.createRange();
      r.selectNode(sh); // a real selection: copy, cut and paste work natively
      Sel.select(r);
      S.updateUI();
      E().updateState();
    },
    deselect(caret) {
      const sh = S.selected;
      if (!sh) return;
      S.selected = null;
      sh.classList.remove('sel');
      if (!S.editing) S.hideUI();
      if (caret && sh.isConnected) { const r = document.createRange(); r.setStartAfter(sh); r.collapse(true); Sel.select(r); }
      E().updateState();
    },
    /** Selection moved elsewhere (click, keyboard): forget the selected shape. */
    onSelection() {
      const sh = S.selected;
      if (!sh) return;
      const r = Sel.get();
      if (!r) return;
      const p = sh.parentNode;
      const exact = p && r.startContainer === p && r.endContainer === p && r.endOffset - r.startOffset === 1 && p.childNodes[r.startOffset] === sh;
      if (!exact) S.deselect();
    },

    /* ---------------- the handles (overlay) ---------------- */
    makeUI() {
      const H = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((k) => el('div', { class: 'sh-h ' + k, 'data-h': k }));
      const ui = el('div', { class: 'shape-ui', hidden: true }, el('div', { class: 'sh-frame' }), el('div', { class: 'sh-rotline' }), H,
        el('div', { class: 'sh-rot', title: t('cmd.shapeRotate') }), el('div', { class: 'sh-end', 'data-end': 'start' }), el('div', { class: 'sh-end', 'data-end': 'end' }), el('div', { class: 'sh-adjs' }));
      document.getElementById('overlay').appendChild(ui);
      return ui;
    },
    updateUI() {
      const sh = S.current();
      if (!sh || !sh.isConnected || !E().el.contains(sh)) { if (S.selected && !S.selected.isConnected) S.selected = null; if (S.editing && !S.editing.isConnected) S.exitText(true); S.hideUI(); return; }
      const ui = S.ui || (S.ui = S.makeUI());
      const b = S.box(sh), line = S.isLine(sh), fl = S.flips(sh);
      ui.hidden = false;
      ui.classList.toggle('line', line);
      ui.classList.toggle('editing', sh === S.editing);
      ui.classList.toggle('inline', S.wrap(sh) === 'inline');
      Object.assign(ui.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', transform: S.rot(sh) ? `rotate(${S.rot(sh)}deg)` : '' });
      ui.style.setProperty('--hs', U.round(10 / zoomOf(), 2) + 'px');
      if (line) {
        const [s, e] = ui.querySelectorAll('.sh-end');
        Object.assign(s.style, { left: (fl.h ? b.w : 0) + 'px', top: (fl.v ? b.h : 0) + 'px' });
        Object.assign(e.style, { left: (fl.h ? 0 : b.w) + 'px', top: (fl.v ? 0 : b.h) + 'px' });
      }
      const adjBox = ui.querySelector('.sh-adjs');
      adjBox.innerHTML = '';
      const def = S.defOf(sh);
      if (!line && def.handles && sh !== S.editing) {
        const a = S.adj(sh);
        def.handles.forEach((hd, i) => {
          let [x, y] = hd.p(b.w, b.h, a);
          if (fl.h) x = b.w - x;
          if (fl.v) y = b.h - y;
          adjBox.appendChild(el('div', { class: 'sh-adj', 'data-i': String(i), style: { left: x + 'px', top: y + 'px' } }));
        });
      }
    },
    hideUI() { if (S.ui) S.ui.hidden = true; },

    /* ---------------- mouse ---------------- */
    onMouseDown(e) {
      if (e.button !== 0) return;
      if (S.drawType) { e.preventDefault(); e.stopPropagation(); S.drawStart(e); return; }
      const t0 = e.target;
      const handle = t0.closest && t0.closest('.sh-h, .sh-rot, .sh-adj, .sh-end');
      if (handle && S.current()) { e.preventDefault(); e.stopPropagation(); S.dragHandle(e, handle); return; }
      const sh = t0.closest && t0.closest('.shape');
      if (sh && E().el.contains(sh)) {
        if (S.editing === sh && t0.closest('.shape-text')) return; // placing the caret in the text being edited
        e.preventDefault();
        e.stopPropagation();
        if (S.selected === sh && t0.closest('.shape-text') && S.textOf(sh) && S.textOf(sh).textContent.trim()) { S.enterText(sh, null, e); return; }
        S.select(sh);
        S.dragMove(e, sh);
        return;
      }
      if (S.editing) S.exitText(true);
      if (S.selected) S.deselect();
    },
    onDblClick(e) {
      const sh = e.target.closest && e.target.closest('.shape');
      if (!sh || !E().el.contains(sh) || S.isLine(sh)) return;
      e.preventDefault();
      e.stopPropagation();
      if (S.editing !== sh) S.enterText(sh, null, e);
    },

    /** Drag the shape itself (after a small threshold). Inline shapes are dropped at the text position. */
    dragMove(e, sh) {
      const start = S.toDoc(e.clientX, e.clientY), b0 = S.box(sh);
      let moved = false;
      const move = (ev) => {
        const p = S.toDoc(ev.clientX, ev.clientY);
        let dx = p.x - start.x, dy = p.y - start.y;
        if (!moved && Math.hypot(dx, dy) * zoomOf() < 4) return;
        if (!moved) { moved = true; App.history.before(); document.body.classList.add('shape-moving'); }
        if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
        if (S.wrap(sh) !== 'inline') { S.setBox(sh, { x: b0.x + dx, y: b0.y + dy, w: b0.w, h: b0.h }); S.updateUI(); }
      };
      const up = (ev) => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        document.body.classList.remove('shape-moving');
        if (!moved) return;
        if (S.wrap(sh) === 'inline') {
          const r = Sel.caretRangeFromPoint(ev.clientX, ev.clientY);
          if (r && E().el.contains(r.startContainer) && !(r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode).closest('.shape')) r.insertNode(sh);
        } else S.reanchor(sh);
        S.finish(sh);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    },

    /** Resize, rotate, adjust or move a line end with a handle. */
    dragHandle(e, handle) {
      const sh = S.current();
      if (!sh) return;
      const b0 = S.box(sh), r0 = S.rot(sh), a0 = S.adj(sh), fl0 = S.flips(sh), def = S.defOf(sh);
      const c0 = { x: b0.x + b0.w / 2, y: b0.y + b0.h / 2 };
      const kind = handle.classList.contains('sh-rot') ? 'rot' : handle.classList.contains('sh-adj') ? 'adj' : handle.classList.contains('sh-end') ? 'end' : 'size';
      const hk = handle.dataset.h || '';
      const hxs = /e/.test(hk) ? 1 : /w/.test(hk) ? -1 : 0, hys = /s/.test(hk) ? 1 : /n/.test(hk) ? -1 : 0;
      App.history.before();
      // line ends in document coordinates
      const p0 = [b0.x + (fl0.h ? b0.w : 0), b0.y + (fl0.v ? b0.h : 0)], p1 = [b0.x + (fl0.h ? 0 : b0.w), b0.y + (fl0.v ? 0 : b0.h)];
      const move = (ev) => {
        const m = S.toDoc(ev.clientX, ev.clientY);
        if (kind === 'rot') {
          let ang = (Math.atan2(m.y - c0.y, m.x - c0.x) * 180) / Math.PI + 90;
          if (ev.shiftKey) ang = Math.round(ang / 15) * 15;
          ang = ((ang % 360) + 360) % 360;
          sh.dataset.rot = String(U.round(ang, 1));
          if (!sh.dataset.rot || ang === 0) delete sh.dataset.rot;
        } else if (kind === 'size') {
          const F = rot2(-hxs * b0.w / 2, -hys * b0.h / 2, r0);
          const Fw = [c0.x + F[0], c0.y + F[1]];
          const v = rot2(m.x - Fw[0], m.y - Fw[1], -r0);
          let w = hxs ? Math.max(MIN, hxs * v[0]) : b0.w, h = hys ? Math.max(MIN, hys * v[1]) : b0.h;
          if (ev.shiftKey && hxs && hys && b0.w && b0.h) { const k = Math.max(w / b0.w, h / b0.h); w = b0.w * k; h = b0.h * k; }
          const off = rot2(hxs * w / 2, hys * h / 2, r0);
          const c = [Fw[0] + off[0], Fw[1] + off[1]];
          S.setBox(sh, { x: c[0] - w / 2, y: c[1] - h / 2, w, h });
        } else if (kind === 'end') {
          const fixed = handle.dataset.end === 'start' ? p1 : p0;
          let q = [m.x, m.y];
          if (ev.shiftKey) { const dx = q[0] - fixed[0], dy = q[1] - fixed[1], L2 = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4); q = [fixed[0] + Math.cos(a) * L2, fixed[1] + Math.sin(a) * L2]; }
          const s = handle.dataset.end === 'start' ? q : fixed, en = handle.dataset.end === 'start' ? fixed : q;
          sh.dataset.flip = (s[0] > en[0] ? 'h' : '') + (s[1] > en[1] ? 'v' : '');
          if (!sh.dataset.flip) delete sh.dataset.flip;
          S.setBox(sh, { x: Math.min(s[0], en[0]), y: Math.min(s[1], en[1]), w: Math.abs(en[0] - s[0]), h: Math.abs(en[1] - s[1]) });
        } else if (kind === 'adj') {
          const i = +handle.dataset.i, hd = def.handles && def.handles[i];
          if (!hd) return;
          const l = rot2(m.x - c0.x, m.y - c0.y, -r0);
          let x = l[0] + b0.w / 2, y = l[1] + b0.h / 2;
          if (fl0.h) x = b0.w - x;
          if (fl0.v) y = b0.h - y;
          sh.dataset.adj = hd.s(b0.w, b0.h, x, y, a0.slice()).join(',');
        }
        S.render(sh);
        S.updateUI();
      };
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        S.finish(sh, kind === 'size' || kind === 'end');
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    },
    /** End of an interactive change: re-anchor, record an undo step, refresh. */
    finish(sh, reanchor) {
      if (reanchor) S.reanchor(sh);
      App.history.commit();
      if (S.wrap(sh) === 'inline') L().schedule();
      App.emit('change');
      if (S.selected === sh) S.select(sh); else S.updateUI();
      E().updateState();
    },

    /* ---------------- Insert › Shapes ---------------- */
    startDraw(type) {
      if (!D().get(type)) return;
      if (E().hfActive) L().exitHF(true);
      if (L().view !== 'print') L().setView('print');
      S.exitText(true);
      S.deselect();
      S.drawType = type;
      S.noteRecent(type);
      document.body.classList.add('shape-drawing');
    },
    cancelDraw() {
      S.drawType = null;
      document.body.classList.remove('shape-drawing');
      const pv = document.querySelector('.sh-preview');
      if (pv) pv.remove();
    },
    noteRecent(type) {
      const rec = App.prefs.get('recentShapes', []).filter((x) => x !== type);
      rec.unshift(type);
      App.prefs.set('recentShapes', rec.slice(0, 12));
    },
    /** Click-and-drag to draw; a simple click inserts the default 2.54 cm shape. */
    drawStart(e) {
      const type = S.drawType, def = D().get(type);
      const start = S.toDoc(e.clientX, e.clientY);
      const line = def.kind === 'line';
      const pv = el('div', { class: 'sh-preview' });
      document.getElementById('overlay').appendChild(pv);
      let cur = { x: start.x, y: start.y };
      const rect = (ev) => {
        let w = cur.x - start.x, h = cur.y - start.y;
        if (ev && ev.shiftKey) {
          if (line) { const L2 = Math.hypot(w, h), a = Math.round(Math.atan2(h, w) / (Math.PI / 4)) * (Math.PI / 4); w = Math.cos(a) * L2; h = Math.sin(a) * L2; }
          else { const k = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * k; h = Math.sign(h || 1) * k; }
        }
        return { x: Math.min(start.x, start.x + w), y: Math.min(start.y, start.y + h), w: Math.abs(w), h: Math.abs(h), fh: w < 0, fv: h < 0 };
      };
      const move = (ev) => {
        const p = S.toDoc(ev.clientX, ev.clientY);
        cur = p;
        const r = rect(ev);
        if (line) {
          const x1 = r.fh ? r.w : 0, y1 = r.fv ? r.h : 0, x2 = r.fh ? 0 : r.w, y2 = r.fv ? 0 : r.h;
          pv.innerHTML = `<svg width="${r.w}" height="${r.h}" overflow="visible"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#4472C4" stroke-width="1.5"/></svg>`;
        } else pv.innerHTML = '';
        Object.assign(pv.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
        pv.classList.toggle('line', line);
      };
      const up = (ev) => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        pv.remove();
        let r = rect(ev);
        if (r.w * zoomOf() < 4 && r.h * zoomOf() < 4) { const [dw, dh] = def.size || (line ? [96, 0] : [96, 96]); r = { x: start.x, y: start.y, w: dw, h: dh }; }
        S.cancelDraw();
        S.insert(type, r);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    },
    /** Insert a shape of a type with its box in document px (undoable). */
    insert(type, r) {
      const def = D().get(type);
      if (!def) return null;
      let sh = null;
      E().change(() => {
        sh = S.build(type, { w: r.w, h: r.h });
        if (r.fh || r.fv) sh.dataset.flip = (r.fh ? 'h' : '') + (r.fv ? 'v' : '');
        if (!S.place(sh, r)) { sh = null; return; }
        S.render(sh);
      });
      if (!sh) return null;
      if (def.style === 'textbox' || def.callout) S.enterText(sh);
      else S.select(sh);
      return sh;
    },

    /* ---------------- text inside a shape ---------------- */
    enterText(sh, ch) {
      if (!sh || S.isLine(sh)) return;
      if (S.selected) { S.selected.classList.remove('sel'); S.selected = null; }
      if (S.editing && S.editing !== sh) S.exitText(true);
      const tx = S.ensureText(sh);
      tx.setAttribute('contenteditable', 'true');
      S.editing = sh;
      sh.classList.add('editing');
      E().shapeText = tx;
      tx.focus({ preventScroll: true });
      const r = document.createRange();
      r.selectNodeContents(tx);
      r.collapse(false);
      if (tx.lastChild && tx.lastChild.nodeName === 'BR') { r.setStartBefore(tx.lastChild); r.collapse(true); }
      Sel.select(r);
      if (ch) E().exec('insertText', ch);
      S.updateUI();
      E().updateState();
    },
    exitText(silent) {
      const sh = S.editing;
      if (!sh) return;
      S.editing = null;
      E().shapeText = null;
      sh.classList.remove('editing');
      const tx = S.textOf(sh);
      if (tx) {
        tx.removeAttribute('contenteditable');
        const def = S.defOf(sh);
        if (!tx.textContent.trim() && !tx.querySelector('img') && def.style !== 'textbox' && !def.callout) tx.remove();
      }
      if (App.history.pending) App.history.commit();
      if (!silent && sh.isConnected) S.select(sh);
      else S.hideUI();
      E().updateState();
    },

    /* ---------------- keyboard ---------------- */
    handleKey(e) {
      if (S.drawType && e.key === 'Escape') { e.preventDefault(); S.cancelDraw(); return true; }
      if (S.editing) {
        if (e.key === 'Escape') { e.preventDefault(); S.exitText(); return true; }
        if (e.key === 'Enter' && !isMod(e) && !e.altKey) { e.preventDefault(); E().exec('insertLineBreak'); return true; }
        return false;
      }
      const sh = S.selected;
      if (!sh || !sh.isConnected) return false;
      const mod = isMod(e);
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); S.remove(sh); return true; }
      if (e.key === 'Escape') { e.preventDefault(); S.deselect(true); return true; }
      if (/^Arrow/.test(e.key) && !mod && S.wrap(sh) !== 'inline') {
        e.preventDefault();
        const step = e.shiftKey ? 10 : e.altKey ? 0.5 : 2;
        const b = S.box(sh);
        if (!App.history.pending) App.history.before();
        S.setBox(sh, { x: b.x + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0), y: b.y + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0), w: b.w, h: b.h });
        App.history.typing();
        S.updateUI();
        App.emit('change');
        return true;
      }
      if (e.key === 'Tab' && !mod) {
        e.preventDefault();
        const list = S.all();
        const i = list.indexOf(sh);
        S.select(list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length]);
        return true;
      }
      if ((e.key === 'Enter' || e.key === 'F2') && !mod) { e.preventDefault(); S.enterText(sh); return true; }
      if (e.key.length === 1 && !mod && !e.ctrlKey && !S.isLine(sh)) { e.preventDefault(); S.enterText(sh, e.key); return true; }
      return false;
    },

    /* ---------------- editing commands ---------------- */
    /** Change the current shape(s) as one undo step. */
    apply(fn) {
      const sh = S.current();
      if (!sh) return;
      App.history.before();
      fn(sh);
      S.render(sh);
      App.history.commit();
      if (S.wrap(sh) === 'inline') L().schedule();
      App.emit('change');
      S.updateUI();
      E().updateState();
    },
    remove(sh) {
      sh = sh || S.current();
      if (!sh) return;
      if (S.editing === sh) S.exitText(true);
      const after = document.createRange();
      after.setStartAfter(sh);
      after.collapse(true);
      E().change(() => { Sel.select(after); sh.remove(); });
      S.selected = null;
      S.hideUI();
      E().updateState();
    },
    setWrap(w) {
      const sh = S.current();
      if (!sh || S.wrap(sh) === w) return;
      const b = S.box(sh);
      S.apply((x) => {
        x.dataset.wrap = w;
        if (w === 'inline') { x.style.removeProperty('left'); x.style.removeProperty('top'); }
        else S.setBox(x, b);
      });
      L().schedule();
    },
    /** Stacking order. how: front | back | forward | backward | frontText | behindText */
    order(how) {
      const sh = S.current();
      if (!sh) return;
      S.apply((x) => {
        if (how === 'frontText') { x.dataset.wrap = 'front'; return; }
        if (how === 'behindText') { x.dataset.wrap = 'behind'; return; }
        const list = S.all().filter((s) => s !== x && S.wrap(s) === S.wrap(x)).map((s) => num(s.dataset.z, 0)).sort((a, b) => a - b);
        const z = num(x.dataset.z, 0);
        if (how === 'front') x.dataset.z = String((list.length ? list[list.length - 1] : 0) + 1);
        else if (how === 'back') x.dataset.z = String((list.length ? list[0] : 2) - 1);
        else if (how === 'forward') { const n = list.find((v) => v >= z); x.dataset.z = String(n == null ? z + 1 : n + 1); }
        else if (how === 'backward') { const n = list.slice().reverse().find((v) => v <= z); x.dataset.z = String(n == null ? z - 1 : n - 1); }
        S.all().forEach((s) => s !== x && S.render(s));
      });
    },
    /** Align relative to the page margins. */
    align(where) {
      const sh = S.current();
      if (!sh || S.wrap(sh) === 'inline') return;
      const g = L().g, b = S.box(sh);
      const page = Math.max(0, Math.floor((b.y + b.h / 2) / g.STEP));
      const x0 = g.ML, y0 = page * g.STEP + g.MT;
      const nb = Object.assign({}, b);
      if (where === 'left') nb.x = x0;
      if (where === 'center') nb.x = x0 + (g.CW - b.w) / 2;
      if (where === 'right') nb.x = x0 + g.CW - b.w;
      if (where === 'top') nb.y = y0;
      if (where === 'middle') nb.y = y0 + (g.CH - b.h) / 2;
      if (where === 'bottom') nb.y = y0 + g.CH - b.h;
      S.apply((x) => { S.setBox(x, nb); S.reanchor(x); });
    },
    rotateBy(deg) { S.apply((x) => { const r = (((S.rot(x) + deg) % 360) + 360) % 360; if (r) x.dataset.rot = String(r); else delete x.dataset.rot; }); },
    flip(axis) { S.apply((x) => { const f = S.flips(x); if (axis === 'h') f.h = !f.h; else f.v = !f.v; const v = (f.h ? 'h' : '') + (f.v ? 'v' : ''); if (v) x.dataset.flip = v; else delete x.dataset.flip; }); },
    setSize(dim, px) {
      const sh = S.current();
      if (!sh || !(px >= 0)) return;
      const b = S.box(sh);
      if (dim === 'w') b.w = px; else b.h = px;
      S.apply((x) => S.setBox(x, b));
    },
    preset(row, col) {
      const [c, dark] = THEME[col] || THEME[0];
      S.apply((x) => {
        const tx = S.textOf(x);
        delete x.dataset.shadow;
        if (row === 0) { x.dataset.fill = c; x.dataset.line = dark; if (tx) tx.style.color = '#FFFFFF'; }
        if (row === 1) { x.dataset.fill = '#FFFFFF'; x.dataset.line = c; if (tx) tx.style.color = '#000000'; }
        if (row === 2) { x.dataset.fill = shade(c, 0.8); x.dataset.line = c; if (tx) tx.style.color = '#000000'; }
        if (row === 3) { x.dataset.fill = c; x.dataset.line = 'none'; x.dataset.shadow = '1'; if (tx) tx.style.color = '#FFFFFF'; }
        if (S.isLine(x)) { x.dataset.line = c; x.dataset.fill = 'none'; }
      });
    },
    /** Paragraph alignment inside a shape's text (called by the align commands). */
    alignText(a) {
      const sh = S.current();
      if (!sh || S.isLine(sh)) return false;
      S.apply((x) => { S.ensureText(x).style.textAlign = a; });
      return true;
    },
    setTextDir(d) {
      const sh = S.current();
      if (!sh || S.isLine(sh)) return false;
      S.apply((x) => { S.ensureText(x).setAttribute('dir', d); });
      return true;
    },

    /* ---------------- clipboard ---------------- */
    /** Paste shapes copied from Qalam next to the selected shape (instead of replacing it). */
    pasteHTML(html) {
      if (!/class="?[^"]*\bshape\b/.test(html) || !/data-shape=/.test(html)) return false;
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const found = Array.from(doc.querySelectorAll('span.shape[data-shape]'));
      if (!found.length) return false;
      const rest = doc.body.cloneNode(true);
      rest.querySelectorAll('span.shape').forEach((n) => n.remove());
      if (rest.textContent.trim() || rest.querySelector('img,table')) return false; // text with shapes: normal paste
      const ref = S.current();
      const caret = Sel.range();
      let last = null;
      E().change(() => {
        found.forEach((src) => {
          const sh = S.rebuild(src);
          if (!sh) return;
          if (ref && ref.isConnected) {
            const b = S.box(ref);
            S.place(sh, { x: b.x + 14, y: b.y + 14, w: b.w, h: b.h });
            sh.dataset.wrap = S.wrap(src) === 'inline' ? 'front' : S.wrap(src);
          } else if (caret) {
            const p = Sel.blockOf(caret.startContainer, caret.startOffset);
            if (!p) return;
            p.insertBefore(sh, p.firstChild);
          } else return;
          sh.dataset.z = String(S.nextZ());
          S.render(sh);
          last = sh;
        });
      });
      if (last) S.select(last);
      return !!last;
    },
    /** A fresh, validated shape element from one found in pasted/loaded HTML. */
    rebuild(src) {
      const type = src.getAttribute('data-shape');
      if (!D().get(type)) return null;
      const color = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toUpperCase() : v === 'none' ? 'none' : null);
      const sh = S.build(type, { w: parseFloat(src.style.width) || 96, h: parseFloat(src.style.height) || 0, z: num(src.getAttribute('data-z'), 1) });
      const fill = color(src.getAttribute('data-fill')), line = color(src.getAttribute('data-line'));
      if (fill) sh.dataset.fill = fill;
      if (line) sh.dataset.line = line;
      const lw = parseFloat(src.getAttribute('data-lw'));
      if (lw > 0 && lw < 100) sh.dataset.lw = String(lw);
      ['wrap', 'dash', 'arrows', 'valign'].forEach((k) => { const v = src.getAttribute('data-' + k); if (v && /^[a-z]{1,10}$/.test(v)) sh.dataset[k] = v; });
      const rot = parseFloat(src.getAttribute('data-rot'));
      if (rot) sh.dataset.rot = String(U.round(rot, 2));
      const flip = src.getAttribute('data-flip');
      if (/^h?v?$/.test(flip || '') && flip) sh.dataset.flip = flip;
      if (src.getAttribute('data-shadow') === '1') sh.dataset.shadow = '1';
      const adj = src.getAttribute('data-adj');
      if (adj && /^-?\d+(,-?\d+)*$/.test(adj)) sh.dataset.adj = adj;
      if (src.style.left) sh.style.left = U.round(parseFloat(src.style.left) || 0, 2) + 'px';
      if (src.style.top) sh.style.top = U.round(parseFloat(src.style.top) || 0, 2) + 'px';
      ['data-vrel', 'data-py'].forEach((a) => { const v = src.getAttribute(a); if (v && /^[-\w.]{1,16}$/.test(v)) sh.setAttribute(a, v); });
      const stx = src.querySelector('.shape-text');
      if (stx) {
        const tx = S.ensureText(sh);
        const frag = App.sanitize.html(stx.innerHTML);
        tx.textContent = '';
        tx.appendChild(E().flatten(frag));
        if (!tx.firstChild) tx.appendChild(document.createElement('br'));
        if (stx.style.color) tx.style.color = stx.style.color;
        if (stx.style.textAlign) tx.style.textAlign = stx.style.textAlign;
        if (stx.style.fontSize) tx.style.fontSize = stx.style.fontSize;
        const d = stx.getAttribute('dir');
        if (d === 'rtl' || d === 'ltr' || d === 'auto') tx.setAttribute('dir', d);
      }
      S.render(sh);
      return sh;
    },

    /** Imported shapes positioned relative to the page: compute their offset from the anchor paragraph. */
    fixImported() {
      const g = L().g;
      if (!g) return;
      E().el.querySelectorAll('.shape[data-vrel]').forEach((sh) => {
        const o = S.origin(sh), py = num(sh.getAttribute('data-py'), 0);
        const page = Math.max(0, Math.floor(o.y / g.STEP));
        const y = page * g.STEP + (sh.getAttribute('data-vrel') === 'margin' ? g.MT : 0) + py;
        sh.style.top = U.round(y - o.y, 2) + 'px';
        sh.removeAttribute('data-vrel');
        sh.removeAttribute('data-py');
      });
    },

    /** Floating shapes with their boxes and rotated bounds, for printing. */
    floating() {
      return S.all().filter((sh) => S.wrap(sh) !== 'inline').map((sh) => {
        const b = S.box(sh), r = S.rot(sh);
        const cs = [[-b.w / 2, -b.h / 2], [b.w / 2, -b.h / 2], [b.w / 2, b.h / 2], [-b.w / 2, b.h / 2]].map(([x, y]) => rot2(x, y, r));
        const ys = cs.map((c) => c[1] + b.y + b.h / 2);
        return { el: sh, box: b, top: Math.min(...ys), bottom: Math.max(...ys), behind: S.wrap(sh) === 'behind' };
      });
    },

    /* ---------------- gallery ---------------- */
    thumb(id) {
      const def = D().get(id);
      let body = '';
      if (def.kind === 'line') {
        const w = 16, h = 16, tf = 'translate(2 18) scale(1 -1)'; // drawn bottom-left → top-right, like Word's gallery
        body = `<path d="${S.linePath(def, w, h, 0, 0)}" transform="${tf}"/>`;
        const ar = def.arrows || 'none';
        const head = (x, y, d) => `<path d="M${x} ${y}l${-d[0] * 4 - d[1] * 2.4} ${-d[1] * 4 + d[0] * 2.4}l${d[1] * 4.8} ${-d[0] * 4.8}Z" fill="currentColor" stroke="none" transform="${tf}"/>`;
        if (/end|both/.test(ar)) body += head(w, h, D().lineEndDir(def, w, h, false));
        if (/start|both/.test(ar)) body += head(0, 0, D().lineEndDir(def, w, h, true));
      } else {
        const [tw, th] = def.thumb || [17, 14];
        D().parts(id, tw, th, def.adj).forEach((p) => { body += `<path d="${p.d}"${p.evenodd ? ' fill-rule="evenodd"' : ''} transform="translate(${(20 - tw) / 2} ${(20 - th) / 2})"/>`; });
      }
      return `<svg class="sg-ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
    },
    /** The Shapes gallery (categories like Word). onPick(type). */
    gallery(onPick) {
      const box = el('div', { class: 'shape-gallery' });
      const ar = App.i18n.lang === 'ar';
      const recent = App.prefs.get('recentShapes', []).filter((id) => D().get(id)).slice(0, 12);
      const sections = (recent.length ? [{ id: 'recent', ar: t('shape.recent'), en: t('shape.recent'), shapes: recent }] : []).concat(D().CATEGORIES);
      sections.forEach((c) => {
        box.appendChild(el('div', { class: 'mhead', text: ar ? c.ar : c.en }));
        const grid = el('div', { class: 'sg-grid' });
        c.shapes.forEach((id) => {
          const name = D().name(id);
          grid.appendChild(el('button', { class: 'sg-item', html: S.thumb(id), title: name, 'aria-label': name, onclick: () => { App.ui.closeAll(); onPick(id); } }));
        });
        box.appendChild(grid);
      });
      return box;
    },
    /** Quick Styles (Shape Styles gallery). */
    stylesPanel() {
      const box = el('div', { class: 'shape-styles' });
      const rows = ['shape.styleFill', 'shape.styleOutline', 'shape.styleLight', 'shape.styleIntense'];
      rows.forEach((label, r) => {
        box.appendChild(el('div', { class: 'mhead', text: t(label) }));
        const grid = el('div', { class: 'ss-grid' });
        THEME.forEach(([c, dark], i) => {
          const fill = r === 0 || r === 3 ? c : r === 1 ? '#FFFFFF' : shade(c, 0.8);
          const line = r === 0 ? dark : r === 3 ? 'transparent' : c;
          const color = r === 0 || r === 3 ? '#FFFFFF' : '#000000';
          grid.appendChild(el('button', { class: 'ss-item' + (r === 3 ? ' shadow' : ''), text: 'Abc', title: t(label), style: { background: fill, borderColor: line, color }, onclick: () => { App.ui.closeAll(); S.preset(r, i); } }));
        });
        box.appendChild(grid);
      });
      return box;
    },
  });

  /* ---------------- commands ---------------- */
  const has = () => !!S.current();
  const hasBox = () => { const s = S.current(); return !!s && !S.isLine(s); };
  App.commands.registerAll({
    shapes: { label: 'cmd.shapes', tip: 'tip.shapes', icon: 'shapes', run: (type) => { if (type) S.startDraw(type); else App.commands.exec('showShapes'); } },
    textBox: { label: 'cmd.textBox', tip: 'tip.textBox', icon: 'textBox', run: () => S.startDraw('textbox') },
    showShapes: { label: 'cmd.shapes', icon: 'shapes', run: () => { App.ribbon.select('insert'); const b = document.querySelector('.rpanel[data-tab="insert"] [data-cmd="shapes"]'); if (b) setTimeout(() => b.click(), 0); } },
    changeShape: { label: 'cmd.changeShape', icon: 'changeShape', enabled: hasBox, run: (type) => { if (type && D().get(type) && D().get(type).kind !== 'line') S.apply((x) => { x.dataset.shape = type; const d = D().get(type); if (d.adj) x.dataset.adj = d.adj.join(','); else delete x.dataset.adj; }); } },
    shapeText: { label: 'cmd.shapeText', icon: 'editText', enabled: hasBox, run: () => S.enterText(S.current()) },
    shapeStyle: { label: 'cmd.shapeStyle', tip: 'tip.shapeStyle', icon: 'quickStyles', enabled: has, run: () => {} },
    shapeFill: { label: 'cmd.shapeFill', tip: 'tip.shapeFill', icon: 'shading', enabled: hasBox, run: (c) => S.apply((x) => { x.dataset.fill = c ? c : 'none'; }) },
    shapeOutline: { label: 'cmd.shapeOutline', tip: 'tip.shapeOutline', icon: 'pen', enabled: has, run: (c) => S.apply((x) => { x.dataset.line = c ? c : 'none'; }) },
    shapeOutlineOpts: { label: 'cmd.shapeOutlineOpts', icon: 'lineWeight', enabled: has, run: () => {} },
    shapeWeight: { label: 'outline.weight', icon: 'lineWeight', enabled: has, run: (pt) => S.apply((x) => { x.dataset.lw = String(U.round(U.ptToPx(+pt || 1), 2)); if (x.dataset.line === 'none') x.dataset.line = DEF_LINE; }) },
    shapeDash: { label: 'outline.dashes', icon: 'lineWeight', enabled: has, run: (d) => S.apply((x) => { if (d === 'solid') delete x.dataset.dash; else x.dataset.dash = d; }) },
    shapeArrows: { label: 'outline.arrows', icon: 'lineWeight', enabled: () => { const s = S.current(); return !!s && S.isLine(s); }, run: (a) => S.apply((x) => { x.dataset.arrows = a; }) },
    shapeEffects: { label: 'cmd.shapeEffects', icon: 'effects', enabled: has, run: () => {} },
    shapeShadow: { label: 'cmd.shapeShadow', icon: 'effects', enabled: has, active: () => { const s = S.current(); return !!s && s.dataset.shadow === '1'; }, run: () => S.apply((x) => { if (x.dataset.shadow === '1') delete x.dataset.shadow; else x.dataset.shadow = '1'; }) },
    shapeVAlign: { label: 'cmd.shapeVAlign', icon: 'valign', enabled: hasBox, run: (v) => { if (v) S.apply((x) => { x.dataset.valign = v; }); } },
    shapeWrap: { label: 'cmd.shapeWrap', tip: 'tip.shapeWrap', icon: 'wrapText', enabled: has, run: (w) => { if (w) S.setWrap(w); } },
    bringForward: { label: 'cmd.bringForward', icon: 'bringForward', enabled: has, run: () => S.order('forward') },
    bringFront: { label: 'cmd.bringFront', icon: 'bringForward', enabled: has, run: () => S.order('front') },
    bringFrontText: { label: 'cmd.bringFrontText', icon: 'bringForward', enabled: has, run: () => S.order('frontText') },
    sendBackward: { label: 'cmd.sendBackward', icon: 'sendBackward', enabled: has, run: () => S.order('backward') },
    sendBack: { label: 'cmd.sendBack', icon: 'sendBackward', enabled: has, run: () => S.order('back') },
    sendBehindText: { label: 'cmd.sendBehindText', icon: 'sendBackward', enabled: has, run: () => S.order('behindText') },
    shapeAlign: { label: 'cmd.shapeAlign', icon: 'alignObj', enabled: has, run: (w) => { if (w) S.align(w); } },
    shapeRotate: { label: 'cmd.shapeRotate', icon: 'rotate', enabled: has, run: () => {} },
    rotateRight: { label: 'cmd.rotateRight', icon: 'rotate', enabled: has, run: () => S.rotateBy(90) },
    rotateLeft: { label: 'cmd.rotateLeft', icon: 'rotate', enabled: has, run: () => S.rotateBy(-90) },
    flipV: { label: 'cmd.flipV', icon: 'rotate', enabled: has, run: () => S.flip('v') },
    flipH: { label: 'cmd.flipH', icon: 'rotate', enabled: has, run: () => S.flip('h') },
    shapeHeight: { label: 'cmd.shapeHeight', icon: 'shapes', enabled: has, value: () => { const s = S.current(); return s ? U.pxToPt(S.size(s).h) : 0; }, run: (pt) => S.setSize('h', U.ptToPx(+pt)) },
    shapeWidth: { label: 'cmd.shapeWidth', icon: 'shapes', enabled: has, value: () => { const s = S.current(); return s ? U.pxToPt(S.size(s).w) : 0; }, run: (pt) => S.setSize('w', U.ptToPx(+pt)) },
    deleteShape: { label: 'cmd.deleteShape', icon: 'trash', enabled: has, run: () => S.remove() },
  });

  // Block-level commands make no sense inside a shape's text (it is a single run of lines)
  const BLOCK_CMDS = new Set(['style', 'bullets', 'numbering', 'indentInc', 'indentDec', 'lineSpacing', 'spaceBefore', 'spaceAfter', 'shading', 'borders', 'sort', 'table', 'insertTable', 'picture', 'pageBreak', 'blankPage', 'hr', 'newComment', 'paragraphDialog', 'shapes', 'textBox', 'editHeader', 'editFooter', 'pageNumber', 'spaceBeforeValue', 'spaceAfterValue', 'indentStart', 'indentEnd']);
  App.commands.guard((id, s) => !(s.shapeText && BLOCK_CMDS.has(id)));
})();

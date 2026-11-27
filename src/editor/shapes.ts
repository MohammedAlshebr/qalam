/* Qalam — shapes (Insert › Shapes, Text Box), like Microsoft Word.
 *
 * A shape lives in the document as <span class="shape" contenteditable="false" data-shape="…"> placed at the
 * start of its anchor paragraph. Floating shapes ("In Front of Text" — Word's default — and "Behind Text") are
 * positioned absolutely relative to that paragraph, so they move with the text; "In Line with Text" shapes
 * sit in the line like a picture. The look is drawn as SVG from App.shapeDefs; settings are data-* attributes:
 *   data-shape  type (see shape-defs.ts)    data-wrap  inline | square | tight | through | topBottom | behind | front
 *   data-fill / data-line  colour or none   data-lw    outline width (px)   data-dash  solid | dot | dash …
 *   data-rot    degrees                     data-flip  h | v | hv            data-adj   yellow-handle values
 *   data-arrows none | end | start | both (lines)   data-valign  top | middle | bottom   data-z  stacking order
 * Text inside a shape is a <span class="shape-text"> (inline content, lines separated by <br>).
 * Drawing, selection handles, moving/resizing/rotating, text editing and the Shape Format commands are here;
 * Word import/export is in io/docx.ts. */
namespace App {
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
  const WRAPS = ['inline', 'square', 'tight', 'through', 'topBottom', 'behind', 'front'];
  const TEXT_WRAPS = new Set(['square', 'tight', 'through', 'topBottom']); // text flows around these
  const THEME = [['#4472C4', '#2F528F'], ['#ED7D31', '#AE5A21'], ['#A5A5A5', '#787878'], ['#FFC000', '#BC8C00'], ['#5B9BD5', '#41719C'], ['#70AD47', '#507E32'], ['#000000', '#000000']];

  /** Lighten (amt > 0) or darken (amt < 0) a #RRGGBB colour. */
  function shade(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)));
    return '#' + ch.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  const S = {
    lo: undefined as HTMLButtonElement,   // Word's Layout Options button (made on first use)
    selected: null,
    editing: null,
    drawType: null,
    ui: null,
    shade, THEME, WRAPS, TEXT_WRAPS, DEF_FILL, DEF_LINE, DEF_LW,

    init() {
      const docroot = document.getElementById('docroot');
      docroot.addEventListener('mousedown', (e) => S.onMouseDown(e), true);
      docroot.addEventListener('dblclick', (e) => S.onDblClick(e), true);
      docroot.addEventListener('touchstart', (e) => S.onTouch(e), { capture: true, passive: false });
      document.getElementById('workspace').addEventListener('mousedown', (e) => { if (S.drawType && !(e.target as HTMLElement).closest('#docroot')) S.cancelDraw(); });
      const upd = U.rafThrottle(() => S.updateUI());
      App.on('layout', upd);
      App.on('zoom', upd);
      App.on('change', upd);
      App.on('selection', () => S.onSelection());
    },

    /* ---------------- model ---------------- */
    defOf: (sh) => D().get(sh.dataset.shape) || D().get('rect'),
    isLine: (sh) => S.defOf(sh).kind === 'line',
    isPicture: (sh) => !!sh && sh.dataset.shape === 'picture',
    isInk: (sh) => !!sh && sh.dataset.shape === 'ink',
    /** Lines, pictures and ink drawings hold no text. */
    noText: (sh) => S.isLine(sh) || S.isPicture(sh) || S.isInk(sh),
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
      if (def.picture && App.pictures) { App.pictures.render(sh); S.place3d(sh); return; }
      if (def.ink && App.ink) { App.ink.render(sh); S.place3d(sh); return; }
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
      S.place3d(sh);
      sh.classList.toggle('sh-shadow', sh.dataset.shadow === '1');
      const tx = S.textOf(sh);
      if (tx) {
        const box = def.text ? def.text(Math.max(1, w), Math.max(1, h), S.adj(sh)) : [0, 0, w, h];
        Object.assign(tx.style, { left: U.round(box[0], 2) + 'px', top: U.round(box[1], 2) + 'px', width: U.round(Math.max(0, box[2] - box[0]), 2) + 'px', height: U.round(Math.max(0, box[3] - box[1]), 2) + 'px' });
      }
    },
    /** Rotation and stacking order. */
    place3d(sh) {
      const r = S.rot(sh);
      sh.style.transform = r ? `rotate(${U.round(r, 2)}deg)` : '';
      const z = num(sh.dataset.z, 1);
      sh.style.zIndex = S.wrap(sh) === 'behind' ? String(-1000 + z) : S.wrap(sh) === 'inline' ? '' : String(10 + z);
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
      if (def.ink) { delete sh.dataset.fill; delete sh.dataset.line; delete sh.dataset.lw; } // its strokes carry their own pens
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
    /** Bounding box of the (possibly rotated) shape, in document px. */
    bounds(sh) {
      const b = S.box(sh), r = S.rot(sh);
      if (!r) return b;
      const cs = [[-b.w / 2, -b.h / 2], [b.w / 2, -b.h / 2], [b.w / 2, b.h / 2], [-b.w / 2, b.h / 2]].map(([x, y]) => rot2(x, y, r));
      const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      return { x: cx + Math.min(...xs), y: cy + Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    },
    /** Areas that text must flow around, in the coordinates of the text column (used by the page layout).
     *  Square/Tight/Through: text on the side with more room ("largest side"); Top and Bottom: none beside. */
    exclusions() {
      const g = L().g;
      if (!g || L().view !== 'print' || !E().el) return [];
      const out = [];
      const fr = document.getElementById('flow').getBoundingClientRect(), o = S.toDoc(fr.left, fr.top); // floats live in the text column box
      for (const sh of S.all()) {
        const wrap = S.wrap(sh);
        if (!TEXT_WRAPS.has(wrap) || sh.closest('td, th') || sh.closest('.shape-text')) continue;
        const b = S.bounds(sh);
        if (!b.w && !b.h) continue;
        const dL = num(sh.dataset.distl, 12), dR = num(sh.dataset.distr, 12), dT = num(sh.dataset.distt, 0), dB = num(sh.dataset.distb, 0);
        const top = b.y - o.y - dT, bottom = b.y + b.h - o.y + dB, left = b.x - o.x - dL, right = b.x + b.w - o.x + dR;
        let side = 'left', w = Infinity;
        if (wrap !== 'topBottom') {
          const roomL = left, roomR = g.CW - right;
          if (Math.max(roomL, roomR) >= 36) { if (roomR >= roomL) w = Math.max(0, right); else { side = 'right'; w = Math.max(0, g.CW - left); } }
        }
        for (let k = Math.max(0, Math.floor(top / g.STEP)); k * g.STEP < bottom && k < 5000; k++) {
          const t0 = Math.max(top, k * g.STEP), t1 = Math.min(bottom, k * g.STEP + g.CH);
          if (t1 - t0 > 0.5) out.push({ side, top: U.round(t0, 2), bottom: U.round(t1, 2), w: w === Infinity ? w : U.round(w, 2) });
        }
      }
      return out.sort((a, b) => a.top - b.top || (a.side < b.side ? -1 : 1));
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
      if (App.pictures && App.pictures.cropping && App.pictures.cropping !== sh) App.pictures.endCrop();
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
    deselect(caret?) {
      const sh = S.selected;
      if (!sh) return;
      if (App.pictures && App.pictures.cropping) App.pictures.endCrop();
      S.selected = null;
      sh.classList.remove('sel');
      if (!S.editing) S.hideUI(); else S.caretState();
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
      S.caretState();
      const ui = S.ui || (S.ui = S.makeUI());
      const b = S.box(sh), line = S.isLine(sh), fl = S.flips(sh);
      ui.hidden = false;
      const cropping = !!App.pictures && App.pictures.cropping === sh;
      ui.classList.toggle('line', line);
      ui.classList.toggle('editing', sh === S.editing);
      ui.classList.toggle('inline', S.wrap(sh) === 'inline');
      ui.classList.toggle('crop', cropping);
      Object.assign(ui.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', transform: S.rot(sh) ? `rotate(${S.rot(sh)}deg)` : '' });
      ui.style.setProperty('--hs', U.round(10 / zoomOf(), 2) + 'px');
      if (line) {
        const [s, e] = ui.querySelectorAll('.sh-end');
        Object.assign(s.style, { left: (fl.h ? b.w : 0) + 'px', top: (fl.v ? b.h : 0) + 'px' });
        Object.assign(e.style, { left: (fl.h ? 0 : b.w) + 'px', top: (fl.v ? 0 : b.h) + 'px' });
      }
      // crop: show the whole picture dimmed behind the kept part
      let ghost = ui.querySelector('.crop-ghost');
      if (cropping) {
        if (!ghost) { ghost = el('div', { class: 'crop-ghost' }, el('img', { alt: '', draggable: 'false' })); ui.insertBefore(ghost, ui.firstChild); }
        const [cl, ct, cr, cb] = App.pictures.crop(sh), iw = b.w / Math.max(0.02, 1 - cl - cr), ih = b.h / Math.max(0.02, 1 - ct - cb);
        ghost.firstChild.src = (App.pictures.imgOf(sh) || {}).src || '';
        Object.assign(ghost.style, { left: -cl * iw + 'px', top: -ct * ih + 'px', width: iw + 'px', height: ih + 'px' });
      } else if (ghost) ghost.remove();
      S.placeLayoutButton(sh, !cropping && sh !== S.editing && !line);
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
    hideUI() { if (S.ui) S.ui.hidden = true; if (S.lo) S.lo.hidden = true; S.caretState(); },
    /** Like Word, no blinking text cursor while an object is selected (WebKit would draw one: the range around a
     *  floating object collapses to a caret at the start of its paragraph). Typing inside a shape keeps the cursor. */
    caretState() { E().el.classList.toggle('obj-sel', !!S.selected && S.selected.isConnected && S.selected !== S.editing); },
    /** Word's Layout Options button, beside the top corner of the selected object. */
    placeLayoutButton(sh, show) {
      if (!S.lo) {
        S.lo = el('button', { class: 'lo-btn', html: App.icon('wrapSquare'), 'aria-label': t('cmd.layoutOptions') });
        S.lo.dataset.tip = t('cmd.layoutOptions');
        S.lo.addEventListener('click', () => { const p = App.ui.popup(App.pictures.layoutPanel(), S.lo, {}); void p; });
        document.getElementById('overlay').appendChild(S.lo);
      }
      S.lo.hidden = !show;
      if (!show) return;
      const b = S.bounds(sh), z = zoomOf(), size = 26 / z, gap = 8 / z;
      const rtl = App.doc.settings.dir === 'rtl';
      Object.assign(S.lo.style, { width: size + 'px', height: size + 'px', top: b.y + 'px', left: (rtl ? b.x - gap - size : b.x + b.w + gap) + 'px' });
    },

    /* ---------------- mouse ---------------- */
    onMouseDown(e) {
      if (e.button !== 0) return;
      if (S.drawType) { e.preventDefault(); e.stopPropagation(); S.drawStart(e); return; }
      const t0 = e.target;
      if (t0.closest && t0.closest('.lo-btn')) { e.preventDefault(); e.stopPropagation(); return; }
      const handle = t0.closest && t0.closest('.sh-h, .sh-rot, .sh-adj, .sh-end');
      if (handle && S.current()) { e.preventDefault(); e.stopPropagation(); S.dragHandle(e, handle); return; }
      const sh = t0.closest && t0.closest('.shape');
      if (sh && E().el.contains(sh)) {
        if (S.editing === sh && t0.closest('.shape-text')) return; // placing the caret in the text being edited
        e.preventDefault();
        e.stopPropagation();
        if (S.selected === sh && !S.isPicture(sh) && t0.closest('.shape-text') && S.textOf(sh) && S.textOf(sh).textContent.trim()) { S.enterText(sh, null); return; }
        S.select(sh);
        S.dragMove(e, sh);
        return;
      }
      if (S.editing) S.exitText(true);
      if (App.pictures && App.pictures.cropping) App.pictures.endCrop();
      if (S.selected) S.deselect();
    },

    /* ---------------- fingers ---------------- */
    /** A finger on the selected shape or on its handles moves, sizes or turns it, and while a shape is being drawn
     *  (tablets) it draws it, instead of scrolling the page: the touch is passed on as the mouse's events that the
     *  drags listen to. A shape that isn't selected is selected by a tap (the browser's own click), so a finger can
     *  still scroll past a picture, as in Word. A tap on the selected shape types in it. */
    onTouch(e: TouchEvent) {
      if (e.touches.length !== 1) return; // a second finger: pinching or scrolling
      const t0 = e.target as HTMLElement;
      if (!t0 || !t0.closest) return;
      const p = e.changedTouches[0], id = p.identifier, x0 = p.clientX, y0 = p.clientY;
      const cur = S.current(), box = cur && cur.getBoundingClientRect();
      const inside = !!box && x0 > box.left && x0 < box.right && y0 > box.top && y0 < box.bottom;
      let handle = t0.closest('.sh-h, .sh-rot, .sh-adj, .sh-end') as HTMLElement;
      // the ring a finger may use around a handle (ui.css) counts outside the shape only: inside it, the shape moves
      if (handle && inside && !handle.classList.contains('sh-rot')) {
        const hr = handle.getBoundingClientRect();
        if (Math.hypot(x0 - (hr.left + hr.width / 2), y0 - (hr.top + hr.height / 2)) > hr.width / 2 + 6) handle = null;
      }
      const sh = (t0.closest('.shape') as HTMLElement) || (!handle && inside ? cur : null);
      const body = !handle && !!sh && sh === S.selected && E().el.contains(sh);
      if (!S.drawType && !(handle && cur) && !body) return;
      e.preventDefault(); // no scrolling, no text selection, and no mouse events or focus of the browser's own
      const send = (type: string, x: number, y: number, target: EventTarget) =>
        target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: type === 'mouseup' ? 0 : 1 }));
      if (body) S.dragMove({ clientX: x0, clientY: y0 }, sh); // not onMouseDown: a press on the text would type in it at once
      else send('mousedown', x0, y0, t0);
      let moved = false;
      const mine = (ev: TouchEvent) => Array.from(ev.changedTouches).find((q) => q.identifier === id);
      const move = (ev: TouchEvent) => {
        const q = mine(ev);
        if (!q) return;
        ev.preventDefault();
        if (Math.hypot(q.clientX - x0, q.clientY - y0) > 8) moved = true;
        send('mousemove', q.clientX, q.clientY, document);
      };
      const end = (ev: TouchEvent) => {
        const q = mine(ev);
        if (!q) return;
        document.removeEventListener('touchmove', move, true);
        document.removeEventListener('touchend', end, true);
        document.removeEventListener('touchcancel', end, true);
        send('mouseup', q.clientX, q.clientY, document);
        // in the touch's own handler, so that a phone shows its keyboard for the text
        if (body && !moved && ev.type === 'touchend' && sh.isConnected) S.enterText(sh, null);
      };
      document.addEventListener('touchmove', move, { capture: true, passive: false });
      document.addEventListener('touchend', end, true);
      document.addEventListener('touchcancel', end, true);
    },
    onDblClick(e) {
      const sh = e.target.closest && e.target.closest('.shape');
      if (sh && S.isPicture(sh)) { e.preventDefault(); e.stopPropagation(); return; } // pictures: the Picture Format tab is already showing
      if (!sh || !E().el.contains(sh) || S.isLine(sh) || S.isInk(sh)) return;
      e.preventDefault();
      e.stopPropagation();
      if (S.editing !== sh) S.enterText(sh, null);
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
        if (S.wrap(sh) !== 'inline') { S.setBox(sh, { x: b0.x + dx, y: b0.y + dy, w: b0.w, h: b0.h }); S.updateUI(); if (TEXT_WRAPS.has(S.wrap(sh))) L().schedule(); }
      };
      const up = (ev) => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        document.body.classList.remove('shape-moving');
        if (!moved) return;
        if (S.wrap(sh) === 'inline') {
          const r = Sel.caretRangeFromPoint(ev.clientX, ev.clientY);
          if (r && E().el.contains(r.startContainer) && !((r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode) as HTMLElement).closest('.shape')) r.insertNode(sh);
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
      const crop0 = App.pictures && S.isPicture(sh) ? App.pictures.crop(sh) : [0, 0, 0, 0]; // crop at the start of the drag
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
        } else if (kind === 'size' && App.pictures && App.pictures.cropping === sh) {
          // crop: the picture stays where it is, only the visible part changes
          const F = rot2(-hxs * b0.w / 2, -hys * b0.h / 2, r0);
          const Fw = [c0.x + F[0], c0.y + F[1]];
          const v = rot2(m.x - Fw[0], m.y - Fw[1], -r0);
          const w = hxs ? hxs * v[0] : b0.w, h = hys ? hys * v[1] : b0.h;
          const off = rot2(hxs * w / 2, hys * h / 2, r0);
          const dc = rot2(Fw[0] + off[0] - c0.x, Fw[1] + off[1] - c0.y, -r0);
          const [cl, ct, cr, cb] = crop0, iw = b0.w / Math.max(0.02, 1 - cl - cr), ih = b0.h / Math.max(0.02, 1 - ct - cb);
          const IL = -b0.w / 2 - cl * iw, IR = IL + iw, IT = -b0.h / 2 - ct * ih, IB = IT + ih;
          let L1 = Math.max(IL, dc[0] - Math.abs(w) / 2), R1 = Math.min(IR, dc[0] + Math.abs(w) / 2), T1 = Math.max(IT, dc[1] - Math.abs(h) / 2), B1 = Math.min(IB, dc[1] + Math.abs(h) / 2);
          if (R1 - L1 < 8) { if (hxs > 0) R1 = L1 + 8; else L1 = R1 - 8; }
          if (B1 - T1 < 8) { if (hys > 0) B1 = T1 + 8; else T1 = B1 - 8; }
          sh.dataset.crop = [(L1 - IL) / iw, (T1 - IT) / ih, (IR - R1) / iw, (IB - B1) / ih].map((x) => U.round(Math.max(0, x), 4)).join(',');
          const lc = rot2((L1 + R1) / 2, (T1 + B1) / 2, r0), nw = R1 - L1, nh = B1 - T1;
          S.setBox(sh, { x: c0.x + lc[0] - nw / 2, y: c0.y + lc[1] - nh / 2, w: nw, h: nh });
        } else if (kind === 'size') {
          const F = rot2(-hxs * b0.w / 2, -hys * b0.h / 2, r0);
          const Fw = [c0.x + F[0], c0.y + F[1]];
          const v = rot2(m.x - Fw[0], m.y - Fw[1], -r0);
          let w = hxs ? Math.max(MIN, hxs * v[0]) : b0.w, h = hys ? Math.max(MIN, hys * v[1]) : b0.h;
          const keep = S.isPicture(sh) || S.isInk(sh) ? !ev.shiftKey : ev.shiftKey; // pictures and ink keep their proportions
          if (keep && hxs && hys && b0.w && b0.h) { const k = Math.max(w / b0.w, h / b0.h); w = b0.w * k; h = b0.h * k; }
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
    finish(sh, reanchor?) {
      if (reanchor) S.reanchor(sh);
      App.history.commit();
      L().schedule();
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
      S.noteRecent(type);
      if (App.mobile && App.mobile.on) { S.insertHere(type); return; }
      S.drawType = type;
      document.body.classList.add('shape-drawing');
    },
    /** Phones: with no mouse to draw it, a shape goes in at once at its usual size, on the cursor's line in the middle
     *  of the page, and the page scrolls to it, as in Word for iPhone and Android. Fingers then move and size it. */
    insertHere(type) {
      const def = D().get(type), line = def.kind === 'line';
      const [w, h] = def.size || (line ? [96, 0] : [96, 96]);
      const r = Sel.range();
      let n: Node = r && E().el.contains(r.startContainer) ? r.startContainer : null;
      while (n && n !== E().el && !(n.nodeType === 1 && Sel.isLeafBlock(n))) n = n.parentNode;
      const block = (n && n !== E().el ? n : E().el.firstElementChild) as HTMLElement;
      if (!block) return;
      const br = block.getBoundingClientRect(), a = S.toDoc(br.left, br.top), b = S.toDoc(br.right, br.bottom);
      const sh = S.insert(type, { x: (a.x + b.x - w) / 2, y: a.y, w, h });
      if (sh) setTimeout(() => { if (!sh.isConnected) return; sh.scrollIntoView({ block: 'center', inline: 'nearest' }); S.updateUI(); }, 150); // after the page is fitted to the screen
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
        let r: { x: number; y: number; w: number; h: number; fh?: boolean; fv?: boolean } = rect(ev);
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
    enterText(sh, ch?) {
      if (!sh || S.noText(sh)) return;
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
    exitText(silent?) {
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
      if (App.pictures && App.pictures.cropping && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); App.pictures.endCrop(); return true; }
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
      if (S.isPicture(sh) || S.isInk(sh)) { if ((e.key.length === 1 || e.key === 'Enter') && !mod && !e.ctrlKey) { e.preventDefault(); return true; } return false; }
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
      L().schedule();
      App.emit('change');
      S.updateUI();
      E().updateState();
    },
    remove(sh?) {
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
    /** Copy the selected object to the clipboard, and with cut remove it, for a button such as the phone's object menu.
     *  It writes what a copy event writes (pasteHTML reads it back). The browser's own copy can't be used: WebKit
     *  collapses the range around a floating object, so to Safari nothing is selected. */
    copyOut(cut?) {
      const sh = S.current();
      if (!sh) return;
      if (S.editing === sh) S.exitText(true);
      const c = sh.cloneNode(true) as HTMLElement;
      c.classList.remove('sel', 'editing');
      c.querySelectorAll('[contenteditable="true"]').forEach((n) => n.removeAttribute('contenteditable'));
      const html = '<meta charset="utf-8">' + c.outerHTML, text = (S.textOf(sh) || { textContent: '' }).textContent;
      const CI = (window as any).ClipboardItem;
      let sent = false;
      if (CI && navigator.clipboard && navigator.clipboard.write) { // in the tap itself, as Safari wants
        try {
          navigator.clipboard.write([new CI({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]).catch(() => {});
          sent = true;
        } catch (e) { /* no HTML for the async clipboard here: the copy event below */ }
      }
      if (!sent) {
        const put = (e: ClipboardEvent) => { e.preventDefault(); e.stopPropagation(); e.clipboardData.setData('text/html', html); e.clipboardData.setData('text/plain', text); };
        document.addEventListener('copy', put, true);
        try { document.execCommand('copy'); } finally { document.removeEventListener('copy', put, true); }
      }
      if (cut) S.remove(sh);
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
      L().paginate();
      S.updateUI();
    },
    /** Stacking order. how: front | back | forward | backward | frontText | behindText */
    /** Word keeps one stacking order for the objects above the text (every wrapping but Behind Text) and one for those
     *  behind it; inline objects have none. */
    layer(sh) { const w = S.wrap(sh); return w === 'inline' ? 'inline' : w === 'behind' ? 'behind' : 'above'; },
    order(how) {
      const sh = S.current();
      if (!sh || S.wrap(sh) === 'inline') return;
      S.apply((x) => {
        if (how === 'frontText') { x.dataset.wrap = 'front'; return; }
        if (how === 'behindText') { x.dataset.wrap = 'behind'; return; }
        // restack the layer bottom → top (ties keep document order) and renumber it 1…n, so z never drifts out of its layer
        const stack = S.all().filter((s) => S.layer(s) === S.layer(x)).map((s, i) => ({ s, i, z: num(s.dataset.z, 0) }))
          .sort((a, b) => a.z - b.z || a.i - b.i).map((o) => o.s);
        let i = stack.indexOf(x);
        stack.splice(i, 1);
        if (how === 'front') i = stack.length;
        else if (how === 'back') i = 0;
        else if (how === 'forward') i = Math.min(stack.length, i + 1);
        else if (how === 'backward') i = Math.max(0, i - 1);
        stack.splice(i, 0, x);
        stack.forEach((s, k) => { s.dataset.z = String(k + 1); if (s !== x) S.render(s); });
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
      const b = S.box(sh), ratio = b.w && b.h ? b.w / b.h : 1;
      if (dim === 'w') b.w = px; else b.h = px;
      if (S.isPicture(sh) && sh.dataset.lockar !== '0') { if (dim === 'w') b.h = px / ratio; else b.w = px * ratio; }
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
      if (!sh || S.noText(sh)) return false;
      S.apply((x) => { S.ensureText(x).style.textAlign = a; });
      return true;
    },
    setTextDir(d) {
      const sh = S.current();
      if (!sh || S.noText(sh)) return false;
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
      (rest as HTMLElement).querySelectorAll('span.shape').forEach((n) => n.remove());
      if (rest.textContent.trim() || (rest as HTMLElement).querySelector('img,table')) return false; // text with shapes: normal paste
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
      if (type === 'picture' && App.pictures) return App.pictures.rebuild(src);
      if (type === 'ink') return App.ink ? App.ink.rebuild(src) : null;
      if (!D().get(type)) return null;
      const color = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toUpperCase() : v === 'none' ? 'none' : null);
      const sh = S.build(type, { w: parseFloat(src.style.width) || 96, h: parseFloat(src.style.height) || 0, z: num(src.getAttribute('data-z'), 1) });
      const fill = color(src.getAttribute('data-fill')), line = color(src.getAttribute('data-line'));
      if (fill) sh.dataset.fill = fill;
      if (line) sh.dataset.line = line;
      const lw = parseFloat(src.getAttribute('data-lw'));
      if (lw > 0 && lw < 100) sh.dataset.lw = String(lw);
      ['wrap', 'dash', 'arrows', 'valign'].forEach((k) => { const v = src.getAttribute('data-' + k); if (v && /^[a-zA-Z]{1,10}$/.test(v)) sh.dataset[k] = v; });
      if (sh.dataset.wrap && !WRAPS.includes(sh.dataset.wrap)) sh.dataset.wrap = 'front';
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
      // draw every object from its data-* attributes (the source of truth): a loaded file may carry stale inline styles
      S.all().forEach((sh) => S.render(sh));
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
      const recent = App.prefs.get('recentShapes', []).filter((id) => D().get(id)).slice(0, 12);
      const sections: { id: string; shapes: string[]; [lang: string]: any }[] = (recent.length ? [{ id: 'recent', shapes: recent }] : []).concat(D().CATEGORIES);
      sections.forEach((c) => {
        box.appendChild(el('div', { class: 'mhead', text: c.id === 'recent' ? t('shape.recent') : c[App.i18n.lang] || c.en }));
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
  };
  export const shapes = S;

  /* ---------------- commands ---------------- */
  const has = () => !!S.current();
  const hasBox = () => { const s = S.current(); return !!s && !S.isLine(s) && !S.isInk(s); };
  const notInk = () => { const s = S.current(); return !!s && !S.isInk(s); };
  const floating = () => { const s = S.current(); return !!s && S.wrap(s) !== 'inline'; };   // Word greys out Arrange for inline objects
  App.commands.registerAll({
    shapes: { label: 'cmd.shapes', tip: 'tip.shapes', icon: 'shapes', run: (type) => { if (type) S.startDraw(type); else App.commands.exec('showShapes'); } },
    textBox: { label: 'cmd.textBox', tip: 'tip.textBox', icon: 'textBox', run: () => S.startDraw('textbox') },
    showShapes: { label: 'cmd.shapes', icon: 'shapes', run: () => { App.ribbon.select('insert'); const b = document.querySelector('.rpanel[data-tab="insert"] [data-cmd="shapes"]'); if (b) setTimeout(() => b.click(), 0); } },
    changeShape: { label: 'cmd.changeShape', icon: 'changeShape', enabled: hasBox, run: (type) => { if (type && D().get(type) && D().get(type).kind !== 'line') S.apply((x) => { x.dataset.shape = type; const d = D().get(type); if (d.adj) x.dataset.adj = d.adj.join(','); else delete x.dataset.adj; }); } },
    shapeText: { label: 'cmd.shapeText', icon: 'editText', enabled: hasBox, run: () => S.enterText(S.current()) },
    shapeStyle: { label: 'cmd.shapeStyle', tip: 'tip.shapeStyle', icon: 'quickStyles', enabled: notInk, run: () => {} },
    shapeFill: { label: 'cmd.shapeFill', tip: 'tip.shapeFill', icon: 'shading', enabled: hasBox, run: (c) => S.apply((x) => { x.dataset.fill = c ? c : 'none'; }) },
    shapeOutline: { label: 'cmd.shapeOutline', tip: 'tip.shapeOutline', icon: 'pen', enabled: has, run: (c) => S.apply((x) => { if (S.isInk(x)) { if (c) App.ink.recolor(x, c); } else x.dataset.line = c ? c : 'none'; }) },
    shapeOutlineOpts: { label: 'cmd.shapeOutlineOpts', icon: 'lineWeight', enabled: has, run: () => {} },
    shapeWeight: { label: 'outline.weight', icon: 'lineWeight', enabled: has, run: (pt) => S.apply((x) => { if (S.isInk(x)) { App.ink.setWidth(x, U.round(U.ptToPx(+pt || 1), 2)); return; } x.dataset.lw = String(U.round(U.ptToPx(+pt || 1), 2)); if (x.dataset.line === 'none') x.dataset.line = DEF_LINE; }) },
    shapeDash: { label: 'outline.dashes', icon: 'lineWeight', enabled: notInk, run: (d) => S.apply((x) => { if (d === 'solid') delete x.dataset.dash; else x.dataset.dash = d; }) },
    shapeArrows: { label: 'outline.arrows', icon: 'lineWeight', enabled: () => { const s = S.current(); return !!s && S.isLine(s); }, run: (a) => S.apply((x) => { x.dataset.arrows = a; }) },
    shapeEffects: { label: 'cmd.shapeEffects', icon: 'effects', enabled: has, run: () => {} },
    shapeShadow: { label: 'cmd.shapeShadow', icon: 'effects', enabled: notInk, active: () => { const s = S.current(); return !!s && s.dataset.shadow === '1'; }, run: () => S.apply((x) => { if (x.dataset.shadow === '1') delete x.dataset.shadow; else x.dataset.shadow = '1'; }) },
    shapeVAlign: { label: 'cmd.shapeVAlign', icon: 'valign', enabled: hasBox, run: (v) => { if (v) S.apply((x) => { x.dataset.valign = v; }); } },
    shapeWrap: { label: 'cmd.shapeWrap', tip: 'tip.shapeWrap', icon: 'wrapText', enabled: has, run: (w) => { if (w) S.setWrap(w); } },
    bringForward: { label: 'cmd.bringForward', icon: 'bringForward', enabled: floating, run: () => S.order('forward') },
    bringFront: { label: 'cmd.bringFront', icon: 'bringForward', enabled: floating, run: () => S.order('front') },
    bringFrontText: { label: 'cmd.bringFrontText', icon: 'bringForward', enabled: floating, run: () => S.order('frontText') },
    sendBackward: { label: 'cmd.sendBackward', icon: 'sendBackward', enabled: floating, run: () => S.order('backward') },
    sendBack: { label: 'cmd.sendBack', icon: 'sendBackward', enabled: floating, run: () => S.order('back') },
    sendBehindText: { label: 'cmd.sendBehindText', icon: 'sendBackward', enabled: floating, run: () => S.order('behindText') },
    shapeAlign: { label: 'cmd.shapeAlign', icon: 'alignObj', enabled: floating, run: (w) => { if (w) S.align(w); } },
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
}

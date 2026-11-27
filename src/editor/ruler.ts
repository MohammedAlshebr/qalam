/* Qalam — the rulers (View › Ruler), working as in Word.
 * Horizontal ruler: the page's margins (grey) and text area (white), numbered from the start margin (mirrored in a
 * right-to-left paragraph); the current paragraph's indents: First Line Indent (top), Hanging Indent and Left Indent
 * (bottom, the box moves both) and Right Indent; its tab stops and the default stops after them. Everything drags,
 * snapping to the ruler's marks (0.25 cm, or 1/8 inch; Alt drags freely), with a dotted line down the page:
 * indents change the selected paragraphs, the margin edges the page's margins, a tab stop moves (dragged off the ruler
 * it is removed), and in a table the column markers resize the columns. A click on the white area sets a tab stop of
 * the kind in the tab selector (the button at the ruler's start), which can also place a first-line or hanging
 * indent. Double-clicks open Page Setup (margins), Paragraph (indents) or Tabs (tab stops).
 * Vertical ruler: the current page's top and bottom margins, which drag too. */
namespace App {
  const U = App.util, t = App.t, Sel = App.sel;
  const E = () => App.editor;
  const TS = () => App.tabStops;
  const SEL_KINDS = ['left', 'center', 'right', 'decimal', 'bar', 'first', 'hanging'];
  const ICONS = {
    left: '<path d="M5 2v9h7" fill="none" stroke="currentColor" stroke-width="2"/>',
    center: '<path d="M7 2v9M2 11h10" fill="none" stroke="currentColor" stroke-width="2"/>',
    right: '<path d="M9 2v9H2" fill="none" stroke="currentColor" stroke-width="2"/>',
    decimal: '<path d="M6 2v9M1 11h10" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="11" cy="7" r="1.4" fill="currentColor"/>',
    bar: '<path d="M7 1v12" fill="none" stroke="currentColor" stroke-width="2"/>',
    first: '<path d="M2.5 2.5h9v3L7 10 2.5 5.5z" fill="none" stroke="currentColor" stroke-width="1.3"/>',
    hanging: '<path d="M2.5 11.5h9v-3L7 4 2.5 8.5z" fill="none" stroke="currentColor" stroke-width="1.3"/>',
  };

  let bar: HTMLElement, canvas: HTMLCanvasElement, tabSel: HTMLButtonElement, vbar: HTMLElement, vcanvas: HTMLCanvasElement;
  let guide: HTMLElement = null, tip: HTMLElement = null, tipTimer = null, tipKey = '';

  const cm = () => App.prefs.get('units', 'cm') === 'cm';
  /** The ruler's snapping step in CSS px: 0.25 cm, or 1/8 inch. */
  const snapStep = () => (cm() ? (0.25 * 96) / 2.54 : 12);
  const snap = (px: number, free?: boolean) => (free ? px : Math.round(px / snapStep()) * snapStep());
  const fmt = (px: number) => { const pt = U.pxToPt(px); return cm() ? U.round(U.ptToCm(pt), 2) + ' ' + t('unit.cm') : U.round(pt / 72, 2) + '"'; };
  const css = (name: string, fallback: string) => getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;

  /** The paragraphs a ruler change applies to: the selected ones (Word), else the one with the caret. */
  function targets(primary: HTMLElement | null): HTMLElement[] {
    let bs: HTMLElement[] = [];
    try { bs = (Sel.blocks() || []).filter((b) => /^(P|H[1-6]|LI|PRE|BLOCKQUOTE|DIV)$/.test(b.tagName) && !b.matches('.page-break, .sect-break')); } catch (e) { bs = []; }
    if (primary && !bs.includes(primary)) bs = [primary];
    return bs.filter((b) => b.isConnected);
  }

  const R = {
    tabType: 'left',
    hit: null as any,   // the horizontal ruler's geometry when last drawn (canvas px)
    vhit: null as any,  // the vertical ruler's
    drag: null as any,  // a drag in progress

    init() {
      bar = document.getElementById('ruler');
      canvas = document.getElementById('ruler-canvas') as HTMLCanvasElement;
      tabSel = document.getElementById('tab-sel') as HTMLButtonElement;
      vbar = document.getElementById('vruler');
      vcanvas = document.getElementById('vruler-canvas') as HTMLCanvasElement;
      if (tabSel) {
        tabSel.addEventListener('mousedown', (e) => e.preventDefault());
        tabSel.addEventListener('click', () => { R.tabType = SEL_KINDS[(SEL_KINDS.indexOf(R.tabType) + 1) % SEL_KINDS.length]; R.updateTabSel(); });
      }
      canvas.addEventListener('mousedown', (e) => e.preventDefault()); // keep the caret in the document
      canvas.addEventListener('pointerdown', (e) => R.onDown(e));
      canvas.addEventListener('pointermove', (e) => R.onMove(e));
      canvas.addEventListener('pointerup', (e) => R.onUp(e));
      canvas.addEventListener('pointercancel', () => R.endDrag());
      canvas.addEventListener('pointerleave', () => { if (!R.drag) { R.hideTip(); canvas.style.cursor = ''; } });
      canvas.addEventListener('dblclick', (e) => R.onDbl(e));
      if (vcanvas) {
        vcanvas.addEventListener('mousedown', (e) => e.preventDefault());
        vcanvas.addEventListener('pointerdown', (e) => R.onVDown(e));
        vcanvas.addEventListener('pointermove', (e) => R.onVMove(e));
        vcanvas.addEventListener('pointerup', (e) => R.onVUp(e));
        vcanvas.addEventListener('pointercancel', () => R.endDrag());
        vcanvas.addEventListener('pointerleave', () => { if (!R.drag) { R.hideTip(); vcanvas.style.cursor = ''; } });
        vcanvas.addEventListener('dblclick', (e) => { const y = e.clientY - vcanvas.getBoundingClientRect().top, h = R.vhit; if (h && y >= h.top && y <= h.top + h.pageH) App.commands.exec('pageSetup'); });
      }
      App.on('lang', () => R.updateTabSel());
      R.updateTabSel();
    },

    /** The tab selector shows its kind (mirrored in a right-to-left paragraph, where a left tab is a start tab). */
    updateTabSel() {
      if (!tabSel) return;
      tabSel.innerHTML = `<svg viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">${ICONS[R.tabType]}</svg>`;
      const rtl = R.hit ? R.hit.rtl : App.doc.settings && App.doc.settings.dir === 'rtl';
      tabSel.classList.toggle('rtl', !!rtl && /^(left|right|decimal)$/.test(R.tabType));
      tabSel.dataset.tip = R.label({ kind: R.tabType === 'first' || R.tabType === 'hanging' ? R.tabType : 'tabType', type: R.tabType }, rtl);
      tabSel.setAttribute('aria-label', tabSel.dataset.tip);
    },

    /** What a part of the ruler is called (its tooltip), with left and right as they are on the page. */
    label(h, rtl?: boolean) {
      if (!h) return '';
      const side = (startSide: boolean) => t(startSide !== !!rtl ? 'ruler.leftIndent' : 'ruler.rightIndent');
      const tabName = (type) => t('tab.' + (rtl && type === 'left' ? 'right' : rtl && type === 'right' ? 'left' : type));
      switch (h.kind) {
        case 'first': return t('ruler.firstLine');
        case 'hanging': return t('ruler.hanging');
        case 'left': return side(true);
        case 'right': return side(false);
        case 'marginL': return t('ruler.leftMargin');
        case 'marginR': return t('ruler.rightMargin');
        case 'marginT': return t('ruler.topMargin');
        case 'marginB': return t('ruler.bottomMargin');
        case 'col': return t('ruler.column');
        case 'tab': return tabName(h.stop.type);
        case 'tabType': return tabName(h.type);
        default: return '';
      }
    },

    draw() {
      const L = App.layout;
      const show = L.rulerVisible && L.view === 'print' && !document.body.classList.contains('focus-mode');
      if (bar) bar.hidden = !show;
      if (vbar) vbar.hidden = !show;
      if (!show || !L.g || !document.querySelector('#sheets .sheet')) { R.hit = R.vhit = null; return; }
      R.drawH();
      R.drawV();
      R.updateTabSel();
    },

    /* ---------------- horizontal ruler ---------------- */
    size(cv: HTMLCanvasElement, W: number, Hh: number) {
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) {
        cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
        cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
      }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hh);
      return ctx;
    },

    /** Where everything is, in canvas px: the page, its margins, the current paragraph's indents and tab stops, a
     *  table's columns. Positions along the ruler ("pos") are CSS px from the start margin (or a cell's text edge). */
    geometry() {
      const L = App.layout, g = L.g, z = L.zoom || 1;
      const sheet = document.querySelector('#sheets .sheet');
      const cr = canvas.getBoundingClientRect();
      const sr = sheet.getBoundingClientRect();
      const X = (cx: number) => cx - cr.left;
      const st = App.state || ({} as EditorState);
      const ed = E();
      const blk = st.block && st.block.isConnected && (ed.el.contains(st.block) || (ed.hfActive && ed.hfActive.contains(st.block))) && !/^(TD|TH)$/.test(st.block.tagName) ? st.block : null;
      const rtl = blk ? getComputedStyle(blk).direction === 'rtl' : App.doc.settings.dir === 'rtl';
      const refEl = blk ? TS().refOf(blk) : ed.el;
      const ref = blk ? TS().refBox(blk, rtl) : TS().edges(refEl, rtl); // in columns: the caret's column
      const origin = X(ref.start), sign = rtl ? -1 : 1;
      const h: any = {
        z, rtl, sign, origin, end: X(ref.end), blk, refEl, inCell: !!(blk && blk.closest('td,th')),
        pageL: X(sr.left), pageW: g.PW * z, marginL: X(sr.left) + g.ML * z, marginR: X(sr.left) + (g.PW - g.MR) * z,
        toX: (pos: number) => origin + sign * pos * z, toPos: (x: number) => ((x - origin) * sign) / z,
        width: Math.abs(ref.end - ref.start) / z, stops: [], cols: null,
      };
      // a paragraph in columns: the gaps between the columns of its section
      const colsEl = blk && blk.closest('.cols') as HTMLElement;
      if (colsEl && App.columns) {
        const o = App.columns.parse(colsEl), bx = App.columns.box(colsEl, o);
        h.colGaps = [];
        for (let k = 1; k < o.n; k++) {
          const a = bx.rtl ? bx.right - k * (bx.w + bx.gap) + bx.gap : bx.left + k * (bx.w + bx.gap) - bx.gap;
          h.colGaps.push([X(a), X(bx.rtl ? a - bx.gap : a + bx.gap)]);
        }
      }
      if (blk) {
        const own = TS().edges(blk, rtl), bcs = getComputedStyle(blk);
        h.L = h.toPos(X(own.start));
        h.F = h.L + (parseFloat(bcs.textIndent) || 0);
        h.R = h.toPos(X(own.end));
        h.stops = TS().of(blk).map((s) => ({ s, x: h.toX(s.pos * TS().PX) }));
      }
      const sb = st.block && st.block.isConnected && ed.el.contains(st.block) ? st.block : null;
      const cell = sb && sb.closest('td,th'); // a cell's own text (the cell is the block) still shows its columns
      const table = cell && cell.closest('table');
      if (table && App.tables) {
        const G = App.tables.grid(table), ws = App.tables.measure(table, G);
        const tr = table.getBoundingClientRect(), trtl = getComputedStyle(table).direction === 'rtl';
        const xs = [];
        let acc = 0;
        for (let i = 0; i <= ws.length; i++) { xs.push(X(trtl ? tr.right - acc * z : tr.left + acc * z)); if (i < ws.length) acc += ws[i]; }
        h.cols = { table, G, ws, xs, rtl: trtl };
      }
      return h;
    },

    drawH() {
      const W = Math.max(0, bar.clientWidth - (tabSel ? tabSel.offsetWidth : 0)), Hh = bar.clientHeight || 22;
      if (!W) return;
      const ctx = R.size(canvas, W, Hh);
      const h = (R.hit = R.geometry());
      const d = R.drag;
      const ink = css('--ruler-ink', '#555'), marker = css('--ruler-marker', '#666'), page = css('--ruler-page', '#fff'), accent = css('--accent', '#2b579a');
      // page, margins and text area
      ctx.fillStyle = css('--ruler-margin', '#d6d6d6');
      ctx.fillRect(h.pageL, 3, h.pageW, Hh - 6);
      let mL = h.marginL, mR = h.marginR;
      if (d && d.kind === 'marginL') mL = d.x;
      if (d && d.kind === 'marginR') mR = d.x;
      ctx.fillStyle = page;
      ctx.fillRect(mL, 3, mR - mL, Hh - 6);
      // in columns: the space between them is gray, as in Word
      if (h.colGaps) { ctx.fillStyle = css('--ruler-margin', '#d6d6d6'); h.colGaps.forEach(([x1, x2]) => ctx.fillRect(Math.min(x1, x2), 3, Math.abs(x2 - x1), Hh - 6)); }
      // marks and numbers from the start margin (or the cell's text edge)
      const unit = (cm() ? 96 / 2.54 : 96) * h.z, sub = cm() ? 4 : 8;
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.font = '9px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 1;
      const a = Math.floor(((h.pageL - h.origin) / unit) * sub * h.sign) - sub, b = Math.ceil(((h.pageL + h.pageW - h.origin) / unit) * sub * h.sign) + sub;
      ctx.beginPath();
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) {
        const x = Math.round(h.origin + (h.sign * i * unit) / sub) + 0.5;
        if (x < h.pageL || x > h.pageL + h.pageW) continue;
        if (i % sub === 0) { if (i !== 0 && unit > 18) ctx.fillText(String(Math.abs(i / sub)), x, Hh / 2); }
        else {
          if (unit / sub < 3 && i % (sub / 2)) continue;
          const len = i % (sub / 2) === 0 ? 5 : 2.5;
          ctx.moveTo(x, Hh / 2 - len / 2); ctx.lineTo(x, Hh / 2 + len / 2);
        }
      }
      ctx.stroke();
      if (h.blk) {
        // default tab stops after the paragraph's own (small marks along the bottom edge)
        const PX = TS().PX, step = TS().step() * PX;
        const last = h.stops.filter((x) => x.s.type !== 'bar').reduce((m, x) => Math.max(m, x.s.pos * PX), 0);
        ctx.strokeStyle = marker;
        ctx.beginPath();
        for (let p = (Math.floor(last / step) + 1) * step; p < h.width - 0.5; p += step) {
          const x = Math.round(h.toX(p)) + 0.5;
          ctx.moveTo(x, Hh - 4); ctx.lineTo(x, Hh - 1);
        }
        ctx.stroke();
      }
      // table columns
      if (h.cols) {
        h.cols.xs.forEach((x0, i) => {
          if (!i) return;
          const x = d && d.kind === 'col' && d.i === i ? d.x : x0;
          ctx.fillStyle = css('--ruler-margin', '#d6d6d6');
          ctx.fillRect(x - 3, 4, 6, Hh - 8);
          ctx.strokeStyle = marker;
          ctx.strokeRect(x - 2.5, 4.5, 5, Hh - 9);
          ctx.beginPath();
          for (let y = 6; y < Hh - 6; y += 3) { ctx.moveTo(x - 2, y + 2); ctx.lineTo(x + 2, y); }
          ctx.stroke();
        });
      }
      if (h.blk) {
        let F = h.F, Lp = h.L, Rp = h.R;
        if (d) {
          if (d.kind === 'first') F = d.pos;
          else if (d.kind === 'hanging') Lp = d.pos;
          else if (d.kind === 'left') { F = d.pos + (h.F - h.L); Lp = d.pos; }
          else if (d.kind === 'right') Rp = d.pos;
        }
        const hot = (k) => (d && d.kind === k) || (R._hover === k);
        const house = (x, up, y0, y1, k) => {
          ctx.beginPath();
          if (up) { ctx.moveTo(x - 4.5, y1); ctx.lineTo(x + 4.5, y1); ctx.lineTo(x + 4.5, y0 + 4); ctx.lineTo(x, y0); ctx.lineTo(x - 4.5, y0 + 4); }
          else { ctx.moveTo(x - 4.5, y0); ctx.lineTo(x + 4.5, y0); ctx.lineTo(x + 4.5, y1 - 4); ctx.lineTo(x, y1); ctx.lineTo(x - 4.5, y1 - 4); }
          ctx.closePath();
          ctx.fillStyle = hot(k) ? accent : page; ctx.fill();
          ctx.strokeStyle = hot(k) ? accent : marker; ctx.lineWidth = 1; ctx.stroke();
        };
        const fx = Math.round(h.toX(F)) + 0.5, lx = Math.round(h.toX(Lp)) + 0.5, rx = Math.round(h.toX(Rp)) + 0.5;
        house(fx, false, 1.5, 8.5, 'first');
        house(lx, true, 8.5, 15, 'hanging');
        ctx.fillStyle = hot('left') ? accent : page; ctx.fillRect(lx - 4.5, 15, 9, 5.5);
        ctx.strokeStyle = hot('left') ? accent : marker; ctx.strokeRect(lx - 4.5, 15, 9, 5.5);
        house(rx, true, 8.5, 15, 'right');
        h.Fx = fx; h.Lx = lx; h.Rx = rx;
        // tab stops
        const tabs = h.stops.map((x) => ({ s: x.s, x: x.x, gone: false }));
        if (d && d.kind === 'tab') { const k = tabs.find((x) => x.s === d.stop); if (k) { k.x = h.toX(d.pos); k.gone = d.remove; } }
        if (d && d.kind === 'newtab') tabs.push({ s: { type: d.type, pos: 0 }, x: h.toX(d.pos), gone: false });
        tabs.forEach((x) => R.tabGlyph(ctx, x.s.type, Math.round(x.x) + 0.5, Hh, h.rtl, x.gone ? 0.35 : 1, ink));
      }
    },

    /** Word's tab stop marks: └ left, ┴ center, ┘ right, ┴· decimal, │ bar (left and right mirrored in RTL). */
    tabGlyph(ctx, type, x, Hh, rtl, alpha, color) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = 2;
      const y0 = Hh - 13, y1 = Hh - 5, s = rtl ? -1 : 1;
      ctx.beginPath();
      if (type === 'bar') { ctx.moveTo(x, y0 - 1); ctx.lineTo(x, y1 + 2); }
      else {
        ctx.moveTo(x, y0); ctx.lineTo(x, y1);
        if (type === 'left') ctx.lineTo(x + 6 * s, y1);
        else if (type === 'right') ctx.lineTo(x - 6 * s, y1);
        else { ctx.moveTo(x - 5, y1); ctx.lineTo(x + 5, y1); }
      }
      ctx.stroke();
      if (type === 'decimal') { ctx.beginPath(); ctx.arc(x + 3.5 * s, y1 - 4, 1.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    },

    _hover: '',
    /** What is under the pointer (canvas px). Margin edges win just outside the text, where the indent markers
     *  would otherwise hide them; tab stops sit in the lower half. */
    hitTest(x: number, y: number): { kind: string; stop?: TabStop; i?: number; [k: string]: any } | null {
      const h = R.hit;
      if (!h) return null;
      const markerAt = (tol) => {
        if (!h.blk) return null;
        if (y <= 8.5 && Math.abs(x - h.Fx) <= tol) return { kind: 'first' };
        if (y > 8.5 && y <= 15 && Math.abs(x - h.Lx) <= tol) return { kind: 'hanging' };
        if (y > 15 && Math.abs(x - h.Lx) <= tol) return { kind: 'left' };
        if (y > 8.5 && Math.abs(x - h.Rx) <= tol) return { kind: 'right' };
        return null;
      };
      if (!h.inCell) {
        // the edge between gray and white: just outside (or on) it the margin wins, just inside an indent marker does
        const dL = x - h.marginL, dR = x - h.marginR;
        const outL = dL > -6 && dL <= 0, outR = dR >= 0 && dR < 6, inL = dL > 0 && dL <= 4, inR = dR < 0 && dR >= -4;
        if (outL || outR) return markerAt(2) || { kind: outL ? 'marginL' : 'marginR' };
        if ((inL || inR) && !markerAt(5)) return { kind: inL ? 'marginL' : 'marginR' };
      }
      const m = markerAt(5);
      if (m) return m;
      if (h.blk && y > 9) { const tb = h.stops.find((x0) => Math.abs(x - x0.x) <= 4); if (tb) return { kind: 'tab', stop: tb.s }; }
      if (h.cols) for (let i = 1; i < h.cols.xs.length; i++) if (Math.abs(x - h.cols.xs[i]) <= 4) return { kind: 'col', i };
      if (x > Math.min(h.marginL, h.marginR) && x < Math.max(h.marginL, h.marginR)) return { kind: 'area' };
      if (x >= h.pageL && x <= h.pageL + h.pageW) return { kind: 'gray' };
      return null;
    },

    local(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },

    onDown(e: PointerEvent) {
      if (e.button !== 0) return;
      const { x, y } = R.local(e);
      const h = R.hit, k = R.hitTest(x, y);
      if (!h || !k || k.kind === 'gray') return;
      R.hideTip();
      if (k.kind === 'area') {
        if (!h.blk) return;
        if (R.tabType === 'first' || R.tabType === 'hanging') R.drag = { kind: R.tabType, pos: snap(h.toPos(x), e.altKey), moved: true };
        else R.drag = { kind: 'newtab', type: R.tabType, pos: snap(h.toPos(x), e.altKey), moved: true };
      } else R.drag = Object.assign({}, k, { x0: x, y0: y, moved: false, x, pos: k.kind === 'tab' ? k.stop.pos * TS().PX : k.kind === 'first' ? h.F : k.kind === 'right' ? h.R : h.L });
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that has already gone */ }
      R.dragTo(e, x, y);
    },

    /** Follow the pointer: the marker (snapped), the dotted line down the page and its position in a tooltip. */
    dragTo(e: PointerEvent, x: number, y: number) {
      const d = R.drag, h = R.hit;
      if (!d || !h) return;
      if (Math.abs(x - (d.x0 == null ? x : d.x0)) > 2 || Math.abs(y - (d.y0 == null ? y : d.y0)) > 2) d.moved = true;
      let gx = x;
      if (d.kind === 'marginL' || d.kind === 'marginR') {
        const px = snap((x - h.pageL) / h.z, e.altKey);
        d.x = U.clamp(h.pageL + px * h.z, h.pageL, h.pageL + h.pageW);
        if (d.kind === 'marginL') d.x = Math.min(d.x, h.marginR - 72 * h.z); else d.x = Math.max(d.x, h.marginL + 72 * h.z);
        gx = d.x;
        R.showTip(fmt(Math.abs(d.kind === 'marginL' ? d.x - h.pageL : h.pageL + h.pageW - d.x) / h.z), e.clientX, true);
      } else if (d.kind === 'col') {
        const c = h.cols;
        const lo = Math.min(c.xs[d.i - 1], c.xs[d.i + 1] == null ? Infinity : c.xs[d.i + 1]), hi = Math.max(c.xs[d.i - 1], c.xs[d.i + 1] == null ? -Infinity : c.xs[d.i + 1]);
        let nx = h.origin + snap((x - h.origin) / h.z, e.altKey) * h.z;
        if (c.xs[d.i + 1] != null) nx = U.clamp(nx, lo + 12 * h.z, hi - 12 * h.z);
        else nx = c.rtl ? Math.min(nx, c.xs[d.i - 1] - 12 * h.z) : Math.max(nx, c.xs[d.i - 1] + 12 * h.z);
        d.x = gx = nx;
        R.showTip(t('ruler.column'), e.clientX, true);
      } else {
        // from the page's start edge (indents may reach into the margin, as in Word) to its end edge
        const lo = h.toPos(h.rtl ? h.pageL + h.pageW : h.pageL), hi = h.toPos(h.rtl ? h.pageL : h.pageL + h.pageW);
        d.pos = U.clamp(snap(h.toPos(x), e.altKey), lo, d.kind === 'right' ? hi : Math.min(hi, h.width - 12));
        if (d.kind === 'tab') d.remove = Math.abs(y - (canvas.clientHeight / 2)) > 30; // dragged off the ruler: removed
        gx = h.toX(d.pos);
        R.showTip(d.remove ? '✕' : fmt(d.kind === 'right' ? h.width - d.pos : d.pos), e.clientX, true);
      }
      R.showGuide(gx + canvas.getBoundingClientRect().left, null);
      R.drawH();
    },

    onMove(e: PointerEvent) {
      const { x, y } = R.local(e);
      if (R.drag) { R.dragTo(e, x, y); return; }
      const k = R.hitTest(x, y);
      const kind = k ? k.kind : '';
      canvas.style.cursor = /^(marginL|marginR|col)$/.test(kind) ? 'col-resize' : '';
      if (R._hover !== kind) { R._hover = /^(first|hanging|left|right)$/.test(kind) ? kind : ''; R.drawH(); }
      const label = R.label(k, R.hit && R.hit.rtl);
      if (label) R.showTip(label, e.clientX, false); else R.hideTip();
    },

    onUp(e: PointerEvent) {
      const d = R.drag, h = R.hit;
      if (!d) return;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
      R.endDrag();
      if (!h || !d.moved) { R.draw(); return; }
      if (d.kind === 'marginL' || d.kind === 'marginR') R.setMargin(d.kind === 'marginL' ? 'left' : 'right', U.pxToPt(Math.abs(d.kind === 'marginL' ? d.x - h.pageL : h.pageL + h.pageW - d.x) / h.z));
      else if (d.kind === 'col') R.setColumn(h.cols, d.i, d.x, h.z);
      else if (d.kind === 'newtab') R.editTabs(h.blk, (stops) => stops.filter((s) => Math.abs(s.pos - U.pxToPt(d.pos)) > 1).concat([{ type: d.type, pos: U.pxToPt(d.pos), leader: '' }]));
      else if (d.kind === 'tab') {
        const old = d.stop.pos;
        R.editTabs(h.blk, (stops) => (d.remove ? stops.filter((s) => Math.abs(s.pos - old) > 0.5)
          : stops.filter((s) => Math.abs(s.pos - U.pxToPt(d.pos)) > 1 || Math.abs(s.pos - old) <= 0.5).map((s) => (Math.abs(s.pos - old) <= 0.5 ? Object.assign({}, s, { pos: U.pxToPt(d.pos) }) : s))));
      } else R.setIndent(h.blk, d.kind, d.pos);
      R.draw();
    },

    endDrag() { R.drag = null; R.hideGuide(); R.hideTip(); },

    onDbl(e: MouseEvent) {
      const { x, y } = R.local(e as any);
      const k = R.hitTest(x, y);
      if (!k) return;
      if (/^(gray|marginL|marginR)$/.test(k.kind)) App.commands.exec('pageSetup');
      else if (/^(first|hanging|left|right)$/.test(k.kind)) App.commands.exec('paragraphDialog');
      else if (k.kind === 'tab' || k.kind === 'area') App.commands.exec('tabsDialog');
    },

    /* ---------------- changes ---------------- */
    /** An indent marker dropped at pos (CSS px from the start margin): the selected paragraphs get it, as in Word
     *  (First Line keeps their left indent, Hanging keeps their first line where it is, Left moves both). */
    setIndent(primary: HTMLElement, kind: string, pos: number) {
      const blocks = targets(primary);
      if (!blocks.length) return;
      E().change(() => blocks.forEach((b) => {
        const rtl = getComputedStyle(b).direction === 'rtl';
        const ref = TS().refBox(b, rtl), own = TS().edges(b, rtl), z = ref.z;
        const bcs = getComputedStyle(b);
        const Lb = (rtl ? ref.start - own.start : own.start - ref.start) / z;
        const ti = parseFloat(bcs.textIndent) || 0, Fb = Lb + ti;
        const ms = parseFloat(rtl ? bcs.marginRight : bcs.marginLeft) || 0;
        const me = parseFloat(rtl ? bcs.marginLeft : bcs.marginRight) || 0;
        const set = (prop, px) => { const v = U.round(U.pxToPt(px), 2); if (Math.abs(v) < 0.05) b.style.removeProperty(prop); else b.style.setProperty(prop, v + 'pt'); };
        b.style.removeProperty('margin-left'); b.style.removeProperty('margin-right');
        if (kind === 'first') { set('margin-inline-start', ms); set('margin-inline-end', me); set('text-indent', pos - Lb); }
        else if (kind === 'hanging') { set('margin-inline-start', ms + (pos - Lb)); set('margin-inline-end', me); set('text-indent', Fb - pos); }
        else if (kind === 'left') { set('margin-inline-start', ms + (pos - Lb)); set('margin-inline-end', me); }
        else if (kind === 'right') {
          const width = Math.abs(ref.end - ref.start) / z, Eb = (rtl ? own.end - ref.end : ref.end - own.end) / z;
          set('margin-inline-start', ms); set('margin-inline-end', me + (width - pos - Eb));
        }
        if (!b.getAttribute('style')) b.removeAttribute('style');
      }));
    },

    setMargin(side: string, pt: number) {
      const m = Object.assign({}, App.doc.settings.margins, { [side]: U.round(Math.max(0, pt), 2) });
      App.commands.exec('setPageSettings', { margins: m });
    },

    /** A column marker dropped at x (canvas px): the columns on both sides of it change (the table keeps its width);
     *  the last marker is the table's end edge, which widens or narrows the last column and the table. */
    setColumn(c, i: number, x: number, z: number) {
      const T = App.tables, ws = c.ws.slice();
      const dx = ((x - c.xs[i]) / z) * (c.rtl ? -1 : 1);
      const table = c.table;
      E().change(() => {
        T.keepWidths(table, c.G);
        if (i < ws.length) { ws[i - 1] += dx; ws[i] -= dx; T.setCols(table, ws); return; }
        ws[i - 1] = Math.max(12, ws[i - 1] + dx);
        const total = ws.reduce((a, b) => a + b, 0);
        const box = TS().edges(table.parentElement, getComputedStyle(table).direction === 'rtl'), maxW = Math.abs(box.end - box.start) / box.z;
        T.setCols(table, ws);
        if (total >= maxW - 1) table.style.removeProperty('width'); else table.style.width = U.round(total, 1) + 'px';
        if (!table.getAttribute('style')) table.removeAttribute('style');
      });
    },

    /** Change the tab stops of the selected paragraphs (each keeps its own others). */
    editTabs(primary: HTMLElement, fn: (stops: TabStop[], b: HTMLElement) => TabStop[]) {
      const blocks = targets(primary);
      if (!blocks.length) return;
      E().change(() => blocks.forEach((b) => TS().write(b, fn(TS().of(b), b))));
    },

    /* ---------------- vertical ruler ---------------- */
    drawV() {
      if (!vbar || vbar.hidden) return;
      const L = App.layout, g = L.g, z = L.zoom || 1;
      const W = vbar.clientWidth, Hh = vbar.clientHeight;
      if (!W || !Hh) { R.vhit = null; return; } // hidden on a narrow screen
      const ctx = R.size(vcanvas, W, Hh);
      const sheets = document.querySelectorAll('#sheets .sheet');
      const sheet = sheets[Math.min(L.currentPage() - 1, sheets.length - 1)] || sheets[0];
      if (!sheet) return;
      const vr = vcanvas.getBoundingClientRect(), sr = sheet.getBoundingClientRect();
      const top = sr.top - vr.top, pageH = g.PH * z;
      const d = R.drag;
      let mT = top + g.MT * z, mB = top + (g.PH - g.MB) * z;
      if (d && d.kind === 'marginT') mT = d.y;
      if (d && d.kind === 'marginB') mB = d.y;
      R.vhit = { top, pageH, mT: top + g.MT * z, mB: top + (g.PH - g.MB) * z, z };
      ctx.fillStyle = css('--ruler-margin', '#d6d6d6');
      ctx.fillRect(3, top, W - 6, pageH);
      ctx.fillStyle = css('--ruler-page', '#fff');
      ctx.fillRect(3, mT, W - 6, mB - mT);
      const unit = (cm() ? 96 / 2.54 : 96) * z, sub = cm() ? 4 : 8, origin = R.vhit.mT;
      ctx.strokeStyle = ctx.fillStyle = css('--ruler-ink', '#555');
      ctx.font = '9px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const a = Math.floor(((Math.max(top, 0) - origin) / unit) * sub) - sub, b = Math.ceil(((Math.min(top + pageH, Hh) - origin) / unit) * sub) + sub;
      for (let i = a; i <= b; i++) {
        const y = Math.round(origin + (i * unit) / sub) + 0.5;
        if (y < top || y > top + pageH || y < 0 || y > Hh) continue;
        if (i % sub === 0) { if (i !== 0 && unit > 18) ctx.fillText(String(Math.abs(i / sub)), W / 2, y); }
        else {
          if (unit / sub < 3 && i % (sub / 2)) continue;
          const len = i % (sub / 2) === 0 ? 5 : 2.5;
          ctx.moveTo(W / 2 - len / 2, y); ctx.lineTo(W / 2 + len / 2, y);
        }
      }
      ctx.stroke();
    },

    vlocal(e) { const r = vcanvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },
    vhitTest(y: number) {
      const h = R.vhit;
      if (!h) return null;
      if (Math.abs(y - h.mT) <= 4) return { kind: 'marginT' };
      if (Math.abs(y - h.mB) <= 4) return { kind: 'marginB' };
      return null;
    },
    onVDown(e: PointerEvent) {
      if (e.button !== 0) return;
      const { y } = R.vlocal(e), k = R.vhitTest(y);
      if (!k) return;
      R.hideTip();
      R.drag = { kind: k.kind, y, y0: y, moved: false };
      try { vcanvas.setPointerCapture(e.pointerId); } catch (err) { /* a pointer that has already gone */ }
    },
    onVMove(e: PointerEvent) {
      const { y } = R.vlocal(e), d = R.drag, h = R.vhit;
      if (d && h) {
        if (Math.abs(y - d.y0) > 2) d.moved = true;
        const px = snap((y - h.top) / h.z, e.altKey);
        d.y = U.clamp(h.top + px * h.z, h.top, h.top + h.pageH);
        if (d.kind === 'marginT') d.y = Math.min(d.y, h.mB - 72 * h.z); else d.y = Math.max(d.y, h.mT + 72 * h.z);
        R.showGuide(null, d.y + vcanvas.getBoundingClientRect().top);
        R.showTip(fmt(Math.abs(d.kind === 'marginT' ? d.y - h.top : h.top + h.pageH - d.y) / h.z), e.clientX + 16, true, e.clientY);
        R.drawV();
        return;
      }
      const k = R.vhitTest(y);
      vcanvas.style.cursor = k ? 'row-resize' : '';
      if (k) R.showTip(R.label(k), e.clientX + 16, false, e.clientY); else R.hideTip();
    },
    onVUp(e: PointerEvent) {
      const d = R.drag, h = R.vhit;
      if (!d) return;
      try { vcanvas.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
      R.endDrag();
      if (h && d.moved && d.y != null) R.setMargin(d.kind === 'marginT' ? 'top' : 'bottom', U.pxToPt(Math.abs(d.kind === 'marginT' ? d.y - h.top : h.top + h.pageH - d.y) / h.z));
      R.draw();
    },

    /* ---------------- dotted guide and tooltip ---------------- */
    /** The dotted line across the page while dragging: down from the horizontal ruler (x) or across from the vertical
     *  one (y), in client px. */
    showGuide(x: number | null, y: number | null) {
      const area = document.getElementById('docarea');
      if (!area) return;
      if (!guide) { guide = U.el('div', { class: 'ruler-guide' }); area.appendChild(guide); }
      const ar = area.getBoundingClientRect(), ws = document.getElementById('workspace').getBoundingClientRect();
      if (x != null) Object.assign(guide.style, { left: x - ar.left + 'px', top: ws.top - ar.top + 'px', width: '0', height: ws.height + 'px', borderLeftStyle: 'dashed', borderTopStyle: 'none' });
      else Object.assign(guide.style, { left: ws.left - ar.left + 'px', top: y - ar.top + 'px', width: ws.width + 'px', height: '0', borderTopStyle: 'dashed', borderLeftStyle: 'none' });
    },
    hideGuide() { if (guide) { guide.remove(); guide = null; } },
    showTip(text: string, clientX: number, now: boolean, clientY?: number) {
      if (tip && tipKey === text) { R.placeTip(clientX, clientY); return; }
      clearTimeout(tipTimer);
      const make = () => {
        if (!tip) { tip = U.el('div', { class: 'tooltip ruler-tip' }); document.body.appendChild(tip); }
        tip.textContent = text;
        tipKey = text;
        R.placeTip(clientX, clientY);
      };
      if (now || tip) make(); else tipTimer = setTimeout(make, 500);
    },
    placeTip(clientX: number, clientY?: number) {
      if (!tip) return;
      const b = tip.getBoundingClientRect();
      const y = clientY != null ? clientY + 14 : bar.getBoundingClientRect().bottom + 4;
      tip.style.left = U.clamp(clientX - b.width / 2, 4, window.innerWidth - b.width - 4) + 'px';
      tip.style.top = Math.min(y, window.innerHeight - b.height - 4) + 'px';
    },
    hideTip() { clearTimeout(tipTimer); if (tip) { tip.remove(); tip = null; tipKey = ''; } },
  };
  export const ruler = R;
}

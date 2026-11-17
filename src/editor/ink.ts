/* Qalam — drawing with ink: the Draw tab, like Microsoft Word.
 *
 * Pen, Pencil and Highlighter strokes become ink drawings: shapes of type 'ink' (see shapes.ts) that float in front
 * of the text, so they can be selected, moved, resized, rotated, wrapped, stacked and deleted like any shape. A new
 * stroke joins the drawing it touches (or the one just drawn), otherwise it starts a drawing of its own. Pens draw on
 * the paper only: nothing in the gaps between pages or beside them, and a stroke that runs off the sheet it started on
 * is cut off at its edge. A drawing keeps its strokes in data-ink, checked whenever a document is opened or pasted:
 *   tool;#RRGGBB;width;x,y x,y …|tool;…    tool p = pen, c = pencil, h = highlighter; width and points in px,
 *   points measured from the drawing's top-left at the size data-inkw × data-inkh (resizing scales them).
 * Eraser removes the strokes it touches; Lasso Select lifts the strokes inside a loop into a drawing of their own;
 * Ink to Shape turns a stroke that looks like a line, rectangle, diamond, triangle or oval into that shape;
 * Ink Replay draws the strokes again in the order they were made. Word files: io/docx.ts (freeform shapes). */
namespace App {
  const U = App.util, t = App.t, el = U.el;
  const S = () => App.shapes;
  const E = () => App.editor;
  const L = () => App.layout;

  export type InkTool = 'p' | 'c' | 'h';
  /** One stroke: its pen and its points (px). */
  export interface InkStroke { tool: InkTool; color: string; w: number; pts: number[][] }
  export interface InkPen { color: string; w: number }

  const MM = 96 / 25.4;                                   // px per millimetre
  const THICK: Record<InkTool, number[]> = { p: [0.25, 0.35, 0.5, 0.7, 1, 2, 3.5], c: [0.25, 0.35, 0.5, 0.7, 1, 2, 3.5], h: [2, 4, 6, 8, 10] };
  const DEFAULT_PENS: Record<InkTool, InkPen> = { p: { color: '#000000', w: 0.5 * MM }, c: { color: '#404040', w: 1 * MM }, h: { color: '#FFFF00', w: 6 * MM } };
  const CMD: Record<InkTool, string> = { p: 'drawPen', c: 'drawPencil', h: 'drawHighlighter' };
  const HEX = /^#[0-9a-f]{6}$/i;
  const num = (v, d) => (v == null || v === '' || isNaN(+v) ? d : +v);
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const isPen = (tool) => tool === 'p' || tool === 'c' || tool === 'h';
  const rot2 = (x: number, y: number, deg: number) => { const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r); return [x * c - y * s, x * s + y * c]; };
  /** Distance from point p to the segment a–b. */
  function segDist(p: number[], a: number[], b: number[]) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const k = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
  }
  /** Ramer–Douglas–Peucker: drop points that sit within eps of the line through their neighbours. */
  function simplify(pts: number[][], eps: number): number[][] {
    if (pts.length < 3) return pts.slice();
    let idx = 0, max = 0;
    for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i], pts[0], pts[pts.length - 1]); if (d > max) { max = d; idx = i; } }
    if (max <= eps) return [pts[0], pts[pts.length - 1]];
    return simplify(pts.slice(0, idx + 1), eps).slice(0, -1).concat(simplify(pts.slice(idx), eps));
  }
  function inPolygon(p: number[], poly: number[][]) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi || 1e-9) + xi) inside = !inside;
    }
    return inside;
  }
  /** The parts of a stroke (its points) inside the box b: where it leaves the box it is cut at the edge, so one stroke
   *  can come out as several pieces, or none. A lone point (a tap) is moved inside instead. */
  function clipToBox(pts: number[][], b: { x0: number; y0: number; x1: number; y1: number }): number[][][] {
    if (pts.length === 1) return [[[Math.min(b.x1, Math.max(b.x0, pts[0][0])), Math.min(b.y1, Math.max(b.y0, pts[0][1]))]]];
    const at = (p: number[], q: number[], k: number) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    const out: number[][][] = [];
    let cur: number[][] = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], c = pts[i], dx = c[0] - a[0], dy = c[1] - a[1];
      let k0 = 0, k1 = 1;                                    // Liang–Barsky: the stretch k0…k1 of a→c inside the box
      for (const [p, q] of [[-dx, a[0] - b.x0], [dx, b.x1 - a[0]], [-dy, a[1] - b.y0], [dy, b.y1 - a[1]]]) {
        if (!p) { if (q < 0) { k0 = 1; k1 = 0; } continue; }
        if (p < 0) k0 = Math.max(k0, q / p); else k1 = Math.min(k1, q / p);
      }
      if (k0 > k1) { cur = null; continue; }
      if (!cur || k0 > 0) out.push((cur = [at(a, c, k0)]));
      cur.push(k1 < 1 ? at(a, c, k1) : c);
      if (k1 < 1) cur = null;
    }
    return out;
  }

  const I = {
    tool: null as null | InkTool | 'eraser' | 'lasso',
    toShape: false,                                         // Ink to Shape is on
    active: null as HTMLElement | null,                     // the drawing the last stroke went into
    replaying: null as { paths: SVGPathElement[]; anims: Animation[] } | null,
    THICK, MM,

    init() {
      const docroot = document.getElementById('docroot');
      docroot.addEventListener('pointerdown', (e) => I.onDown(e), true);
      // a pen off the paper (between pages, beside them) won't draw: the usual pointer shows it there
      docroot.addEventListener('pointermove', (e) => {
        const off = isPen(I.tool) && !I.paperAt(e.clientX, e.clientY);
        if (off !== docroot.classList.contains('ink-off')) docroot.classList.toggle('ink-off', off);
      }, { passive: true });
      // while a drawing tool is on, the page doesn't select text, shapes or pictures
      ['mousedown', 'click', 'dblclick'].forEach((type) => window.addEventListener(type, (e) => {
        if (I.tool && I.inPage(e.target)) { e.preventDefault(); e.stopPropagation(); }
      }, true));
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || App.ui.isOpen()) return;
        if (I.replaying) { e.preventDefault(); I.stopReplay(); } else if (I.tool) { e.preventDefault(); I.setTool(null); }
      });
      // another ribbon tab (or the File tab): back to selecting, like Word
      document.getElementById('tabbar').addEventListener('click', (e) => {
        const tab = (e.target as HTMLElement).closest('.tab') as HTMLElement;
        if (tab && tab.dataset.tab !== 'draw') I.setTool(null);
      });
      App.on('zoom', () => I.updateCursor());
      I.applyPenColors();
    },
    inPage: (n) => !!n && n.nodeType === 1 && document.getElementById('docroot').contains(n),
    isInk: (sh) => !!sh && sh.dataset && sh.dataset.shape === 'ink',
    drawings: () => S().all().filter((x) => I.isInk(x)),
    /** The sheet of paper under a point on screen (its box in document px), or null between pages and beside them. */
    paperAt(cx: number, cy: number) {
      const g = L().g;
      if (!g || L().view !== 'print') return null;
      const p = S().toDoc(cx, cy), i = Math.floor(p.y / g.STEP);
      if (i < 0 || i >= (L().pages || 1) || p.x < 0 || p.x > g.PW || p.y > i * g.STEP + g.PH) return null;
      return { x: 0, y: i * g.STEP, w: g.PW, h: g.PH };
    },

    /* ---------------- tools and pens ---------------- */
    setTool(tool) {
      if (tool === I.tool) return;
      if (tool) {
        if (E().hfActive) L().exitHF(true);
        if (L().view !== 'print') L().setView('print');
        S().cancelDraw();
        S().exitText(true);
        S().deselect();
        if (App.images && App.images.selected) App.images.deselect();
      }
      I.tool = tool;
      I.active = null;
      document.body.classList.toggle('ink-mode', !!tool);
      document.getElementById('docroot').classList.remove('ink-off');
      I.updateCursor();
      E().updateState();
    },
    /** A pen button: choose that pen, or (when it is already chosen) open its colours and thicknesses. */
    pick(k: InkTool) {
      if (I.tool !== k) { I.setTool(k); return; }
      const btn = document.querySelector(`#ribbon .rpanel.active [data-cmd="${CMD[k]}"]`) as HTMLElement;
      const anchor = btn && (btn.closest('.rsplit') as HTMLElement || btn);
      if (anchor) App.ui.popup(I.penPanel(k), anchor);
    },
    pens(): Record<InkTool, InkPen> {
      const saved = App.prefs.get('inkPens', {}) || {};
      const out = {} as Record<InkTool, InkPen>;
      (['p', 'c', 'h'] as InkTool[]).forEach((k) => {
        const s = saved[k] || {};
        out[k] = { color: HEX.test(s.color || '') ? s.color.toUpperCase() : DEFAULT_PENS[k].color, w: s.w > 0 && s.w < 60 ? +s.w : DEFAULT_PENS[k].w };
      });
      return out;
    },
    pen: (k: InkTool) => I.pens()[k],
    setPen(k: InkTool, patch: Partial<InkPen>) {
      const all = I.pens();
      all[k] = Object.assign({}, all[k], patch);
      App.prefs.set('inkPens', all);
      I.applyPenColors();
      if (I.tool !== k) I.setTool(k); else I.updateCursor();
    },
    /** The pen buttons show their colour (a bar under the icon). */
    applyPenColors() {
      const P = I.pens(), st = document.documentElement.style;
      st.setProperty('--ink-p', P.p.color);
      st.setProperty('--ink-c', P.c.color);
      st.setProperty('--ink-h', P.h.color);
    },
    /** The pointer over the page: a dot of the pen's colour and size, an eraser, or a crosshair. */
    updateCursor() {
      const tl = I.tool, z = L().zoom || 1;
      let cur = '';
      const url = (svg: string, x: number, y: number) => `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, crosshair`;
      if (isPen(tl)) {
        const p = I.pen(tl as InkTool), d = Math.max(4, Math.min(36, p.w * z)), s = Math.ceil(d + 4), c = s / 2;
        cur = url(tl === 'h'
          ? `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><rect x="${c - d / 2}" y="${c - d / 2}" width="${d}" height="${d}" rx="1" fill="${p.color}" fill-opacity=".6" stroke="#606060" stroke-width=".8"/></svg>`
          : `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}"><circle cx="${c}" cy="${c}" r="${d / 2}" fill="${p.color}" stroke="#fff" stroke-width="1"/><circle cx="${c}" cy="${c}" r="${d / 2 + 0.6}" fill="none" stroke="#000" stroke-opacity=".35" stroke-width=".6"/></svg>`, c, c);
      } else if (tl === 'eraser') {
        cur = url('<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22"><path d="M8 19l-5-5L13 4l6 6-9 9z" fill="#fff" stroke="#333" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 19l-5-5 4-4 6 6-4 3z" fill="#f48fb1" stroke="#333" stroke-width="1.2" stroke-linejoin="round"/></svg>', 5, 17);
      } else if (tl === 'lasso') cur = 'crosshair';
      document.body.style.setProperty('--ink-cursor', cur || 'auto');
    },
    /** Colours and thicknesses of a pen (the pen button's menu). */
    penPanel(k: InkTool) {
      const pen = I.pen(k), box = el('div', { class: 'ink-panel' });
      box.appendChild(el('div', { class: 'cp-head', text: t('ink.thickness') }));
      const row = el('div', { class: 'ink-thick' });
      THICK[k].forEach((mm) => {
        const px = mm * MM, d = Math.max(2, Math.min(20, k === 'h' ? px * 0.55 : px * 1.5 + 1.5));
        const num = String(mm).replace('.', App.i18n.lang === 'de' ? ',' : '.');   // German writes 0,5
        const label = String(mm).replace('.', { ar: '٫', de: ',' }[App.i18n.lang] || '.') + ' ' + t('unit.mm');
        const b = el('button', { class: 'ink-th' + (Math.abs(px - pen.w) < 0.05 ? ' on' : ''), type: 'button', 'aria-label': label },
          el('span', { class: 'ink-dot' + (k === 'h' ? ' sq' : ''), style: { width: d + 'px', height: d + 'px', background: pen.color, opacity: k === 'h' ? '.7' : '1' } }),
          el('span', { class: 'ink-mm', text: num }));
        b.addEventListener('click', () => { App.ui.closeAll(); I.setPen(k, { w: px }); });
        row.appendChild(b);
      });
      box.appendChild(row);
      box.appendChild(el('div', { class: 'msep' }));
      box.appendChild(App.ui.colorPanel({ title: t('ink.colors'), palette: k === 'h' ? 'highlight' : undefined, onPick: (c) => { if (c) I.setPen(k, { color: c }); } }));
      return box;
    },

    /* ---------------- the strokes of a drawing ---------------- */
    encode: (list: InkStroke[]) => list.map((s) => `${s.tool};${s.color.toUpperCase()};${r2(s.w)};${s.pts.map((p) => r1(p[0]) + ',' + r1(p[1])).join(' ')}`).join('|'),
    /** Strokes from data-ink; anything malformed is left out. */
    decode(str: string): InkStroke[] {
      const out: InkStroke[] = [];
      for (const part of String(str || '').slice(0, 4e6).split('|')) {
        const [tool, color, w, pts] = part.split(';');
        if (!/^[pch]$/.test(tool || '') || !HEX.test(color || '') || !(+w > 0 && +w < 100) || !pts) continue;
        const P = pts.trim().split(/\s+/).map((xy) => xy.split(',').map(Number)).filter((p) => p.length === 2 && isFinite(p[0]) && isFinite(p[1]) && Math.abs(p[0]) < 1e5 && Math.abs(p[1]) < 1e5);
        if (P.length) out.push({ tool: tool as InkTool, color: color.toUpperCase(), w: +w, pts: P });
      }
      return out;
    },
    strokes: (sh): InkStroke[] => I.decode(sh.dataset.ink),
    store(sh, list: InkStroke[], iw: number, ih: number) {
      sh.dataset.ink = I.encode(list);
      sh.dataset.inkw = String(r2(Math.max(0.1, iw)));
      sh.dataset.inkh = String(r2(Math.max(0.1, ih)));
    },
    /** How much the drawing was stretched since its strokes were recorded. */
    scale(sh) {
      const { w, h } = S().size(sh), iw = num(sh.dataset.inkw, w) || w || 1, ih = num(sh.dataset.inkh, h) || h || 1;
      return { sx: w / iw, sy: h / ih };
    },
    /** SVG path through the points, smoothed with quadratic curves through the midpoints. */
    pathD(pts: number[][], sx: number, sy: number) {
      const P = pts.map(([x, y]) => [r2(x * sx), r2(y * sy)]);
      if (P.length === 1) return `M${P[0][0]} ${P[0][1]}l.01 0`;
      let d = `M${P[0][0]} ${P[0][1]}`;
      for (let i = 1; i < P.length - 1; i++) d += `Q${P[i][0]} ${P[i][1]} ${r2((P[i][0] + P[i + 1][0]) / 2)} ${r2((P[i][1] + P[i + 1][1]) / 2)}`;
      return d + `L${P[P.length - 1][0]} ${P[P.length - 1][1]}`;
    },
    strokeAttrs: (s: InkStroke) => `fill="none" stroke="${s.color}" stroke-width="${r2(s.w)}" stroke-linecap="round" stroke-linejoin="round"${s.tool === 'h' ? ' stroke-opacity="0.5"' : s.tool === 'c' ? ' stroke-opacity="0.82" filter="url(#q-ink-grain)"' : ''}`,
    render(sh) {
      const { w, h } = S().size(sh), { sx, sy } = I.scale(sh), fl = S().flips(sh), list = I.strokes(sh);
      const grain = list.some((s) => s.tool === 'c')
        ? '<defs><filter id="q-ink-grain" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.55" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></defs>' : '';
      const body = list.map((s) => `<path class="ink-stroke" d="${I.pathD(s.pts, sx, sy)}" ${I.strokeAttrs(s)}/>`).join('');
      const tf = fl.h || fl.v ? ` style="transform:scale(${fl.h ? -1 : 1},${fl.v ? -1 : 1})"` : '';
      const tmp = document.createElement('span');
      tmp.innerHTML = `<svg class="shape-svg" xmlns="http://www.w3.org/2000/svg" width="${r2(w)}" height="${r2(h)}" overflow="visible" aria-hidden="true"${tf}>${grain}${body}</svg>`;
      const old = sh.querySelector(':scope > svg');
      if (old) old.replaceWith(tmp.firstChild); else sh.insertBefore(tmp.firstChild, sh.firstChild);
    },
    /** The strokes of a drawing in document px, with its size, flips and rotation applied. */
    docStrokes(sh): InkStroke[] {
      const b = S().box(sh), { sx, sy } = I.scale(sh), fl = S().flips(sh), r = S().rot(sh), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      return I.strokes(sh).map((s) => Object.assign({}, s, { pts: s.pts.map(([x, y]) => {
        let lx = x * sx, ly = y * sy;
        if (fl.h) lx = b.w - lx;
        if (fl.v) ly = b.h - ly;
        let [dx, dy] = [lx - b.w / 2, ly - b.h / 2];
        if (r) [dx, dy] = rot2(dx, dy, r);
        return [cx + dx, cy + dy];
      }) }));
    },
    bboxOf(list: InkStroke[]) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const s of list) { const m = s.w / 2 + 1; for (const [x, y] of s.pts) { x0 = Math.min(x0, x - m); y0 = Math.min(y0, y - m); x1 = Math.max(x1, x + m); y1 = Math.max(y1, y + m); } }
      return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
    },
    shift: (s: InkStroke, dx: number, dy: number): InkStroke => Object.assign({}, s, { pts: s.pts.map(([x, y]) => [x + dx, y + dy]) }),
    /** A new drawing holding strokes given in document px (null when there is nowhere to anchor it). */
    create(list: InkStroke[]) {
      const b = I.bboxOf(list);
      const sh = S().build('ink', { w: b.w, h: b.h });
      I.store(sh, list.map((s) => I.shift(s, -b.x, -b.y)), b.w, b.h);
      if (!S().place(sh, b)) return null;
      S().render(sh);
      return sh;
    },
    /** Give a drawing these strokes (document px), its box fitted around them; with none left it goes away. The
     *  drawing ends up unrotated and unflipped: its turn and mirror are baked into the points, so nothing moves. */
    refit(sh, list: InkStroke[]) {
      if (!list.length) { sh.remove(); if (I.active === sh) I.active = null; return; }
      const b = I.bboxOf(list);
      delete sh.dataset.rot;
      delete sh.dataset.flip;
      I.store(sh, list.map((s) => I.shift(s, -b.x, -b.y)), b.w, b.h);
      S().setBox(sh, b);
      S().reanchor(sh);
      S().render(sh);
    },
    /** Shape Format › Shape Outline and Weight on a drawing: the colour or thickness of all its strokes. */
    recolor(sh, c: string) { if (HEX.test(c || '')) I.restyle(sh, (s) => { s.color = c.toUpperCase(); }); },
    setWidth(sh, px: number) { if (px > 0 && px < 100) I.restyle(sh, (s) => { s.w = px; }); },
    restyle(sh, fn: (s: InkStroke) => void) {
      const list = I.strokes(sh);
      list.forEach(fn);
      const { w, h } = S().size(sh);
      I.store(sh, list, num(sh.dataset.inkw, w), num(sh.dataset.inkh, h));
    },
    /** A checked drawing from one found in pasted or opened HTML. */
    rebuild(src) {
      const list = I.decode(src.getAttribute('data-ink'));
      if (!list.length) return null;
      const w = parseFloat(src.style.width) || 1, h = parseFloat(src.style.height) || 1;
      const sh = S().build('ink', { w, h, z: num(src.getAttribute('data-z'), 1) });
      const iw = parseFloat(src.getAttribute('data-inkw')), ih = parseFloat(src.getAttribute('data-inkh'));
      I.store(sh, list, iw > 0 ? iw : w, ih > 0 ? ih : h);
      const wrap = src.getAttribute('data-wrap');
      if (wrap && S().WRAPS.includes(wrap)) sh.dataset.wrap = wrap;
      const rot = parseFloat(src.getAttribute('data-rot'));
      if (rot) sh.dataset.rot = String(U.round(rot, 2));
      const flip = src.getAttribute('data-flip');
      if (flip && /^h?v?$/.test(flip)) sh.dataset.flip = flip;
      if (src.style.left) sh.style.left = U.round(parseFloat(src.style.left) || 0, 2) + 'px';
      if (src.style.top) sh.style.top = U.round(parseFloat(src.style.top) || 0, 2) + 'px';
      ['data-vrel', 'data-py'].forEach((a) => { const v = src.getAttribute(a); if (v && /^[-\w.]{1,16}$/.test(v)) sh.setAttribute(a, v); });
      S().render(sh);
      return sh;
    },

    /* ---------------- drawing on the page ---------------- */
    onDown(e: PointerEvent) {
      if (!I.tool || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      e.stopPropagation();
      App.ui.closeAll();
      const paper = isPen(I.tool) ? I.paperAt(e.clientX, e.clientY) : null;
      if (isPen(I.tool) && !paper) return;                    // off the paper a pen doesn't draw
      const root = e.currentTarget as HTMLElement;
      try { root.setPointerCapture(e.pointerId); } catch (err) { /* the pointer may be gone already */ }
      if (I.tool === 'eraser') I.erase(e, root);
      else if (I.tool === 'lasso') I.lasso(e, root);
      else I.draw(e, root, paper);
    },
    /** Follow one pointer until it is lifted: onMove(event) for every position (coalesced ones too), then onUp(). */
    track(e: PointerEvent, root: HTMLElement, onMove: (ev: PointerEvent) => void, onUp: () => void) {
      const id = e.pointerId;
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        const list = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [];
        (list.length ? list : [ev]).forEach(onMove);
      };
      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        root.removeEventListener('pointermove', move);
        root.removeEventListener('pointerup', up);
        root.removeEventListener('pointercancel', up);
        onUp();
      };
      root.addEventListener('pointermove', move);
      root.addEventListener('pointerup', up);
      root.addEventListener('pointercancel', up);
    },
    /** An SVG over the page (document px) for the stroke or loop being drawn. */
    liveSvg(attrs: string) {
      const tmp = document.createElement('div');
      tmp.innerHTML = `<svg class="ink-live" xmlns="http://www.w3.org/2000/svg" width="1" height="1" overflow="visible"><path ${attrs}/></svg>`;
      const svg = tmp.firstChild as SVGSVGElement;
      document.getElementById('overlay').appendChild(svg);
      return svg;
    },
    /** A pen stroke on the sheet of paper it starts on (paper: its box). Where the pointer leaves the paper the stroke
     *  is cut off, half its width inside the edge so that none of the ink, its round ends included, lies outside. */
    draw(e: PointerEvent, root: HTMLElement, paper: { x: number; y: number; w: number; h: number }) {
      const tool = I.tool as InkTool, pen = I.pen(tool), pts: number[][] = [];
      const st: InkStroke = { tool, color: pen.color, w: pen.w, pts };
      const m = Math.min(pen.w / 2, paper.w / 4, paper.h / 4);
      const box = { x0: paper.x + m, y0: paper.y + m, x1: paper.x + paper.w - m, y1: paper.y + paper.h - m };
      const live = I.liveSvg(I.strokeAttrs(st).replace(/ filter="[^"]*"/, '')), path = live.firstChild as SVGPathElement;
      const add = (ev: PointerEvent) => {
        const p = S().toDoc(ev.clientX, ev.clientY), last = pts[pts.length - 1];
        if (!last || Math.hypot(p.x - last[0], p.y - last[1]) * (L().zoom || 1) >= 0.6) pts.push([p.x, p.y]);
      };
      const show = () => path.setAttribute('d', clipToBox(pts, box).map((q) => I.pathD(q, 1, 1)).join(''));
      add(e);
      show();
      I.track(e, root, (ev) => { add(ev); show(); }, () => { live.remove(); I.finishStroke(st, clipToBox(pts, box)); });
    },
    /** A finished stroke (the pieces of it on the paper) goes into a drawing: the one just drawn or one it touches,
     *  otherwise a new one. */
    finishStroke(st: InkStroke, pieces: number[][][]) {
      const eps = 0.3 / (L().zoom || 1);
      const list: InkStroke[] = pieces.map((q) => Object.assign({}, st, { pts: simplify(q, eps) }));
      if (!list.length) return;
      if (list.length === 1 && I.toShape && st.tool !== 'h' && I.toShapeStroke(list[0])) return;
      const box = I.bboxOf(list);
      E().change(() => {
        const target = I.target(box);
        if (target) { I.refit(target, I.docStrokes(target).concat(list)); I.active = target; }
        else I.active = I.create(list);
      }, { focus: false });
      if (I.active && S().TEXT_WRAPS.has(S().wrap(I.active))) L().schedule();
    },
    /** The drawing a new stroke (its box in document px) should join: the one just drawn, or one it touches. */
    target(b) {
      const near = (sh) => { const a = S().bounds(sh), m = 18; return a.x - m < b.x + b.w && b.x < a.x + a.w + m && a.y - m < b.y + b.h && b.y < a.y + a.h + m; };
      const ok = (sh) => sh && sh.isConnected && I.isInk(sh) && S().wrap(sh) !== 'inline' && !sh.parentNode.closest('td, th, .shape') && near(sh);
      if (ok(I.active)) return I.active;
      return I.drawings().filter(ok).sort((a, c) => num(c.dataset.z, 0) - num(a.dataset.z, 0))[0] || null;
    },

    /* ---------------- Eraser and Lasso Select ---------------- */
    /** Rub out every stroke the eraser touches (one undo step for the whole rub). */
    erase(e: PointerEvent, root: HTMLElement) {
      let changed = false, last: number[] = null;
      App.history.before();
      const rub = (ev: PointerEvent) => {
        const q = S().toDoc(ev.clientX, ev.clientY), p = [q.x, q.y], tol = 5 / (L().zoom || 1);
        const from = last || p;
        last = p;
        for (const sh of I.drawings()) {
          const bb = S().bounds(sh), m = tol + 30;
          if (Math.max(p[0], from[0]) < bb.x - m || Math.min(p[0], from[0]) > bb.x + bb.w + m || Math.max(p[1], from[1]) < bb.y - m || Math.min(p[1], from[1]) > bb.y + bb.h + m) continue;
          const list = I.docStrokes(sh);
          const keep = list.filter((s) => !I.touches(s, from, p, tol + s.w / 2));
          if (keep.length !== list.length) { I.refit(sh, keep); changed = true; }
        }
      };
      rub(e);
      I.track(e, root, rub, () => {
        if (!changed) return;
        App.history.commit();
        L().paginate();
        E().updateState();
        App.emit('change');
      });
    },
    /** Does the eraser's path from a to b come within tol of the stroke? */
    touches(s: InkStroke, a: number[], b: number[], tol: number) {
      const P = s.pts;
      for (let i = 0; i < P.length; i++) {
        if (segDist(P[i], a, b) <= tol) return true;
        if (i && segDist(b, P[i - 1], P[i]) <= tol) return true;
      }
      return false;
    },
    /** Draw a loop: the strokes inside it become a drawing of their own, selected (move, resize or delete them). */
    lasso(e: PointerEvent, root: HTMLElement) {
      const poly: number[][] = [];
      const live = I.liveSvg('class="ink-lasso" fill="rgba(43,87,154,.07)" stroke="#2b579a" stroke-width="1" stroke-dasharray="4 3"'), path = live.firstChild as SVGPathElement;
      const add = (ev: PointerEvent) => { const p = S().toDoc(ev.clientX, ev.clientY); poly.push([p.x, p.y]); path.setAttribute('d', 'M' + poly.map((q) => r1(q[0]) + ' ' + r1(q[1])).join('L') + 'Z'); };
      add(e);
      I.track(e, root, add, () => {
        live.remove();
        if (poly.length < 3) return;
        const picked: { sh: HTMLElement; i: number; s: InkStroke }[] = [];
        for (const sh of I.drawings()) I.docStrokes(sh).forEach((s, i) => {
          const inside = s.pts.filter((p) => inPolygon(p, poly)).length;
          if (inside && inside >= s.pts.length * 0.6) picked.push({ sh, i, s });
        });
        if (!picked.length) return;
        const owners = Array.from(new Set(picked.map((x) => x.sh)));
        if (owners.length === 1 && picked.length === I.strokes(owners[0]).length) { I.setTool(null); S().select(owners[0]); return; }
        let made = null;
        E().change(() => {
          owners.forEach((sh) => { const drop = new Set(picked.filter((x) => x.sh === sh).map((x) => x.i)); I.refit(sh, I.docStrokes(sh).filter((_, i) => !drop.has(i))); });
          made = I.create(picked.map((x) => x.s));
        }, { focus: false });
        I.setTool(null);
        if (made) S().select(made);
      });
    },

    /* ---------------- Ink to Shape ---------------- */
    toShapeStroke(st: InkStroke) {
      const g = I.recognize(st.pts);
      if (!g) return false;
      E().change(() => {
        const sh = S().build(g.type, { w: g.w, h: g.h, fill: 'none', line: st.color, lw: r2(Math.max(0.5, st.w)) });
        if (g.adj) sh.dataset.adj = g.adj.join(',');
        if (g.flip) sh.dataset.flip = g.flip;
        if (g.rot) sh.dataset.rot = String(g.rot);
        if (S().place(sh, g)) S().render(sh);
      }, { focus: false });
      return true;
    },
    /** What a stroke (document px) looks like: a line, rectangle, diamond, triangle or oval, with its box; or null. */
    recognize(pts: number[][]): { type: string; x: number; y: number; w: number; h: number; flip?: string; rot?: number; adj?: number[] } | null {
      if (pts.length < 2) return null;
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0, diag = Math.hypot(w, h);
      if (diag < 14) return null;
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const a = pts[0], b = pts[pts.length - 1], ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // a line: every point close to the segment between the ends
      if (ab > 0.85 * len && Math.max(...pts.map((p) => segDist(p, a, b))) < Math.max(4, ab * 0.06)) {
        return { type: 'line', x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]), flip: (a[0] > b[0] ? 'h' : '') + (a[1] > b[1] ? 'v' : '') || undefined };
      }
      if (ab > Math.max(18, 0.25 * diag)) return null; // not closed
      const box = { x: x0, y: y0, w, h };
      // corners: simplify the loop, then drop the joints that are almost straight
      let poly = simplify(pts.concat([a]), 0.09 * diag).slice(0, -1);
      for (let changed = true; changed && poly.length > 2;) {
        changed = false;
        for (let i = 0; i < poly.length; i++) {
          const p0 = poly[(i + poly.length - 1) % poly.length], p1 = poly[i], p2 = poly[(i + 1) % poly.length];
          const t1 = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), t2 = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
          let turn = Math.abs(t2 - t1);
          if (turn > Math.PI) turn = 2 * Math.PI - turn;
          if (turn < 0.45 || Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) < 0.08 * diag) { poly.splice(i, 1); changed = true; break; }
        }
      }
      const near = (p, q, k) => Math.hypot(p[0] - q[0], p[1] - q[1]) < k * diag;
      if (poly.length === 4) {
        const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], mids = [[x0 + w / 2, y0], [x1, y0 + h / 2], [x0 + w / 2, y1], [x0, y0 + h / 2]];
        if (corners.every((c) => poly.some((p) => near(p, c, 0.2)))) return Object.assign({ type: 'rect' }, box);
        if (mids.every((c) => poly.some((p) => near(p, c, 0.2)))) return Object.assign({ type: 'diamond' }, box);
      }
      if (poly.length === 3) {
        const tol = 0.22;
        const top = poly.filter((p) => p[1] - y0 < tol * h), bottom = poly.filter((p) => y1 - p[1] < tol * h);
        const left = poly.filter((p) => p[0] - x0 < tol * w), right = poly.filter((p) => x1 - p[0] < tol * w);
        const adjOf = (k: number) => [Math.round(Math.max(0, Math.min(1, k)) * 100000)];
        const make = (apexAt: number, flipV: boolean) => (apexAt < 0.12 || apexAt > 0.88
          ? Object.assign({ type: 'rtTriangle', flip: ((apexAt > 0.5) ? 'h' : '') + (flipV ? 'v' : '') || undefined }, box)
          : Object.assign({ type: 'triangle', adj: adjOf(apexAt), flip: flipV ? 'v' : undefined }, box));
        if (top.length === 1 && bottom.length === 2) return make((top[0][0] - x0) / (w || 1), false);   // pointing up
        if (bottom.length === 1 && top.length === 2) return make((bottom[0][0] - x0) / (w || 1), true); // pointing down
        if ((left.length === 1 && right.length === 2) || (right.length === 1 && left.length === 2)) {      // pointing sideways
          const apex = left.length === 1 ? left[0] : right[0], cx = x0 + w / 2, cy = y0 + h / 2;
          const k = left.length === 1 ? (y1 - apex[1]) / (h || 1) : (apex[1] - y0) / (h || 1);
          return { type: 'triangle', adj: adjOf(k), rot: left.length === 1 ? 270 : 90, x: cx - h / 2, y: cy - w / 2, w: h, h: w };
        }
      }
      // an oval: the points keep about the same "radius" from the centre of their box
      const cx = x0 + w / 2, cy = y0 + h / 2, rx = Math.max(1, w / 2), ry = Math.max(1, h / 2);
      const err = pts.reduce((sum, [x, y]) => sum + Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1), 0) / pts.length;
      if (err < 0.15 && poly.length > 4 || err < 0.1) return Object.assign({ type: 'ellipse' }, box);
      return null;
    },

    /* ---------------- Ink Replay ---------------- */
    /** Draw the ink again in the order it was made: the selected drawing, or all of them. Esc or a click stops. */
    replay() {
      I.stopReplay();
      const cur = S().current();
      const list = cur && I.isInk(cur) ? [cur] : I.drawings().sort((a, b) => num(a.dataset.z, 0) - num(b.dataset.z, 0));
      const paths = list.flatMap((sh) => Array.from(sh.querySelectorAll(':scope > svg path.ink-stroke')) as SVGPathElement[]);
      if (!paths.length) return;
      let delay = 0;
      const anims = paths.map((p) => {
        const len = Math.max(1, p.getTotalLength()), dur = Math.min(1400, Math.max(160, len * 3));
        p.style.strokeDasharray = `${len} ${len + 20}`;
        const a = p.animate([{ strokeDashoffset: len, opacity: 0 }, { strokeDashoffset: len, opacity: 1, offset: 0.001 }, { strokeDashoffset: 0, opacity: 1 }], { duration: dur, delay, fill: 'both', easing: 'ease-in-out' });
        delay += dur + 90;
        return a;
      });
      I.replaying = { paths, anims };
      document.body.classList.add('ink-replaying');
      Promise.all(anims.map((a) => a.finished)).then(() => I.stopReplay(), () => {});
      setTimeout(() => window.addEventListener('pointerdown', () => I.stopReplay(), { once: true, capture: true }), 0);
    },
    stopReplay() {
      const r = I.replaying;
      if (!r) return;
      I.replaying = null;
      r.anims.forEach((a) => a.cancel());
      r.paths.forEach((p) => { p.style.removeProperty('stroke-dasharray'); if (!p.getAttribute('style')) p.removeAttribute('style'); });
      document.body.classList.remove('ink-replaying');
    },
  };
  export const ink = I;

  /* ---------------- commands (the Draw tab) ---------------- */
  App.commands.registerAll({
    drawSelect: { label: 'cmd.drawSelect', tip: 'tip.drawSelect', icon: 'select', active: () => !I.tool, run: () => I.setTool(null) },
    drawLasso: { label: 'cmd.drawLasso', tip: 'tip.drawLasso', icon: 'lasso', active: () => I.tool === 'lasso', run: () => I.setTool(I.tool === 'lasso' ? null : 'lasso') },
    drawEraser: { label: 'cmd.drawEraser', tip: 'tip.drawEraser', icon: 'eraser', active: () => I.tool === 'eraser', run: () => I.setTool(I.tool === 'eraser' ? null : 'eraser') },
    drawPen: { label: 'cmd.drawPen', tip: 'tip.drawPen', icon: 'inkPen', active: () => I.tool === 'p', run: () => I.pick('p') },
    drawPencil: { label: 'cmd.drawPencil', tip: 'tip.drawPencil', icon: 'inkPencil', active: () => I.tool === 'c', run: () => I.pick('c') },
    drawHighlighter: { label: 'cmd.drawHighlighter', tip: 'tip.drawHighlighter', icon: 'inkHighlighter', active: () => I.tool === 'h', run: () => I.pick('h') },
    inkToShape: { label: 'cmd.inkToShape', tip: 'tip.inkToShape', icon: 'inkToShape', active: () => I.toShape, run: () => {
      I.toShape = !I.toShape;
      if (I.toShape && I.tool !== 'p' && I.tool !== 'c') I.setTool('p'); else E().updateState();
    } },
    inkReplay: { label: 'cmd.inkReplay', tip: 'tip.inkReplay', icon: 'inkReplay', enabled: () => !!(E().el && E().el.querySelector('.shape[data-shape="ink"]')), run: () => I.replay() },
  });
}

/* Qalam — the shape library (Insert › Shapes), organised like Microsoft Word's gallery.
 *
 * Each shape: { ar, en, de, prst, adj, paths(w, h, adj) → [{ d, fill?, evenodd? }], handles?, text?, kind? }
 *   prst     DrawingML preset name, used when saving to Word (and recognised when opening)
 *   adj      default adjust values, in DrawingML units (mostly 1/100000 of the shorter side), so shapes
 *            round-trip exactly with Word; the yellow handles change them
 *   paths    SVG path data for a w×h box. fill: 'norm' (default) | 'dark' | 'light' | 'none' (outline only)
 *   handles  [{ p(w,h,a) → [x,y], s(w,h,x,y,a) → newAdj }]  — adjustment handles
 *   text     (w,h,a) → [left, top, right, bottom] — where text goes inside the shape
 *   kind     'line' for lines/connectors (two end points, no fill)
 * Add a shape: put a definition in DEFS and its id in a category below. */
namespace App {
  /** One shape of the gallery (see the description above). */
  export interface ShapeDef {
    ar: string; en: string; prst: string; id?: string;
    adj?: number[]; adjNames?: string[];
    paths?: ((w: number, h: number, adj?: number[]) => { d: string; fill?: string; evenodd?: boolean }[]) | null;
    handles?: { p: (w: number, h: number, a: number[]) => number[]; s: (w: number, h: number, x: number, y: number, a: number[]) => number[] }[];
    text?: (w: number, h: number, a: number[]) => number[];
    kind?: 'line'; arrows?: string; route?: string; style?: string; callout?: boolean; picture?: boolean; ink?: boolean;
    thumb?: any; size?: any;
    [key: string]: any;
  }
  const f = (n) => String(Math.round(n * 100) / 100);
  const pt = (x, y) => f(x) + ' ' + f(y);
  const poly = (ps) => 'M' + ps.map((p) => pt(p[0], p[1])).join('L') + 'Z';
  const ell = (cx, cy, rx, ry) => `M${pt(cx - rx, cy)}A${f(rx)} ${f(ry)} 0 1 0 ${pt(cx + rx, cy)}A${f(rx)} ${f(ry)} 0 1 0 ${pt(cx - rx, cy)}Z`;
  const rad = (d) => (d * Math.PI) / 180;
  const onE = (cx, cy, rx, ry, deg) => [cx + rx * Math.cos(rad(deg)), cy + ry * Math.sin(rad(deg))];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ss = (w, h) => Math.max(0.001, Math.min(w, h));
  const A = (a, i, d) => (a && a[i] != null && !isNaN(a[i]) ? +a[i] : d);
  const one = (d, extra?) => [Object.assign({ d }, extra || {})];
  /** Scale points of a figure so it exactly fills the box (like Word's regular polygons). */
  const fitPts = (ps, w, h) => {
    const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return ps.map(([x, y]) => [((x - x0) / (x1 - x0 || 1)) * w, ((y - y0) / (y1 - y0 || 1)) * h]);
  };
  const regular = (n, start) => Array.from({ length: n }, (_, i) => onE(0, 0, 1, 1, start + (i * 360) / n));
  const star = (n, ratio, w, h) => {
    const ps = [];
    for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ratio : 1; ps.push(onE(w / 2, h / 2, (w / 2) * r, (h / 2) * r, -90 + (i * 180) / n)); }
    return poly(ps);
  };
  const rrect = (x, y, w, h, r) => {
    r = clamp(r, 0, Math.min(w, h) / 2);
    if (!r) return poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    return `M${pt(x + r, y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${pt(x + w, y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${pt(x + w - r, y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${pt(x, y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${pt(x + r, y)}Z`;
  };
  const adjHandle = (getP, setA) => ({ p: getP, s: setA });
  // a handle moving along x that sets one value relative to the shorter side
  const hx = (i, max, at?) => adjHandle((w, h, a) => [A(a, i, 0) * ss(w, h) / 100000, at ? at(h) : 0], (w, h, x, y, a) => { const n = a.slice(); n[i] = Math.round(clamp((x / ss(w, h)) * 100000, 0, max)); return n; });

  /* ---------------- arrows (right-pointing base, turned for the others) ---------------- */
  function arrowPts(w, h, a, dir) {
    const vert = dir === 'up' || dir === 'down';
    const W = vert ? h : w, H = vert ? w : h; // draw as a right arrow in W×H, then turn
    const sh = (H * clamp(A(a, 0, 50000), 0, 100000)) / 100000, hl = (Math.min(W, H) * clamp(A(a, 1, 50000), 0, 100000 * W / Math.min(W, H))) / 100000;
    const y1 = (H - sh) / 2, y2 = y1 + sh, x1 = W - hl;
    const ps = [[0, y1], [x1, y1], [x1, 0], [W, H / 2], [x1, H], [x1, y2], [0, y2]];
    return vert ? ps.map(([x, y]) => (dir === 'down' ? [w - y * (w / H), x * (h / W)] : [y * (w / H), h - x * (h / W)])) : dir === 'left' ? ps.map(([x, y]) => [w - x, y]) : ps;
  }
  const arrowHandle = (dir) => adjHandle(
    (w, h, a) => { const p = arrowPts(w, h, a, dir); return p[1]; },
    (w, h, x, y, a) => {
      const vert = dir === 'up' || dir === 'down';
      const W = vert ? h : w, H = vert ? w : h, S = Math.min(W, H);
      let along, across; // distance of the head base from the tip, shaft half thickness
      if (dir === 'right') { along = w - x; across = Math.abs(h / 2 - y); }
      else if (dir === 'left') { along = x; across = Math.abs(h / 2 - y); }
      else if (dir === 'down') { along = h - y; across = Math.abs(w / 2 - x); }
      else { along = y; across = Math.abs(w / 2 - x); }
      return [Math.round(clamp((across * 2 / H) * 100000, 0, 100000)), Math.round(clamp((along / S) * 100000, 0, (W / S) * 100000))];
    });
  const blockArrow = (dir, ar, en, de) => ({ ar, en, de, prst: dir + 'Arrow', adj: [50000, 50000], paths: (w, h, a) => one(poly(arrowPts(w, h, a, dir))), handles: [arrowHandle(dir)] });

  function dblArrow(w, h, a, vert) {
    const W = vert ? h : w, H = vert ? w : h, S = Math.min(W, H);
    const sh = (H * A(a, 0, 50000)) / 100000, hl = Math.min(W / 2, (S * A(a, 1, 50000)) / 100000);
    const y1 = (H - sh) / 2, y2 = y1 + sh;
    const ps = [[0, H / 2], [hl, 0], [hl, y1], [W - hl, y1], [W - hl, 0], [W, H / 2], [W - hl, H], [W - hl, y2], [hl, y2], [hl, H]];
    return vert ? ps.map(([x, y]) => [y * (w / H), x * (h / W)]) : ps;
  }

  function quadArrow(w, h, a) {
    const S = ss(w, h), s = (S * A(a, 0, 22500)) / 100000 / 2, hw = (S * A(a, 1, 22500)) / 100000, hl = (S * A(a, 2, 22500)) / 100000;
    const cx = w / 2, cy = h / 2;
    return poly([[cx, 0], [cx + hw, hl], [cx + s, hl], [cx + s, cy - s], [w - hl, cy - s], [w - hl, cy - hw], [w, cy], [w - hl, cy + hw], [w - hl, cy + s], [cx + s, cy + s],
      [cx + s, h - hl], [cx + hw, h - hl], [cx, h], [cx - hw, h - hl], [cx - s, h - hl], [cx - s, cy + s], [hl, cy + s], [hl, cy + hw], [0, cy], [hl, cy - hw], [hl, cy - s], [cx - s, cy - s], [cx - s, hl], [cx - hw, hl]]);
  }

  /** A curved block arrow (drawn for "right": sweeping down the left side, pointing right at the bottom). */
  function curvedArrow(w, h, dir) {
    const vert = dir === 'up' || dir === 'down';
    const W = vert ? h : w, H = vert ? w : h;
    const t = H * 0.18, hw = H * 0.2, hl = W * 0.42;
    const yc = H - hw; // centre line of the arrow head
    const cx = W, ry1 = yc / 2 + t / 2, ry2 = ry1 - t, cy = yc - ry1 + t / 2;
    const ps = [];
    for (let k = 0; k <= 16; k++) { const th = 270 - (k * 180) / 16; ps.push(onE(cx, cy, W - hl * 0.15, ry1, th)); }
    const outerEnd = ps[ps.length - 1];
    const head = [[W - hl, yc - hw], [W, yc], [W - hl, H]];
    const inner = [];
    for (let k = 16; k >= 0; k--) { const th = 270 - (k * 180) / 16; inner.push(onE(cx, cy, W - hl * 0.15 - t, ry2, th)); }
    let pts = ps.concat([[W - hl, outerEnd[1]], head[0], head[1], head[2], [W - hl, inner[0][1]]], inner);
    pts = pts.map(([x, y]) => [clamp(x, 0, W), clamp(y, 0, H)]);
    if (dir === 'left') pts = pts.map(([x, y]) => [W - x, y]);
    if (dir === 'down') pts = pts.map(([x, y]) => [W - y, x]).map(([x, y]) => [(x / H) * w, (y / W) * h]);
    if (dir === 'up') pts = pts.map(([x, y]) => [y, W - x]).map(([x, y]) => [(x / H) * w, (y / W) * h]);
    return poly(pts);
  }

  /** Arrow callouts: a box with an arrow. dir = right/left/up/down. */
  function arrowCallout(w, h, a, dir) {
    const vert = dir === 'up' || dir === 'down';
    const W = vert ? h : w, H = vert ? w : h, S = Math.min(W, H);
    const sh = (S * A(a, 0, 25000)) / 100000 / 2, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000;
    const bw = (W * A(a, 3, 64977)) / 100000, c = H / 2;
    const ps = [[0, 0], [bw, 0], [bw, c - sh], [W - hl, c - sh], [W - hl, c - hw], [W, c], [W - hl, c + hw], [W - hl, c + sh], [bw, c + sh], [bw, H], [0, H]];
    // drawn pointing right in W×H (along × across); map to the requested direction
    return poly(ps.map(([x, y]) => (dir === 'left' ? [w - x, y] : dir === 'down' ? [y, x] : dir === 'up' ? [y, h - x] : [x, y])));
  }
  const calloutText = (dir, i) => (w, h, a) => {
    const f2 = A(a, i, 64977) / 100000;
    if (dir === 'right') return [0, 0, w * f2, h];
    if (dir === 'left') return [w * (1 - f2), 0, w, h];
    if (dir === 'down') return [0, 0, w, h * f2];
    return [0, h * (1 - f2), w, h];
  };

  /* ---------------- callouts with a pointer ---------------- */
  const tipOf = (w, h, a) => [w / 2 + (w * A(a, 0, -20833)) / 100000, h / 2 + (h * A(a, 1, 62500)) / 100000];
  const tipHandle = adjHandle((w, h, a) => tipOf(w, h, a), (w, h, x, y, a) => { const n = a.slice(); n[0] = Math.round(((x - w / 2) / w) * 100000); n[1] = Math.round(((y - h / 2) / h) * 100000); return n; });
  /** Rectangle (optionally rounded) with a wedge pointing at the tip. */
  function wedgeRect(w, h, a, r) {
    const [tx, ty] = tipOf(w, h, a);
    const inside = tx > 0 && tx < w && ty > 0 && ty < h;
    const dx = (tx - w / 2) / w, dy = (ty - h / 2) / h;
    const side = Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 'b' : 't') : dx > 0 ? 'r' : 'l';
    const bw = Math.min(w, h) * 0.13;
    const base = (len, pos) => clamp(pos, bw + r, len - bw - r);
    let path = `M${pt(r, 0)}`;
    // top edge
    if (!inside && side === 't') { const bx = base(w, w / 2 + dx * w * 0.6); path += `L${pt(bx - bw, 0)}L${pt(tx, ty)}L${pt(bx + bw, 0)}`; }
    path += `L${pt(w - r, 0)}` + (r ? `A${f(r)} ${f(r)} 0 0 1 ${pt(w, r)}` : '');
    if (!inside && side === 'r') { const by = base(h, h / 2 + dy * h * 0.6); path += `L${pt(w, by - bw)}L${pt(tx, ty)}L${pt(w, by + bw)}`; }
    path += `L${pt(w, h - r)}` + (r ? `A${f(r)} ${f(r)} 0 0 1 ${pt(w - r, h)}` : '');
    if (!inside && side === 'b') { const bx = base(w, w / 2 + dx * w * 0.6); path += `L${pt(bx + bw, h)}L${pt(tx, ty)}L${pt(bx - bw, h)}`; }
    path += `L${pt(r, h)}` + (r ? `A${f(r)} ${f(r)} 0 0 1 ${pt(0, h - r)}` : '');
    if (!inside && side === 'l') { const by = base(h, h / 2 + dy * h * 0.6); path += `L${pt(0, by + bw)}L${pt(tx, ty)}L${pt(0, by - bw)}`; }
    path += `L${pt(0, r)}` + (r ? `A${f(r)} ${f(r)} 0 0 1 ${pt(r, 0)}` : '') + 'Z';
    return path;
  }
  function wedgeEllipse(w, h, a) {
    const [tx, ty] = tipOf(w, h, a);
    const cx = w / 2, cy = h / 2;
    const ang = (Math.atan2((ty - cy) / h, (tx - cx) / w) * 180) / Math.PI;
    const inside = ((tx - cx) / (w / 2)) ** 2 + ((ty - cy) / (h / 2)) ** 2 < 1;
    if (inside) return ell(cx, cy, w / 2, h / 2);
    const p1 = onE(cx, cy, w / 2, h / 2, ang + 11), p2 = onE(cx, cy, w / 2, h / 2, ang - 11);
    return `M${pt(p1[0], p1[1])}A${f(w / 2)} ${f(h / 2)} 0 1 1 ${pt(p2[0], p2[1])}L${pt(tx, ty)}Z`;
  }
  /** A cloud outline made of bumps around an ellipse. */
  function cloud(w, h, x0?, y0?) {
    x0 = x0 || 0; y0 = y0 || 0;
    const n = 10, ps = [];
    for (let i = 0; i < n; i++) ps.push(onE(x0 + w / 2, y0 + h / 2, w * 0.4, h * 0.36, -100 + (i * 360) / n + (i % 2 ? 6 : 0)));
    let d = `M${pt(ps[0][0], ps[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p = ps[(i + 1) % n], q = ps[i];
      const r = Math.hypot(p[0] - q[0], p[1] - q[1]) * 0.62;
      d += `A${f(r)} ${f(r * 0.92)} 0 0 1 ${pt(p[0], p[1])}`;
    }
    return d + 'Z';
  }

  /* ---------------- flowchart document wave ---------------- */
  const docPath = (x, y, w, h) => `M${pt(x, y)}H${f(x + w)}V${f(y + h * 0.802)}C${pt(x + w * 0.5, y + h * 0.802)} ${pt(x + w * 0.5, y + h * 1.1075)} ${pt(x, y + h * 0.934)}Z`;

  const SEAL1 = [[10800, 5800], [14522, 0], [14155, 5325], [18380, 4457], [16702, 7315], [21097, 8137], [17607, 10475], [21600, 13290], [16837, 12942], [18145, 18095], [14020, 14457], [13247, 19737], [10532, 14935], [8485, 21600], [7715, 15627], [4762, 17617], [5667, 13937], [135, 14587], [3722, 11775], [0, 8615], [4627, 7617], [370, 2295], [7312, 6320], [8352, 2295]];
  const SEAL2 = [[11462, 4342], [14790, 0], [14525, 5777], [18007, 3172], [16380, 6532], [21600, 6645], [16985, 9402], [18270, 11290], [16380, 12310], [18877, 15632], [14640, 14350], [14942, 17370], [12180, 15935], [11612, 18842], [9872, 17370], [8700, 19712], [7527, 18125], [4917, 21600], [4805, 18240], [1285, 17825], [3330, 15370], [0, 12877], [3935, 11592], [1172, 8270], [5372, 7817], [4502, 3625], [8550, 6382], [9722, 1887]];
  const BOLT = [[8458, 0], [12993, 6271], [11062, 7146], [16956, 12226], [14907, 13059], [21600, 21600], [10000, 14891], [12160, 13913], [5022, 9203], [7602, 8007], [0, 3640]];
  const g21 = (list, w, h) => poly(list.map(([x, y]) => [(x / 21600) * w, (y / 21600) * h]));

  const DEFS: Record<string, ShapeDef> = {
    /* ---- pictures (not in the gallery: Insert › Pictures) ---- */
    picture: { ar: 'صورة', en: 'Picture', de: 'Bild', prst: 'rect', picture: true, paths: (w, h) => one(poly([[0, 0], [w, 0], [w, h], [0, h]])) },
    /* ---- ink drawings (not in the gallery: the Draw tab, editor/ink.ts) ---- */
    ink: { ar: 'رسم بالحبر', en: 'Ink', de: 'Freihand', prst: 'rect', ink: true, paths: (w, h) => one(poly([[0, 0], [w, 0], [w, h], [0, h]])) },

    /* ---- lines ---- */
    line: { ar: 'خط', en: 'Line', de: 'Linie', prst: 'line', kind: 'line', arrows: 'none' },
    lineArrow: { ar: 'سهم: خط', en: 'Line Arrow', de: 'Linienpfeil', prst: 'line', kind: 'line', arrows: 'end' },
    lineDoubleArrow: { ar: 'سهم: مزدوج', en: 'Line Arrow: Double', de: 'Linienpfeil: doppelt', prst: 'line', kind: 'line', arrows: 'both' },
    elbow: { ar: 'موصل: مرفقي', en: 'Connector: Elbow', de: 'Verbinder: gewinkelt', prst: 'bentConnector3', kind: 'line', arrows: 'none', route: 'elbow' },
    elbowArrow: { ar: 'موصل: سهم مرفقي', en: 'Connector: Elbow Arrow', de: 'Verbinder: gewinkelt mit Pfeil', prst: 'bentConnector3', kind: 'line', arrows: 'end', route: 'elbow' },
    elbowDoubleArrow: { ar: 'موصل: سهم مرفقي مزدوج', en: 'Connector: Elbow Double-Arrow', de: 'Verbinder: gewinkelt mit Doppelpfeil', prst: 'bentConnector3', kind: 'line', arrows: 'both', route: 'elbow' },
    curved: { ar: 'موصل: منحنٍ', en: 'Connector: Curved', de: 'Verbinder: gekrümmt', prst: 'curvedConnector3', kind: 'line', arrows: 'none', route: 'curve' },
    curvedArrow: { ar: 'موصل: سهم منحنٍ', en: 'Connector: Curved Arrow', de: 'Verbinder: gekrümmt mit Pfeil', prst: 'curvedConnector3', kind: 'line', arrows: 'end', route: 'curve' },
    curvedDoubleArrow: { ar: 'موصل: سهم منحنٍ مزدوج', en: 'Connector: Curved Double-Arrow', de: 'Verbinder: gekrümmt mit Doppelpfeil', prst: 'curvedConnector3', kind: 'line', arrows: 'both', route: 'curve' },

    /* ---- rectangles ---- */
    rect: { ar: 'مستطيل', en: 'Rectangle', de: 'Rechteck', prst: 'rect', paths: (w, h) => one(poly([[0, 0], [w, 0], [w, h], [0, h]])) },
    roundRect: { ar: 'مستطيل: زوايا مستديرة', en: 'Rectangle: Rounded Corners', de: 'Rechteck: abgerundete Ecken', prst: 'roundRect', adj: [16667], paths: (w, h, a) => one(rrect(0, 0, w, h, (ss(w, h) * A(a, 0, 16667)) / 100000)), handles: [hx(0, 50000)] },
    snip1Rect: { ar: 'مستطيل: زاوية واحدة مقطوعة', en: 'Rectangle: Single Corner Snipped', de: 'Rechteck: eine Ecke abgeschnitten', prst: 'snip1Rect', adj: [16667], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(poly([[0, 0], [w - d, 0], [w, d], [w, h], [0, h]])); }, handles: [adjHandle((w, h, a) => [w - (ss(w, h) * A(a, 0, 16667)) / 100000, 0], (w, h, x) => [Math.round(clamp(((w - x) / ss(w, h)) * 100000, 0, 50000))])] },
    snip2SameRect: { ar: 'مستطيل: زاويتان مقطوعتان في جانب واحد', en: 'Rectangle: Top Corners Snipped', de: 'Rechteck: obere Ecken abgeschnitten', prst: 'snip2SameRect', adj: [16667, 0], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(poly([[d, 0], [w - d, 0], [w, d], [w, h], [0, h], [0, d]])); }, handles: [hx(0, 50000)] },
    snip2DiagRect: { ar: 'مستطيل: زاويتان مقطوعتان متقابلتان', en: 'Rectangle: Diagonal Corners Snipped', de: 'Rechteck: diagonal liegende Ecken abgeschnitten', prst: 'snip2DiagRect', adj: [0, 16667], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 1, 16667)) / 100000; return one(poly([[0, 0], [w - d, 0], [w, d], [w, h], [d, h], [0, h - d]])); } },
    snipRoundRect: { ar: 'مستطيل: زاوية مقطوعة وزاوية مستديرة', en: 'Rectangle: Top Corners One Rounded and One Snipped', de: 'Rechteck: obere Ecken, eine abgerundet und eine abgeschnitten', prst: 'snipRoundRect', adj: [16667, 16667], paths: (w, h, a) => { const r = (ss(w, h) * A(a, 0, 16667)) / 100000, d = (ss(w, h) * A(a, 1, 16667)) / 100000; return one(`M${pt(r, 0)}L${pt(w - d, 0)}L${pt(w, d)}L${pt(w, h)}L${pt(0, h)}L${pt(0, r)}A${f(r)} ${f(r)} 0 0 1 ${pt(r, 0)}Z`); } },
    round1Rect: { ar: 'مستطيل: زاوية واحدة مستديرة', en: 'Rectangle: Single Corner Rounded', de: 'Rechteck: eine Ecke abgerundet', prst: 'round1Rect', adj: [16667], paths: (w, h, a) => { const r = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(`M0 0L${pt(w - r, 0)}A${f(r)} ${f(r)} 0 0 1 ${pt(w, r)}L${pt(w, h)}L${pt(0, h)}Z`); } },
    round2SameRect: { ar: 'مستطيل: زاويتان مستديرتان في جانب واحد', en: 'Rectangle: Top Corners Rounded', de: 'Rechteck: obere Ecken abgerundet', prst: 'round2SameRect', adj: [16667, 0], paths: (w, h, a) => { const r = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(`M${pt(r, 0)}L${pt(w - r, 0)}A${f(r)} ${f(r)} 0 0 1 ${pt(w, r)}L${pt(w, h)}L${pt(0, h)}L${pt(0, r)}A${f(r)} ${f(r)} 0 0 1 ${pt(r, 0)}Z`); } },
    round2DiagRect: { ar: 'مستطيل: زاويتان مستديرتان متقابلتان', en: 'Rectangle: Diagonal Corners Rounded', de: 'Rechteck: diagonal liegende Ecken abgerundet', prst: 'round2DiagRect', adj: [16667, 0], paths: (w, h, a) => { const r = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(`M${pt(r, 0)}L${pt(w, 0)}L${pt(w, h - r)}A${f(r)} ${f(r)} 0 0 1 ${pt(w - r, h)}L${pt(0, h)}L${pt(0, r)}A${f(r)} ${f(r)} 0 0 1 ${pt(r, 0)}Z`); } },

    /* ---- basic shapes ---- */
    textbox: { ar: 'مربع نص', en: 'Text Box', de: 'Textfeld', prst: 'rect', style: 'textbox', paths: (w, h) => one(poly([[0, 0], [w, 0], [w, h], [0, h]])) },
    ellipse: { ar: 'شكل بيضاوي', en: 'Oval', de: 'Ellipse', prst: 'ellipse', paths: (w, h) => one(ell(w / 2, h / 2, w / 2, h / 2)), text: (w, h) => [w * 0.146, h * 0.146, w * 0.854, h * 0.854] },
    triangle: { ar: 'مثلث متساوي الساقين', en: 'Isosceles Triangle', de: 'Gleichschenkliges Dreieck', prst: 'triangle', adj: [50000], paths: (w, h, a) => one(poly([[(w * A(a, 0, 50000)) / 100000, 0], [w, h], [0, h]])), handles: [adjHandle((w, h, a) => [(w * A(a, 0, 50000)) / 100000, 0], (w, h, x) => [Math.round(clamp((x / w) * 100000, 0, 100000))])], text: (w, h) => [w * 0.25, h * 0.5, w * 0.75, h] },
    rtTriangle: { ar: 'مثلث قائم الزاوية', en: 'Right Triangle', de: 'Rechtwinkliges Dreieck', prst: 'rtTriangle', paths: (w, h) => one(poly([[0, 0], [0, h], [w, h]])), text: (w, h) => [w * 0.08, h * 0.5, w * 0.5, h * 0.92] },
    parallelogram: { ar: 'متوازي أضلاع', en: 'Parallelogram', de: 'Parallelogramm', prst: 'parallelogram', adj: [25000], paths: (w, h, a) => { const x = (ss(w, h) * A(a, 0, 25000)) / 100000; return one(poly([[x, 0], [w, 0], [w - x, h], [0, h]])); }, handles: [hx(0, 100000)] },
    trapezoid: { ar: 'شبه منحرف', en: 'Trapezoid', de: 'Trapez', prst: 'trapezoid', adj: [25000], paths: (w, h, a) => { const x = (ss(w, h) * A(a, 0, 25000)) / 100000; return one(poly([[x, 0], [w - x, 0], [w, h], [0, h]])); }, handles: [hx(0, 50000)] },
    diamond: { ar: 'معين', en: 'Diamond', de: 'Raute', prst: 'diamond', paths: (w, h) => one(poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]])), text: (w, h) => [w / 4, h / 4, w * 0.75, h * 0.75] },
    pentagon: { ar: 'خماسي منتظم', en: 'Pentagon', de: 'Regelmäßiges Fünfeck', prst: 'pentagon', paths: (w, h) => one(poly(fitPts(regular(5, -90), w, h))) },
    hexagon: { ar: 'سداسي', en: 'Hexagon', de: 'Sechseck', prst: 'hexagon', adj: [25000, 115470], adjNames: ['adj', 'vf'], paths: (w, h, a) => { const x = (ss(w, h) * A(a, 0, 25000)) / 100000; return one(poly([[x, 0], [w - x, 0], [w, h / 2], [w - x, h], [x, h], [0, h / 2]])); }, handles: [hx(0, 50000)] },
    heptagon: { ar: 'سباعي', en: 'Heptagon', de: 'Siebeneck', prst: 'heptagon', paths: (w, h) => one(poly(fitPts(regular(7, -90), w, h))) },
    octagon: { ar: 'ثماني', en: 'Octagon', de: 'Achteck', prst: 'octagon', adj: [29289], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 29289)) / 100000; return one(poly([[d, 0], [w - d, 0], [w, d], [w, h - d], [w - d, h], [d, h], [0, h - d], [0, d]])); }, handles: [hx(0, 50000)] },
    decagon: { ar: 'عشاري', en: 'Decagon', de: 'Zehneck', prst: 'decagon', paths: (w, h) => one(poly(fitPts(regular(10, 0), w, h))) },
    dodecagon: { ar: 'اثنا عشري', en: 'Dodecagon', de: 'Zwölfeck', prst: 'dodecagon', paths: (w, h) => one(poly(fitPts(regular(12, 15), w, h))) },
    pie: { ar: 'شكل دائري جزئي', en: 'Partial Circle', de: 'Teilkreis', prst: 'pie', paths: (w, h) => { const p = onE(w / 2, h / 2, w / 2, h / 2, 0), q = onE(w / 2, h / 2, w / 2, h / 2, 270); return one(`M${pt(w / 2, h / 2)}L${pt(p[0], p[1])}A${f(w / 2)} ${f(h / 2)} 0 1 1 ${pt(q[0], q[1])}Z`); } },
    chord: { ar: 'وتر', en: 'Chord', de: 'Sehne', prst: 'chord', paths: (w, h) => { const p = onE(w / 2, h / 2, w / 2, h / 2, 45), q = onE(w / 2, h / 2, w / 2, h / 2, 270); return one(`M${pt(p[0], p[1])}A${f(w / 2)} ${f(h / 2)} 0 1 1 ${pt(q[0], q[1])}Z`); } },
    teardrop: { ar: 'دمعة', en: 'Teardrop', de: 'Träne', prst: 'teardrop', paths: (w, h) => one(`M0 ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${pt(w / 2, 0)}L${pt(w, 0)}L${pt(w, h / 2)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${pt(w / 2, h)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${pt(0, h / 2)}Z`) },
    frame: { ar: 'إطار', en: 'Frame', de: 'Rahmen', prst: 'frame', adj: [12500], adjNames: ['adj1'], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 0, 12500)) / 100000; return [{ d: poly([[0, 0], [w, 0], [w, h], [0, h]]) + poly([[t, t], [t, h - t], [w - t, h - t], [w - t, t]]), evenodd: true }]; }, handles: [hx(0, 50000)] },
    halfFrame: { ar: 'نصف إطار', en: 'Half Frame', de: 'Halber Rahmen', prst: 'halfFrame', adj: [33333, 33333], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 0, 33333)) / 100000; return one(poly([[0, 0], [w, 0], [w - t, t], [t, t], [t, h - t], [0, h]])); } },
    corner: { ar: 'شكل L', en: 'L-Shape', de: 'L-Form', prst: 'corner', adj: [50000, 50000], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 0, 50000)) / 100000; return one(poly([[0, 0], [t, 0], [t, h - t], [w, h - t], [w, h], [0, h]])); } },
    diagStripe: { ar: 'شريط قطري', en: 'Diagonal Stripe', de: 'Diagonaler Streifen', prst: 'diagStripe', adj: [50000], paths: (w, h, a) => { const k = A(a, 0, 50000) / 100000; return one(poly([[w * k, 0], [w, 0], [0, h], [0, h * k]])); } },
    plus: { ar: 'علامة الجمع (صليب)', en: 'Cross', de: 'Kreuz', prst: 'plus', adj: [25000], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 25000)) / 100000; return one(poly([[d, 0], [w - d, 0], [w - d, d], [w, d], [w, h - d], [w - d, h - d], [w - d, h], [d, h], [d, h - d], [0, h - d], [0, d], [d, d]])); }, handles: [hx(0, 50000)] },
    plaque: { ar: 'لوحة', en: 'Plaque', de: 'Plakette', prst: 'plaque', adj: [16667], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(`M${pt(d, 0)}L${pt(w - d, 0)}A${f(d)} ${f(d)} 0 0 0 ${pt(w, d)}L${pt(w, h - d)}A${f(d)} ${f(d)} 0 0 0 ${pt(w - d, h)}L${pt(d, h)}A${f(d)} ${f(d)} 0 0 0 ${pt(0, h - d)}L${pt(0, d)}A${f(d)} ${f(d)} 0 0 0 ${pt(d, 0)}Z`); }, handles: [hx(0, 50000)] },
    can: { ar: 'أسطوانة', en: 'Cylinder', de: 'Zylinder', prst: 'can', adj: [25000], paths: (w, h, a) => { const e = (ss(w, h) * A(a, 0, 25000)) / 100000 / 2; return [{ d: `M0 ${f(e)}L0 ${f(h - e)}A${f(w / 2)} ${f(e)} 0 0 0 ${pt(w, h - e)}L${pt(w, e)}A${f(w / 2)} ${f(e)} 0 0 0 0 ${f(e)}Z` }, { d: ell(w / 2, e, w / 2, e), fill: 'light' }]; }, handles: [adjHandle((w, h, a) => [w / 2, (ss(w, h) * A(a, 0, 25000)) / 100000], (w, h, x, y) => [Math.round(clamp((y / ss(w, h)) * 100000, 0, (h / ss(w, h)) * 100000))])], text: (w, h, a) => [0, (ss(w, h) * A(a, 0, 25000)) / 100000, w, h] },
    cube: { ar: 'مكعب', en: 'Cube', de: 'Würfel', prst: 'cube', adj: [25000], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 25000)) / 100000; return [{ d: poly([[0, d], [w - d, d], [w - d, h], [0, h]]) }, { d: poly([[0, d], [d, 0], [w, 0], [w - d, d]]), fill: 'light' }, { d: poly([[w - d, d], [w, 0], [w, h - d], [w - d, h]]), fill: 'dark' }]; }, handles: [adjHandle((w, h, a) => [0, (ss(w, h) * A(a, 0, 25000)) / 100000], (w, h, x, y) => [Math.round(clamp((y / ss(w, h)) * 100000, 0, 100000))])], text: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 25000)) / 100000; return [0, d, w - d, h]; } },
    bevel: { ar: 'مشطوف', en: 'Bevel', de: 'Abschrägung', prst: 'bevel', adj: [12500], paths: (w, h, a) => { const b = (ss(w, h) * A(a, 0, 12500)) / 100000; return [{ d: poly([[b, b], [w - b, b], [w - b, h - b], [b, h - b]]) }, { d: poly([[0, 0], [w, 0], [w - b, b], [b, b]]), fill: 'light' }, { d: poly([[0, 0], [b, b], [b, h - b], [0, h]]), fill: 'light' }, { d: poly([[w, 0], [w, h], [w - b, h - b], [w - b, b]]), fill: 'dark' }, { d: poly([[0, h], [b, h - b], [w - b, h - b], [w, h]]), fill: 'dark' }]; }, handles: [hx(0, 50000)], text: (w, h, a) => { const b = (ss(w, h) * A(a, 0, 12500)) / 100000; return [b, b, w - b, h - b]; } },
    donut: { ar: 'دائرة مجوفة', en: 'Circle: Hollow', de: 'Kreis: nicht ausgefüllt', prst: 'donut', adj: [25000], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 0, 25000)) / 100000; return [{ d: ell(w / 2, h / 2, w / 2, h / 2) + ell(w / 2, h / 2, Math.max(0, w / 2 - t), Math.max(0, h / 2 - t)), evenodd: true }]; }, handles: [hx(0, 50000, (h) => h / 2)] },
    noSmoking: { ar: 'رمز "ممنوع"', en: '"Not Allowed" Symbol', de: 'Symbol „Nicht zulässig“', prst: 'noSmoking', adj: [18750], paths: (w, h, a) => {
      const t = Math.min(0.5, A(a, 0, 18750) / 100000 * 2); // ring thickness relative to the radius
      const ri = 1 - t, d = t / 2, al = (Math.acos(clamp(d / ri, -1, 1)) * 180) / Math.PI;
      const sc = (p) => [w / 2 + (p[0] * w) / 2, h / 2 + (p[1] * h) / 2];
      const hole = (base) => { const p1 = sc(onE(0, 0, ri, ri, base - al)), p2 = sc(onE(0, 0, ri, ri, base + al)); return `M${pt(p1[0], p1[1])}A${f((ri * w) / 2)} ${f((ri * h) / 2)} 0 0 1 ${pt(p2[0], p2[1])}Z`; };
      return [{ d: ell(w / 2, h / 2, w / 2, h / 2) + hole(-45) + hole(135), evenodd: true }];
    } },
    blockArc: { ar: 'قوس كتلي', en: 'Block Arc', de: 'Blockbogen', prst: 'blockArc', adj: [10800000, 0, 25000], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 2, 25000)) / 100000; const ro = [w / 2, h / 2], ri = [Math.max(0, w / 2 - t), Math.max(0, h / 2 - t)]; return one(`M0 ${f(h / 2)}A${f(ro[0])} ${f(ro[1])} 0 0 1 ${pt(w, h / 2)}L${pt(w / 2 + ri[0], h / 2)}A${f(ri[0])} ${f(ri[1])} 0 0 0 ${pt(w / 2 - ri[0], h / 2)}Z`); } },
    foldedCorner: { ar: 'زاوية مطوية', en: 'Folded Corner', de: 'Gefaltete Ecke', prst: 'foldedCorner', adj: [16667], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 16667)) / 100000; return [{ d: poly([[0, 0], [w, 0], [w, h - d], [w - d, h], [0, h]]) }, { d: poly([[w - d, h], [w - d * 0.8, h - d * 0.8], [w, h - d]]), fill: 'dark' }]; }, handles: [adjHandle((w, h, a) => [w - (ss(w, h) * A(a, 0, 16667)) / 100000, h], (w, h, x) => [Math.round(clamp(((w - x) / ss(w, h)) * 100000, 0, 50000))])] },
    smileyFace: { ar: 'وجه ضاحك', en: 'Smiley Face', de: 'Smiley', prst: 'smileyFace', adj: [4653], paths: (w, h, a) => { const k = A(a, 0, 4653) / 4653; return [{ d: ell(w / 2, h / 2, w / 2, h / 2) }, { d: ell(w * 0.35, h * 0.38, w * 0.055, h * 0.055) + ell(w * 0.65, h * 0.38, w * 0.055, h * 0.055), fill: 'dark' }, { d: `M${pt(w * 0.27, h * 0.68)}Q${pt(w / 2, h * 0.68 + h * 0.13 * k)} ${pt(w * 0.73, h * 0.68)}`, fill: 'none' }]; }, handles: [adjHandle((w, h, a) => [w / 2, h * 0.68 + h * 0.065 * (A(a, 0, 4653) / 4653)], (w, h, x, y) => [Math.round(clamp(((y - h * 0.68) / (h * 0.065)) * 4653, -4653, 4653))])] },
    heart: { ar: 'قلب', en: 'Heart', de: 'Herz', prst: 'heart', paths: (w, h) => one(`M${pt(w / 2, h * 0.25)}C${pt(w / 2, h * 0.05)} ${pt(0, -h * 0.02)} ${pt(0, h * 0.32)}C${pt(0, h * 0.6)} ${pt(w * 0.4, h * 0.8)} ${pt(w / 2, h)}C${pt(w * 0.6, h * 0.8)} ${pt(w, h * 0.6)} ${pt(w, h * 0.32)}C${pt(w, -h * 0.02)} ${pt(w / 2, h * 0.05)} ${pt(w / 2, h * 0.25)}Z`), text: (w, h) => [w * 0.2, h * 0.2, w * 0.8, h * 0.7] },
    lightningBolt: { ar: 'صاعقة', en: 'Lightning Bolt', de: 'Blitz', prst: 'lightningBolt', paths: (w, h) => one(g21(BOLT, w, h)) },
    sun: { ar: 'شمس', en: 'Sun', de: 'Sonne', prst: 'sun', adj: [25000], paths: (w, h) => {
      let d = ell(w / 2, h / 2, w * 0.25, h * 0.25);
      for (let k = 0; k < 8; k++) { const ang = k * 45, tip = onE(w / 2, h / 2, w / 2, h / 2, ang), b1 = onE(w / 2, h / 2, w * 0.31, h * 0.31, ang - 9), b2 = onE(w / 2, h / 2, w * 0.31, h * 0.31, ang + 9); d += poly([b1, tip, b2]); }
      return one(d);
    }, text: (w, h) => [w * 0.32, h * 0.32, w * 0.68, h * 0.68] },
    moon: { ar: 'قمر', en: 'Moon', de: 'Mond', prst: 'moon', adj: [50000], paths: (w, h, a) => { const x = (w * clamp(A(a, 0, 50000), 0, 87500)) / 100000; return one(`M${pt(w, 0)}A${f(w)} ${f(h / 2)} 0 0 0 ${pt(w, h)}A${f(w - x)} ${f(h / 2)} 0 0 1 ${pt(w, 0)}Z`); }, handles: [adjHandle((w, h, a) => [(w * A(a, 0, 50000)) / 100000, h / 2], (w, h, x) => [Math.round(clamp((x / w) * 100000, 0, 87500))])] },
    cloud: { ar: 'سحابة', en: 'Cloud', de: 'Wolke', prst: 'cloud', paths: (w, h) => one(cloud(w, h)), text: (w, h) => [w * 0.2, h * 0.22, w * 0.8, h * 0.78] },
    arc: { ar: 'قوس', en: 'Arc', de: 'Bogen', prst: 'arc', adj: [16200000, 0], paths: (w, h) => one(`M${pt(w / 2, 0)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${pt(w, h / 2)}`, { fill: 'none' }) },
    bracketPair: { thumb: [16, 16], ar: 'قوسان مزدوجان', en: 'Double Bracket', de: 'Doppelte Klammer', prst: 'bracketPair', adj: [16667], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 16667)) / 100000; return one(`M${pt(d, 0)}A${f(d)} ${f(d)} 0 0 0 ${pt(0, d)}L${pt(0, h - d)}A${f(d)} ${f(d)} 0 0 0 ${pt(d, h)}M${pt(w - d, 0)}A${f(d)} ${f(d)} 0 0 1 ${pt(w, d)}L${pt(w, h - d)}A${f(d)} ${f(d)} 0 0 1 ${pt(w - d, h)}`, { fill: 'none' }); } },
    bracePair: { thumb: [16, 16], ar: 'قوسان معقوفان مزدوجان', en: 'Double Brace', de: 'Doppelte geschweifte Klammer', prst: 'bracePair', adj: [8333], paths: (w, h, a) => { const d = (ss(w, h) * A(a, 0, 8333)) / 100000; return one(`M${pt(2 * d, 0)}A${f(d)} ${f(d)} 0 0 0 ${pt(d, d)}L${pt(d, h / 2 - d)}A${f(d)} ${f(d)} 0 0 1 ${pt(0, h / 2)}A${f(d)} ${f(d)} 0 0 1 ${pt(d, h / 2 + d)}L${pt(d, h - d)}A${f(d)} ${f(d)} 0 0 0 ${pt(2 * d, h)}M${pt(w - 2 * d, 0)}A${f(d)} ${f(d)} 0 0 1 ${pt(w - d, d)}L${pt(w - d, h / 2 - d)}A${f(d)} ${f(d)} 0 0 0 ${pt(w, h / 2)}A${f(d)} ${f(d)} 0 0 0 ${pt(w - d, h / 2 + d)}L${pt(w - d, h - d)}A${f(d)} ${f(d)} 0 0 1 ${pt(w - 2 * d, h)}`, { fill: 'none' }); } },
    leftBracket: { thumb: [7, 16], size: [14, 96], ar: 'قوس أيسر', en: 'Left Bracket', de: 'Linke Klammer', prst: 'leftBracket', adj: [8333], paths: (w, h, a) => { const d = Math.min(w, (h * A(a, 0, 8333)) / 100000); return one(`M${pt(w, 0)}A${f(w)} ${f(d)} 0 0 0 ${pt(0, d)}L${pt(0, h - d)}A${f(w)} ${f(d)} 0 0 0 ${pt(w, h)}`, { fill: 'none' }); } },
    rightBracket: { thumb: [7, 16], size: [14, 96], ar: 'قوس أيمن', en: 'Right Bracket', de: 'Rechte Klammer', prst: 'rightBracket', adj: [8333], paths: (w, h, a) => { const d = Math.min(w, (h * A(a, 0, 8333)) / 100000); return one(`M0 0A${f(w)} ${f(d)} 0 0 1 ${pt(w, d)}L${pt(w, h - d)}A${f(w)} ${f(d)} 0 0 1 ${pt(0, h)}`, { fill: 'none' }); } },
    leftBrace: { thumb: [7, 16], size: [14, 96], ar: 'قوس معقوف أيسر', en: 'Left Brace', de: 'Linke geschweifte Klammer', prst: 'leftBrace', adj: [8333, 50000], paths: (w, h) => { const d = Math.min(h / 4, w); return one(`M${pt(w, 0)}A${f(w / 2)} ${f(d)} 0 0 0 ${pt(w / 2, d)}L${pt(w / 2, h / 2 - d)}A${f(w / 2)} ${f(d)} 0 0 1 ${pt(0, h / 2)}A${f(w / 2)} ${f(d)} 0 0 1 ${pt(w / 2, h / 2 + d)}L${pt(w / 2, h - d)}A${f(w / 2)} ${f(d)} 0 0 0 ${pt(w, h)}`, { fill: 'none' }); } },
    rightBrace: { thumb: [7, 16], size: [14, 96], ar: 'قوس معقوف أيمن', en: 'Right Brace', de: 'Rechte geschweifte Klammer', prst: 'rightBrace', adj: [8333, 50000], paths: (w, h) => { const d = Math.min(h / 4, w); return one(`M0 0A${f(w / 2)} ${f(d)} 0 0 1 ${pt(w / 2, d)}L${pt(w / 2, h / 2 - d)}A${f(w / 2)} ${f(d)} 0 0 0 ${pt(w, h / 2)}A${f(w / 2)} ${f(d)} 0 0 0 ${pt(w / 2, h / 2 + d)}L${pt(w / 2, h - d)}A${f(w / 2)} ${f(d)} 0 0 1 ${pt(0, h)}`, { fill: 'none' }); } },

    /* ---- block arrows ---- */
    rightArrow: blockArrow('right', 'سهم: لليمين', 'Arrow: Right', 'Pfeil: nach rechts'),
    leftArrow: blockArrow('left', 'سهم: لليسار', 'Arrow: Left', 'Pfeil: nach links'),
    upArrow: blockArrow('up', 'سهم: لأعلى', 'Arrow: Up', 'Pfeil: nach oben'),
    downArrow: blockArrow('down', 'سهم: لأسفل', 'Arrow: Down', 'Pfeil: nach unten'),
    leftRightArrow: { ar: 'سهم: لليسار ولليمين', en: 'Arrow: Left-Right', de: 'Pfeil: nach links und rechts', prst: 'leftRightArrow', adj: [50000, 50000], paths: (w, h, a) => one(poly(dblArrow(w, h, a, false))) },
    upDownArrow: { ar: 'سهم: لأعلى ولأسفل', en: 'Arrow: Up-Down', de: 'Pfeil: nach oben und unten', prst: 'upDownArrow', adj: [50000, 50000], paths: (w, h, a) => one(poly(dblArrow(w, h, a, true))) },
    quadArrow: { ar: 'سهم: رباعي', en: 'Arrow: Quad', de: 'Pfeil: in vier Richtungen', prst: 'quadArrow', adj: [22500, 22500, 22500], paths: (w, h, a) => one(quadArrow(w, h, a)) },
    leftRightUpArrow: { ar: 'سهم: لليسار ولليمين ولأعلى', en: 'Arrow: Left-Right-Up', de: 'Pfeil: nach links, rechts und oben', prst: 'leftRightUpArrow', adj: [25000, 25000, 25000], paths: (w, h, a) => {
      const S = ss(w, h), s = (S * A(a, 0, 25000)) / 100000 / 2, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000, yc = h - hw, cx = w / 2;
      return one(poly([[cx, 0], [cx + hw, hl], [cx + s, hl], [cx + s, yc - s], [w - hl, yc - s], [w - hl, yc - hw], [w, yc], [w - hl, h], [w - hl, yc + s], [hl, yc + s], [hl, h], [0, yc], [hl, yc - hw], [hl, yc - s], [cx - s, yc - s], [cx - s, hl], [cx - hw, hl]]));
    } },
    bentArrow: { ar: 'سهم: منحنٍ', en: 'Arrow: Bent', de: 'Pfeil: gebogen', prst: 'bentArrow', adj: [25000, 25000, 25000, 43750], paths: (w, h, a) => {
      const S = ss(w, h), s = (S * A(a, 0, 25000)) / 100000, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000;
      const r = Math.min((S * A(a, 3, 43750)) / 100000, h - hw - s / 2, w - hl), ri = Math.max(0, r - s);
      return one(`M0 ${f(h)}L0 ${f(hw - s / 2 + r)}A${f(r)} ${f(r)} 0 0 1 ${pt(r, hw - s / 2)}L${pt(w - hl, hw - s / 2)}L${pt(w - hl, 0)}L${pt(w, hw)}L${pt(w - hl, 2 * hw)}L${pt(w - hl, hw + s / 2)}L${pt(s + ri, hw + s / 2)}` + (ri ? `A${f(ri)} ${f(ri)} 0 0 0 ${pt(s, hw + s / 2 + ri)}` : '') + `L${pt(s, h)}Z`);
    } },
    uturnArrow: { ar: 'سهم: على شكل U', en: 'Arrow: U-Turn', de: 'Pfeil: Kehrtwende', prst: 'uturnArrow', adj: [25000, 25000, 25000, 43750, 75000], paths: (w, h, a) => {
      const S = ss(w, h), s = (S * A(a, 0, 25000)) / 100000, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000, yEnd = (h * A(a, 4, 75000)) / 100000;
      const xr = w - hw; // centre of the right shaft and of the head
      const Rx = (xr + s / 2) / 2, R = Math.min(Rx, yEnd - hl - 1, h * 0.45);
      return one(`M0 ${f(h)}L0 ${f(R)}A${f(Rx)} ${f(R)} 0 0 1 ${pt(xr + s / 2, R)}L${pt(xr + s / 2, yEnd - hl)}L${pt(w, yEnd - hl)}L${pt(xr, yEnd)}L${pt(xr - hw, yEnd - hl)}L${pt(xr - s / 2, yEnd - hl)}L${pt(xr - s / 2, R)}A${f(Math.max(0, Rx - s))} ${f(Math.max(0, R - s))} 0 0 0 ${pt(s, R)}L${pt(s, h)}Z`);
    } },
    leftUpArrow: { ar: 'سهم: لليسار ولأعلى', en: 'Arrow: Left-Up', de: 'Pfeil: nach links und oben', prst: 'leftUpArrow', adj: [25000, 25000, 25000], paths: (w, h, a) => {
      const S = ss(w, h), s = (S * A(a, 0, 25000)) / 100000 / 2, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000, yc = h - hw, xc = w - hw;
      return one(poly([[0, yc], [hl, yc - hw], [hl, yc - s], [xc - s, yc - s], [xc - s, hl], [xc - hw, hl], [xc, 0], [w, hl], [xc + s, hl], [xc + s, yc + s], [hl, yc + s], [hl, h]]));
    } },
    bentUpArrow: { ar: 'سهم: منحنٍ لأعلى', en: 'Arrow: Bent-Up', de: 'Pfeil: nach oben gebogen', prst: 'bentUpArrow', adj: [25000, 25000, 25000], paths: (w, h, a) => {
      const S = ss(w, h), s = (S * A(a, 0, 25000)) / 100000, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000, xc = w - hw;
      return one(poly([[0, h - s], [xc - s / 2, h - s], [xc - s / 2, hl], [xc - hw, hl], [xc, 0], [w, hl], [xc + s / 2, hl], [xc + s / 2, h], [0, h]]));
    } },
    curvedRightArrow: { ar: 'سهم: منحنٍ لليمين', en: 'Arrow: Curved Right', de: 'Pfeil: nach rechts gekrümmt', prst: 'curvedRightArrow', paths: (w, h) => one(curvedArrow(w, h, 'right')) },
    curvedLeftArrow: { ar: 'سهم: منحنٍ لليسار', en: 'Arrow: Curved Left', de: 'Pfeil: nach links gekrümmt', prst: 'curvedLeftArrow', paths: (w, h) => one(curvedArrow(w, h, 'left')) },
    curvedUpArrow: { ar: 'سهم: منحنٍ لأعلى', en: 'Arrow: Curved Up', de: 'Pfeil: nach oben gekrümmt', prst: 'curvedUpArrow', paths: (w, h) => one(curvedArrow(w, h, 'up')) },
    curvedDownArrow: { ar: 'سهم: منحنٍ لأسفل', en: 'Arrow: Curved Down', de: 'Pfeil: nach unten gekrümmt', prst: 'curvedDownArrow', paths: (w, h) => one(curvedArrow(w, h, 'down')) },
    stripedRightArrow: { ar: 'سهم: مخطط لليمين', en: 'Arrow: Striped Right', de: 'Pfeil: gestreift nach rechts', prst: 'stripedRightArrow', adj: [50000, 50000], paths: (w, h, a) => {
      const S = ss(w, h), sh = (h * A(a, 0, 50000)) / 100000, hl = (S * A(a, 1, 50000)) / 100000, y1 = (h - sh) / 2, y2 = y1 + sh, u = S / 32;
      return one(poly([[0, y1], [u, y1], [u, y2], [0, y2]]) + poly([[2 * u, y1], [4 * u, y1], [4 * u, y2], [2 * u, y2]]) + poly([[5 * u, y1], [w - hl, y1], [w - hl, 0], [w, h / 2], [w - hl, h], [w - hl, y2], [5 * u, y2]]));
    } },
    notchedRightArrow: { ar: 'سهم: محزز لليمين', en: 'Arrow: Notched Right', de: 'Pfeil: eingekerbt nach rechts', prst: 'notchedRightArrow', adj: [50000, 50000], paths: (w, h, a) => {
      const S = ss(w, h), sh = (h * A(a, 0, 50000)) / 100000, hl = (S * A(a, 1, 50000)) / 100000, y1 = (h - sh) / 2, y2 = y1 + sh, n = (sh / 2) * (hl / (h / 2));
      return one(poly([[0, y1], [w - hl, y1], [w - hl, 0], [w, h / 2], [w - hl, h], [w - hl, y2], [0, y2], [n, h / 2]]));
    } },
    homePlate: { ar: 'سهم: خماسي', en: 'Arrow: Pentagon', de: 'Pfeil: Fünfeck', prst: 'homePlate', adj: [50000], paths: (w, h, a) => { const d = Math.min(w, (ss(w, h) * A(a, 0, 50000)) / 100000); return one(poly([[0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h]])); }, handles: [adjHandle((w, h, a) => [w - Math.min(w, (ss(w, h) * A(a, 0, 50000)) / 100000), 0], (w, h, x) => [Math.round(clamp(((w - x) / ss(w, h)) * 100000, 0, (w / ss(w, h)) * 100000))])] },
    chevron: { ar: 'سهم: شيفرون', en: 'Arrow: Chevron', de: 'Pfeil: Chevron', prst: 'chevron', adj: [50000], paths: (w, h, a) => { const d = Math.min(w / 2, (ss(w, h) * A(a, 0, 50000)) / 100000); return one(poly([[0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h], [d, h / 2]])); }, handles: [adjHandle((w, h, a) => [w - Math.min(w / 2, (ss(w, h) * A(a, 0, 50000)) / 100000), 0], (w, h, x) => [Math.round(clamp(((w - x) / ss(w, h)) * 100000, 0, (w / 2 / ss(w, h)) * 100000))])] },
    rightArrowCallout: { ar: 'وسيلة شرح: سهم لليمين', en: 'Callout: Right Arrow', de: 'Legende: Pfeil nach rechts', prst: 'rightArrowCallout', adj: [25000, 25000, 25000, 64977], paths: (w, h, a) => one(arrowCallout(w, h, a, 'right')), text: calloutText('right', 3) },
    leftArrowCallout: { ar: 'وسيلة شرح: سهم لليسار', en: 'Callout: Left Arrow', de: 'Legende: Pfeil nach links', prst: 'leftArrowCallout', adj: [25000, 25000, 25000, 64977], paths: (w, h, a) => one(arrowCallout(w, h, a, 'left')), text: calloutText('left', 3) },
    upArrowCallout: { ar: 'وسيلة شرح: سهم لأعلى', en: 'Callout: Up Arrow', de: 'Legende: Pfeil nach oben', prst: 'upArrowCallout', adj: [25000, 25000, 25000, 64977], paths: (w, h, a) => one(arrowCallout(w, h, a, 'up')), text: calloutText('up', 3) },
    downArrowCallout: { ar: 'وسيلة شرح: سهم لأسفل', en: 'Callout: Down Arrow', de: 'Legende: Pfeil nach unten', prst: 'downArrowCallout', adj: [25000, 25000, 25000, 64977], paths: (w, h, a) => one(arrowCallout(w, h, a, 'down')), text: calloutText('down', 3) },
    leftRightArrowCallout: { ar: 'وسيلة شرح: سهم لليسار ولليمين', en: 'Callout: Left-Right Arrow', de: 'Legende: Pfeil nach links und rechts', prst: 'leftRightArrowCallout', adj: [25000, 25000, 25000, 48123], paths: (w, h, a) => {
      const S = ss(w, h), sh = (S * A(a, 0, 25000)) / 100000 / 2, hw = (S * A(a, 1, 25000)) / 100000, hl = (S * A(a, 2, 25000)) / 100000, bw = (w * A(a, 3, 48123)) / 100000, x1 = (w - bw) / 2, x2 = x1 + bw, c = h / 2;
      return one(poly([[0, c], [hl, c - hw], [hl, c - sh], [x1, c - sh], [x1, 0], [x2, 0], [x2, c - sh], [w - hl, c - sh], [w - hl, c - hw], [w, c], [w - hl, c + hw], [w - hl, c + sh], [x2, c + sh], [x2, h], [x1, h], [x1, c + sh], [hl, c + sh], [hl, c + hw]]));
    }, text: (w, h, a) => { const bw = (w * A(a, 3, 48123)) / 100000; return [(w - bw) / 2, 0, (w + bw) / 2, h]; } },
    circularArrow: { ar: 'سهم: دائري', en: 'Arrow: Circular', de: 'Pfeil: kreisförmig', prst: 'circularArrow', paths: (w, h) => {
      const cx = w / 2, cy = h / 2, t = 0.25, hw = 0.25, mid = 1 - hw;
      const P = (r, deg) => onE(cx, cy, (w / 2) * r, (h / 2) * r, deg);
      const a0 = 180, a1 = 340;
      const o0 = P(mid + t / 2, a0), o1 = P(mid + t / 2, a1), i1 = P(mid - t / 2, a1), i0 = P(mid - t / 2, a0);
      const hb1 = P(mid + hw, a1), hb2 = P(mid - hw, a1), tip = P(mid, a1 + 28);
      return one(`M${pt(o0[0], o0[1])}A${f((w / 2) * (mid + t / 2))} ${f((h / 2) * (mid + t / 2))} 0 0 1 ${pt(o1[0], o1[1])}L${pt(hb1[0], hb1[1])}L${pt(tip[0], tip[1])}L${pt(hb2[0], hb2[1])}L${pt(i1[0], i1[1])}A${f((w / 2) * (mid - t / 2))} ${f((h / 2) * (mid - t / 2))} 0 0 0 ${pt(i0[0], i0[1])}Z`);
    } },

    /* ---- equation shapes ---- */
    mathPlus: { ar: 'علامة الجمع', en: 'Plus Sign', de: 'Pluszeichen', prst: 'mathPlus', adj: [23520], adjNames: ['adj1'], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 0, 23520)) / 200000, dx = w * 0.3675, dy = h * 0.3675, cx = w / 2, cy = h / 2; return one(poly([[cx - t, cy - dy], [cx + t, cy - dy], [cx + t, cy - t], [cx + dx, cy - t], [cx + dx, cy + t], [cx + t, cy + t], [cx + t, cy + dy], [cx - t, cy + dy], [cx - t, cy + t], [cx - dx, cy + t], [cx - dx, cy - t], [cx - t, cy - t]])); } },
    mathMinus: { ar: 'علامة الطرح', en: 'Minus Sign', de: 'Minuszeichen', prst: 'mathMinus', adj: [23520], adjNames: ['adj1'], paths: (w, h, a) => { const t = (ss(w, h) * A(a, 0, 23520)) / 200000, dx = w * 0.3675; return one(poly([[w / 2 - dx, h / 2 - t], [w / 2 + dx, h / 2 - t], [w / 2 + dx, h / 2 + t], [w / 2 - dx, h / 2 + t]])); } },
    mathMultiply: { ar: 'علامة الضرب', en: 'Multiplication Sign', de: 'Multiplikationszeichen', prst: 'mathMultiply', adj: [23520], adjNames: ['adj1'], paths: (w, h, a) => {
      const S = ss(w, h), t = (S * A(a, 0, 23520)) / 200000, L = S * 0.42, cx = w / 2, cy = h / 2;
      const arm = [[-t, -L], [t, -L], [t, -t], [L, -t], [L, t], [t, t], [t, L], [-t, L], [-t, t], [-L, t], [-L, -t], [-t, -t]];
      const c = Math.SQRT1_2;
      return one(poly(arm.map(([x, y]) => [cx + ((x - y) * c * w) / S, cy + ((x + y) * c * h) / S])));
    } },
    mathDivide: { ar: 'علامة القسمة', en: 'Division Sign', de: 'Divisionszeichen', prst: 'mathDivide', adj: [23520, 5880, 11760], paths: (w, h, a) => { const S = ss(w, h), t = (S * A(a, 0, 23520)) / 200000, dx = w * 0.3675, r = t * 1.05, gap = (S * A(a, 1, 5880)) / 100000; return one(poly([[w / 2 - dx, h / 2 - t], [w / 2 + dx, h / 2 - t], [w / 2 + dx, h / 2 + t], [w / 2 - dx, h / 2 + t]]) + ell(w / 2, h / 2 - t - gap - r, r, r) + ell(w / 2, h / 2 + t + gap + r, r, r)); } },
    mathEqual: { ar: 'علامة يساوي', en: 'Equals', de: 'Gleichheitszeichen', prst: 'mathEqual', adj: [23520, 11760], paths: (w, h, a) => { const S = ss(w, h), t = (S * A(a, 0, 23520)) / 100000, g = (S * A(a, 1, 11760)) / 100000 / 2, dx = w * 0.3675, x0 = w / 2 - dx, x1 = w / 2 + dx; return one(poly([[x0, h / 2 - g - t], [x1, h / 2 - g - t], [x1, h / 2 - g], [x0, h / 2 - g]]) + poly([[x0, h / 2 + g], [x1, h / 2 + g], [x1, h / 2 + g + t], [x0, h / 2 + g + t]])); } },
    mathNotEqual: { ar: 'لا يساوي', en: 'Not Equal', de: 'Ungleichheitszeichen', prst: 'mathNotEqual', adj: [23520, 6600000, 11760], paths: (w, h, a) => {
      const S = ss(w, h), t = (S * A(a, 0, 23520)) / 100000, g = (S * A(a, 2, 11760)) / 100000 / 2, dx = w * 0.3675, x0 = w / 2 - dx, x1 = w / 2 + dx;
      const sl = w * 0.12, st = t * 0.55;
      return one(poly([[x0, h / 2 - g - t], [x1, h / 2 - g - t], [x1, h / 2 - g], [x0, h / 2 - g]]) + poly([[x0, h / 2 + g], [x1, h / 2 + g], [x1, h / 2 + g + t], [x0, h / 2 + g + t]]) + poly([[w / 2 + sl - st, h * 0.12], [w / 2 + sl + st, h * 0.12], [w / 2 - sl + st, h * 0.88], [w / 2 - sl - st, h * 0.88]]));
    } },

    /* ---- flowchart ---- */
    flowChartProcess: { ar: 'مخطط انسيابي: عملية', en: 'Flowchart: Process', de: 'Flussdiagramm: Prozess', prst: 'flowChartProcess', paths: (w, h) => one(poly([[0, 0], [w, 0], [w, h], [0, h]])) },
    flowChartAlternateProcess: { ar: 'مخطط انسيابي: عملية بديلة', en: 'Flowchart: Alternate Process', de: 'Flussdiagramm: Alternativer Prozess', prst: 'flowChartAlternateProcess', paths: (w, h) => one(rrect(0, 0, w, h, ss(w, h) / 6)) },
    flowChartDecision: { ar: 'مخطط انسيابي: قرار', en: 'Flowchart: Decision', de: 'Flussdiagramm: Verzweigung', prst: 'flowChartDecision', paths: (w, h) => one(poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]])), text: (w, h) => [w / 4, h / 4, w * 0.75, h * 0.75] },
    flowChartInputOutput: { ar: 'مخطط انسيابي: بيانات', en: 'Flowchart: Data', de: 'Flussdiagramm: Daten', prst: 'flowChartInputOutput', paths: (w, h) => one(poly([[w / 5, 0], [w, 0], [w * 0.8, h], [0, h]])) },
    flowChartPredefinedProcess: { ar: 'مخطط انسيابي: عملية معرّفة مسبقاً', en: 'Flowchart: Predefined Process', de: 'Flussdiagramm: Vordefinierter Prozess', prst: 'flowChartPredefinedProcess', paths: (w, h) => [{ d: poly([[0, 0], [w, 0], [w, h], [0, h]]) }, { d: `M${pt(w / 8, 0)}V${f(h)}M${pt(w * 0.875, 0)}V${f(h)}`, fill: 'none' }], text: (w, h) => [w / 8, 0, w * 0.875, h] },
    flowChartInternalStorage: { ar: 'مخطط انسيابي: تخزين داخلي', en: 'Flowchart: Internal Storage', de: 'Flussdiagramm: Interner Speicher', prst: 'flowChartInternalStorage', paths: (w, h) => [{ d: poly([[0, 0], [w, 0], [w, h], [0, h]]) }, { d: `M${pt(w / 8, 0)}V${f(h)}M${pt(0, h / 8)}H${f(w)}`, fill: 'none' }] },
    flowChartDocument: { ar: 'مخطط انسيابي: مستند', en: 'Flowchart: Document', de: 'Flussdiagramm: Dokument', prst: 'flowChartDocument', paths: (w, h) => one(docPath(0, 0, w, h)), text: (w, h) => [0, 0, w, h * 0.8] },
    flowChartMultidocument: { ar: 'مخطط انسيابي: مستندات متعددة', en: 'Flowchart: Multidocument', de: 'Flussdiagramm: Mehrere Dokumente', prst: 'flowChartMultidocument', paths: (w, h) => [{ d: docPath(w * 0.14, 0, w * 0.86, h * 0.83) }, { d: docPath(w * 0.07, h * 0.085, w * 0.86, h * 0.83) }, { d: docPath(0, h * 0.17, w * 0.86, h * 0.83) }], text: (w, h) => [0, h * 0.17, w * 0.86, h * 0.85] },
    flowChartTerminator: { ar: 'مخطط انسيابي: طرفية', en: 'Flowchart: Terminator', de: 'Flussdiagramm: Grenzstelle', prst: 'flowChartTerminator', paths: (w, h) => { const rx = w * 0.161; return one(`M${pt(rx, 0)}H${f(w - rx)}A${f(rx)} ${f(h / 2)} 0 0 1 ${pt(w - rx, h)}H${f(rx)}A${f(rx)} ${f(h / 2)} 0 0 1 ${pt(rx, 0)}Z`); } },
    flowChartPreparation: { ar: 'مخطط انسيابي: تحضير', en: 'Flowchart: Preparation', de: 'Flussdiagramm: Vorbereitung', prst: 'flowChartPreparation', paths: (w, h) => one(poly([[w / 5, 0], [w * 0.8, 0], [w, h / 2], [w * 0.8, h], [w / 5, h], [0, h / 2]])) },
    flowChartManualInput: { ar: 'مخطط انسيابي: إدخال يدوي', en: 'Flowchart: Manual Input', de: 'Flussdiagramm: Manuelle Eingabe', prst: 'flowChartManualInput', paths: (w, h) => one(poly([[0, h / 5], [w, 0], [w, h], [0, h]])) },
    flowChartManualOperation: { ar: 'مخطط انسيابي: عملية يدوية', en: 'Flowchart: Manual Operation', de: 'Flussdiagramm: Manuelle Verarbeitung', prst: 'flowChartManualOperation', paths: (w, h) => one(poly([[0, 0], [w, 0], [w * 0.8, h], [w / 5, h]])) },
    flowChartConnector: { ar: 'مخطط انسيابي: موصل', en: 'Flowchart: Connector', de: 'Flussdiagramm: Verbindungsstelle', prst: 'flowChartConnector', paths: (w, h) => one(ell(w / 2, h / 2, w / 2, h / 2)) },
    flowChartOffpageConnector: { ar: 'مخطط انسيابي: موصل خارج الصفحة', en: 'Flowchart: Off-page Connector', de: 'Flussdiagramm: Verbindungsstelle zu einer anderen Seite', prst: 'flowChartOffpageConnector', paths: (w, h) => one(poly([[0, 0], [w, 0], [w, h * 0.8], [w / 2, h], [0, h * 0.8]])) },
    flowChartPunchedCard: { ar: 'مخطط انسيابي: بطاقة', en: 'Flowchart: Card', de: 'Flussdiagramm: Karte', prst: 'flowChartPunchedCard', paths: (w, h) => one(poly([[w / 5, 0], [w, 0], [w, h], [0, h], [0, h / 5]])) },
    flowChartPunchedTape: { ar: 'مخطط انسيابي: شريط مثقب', en: 'Flowchart: Punched Tape', de: 'Flussdiagramm: Lochstreifen', prst: 'flowChartPunchedTape', paths: (w, h) => one(`M0 ${f(h * 0.1)}Q${pt(w / 4, h * 0.3)} ${pt(w / 2, h * 0.1)}T${pt(w, h * 0.1)}V${f(h * 0.9)}Q${pt(w * 0.75, h * 0.7)} ${pt(w / 2, h * 0.9)}T${pt(0, h * 0.9)}Z`) },
    flowChartSummingJunction: { ar: 'مخطط انسيابي: وصلة جمع', en: 'Flowchart: Summing Junction', de: 'Flussdiagramm: Zusammenführung', prst: 'flowChartSummingJunction', paths: (w, h) => { const p = (d) => onE(w / 2, h / 2, w / 2, h / 2, d); const a1 = p(45), a2 = p(225), b1 = p(135), b2 = p(315); return [{ d: ell(w / 2, h / 2, w / 2, h / 2) }, { d: `M${pt(a1[0], a1[1])}L${pt(a2[0], a2[1])}M${pt(b1[0], b1[1])}L${pt(b2[0], b2[1])}`, fill: 'none' }]; } },
    flowChartOr: { ar: 'مخطط انسيابي: أو', en: 'Flowchart: Or', de: 'Flussdiagramm: Oder', prst: 'flowChartOr', paths: (w, h) => [{ d: ell(w / 2, h / 2, w / 2, h / 2) }, { d: `M${pt(w / 2, 0)}V${f(h)}M${pt(0, h / 2)}H${f(w)}`, fill: 'none' }] },
    flowChartCollate: { ar: 'مخطط انسيابي: ترتيب', en: 'Flowchart: Collate', de: 'Flussdiagramm: Zusammenstellen', prst: 'flowChartCollate', paths: (w, h) => one(`M0 0L${pt(w, 0)}L${pt(0, h)}L${pt(w, h)}Z`) },
    flowChartSort: { ar: 'مخطط انسيابي: فرز', en: 'Flowchart: Sort', de: 'Flussdiagramm: Sortieren', prst: 'flowChartSort', paths: (w, h) => [{ d: poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]) }, { d: `M0 ${f(h / 2)}H${f(w)}`, fill: 'none' }] },
    flowChartExtract: { ar: 'مخطط انسيابي: استخراج', en: 'Flowchart: Extract', de: 'Flussdiagramm: Auszug', prst: 'flowChartExtract', paths: (w, h) => one(poly([[w / 2, 0], [w, h], [0, h]])), text: (w, h) => [w / 4, h / 2, w * 0.75, h] },
    flowChartMerge: { ar: 'مخطط انسيابي: دمج', en: 'Flowchart: Merge', de: 'Flussdiagramm: Zusammenführen', prst: 'flowChartMerge', paths: (w, h) => one(poly([[0, 0], [w, 0], [w / 2, h]])), text: (w, h) => [w / 4, 0, w * 0.75, h / 2] },
    flowChartOnlineStorage: { ar: 'مخطط انسيابي: بيانات مخزّنة', en: 'Flowchart: Stored Data', de: 'Flussdiagramm: Gespeicherte Daten', prst: 'flowChartOnlineStorage', paths: (w, h) => one(`M${pt(w / 6, 0)}H${f(w)}A${f(w / 6)} ${f(h / 2)} 0 0 0 ${pt(w, h)}H${f(w / 6)}A${f(w / 6)} ${f(h / 2)} 0 0 1 ${pt(w / 6, 0)}Z`) },
    flowChartDelay: { ar: 'مخطط انسيابي: تأخير', en: 'Flowchart: Delay', de: 'Flussdiagramm: Verzögerung', prst: 'flowChartDelay', paths: (w, h) => one(`M0 0H${f(w / 2)}A${f(w / 2)} ${f(h / 2)} 0 0 1 ${pt(w / 2, h)}H0Z`) },
    flowChartMagneticTape: { ar: 'مخطط انسيابي: تخزين ذو وصول تسلسلي', en: 'Flowchart: Sequential Access Storage', de: 'Flussdiagramm: Speicher mit sequenziellem Zugriff', prst: 'flowChartMagneticTape', paths: (w, h) => { const p = onE(w / 2, h / 2, w / 2, h / 2, 45); return one(`M${pt(w / 2, h)}A${f(w / 2)} ${f(h / 2)} 0 1 1 ${pt(p[0], p[1])}L${pt(w, p[1])}L${pt(w, h)}Z`); } },
    flowChartMagneticDisk: { ar: 'مخطط انسيابي: قرص مغناطيسي', en: 'Flowchart: Magnetic Disk', de: 'Flussdiagramm: Magnetplattenspeicher', prst: 'flowChartMagneticDisk', paths: (w, h) => { const e = h / 6; return [{ d: `M0 ${f(e)}L0 ${f(h - e)}A${f(w / 2)} ${f(e)} 0 0 0 ${pt(w, h - e)}L${pt(w, e)}A${f(w / 2)} ${f(e)} 0 0 0 0 ${f(e)}Z` }, { d: `M0 ${f(e)}A${f(w / 2)} ${f(e)} 0 0 0 ${pt(w, e)}`, fill: 'none' }]; }, text: (w, h) => [0, h / 3, w, h * 0.83] },
    flowChartMagneticDrum: { ar: 'مخطط انسيابي: تخزين ذو وصول مباشر', en: 'Flowchart: Direct Access Storage', de: 'Flussdiagramm: Speicher mit direktem Zugriff', prst: 'flowChartMagneticDrum', paths: (w, h) => { const e = w / 6; return [{ d: `M${pt(e, 0)}L${pt(w - e, 0)}A${f(e)} ${f(h / 2)} 0 0 1 ${pt(w - e, h)}L${pt(e, h)}A${f(e)} ${f(h / 2)} 0 0 1 ${pt(e, 0)}Z` }, { d: `M${pt(w - e, 0)}A${f(e)} ${f(h / 2)} 0 0 0 ${pt(w - e, h)}`, fill: 'none' }]; }, text: (w, h) => [w / 6, 0, w * 0.66, h] },
    flowChartDisplay: { ar: 'مخطط انسيابي: عرض', en: 'Flowchart: Display', de: 'Flussdiagramm: Anzeige', prst: 'flowChartDisplay', paths: (w, h) => one(`M0 ${f(h / 2)}L${pt(w / 6, 0)}H${f((w * 5) / 6)}A${f(w / 6)} ${f(h / 2)} 0 0 1 ${pt((w * 5) / 6, h)}H${f(w / 6)}Z`) },

    /* ---- stars and banners ---- */
    irregularSeal1: { ar: 'انفجار: 8 نقاط', en: 'Explosion: 8 Points', de: 'Explosion: 8 Zacken', prst: 'irregularSeal1', paths: (w, h) => one(g21(SEAL1, w, h)), text: (w, h) => [w * 0.25, h * 0.3, w * 0.75, h * 0.7] },
    irregularSeal2: { ar: 'انفجار: 14 نقطة', en: 'Explosion: 14 Points', de: 'Explosion: 14 Zacken', prst: 'irregularSeal2', paths: (w, h) => one(g21(SEAL2, w, h)), text: (w, h) => [w * 0.3, h * 0.3, w * 0.7, h * 0.72] },
    star4: { ar: 'نجمة: 4 نقاط', en: 'Star: 4 Points', de: 'Stern: 4 Zacken', prst: 'star4', adj: [12500], paths: (w, h, a) => one(star(4, A(a, 0, 12500) / 50000, w, h)) },
    star5: { ar: 'نجمة: 5 نقاط', en: 'Star: 5 Points', de: 'Stern: 5 Zacken', prst: 'star5', adj: [19098], paths: (w, h, a) => one(star(5, A(a, 0, 19098) / 50000, w, h)) },
    star6: { ar: 'نجمة: 6 نقاط', en: 'Star: 6 Points', de: 'Stern: 6 Zacken', prst: 'star6', adj: [28868], paths: (w, h, a) => one(star(6, A(a, 0, 28868) / 50000, w, h)) },
    star7: { ar: 'نجمة: 7 نقاط', en: 'Star: 7 Points', de: 'Stern: 7 Zacken', prst: 'star7', adj: [34601], paths: (w, h, a) => one(star(7, A(a, 0, 34601) / 50000, w, h)) },
    star8: { ar: 'نجمة: 8 نقاط', en: 'Star: 8 Points', de: 'Stern: 8 Zacken', prst: 'star8', adj: [38250], paths: (w, h, a) => one(star(8, A(a, 0, 38250) / 50000, w, h)) },
    star10: { ar: 'نجمة: 10 نقاط', en: 'Star: 10 Points', de: 'Stern: 10 Zacken', prst: 'star10', adj: [42533], paths: (w, h, a) => one(star(10, A(a, 0, 42533) / 50000, w, h)) },
    star12: { ar: 'نجمة: 12 نقطة', en: 'Star: 12 Points', de: 'Stern: 12 Zacken', prst: 'star12', adj: [37500], paths: (w, h, a) => one(star(12, A(a, 0, 37500) / 50000, w, h)) },
    star16: { ar: 'نجمة: 16 نقطة', en: 'Star: 16 Points', de: 'Stern: 16 Zacken', prst: 'star16', adj: [37500], paths: (w, h, a) => one(star(16, A(a, 0, 37500) / 50000, w, h)) },
    star24: { ar: 'نجمة: 24 نقطة', en: 'Star: 24 Points', de: 'Stern: 24 Zacken', prst: 'star24', adj: [37500], paths: (w, h, a) => one(star(24, A(a, 0, 37500) / 50000, w, h)) },
    star32: { ar: 'نجمة: 32 نقطة', en: 'Star: 32 Points', de: 'Stern: 32 Zacken', prst: 'star32', adj: [37500], paths: (w, h, a) => one(star(32, A(a, 0, 37500) / 50000, w, h)) },
    ribbon2: { ar: 'شريط: مائل لأعلى', en: 'Ribbon: Tilted Up', de: 'Band: nach oben geneigt', prst: 'ribbon2', paths: (w, h) => [
      { d: poly([[0, h * 0.75], [w * 0.2, h * 0.75], [w * 0.2, 0], [0, 0], [w * 0.1, h * 0.375]]) + poly([[w, h * 0.75], [w * 0.8, h * 0.75], [w * 0.8, 0], [w, 0], [w * 0.9, h * 0.375]]), fill: 'dark' },
      { d: poly([[w * 0.1, h * 0.25], [w * 0.9, h * 0.25], [w * 0.9, h], [w * 0.1, h]]) },
      { d: poly([[w * 0.1, h * 0.25], [w * 0.2, 0], [w * 0.2, h * 0.25]]) + poly([[w * 0.9, h * 0.25], [w * 0.8, 0], [w * 0.8, h * 0.25]]), fill: 'dark' }], text: (w, h) => [w * 0.12, h * 0.25, w * 0.88, h] },
    ribbon: { ar: 'شريط: مائل لأسفل', en: 'Ribbon: Tilted Down', de: 'Band: nach unten geneigt', prst: 'ribbon', paths: (w, h) => [
      { d: poly([[0, h * 0.25], [w * 0.2, h * 0.25], [w * 0.2, h], [0, h], [w * 0.1, h * 0.625]]) + poly([[w, h * 0.25], [w * 0.8, h * 0.25], [w * 0.8, h], [w, h], [w * 0.9, h * 0.625]]), fill: 'dark' },
      { d: poly([[w * 0.1, 0], [w * 0.9, 0], [w * 0.9, h * 0.75], [w * 0.1, h * 0.75]]) },
      { d: poly([[w * 0.1, h * 0.75], [w * 0.2, h], [w * 0.2, h * 0.75]]) + poly([[w * 0.9, h * 0.75], [w * 0.8, h], [w * 0.8, h * 0.75]]), fill: 'dark' }], text: (w, h) => [w * 0.12, 0, w * 0.88, h * 0.75] },
    verticalScroll: { ar: 'مخطوطة: عمودية', en: 'Scroll: Vertical', de: 'Schriftrolle: vertikal', prst: 'verticalScroll', paths: (w, h) => { const c = Math.min(w, h) * 0.125; return [{ d: rrect(c, c / 2, w - c * 1.5, h - c, c / 2) }, { d: rrect(c / 2, 0, w - c, c * 1.1, c / 2), fill: 'light' }, { d: rrect(0, h - c * 1.1, w - c, c * 1.1, c / 2), fill: 'light' }]; }, text: (w, h) => { const c = Math.min(w, h) * 0.125; return [c * 1.2, c * 1.3, w - c * 0.8, h - c * 1.3]; } },
    horizontalScroll: { ar: 'مخطوطة: أفقية', en: 'Scroll: Horizontal', de: 'Schriftrolle: horizontal', prst: 'horizontalScroll', paths: (w, h) => { const c = Math.min(w, h) * 0.125; return [{ d: rrect(c / 2, c, w - c, h - c * 1.5, c / 2) }, { d: rrect(0, c / 2, c * 1.1, h - c, c / 2), fill: 'light' }, { d: rrect(w - c * 1.1, 0, c * 1.1, h - c, c / 2), fill: 'light' }]; }, text: (w, h) => { const c = Math.min(w, h) * 0.125; return [c * 1.3, c * 1.2, w - c * 1.3, h - c * 0.8]; } },
    wave: { ar: 'موجة', en: 'Wave', de: 'Welle', prst: 'wave', adj: [12500, 0], paths: (w, h, a) => { const y1 = (h * A(a, 0, 12500)) / 100000, y2 = h - y1, d = y1 * 2.4; return one(`M0 ${f(y1)}C${pt(w / 3, y1 - d)} ${pt((w * 2) / 3, y1 + d)} ${pt(w, y1)}L${pt(w, y2)}C${pt((w * 2) / 3, y2 + d)} ${pt(w / 3, y2 - d)} ${pt(0, y2)}Z`); }, text: (w, h) => [0, h * 0.2, w, h * 0.8] },
    doubleWave: { ar: 'موجة مزدوجة', en: 'Double Wave', de: 'Doppelwelle', prst: 'doubleWave', adj: [6250, 0], paths: (w, h, a) => { const y1 = (h * A(a, 0, 6250)) / 100000, y2 = h - y1, d = y1 * 2.4; return one(`M0 ${f(y1)}C${pt(w / 6, y1 - d)} ${pt(w / 3, y1 + d)} ${pt(w / 2, y1)}C${pt((w * 2) / 3, y1 - d)} ${pt((w * 5) / 6, y1 + d)} ${pt(w, y1)}L${pt(w, y2)}C${pt((w * 5) / 6, y2 + d)} ${pt((w * 2) / 3, y2 - d)} ${pt(w / 2, y2)}C${pt(w / 3, y2 + d)} ${pt(w / 6, y2 - d)} ${pt(0, y2)}Z`); }, text: (w, h) => [0, h * 0.12, w, h * 0.88] },

    /* ---- callouts ---- */
    wedgeRectCallout: { ar: 'وسيلة شرح: مستطيل', en: 'Speech Bubble: Rectangle', de: 'Sprechblase: rechteckig', prst: 'wedgeRectCallout', adj: [-20833, 62500], callout: true, paths: (w, h, a) => one(wedgeRect(w, h, a, 0)), handles: [tipHandle] },
    wedgeRoundRectCallout: { ar: 'وسيلة شرح: مستطيل بزوايا مستديرة', en: 'Speech Bubble: Rectangle with Corners Rounded', de: 'Sprechblase: rechteckig mit abgerundeten Ecken', prst: 'wedgeRoundRectCallout', adj: [-20833, 62500, 16667], callout: true, paths: (w, h, a) => one(wedgeRect(w, h, a, (ss(w, h) * A(a, 2, 16667)) / 100000)), handles: [tipHandle] },
    wedgeEllipseCallout: { ar: 'وسيلة شرح: شكل بيضاوي', en: 'Speech Bubble: Oval', de: 'Sprechblase: oval', prst: 'wedgeEllipseCallout', adj: [-20833, 62500], callout: true, paths: (w, h, a) => one(wedgeEllipse(w, h, a)), handles: [tipHandle], text: (w, h) => [w * 0.146, h * 0.146, w * 0.854, h * 0.854] },
    cloudCallout: { ar: 'فقاعة تفكير: سحابة', en: 'Thought Bubble: Cloud', de: 'Gedankenblase: Wolke', prst: 'cloudCallout', adj: [-20833, 62500], callout: true, paths: (w, h, a) => {
      const [tx, ty] = tipOf(w, h, a), cx = w / 2, cy = h / 2;
      let d = cloud(w, h);
      const k = Math.min(w, h);
      [[0.2, 0.06], [0.55, 0.045], [0.85, 0.03]].forEach(([s, r]) => { const x = cx + (tx - cx) * (0.55 + s * 0.45), y = cy + (ty - cy) * (0.55 + s * 0.45); d += ell(x, y, k * r * 1.2, k * r); });
      return one(d);
    }, handles: [tipHandle], text: (w, h) => [w * 0.2, h * 0.22, w * 0.8, h * 0.78] },
    borderCallout1: { ar: 'وسيلة شرح: خط', en: 'Callout: Line', de: 'Legende: Linie', prst: 'borderCallout1', adj: [18750, -8333, 112500, -38333], callout: true, paths: (w, h, a) => {
      const x1 = (w * A(a, 1, -8333)) / 100000, y1 = (h * A(a, 0, 18750)) / 100000, x2 = (w * A(a, 3, -38333)) / 100000, y2 = (h * A(a, 2, 112500)) / 100000;
      return [{ d: poly([[0, 0], [w, 0], [w, h], [0, h]]) }, { d: `M${pt(x1, y1)}L${pt(x2, y2)}`, fill: 'none' }];
    }, handles: [adjHandle((w, h, a) => [(w * A(a, 3, -38333)) / 100000, (h * A(a, 2, 112500)) / 100000], (w, h, x, y, a) => { const n = a.slice(); n[3] = Math.round((x / w) * 100000); n[2] = Math.round((y / h) * 100000); return n; })] },
  };

  const CATEGORIES = [
    { id: 'lines', ar: 'الخطوط', en: 'Lines', de: 'Linien', shapes: ['line', 'lineArrow', 'lineDoubleArrow', 'elbow', 'elbowArrow', 'elbowDoubleArrow', 'curved', 'curvedArrow', 'curvedDoubleArrow'] },
    { id: 'rects', ar: 'المستطيلات', en: 'Rectangles', de: 'Rechtecke', shapes: ['rect', 'roundRect', 'snip1Rect', 'snip2SameRect', 'snip2DiagRect', 'snipRoundRect', 'round1Rect', 'round2SameRect', 'round2DiagRect'] },
    { id: 'basic', ar: 'الأشكال الأساسية', en: 'Basic Shapes', de: 'Standardformen', shapes: ['textbox', 'ellipse', 'triangle', 'rtTriangle', 'parallelogram', 'trapezoid', 'diamond', 'pentagon', 'hexagon', 'heptagon', 'octagon', 'decagon', 'dodecagon', 'pie', 'chord', 'teardrop', 'frame', 'halfFrame', 'corner', 'diagStripe', 'plus', 'plaque', 'can', 'cube', 'bevel', 'donut', 'noSmoking', 'blockArc', 'foldedCorner', 'smileyFace', 'heart', 'lightningBolt', 'sun', 'moon', 'cloud', 'arc', 'bracketPair', 'bracePair', 'leftBracket', 'rightBracket', 'leftBrace', 'rightBrace'] },
    { id: 'arrows', ar: 'الأسهم الكتلية', en: 'Block Arrows', de: 'Blockpfeile', shapes: ['rightArrow', 'leftArrow', 'upArrow', 'downArrow', 'leftRightArrow', 'upDownArrow', 'quadArrow', 'leftRightUpArrow', 'bentArrow', 'uturnArrow', 'leftUpArrow', 'bentUpArrow', 'curvedRightArrow', 'curvedLeftArrow', 'curvedUpArrow', 'curvedDownArrow', 'stripedRightArrow', 'notchedRightArrow', 'homePlate', 'chevron', 'rightArrowCallout', 'downArrowCallout', 'leftArrowCallout', 'upArrowCallout', 'leftRightArrowCallout', 'circularArrow'] },
    { id: 'math', ar: 'أشكال المعادلات', en: 'Equation Shapes', de: 'Formelformen', shapes: ['mathPlus', 'mathMinus', 'mathMultiply', 'mathDivide', 'mathEqual', 'mathNotEqual'] },
    { id: 'flow', ar: 'مخطط انسيابي', en: 'Flowchart', de: 'Flussdiagramm', shapes: ['flowChartProcess', 'flowChartAlternateProcess', 'flowChartDecision', 'flowChartInputOutput', 'flowChartPredefinedProcess', 'flowChartInternalStorage', 'flowChartDocument', 'flowChartMultidocument', 'flowChartTerminator', 'flowChartPreparation', 'flowChartManualInput', 'flowChartManualOperation', 'flowChartConnector', 'flowChartOffpageConnector', 'flowChartPunchedCard', 'flowChartPunchedTape', 'flowChartSummingJunction', 'flowChartOr', 'flowChartCollate', 'flowChartSort', 'flowChartExtract', 'flowChartMerge', 'flowChartOnlineStorage', 'flowChartDelay', 'flowChartMagneticTape', 'flowChartMagneticDisk', 'flowChartMagneticDrum', 'flowChartDisplay'] },
    { id: 'stars', ar: 'النجوم والشعارات', en: 'Stars and Banners', de: 'Sterne und Banner', shapes: ['irregularSeal1', 'irregularSeal2', 'star4', 'star5', 'star6', 'star7', 'star8', 'star10', 'star12', 'star16', 'star24', 'star32', 'ribbon2', 'ribbon', 'verticalScroll', 'horizontalScroll', 'wave', 'doubleWave'] },
    { id: 'callouts', ar: 'وسائل الشرح', en: 'Callouts', de: 'Legenden', shapes: ['wedgeRectCallout', 'wedgeRoundRectCallout', 'wedgeEllipseCallout', 'cloudCallout', 'borderCallout1'] },
  ];

  /* ---------------- lines ---------------- */
  /** Path of a line/connector from start to end inside a w×h box (unflipped: top-left → bottom-right). */
  function linePath(def, w, h) {
    if (def.route === 'elbow') return `M0 0H${f(w / 2)}V${f(h)}H${f(w)}`;
    if (def.route === 'curve') return `M0 0C${pt(w / 2, 0)} ${pt(w / 2, h)} ${pt(w, h)}`;
    return `M0 0L${pt(w, h)}`;
  }
  /** Direction (unit vector) at the end of a line, pointing out of the end. */
  function lineEndDir(def, w, h, atStart) {
    if (def.route === 'elbow' || def.route === 'curve') return atStart ? [-1, 0] : [1, 0];
    const L = Math.hypot(w, h) || 1;
    return atStart ? [-w / L, -h / L] : [w / L, h / L];
  }
  DEFS.line.paths = DEFS.lineArrow.paths = DEFS.lineDoubleArrow.paths = DEFS.elbow.paths = DEFS.elbowArrow.paths = DEFS.elbowDoubleArrow.paths =
    DEFS.curved.paths = DEFS.curvedArrow.paths = DEFS.curvedDoubleArrow.paths = null;

  const byPrst: Record<string, string> = {};
  Object.keys(DEFS).forEach((id) => { const d = DEFS[id]; d.id = id; if (!byPrst[d.prst]) byPrst[d.prst] = id; });
  byPrst.rect = 'rect';
  byPrst.straightConnector1 = 'line';
  byPrst.bentConnector2 = byPrst.bentConnector4 = byPrst.bentConnector5 = 'elbow';
  byPrst.curvedConnector2 = byPrst.curvedConnector4 = byPrst.curvedConnector5 = 'curved';
  byPrst.ellipseRibbon = 'ribbon';
  byPrst.ellipseRibbon2 = 'ribbon2';
  byPrst.flowChartPunchedCard = 'flowChartPunchedCard';
  ['borderCallout2', 'borderCallout3', 'callout1', 'callout2', 'callout3', 'accentCallout1', 'accentCallout2', 'accentCallout3', 'accentBorderCallout1', 'accentBorderCallout2', 'accentBorderCallout3'].forEach((p) => { byPrst[p] = 'borderCallout1'; });

  export const shapeDefs = {
    DEFS, CATEGORIES, linePath, lineEndDir,
    get: (id) => DEFS[id] || null,
    fromPrst: (prst) => byPrst[prst] || null,
    name: (id) => { const d = DEFS[id]; return d ? d[App.i18n.lang] || d.en : id; },
    /** DrawingML names of a shape's adjust values (adj, or adj1, adj2…). */
    adjNames: (id) => { const d = DEFS[id]; if (!d || !d.adj) return []; return d.adjNames || (d.adj.length === 1 ? ['adj'] : d.adj.map((_, i) => 'adj' + (i + 1))); },
    /** Path parts for a shape of size w×h (lines handled by the renderer). */
    parts(id, w, h, adj) {
      const d = DEFS[id];
      if (!d || !d.paths) return [];
      try { return d.paths(Math.max(0.01, w), Math.max(0.01, h), adj || d.adj || []); } catch (e) { console.warn('shape', id, e); return []; }
    },
  };
}

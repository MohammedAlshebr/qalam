/* Qalam — table styles: Table Design › Table Styles and Table Style Options, like Word's.
 *
 * The gallery has Word's 105 built-in table styles: the Plain Tables, and the seven Grid Table and seven List Table designs,
 * each in black and in the six accent colours of the Office theme. Each style is defined once below, the way Word defines
 * it: formatting for the whole table and for its conditional parts (header row, total row, first and last column, odd and
 * even banded rows and columns, the four corner cells), each with cell shading, text colour, bold, italic and borders.
 * From that one definition come
 *  - the look in the document: CSS rules (added for the styles in use) that key on classes decorate() gives each cell, for
 *    the parts it belongs to and the table edges it touches. They are worked out on the table's grid, so merged cells,
 *    the spacer rows of page breaks and right-to-left tables come out right;
 *  - the gallery's thumbnails (SVG), drawn with the table's Table Style Options, like Word's;
 *  - the style definitions in Word files: io/docx.ts writes them to styles.xml and knows them again by name.
 *
 * A table keeps its style in data-tstyle (Word's style id, "GridTable4-Accent1") and its Table Style Options in classes:
 * tbl-header (Header Row), tbl-total, tbl-firstcol, tbl-lastcol, tbl-bandrows, tbl-bandcols. Borders › No Border over a
 * style is tbl-plain, All Borders tbl-allb (a full grid over the style's lines). A table without data-tstyle has Qalam's
 * default look, Word's Table Grid, where tbl-header shades the first row (as it did before table styles).
 * What decorate() adds (the classes ts and ts-*; data-tsv, the style shown, which differs from data-tstyle while another
 * one is previewed; data-tsdir, the table's direction) is never saved: Layout.cleanHTML strips it, and it is worked out
 * again before each layout. */
namespace App {
  const t = App.t, el = App.util.el;
  const E = () => App.editor;

  /** A border: [kind, width in points, colour RRGGBB]; kind 's' single, 'd' double, 'n' none (Word's nil). */
  export type TableBorder = [string, number, string];
  /** A part's borders: t b s e on the top, bottom, start and end edges of the part's area, h v the lines inside it. */
  export interface TableBorders { t?: TableBorder; b?: TableBorder; s?: TableBorder; e?: TableBorder; h?: TableBorder; v?: TableBorder }
  export interface TablePart { fill?: string; color?: string; b?: boolean; i?: boolean; caps?: boolean; bd?: TableBorders }
  export interface TableStyle {
    id: string;                                  // Word's style id ("GridTable4-Accent1")
    name: string;                                // its name in Word files ("Grid Table 4 Accent 1")
    group: 'plain' | 'grid' | 'list';
    lab: [string, number?, string?, number?];    // its name in the interface: i18n key, number, variant, accent
    prio: number;                                // Word's uiPriority
    parts: Record<string, TablePart>;
  }
  export interface TableLook { header: boolean; total: boolean; firstCol: boolean; lastCol: boolean; bandRows: boolean; bandCols: boolean }
  interface Place { r: number; c: number; rs: number; cs: number }
  interface CellLook { fill: string; color: string; b: boolean; i: boolean; bd: { t: TableBorder; b: TableBorder; s: TableBorder; e: TableBorder } }

  /* ---------------- the styles ---------------- */
  /** Office's "Lighter n%" (pct > 0) or "Darker n%" (pct < 0) of a colour (RRGGBB): its lightness moved toward white or
   *  black, as in the colour panel. */
  function tint(hex: string, pct: number) {
    const n = parseInt(hex, 16), [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let l = (mx + mn) / 2;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const h = d ? (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0;
    const p = Math.abs(pct) / 100;
    l = pct > 0 ? l * (1 - p) + p : l * (1 - p);
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const v = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return v.map((q) => Math.round((q + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  const S = (w: number, c: string): TableBorder => ['s', w, c];
  const D = (w: number, c: string): TableBorder => ['d', w, c];
  const N: TableBorder = ['n', 0, '000000'];
  const all = (b: TableBorder): TableBorders => ({ t: b, b, s: b, e: b, h: b, v: b });
  const WHITE = 'FFFFFF';

  /** Grid Table n in colour a (with its Lighter 80/60/40% and Darker 25%). */
  function gridParts(n: number, a: string): Record<string, TablePart> {
    const l80 = tint(a, 80), l60 = tint(a, 60), l40 = tint(a, 40), d25 = tint(a, -25);
    const bands = { band1Vert: { fill: l80 }, band1Horz: { fill: l80 } };
    const open = { t: N, s: N, e: N, v: N }, openBottom = { b: N, s: N, e: N, v: N };   // Grid Table 3 and 7: rows without side lines
    switch (n) {
      case 1: return { whole: { bd: all(S(0.5, l60)) }, firstRow: { b: true, bd: { b: S(1.5, l40) } }, lastRow: { b: true, bd: { t: D(0.5, l40) } }, firstCol: { b: true }, lastCol: { b: true } };
      case 2: return { whole: { bd: { t: S(1.5, l40), b: S(1.5, l40), h: S(0.5, l40), v: S(0.5, l40) } }, firstRow: { b: true, fill: WHITE, bd: { b: S(1.5, l40) } }, lastRow: { b: true, fill: WHITE, bd: { t: D(0.5, l40) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      case 3: return { whole: { bd: all(S(0.5, l40)) }, firstRow: { b: true, fill: WHITE, bd: open }, lastRow: { b: true, fill: WHITE, bd: openBottom }, firstCol: { i: true, fill: WHITE, bd: { t: N, s: N, b: N } }, lastCol: { i: true, fill: WHITE, bd: { t: N, e: N, b: N } }, ...bands };
      case 4: return { whole: { bd: all(S(0.5, l40)) }, firstRow: { b: true, color: WHITE, fill: a, bd: { t: S(0.5, a), b: S(0.5, a), s: S(0.5, a), e: S(0.5, a), v: N } }, lastRow: { b: true, bd: { t: D(0.5, a) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      case 5: return { whole: { fill: l80, bd: all(S(0.5, WHITE)) }, firstRow: { b: true, color: WHITE, fill: a }, lastRow: { b: true, color: WHITE, fill: a }, firstCol: { b: true, color: WHITE, fill: a }, lastCol: { b: true, color: WHITE, fill: a }, band1Vert: { fill: l60 }, band1Horz: { fill: l60 } };
      case 6: return { whole: { color: d25, bd: all(S(0.5, l40)) }, firstRow: { b: true, bd: { b: S(1.5, l40) } }, lastRow: { b: true, bd: { t: D(0.5, l40) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      default: return { whole: { color: d25, bd: all(S(0.5, l40)) }, firstRow: { b: true, fill: WHITE, bd: open }, lastRow: { b: true, fill: WHITE, bd: openBottom }, firstCol: { i: true, fill: WHITE, bd: { t: N, s: N, b: N } }, lastCol: { i: true, fill: WHITE, bd: { t: N, e: N, b: N } }, ...bands };
    }
  }

  /** The four corner cells of a design whose header row and first column are set off by lines (an open corner, no lines). */
  const openCorners = { nwCell: { bd: { b: N, e: N } }, neCell: { bd: { b: N, s: N } }, swCell: { bd: { t: N, e: N } }, seCell: { bd: { t: N, s: N } } };

  /** List Table n in colour a. */
  function listParts(n: number, a: string): Record<string, TablePart> {
    const l80 = tint(a, 80), l40 = tint(a, 40), d25 = tint(a, -25);
    const bands = { band1Vert: { fill: l80 }, band1Horz: { fill: l80 } };
    switch (n) {
      case 1: return { whole: {}, firstRow: { b: true, bd: { b: S(0.5, l40) } }, lastRow: { b: true, bd: { t: S(0.5, l40) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      case 2: return { whole: { bd: { t: S(0.5, l40), b: S(0.5, l40), h: S(0.5, l40) } }, firstRow: { b: true }, lastRow: { b: true, bd: { t: D(0.5, l40) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      case 3: return { whole: { bd: { t: S(0.5, a), b: S(0.5, a), s: S(0.5, a), e: S(0.5, a) } }, firstRow: { b: true, color: WHITE, fill: a }, lastRow: { b: true, fill: WHITE, bd: { t: D(0.5, a) } }, firstCol: { b: true }, lastCol: { b: true }, band1Vert: { bd: { s: S(0.5, a), e: S(0.5, a) } }, band1Horz: { bd: { t: S(0.5, a), b: S(0.5, a) } } };
      case 4: return { whole: { bd: { t: S(0.5, l40), b: S(0.5, l40), s: S(0.5, l40), e: S(0.5, l40), h: S(0.5, l40) } }, firstRow: { b: true, color: WHITE, fill: a, bd: { t: S(0.5, a), b: S(0.5, a), s: S(0.5, a), e: S(0.5, a), v: N } }, lastRow: { b: true, bd: { t: D(0.5, l40) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      case 5: return { whole: { fill: a, color: WHITE, bd: { t: S(3, a), b: S(3, a), s: S(3, a), e: S(3, a) } }, firstRow: { b: true, bd: { b: S(1.5, WHITE) } }, lastRow: { b: true, bd: { t: S(0.5, WHITE) } }, firstCol: { b: true, bd: { e: S(0.5, WHITE) } }, lastCol: { b: true, bd: { s: S(0.5, WHITE) } }, band1Vert: { bd: { s: S(0.5, WHITE), e: S(0.5, WHITE) } }, band1Horz: { bd: { t: S(0.5, WHITE), b: S(0.5, WHITE) } } };
      case 6: return { whole: { color: d25, bd: { t: S(0.5, a), b: S(0.5, a) } }, firstRow: { b: true, bd: { b: S(0.5, a) } }, lastRow: { b: true, bd: { t: D(0.5, a) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands };
      default: return { whole: { color: d25 }, firstRow: { i: true, fill: WHITE, bd: { b: S(0.5, a) } }, lastRow: { i: true, fill: WHITE, bd: { t: S(0.5, a) } }, firstCol: { i: true, fill: WHITE, bd: { e: S(0.5, a) } }, lastCol: { i: true, fill: WHITE, bd: { s: S(0.5, a) } }, ...bands, ...openCorners };
    }
  }

  /** In the order of Word's gallery: the plain tables, then each Grid and List design (rows) in each colour (columns). */
  const LIST: TableStyle[] = [];
  (() => {
    const g1 = 'BFBFBF', g2 = '7F7F7F', g3 = 'F2F2F2', bands = { band1Vert: { fill: g3 }, band1Horz: { fill: g3 } };
    const plain = (id: string, name: string, lab: TableStyle['lab'], prio: number, parts: Record<string, TablePart>) => LIST.push({ id, name, group: 'plain', lab, prio, parts });
    plain('TableGrid', 'Table Grid', ['ts.tableGrid'], 39, { whole: { bd: all(S(0.5, '000000')) } });
    plain('GridTableLight', 'Grid Table Light', ['ts.gridLight'], 40, { whole: { bd: all(S(0.5, g1)) } });
    plain('PlainTable1', 'Plain Table 1', ['ts.plainTable', 1], 41, { whole: { bd: all(S(0.5, g1)) }, firstRow: { b: true }, lastRow: { b: true, bd: { t: D(0.5, g1) } }, firstCol: { b: true }, lastCol: { b: true }, ...bands });
    plain('PlainTable2', 'Plain Table 2', ['ts.plainTable', 2], 42, { whole: { bd: { t: S(0.5, g2), b: S(0.5, g2) } }, firstRow: { b: true, bd: { b: S(0.5, g2) } }, lastRow: { b: true, bd: { t: S(0.5, g2) } }, firstCol: { b: true }, lastCol: { b: true }, band1Vert: { bd: { s: S(0.5, g2), e: S(0.5, g2) } }, band1Horz: { bd: { t: S(0.5, g2), b: S(0.5, g2) } } });
    plain('PlainTable3', 'Plain Table 3', ['ts.plainTable', 3], 43, { whole: {}, firstRow: { b: true, caps: true, fill: WHITE, bd: { b: S(0.5, g2) } }, lastRow: { b: true, caps: true, fill: WHITE }, firstCol: { b: true, caps: true, fill: WHITE, bd: { e: S(0.5, g2) } }, lastCol: { b: true, caps: true, fill: WHITE }, ...bands, nwCell: { bd: { e: N } } });
    plain('PlainTable4', 'Plain Table 4', ['ts.plainTable', 4], 44, { whole: {}, firstRow: { b: true }, lastRow: { b: true }, firstCol: { b: true }, lastCol: { b: true }, ...bands });
    plain('PlainTable5', 'Plain Table 5', ['ts.plainTable', 5], 45, { whole: {}, firstRow: { i: true, fill: WHITE, bd: { b: S(0.5, g2) } }, lastRow: { i: true, fill: WHITE, bd: { t: S(0.5, g2) } }, firstCol: { i: true, fill: WHITE, bd: { e: S(0.5, g2) } }, lastCol: { i: true, fill: WHITE, bd: { s: S(0.5, g2) } }, ...bands, ...openCorners });
    const colours = ['000000'].concat(App.format.THEME.slice(4, 10).map((c) => c.slice(1).toUpperCase())); // Text 1, Accent 1-6
    const variant = { 1: 'Light', 5: 'Dark', 6: 'Colorful', 7: 'Colorful' };
    (['grid', 'list'] as const).forEach((group) => {
      const word = group === 'grid' ? 'Grid' : 'List';
      for (let n = 1; n <= 7; n++) colours.forEach((a, k) => {
        const v = variant[n] || '';
        LIST.push({
          id: `${word}Table${n}${v}${k ? '-Accent' + k : ''}`,
          name: `${word} Table ${n}${v ? ' ' + v : ''}${k ? ' Accent ' + k : ''}`,
          group, lab: [group === 'grid' ? 'ts.gridTable' : 'ts.listTable', n, v.toLowerCase(), k], prio: 45 + n,
          parts: group === 'grid' ? gridParts(n, a) : listParts(n, a),
        });
      });
    });
  })();
  const BY_ID = new Map(LIST.map((s) => [s.id.toLowerCase(), s] as [string, TableStyle]));
  const BY_NAME = new Map(LIST.map((s) => [s.name.toLowerCase(), s] as [string, TableStyle]));
  const byId = (id: string): TableStyle | null => (id && BY_ID.get(String(id).toLowerCase())) || null;

  /** A style's name in the interface: "Grid Table 4 - Accent 1", "جدول شبكة 4 - تمييز 1", "Gitternetztabelle 4 – Akzent 1". */
  function label(st: TableStyle) {
    const [key, n, v, a] = st.lab;
    let s = t(key, { n: n == null ? '' : n });
    if (v) s += ' ' + t('ts.v.' + v);
    if (a) s += t('ts.sep') + t('color.role.accent', { n: a });
    return s;
  }

  /* ---------------- Table Style Options ---------------- */
  const LOOK_CLASS: [keyof TableLook, string][] = [['header', 'tbl-header'], ['total', 'tbl-total'], ['firstCol', 'tbl-firstcol'],
    ['lastCol', 'tbl-lastcol'], ['bandRows', 'tbl-bandrows'], ['bandCols', 'tbl-bandcols']];
  /** Word's options for a new table: Header Row, First Column, Banded Rows. */
  const DEFAULT_LOOK: TableLook = { header: true, total: false, firstCol: true, lastCol: false, bandRows: true, bandCols: false };
  function lookOf(table: Element): TableLook {
    const L = {} as TableLook;
    LOOK_CLASS.forEach(([k, cls]) => { L[k] = table.classList.contains(cls); });
    return L;
  }
  /** The options a style shows with on this table: its own once it has a style; before that also Word's defaults, which
   *  picking a style turns on. */
  function shownLook(table: Element): TableLook {
    const L = lookOf(table);
    if (!table.hasAttribute('data-tstyle')) LOOK_CLASS.forEach(([k]) => { if (DEFAULT_LOOK[k]) L[k] = true; });
    return L;
  }

  /* ---------------- which parts a cell belongs to ---------------- */
  /** The parts in the order Word applies them (a later part's formatting wins), with the class that marks their cells. */
  const CLS: Record<string, string> = { whole: 'ts', band1Vert: 'ts-b1v', band2Vert: 'ts-b2v', band1Horz: 'ts-b1h', band2Horz: 'ts-b2h',
    lastCol: 'ts-lc', firstCol: 'ts-fc', lastRow: 'ts-lr', firstRow: 'ts-fr', swCell: 'ts-sw', seCell: 'ts-se', nwCell: 'ts-nw', neCell: 'ts-ne' };
  const ORDER = Object.keys(CLS);
  /** The area a part's borders go round: the whole table, a row, a column or one cell. */
  const AREA: Record<string, string> = { whole: 'table', band1Vert: 'col', band2Vert: 'col', lastCol: 'col', firstCol: 'col',
    band1Horz: 'row', band2Horz: 'row', lastRow: 'row', firstRow: 'row', swCell: 'cell', seCell: 'cell', nwCell: 'cell', neCell: 'cell' };
  /** Classes for the table edges a cell touches (top, bottom, start, end). */
  const EDGE = { t: 'ts-et', b: 'ts-eb', s: 'ts-es', e: 'ts-ee' };
  const SIDES = ['t', 'b', 's', 'e'] as const;

  /** The parts of a style a cell belongs to, and which table edges it touches. Like Word with merged cells, a cell counts
   *  from its first row and column: it is in the header row, a banded row or column, or the first column by where it
   *  starts; it is in the total row when it starts in the last row, and in the last column when it reaches it. Banding
   *  skips the header and total rows and the first and last columns when they are set off. */
  function regions(p: Place, R: number, C: number, L: TableLook, end?: boolean, bottom?: boolean) {
    const c1 = p.c + p.cs - 1;
    const fr = L.header && p.r === 0, lr = L.total && p.r === R - 1, fc = L.firstCol && p.c === 0, lc = L.lastCol && c1 === C - 1;
    const parts: string[] = [];
    if (L.bandCols && !fc && !lc) parts.push((p.c - (L.firstCol ? 1 : 0)) % 2 ? 'band2Vert' : 'band1Vert');
    if (L.bandRows && !fr && !lr) parts.push((p.r - (L.header ? 1 : 0)) % 2 ? 'band2Horz' : 'band1Horz');
    if (lc) parts.push('lastCol');
    if (fc) parts.push('firstCol');
    if (lr) parts.push('lastRow');
    if (fr) parts.push('firstRow');
    if (lr && fc) parts.push('swCell');
    if (lr && lc) parts.push('seCell');
    if (fr && fc) parts.push('nwCell');
    if (fr && lc) parts.push('neCell');
    return { t: p.r === 0, b: bottom != null ? bottom : p.r + p.rs === R, s: p.c === 0, e: end != null ? end : c1 === C - 1, parts };
  }

  /** Which of a part's borders a side of one of its cells takes: the outer one (t b s e) where the side lies on the edge
   *  of the part's area, the inside one (h v) where it doesn't. `edge`: the side is on the table's edge. */
  function borderKey(part: string, side: string, edge: boolean) {
    const area = AREA[part], across = side === 't' || side === 'b';
    if (area === 'cell' || (area === 'row' && across) || (area === 'col' && !across)) return side;
    return edge ? side : across ? 'h' : 'v';
  }
  /** A part's border by key; the whole table has none where it sets none (as Word's tables, based on Normal Table). */
  function borderOf(st: TableStyle, part: string, key: string): TableBorder | null {
    const p = st.parts[part], b = p && p.bd && p.bd[key];
    return b || (part === 'whole' ? N : null);
  }

  /** What a style gives one cell (the gallery's thumbnails): the parts in Word's order, a later one's settings winning. */
  function resolve(st: TableStyle, L: TableLook, p: Place, R: number, C: number): CellLook {
    const rg = regions(p, R, C, L), x: CellLook = { fill: '', color: '', b: false, i: false, bd: { t: N, b: N, s: N, e: N } };
    ORDER.forEach((k) => {
      const q = st.parts[k];
      if (k !== 'whole' && (!q || !rg.parts.includes(k))) return;
      if (q) { if (q.fill) x.fill = q.fill; if (q.color) x.color = q.color; if (q.b) x.b = true; if (q.i) x.i = true; }
      SIDES.forEach((side) => { const b = borderOf(st, k, borderKey(k, side, rg[side])); if (b) x.bd[side] = b; });
    });
    return x;
  }

  /* ---------------- CSS ---------------- */
  const px = (b: TableBorder) => (b[0] === 'd' ? Math.max(3, Math.round(b[1] * 4)) : Math.max(1, Math.round((b[1] * 4) / 3)));
  const borderCSS = (b: TableBorder) => (b[0] === 'n' ? 'none' : `${px(b)}px ${b[0] === 'd' ? 'double' : 'solid'} #${b[2]}`);
  /** CSS properties of the sides: the start and end edges by the table's direction (data-tsdir), not each cell's own. */
  const SIDE_CSS = { t: ['border-top'], b: ['border-bottom'], s: ['border-left', 'border-right'], e: ['border-right', 'border-left'] };

  /** The style's rules. They all weigh the same (the conditions sit in :where()), so their order is Word's order of the
   *  parts. A cell's own shading (inline) wins, and borders skip tables set to No Border (tbl-plain, showing gridlines)
   *  or All Borders (tbl-allb, a grid over the style); a preview (data-tsprev) shows what clicking the style does, which
   *  clears both and the cells' shading. */
  function cssOf(st: TableStyle) {
    const tbl = `.doc table[data-tsv="${st.id}"]`, cells = `${tbl} > * > tr > `, pv = `${tbl}[data-tsprev] > * > tr > `;
    const lines = (dir: string) => `${tbl}${dir}:is(:not(.tbl-plain, .tbl-allb), [data-tsprev]) > * > tr > `;
    const DIRS = [':not([data-tsdir="rtl"])', '[data-tsdir="rtl"]'];
    let css = `${pv}:where(.ts){background-color:transparent !important}\n`;
    ORDER.forEach((k) => {
      const p = st.parts[k];
      if (!p && k !== 'whole') return;
      const c = CLS[k], d = [];
      if (p && p.fill) d.push(`background-color:#${p.fill}`);
      if (p && p.color) d.push(`color:#${p.color}`, 'caret-color:auto'); // the caret takes the text's colour (white on a dark header)
      if (p && p.b) d.push('font-weight:700');
      if (p && p.i) d.push('font-style:italic');
      if (p && p.caps) d.push('text-transform:uppercase');
      if (d.length) css += `${cells}:where(.${c}){${d.join(';')}}\n`;
      if (p && p.fill) css += `${pv}:where(.${c}){background-color:#${p.fill} !important}\n`;
      SIDES.forEach((side) => {
        const kOn = borderKey(k, side, true), kOff = borderKey(k, side, false);
        const on = borderOf(st, k, kOn), off = borderOf(st, k, kOff);
        SIDE_CSS[side].forEach((prop, i) => {
          // each line twice: for the table, and (important, over the cells' own borders) for a preview
          const dir = SIDE_CSS[side].length > 1 ? DIRS[i] : '';
          const rule = (cond: string, b: TableBorder) => `${lines(dir)}:where(${cond}){${prop}:${borderCSS(b)}}\n${tbl}${dir}[data-tsprev] > * > tr > :where(${cond}){${prop}:${borderCSS(b)} !important}\n`;
          if (kOn === kOff) { if (on) css += rule(`.${c}`, on); return; }
          if (on) css += rule(`.${c}.${EDGE[side]}`, on);
          if (off) css += rule(`.${c}:not(.${EDGE[side]})`, off);
        });
      });
    });
    return css;
  }

  let sheet: HTMLStyleElement | null = null;
  const added = new Set<string>();
  function addCSS(st: TableStyle) {
    if (added.has(st.id)) return;
    added.add(st.id);
    if (!sheet) { sheet = document.createElement('style'); sheet.id = 'table-styles-css'; document.head.appendChild(sheet); }
    sheet.appendChild(document.createTextNode(cssOf(st)));
  }

  /* ---------------- decorating tables ---------------- */
  const DERIVED = /^ts(-|$)/;
  const ownCells = (table: HTMLTableElement) => Array.from(table.rows).flatMap((r) => Array.from(r.cells));
  function setClasses(cell: Element, want: string[]) {
    const have = Array.from(cell.classList).filter((c) => DERIVED.test(c));
    if (have.length === want.length && want.every((c) => cell.classList.contains(c))) return;
    have.forEach((c) => cell.classList.remove(c));
    if (want.length) cell.classList.add(...want);
    else if (!cell.getAttribute('class')) cell.removeAttribute('class');
  }

  /** A table's direction: as shown, or (in a detached copy, as for an exported file) from its dir or the document's. */
  function dirOf(table: HTMLElement) {
    const d = table.isConnected ? getComputedStyle(table).direction : '';
    if (d) return d;
    const a = table.closest('[dir]');
    return a ? a.getAttribute('dir') : App.doc && App.doc.settings && App.doc.settings.dir === 'ltr' ? 'ltr' : 'rtl';
  }

  /** Mark a table's cells with the parts of its style they belong to (or clear the marks of a table without one). */
  function decorate(table: HTMLTableElement) {
    const st = byId(table.getAttribute('data-tsprev') || table.getAttribute('data-tstyle'));
    if (!st) {
      if (table.hasAttribute('data-tsv')) table.removeAttribute('data-tsv');
      if (table.hasAttribute('data-tsdir')) table.removeAttribute('data-tsdir');
      ownCells(table).forEach((c) => setClasses(c, []));
      return;
    }
    addCSS(st);
    if (table.getAttribute('data-tsv') !== st.id) table.setAttribute('data-tsv', st.id);
    const rtl = dirOf(table) === 'rtl';
    if (rtl !== table.hasAttribute('data-tsdir')) { if (rtl) table.setAttribute('data-tsdir', 'rtl'); else table.removeAttribute('data-tsdir'); }
    const L = shownLook(table), g = App.tables.grid(table), R = g.rows.length, C = g.cols;
    g.pos.forEach((p, cell) => {
      // a row shorter than the table ends at its last cell, and a cell with no cells below it is on the bottom edge
      const c1 = p.c + p.cs - 1, below = g.m[p.r + p.rs];
      const end = c1 === C - 1 || !g.m[p.r][c1 + 1];
      let bottom = !below;
      if (below) { bottom = true; for (let c = p.c; c <= c1; c++) if (below[c]) bottom = false; }
      const rg = regions(p, R, C, L, end, bottom), want = ['ts'];
      SIDES.forEach((k) => { if (rg[k]) want.push(EDGE[k]); });
      rg.parts.forEach((k) => want.push(CLS[k]));
      setClasses(cell, want);
    });
    // cells outside the grid (none in practice) and the spacer rows of page breaks carry no marks
    ownCells(table).forEach((c) => { if (!g.pos.has(c)) setClasses(c, []); });
  }
  function decorateAll(root: ParentNode) {
    if (root) root.querySelectorAll('table[data-tstyle], table[data-tsprev], table[data-tsv]').forEach((x) => decorate(x as HTMLTableElement));
  }
  /** Remove everything decorate() adds (and a preview), in a copy of the document that is about to be saved. */
  function strip(root: Element) {
    root.querySelectorAll('table[data-tsv], table[data-tsprev], table[data-tsdir]').forEach((x) => ['data-tsv', 'data-tsprev', 'data-tsdir'].forEach((a) => x.removeAttribute(a)));
    root.querySelectorAll('td.ts, th.ts').forEach((c) => setClasses(c, []));
  }

  /* ---------------- the gallery ---------------- */
  const tableOf = (s?: EditorState): HTMLTableElement | null => {
    const c = (s || App.state || ({} as EditorState)).cell;
    return c && c.isConnected ? (c.closest('table') as HTMLTableElement) : null;
  };
  const f2 = (n: number) => Math.round(n * 100) / 100;
  /** A cell border's weight when two meet, like collapsed CSS borders: the wider wins, then double over single. */
  const weight = (b: TableBorder) => (b[0] === 'n' ? -1 : px(b) * 2 + (b[0] === 'd' ? 1 : 0));

  /** A thumbnail of a style on a 5 × 5 table, as in Word's gallery: shading, a stroke of text in each cell (thicker for
   *  bold) and the borders, right-to-left when the table is. */
  function thumb(st: TableStyle, L: TableLook, w: number, h: number, rtl: boolean) {
    const R = 5, C = 5, cw = w / C, rh = h / R;
    const g: CellLook[][] = [];
    for (let r = 0; r < R; r++) { g.push([]); for (let c = 0; c < C; c++) g[r].push(resolve(st, L, { r, c, rs: 1, cs: 1 }, R, C)); }
    const X = (c: number) => (rtl ? C - c - 1 : c) * cw;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" class="ts-thumb" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><rect width="${w}" height="${h}" fill="#fff"/>`;
    g.forEach((row, r) => row.forEach((x, c) => {
      const x0 = X(c), y0 = r * rh;
      if (x.fill && x.fill !== WHITE) s += `<rect x="${f2(x0)}" y="${f2(y0)}" width="${f2(cw)}" height="${f2(rh)}" fill="#${x.fill}"/>`;
      const len = cw * (x.b ? 0.56 : 0.44), pad = cw * 0.2, lx = rtl ? x0 + cw - pad - len : x0 + pad;
      s += `<path d="M${f2(lx)} ${f2(y0 + rh / 2)}h${f2(len)}" stroke="#${x.color || '404040'}" stroke-width="${x.b ? 1.6 : 1}" stroke-linecap="round"/>`;
    }));
    const line = (x1: number, y1: number, x2: number, y2: number, b: TableBorder) => {
      const sw = b[0] === 'd' ? 1.6 : Math.min(2.4, Math.max(0.75, b[1] * 0.8)), lo = sw / 2;
      if (y1 === y2) y1 = y2 = Math.min(h - lo, Math.max(lo, y1)); else x1 = x2 = Math.min(w - lo, Math.max(lo, x1));
      return `<path d="M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}" stroke="#${b[2]}" stroke-width="${sw}"/>`;
    };
    const pick = (a: TableBorder | null, z: TableBorder | null) => (!a ? z : !z ? a : weight(z) > weight(a) ? z : a);
    for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++) {
      const b = pick(r > 0 ? g[r - 1][c].bd.b : null, r < R ? g[r][c].bd.t : null);
      if (b && b[0] !== 'n') s += line(X(c), r * rh, X(c) + cw, r * rh, b);
    }
    for (let r = 0; r < R; r++) for (let c = 0; c <= C; c++) {
      const b = pick(c > 0 ? g[r][c - 1].bd.e : null, c < C ? g[r][c].bd.s : null), x = (rtl ? C - c : c) * cw;
      if (b && b[0] !== 'n') s += line(x, r * rh, x, (r + 1) * rh, b);
    }
    return s + '</svg>';
  }

  /** The options and direction the thumbnails are drawn with: those of the table the selection is in. */
  function galleryLook(s?: EditorState) {
    const tb = tableOf(s);
    return { L: tb ? shownLook(tb) : DEFAULT_LOOK, rtl: tb ? getComputedStyle(tb).direction === 'rtl' : document.documentElement.dir === 'rtl' };
  }

  /** "Apply (and Clear Formatting)" or "Apply and Maintain Formatting" (a gallery item's right-click menu, like Word's). */
  const applyMenu = (id: string): MenuItem[] => [
    { label: t('ts.applyClear'), action: () => TS.apply(id, false) },
    { label: t('ts.applyKeep'), action: () => TS.apply(id, true) },
  ];
  /** A gallery item: hovering previews the style on the table, clicking applies it. In a menu (More) it is named by a
   *  native tooltip, as Qalam's tooltips stay away from open menus. */
  function galleryButton(st: TableStyle, html: string, cls: string, inMenu?: boolean) {
    const name = label(st);
    const b = el('button', { class: cls, type: 'button', 'data-style': st.id, 'aria-label': name, html });
    if (inMenu) b.title = name; else b.dataset.tip = name;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('mouseenter', () => TS.preview(st.id));
    b.addEventListener('mouseleave', () => TS.preview(null));
    b.addEventListener('click', () => { App.ui.closeAll(); TS.apply(st.id); });
    b.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      TS.preview(null);
      if (App.commands.available('tableStyle')) App.ui.menu(applyMenu(st.id), { x: e.clientX, y: e.clientY });
    });
    return b;
  }

  /** A cell's own shading and borders (Cell Shading, or pasted from Word or a web page), which a style's click clears. */
  const DIRECT = ['background', 'background-color', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-inline-start', 'border-inline-end', 'border-block-start', 'border-block-end'];

  /* ---------------- preview ---------------- */
  let previewed: HTMLTableElement | null = null;

  const TS = {
    list: LIST,
    DEFAULT_LOOK,
    byId,
    label,
    lookOf,
    /** The classes for some Table Style Options. */
    classesOf: (L: TableLook) => LOOK_CLASS.filter(([k]) => L[k]).map(([, cls]) => cls),
    decorate,
    decorateAll,
    strip,

    /** The style of a table in a Word file, known by its name (Word writes built-in names in English; style ids can be
     *  translated) or else by its id. */
    fromWord(styleId: string, name?: string): TableStyle | null {
      return (name && BY_NAME.get(String(name).toLowerCase())) || byId(styleId);
    },

    /** The document's HTML with the classes its styled tables need (for a file that shows them without Qalam). */
    decorateHTML(html: string) {
      if (!/data-tstyle/.test(html)) return html;
      const d = document.createElement('div');
      d.innerHTML = html;
      decorateAll(d);
      return d.innerHTML;
    },
    /** The CSS of the styles a (decorated) piece of HTML uses. */
    cssFor(html: string) {
      const ids = new Set<string>();
      html.replace(/data-tsv="([^"]+)"/g, (m, id) => { ids.add(id); return m; });
      return Array.from(ids).map(byId).filter(Boolean).map(cssOf).join('');
    },

    /** Show style id on the selection's table while the pointer is over its gallery item; null ends the preview. */
    preview(id: string | null) {
      const st = id ? byId(id) : null;
      const table = st && App.commands.available('tableStyle') ? tableOf() : null;
      if (previewed && previewed !== table) {
        previewed.removeAttribute('data-tsprev');
        if (previewed.isConnected) decorate(previewed);
        previewed = null;
        App.layout.schedule();
      }
      if (!table || table.getAttribute('data-tsprev') === st.id) return;
      table.setAttribute('data-tsprev', st.id);
      previewed = table;
      decorate(table);
      App.layout.schedule();
    },

    /** Give the selection's table style id. Like Word's click on a style ("Apply (and Clear Formatting)"), the shading and
     *  borders put on the table and its cells by hand give way to the style's, unless keep ("Apply and Maintain
     *  Formatting"). A table's first style turns on Word's default options (Header Row, First Column, Banded Rows). */
    apply(id: string, keep?: boolean) {
      const st = byId(id);
      if (!st) return;
      TS.preview(null);
      E().change(() => {
        const c = App.tables.context();
        if (!c) return;
        const table = c.table;
        if (!table.hasAttribute('data-tstyle')) LOOK_CLASS.forEach(([k, cls]) => { if (DEFAULT_LOOK[k]) table.classList.add(cls); });
        table.setAttribute('data-tstyle', st.id);
        if (keep) return;
        table.classList.remove('tbl-plain', 'tbl-allb');
        table.classList.add('tbl-grid');
        App.tables.grid(table).pos.forEach((_, cell) => {
          DIRECT.forEach((prop) => cell.style.removeProperty(prop));
          if (!cell.getAttribute('style')) cell.removeAttribute('style');
        });
      });
    },
    /** Table Styles › Clear: back to Qalam's default table (Table Grid) without options. */
    clear() {
      TS.preview(null);
      E().change(() => {
        const c = App.tables.context();
        if (!c) return;
        c.table.removeAttribute('data-tstyle');
        c.table.classList.remove('tbl-allb');
        LOOK_CLASS.forEach(([, cls]) => c.table.classList.remove(cls));
      });
    },
    /** Turn one of the Table Style Options (its class) on or off for the selection's table. */
    toggle(cls: string) {
      E().change(() => { const c = App.tables.context(); if (c) c.table.classList.toggle(cls); });
    },
    has: (s: EditorState, cls: string) => { const tb = tableOf(s); return !!tb && tb.classList.contains(cls); },
    /** The style of the selection's table, for the gallery; a table without one looks like Table Grid. */
    currentId(s?: EditorState) {
      const tb = tableOf(s), st = tb && byId(tb.getAttribute('data-tstyle'));
      return st ? st.id : 'TableGrid';
    },

    /** The ribbon's gallery: an item per style with a small thumbnail (ribbon.ts lays them out and scrolls them). */
    galleryItems(s?: EditorState) {
      const { L, rtl } = galleryLook(s);
      return LIST.map((st) => galleryButton(st, thumb(st, L, 56, 40, rtl), 'gal-item tgal-item'));
    },
    /** What the thumbnails depend on: the gallery draws them again when it changes. */
    galleryKey(s?: EditorState) { const { L, rtl } = galleryLook(s); return JSON.stringify(L) + rtl; },
    /** Table Styles › More: all the styles in Word's groups, with larger thumbnails, and Clear. */
    galleryMenu(): MenuItem[] {
      const { L, rtl } = galleryLook(), cur = TS.currentId();
      const box = el('div', { class: 'tgal-panel' });
      ([['plain', 'ts.plainTables'], ['grid', 'ts.gridTables'], ['list', 'ts.listTables']] as [string, string][]).forEach(([group, key]) => {
        box.appendChild(el('div', { class: 'mhead', text: t(key) }));
        const grid = el('div', { class: 'tgal-grid' });
        LIST.filter((st) => st.group === group).forEach((st) => grid.appendChild(galleryButton(st, thumb(st, L, 64, 46, rtl), 'tgal-item' + (st.id === cur ? ' on' : ''), true)));
        box.appendChild(grid);
      });
      return [{ type: 'custom', el: box }, { type: 'sep' }, App.ui.item('tsClear', null, { label: t('ts.clear') })];
    },
  };
  export const tableStyles = TS;

  const inTable = (s: EditorState) => !!(s && s.inTable && !s.hf);
  const option = (cls: string, key: string): Command => ({ label: 'cmd.' + key, tip: 'tip.' + key, run: () => TS.toggle(cls), enabled: inTable, active: (s) => TS.has(s, cls) });
  App.commands.registerAll({
    tableStyle: { label: 'cmd.tableStyles', tip: 'tip.tableStyles', icon: 'tableStyles', run: (id) => TS.apply(id), enabled: inTable, value: (s) => TS.currentId(s) },
    tsClear: { label: 'cmd.tsClear', icon: 'clearFormat', run: () => TS.clear(), enabled: (s) => inTable(s) && !!tableOf(s) && tableOf(s).hasAttribute('data-tstyle') },
    tsTotalRow: option('tbl-total', 'tsTotalRow'),
    tsBandedRows: option('tbl-bandrows', 'tsBandedRows'),
    tsFirstCol: option('tbl-firstcol', 'tsFirstCol'),
    tsLastCol: option('tbl-lastcol', 'tsLastCol'),
    tsBandedCols: option('tbl-bandcols', 'tsBandedCols'),
  });
  // a preview ends when the selection leaves its table
  App.on('selection', () => { if (previewed && tableOf() !== previewed) TS.preview(null); });
}

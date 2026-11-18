/* Qalam — selecting parts of a table with the mouse, the way Word does it:
 *   • a strip along the start edge inside every cell (left in a left-to-right table, right in a right-to-left one), the
 *     cell selection bar, shows Word's small black arrow: click selects the cell, double-click selects its row, and
 *     dragging from there selects a block of cells;
 *   • beside a row, outside the table on its start side (the page margin), the pointer is the selection arrow: click
 *     selects the row, dragging up or down selects more rows;
 *   • just above the table's top border it is a black down arrow: click selects the column, dragging sideways more;
 *   • while the pointer is over a table, a handle at its top start corner (Word's move handle) selects the whole table,
 *     and a small square at its bottom end corner (Word's resize handle: bottom right in a left-to-right table, bottom
 *     left in a right-to-left one) resizes the whole table: drag it, and a dashed outline shows the new size until you
 *     let go; Shift keeps the proportions. The columns and rows keep theirs.
 * Shift+click with any of them extends the selection from the cell where it started. What gets selected is a block of
 * cells (tables.ts): tinted, and acted on as a whole: Backspace deletes it, Delete clears it, formatting goes to each
 * cell, copy takes it as a table. */
namespace App {
  const Sel = App.sel, U = App.util, el = U.el;
  const T = () => App.tables;
  type Cell = HTMLTableCellElement;
  interface Zone { kind: 'cell' | 'row' | 'col' | 'table' | 'size'; table: HTMLTableElement; cell?: Cell; r?: number; c?: number }
  interface Anchor { table: HTMLTableElement; r: number; c: number }

  const ABOVE = 9, INSIDE = 3; // px on screen: the column arrow shows from this far above the top border to this far below
  const NEAR = 28;             // px on screen beside a table where the row arrow shows (as well as in the page margin)
  let docroot: HTMLElement, handle: HTMLElement, sizer: HTMLElement, handleFor: HTMLTableElement = null;
  let cursorCls = '', dragging = false, anchor: Anchor = null;

  const rtlOf = (el: Element) => getComputedStyle(el).direction === 'rtl';
  const zoom = () => (App.layout.view === 'web' ? 1 : App.layout.zoom);
  const sameRange = (a: Range, b: Range) => a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;

  /* ---- Word's pointers (SVG, 20 × 20) ---- */
  const ARROW = [[17, 2], [17, 16.5], [13.6, 13.3], [11.4, 18.6], [9.2, 17.6], [11.3, 12.4], [6.5, 12.4]]; // selection arrow, up and right
  const SMALL = [[16, 3], [14.4, 10.2], [12.5, 8.3], [5.9, 14.9], [4.1, 13.1], [10.7, 6.5], [8.8, 4.6]];  // small black arrow
  const DOWN = [[10, 18], [4.5, 11.5], [8.6, 11.5], [8.6, 3], [11.4, 3], [11.4, 11.5], [15.5, 11.5]];     // black down arrow
  const mirror = (pts: number[][]) => pts.map(([x, y]) => [20 - x, y]);
  function cursor(pts: number[][], black: boolean, x: number, y: number) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><path d="M' + pts.map((p) => p.join(' ')).join('L') +
      `Z" fill="${black ? '#000' : '#fff'}" stroke="${black ? '#fff' : '#000'}" stroke-width="1" stroke-linejoin="round"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, default`;
  }
  function addStyles() {
    const rule = (cls: string, cur: string) => `#docroot.${cls}, #docroot.${cls} * { cursor: ${cur} !important; }`;
    const st = document.createElement('style');
    st.id = 'table-select-css';
    st.textContent = [
      rule('tsel-row', cursor(ARROW, false, 17, 2)), rule('tsel-row-rtl', cursor(mirror(ARROW), false, 3, 2)),
      rule('tsel-cell', cursor(SMALL, true, 16, 3)), rule('tsel-cell-rtl', cursor(mirror(SMALL), true, 4, 3)),
      rule('tsel-col', cursor(DOWN, true, 10, 17)),
      // while the resize handle is dragged, wherever the pointer goes
      'body.tsel-size, body.tsel-size * { cursor: nwse-resize !important; }', 'body.tsel-size-rtl, body.tsel-size-rtl * { cursor: nesw-resize !important; }',
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---- where things are on screen ---- */
  /** The grid row at height y: the one it is in (-1 between rows), or with near the closest. */
  function rowAt(g, y: number, near?: boolean): number {
    let best = -1, bd = Infinity;
    g.rows.forEach((row: HTMLElement, i: number) => {
      const r = row.getBoundingClientRect();
      const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      if (d < bd) { bd = d; best = i; }
    });
    return near || bd === 0 ? best : -1;
  }
  /** Left and right edge of each grid column: from a cell that spans just that column, or else shared out of a merged one. */
  function columns(g, rtl: boolean): number[][] {
    const out: number[][] = [];
    g.pos.forEach((p, cell: Cell) => {
      if (p.cs === 1 && !out[p.c]) { const r = cell.getBoundingClientRect(); out[p.c] = [r.left, r.right]; }
    });
    g.pos.forEach((p, cell: Cell) => {
      if (p.cs === 1) return;
      const r = cell.getBoundingClientRect(), w = r.width / p.cs;
      for (let k = 0; k < p.cs; k++) if (!out[p.c + k]) { const l = rtl ? r.right - (k + 1) * w : r.left + k * w; out[p.c + k] = [l, l + w]; }
    });
    return out;
  }
  /** The grid column at x (the closest one). */
  function colAt(cols: number[][], x: number): number {
    let best = 0, bd = Infinity;
    cols.forEach((e, c) => { if (!e) return; const d = x < e[0] ? e[0] - x : x > e[1] ? x - e[1] : 0; if (d < bd) { bd = d; best = c; } });
    return best;
  }

  /** What a press at (x, y) would select, or null where the mouse works as usual. */
  function zoneAt(x: number, y: number, target: Element): Zone | null {
    if (!target || !target.closest || document.body.classList.contains('ink-mode')) return null;
    if (target.closest('.tbl-handle')) return handleFor && handleFor.isConnected ? { kind: 'table', table: handleFor } : null;
    if (target.closest('.tbl-size')) return handleFor && handleFor.isConnected ? { kind: 'size', table: handleFor } : null;
    const root = Sel.root();
    if (!root || target.tagName === 'IMG' || target.closest('.shape, .shape-ui, .img-overlay')) return null;
    const cell = target.closest('td,th') as Cell;
    if (cell) {
      const table = cell.closest<HTMLTableElement>('table');
      if (!root.contains(table) || cell.closest('.pg-spacer')) return null;
      const rtl = rtlOf(table), tr = table.getBoundingClientRect();
      if (y - tr.top <= INSIDE) return { kind: 'col', table, c: colAt(columns(T().grid(table), rtl), x) };
      const r = cell.getBoundingClientRect(), z = zoom();
      const pad = parseFloat(getComputedStyle(cell)[rtl ? 'paddingRight' : 'paddingLeft']) || 0;
      const d = rtl ? r.right - x : x - r.left;
      return d >= 0 && d <= Math.max(4, Math.min(9, pad * z)) ? { kind: 'cell', table, cell } : null;
    }
    const er = root.getBoundingClientRect();
    for (const table of Array.from(root.querySelectorAll('table'))) {
      const tr = table.getBoundingClientRect();
      if (!tr.width || !tr.height || y < tr.top - ABOVE || y > tr.bottom) continue;
      const rtl = rtlOf(table);
      if (x >= tr.left && x <= tr.right && y <= tr.top + INSIDE) return { kind: 'col', table, c: colAt(columns(T().grid(table), rtl), x) };
      const out = rtl ? x - tr.right : tr.left - x;
      if (y < tr.top || out <= 0 || (out > NEAR && !(rtl ? x > er.right : x < er.left))) continue;
      const r = rowAt(T().grid(table), y);
      if (r >= 0) return { kind: 'row', table, r };
    }
    return null;
  }

  /* ---- the handles: select the whole table (top start corner), resize it (bottom end corner) ---- */
  function showHandle(table: HTMLTableElement | null) {
    if (!table || !table.isConnected) { handle.classList.remove('on'); sizer.classList.remove('on'); handleFor = null; return; }
    const tr = table.getBoundingClientRect(), z = zoom(), rtl = rtlOf(table);
    const p = App.layout.toDoc(rtl ? tr.right : tr.left, tr.top), q = App.layout.toDoc(rtl ? tr.left : tr.right, tr.bottom);
    const s = 13 / z, k = 8 / z, gap = 2 / z; // the same size on screen at any zoom
    Object.assign(handle.style, { width: s + 'px', height: s + 'px', top: p.y - s - gap + 'px', left: (rtl ? p.x + gap : p.x - s - gap) + 'px' });
    Object.assign(sizer.style, { width: k + 'px', height: k + 'px', top: q.y + gap + 'px', left: (rtl ? q.x - k - gap : q.x + gap) + 'px' });
    sizer.classList.toggle('rtl', rtl);
    handle.classList.add('on');
    sizer.classList.add('on');
    handleFor = table;
  }
  /** The pointer is on its way from the table to one of its handles (the box around all three). */
  function nearHandle(x: number, y: number) {
    if (!handleFor || !handle.classList.contains('on')) return false;
    const rs = [handle, sizer, handleFor].map((n) => n.getBoundingClientRect());
    return x >= Math.min(...rs.map((r) => r.left)) && x <= Math.max(...rs.map((r) => r.right)) && y >= Math.min(...rs.map((r) => r.top)) && y <= Math.max(...rs.map((r) => r.bottom));
  }

  /* ---- the mouse ---- */
  function onMove(e: MouseEvent) {
    if (dragging) return;
    const target = e.target as Element;
    const z = zoneAt(e.clientX, e.clientY, target);
    const cls = !z || z.kind === 'table' || z.kind === 'size' ? '' : z.kind === 'col' ? 'tsel-col' : 'tsel-' + z.kind + (rtlOf(z.table) ? '-rtl' : '');
    if (cls !== cursorCls) {
      if (cursorCls) docroot.classList.remove(cursorCls);
      if (cls) docroot.classList.add(cls);
      cursorCls = cls;
    }
    const root = Sel.root(), over = target && target.closest ? (target.closest('table') as HTMLTableElement) : null;
    const table = (over && root && root.contains(over) && !target.closest('.shape') ? over : null) || (z && z.table) || null;
    if (table) { if (table !== handleFor || !handle.classList.contains('on')) showHandle(table); }
    else if (!nearHandle(e.clientX, e.clientY)) showHandle(null);
  }

  /** Where Shift+click extends from: the cell the current selection started in (or the last press, while the
   *  selection is still the one it made). */
  function anchorFor(table: HTMLTableElement, g): Anchor | null {
    const r = Sel.range();
    if (anchor && anchor.table === table && r && T().picked && sameRange(r, T().picked)) return anchor;
    const cell = r && T().cellAt(table, r.startContainer, r.startOffset, false);
    const p = cell && g.pos.get(cell);
    return p ? { table, r: p.r, c: p.c } : null;
  }

  function onDown(e: MouseEvent) {
    if (e.button !== 0 || e.altKey || (App.isMac && e.ctrlKey)) return;
    const z = zoneAt(e.clientX, e.clientY, e.target as Element);
    if (!z) return;
    e.preventDefault();
    e.stopPropagation();
    const { table } = z, g = T().grid(table), R = g.rows.length - 1, C = g.cols - 1;
    if (z.kind === 'size') { resize(table, e); return; }
    const from = e.shiftKey && z.kind !== 'table' ? anchorFor(table, g) : null;
    if (z.kind === 'table') { anchor = { table, r: 0, c: 0 }; T().pickRect(table, 0, 0, R, C); return; }
    if (z.kind === 'row') {
      if (from) { T().pickRect(table, from.r, 0, z.r, C); return; }
      anchor = { table, r: z.r, c: 0 };
      T().pickRect(table, z.r, 0, z.r, C);
      drag('row', table, anchor, e);
      return;
    }
    if (z.kind === 'col') {
      if (from) { T().pickRect(table, 0, from.c, R, z.c); return; }
      anchor = { table, r: 0, c: z.c };
      T().pickRect(table, 0, z.c, R, z.c);
      drag('col', table, anchor, e);
      return;
    }
    const p = g.pos.get(z.cell);
    if (!p) return;
    if (e.detail >= 2) { anchor = { table, r: p.r, c: 0 }; T().pickRect(table, p.r, 0, p.r + p.rs - 1, C); return; } // double-click: its row
    if (from) { T().pickRect(table, from.r, from.c, p.r, p.c); return; }
    anchor = { table, r: p.r, c: p.c };
    T().pick(z.cell, z.cell);
    drag('cell', table, anchor, e);
  }

  /** Dragging on from a press: more rows, more columns, or a block of cells from the anchor to the pointer. */
  function drag(kind: 'row' | 'col' | 'cell', table: HTMLTableElement, from: Anchor, down: MouseEvent) {
    const g = T().grid(table), rtl = rtlOf(table), R = g.rows.length - 1, C = g.cols - 1;
    let last = kind === 'row' ? `${from.r}` : kind === 'col' ? `${from.c}` : `${from.r},${from.c}`;
    let moved = false;
    dragging = true;
    const move = (e: MouseEvent) => {
      if (!(e.buttons & 1) || !table.isConnected) { end(); return; }
      if (!moved && Math.abs(e.clientX - down.clientX) < 3 && Math.abs(e.clientY - down.clientY) < 3) return;
      moved = true;
      const r = rowAt(g, e.clientY, true), c = colAt(columns(g, rtl), e.clientX);
      const key = kind === 'row' ? `${r}` : kind === 'col' ? `${c}` : `${r},${c}`;
      if (key === last) return;
      last = key;
      if (kind === 'row') T().pickRect(table, from.r, 0, r, C);
      else if (kind === 'col') T().pickRect(table, 0, from.c, R, c);
      else T().pickRect(table, from.r, from.c, r, c);
    };
    const end = () => {
      dragging = false;
      document.removeEventListener('mousemove', move, true);
      document.removeEventListener('mouseup', end, true);
    };
    document.addEventListener('mousemove', move, true);
    document.addEventListener('mouseup', end, true);
  }

  /** Dragging the resize handle: a dashed outline from the table's top start corner shows the new size, and letting go
   *  resizes the table to it (tables.ts resize). Shift keeps the table's proportions. It can't get wider than the text
   *  (or the cell it is in), nor narrower than a few millimetres a column. */
  function resize(table: HTMLTableElement, down: MouseEvent) {
    const z = zoom(), rtl = rtlOf(table), box = table.getBoundingClientRect(), g = T().grid(table);
    const w0 = box.width / z, h0 = box.height / z;
    const host = table.parentElement, hs = getComputedStyle(host);
    const maxW = host.clientWidth - (parseFloat(hs.paddingLeft) || 0) - (parseFloat(hs.paddingRight) || 0);
    const minW = Math.min(maxW, Math.max(24, g.cols * 16)), minH = Math.max(12, g.rows.length * 8);
    const outline = el('div', { class: 'tbl-outline' });
    document.getElementById('overlay').appendChild(outline);
    let w = w0, h = h0;
    dragging = true;
    document.body.classList.add(rtl ? 'tsel-size-rtl' : 'tsel-size');
    const draw = (e: MouseEvent) => {
      const dx = ((e.clientX - down.clientX) / z) * (rtl ? -1 : 1), dy = (e.clientY - down.clientY) / z;
      w = U.clamp(w0 + dx, minW, maxW);
      h = Math.max(minH, h0 + dy);
      if (e.shiftKey) { // the side dragged further sets the scale of both
        const kw = w / w0, kh = h / h0, k = U.clamp(Math.abs(kw - 1) >= Math.abs(kh - 1) ? kw : kh, minW / w0, maxW / w0);
        w = w0 * k;
        h = Math.max(minH, h0 * k);
      }
      const r = table.getBoundingClientRect(), p = App.layout.toDoc(rtl ? r.right : r.left, r.top);
      Object.assign(outline.style, { left: (rtl ? p.x - w : p.x) + 'px', top: p.y + 'px', width: w + 'px', height: h + 'px' });
    };
    const move = (e: MouseEvent) => { if (!(e.buttons & 1)) { end(e); return; } draw(e); };
    const end = (e: MouseEvent) => {
      dragging = false;
      outline.remove();
      document.body.classList.remove('tsel-size', 'tsel-size-rtl');
      document.removeEventListener('mousemove', move, true);
      document.removeEventListener('mouseup', end, true);
      const dw = Math.abs(w - w0) > 1.5, dh = Math.abs(h - h0) > 3; // a hand that wobbles doesn't set the other one
      if (table.isConnected && (dw || dh)) T().resize(table, dw ? w : null, dh ? h : null, maxW);
    };
    draw(down);
    document.addEventListener('mousemove', move, true);
    document.addEventListener('mouseup', end, true);
  }

  export const tableSelect = {
    zoneAt,
    init() {
      docroot = document.getElementById('docroot');
      addStyles();
      handle = el('div', { class: 'tbl-handle', 'aria-hidden': 'true' });
      handle.innerHTML = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 1.5v9M1.5 6h9M6 1.5L4.6 2.9M6 1.5l1.4 1.4M6 10.5L4.6 9.1M6 10.5l1.4-1.4M1.5 6l1.4-1.4M1.5 6l1.4 1.4M10.5 6L9.1 4.6M10.5 6L9.1 7.4"/></svg>';
      sizer = el('div', { class: 'tbl-size', 'aria-hidden': 'true' });
      document.getElementById('overlay').append(handle, sizer);
      docroot.addEventListener('mousemove', onMove, { passive: true });
      docroot.addEventListener('mouseleave', () => {
        if (dragging) return;
        if (cursorCls) docroot.classList.remove(cursorCls);
        cursorCls = '';
        showHandle(null);
      });
      // before the page's own handlers (layout.ts places the caret on a press in the margin)
      docroot.addEventListener('mousedown', onDown, true);
      docroot.addEventListener('dblclick', (e) => { if (zoneAt(e.clientX, e.clientY, e.target as Element)) { e.preventDefault(); e.stopPropagation(); } }, true);
      App.on('layout', () => { if (handleFor) showHandle(handleFor); });
      App.on('change', () => showHandle(null));
    },
  };
}

/* Qalam — tables: insert, rows/columns, merge/split cells, borders, shading, cell navigation.
 *
 * Merged cells are ordinary colspan/rowspan cells. Commands that change a table's structure work on its grid of slots
 * (T.grid), so merged cells stay whole, and like Word they act on the selected cells: the rectangle from the cell where
 * the selection starts to the cell where it ends (T.selection).
 * Column widths: with table-layout: fixed the browser takes them from a <colgroup>, or else from the cells of the first
 * row, where a merged cell evens out the columns it spans. So before the structure of a table with set widths changes,
 * they move into a <colgroup> (T.keepWidths); tables without set widths keep equal columns. */
namespace App {
  const Sel = App.sel, U = App.util;
  const E = () => App.editor;

  type Cell = HTMLTableCellElement;
  /** A cell's place in the grid: its top-left slot and how many rows and columns it covers. */
  interface Pos { r: number; c: number; rs: number; cs: number }
  /** m[r][c] is the cell covering slot (r, c); slots past the end of a short row are empty. */
  interface Grid { rows: HTMLTableRowElement[]; m: Cell[][]; pos: Map<Cell, Pos>; cols: number }
  interface Rect { r0: number; r1: number; c0: number; c1: number }
  interface CellSelection { table: HTMLTableElement; g: Grid; rect: Rect; cells: Cell[] }

  const EPS = 0.5; // px: column edges closer than this are the same edge

  const setSpans = (cell: Cell, cs: number, rs: number) => {
    if (cs > 1) cell.colSpan = cs; else cell.removeAttribute('colspan');
    if (rs > 1) cell.rowSpan = rs; else cell.removeAttribute('rowspan');
  };
  /** n slots shared out over k ≤ n parts as evenly as possible. */
  const share = (n: number, k: number) => Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
  /** A new cell takes the formatting of the cell it comes from (shading, borders, alignment), not its width. */
  const copyFormat = (from: Cell, to: Cell) => {
    to.style.cssText = from.style.cssText;
    to.style.removeProperty('width');
    if (!to.getAttribute('style')) to.removeAttribute('style');
  };
  const sameRange = (a: Range, b: Range) => a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;
  /** The cell covering slot (r, c), or the nearest cell in that row (rows can be short). */
  const slotNear = (g: Grid, r: number, c: number): Cell | null => {
    const slots = g.m[r] || [];
    for (let d = 0; d <= Math.max(c, slots.length); d++) {
      if (slots[c - d]) return slots[c - d];
      if (slots[c + d]) return slots[c + d];
    }
    return null;
  };

  const T = {
    build(rows, cols) {
      let html = '<table class="tbl-grid"><tbody>';
      for (let r = 0; r < rows; r++) {
        html += '<tr>';
        for (let c = 0; c < cols; c++) html += '<td><p><br></p></td>';
        html += '</tr>';
      }
      return html + '</tbody></table>';
    },

    insert(rows, cols) {
      rows = Math.max(1, Math.min(rows | 0, 200));
      cols = Math.max(1, Math.min(cols | 0, 40));
      E().change(() => {
        E().insertHTML(T.build(rows, cols).replace('<table ', '<table data-new="1" '));
        const tbl = E().el.querySelector('table[data-new]');
        if (tbl) {
          tbl.removeAttribute('data-new');
          const p = tbl.querySelector('td p');
          if (p) Sel.caret(p, 0);
        }
      });
    },

    context() {
      const r = Sel.range();
      const cell = r && Sel.closest(r.startContainer, 'td,th');
      if (!cell) return null;
      const row = cell.parentElement;
      const table = row.closest('table');
      return { cell, row, table, rowIndex: T.rows(table).indexOf(row), colIndex: Array.from(row.cells).indexOf(cell) };
    },
    rows: (table): HTMLTableRowElement[] => Array.from(table.rows as HTMLCollectionOf<HTMLTableRowElement>).filter((r) => !r.classList.contains('pg-spacer')),
    newCell(tag?) { const c = document.createElement(tag || 'td'); c.innerHTML = '<p><br></p>'; return c; },

    /** The table as a grid of slots (see Grid). Row spans that run past the last row are cut off. */
    grid(table): Grid {
      const rows = T.rows(table);
      const m: Cell[][] = rows.map(() => []);
      const pos = new Map<Cell, Pos>();
      rows.forEach((row, r) => {
        let c = 0;
        Array.from(row.cells).forEach((cell) => {
          while (m[r][c]) c++;
          const rs = Math.max(1, Math.min(cell.rowSpan || 1, rows.length - r)), cs = Math.max(1, cell.colSpan || 1);
          pos.set(cell, { r, c, rs, cs });
          for (let dr = 0; dr < rs; dr++) for (let dc = 0; dc < cs; dc++) m[r + dr][c + dc] = cell;
          c += cs;
        });
      });
      return { rows, m, pos, cols: m.reduce((a, x) => Math.max(a, x.length), 0) };
    },

    /** The cell of `table` that holds a selection boundary, or null when the boundary is outside its cells. */
    cellAt(table, node, offset, isEnd): Cell | null {
      let n = node;
      // Firefox selects whole cells with ranges inside the row: (tr, i) … (tr, i + 1)
      if (n && n.nodeType === 1 && /^(TR|TBODY|THEAD|TFOOT|TABLE)$/.test(n.tagName)) {
        n = n.childNodes[isEnd ? offset - 1 : offset] || n;
        if (n.nodeType === 1 && n.tagName === 'TR') n = (isEnd ? n.lastElementChild : n.firstElementChild) || n;
      }
      for (; n && n !== table; n = n.parentNode) {
        if (n.nodeType === 1 && (n.tagName === 'TD' || n.tagName === 'TH') && n.closest('table') === table) return n;
      }
      return null;
    },

    /** The selected cells, like Word: the rectangle from the cell where the selection starts to the cell where it ends,
     *  grown so that no merged cell is cut. (Chrome and Safari select across the cells in between in reading order,
     *  Firefox can hold one range per cell.) A selection that runs on past the table takes whole rows. */
    selection(): CellSelection | null {
      const c = T.context();
      if (!c) return null;
      const table = c.table, g = T.grid(table);
      const ranges: Range[] = [];
      const ws = window.getSelection();
      for (let i = 0; ws && i < ws.rangeCount; i++) { const r = ws.getRangeAt(i); if (table.contains(r.startContainer)) ranges.push(r); }
      if (!ranges.length) ranges.push(Sel.range()); // focus is in a dialog or the ribbon: the saved selection
      let r0 = Infinity, r1 = -1, c0 = Infinity, c1 = -1;
      const add = (cell) => {
        const p = g.pos.get(cell);
        if (!p) return;
        r0 = Math.min(r0, p.r); c0 = Math.min(c0, p.c); r1 = Math.max(r1, p.r + p.rs - 1); c1 = Math.max(c1, p.c + p.cs - 1);
      };
      for (const r of ranges) {
        const a = T.cellAt(table, r.startContainer, r.startOffset, false);
        const b = r.collapsed ? a : T.cellAt(table, r.endContainer, r.endOffset, true);
        add(a);
        if (b) add(b);
        else if (a) { r1 = g.rows.length - 1; c0 = 0; c1 = g.cols - 1; } // runs on past the table
      }
      if (r1 < 0) add(c.cell);
      if (r1 < 0) return null;
      for (let grew = true; grew;) {
        grew = false;
        for (let r = r0; r <= r1 && !grew; r++) for (let col = c0; col <= c1 && !grew; col++) {
          const x = g.m[r][col], p = x && g.pos.get(x);
          if (!p || (p.r >= r0 && p.c >= c0 && p.r + p.rs - 1 <= r1 && p.c + p.cs - 1 <= c1)) continue;
          r0 = Math.min(r0, p.r); c0 = Math.min(c0, p.c); r1 = Math.max(r1, p.r + p.rs - 1); c1 = Math.max(c1, p.c + p.cs - 1);
          grew = true;
        }
      }
      const seen = new Set<Cell>();
      for (let r = r0; r <= r1; r++) for (let col = c0; col <= c1; col++) { const x = g.m[r][col]; if (x) seen.add(x); }
      return { table, g, rect: { r0, r1, c0, c1 }, cells: Array.from(seen) };
    },

    /* ---- a block of selected cells ----
     * When the selection runs from one cell to another of the same table, the cells of its rectangle are selected as a
     * block, like Word: they are tinted (the browser's own highlight, which runs through the cells in reading order, is
     * hidden) and what you do acts on them: formatting goes to each cell, Delete clears them, Backspace deletes them
     * (deleteBlock), typing and pasting replace their contents, copy and cut take them as a table, and anything else
     * inserted goes into the first cell. A single cell is a block too when it was picked as a cell (pick: the cell
     * selection bar, Table › Select › Select Cell), as in Word, where that selects the cell, not just its text. */
    picked: null as Range | null,
    block(): CellSelection | null {
      const r = Sel.range();
      if (!r || r.collapsed) return null;
      const s = T.selection();
      if (!s) return null;
      const a = T.cellAt(s.table, r.startContainer, r.startOffset, false), b = T.cellAt(s.table, r.endContainer, r.endOffset, true);
      const ws = window.getSelection();
      const many = !!ws && ws.rangeCount > 1; // Firefox: one range per selected cell
      if (a && b && (a !== b || many) && s.cells.length > 1) return s;
      if (a && a === b && T.picked && sameRange(r, T.picked)) return s;
      T.picked = null;
      return null;
    },

    /** Select cells a to z (in either order) as a block of whole cells, even when it is one cell (see block()). */
    pick(a: Cell, z: Cell) {
      if (a !== z && a.compareDocumentPosition(z) & Node.DOCUMENT_POSITION_PRECEDING) [a, z] = [z, a];
      E().focus(false);
      T.selectCells(a, z);
      const r = Sel.get();
      T.picked = r ? r.cloneRange() : null;
      T.paint();
    },
    /** Pick the cells of grid rows r0…r1 and columns c0…c1 (given in any order; merged cells make it bigger). */
    pickRect(table, r0: number, c0: number, r1: number, c1: number) {
      const g = T.grid(table), last = g.rows.length - 1;
      if (last < 0 || !g.cols) return;
      const ra = U.clamp(Math.min(r0, r1), 0, last), rb = U.clamp(Math.max(r0, r1), 0, last);
      const ca = U.clamp(Math.min(c0, c1), 0, g.cols - 1), cb = U.clamp(Math.max(c0, c1), 0, g.cols - 1);
      const a = slotNear(g, ra, ca), z = slotNear(g, rb, cb);
      if (a && z) T.pick(a, z);
    },
    /** Table › Select, like Word: the cells, rows or columns the selection is in, or the whole table. */
    selectPart(kind: 'cell' | 'row' | 'col' | 'table') {
      const s = T.selection();
      if (!s) return;
      const { table, g, rect: { r0, r1, c0, c1 } } = s, R = g.rows.length - 1, C = g.cols - 1;
      if (kind === 'cell') T.pickRect(table, r0, c0, r1, c1);
      else if (kind === 'row') T.pickRect(table, r0, 0, r1, C);
      else if (kind === 'col') T.pickRect(table, 0, c0, R, c1);
      else T.pickRect(table, 0, 0, R, C);
    },
    /** The block takes whole rows (nothing else in its rows) or whole columns (nothing else in its columns). */
    wholeRows: (b: CellSelection) => b.g.m.slice(b.rect.r0, b.rect.r1 + 1).every((slots) => slots.every((x, c) => !x || (c >= b.rect.c0 && c <= b.rect.c1))),
    wholeCols: (b: CellSelection) => b.g.m.every((slots, r) => (r >= b.rect.r0 && r <= b.rect.r1) || slots.slice(b.rect.c0, b.rect.c1 + 1).every((x) => !x)),

    /** Tint the selected block; runs on every selection change and after each layout pass (which strips the tint). */
    paint() {
      const b = T.block();
      const on = new Set<Element>(b ? [b.table, ...b.cells] : []);
      document.querySelectorAll('.q-cellsel, .q-cellsel-on').forEach((n) => {
        if (on.has(n)) return;
        n.classList.remove('q-cellsel', 'q-cellsel-on');
        if (!n.getAttribute('class')) n.removeAttribute('class');
      });
      if (b) { b.table.classList.add('q-cellsel-on'); b.cells.forEach((c) => c.classList.add('q-cellsel')); }
    },

    /** Select from the start of cell a's first paragraph to the end of cell z's last one (inside the paragraphs, so
     *  the editor sees lists, links and styles there as it does for any selection). */
    selectCells(a, z) {
      const first = Sel.blockOf(a, 0), last = Sel.blockOf(z, z.childNodes.length, true);
      const r = document.createRange();
      if (first && a.contains(first)) r.setStart(first, 0); else r.setStart(a, 0);
      if (last && z.contains(last)) r.setEnd(last, last.childNodes.length); else r.setEnd(z, z.childNodes.length);
      Sel.select(r);
    },
    selectContents(cell) { T.selectCells(cell, cell); },
    /** Select the block again (from its top-left cell to its bottom-right one), e.g. after formatting each cell. */
    selectBlock(b: CellSelection) {
      if (!b.table.isConnected) return;
      const { r0, r1, c0, c1 } = b.rect;
      T.pickRect(b.table, r0, c0, r1, c1);
    },

    /** Run fn once per cell of a selected block, with the selection on that cell's contents (one undo step; the block
     *  stays selected), or just once for any other selection. Used by dialogs that format the selection. */
    eachCell(fn: () => void) {
      const b = T.block();
      if (!b) { fn(); return; }
      E().change(() => {
        b.cells.forEach((x) => { T.selectContents(x); App.state = E().formatState(); fn(); });
        T.selectBlock(b);
      });
    },

    /** Delete the contents of the block's cells, keeping the cells (with Track Changes on, as tracked deletions),
     *  and put the caret in the first one. Call inside E().change. */
    clearBlock(b: CellSelection) {
      const tracked = App.track && App.track.active();
      b.cells.forEach((cell) => {
        if (E().isEmptyBlock(cell)) return;
        if (tracked) { const r = document.createRange(); r.selectNodeContents(cell); App.track.deleteRange(r, 'forward'); return; }
        const first = T.blocksOf(cell)[0]; // the empty paragraph keeps the first one's formatting
        const p = first && /^(P|H[1-6]|PRE|BLOCKQUOTE)$/.test(first.tagName) ? (first.cloneNode(false) as HTMLElement) : document.createElement('p');
        ['id', 'data-tc', 'data-tca', 'data-tcd'].forEach((a) => p.removeAttribute(a));
        p.appendChild(document.createElement('br'));
        cell.replaceChildren(p);
      });
      Sel.caretStart(b.cells[0]);
    },
    /** Pasting over a selected block replaces its contents, like typing. Call inside E().change. */
    takeBlock() { const b = T.block(); if (b) T.clearBlock(b); return !!b; },
    /** Anything else inserted over a selected block (a symbol, picture, table…) goes to the start of its first cell. */
    leaveBlock() { const b = T.block(); if (b) Sel.caretStart(b.cells[0]); },

    /** Typing, Enter and Delete/Backspace over a selected block (see block()). True when it took the event. */
    onBeforeInput(e: InputEvent) {
      const t = e.inputType || '';
      const typing = t === 'insertText' || t === 'insertReplacementText', enter = t === 'insertParagraph' || t === 'insertLineBreak';
      if (!e.cancelable || !(typing || enter || (/^delete/.test(t) && t !== 'deleteByDrag' && t !== 'deleteByCut'))) return false;
      const b = T.block();
      if (!b) return false;
      e.preventDefault();
      // Backspace deletes the cells themselves, Delete only their contents (with Track Changes on, both clear them)
      if (t === 'deleteContentBackward' && !(App.track && App.track.active())) { T.deleteBlock(b); return true; }
      const text = typing ? (e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData('text/plain') : '') : '';
      E().change(() => {
        T.clearBlock(b);
        if (text) E().typeText(text);
        else if (enter && !(App.track && App.track.active())) E().exec(t);
      });
      return true;
    },

    /** Copy (or cut) a selected block as a table of those cells, like Word. True when it took the event. */
    copyBlock(e: ClipboardEvent, cut: boolean) {
      const b = T.block();
      if (!b) return false;
      const { table, g, rect } = b;
      const out = document.createElement('table');
      out.className = Array.from(table.classList).filter((c) => /^tbl-/.test(c)).join(' ') || 'tbl-grid';
      if (table.getAttribute('dir')) out.setAttribute('dir', table.getAttribute('dir'));
      if (table.getAttribute('data-tstyle')) out.setAttribute('data-tstyle', table.getAttribute('data-tstyle'));
      if (T.colgroup(table)) T.setCols(out, T.measure(table, g).slice(rect.c0, rect.c1 + 1));
      const body = out.appendChild(document.createElement('tbody'));
      const lines = [];
      for (let r = rect.r0; r <= rect.r1; r++) {
        const tr = body.appendChild(document.createElement('tr'));
        const texts = [];
        for (let c = rect.c0; c <= rect.c1; c++) {
          const x = g.m[r][c], p = x && g.pos.get(x);
          if (!p || p.c !== c) continue;
          texts.push(p.r === r ? x.innerText.replace(/\s*\n\s*/g, ' ').trim() : '');
          if (p.r === r) tr.appendChild(x.cloneNode(true));
        }
        lines.push(texts.join('\t'));
      }
      T.tidy(out);
      const div = document.createElement('div');
      div.appendChild(out);
      App.layout.stripArtifacts(div);
      if (App.notes) App.notes.strip(div);
      if (App.columns) App.columns.merge(div);
      if (App.tabStops) App.tabStops.unwrap(div);
      const review = !!div.querySelector('ins, del, span.cmt, [data-tc]');
      if (review) App.review.cleanCopy(div); // the cells as they read with all changes accepted
      e.preventDefault();
      e.clipboardData.setData('text/html', '<meta charset="utf-8">' + App.sanitize.OWN + div.innerHTML);
      e.clipboardData.setData('text/plain', review ? App.review.finalText(div) : lines.join('\n'));
      if (cut) E().change(() => T.clearBlock(b));
      return true;
    },

    /** Put the caret in the cell at slot (r, c) of the table, or the nearest one. */
    caretAt(table, r, c) {
      const g = T.grid(table);
      const slots = g.m[Math.min(r, g.rows.length - 1)];
      const x = slots && (slots[Math.min(c, slots.length - 1)] || slots.find(Boolean));
      if (x) Sel.caretStart(x);
    },

    /* ---- column widths ---- */
    colgroup: (table): HTMLElement | null => (Array.from(table.children).find((n: Element) => n.tagName === 'COLGROUP') as HTMLElement) || null,

    /** Rendered width (px) of each grid column, worked out from the cells (merged cells share theirs out). */
    measure(table, g: Grid): number[] {
      const ws: number[] = new Array(g.cols).fill(null);
      const box = table.getBoundingClientRect(), f = box.width ? table.offsetWidth / box.width : 1; // exact widths, without the zoom
      Array.from(g.pos.entries()).sort((a, b) => a[1].cs - b[1].cs).forEach(([cell, p]) => {
        const open = [];
        let known = 0;
        for (let i = p.c; i < p.c + p.cs; i++) { if (ws[i] == null) open.push(i); else known += ws[i]; }
        const w = cell.getBoundingClientRect().width * f || cell.offsetWidth;
        open.forEach((i) => { ws[i] = Math.max(1, (w - known) / open.length); });
      });
      const set = ws.filter((w) => w != null);
      const avg = set.length ? set.reduce((a, b) => a + b, 0) / set.length : 1;
      return ws.map((w) => (w == null ? avg : w));
    },

    /** Write column widths (in proportion, any unit) to the table's <colgroup> as percentages. */
    setCols(table, ws: number[]) {
      const total = ws.reduce((a, b) => a + b, 0) || 1;
      let cg = T.colgroup(table);
      if (!cg) { cg = document.createElement('colgroup'); table.insertBefore(cg, table.firstChild); }
      Array.from(table.children).forEach((n: Element) => { if (n.tagName === 'COLGROUP' && n !== cg) n.remove(); });
      cg.textContent = '';
      ws.forEach((w) => {
        const col = document.createElement('col');
        col.style.width = Math.max(0.1, U.round((w / total) * 100, 3)) + '%';
        cg.appendChild(col);
      });
    },

    /** Resize the whole table, as with Word's resize handle at its bottom corner: w is its new width in px (null keeps
     *  it; the full width of the text, maxW, goes back to 100% so the table follows the margins again), h its new
     *  height in px (null keeps it), shared out over the rows in proportion. Row heights are minimums, as Word's "at
     *  least": a row never gets shorter than its text. The columns keep their proportions. */
    resize(table: HTMLTableElement, w: number | null, h: number | null, maxW: number) {
      E().change(() => {
        if (w != null) {
          T.keepWidths(table, T.grid(table));
          if (w >= maxW - 1) table.style.removeProperty('width');
          else table.style.width = U.round(w, 1) + 'px';
        }
        if (h != null) {
          const rows = T.rows(table), k = h / (table.offsetHeight || 1);
          if (Math.abs(k - 1) > 0.005) rows.forEach((r) => {
            const nh = r.offsetHeight * k;
            if (nh < r.offsetHeight - 0.5 && !r.style.height) return; // already as short as its text allows
            r.style.height = U.round(nh, 1) + 'px';
          });
        }
        if (!table.getAttribute('style')) table.removeAttribute('style');
      });
    },

    /** Before a table's structure changes: move set column widths into a <colgroup> (see the top of this file). */
    keepWidths(table, g: Grid) {
      if (T.colgroup(table)) return;
      const first = g.rows[0];
      if (!first || !Array.from(first.cells).some((c) => c.style.width)) return;
      T.setCols(table, T.measure(table, g));
      g.pos.forEach((_, c) => { c.style.removeProperty('width'); if (!c.getAttribute('style')) c.removeAttribute('style'); });
    },

    /* ---- merge & split ---- */
    canMerge() { const s = T.selection(); return !!s && s.cells.length > 1; },

    /** A cell's content as block elements (loose text and inline elements are wrapped in paragraphs). */
    blocksOf(cell): HTMLElement[] {
      const out = [];
      let run = null;
      Array.from(cell.childNodes).forEach((n: any) => {
        if (n.nodeType === 1 && (Sel.isBlockLevel(n) || n.classList.contains('page-break'))) { run = null; out.push(n); return; }
        if (n.nodeType !== 1 && n.nodeType !== 3) return;
        if (n.nodeType === 3 && !run && !n.data.trim()) return; // formatting whitespace between blocks
        if (!run) { run = document.createElement('p'); out.push(run); }
        run.appendChild(n);
      });
      return out;
    },

    /** Drop rows left without cells of their own (every slot covered from above) and shorten the cells over them. */
    tidy(table) {
      for (let guard = 0; guard < 10000; guard++) {
        const g = T.grid(table);
        const i = g.rows.findIndex((row) => !row.cells.length);
        if (i < 0) return;
        new Set(g.m[i]).forEach((x) => { if (x) { const p = g.pos.get(x); setSpans(x, p.cs, p.rs - 1); } });
        g.rows[i].remove();
      }
    },

    /** Merge the selected cells into one, like Word: the top-left cell grows over the selection and takes the
     *  contents of the others that have any, one after another. */
    merge() {
      E().change(() => {
        const s = T.selection();
        if (!s || s.cells.length < 2) return;
        const { table, g, rect } = s;
        T.keepWidths(table, g);
        const target = g.m[rect.r0][rect.c0];
        let empty = E().isEmptyBlock(target);
        if (!empty) T.blocksOf(target).forEach((b) => target.appendChild(b));
        s.cells.forEach((x) => {
          if (x === target) return;
          if (!E().isEmptyBlock(x)) {
            if (empty) { target.textContent = ''; empty = false; }
            T.blocksOf(x).forEach((b) => target.appendChild(b));
          }
          x.remove();
        });
        setSpans(target, rect.c1 - rect.c0 + 1, rect.r1 - rect.r0 + 1);
        T.tidy(table);
        Sel.caretStart(target);
      });
    },

    /** Split one cell into cols × rows cells; its contents stay in the first. A merged cell is shared out over the
     *  columns and rows it covers. Where it needs more columns, they are added at the new cells' edges (equal widths)
     *  and the cells across them widen; where it needs more rows, they are added below it and the cells beside it grow
     *  taller. So the rest of the table keeps its shape. */
    splitCell(table, cell: Cell, cols: number, rows: number) {
      let g = T.grid(table);
      let p = g.pos.get(cell);
      if (!p) return;
      let cSpans = share(p.cs, Math.min(cols, p.cs));
      if (cols > p.cs) {
        const ws = T.measure(table, g);
        const W = ws.slice(p.c, p.c + p.cs).reduce((a, b) => a + b, 0);
        for (let k = 1; k < cols; k++) {
          const cut = (k * W) / cols;
          g = T.grid(table); p = g.pos.get(cell);
          for (let s = p.c, x = 0; s < p.c + p.cs; x += ws[s], s++) {
            if (cut <= x + EPS || cut >= x + ws[s] - EPS) continue;
            // the edge falls inside column s: split that column, every cell over it now spans both halves
            new Set(g.m.map((slots) => slots[s])).forEach((y) => { if (y) { const q = g.pos.get(y); setSpans(y, q.cs + 1, q.rs); } });
            ws.splice(s + 1, 0, x + ws[s] - cut);
            ws[s] = cut - x;
            break;
          }
        }
        T.setCols(table, ws);
        g = T.grid(table); p = g.pos.get(cell);
        cSpans = [];
        let n = 0, x = 0;
        for (let s = p.c; s < p.c + p.cs; s++) {
          x += ws[s]; n++;
          if (cSpans.length < cols - 1 && x >= ((cSpans.length + 1) * W) / cols - EPS) { cSpans.push(n); n = 0; }
        }
        cSpans.push(n);
        if (cSpans.length !== cols || cSpans.includes(0)) cSpans = share(p.cs, Math.min(cols, p.cs));
      }
      let rSpans = share(p.rs, Math.min(rows, p.rs));
      if (rows > p.rs) {
        const extra = rows - p.rs, last = p.r + p.rs - 1;
        new Set(g.m[last]).forEach((y) => { if (y && y !== cell) { const q = g.pos.get(y); setSpans(y, q.cs, q.rs + extra); } });
        for (let i = 0, after = g.rows[last]; i < extra; i++) { const tr = document.createElement('tr'); after.after(tr); after = tr; }
        rSpans = share(rows, rows);
        g = T.grid(table); p = g.pos.get(cell);
      }
      // in each row, the new cells go before the first cell that starts to the right of this one
      const height = rSpans.reduce((a, b) => a + b, 0);
      const refs = [];
      for (let r = p.r; r < p.r + height; r++) refs[r] = Array.from(g.rows[r].cells).find((y) => y !== cell && g.pos.get(y).c > p.c) || null;
      let r = p.r;
      rSpans.forEach((rs, i) => {
        cSpans.forEach((cs, j) => {
          let n = cell;
          if (i || j) {
            n = T.newCell(cell.tagName.toLowerCase());
            copyFormat(cell, n);
            g.rows[r].insertBefore(n, refs[r]);
          }
          setSpans(n, cs, rs);
        });
        r += rs;
      });
    },

    /** Split each selected cell into cols × rows cells (Table › Split Cells). */
    split(cols, rows) {
      cols = Math.max(1, Math.min(cols | 0, 40));
      rows = Math.max(1, Math.min(rows | 0, 200));
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        T.keepWidths(s.table, s.g);
        s.cells.forEach((cell) => T.splitCell(s.table, cell, cols, rows));
        Sel.caretStart(s.cells[0]);
      });
    },

    /* ---- rows & columns ---- */
    /** Insert a row below (or above) the selection, with the column layout of the row next to it.
     *  Merged cells that reach across the new row's place grow taller instead. */
    insertRow(after) {
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        const { table, g, rect } = s;
        T.keepWidths(table, g);
        const r = after ? rect.r1 : rect.r0;
        const tr = document.createElement('tr');
        const grown = new Set<Cell>();
        let focus = null;
        for (let col = 0; col < g.cols;) {
          const x = g.m[r][col];
          if (!x) { col++; continue; }
          const q = g.pos.get(x);
          col = q.c + q.cs;
          if (after ? q.r + q.rs - 1 > r : q.r < r) {
            if (!grown.has(x)) { grown.add(x); setSpans(x, q.cs, q.rs + 1); }
            continue;
          }
          const n = T.newCell(x.tagName.toLowerCase());
          copyFormat(x, n);
          setSpans(n, q.cs, 1);
          tr.appendChild(n);
          if (!focus || q.c <= rect.c0) focus = n;
        }
        if (after) g.rows[r].after(tr); else g.rows[r].before(tr);
        if (focus) Sel.caretStart(focus);
      });
    },

    /** side: 'left' | 'right' (visual, like Word). In right-to-left tables, right means "before".
     *  Merged cells that reach across the new column's place widen instead. */
    insertCol(side) {
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        const { table, g, rect } = s;
        T.keepWidths(table, g);
        const rtl = getComputedStyle(table).direction === 'rtl';
        const after = (side === 'right') !== rtl;
        const col = after ? rect.c1 : rect.c0;
        const ws = T.colgroup(table) ? T.measure(table, g) : null; // set widths: the new column is as wide as this one
        const done = new Set<Cell>();
        let focus = null;
        g.rows.forEach((row, r) => {
          const x = g.m[r][col];
          if (!x) { row.appendChild(T.newCell('td')); return; } // a short row
          if (done.has(x)) return;
          done.add(x);
          const q = g.pos.get(x);
          if (after ? q.c + q.cs - 1 > col : q.c < col) { setSpans(x, q.cs + 1, q.rs); return; }
          const n = T.newCell(x.tagName.toLowerCase());
          copyFormat(x, n);
          setSpans(n, 1, q.rs);
          if (after) x.after(n); else x.before(n);
          if (q.r <= rect.r0 && rect.r0 < q.r + q.rs) focus = n;
        });
        if (ws) { ws.splice(after ? col + 1 : col, 0, ws[col]); T.setCols(table, ws); }
        if (focus) Sel.caretStart(focus);
      });
    },

    /** Delete the rows the selection covers; merged cells that reach beyond them get shorter. */
    deleteRow() {
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        const { table, g, rect: { r0, r1, c0 } } = s;
        if (r0 === 0 && r1 >= g.rows.length - 1) { T._removeTable(table); return; }
        T.keepWidths(table, g);
        const done = new Set<Cell>();
        for (let r = r0; r <= r1; r++) g.m[r].forEach((x) => {
          if (!x || done.has(x)) return;
          done.add(x);
          const q = g.pos.get(x);
          const keep = q.rs - (Math.min(q.r + q.rs - 1, r1) - Math.max(q.r, r0) + 1);
          if (keep <= 0) return; // goes with its rows
          setSpans(x, q.cs, keep);
          if (q.r >= r0) { // starts in a deleted row and reaches below it: move it down to the first row that stays
            const row = g.rows[r1 + 1];
            row.insertBefore(x, Array.from(row.cells).find((y) => g.pos.get(y).c > q.c) || null);
          }
        });
        for (let r = r0; r <= r1; r++) g.rows[r].remove();
        T.tidy(table);
        T.caretAt(table, r0, c0);
      });
    },

    /** Delete the columns the selection covers; merged cells that reach beyond them get narrower. */
    deleteCol() {
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        const { table, g, rect: { r0, c0, c1 } } = s;
        if (c0 === 0 && c1 >= g.cols - 1) { T._removeTable(table); return; }
        T.keepWidths(table, g);
        const ws = T.colgroup(table) ? T.measure(table, g) : null;
        const done = new Set<Cell>();
        g.m.forEach((slots) => {
          for (let col = c0; col <= c1; col++) {
            const x = slots[col];
            if (!x || done.has(x)) continue;
            done.add(x);
            const q = g.pos.get(x);
            const keep = q.cs - (Math.min(q.c + q.cs - 1, c1) - Math.max(q.c, c0) + 1);
            if (keep > 0) setSpans(x, keep, q.rs); else x.remove();
          }
        });
        if (ws) { ws.splice(c0, c1 - c0 + 1); T.setCols(table, ws); }
        T.tidy(table);
        T.caretAt(table, r0, c0);
      });
    },

    /** Backspace over a selected block, like Word: whole rows, whole columns or the whole table are deleted; for other
     *  cells the Delete Cells dialog asks how. */
    deleteBlock(b: CellSelection) {
      const rows = T.wholeRows(b), cols = T.wholeCols(b);
      if (rows && cols) T.deleteTable();
      else if (rows) T.deleteRow();
      else if (cols) T.deleteCol();
      else App.dialogs.deleteCells();
    },

    /** Shift cells up moves contents within columns, so it needs plain (unmerged) cells from the selection down. */
    canShiftUp(s: CellSelection) {
      const { g, rect: { r0, c0, c1 } } = s;
      for (let r = r0; r < g.rows.length; r++) for (let c = c0; c <= c1; c++) {
        const x = g.m[r][c], p = x && g.pos.get(x);
        if (!p || p.rs > 1 || p.cs > 1) return false;
      }
      return true;
    },
    /** Table › Delete › Delete Cells (how Word does each):
     *  'left'  the selected cells go and the cells after them in their rows move up to the start (rows get shorter);
     *  'up'    the contents of the cells below move up into their place and the bottom cells are left empty;
     *  'row' / 'col'  their whole rows or columns are deleted. */
    deleteCells(how: 'left' | 'up' | 'row' | 'col') {
      if (how === 'row') { T.deleteRow(); return; }
      if (how === 'col') { T.deleteCol(); return; }
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        const { table, g, rect: { r0, r1, c0, c1 } } = s;
        if (how === 'left') {
          T.keepWidths(table, g);
          s.cells.forEach((x) => x.remove());
          T.tidy(table);
          if (!table.querySelector('td,th')) T._removeTable(table);
          else T.caretAt(table, r0, c0);
          return;
        }
        if (!T.canShiftUp(s)) return;
        const h = r1 - r0 + 1;
        for (let c = c0; c <= c1; c++) {
          const col = g.m.slice(r0).map((slots) => slots[c]);
          col.forEach((x, i) => { // each source is read before its own turn comes
            if (col[i + h]) x.replaceChildren(...Array.from(col[i + h].childNodes));
            else x.innerHTML = '<p><br></p>';
          });
        }
        Sel.caretStart(g.m[r0][c0]);
      });
    },

    deleteTable() { E().change(() => { const c = T.context(); if (c) T._removeTable(c.table); }); },
    _removeTable(table) {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      table.replaceWith(p);
      Sel.caret(p, 0);
    },

    /* ---- look ---- */
    borders(on) {
      E().change(() => {
        const c = T.context();
        if (!c) return;
        c.table.classList.toggle('tbl-plain', !on);
        c.table.classList.toggle('tbl-grid', !!on);
        // over a table style, All Borders draws a full grid on top of the style's own lines, as in Word
        c.table.classList.toggle('tbl-allb', !!on && c.table.hasAttribute('data-tstyle'));
      });
    },
    toggleHeaderRow() {
      E().change(() => { const c = T.context(); if (c) c.table.classList.toggle('tbl-header'); });
    },
    shading(color) {
      E().change(() => {
        const s = T.selection();
        if (!s) return;
        s.cells.forEach((x) => { if (color) x.style.backgroundColor = color; else x.style.removeProperty('background-color'); if (!x.getAttribute('style')) x.removeAttribute('style'); });
      });
    },

    /** Tab / Shift+Tab inside a table (Tab in the last cell adds a row, like Word). */
    moveCell(cell, dir) {
      const table = cell.closest('table');
      const cells = Array.from(table.querySelectorAll('td,th')).filter((x: Element) => x.closest('table') === table && !x.closest('.pg-spacer'));
      const i = cells.indexOf(cell);
      const target = cells[i + dir] as HTMLElement;
      if (!target && dir > 0) {
        T.insertRow(true);
        // like Word, the caret goes to the first cell of the new row (insertRow keeps the column)
        const rows = Array.from(table.rows).filter((tr) => !tr.classList.contains('pg-spacer'));
        const first = rows.length ? (rows[rows.length - 1].cells[0] as HTMLElement) : null;
        if (first) { const p = first.querySelector('p'); if (p) Sel.caret(p, 0); else Sel.caretStart(first); }
        return;
      }
      if (!target) return;
      const r = document.createRange();
      r.selectNodeContents(target);
      const p = target.querySelector('p');
      if (p && target.children.length === 1 && !p.textContent) { Sel.caret(p, 0); return; }
      Sel.select(r);
    },
  };
  export const tables = T;

  const inTable = (s) => !!(s && s.inTable);
  App.commands.registerAll({
    table: { label: 'cmd.table', tip: 'tip.table', icon: 'table', run: (rc) => { if (rc) T.insert(rc[0], rc[1]); else App.dialogs.insertTable(); }, enabled: (s) => !s.hf },
    insertTable: { label: 'cmd.insertTable', icon: 'table', run: () => App.dialogs.insertTable(), enabled: (s) => !s.hf },
    rowAbove: { label: 'cmd.rowAbove', icon: 'rowAbove', run: () => T.insertRow(false), enabled: inTable },
    rowBelow: { label: 'cmd.rowBelow', icon: 'rowBelow', run: () => T.insertRow(true), enabled: inTable },
    colLeft: { label: 'cmd.colLeft', icon: 'colLeft', run: () => T.insertCol('left'), enabled: inTable },
    colRight: { label: 'cmd.colRight', icon: 'colRight', run: () => T.insertCol('right'), enabled: inTable },
    delRow: { label: 'cmd.delRow', icon: 'trash', run: () => T.deleteRow(), enabled: inTable },
    delCol: { label: 'cmd.delCol', icon: 'trash', run: () => T.deleteCol(), enabled: inTable },
    delTable: { label: 'cmd.delTable', icon: 'delTable', run: () => T.deleteTable(), enabled: inTable },
    delCells: { label: 'cmd.delCells', icon: 'delCells', run: () => App.dialogs.deleteCells(), enabled: inTable },
    tableSelect: { label: 'cmd.select', tip: 'tip.tableSelect', icon: 'tableSelect', run: () => T.selectPart('cell'), enabled: inTable },
    selectCell: { label: 'cmd.selectCell', icon: 'selCell', run: () => T.selectPart('cell'), enabled: inTable },
    selectCol: { label: 'cmd.selectCol', icon: 'selCol', run: () => T.selectPart('col'), enabled: inTable },
    selectRow: { label: 'cmd.selectRow', icon: 'selRow', run: () => T.selectPart('row'), enabled: inTable },
    selectTable: { label: 'cmd.selectTable', icon: 'selTable', run: () => T.selectPart('table'), enabled: inTable },
    mergeCells: { label: 'cmd.mergeCells', tip: 'tip.mergeCells', icon: 'mergeCells', run: () => T.merge(), enabled: (s) => inTable(s) && T.canMerge() },
    splitCells: { label: 'cmd.splitCells', tip: 'tip.splitCells', icon: 'splitCells', run: (rc) => { if (rc) T.split(rc[0], rc[1]); else App.dialogs.splitCells(); }, enabled: inTable },
    tableBorders: { label: 'cmd.tableBorders', icon: 'borderAll', run: (on) => T.borders(on !== false), enabled: inTable },
    headerRow: { // Table Design › Table Style Options › Header Row (a table without a style shades its first row)
      label: 'cmd.headerRow', tip: 'tip.headerRow', icon: 'headerRow', run: () => T.toggleHeaderRow(), enabled: inTable,
      active: (s) => !!(s.cell && s.cell.closest('table').classList.contains('tbl-header')),
    },
    cellShading: { label: 'cmd.cellShading', icon: 'shading', run: (c) => T.shading(c), enabled: inTable },
  });

  /* ---- a selected block of cells (see block()) ---- */
  // Formatting goes to each cell of the block, as one undo step. Like Word, a toggle such as Bold turns on in every
  // cell unless all of them have it already (then it turns off).
  const PER_CELL = new Set(['fontName', 'fontSize', 'growFont', 'shrinkFont', 'changeCase', 'clearFormat', 'bold', 'italic',
    'underline', 'strike', 'subscript', 'superscript', 'fontColor', 'highlight', 'bullets', 'numbering', 'indentDec',
    'indentInc', 'alignLeft', 'alignCenter', 'alignRight', 'justify', 'rtl', 'ltr', 'lineSpacing', 'spaceBefore',
    'spaceAfter', 'shading', 'borders', 'style', 'indentStart', 'indentEnd', 'spaceBeforeValue', 'spaceAfterValue', 'unlink']);
  const FIRST_CELL = new Set(['newComment', 'link']); // they need one stretch of text: the first cell's
  App.commands.around((id, c, arg) => {
    if (!PER_CELL.has(id) && !FIRST_CELL.has(id)) return false;
    const b = T.block();
    if (!b) return false;
    if (FIRST_CELL.has(id)) { T.selectContents(b.cells[0]); return false; }
    E().change(() => {
      let cells = b.cells;
      if (c.active) {
        const on = cells.map((x) => { T.selectContents(x); return !!c.active(E().formatState()); });
        if (!on.every(Boolean)) cells = cells.filter((_, i) => !on[i]);
      }
      cells.forEach((x) => { T.selectContents(x); App.state = E().formatState(); c.run(arg); });
      T.selectBlock(b);
    });
    return true;
  });
  App.commands.guard((id) => id !== 'sort' || !T.block()); // Sort orders paragraphs, not the rows of a table

  App.on('selection', () => T.paint());
  App.on('layout', () => T.paint());
  // a click in the document while a block is selected starts a new selection there, never a drag of the block
  const inDoc = (e: Event) => { const root = Sel.root(); return !!root && root.contains(e.target as Node) && !!document.querySelector('.q-cellsel-on'); };
  document.addEventListener('mousedown', (e) => {
    if (e.button === 0 && !e.shiftKey && !(App.isMac && e.ctrlKey) && inDoc(e)) window.getSelection().removeAllRanges();
  }, true);
  document.addEventListener('dragstart', (e) => { if (inDoc(e)) e.preventDefault(); }, true);
}

/* Qalam — tables: insert, rows/columns, borders, shading, cell navigation. */
(function () {
  'use strict';
  const Sel = App.sel;
  const E = () => App.editor;

  const T = (App.tables = {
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
    rows: (table) => Array.from(table.rows).filter((r) => !r.classList.contains('pg-spacer')),
    newCell(tag) { const c = document.createElement(tag || 'td'); c.innerHTML = '<p><br></p>'; return c; },

    insertRow(after) {
      E().change(() => {
        const c = T.context();
        if (!c) return;
        const tr = document.createElement('tr');
        Array.from(c.row.cells).forEach((cell) => {
          const n = T.newCell(cell.tagName.toLowerCase());
          if (cell.colSpan > 1) n.colSpan = cell.colSpan;
          if (cell.style.backgroundColor) n.style.backgroundColor = cell.style.backgroundColor;
          tr.appendChild(n);
        });
        if (after) c.row.after(tr); else c.row.before(tr);
        Sel.caretStart(tr.cells[Math.min(c.colIndex, tr.cells.length - 1)].firstChild);
      });
    },

    /** side: 'left' | 'right' (visual, like Word). In right-to-left tables, right means "before". */
    insertCol(side) {
      E().change(() => {
        const c = T.context();
        if (!c) return;
        const rtl = getComputedStyle(c.table).direction === 'rtl';
        const after = (side === 'right') !== rtl;
        let focus = null;
        T.rows(c.table).forEach((row) => {
          const ref = row.cells[Math.min(c.colIndex, row.cells.length - 1)];
          if (!ref) return;
          const n = T.newCell(ref.tagName.toLowerCase());
          if (after) ref.after(n); else ref.before(n);
          if (row === c.row) focus = n;
        });
        if (focus) Sel.caretStart(focus.firstChild);
      });
    },

    deleteRow() {
      E().change(() => {
        const c = T.context();
        if (!c) return;
        const rows = T.rows(c.table);
        if (rows.length <= 1) { T._removeTable(c.table); return; }
        const next = rows[c.rowIndex + 1] || rows[c.rowIndex - 1];
        c.row.remove();
        Sel.caretStart(next.cells[Math.min(c.colIndex, next.cells.length - 1)].firstChild || next.cells[0]);
      });
    },

    deleteCol() {
      E().change(() => {
        const c = T.context();
        if (!c) return;
        if (c.row.cells.length <= 1) { T._removeTable(c.table); return; }
        T.rows(c.table).forEach((row) => { const cell = row.cells[Math.min(c.colIndex, row.cells.length - 1)]; if (cell) cell.remove(); });
        const cell = c.row.cells[Math.min(c.colIndex, c.row.cells.length - 1)];
        if (cell) Sel.caretStart(cell.firstChild || cell);
      });
    },

    deleteTable() { E().change(() => { const c = T.context(); if (c) T._removeTable(c.table); }); },
    _removeTable(table) {
      const p = document.createElement('p');
      p.innerHTML = '<br>';
      table.replaceWith(p);
      Sel.caret(p, 0);
    },

    borders(on) {
      E().change(() => {
        const c = T.context();
        if (!c) return;
        c.table.classList.toggle('tbl-plain', !on);
        c.table.classList.toggle('tbl-grid', !!on);
      });
    },
    toggleHeaderRow() {
      E().change(() => { const c = T.context(); if (c) c.table.classList.toggle('tbl-header'); });
    },
    shading(color) {
      E().change(() => {
        const r = Sel.range();
        const c = T.context();
        if (!c) return;
        const cells = Array.from(c.table.querySelectorAll('td,th')).filter((x) => !x.closest('.pg-spacer') && (r.intersectsNode(x) || x === c.cell));
        cells.forEach((x) => { if (color) x.style.backgroundColor = color; else x.style.removeProperty('background-color'); if (!x.getAttribute('style')) x.removeAttribute('style'); });
      });
    },

    /** Tab / Shift+Tab inside a table (Tab in the last cell adds a row, like Word). */
    moveCell(cell, dir) {
      const table = cell.closest('table');
      const cells = Array.from(table.querySelectorAll('td,th')).filter((x) => x.closest('table') === table && !x.closest('.pg-spacer'));
      const i = cells.indexOf(cell);
      let target = cells[i + dir];
      if (!target && dir > 0) {
        T.insertRow(true);
        return;
      }
      if (!target) return;
      const r = document.createRange();
      r.selectNodeContents(target);
      const p = target.querySelector('p');
      if (p && target.children.length === 1 && !p.textContent) { Sel.caret(p, 0); return; }
      Sel.select(r);
    },
  });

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
    tableBorders: { label: 'cmd.tableBorders', icon: 'borderAll', run: (on) => T.borders(on !== false), enabled: inTable },
    headerRow: {
      label: 'cmd.headerRow', icon: 'headerRow', run: () => T.toggleHeaderRow(), enabled: inTable,
      active: (s) => !!(s.cell && s.cell.closest('table').classList.contains('tbl-header')),
    },
    cellShading: { label: 'cmd.cellShading', icon: 'shading', run: (c) => T.shading(c), enabled: inTable },
  });
})();

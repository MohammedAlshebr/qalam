/* Qalam — reusable UI pieces: popup menus, color pickers, table grid picker, tooltips, dialogs, toasts, context menu. */
namespace App {
  const U = App.util, t = App.t;
  const el = U.el;
  const layer = () => document.getElementById('layer');
  let open = []; // stack of open popups

  function place(box, anchor, opts) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const b = box.getBoundingClientRect();
    const rtl = document.documentElement.dir === 'rtl';
    let x, y;
    if (anchor && anchor.getBoundingClientRect) {
      const r = anchor.getBoundingClientRect();
      if (opts.side) { // submenu
        x = rtl ? r.left - b.width + 2 : r.right - 2;
        y = r.top - 5;
        if (x < 4) x = r.right - 2;
        if (x + b.width > vw - 4) x = r.left - b.width + 2;
      } else {
        x = rtl ? r.right - b.width : r.left;
        y = r.bottom + 2;
        if (y + b.height > vh - 4 && r.top - b.height - 2 > 4) y = r.top - b.height - 2;
      }
    } else {
      x = rtl ? anchor.x - b.width : anchor.x;
      y = anchor.y;
    }
    x = U.clamp(x, 4, Math.max(4, vw - b.width - 4));
    y = U.clamp(y, 4, Math.max(4, vh - b.height - 4));
    box.style.left = x + 'px';
    box.style.top = y + 'px';
  }

  /** One row of a menu: an action, a submenu, a heading, or a separator ({ type: 'sep' }). */
  export interface MenuItem {
    type?: string; label?: string; icon?: string; shortcut?: string | null; action?: () => void;
    checked?: boolean; disabled?: boolean; [key: string]: any;
  }
  export interface DialogButton { label: string; primary?: boolean; cancel?: boolean; action?: () => any }
  export interface DialogOptions { title?: string; body?: Node; buttons?: DialogButton[]; cls?: string; width?: number; [key: string]: any }
  const UI = {
    /** Anchor a popup (element) to an element or a {x,y} point. */
    popup(content, anchor, opts?) {
      opts = opts || {};
      if (!opts.sub) UI.closeAll(); else UI.closeAbove(opts.parent);
      const box = el('div', { class: 'menu' + (opts.cls ? ' ' + opts.cls : '') });
      box.appendChild(content);
      box.addEventListener('mousedown', (e) => { if (!/^(INPUT|SELECT|TEXTAREA|LABEL)$/.test((e.target as HTMLElement).tagName)) e.preventDefault(); });
      if (opts.width) box.style.width = opts.width + 'px';
      layer().appendChild(box);
      place(box, anchor, opts);
      const rec = { el: box, anchor, onClose: opts.onClose, parent: opts.parent || null };
      open.push(rec);
      if (anchor && anchor.classList) anchor.classList.add('open');
      return { el: box, close: () => UI.close(rec) };
    },
    close(rec) {
      const i = open.indexOf(rec);
      if (i < 0) return;
      open.slice(i).reverse().forEach((r) => {
        r.el.remove();
        if (r.anchor && r.anchor.classList) r.anchor.classList.remove('open');
        if (r.onClose) r.onClose();
      });
      open = open.slice(0, i);
    },
    closeAbove(parentEl) {
      const i = open.findIndex((r) => r.el === parentEl);
      if (i >= 0 && i < open.length - 1) UI.close(open[i + 1]);
    },
    closeAll() { if (open.length) UI.close(open[0]); },
    isOpen: () => open.length > 0,

    /** Build an item list from a command id. */
    item(cmdId, arg?, extra?) {
      const c = App.commands.get(cmdId) || ({} as Command);
      const s = App.state || ({} as EditorState);
      return Object.assign({
        label: t(c.label || cmdId), icon: c.icon, shortcut: c.shortcut ? [].concat(c.shortcut)[0] : null,
        checked: c.active ? !!c.active(s) : undefined, disabled: c.id ? !App.commands.available(cmdId, s) : false,
        action: () => App.commands.exec(cmdId, arg),
      }, extra || {});
    },

    /** items: [{label, icon, shortcut, checked, disabled, action, submenu, type:'sep'|'head'|'custom', el}] */
    menu(items: MenuItem[], anchor, opts?) {
      opts = opts || {};
      const list = el('div', { class: 'menu-list', role: 'menu' });
      let pop;
      const rows = [];
      items.filter(Boolean).forEach((it) => {
        if (it.type === 'sep') { list.appendChild(el('div', { class: 'msep' })); return; }
        if (it.type === 'head') { list.appendChild(el('div', { class: 'mhead', text: it.label })); return; }
        if (it.type === 'custom') { list.appendChild(it.el); return; }
        const row = el('div', { class: 'mi' + (it.disabled ? ' disabled' : '') + (it.checked ? ' checked' : '') + (it.cls ? ' ' + it.cls : ''), role: 'menuitem', tabindex: '-1' },
          el('span', { class: 'mi-icon', html: it.checked && !it.icon ? App.icon('check') : it.icon ? App.icon(it.icon) : it.swatch ? `<span class="swatch" style="background:${it.swatch}"></span>` : '' }),
          el('span', { class: 'mi-label', text: it.label, style: it.style || null }),
          it.sample ? el('span', { class: 'mi-sample', text: it.sample, style: it.sampleStyle || null }) : null,
          it.shortcut ? el('span', { class: 'mi-sc', text: App.commands.shortcutLabel(it.shortcut) }) : null,
          it.submenu ? el('span', { class: 'mi-sub', html: App.icon(document.documentElement.dir === 'rtl' ? 'chevLeft' : 'chevRight') }) : null);
        if (it.checked && it.icon) row.classList.add('checked-icon');
        if (it.submenu) {
          const openSub = () => { const sub = typeof it.submenu === 'function' ? it.submenu() : it.submenu; UI.menu(sub, row, { sub: true, side: true, parent: pop.el }); };
          row.addEventListener('mouseenter', () => { clearTimeout((row as any)._t); (row as any)._t = setTimeout(openSub, 120); });
          row.addEventListener('mouseleave', () => clearTimeout((row as any)._t));
          row.addEventListener('click', openSub);
        } else if (!it.disabled) {
          row.addEventListener('mouseenter', () => UI.closeAbove(pop.el));
          row.addEventListener('click', () => { UI.closeAll(); if (it.action) setTimeout(() => it.action(), 0); });
        }
        rows.push(row);
        list.appendChild(row);
      });
      pop = UI.popup(list, anchor, opts);
      pop.el.addEventListener('keydown', (e) => {
        const i = rows.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const n = rows.length;
          let j = i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
          rows[j].focus();
        } else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); rows[i].click(); }
      });
      return pop;
    },

    /* ---------- colour palettes ---------- */
    colorPanel(opts) {
      const F = App.format;
      const wrap = el('div', { class: 'color-panel' });
      const pick = (c) => { UI.closeAll(); opts.onPick(c); };
      if (opts.auto) wrap.appendChild(el('div', { class: 'mi', onclick: () => pick(null) }, el('span', { class: 'mi-icon', html: '<span class="swatch" style="background:#000"></span>' }), el('span', { class: 'mi-label', text: opts.auto })));
      if (opts.palette === 'highlight') {
        const g = el('div', { class: 'swatches cols5' });
        F.HIGHLIGHT.forEach((c) => g.appendChild(el('button', { class: 'sw', style: { background: c }, title: c, onclick: () => pick(c) })));
        wrap.appendChild(g);
      } else {
        wrap.appendChild(el('div', { class: 'mhead', text: t('color.theme') }));
        const rows = F.themeGrid();
        rows.forEach((row, i) => {
          const g = el('div', { class: 'swatches cols10' + (i === 0 ? ' first' : ' tints') });
          row.forEach((c) => g.appendChild(el('button', { class: 'sw', style: { background: c }, title: c, onclick: () => pick(c) })));
          wrap.appendChild(g);
        });
        wrap.appendChild(el('div', { class: 'mhead', text: t('color.standard') }));
        const g = el('div', { class: 'swatches cols10' });
        F.STANDARD.forEach((c) => g.appendChild(el('button', { class: 'sw', style: { background: c }, title: c, onclick: () => pick(c) })));
        wrap.appendChild(g);
      }
      if (opts.none) wrap.appendChild(el('div', { class: 'mi', onclick: () => pick('') }, el('span', { class: 'mi-icon', html: App.icon('close') }), el('span', { class: 'mi-label', text: opts.none })));
      if (opts.more !== false) {
        const input = el('input', { type: 'color', class: 'hidden-color' });
        input.addEventListener('change', () => pick(input.value.toUpperCase()));
        wrap.appendChild(el('div', { class: 'mi', onclick: () => input.click() }, el('span', { class: 'mi-icon', html: App.icon('shading') }), el('span', { class: 'mi-label', text: t('color.more') }), input));
      }
      return wrap;
    },

    /* ---------- table size picker ---------- */
    tableGrid() {
      const wrap = el('div', { class: 'tgrid-wrap' });
      const label = el('div', { class: 'mhead', text: t('cmd.insertTable').replace('...', '') });
      const grid = el('div', { class: 'tgrid' });
      const R = 8, C = 10;
      const cells = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const cell = el('div', { class: 'tg-cell', 'data-r': r, 'data-c': c });
        cells.push(cell);
        grid.appendChild(cell);
      }
      grid.addEventListener('mouseover', (e) => {
        const cell = (e.target as HTMLElement).closest('.tg-cell');
        if (!cell) return;
        const rr = +cell.dataset.r, cc = +cell.dataset.c;
        cells.forEach((x) => x.classList.toggle('on', +x.dataset.r <= rr && +x.dataset.c <= cc));
        label.textContent = t('table.grid', { c: cc + 1, r: rr + 1 });
      });
      grid.addEventListener('click', (e) => {
        const cell = (e.target as HTMLElement).closest('.tg-cell');
        if (!cell) return;
        UI.closeAll();
        App.commands.exec('table', [+cell.dataset.r + 1, +cell.dataset.c + 1]);
      });
      wrap.append(label, grid);
      return wrap;
    },

    /* ---------- tooltips ---------- */
    initTooltips() {
      let timer, tip;
      const hide = () => { clearTimeout(timer); if (tip) { tip.remove(); tip = null; } };
      document.addEventListener('mouseover', (e) => {
        const target = (e.target as HTMLElement).closest && (e.target as HTMLElement).closest('[data-tip]');
        if (!target) return;
        hide();
        timer = setTimeout(() => {
          if (!target.isConnected || UI.isOpen()) return;
          tip = el('div', { class: 'tooltip' },
            el('div', { class: 'tt-title' }, target.dataset.tip, target.dataset.sc ? el('span', { class: 'tt-sc', text: ' (' + target.dataset.sc + ')' }) : null),
            target.dataset.desc ? el('div', { class: 'tt-desc', text: target.dataset.desc }) : null);
          layer().appendChild(tip);
          const r = target.getBoundingClientRect(), b = tip.getBoundingClientRect();
          const rtl = document.documentElement.dir === 'rtl';
          tip.style.left = U.clamp(rtl ? r.right - b.width : r.left, 4, window.innerWidth - b.width - 4) + 'px';
          tip.style.top = (r.bottom + 6 + b.height > window.innerHeight ? r.top - b.height - 6 : r.bottom + 6) + 'px';
        }, 550);
      });
      document.addEventListener('mouseout', (e) => { if ((e.target as HTMLElement).closest && (e.target as HTMLElement).closest('[data-tip]')) hide(); });
      document.addEventListener('mousedown', hide, true);
    },

    toast(msg, ms?) {
      document.querySelectorAll('.toast').forEach((x) => x.remove()); // one message at a time
      const box = el('div', { class: 'toast', text: msg, role: 'status' });
      document.body.appendChild(box);
      requestAnimationFrame(() => box.classList.add('show'));
      setTimeout(() => { box.classList.remove('show'); setTimeout(() => box.remove(), 300); }, ms || 2600);
    },

    /* ---------- dialogs ---------- */
    dialog(o: DialogOptions) {
      UI.closeAll();
      const back = el('div', { class: 'dlg-back' + (o.cls && o.cls.includes('modeless') ? ' modeless' : '') });
      const box = el('div', { class: 'dlg' + (o.cls ? ' ' + o.cls : ''), role: 'dialog', 'aria-modal': 'true', style: o.width ? { width: o.width + 'px' } : null });
      const head = el('div', { class: 'dlg-title' }, el('span', { text: o.title || '' }), el('button', { class: 'dlg-x', 'aria-label': t('dlg.close'), html: App.icon('close'), onclick: () => close(false) }));
      const body = el('div', { class: 'dlg-body' });
      if (o.body) body.appendChild(o.body);
      const foot = el('div', { class: 'dlg-foot' });
      let closed = false;
      function close(ok?) {
        if (closed) return;
        closed = true;
        back.remove();
        if (o.onClose) o.onClose(ok);
        if (o.restoreFocus !== false) setTimeout(() => App.editor.focus(), 0);
      }
      (o.buttons || [{ label: t('dlg.ok'), primary: true }, { label: t('dlg.cancel'), cancel: true }]).forEach((b) => {
        const btn = el('button', { class: 'btn' + (b.primary ? ' primary' : ''), text: b.label });
        btn.addEventListener('click', () => {
          if (b.cancel) { close(false); return; }
          const r = b.action ? b.action() : true;
          if (r !== false) close(true);
        });
        foot.appendChild(btn);
      });
      box.append(head, body, foot);
      back.appendChild(box);
      document.body.appendChild(back);
      // dragging by the title bar
      head.addEventListener('mousedown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        const r = box.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
        box.style.position = 'fixed'; box.style.margin = '0'; box.style.left = r.left + 'px'; box.style.top = r.top + 'px';
        const mv = (ev) => { box.style.left = r.left + ev.clientX - sx + 'px'; box.style.top = r.top + ev.clientY - sy + 'px'; };
        const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
        document.addEventListener('mousemove', mv);
        document.addEventListener('mouseup', up);
      });
      back.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(false); }
        else if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA' && (e.target as HTMLElement).tagName !== 'BUTTON') {
          const p = foot.querySelector('.btn.primary');
          if (p) { e.preventDefault(); p.click(); }
        }
      });
      setTimeout(() => { const f = box.querySelector('[autofocus],input:not([type=checkbox]):not([type=radio]),select,textarea,.btn.primary'); if (f) { f.focus(); if ((f as HTMLInputElement).select) (f as HTMLInputElement).select(); } }, 0);
      if (o.onOpen) o.onOpen(box);
      return { el: box, body, foot, close };
    },

    confirm(o) {
      return new Promise((resolve) => {
        const body = el('div', { class: 'confirm' }, el('div', { class: 'confirm-msg', text: o.message }), o.sub ? el('div', { class: 'confirm-sub', text: o.sub }) : null);
        let chosen = null;
        UI.dialog({
          title: o.title || t('app.name'), body, width: 420, restoreFocus: false,
          buttons: o.buttons.map((b) => ({ label: b.label, primary: b.primary, action: () => { chosen = b.id; } })),
          onClose: () => resolve(chosen),
        });
      });
    },

    /* small form helpers */
    field(label, input, extra?) {
      return el('label', { class: 'field' + (extra ? ' ' + extra : '') }, el('span', { class: 'field-label', text: label }), input);
    },
    num(value, opts) {
      opts = opts || {};
      return el('input', { type: 'number', class: 'inp num', value: String(value), step: opts.step || 'any', min: opts.min != null ? opts.min : null, max: opts.max != null ? opts.max : null });
    },
    select(options, value) {
      const s = el('select', { class: 'inp' });
      options.forEach((o) => { const opt = el('option', { value: o.value, text: o.label }); if (String(o.value) === String(value)) opt.selected = true; s.appendChild(opt); });
      return s;
    },

    /* ---------- right-click menu ---------- */
    contextMenu(x, y, target) {
      const s = App.state || ({} as EditorState);
      const it = UI.item;
      const items = [it('cut'), it('copy'), it('paste'), { type: 'sep' }];
      const root = App.editor.el;
      // a shape under the mouse: its own menu
      const shp = target && target.closest && target.closest('.shape');
      if (shp && root.contains(shp) && App.shapes.editing !== shp) {
        App.shapes.select(shp);
        if (shp.dataset.shape === 'picture') {
          items.push(it('picChange'), it('imgReset'), it('picCrop'), { type: 'sep' },
            { label: t('cmd.shapeWrap'), icon: 'wrapSquare', submenu: () => App.shapes.WRAPS.map((k) => ({ label: t('wrap.' + k), icon: 'wrap' + k[0].toUpperCase() + k.slice(1), checked: App.shapes.wrap(shp) === k, action: () => App.commands.exec('shapeWrap', k) })) },
            it('bringFront'), it('sendBack'), { type: 'sep' }, it('picAltText'), it('imgDelete'));
          UI.menu(items, { x, y });
          return;
        }
        items.push(it('shapeText'), it('changeShape', null, { submenu: () => [{ type: 'custom', el: App.shapes.gallery((id) => App.commands.exec('changeShape', id)) }] }), { type: 'sep' },
          it('bringFront'), it('sendBack'), { label: t('cmd.shapeWrap'), icon: 'wrapText', submenu: () => App.shapes.WRAPS.map((k) => ({ label: t('wrap.' + k), icon: 'wrap' + k[0].toUpperCase() + k.slice(1), checked: App.shapes.wrap(shp) === k, action: () => App.commands.exec('shapeWrap', k) })) },
          { type: 'sep' }, it('deleteShape'));
        UI.menu(items, { x, y });
        return;
      }
      // review: the tracked change / comment under the mouse
      const chg = target && target.closest && root.contains(target) ? target.closest('ins, del, [data-tc]') : null;
      if (chg && root.contains(chg)) {
        const pick = () => { const r = document.createRange(); if (chg.tagName === 'INS' || chg.tagName === 'DEL') r.selectNodeContents(chg); else { r.selectNodeContents(chg); r.collapse(false); } App.sel.select(r); };
        items.push({ label: t('ctx.acceptChange'), icon: 'accept', action: () => { pick(); App.commands.exec('acceptThis'); } },
          { label: t('ctx.rejectChange'), icon: 'reject', action: () => { pick(); App.commands.exec('rejectThis'); } }, { type: 'sep' });
      }
      const cmt = target && target.closest && root.contains(target) ? target.closest('span.cmt') : null;
      if (cmt && App.comments.get(cmt.getAttribute('data-cid'))) {
        const id = cmt.getAttribute('data-cid');
        items.push({ label: t('ctx.replyComment'), icon: 'commentAdd', action: () => App.comments.focusReply(id) },
          { label: t('ctx.deleteComment'), icon: 'commentDel', action: () => App.comments.remove(id) }, { type: 'sep' });
      } else if (!s.hf) items.push(it('newComment'), { type: 'sep' });
      if (s.image) items.push(it('imgReset'), it('imgBorder'), it('imgDelete'), { type: 'sep' });
      if (s.link) items.push(it('link', null, { label: t('link.edit') }), it('openLink'), it('unlink'), { type: 'sep' });
      else if (!s.image) items.push(it('link', null, { label: t('ctx.link') }));
      items.push(it('fontDialog', null, { label: t('ctx.font') }), it('paragraphDialog', null, { label: t('ctx.paragraph') }));
      if (s.inTable) {
        items.push({ type: 'sep' },
          { label: t('ctx.insert'), icon: 'rowBelow', submenu: [it('rowAbove'), it('rowBelow'), it('colLeft'), it('colRight')] },
          { label: t('ctx.delete'), icon: 'trash', submenu: [it('delRow'), it('delCol'), it('delTable')] },
          ...(App.commands.available('mergeCells', s) ? [it('mergeCells')] : []), it('splitCells', null, { label: t('ctx.splitCells') }),
          { label: t('cmd.cellShading'), icon: 'shading', submenu: () => [{ type: 'custom', el: UI.colorPanel({ none: t('color.none'), onPick: (c) => App.commands.exec('cellShading', c) }) }] });
      }
      items.push({ type: 'sep' }, { label: t('ctx.spellHint'), disabled: true, cls: 'hint' });
      UI.menu(items, { x, y });
    },
  };
  export const ui = UI;

  document.addEventListener('mousedown', (e) => {
    if (!open.length) return;
    if ((e.target as HTMLElement).closest && ((e.target as HTMLElement).closest('.menu') || open.some((r) => r.anchor && r.anchor.contains && r.anchor.contains(e.target)))) return;
    UI.closeAll();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open.length) { e.preventDefault(); e.stopPropagation(); UI.closeAll(); }
  }, true);
  window.addEventListener('blur', () => UI.closeAll());
  window.addEventListener('resize', () => UI.closeAll());
}

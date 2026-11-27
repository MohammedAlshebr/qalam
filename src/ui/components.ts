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

  /* ---------- colours of the colour panel: Office's lighter/darker steps and names, contrast ---------- */
  /** A swatch of the colour panel: what picking it returns, its colour, its name. */
  export interface ColorCell { c: string; hex: string; name: string }
  const hexRgb = (hex: string) => { const n = parseInt(hex.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** Hue (0-360), saturation and lightness (0-1) of '#RRGGBB'. */
  function hsl(hex: string) {
    const [r, g, b] = hexRgb(hex).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
  }
  function fromHsl(h: number, s: number, l: number) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return '#' + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  /** Office's "Lighter n%" (pct > 0) or "Darker n%" (pct < 0) of a theme colour: its lightness moved toward white or black. */
  function tint(hex: string, pct: number) {
    const [h, s, l] = hsl(hex), p = Math.abs(pct) / 100;
    return fromHsl(h, s, pct > 0 ? l * (1 - p) + p : l * (1 - p));
  }
  /** The five lighter/darker versions under a theme colour, chosen by how light it is (as in Office). */
  function tintSteps(hex: string) {
    const l = hsl(hex)[2];
    return l >= 0.95 ? [-5, -15, -25, -35, -50] : l <= 0.05 ? [50, 35, 25, 15, 5] : l < 0.2 ? [90, 75, 50, 25, 10] : l > 0.8 ? [-10, -25, -50, -75, -90] : [80, 60, 40, -25, -50];
  }
  /** WCAG contrast ratio of two colours, 1 to 21 (text needs 4.5 to read easily). */
  function contrast(a: string, b: string) {
    const lum = (hex: string) => { const [r, g, bl] = hexRgb(hex).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  /* Office's colour names. 'dark red' is "Dark Red" (أحمر داكن): a name from color.n.* with color.dark / color.light,
   * which get it as {c}, and lower-case as {cl} for languages that join the words ("Dunkelrot"). */
  const ROLES = ['bg 1', 'tx 1', 'bg 2', 'tx 2', 'accent 1', 'accent 2', 'accent 3', 'accent 4', 'accent 5', 'accent 6'];
  const STANDARD_NAMES = ['dark red', 'red', 'orange', 'yellow', 'light green', 'green', 'light blue', 'blue', 'dark blue', 'purple'];
  const HIGHLIGHT_NAMES = ['yellow', 'brightGreen', 'turquoise', 'pink', 'blue', 'red', 'dark blue', 'teal', 'green', 'violet', 'dark red', 'dark yellow', 'gray50', 'gray25', 'black'];
  const colorLabel = (name: string) => {
    const w = name.split(' '), c = t('color.n.' + w[w.length - 1]);
    return w[1] ? t('color.' + w[0], { c, cl: c.toLocaleLowerCase() }) : c;
  };
  /** A plain name for any colour ('blue', 'light gray', 'blueGray' …), for the names of theme colours. */
  function nameOf(hex: string) {
    if (hex.toUpperCase() === '#E7E6E6') return 'gray25';
    const [h, s, l] = hsl(hex), rgb = hexRgb(hex), chroma = (Math.max(...rgb) - Math.min(...rgb)) / 255;
    if (chroma < 0.1 && (l > 0.95 || l < 0.05)) return l > 0.5 ? 'white' : 'black';
    if (chroma < 0.05) return l > 0.75 ? 'light gray' : l < 0.25 ? 'dark gray' : 'gray';
    if (s < 0.3 && h >= 190 && h < 250) return 'blueGray';
    if (h >= 12 && h < 50 && l < 0.45 && s < 0.6) return 'brown';
    const hue = h < 12 || h >= 340 ? 'red' : h < 40 ? 'orange' : h < 50 ? 'gold' : h < 65 ? 'yellow' : h < 165 ? 'green' : h < 195 ? 'teal' : h < 255 ? 'blue' : h < 290 ? 'purple' : 'pink';
    return l > 0.8 ? 'light ' + hue : l < 0.25 ? 'dark ' + hue : hue;
  }
  /** Office's name of a theme colour: "Blue, Accent 1, Lighter 40%" (column col of the panel, pct as in tint()). */
  function themeName(base: string, col: number, pct: number) {
    const [role, n] = ROLES[col].split(' ');
    return [colorLabel(nameOf(base)), t('color.role.' + role, { n }), pct ? t(pct > 0 ? 'color.lighter' : 'color.darker', { n: Math.abs(pct) }) : ''].filter(Boolean).join(t('color.comma'));
  }
  /** The theme colours of the panel: the Office theme row, then its five lighter/darker rows. */
  function themeCells(): ColorCell[][] {
    const base = App.format.THEME, steps = base.map(tintSteps);
    return [0, 1, 2, 3, 4, 5].map((r) => base.map((hex, i) => {
      const pct = r ? steps[i][r - 1] : 0, x = pct ? tint(hex, pct) : hex;
      return { c: x, hex: x, name: themeName(hex, i, pct) };
    }));
  }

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
      document.querySelectorAll('.tooltip.cp-tip').forEach((x) => x.remove()); // a colour's name outlives no menu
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

    /* ---------- colour panel ---------- */
    /** Word's colour picker: a heading, "Automatic" or "No Color", the theme colours over their lighter and darker rows, the
     * standard colours and "More Colors". Round swatches name themselves on hover ("Blue, Accent 1, Lighter 40%").
     *   title     the heading (the command: "Font Color")     auto / none   label of an Automatic (picks null) / No Color ('') row
     *   contrast  the background behind the text being coloured: adds "High-contrast only", which hides colours below 4.5:1
     *   palette   'highlight' for the 15 highlighter colours  more          false hides "More Colors" */
    colorPanel(opts: { onPick: (c: string | null) => void; title?: string; auto?: string; none?: string; contrast?: string; palette?: string; more?: boolean }) {
      const F = App.format;
      const wrap = el('div', { class: 'color-panel' });
      const pick = (c: string | null) => { UI.closeAll(); opts.onPick(c); };
      const row = (icon: HTMLElement, label: string, action: () => void) =>
        el('div', { class: 'mi', role: 'menuitem', onclick: action }, el('span', { class: 'mi-icon' }, icon), el('span', { class: 'mi-label', text: label }));
      const grid = (cells: ColorCell[], cols = 10) => {
        const g = el('div', { class: 'cp-grid' + (cols === 5 ? ' cols5' : '') });
        cells.forEach((x) => {
          const b = el('button', { class: 'cp-sw', type: 'button', 'data-tip': x.name, 'aria-label': x.name, onclick: () => pick(x.c) }, el('span', { class: 'cp-dot', style: { background: x.hex } }));
          if (opts.contrast && contrast(x.hex, opts.contrast) < 4.5) b.dataset.low = '';
          g.appendChild(b);
        });
        if (opts.contrast && !g.querySelector('.cp-sw:not([data-low])')) g.classList.add('low'); // a row with no readable colour folds away
        return g;
      };
      const blocks: HTMLElement[][] = [[], []]; // groups of rows, a line between groups
      if (opts.title) blocks[0].push(el('div', { class: 'cp-head', text: opts.title }));
      if (opts.contrast) {
        const on = () => !!App.prefs.get('colorHighContrast', false);
        const hc = row(el('span'), t('color.highContrast'), () => { App.prefs.set('colorHighContrast', !on()); sync(); });
        const sync = () => { wrap.classList.toggle('hc', on()); hc.classList.toggle('checked', on()); hc.setAttribute('aria-checked', String(on())); hc.firstElementChild.innerHTML = on() ? App.icon('check') : ''; };
        hc.setAttribute('role', 'menuitemcheckbox');
        sync();
        blocks[0].push(hc);
      }
      if (opts.auto) blocks[1].push(row(el('span', { class: 'cp-dot', style: { background: '#000000' } }), opts.auto, () => pick(null)));
      if (opts.none) blocks[1].push(row(el('span', { class: 'cp-dot none' }), opts.none, () => pick('')));
      if (opts.palette === 'highlight') blocks.push([grid(F.HIGHLIGHT.map((hex, i) => ({ c: hex, hex, name: colorLabel(HIGHLIGHT_NAMES[i]) })), 5)]);
      else {
        const theme = themeCells();
        blocks.push([grid(theme[0])], theme.slice(1).map((r) => grid(r)),
          [el('div', { class: 'cp-head', text: t('color.standard') }), grid(F.STANDARD.map((hex, i) => ({ c: hex, hex, name: colorLabel(STANDARD_NAMES[i]) })))]);
      }
      if (opts.more !== false) {
        const input = el('input', { type: 'color', class: 'hidden-color' });
        input.addEventListener('change', () => pick(input.value.toUpperCase()));
        const more = row(el('span', { html: App.icon('palette') }), t('color.more'), () => input.click());
        more.appendChild(input);
        blocks.push([more]);
      }
      blocks.filter((b) => b.length).forEach((b, i) => { if (i) wrap.appendChild(el('div', { class: 'msep' })); wrap.append(...b); });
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
      let size: number[] = null; // [rows, columns] lit up now
      const show = (cell: HTMLElement) => {
        const rr = +cell.dataset.r, cc = +cell.dataset.c;
        cells.forEach((x) => x.classList.toggle('on', +x.dataset.r <= rr && +x.dataset.c <= cc));
        const text = t('table.grid', { c: cc + 1, r: rr + 1 });
        if (label.textContent !== text) label.textContent = text;
        size = [rr + 1, cc + 1];
      };
      const insert = (rows: number, cols: number) => { UI.closeAll(); App.commands.exec('table', [rows, cols]); };
      grid.addEventListener('mouseover', (e) => {
        const cell = (e.target as HTMLElement).closest('.tg-cell') as HTMLElement;
        if (cell) show(cell);
      });
      grid.addEventListener('click', (e) => {
        const cell = (e.target as HTMLElement).closest('.tg-cell') as HTMLElement;
        if (cell) insert(+cell.dataset.r + 1, +cell.dataset.c + 1);
      });
      // a finger has no hover: the size lights up under it, follows it across the grid, and the table goes in when it
      // lifts (so a tap inserts the size tapped). The touch is the grid's own: no scrolling, no click from the browser
      const under = (e: TouchEvent) => {
        const p = e.changedTouches[0], hit = p && document.elementFromPoint(p.clientX, p.clientY);
        const cell = hit && hit.closest ? hit.closest('.tg-cell') as HTMLElement : null;
        if (cell && grid.contains(cell)) show(cell);
      };
      grid.addEventListener('touchstart', (e) => { if (e.touches.length > 1) return; e.preventDefault(); size = null; under(e); }, { passive: false });
      grid.addEventListener('touchmove', (e) => { e.preventDefault(); under(e); }, { passive: false });
      grid.addEventListener('touchend', (e) => { e.preventDefault(); if (size) insert(size[0], size[1]); });
      grid.addEventListener('touchcancel', () => { size = null; });
      wrap.append(label, grid);
      return wrap;
    },

    /* ---------- tooltips ---------- */
    initTooltips() {
      // Colour swatches show their name centred below them, also inside menus, and at once while moving from one to the next.
      let timer, tip, cur: HTMLElement = null, swatchLeft = 0;
      const hide = () => {
        clearTimeout(timer);
        if (tip) { tip.remove(); tip = null; if (cur && cur.classList.contains('cp-sw')) swatchLeft = Date.now(); }
        cur = null;
      };
      document.addEventListener('mouseover', (e) => {
        const target = (e.target as HTMLElement).closest && (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
        if (cur && !cur.isConnected) hide();
        if (!target || target === cur) return;
        hide();
        cur = target;
        const swatch = target.classList.contains('cp-sw');
        timer = setTimeout(() => {
          if (!target.isConnected || (UI.isOpen() && !swatch)) return;
          tip = el('div', { class: 'tooltip' + (swatch ? ' cp-tip' : '') },
            el('div', { class: 'tt-title' }, target.dataset.tip, target.dataset.sc ? el('span', { class: 'tt-sc', text: ' (' + target.dataset.sc + ')' }) : null),
            target.dataset.desc ? el('div', { class: 'tt-desc', text: target.dataset.desc }) : null);
          layer().appendChild(tip);
          const r = target.getBoundingClientRect(), b = tip.getBoundingClientRect();
          const rtl = document.documentElement.dir === 'rtl';
          tip.style.left = U.clamp(swatch ? r.left + (r.width - b.width) / 2 : rtl ? r.right - b.width : r.left, 4, window.innerWidth - b.width - 4) + 'px';
          tip.style.top = (r.bottom + 6 + b.height > window.innerHeight ? r.top - b.height - 6 : r.bottom + 6) + 'px';
        }, swatch && Date.now() - swatchLeft < 500 ? 30 : 550);
      });
      document.addEventListener('mouseout', (e) => { if (cur && !cur.contains(e.relatedTarget as Node)) hide(); });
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
            it('bringFront'), it('sendBack'), { type: 'sep' }, it('insertCaption', null, { label: t('ctx.insertCaption') }), it('picAltText'), it('imgDelete'));
          UI.menu(items, { x, y });
          return;
        }
        items.push(it('shapeText'), it('changeShape', null, { submenu: () => [{ type: 'custom', el: App.shapes.gallery((id) => App.commands.exec('changeShape', id)) }] }), { type: 'sep' },
          it('bringFront'), it('sendBack'), { label: t('cmd.shapeWrap'), icon: 'wrapText', submenu: () => App.shapes.WRAPS.map((k) => ({ label: t('wrap.' + k), icon: 'wrap' + k[0].toUpperCase() + k.slice(1), checked: App.shapes.wrap(shp) === k, action: () => App.commands.exec('shapeWrap', k) })) },
          { type: 'sep' }, it('insertCaption', null, { label: t('ctx.insertCaption') }), it('deleteShape'));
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
      const tocEl = target && target.closest && root.contains(target) ? target.closest('.toc') : null;
      if (tocEl && App.toc) items.push(it('updateToc'), it('tocDialog'), it('removeToc'), { type: 'sep' }); // a table of contents, as in Word
      const nref = target && target.closest && root.contains(target) ? target.closest('sup.note-ref') : null;
      if (nref && App.notes && !nref.closest('.q-endnotes')) { // a footnote's or endnote's mark, as in Word
        const foot = App.notes.kindOf(nref) === 'foot';
        items.push({ label: t(foot ? 'ctx.goToFootnote' : 'ctx.goToEndnote'), icon: 'showNotes', action: () => App.commands.exec('goToNote', nref) },
          { label: t(foot ? 'ctx.toEndnote' : 'ctx.toFootnote'), icon: foot ? 'endnote' : 'footnote', action: () => App.commands.exec('convertNote', nref) },
          { label: t('ctx.noteOptions'), icon: 'footnote', action: () => App.commands.exec('notesDialog') }, { type: 'sep' });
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
          { label: t('ctx.delete'), icon: 'trash', submenu: [it('delCells'), it('delCol'), it('delRow'), it('delTable')] },
          ...(App.commands.available('mergeCells', s) ? [it('mergeCells')] : []), it('splitCells', null, { label: t('ctx.splitCells') }),
          { label: t('cmd.cellShading'), icon: 'shading', submenu: () => [{ type: 'custom', el: UI.colorPanel({ none: t('color.none'), onPick: (c) => App.commands.exec('cellShading', c) }) }] },
          it('insertCaption', null, { label: t('ctx.insertCaption') }));
      }
      items.push({ type: 'sep' }, { label: t('ctx.spellHint'), disabled: true, cls: 'hint' });
      const pop = UI.menu(items, { x, y });
      App.miniToolbar.open(pop.el, { x, y }); // Word's mini toolbar above the menu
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
  // on a phone the keyboard going away resizes the window (Android), and opening a menu puts it away (ui/mobile.ts)
  window.addEventListener('resize', () => { if (!(App.mobile && App.mobile.on)) UI.closeAll(); });
}

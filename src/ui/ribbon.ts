/* Qalam — renders the ribbon (tabs, groups, controls) from App.ribbonSpec and keeps button states in sync.
 * Also renders the Quick Access Toolbar and the "Tell me" command search box in the title bar. */
namespace App {
  const U = App.util, t = App.t, el = U.el;
  const prevent = (e) => e.preventDefault();
  const NO_SEARCH = new Set(['fontName', 'fontSize', 'style', 'zoomTo', 'insertSymbol', 'setPageSettings', 'margins', 'orientation', 'pageSize', 'indentStart', 'indentEnd', 'spaceBeforeValue', 'spaceAfterValue', 'header', 'footer', 'tableDelete', 'select', 'breaks', 'zoom',
    'markupMode', 'showShapes', 'changeShape', 'shapeStyle', 'shapeOutlineOpts', 'shapeEffects', 'shapeRotate', 'shapeWeight', 'shapeDash', 'shapeArrows', 'shapeVAlign', 'shapeWrap', 'shapeAlign', 'shapeHeight', 'shapeWidth',
    'picCorrections', 'picColor', 'picTransparency', 'picStyle', 'picEffects', 'picShadow', 'picReflect', 'picSoft', 'objPosition', 'layoutOptions', 'imgWidth', 'tableStyle', 'tashkeel', 'haraka']);
  const COLOR_PREF = { fontColor: ['lastColor', '#C00000'], highlight: ['lastHighlight', '#FFFF00'], shading: ['lastShading', '#D9E2F3'], cellShading: ['lastCellShading', '#D9E2F3'], shapeFill: ['lastShapeFill', '#4472C4'], shapeOutline: ['lastShapeOutline', '#2F528F'], picBorder: ['lastPicBorder', '#000000'] };

  /* Switching tabs moves like Word's ribbon (Microsoft's Fluent motion): the underline slides and stretches from the old
   * tab to the new one, and the new tab's commands glide in from the side you moved towards. */
  const EASE = 'cubic-bezier(.1, .9, .2, 1)';   // Fluent's "decelerate max": moves at once, settles gently
  /** Nothing moves in the Liquid Glass look (its pill and glass have their own motion) or when the Mac asks for less motion. */
  const still = () => document.documentElement.dataset.look === 'glass' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ribbonShown = () => !document.body.classList.contains('ribbon-collapsed') || document.body.classList.contains('ribbon-peek');
  /** Word's shortcut for collapsing and pinning the ribbon: ⌥⌘R on the Mac, Ctrl+F1 elsewhere. */
  const RIBBON_KEY = App.isMac ? 'Mod+Alt+R' : 'Mod+F1';
  /** What a click on the arrow at the end of the tab row does now, in Word's words (its tooltip). */
  const collapseTip = () => (!document.body.classList.contains('ribbon-collapsed') ? 'ribbon.collapse' : document.body.classList.contains('ribbon-peek') ? 'ribbon.pin' : 'ribbon.expand');
  /** Where a tab's underline is drawn right now, in page pixels (part-way through a slide, too). */
  function underline(tab: HTMLElement) {
    const r = tab.getBoundingClientRect(), cs = getComputedStyle(tab, '::after');
    const start = parseFloat(cs.left) || 0, w = r.width - start - (parseFloat(cs.right) || 0);
    const m = cs.transform && cs.transform !== 'none' ? new DOMMatrix(cs.transform) : null;
    return { x: r.left + start + (m ? m.e : 0), w: w * (m ? m.a : 1) };
  }

  const R = {
    searchInput: undefined as HTMLInputElement,
    active: 'home',
    controls: [],

    render() {
      const tabbar = document.getElementById('tabbar');
      const ribbon = document.getElementById('ribbon');
      const search = document.getElementById('cmd-search');
      if (search && tabbar.contains(search)) document.querySelector('#titlebar .tb-end').appendChild(search);   // keep it across re-renders
      tabbar.innerHTML = '';
      ribbon.innerHTML = '';
      this.controls = [];
      if (App.native.available) tabbar.appendChild(this.qat(true));
      tabbar.appendChild(el('button', { class: 'tab tab-file', text: t('tab.file'), onmousedown: prevent, onclick: () => App.backstage.open() }));
      App.ribbonSpec.forEach((tab) => {
        const btn = el('button', { class: 'tab' + (tab.contextual ? ' ctx' : ''), 'data-tab': tab.id, role: 'tab', text: t(tab.label), onmousedown: prevent });
        btn.addEventListener('click', () => this.select(tab.id, false, true));
        btn.addEventListener('dblclick', () => this.toggleCollapse());
        if (tab.contextual) btn.hidden = true;
        tabbar.appendChild(btn);
        const panel = el('div', { class: 'rpanel', 'data-tab': tab.id, role: 'tabpanel' });
        panel.addEventListener('wheel', (e) => {
          if (panel.scrollWidth <= panel.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
          e.preventDefault();
          panel.scrollLeft += document.documentElement.dir === 'rtl' ? -e.deltaY : e.deltaY;
        }, { passive: false });
        tab.groups.forEach((g) => panel.appendChild(this.group(g)));
        ribbon.appendChild(panel);
      });
      // Word's pin in the corner of a collapsed ribbon that a tab opened: it keeps the ribbon open (shown only then, ui.css)
      const pin = el('button', { class: 'ribbon-pin', html: App.icon('pin'), 'aria-label': t('ribbon.pin'), onmousedown: prevent, onclick: () => this.toggleCollapse() });
      pin.dataset.tip = t('ribbon.pin');
      pin.dataset.sc = App.commands.shortcutLabel(RIBBON_KEY);
      ribbon.appendChild(pin);
      tabbar.appendChild(el('div', { class: 'tab-spacer' }));
      // the Mac app has no title bar of its own: its command search sits at the end of the tab row (shown in the Liquid Glass look)
      if (App.native.available && search) tabbar.appendChild(search);
      const col = el('button', { class: 'tab-collapse', html: App.icon('chevUp'), onmousedown: prevent, onclick: () => this.toggleCollapse() });
      const colTip = () => { col.dataset.tip = t(collapseTip()); col.setAttribute('aria-label', col.dataset.tip); };
      col.dataset.sc = App.commands.shortcutLabel(RIBBON_KEY);
      col.addEventListener('mouseenter', colTip);   // before its tooltip shows, which reads the text later
      colTip();
      tabbar.appendChild(col);
      if (!App.native.available) {
        const qat = document.getElementById('qat');
        qat.innerHTML = '';
        qat.appendChild(this.qat(false));
      }
      this.renderSearch();
      this.select(this.active, true);
      this.update(true);
      this.fit();
    },

    qat(inTabbar) {
      const box = el('div', { class: 'qat' + (inTabbar ? ' in-tabbar' : '') });
      ['save', 'undo', 'redo'].forEach((id) => {
        const cmd = App.commands.get(id);
        const b = el('button', { class: 'qbtn', 'data-qat': id, html: App.icon(cmd.icon), onmousedown: prevent, onclick: () => App.commands.exec(id) });
        this.tipify(b, cmd, {});
        box.appendChild(b);
      });
      return box;
    },

    renderSearch() {
      const host = document.getElementById('cmd-search');
      host.innerHTML = '';
      const input = el('input', { class: 'search-input', type: 'search', placeholder: t('search.placeholder') + (App.isMac ? ' (⌥Q)' : ' (Alt+Q)'), spellcheck: 'false' });
      host.append(el('span', { class: 'search-icon', html: App.icon('find') }), input);
      let matches = [];
      const show = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) { App.ui.closeAll(); return; }
        const seen = new Set();
        matches = App.commands.all().filter((c) => {
          if (NO_SEARCH.has(c.id) || !c.label || seen.has(c.label)) return false;
          const a = t(c.label).toLowerCase(), b = (App.i18n.strings.en[c.label] || '').toLowerCase();
          const ok = a.includes(q) || b.includes(q);
          if (ok) seen.add(c.label);
          return ok;
        }).slice(0, 10);
        App.format.STYLES.forEach((s) => {
          const n = t('style.' + s.id);
          if (n.toLowerCase().includes(q) || (App.i18n.strings.en['style.' + s.id] || '').toLowerCase().includes(q)) matches.push({ id: 'style', arg: s.id, label: 'style.' + s.id, icon: 'style' });
        });
        const items: MenuItem[] = matches.map((c) => ({ label: t(c.label), icon: c.icon, shortcut: c.shortcut ? [].concat(c.shortcut)[0] : null, action: () => { input.value = ''; App.commands.exec(c.id, c.arg); } }));
        items.push({ type: 'sep' }, { label: t('search.inDoc', { q: input.value.trim() }), icon: 'find', action: () => { const v = input.value.trim(); input.value = ''; App.dialogs.find('find', v); } });
        const pop = App.ui.menu(items, host, { cls: 'search-menu' });
        pop.el.style.minWidth = host.offsetWidth + 'px';
        setTimeout(() => input.focus(), 0);
      };
      input.addEventListener('input', U.debounce(show, 120));
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const first = document.querySelector('.search-menu .mi:not(.disabled)');
          if (first) first.click();
        } else if (e.key === 'Escape') { input.value = ''; App.ui.closeAll(); App.editor.focus(); }
        else if (e.key === 'ArrowDown') { const f = document.querySelector('.search-menu .mi'); if (f) { e.preventDefault(); f.focus(); } }
      });
      this.searchInput = input;
    },

    group(g) {
      const body = el('div', { class: 'rgroup-body' });
      g.items.forEach((item) => body.appendChild(this.control(item)));
      const grp = el('div', { class: 'rgroup', 'data-group': g.id }, body, el('div', { class: 'rgroup-label', text: t(g.label) }));
      if (g.launcher) {
        const cmd = App.commands.get(g.launcher) || ({} as Command);
        const b = el('button', { class: 'rlauncher', html: App.icon('launcher'), onmousedown: prevent, onclick: () => App.commands.exec(g.launcher) });
        b.dataset.tip = t(cmd.label || g.label);
        grp.appendChild(b);
      }
      return grp;
    },

    control(c) {
      if (typeof c === 'function') c = c();
      switch (c.type) {
        case 'col': return el('div', { class: 'rcol' }, c.items.map((i) => this.control(i)));
        case 'rows': return el('div', { class: 'rrows' }, c.rows.map((row) => el('div', { class: 'rrow' }, (typeof row === 'function' ? row() : row).map((i) => this.control(i)))));
        case 'sep': return el('span', { class: 'rsep' });
        case 'combo': return this.combo(c);
        case 'color': return this.color(c);
        case 'gallery': return this.gallery(c);
        case 'spin': return this.spin(c);
        case 'check': return this.check(c);
        default: return this.button(c);
      }
    },

    tipify(node, cmd, c) {
      node.dataset.tip = t(cmd.label || '');
      if (cmd.shortcut) node.dataset.sc = App.commands.shortcutLabel([].concat(cmd.shortcut)[0]);
      const d = (c && c.desc) || cmd.tip;
      if (d) node.dataset.desc = t(d);
    },
    reg(node, c, cmd) { this.controls.push({ node, c, cmd }); },

    button(c) {
      const cmd = App.commands.get(c.cmd) || { label: c.cmd, icon: c.icon };
      const big = c.size === 'big';
      const label = t(cmd.label);
      const btn = el('button', { class: 'rbtn' + (big ? ' big' : '') + (c.label ? ' labeled' : ''), 'data-cmd': c.cmd, 'aria-label': label },
        el('span', { class: 'rbtn-icon', html: App.icon(c.icon || cmd.icon) }),
        big || c.label ? el('span', { class: 'rbtn-label', text: label }) : null);
      this.tipify(btn, cmd, c);
      btn.addEventListener('mousedown', prevent);
      if (c.menu && !c.split) {
        btn.classList.add('dd');
        btn.appendChild(el('span', { class: 'caret', html: App.icon('chevDown') }));
        btn.addEventListener('click', () => App.ui.menu(c.menu(), btn));
        this.reg(btn, c, cmd);
        return btn;
      }
      btn.addEventListener('click', () => App.commands.exec(c.cmd));
      if (c.cmd === 'formatPainter') btn.addEventListener('dblclick', () => App.commands.exec('formatPainter', true));
      this.reg(btn, c, cmd);
      if (c.menu && c.split) {
        const wrap = el('div', { class: 'rsplit' + (big ? ' big' : '') });
        const arrow = el('button', { class: 'rbtn rarrow', html: App.icon('chevDown'), 'aria-label': label, onmousedown: prevent });
        arrow.dataset.tip = label;
        arrow.addEventListener('click', () => App.ui.menu(c.menu(), wrap));
        wrap.append(btn, arrow);
        return wrap;
      }
      return btn;
    },

    combo(c) {
      const cmd = App.commands.get(c.cmd);
      const input = el('input', { class: 'rcombo-input', type: 'text', spellcheck: 'false', 'aria-label': t(cmd.label), style: { width: c.width + 'px' } });
      const arrow = el('button', { class: 'rcombo-arrow', html: App.icon('chevDown'), tabindex: '-1', onmousedown: prevent });
      const wrap = el('div', { class: 'rcombo', 'data-cmd': c.cmd }, input, arrow);
      wrap.dataset.tip = t(cmd.label);
      const apply = () => { const v = input.value.trim(); if (v) App.commands.exec(c.cmd, v); App.editor.focus(); };
      const openList = () => {
        const isFont = c.cmd === 'fontName', isSize = c.cmd === 'fontSize';
        const items = c.options().map((o) => (o.head ? { type: 'head', label: o.head } : {
          label: String(o.label || o.value), checked: String(o.label || o.value) === input.value,
          style: isFont ? `font-family:"${o.value}", system-ui; font-size:15px` : null,
          sample: isFont && o.arabic ? 'أبجد هوز' : null, sampleStyle: isFont ? `font-family:"${o.value}"` : null,
          action: () => { input.value = o.label || o.value; App.commands.exec(c.cmd, o.value); },
        }));
        // the size list is as narrow as its box, like Word
        const pop = App.ui.menu(items, wrap, { cls: 'combo-menu' + (isFont ? ' font-menu' : '') + (isSize ? ' size-menu' : ''), width: isSize ? wrap.offsetWidth : null });
        const cur = pop.el.querySelector('.mi.checked');
        if (cur) cur.scrollIntoView({ block: 'center' });
      };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); apply(); }
        else if (e.key === 'Escape') { e.preventDefault(); this.update(true); App.editor.focus(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); openList(); }
      });
      if (c.readonly) { // a drop-down list (e.g. Display for Review)
        input.readOnly = true;
        wrap.classList.add('readonly');
        input.addEventListener('mousedown', (e) => { e.preventDefault(); if (!wrap.classList.contains('open')) openList(); });
      } else input.addEventListener('focus', () => setTimeout(() => input.select(), 0));
      arrow.addEventListener('click', openList);
      this.reg(input, c, cmd);
      return wrap;
    },

    color(c) {
      const cmd = App.commands.get(c.cmd);
      const big = c.size === 'big';
      const [prefKey, def] = COLOR_PREF[c.cmd] || ['last_' + c.cmd, '#FFFF00'];
      const bar = el('span', { class: 'cbar' });
      const setBar = () => { bar.style.background = App.prefs.get(prefKey, def); };
      setBar();
      App.on('pref:' + prefKey, setBar);
      const label = t(cmd.label);
      const main = el('button', { class: 'rbtn color-btn' + (big ? ' big' : '') + (c.label ? ' labeled' : ''), 'data-cmd': c.cmd, 'aria-label': label, onmousedown: prevent },
        el('span', { class: 'rbtn-icon' }, el('span', { html: App.icon(cmd.icon) }), bar), big || c.label ? el('span', { class: 'rbtn-label', text: label }) : null);
      this.tipify(main, cmd, c);
      main.addEventListener('click', () => App.commands.exec(c.cmd, App.prefs.get(prefKey, def)));
      const wrap = el('div', { class: 'rsplit' + (big ? ' big' : '') });
      const arrow = el('button', { class: 'rbtn rarrow', html: App.icon('chevDown'), 'aria-label': label, onmousedown: prevent });
      arrow.dataset.tip = label;
      arrow.addEventListener('click', () => {
        App.ui.popup(App.ui.colorPanel({
          title: label,
          palette: c.palette,
          auto: c.palette === 'theme' && !c.noAuto ? t('color.auto') : null,
          none: c.palette === 'highlight' || c.noAuto ? t('color.none') : null,
          contrast: c.cmd === 'fontColor' ? '#FFFFFF' : null, // text on the (white) page
          onPick: (col) => { if (col) App.prefs.set(prefKey, col); App.commands.exec(c.cmd, col); },
        }), wrap);
      });
      wrap.append(main, arrow);
      this.reg(main, c, cmd);
      return wrap;
    },

    gallery(c) {
      if (c.items) return this.itemGallery(c);
      const wrap = el('div', { class: 'rgallery' });
      const list = el('div', { class: 'gal-list' });
      const sample = App.i18n.lang === 'ar' ? 'أبجد هـ' : 'AaBbCc';
      App.format.STYLES.filter((s) => s.gallery !== false).forEach((s) => {
        const prev = el(s.tag.toLowerCase(), { class: s.cls || null, text: sample });
        const name = t('style.' + s.id);
        const item = el('button', { class: 'gal-item', 'data-style': s.id }, el('div', { class: 'gal-prev doc' }, prev), el('div', { class: 'gal-name', text: name }));
        item.dataset.tip = name;
        if (s.shortcut) item.dataset.sc = App.commands.shortcutLabel(s.shortcut);
        item.addEventListener('mousedown', prevent);
        item.addEventListener('click', () => App.commands.exec('style', s.id));
        list.appendChild(item);
      });
      const nav = el('div', { class: 'gal-nav' },
        el('button', { class: 'gal-scroll', html: App.icon('chevUp'), onmousedown: prevent, onclick: () => list.scrollBy({ top: -list.clientHeight, behavior: 'smooth' }) }),
        el('button', { class: 'gal-scroll', html: App.icon('chevDown'), onmousedown: prevent, onclick: () => list.scrollBy({ top: list.clientHeight, behavior: 'smooth' }) }));
      wrap.append(list, nav);
      this.reg(wrap, c, App.commands.get('style'));
      return wrap;
    },

    /** A gallery whose items the spec makes (Table Styles): c.items(state) returns buttons with data-style; one row of
     *  them shows, the arrows scroll it and More (c.more: menu items) opens all of it. c.key(state) names what the items
     *  look like, and they are made again when it changes; sync() marks the current one (cmd.value) and scrolls to it. */
    itemGallery(c) {
      const cmd = App.commands.get(c.cmd);
      const list = el('div', { class: 'gal-list' });
      const wrap = el('div', { class: 'rgallery' + (c.cls ? ' ' + c.cls : '') }, list);
      (wrap as any)._fill = (s) => list.replaceChildren(...c.items(s));
      (wrap as any)._fill(App.state);
      const nav = el('div', { class: 'gal-nav' },
        el('button', { class: 'gal-scroll', html: App.icon('chevUp'), onmousedown: prevent, onclick: () => list.scrollBy({ top: -list.clientHeight, behavior: 'smooth' }) }),
        el('button', { class: 'gal-scroll', html: App.icon('chevDown'), onmousedown: prevent, onclick: () => list.scrollBy({ top: list.clientHeight, behavior: 'smooth' }) }));
      if (c.more) {
        const more = el('button', { class: 'gal-scroll gal-more', html: App.icon('galMore'), 'aria-label': t(c.moreTip || cmd.label), onmousedown: prevent });
        more.dataset.tip = t(c.moreTip || cmd.label);
        more.addEventListener('click', () => { if (App.commands.available(c.cmd)) App.ui.menu(c.more(), wrap, { cls: 'gal-menu', onClose: c.onClose || null }); });
        nav.appendChild(more);
      }
      wrap.appendChild(nav);
      this.reg(wrap, c, cmd);
      return wrap;
    },

    spin(c) {
      const cmd = App.commands.get(c.cmd);
      const len = c.step === 'len';
      const cm = App.prefs.get('units', 'cm') === 'cm';
      const unit = len ? t(cm ? 'unit.cm' : 'unit.in') : t('unit.pt');
      const step = len ? (cm ? 0.25 : 0.1) : c.step;
      const input = el('input', { type: 'number', class: 'rspin-input', step: String(step), min: '0' });
      const wrap = el('label', { class: 'rspin', 'data-cmd': c.cmd }, el('span', { class: 'rspin-label', text: t(cmd.label) }), input, el('span', { class: 'rspin-unit', text: unit }));
      const toPt = (v) => (len ? (cm ? U.cmToPt(v) : v * 72) : v);
      (input as any)._fromPt = (pt) => (len ? U.round(cm ? U.ptToCm(pt) : pt / 72, 2) : Math.round(pt));
      input.addEventListener('change', () => { const v = parseFloat(input.value); if (!isNaN(v)) App.commands.exec(c.cmd, Math.max(0, U.round(toPt(v), 2))); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); App.editor.focus(); } });
      this.reg(input, c, cmd);
      return wrap;
    },

    check(c) {
      const cmd = App.commands.get(c.cmd);
      const box = el('input', { type: 'checkbox' });
      const wrap = el('label', { class: 'rcheck', 'data-cmd': c.cmd }, box, el('span', { text: t(cmd.label) }));
      if (cmd.tip) this.tipify(wrap, cmd, c);
      box.addEventListener('change', () => { App.commands.exec(c.cmd); App.editor.focus(); });
      this.reg(box, c, cmd);
      return wrap;
    },

    /** Show a tab's commands. `animate`: the user moved there (a tab click, or a picture, shape or header picked), so it
     *  moves like Word; commands that switch tabs and then open a menu there switch at once, so the menu lands right. */
    select(id, silent?, animate?) {
      if (!App.ribbonSpec.find((x) => x.id === id)) id = 'home';
      const motion = animate && (id !== this.active || !ribbonShown()) ? this.motionFrom(this.active) : null;
      this.active = id;
      document.querySelectorAll('#tabbar .tab[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
      document.querySelectorAll('#ribbon .rpanel').forEach((p) => p.classList.toggle('active', p.dataset.tab === id));
      if (document.body.classList.contains('ribbon-collapsed') && !silent) document.body.classList.add('ribbon-peek');
      this.fit();
      if (motion) this.moveTo(id, motion);
      this.sync(this.controls.filter((x) => x.c.type === 'gallery')); // a gallery shown now scrolls to its current item
    },

    /** Before switching tabs: where the motion starts from (null when nothing should move). */
    motionFrom(oldId: string) {
      if (still()) return null;
      const tab = document.querySelector(`#tabbar .tab[data-tab="${oldId}"]`) as HTMLElement | null;
      return { ink: tab && tab.getClientRects().length ? underline(tab) : null, shown: ribbonShown() };
    },

    /** After switching: the underline jumps to where the old one was and slides to the new tab, stretching on the way, and
     *  the commands glide in from the side of the new tab (or drop in, when a collapsed ribbon opens). */
    moveTo(id: string, from: { ink: { x: number; w: number } | null; shown: boolean }) {
      const tab = document.querySelector(`#tabbar .tab[data-tab="${id}"]`) as HTMLElement | null;
      const panel = document.querySelector(`#ribbon .rpanel[data-tab="${id}"]`) as HTMLElement | null;
      const ribbon = document.getElementById('ribbon');
      if (!tab || !panel || !ribbon) return;
      const to = underline(tab);
      if (from.ink && to.w > 0 && Math.abs(from.ink.x - to.x) > 0.5) {
        tab.classList.add('ink-from');   // no transition while it jumps
        tab.style.setProperty('--ink-x', from.ink.x - to.x + 'px');
        tab.style.setProperty('--ink-s', String(from.ink.w / to.w));
        void tab.offsetWidth;            // let the jump take effect…
        tab.classList.remove('ink-from');
        tab.style.removeProperty('--ink-x');
        tab.style.removeProperty('--ink-s');   // …then the transition in ui.css slides it home
      }
      ribbon.getAnimations().forEach((a) => a.cancel());
      document.querySelectorAll('#ribbon .rpanel').forEach((p) => (p as HTMLElement).getAnimations().forEach((a) => a.cancel()));
      if (!from.shown) {
        if (ribbonShown()) ribbon.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE });
      } else if (from.ink) {
        const dx = Math.sign(to.x - from.ink.x) * 36;
        panel.animate([{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
      }
    },

    /** Collapse the ribbon to its tabs, or keep it open (also when a tab opened it for a moment: Pin the Ribbon). */
    toggleCollapse() {
      document.body.classList.toggle('ribbon-collapsed');
      document.body.classList.remove('ribbon-peek');
      App.prefs.set('ribbonCollapsed', document.body.classList.contains('ribbon-collapsed'));
      this.fit();   // the pin's room is the commands' again
      App.layout.drawRuler();
    },

    /** Narrow windows: switch to compact buttons when the active tab overflows. */
    fit() {
      const ribbon = document.getElementById('ribbon');
      const panel = ribbon.querySelector('.rpanel.active');
      if (!panel) return;
      ribbon.classList.remove('compact');
      if (panel.scrollWidth > panel.clientWidth + 2) ribbon.classList.add('compact');
    },

    /** Build controls for somewhere other than the ribbon (the mini toolbar): their nodes, and the list sync() keeps
     *  showing the selection's formatting. */
    build(items: any[]) {
      const saved = this.controls;
      this.controls = [];
      try {
        const nodes = items.map((c) => this.control(c));
        return { nodes, list: this.controls };
      } finally {
        this.controls = saved;
      }
    },

    update(force?) {
      this.sync(this.controls, force);
      const s = App.state || ({} as EditorState);
      const tabbar = document.getElementById('tabbar');
      App.ribbonSpec.forEach((tab) => {
        if (!tab.contextual) return;
        const vis = !!tab.contextual(s);
        const btn = tabbar.querySelector(`[data-tab="${tab.id}"]`);
        if (!btn || btn.hidden === !vis) return;
        if (!vis && this.active === tab.id) this.select('home', true, true);   // while the tab still shows, so the underline can leave from it
        btn.hidden = !vis;
        if (vis && tab.autoSelect) this.select(tab.id, true, true);
      });
      this.updateQat();
    },

    /** Enable/disable controls and show the selection's state on them (on, values). */
    sync(list, force?) {
      const s = App.state || ({} as EditorState);
      for (const { node, c, cmd } of list) {
        if (!cmd) continue;
        {
          const en = App.commands.available(cmd.id, s);
          node.classList.toggle('disabled', !en);
          if ('disabled' in node && c.type !== 'gallery') node.disabled = !en;
        }
        switch (c.type) {
          case 'combo':
            if (force || document.activeElement !== node) { const v = cmd.value ? cmd.value(s) : ''; node.value = v == null ? '' : String(v); }
            break;
          case 'spin':
            if (document.activeElement !== node) node.value = String(node._fromPt((cmd.value && cmd.value(s)) || 0));
            break;
          case 'check': node.checked = !!(cmd.active && cmd.active(s)); break;
          case 'gallery': {
            if (node._fill && c.key) { const k = c.key(s); if (node._key !== k) { node._key = k; node._fill(s); } }
            const cur = cmd.value(s);
            node.querySelectorAll('.gal-item').forEach((i) => i.classList.toggle('on', i.dataset.style === cur));
            const list = node._fill && node.querySelector('.gal-list'), on = list && list.querySelector('.gal-item.on');
            if (on && list.clientHeight && node._cur !== cur) { // a new current item: scroll its row into view
              node._cur = cur;
              const top = on.offsetTop - list.firstElementChild.offsetTop;
              if (top < list.scrollTop || top >= list.scrollTop + list.clientHeight) list.scrollTop = top;
            }
            break;
          }
          default: if (cmd.active) node.classList.toggle('on', !!cmd.active(s));
        }
      }
    },

    updateQat() {
      document.querySelectorAll('[data-qat]').forEach((b) => {
        const c = App.commands.get(b.dataset.qat);
        (b as HTMLButtonElement).disabled = !!(c.enabled && !c.enabled(App.state || ({} as EditorState)));
      });
    },
  };
  export const ribbon = R;

  App.on('selection', U.rafThrottle(() => R.update()));
  App.on('history', () => R.updateQat());
  App.on('lang', () => R.render());
  window.addEventListener('resize', U.debounce(() => R.fit(), 100));
  // a collapsed ribbon opened by a tab folds away again when you click elsewhere (the document, the status bar…). It sits
  // above the page, so folding moves the page up: done when the button is released, after the click has put the cursor
  // where you pointed (on the press, the text would move under the pointer first)
  document.addEventListener('pointerup', (e) => {
    const t = e.target as HTMLElement;
    if (document.body.classList.contains('ribbon-peek') && t.closest && !t.closest('#ribbon, #tabbar, .menu, .dlg-back')) document.body.classList.remove('ribbon-peek');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('ribbon-peek') && !document.querySelector('#layer .menu, .dlg-back')) document.body.classList.remove('ribbon-peek');
  });
  App.commands.register('commandSearch', { label: 'cmd.find', shortcut: ['Alt+Q'], run: () => { if (R.searchInput) R.searchInput.focus(); } });
  App.commands.register('toggleRibbon', { label: 'cmd.toggleRibbon', shortcut: RIBBON_KEY, run: () => R.toggleCollapse() });
}

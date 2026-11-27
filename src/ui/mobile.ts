/* Qalam — the phone layout, modelled on Word for iPhone and Android.
 *
 * On a phone (a touch screen at most 640 px wide, or at most 520 px high when turned sideways) the desktop title bar,
 * tabs, ribbon, rulers and status bar give way to:
 *  • a top bar: File, the document's name (opens File › Info), Undo, Redo, Find and More (⋯): Save, PDF, Print, Mobile
 *    View or Print Layout, formatting marks, dark mode, the language, Install, Feedback, About;
 *  • Mobile View, as in Word: Web Layout with a narrow margin, so the text fills the screen at a readable size. Print
 *    Layout shows the pages, zoomed to the screen's width. The choice is kept for the phone (prefs phoneView);
 *  • a formatting bar at the bottom, above the on-screen keyboard while typing: the ribbon, Bold, Italic, Underline,
 *    highlight and font colour, lists, indents and Hide Keyboard;
 *  • the ribbon as a sheet over the lower part of the screen, like Word's: a row of tabs (contextual ones, such as Table
 *    Design or Picture Format, join it as in Word) and the active tab's groups, made from App.ribbonSpec by
 *    App.ribbon.build, so every command of the desktop ribbon is there, apart from those a phone doesn't need: cut, copy
 *    and paste are in the system's own menu when you hold your finger on the text, and there's no ruler, Focus mode or
 *    keyboard shortcuts.
 * Menus and dialogs open as sheets from the bottom, the File tab and the template gallery fit the screen (ui.css,
 * body.phone), comments show in a panel instead of beside the text, and the system's own text menu replaces the
 * right-click menu and the mini toolbar.
 *
 * The on-screen keyboard comes up when you tap the text, and steps aside when the ribbon sheet, a menu or a dialog opens,
 * or for Hide Keyboard: the text then has inputmode="none", which keeps its cursor and selection, so commands run from
 * those places don't bring the keyboard back. On iPhones the page is sized to the part the keyboard leaves visible
 * (visualViewport), so the formatting bar stays above it; Android's Chrome does that itself (interactive-widget in
 * index.html). */
namespace App {
  const U = App.util, t = App.t, el = U.el;
  const prevent = (e: Event) => e.preventDefault();
  const PHONE = '(pointer: coarse) and (max-width: 640px), (pointer: coarse) and (max-height: 520px)';
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  /** Ribbon groups and commands a phone leaves out. */
  const SKIP_GROUPS = new Set(['clipboard']);
  const SKIP = new Set(['paste', 'cut', 'copy', 'formatPainter', 'ruler', 'focusMode', 'shortcuts', 'liquidGlass']);
  /** The formatting bar, after Word's: the commonest formatting (the ribbon button and Hide Keyboard come around it). */
  const BAR = [
    { cmd: 'bold' }, { cmd: 'italic' }, { cmd: 'underline' },
    { type: 'color', cmd: 'highlight', palette: 'highlight' }, { type: 'color', cmd: 'fontColor', palette: 'theme' },
    { cmd: 'bullets' }, { cmd: 'numbering' }, { cmd: 'indentDec' }, { cmd: 'indentInc' }, { cmd: 'newComment' },
  ];

  Object.assign(App.icons, {
    mFile: '<path d="M3 5.5h14M3 10h14M3 14.5h14"/>',
    mRibbon: '<path d="M2.5 15.5L6.5 4.5h1l3.2 8.6M4 11.5h5"/><path class="a" d="M11 17l.6-2.6 5-5a1.4 1.4 0 0 1 2 2l-5 5z"/>',
    kbHide: '<rect x="2" y="2.5" width="16" height="9.5" rx="1.5"/><path d="M5 5.5h1M8 5.5h1M11 5.5h1M14 5.5h1M6.5 9h7"/><path class="a" d="M7.5 14.5L10 17l2.5-2.5"/>',
    mobileView: '<rect x="6" y="2" width="8" height="16" rx="1.6"/><path d="M8.3 5.5h3.4M8.3 8h3.4M8.3 10.5h3.4M8.3 13h2"/>',
  });

  let mq: MediaQueryList = null;
  let top: HTMLElement = null, bar: HTMLElement = null, sheet: HTMLElement = null, tabsEl: HTMLElement = null, body: HTMLElement = null;
  let objMenu: HTMLElement = null; // the little menu over a tapped shape, picture or drawing
  let barControls = [], sheetControls = [];
  let tab = 'home', tabsKey = '', shownTabs = new Set<string>();
  let titleObs: MutationObserver = null, openObs: MutationObserver = null;
  let deskView = 'print';   // the view to go back to when the phone layout ends (the window grew, a DevTools device was left)

  /** The text's editing hosts: the document, and while they are edited, a header, a footer or a shape's text. */
  const hosts = () => {
    const list = Array.from(document.querySelectorAll<HTMLElement>('#docroot [contenteditable="true"]'));
    if (App.editor.el && !list.includes(App.editor.el)) list.push(App.editor.el);
    return list;
  };
  /** Is the keyboard up for the text (it was tapped)? While it is down the text has inputmode="none", for Android,
   *  which would show it for a focus made by script. */
  function typing(on: boolean) {
    M.typing = on;
    hosts().forEach((h) => (on ? h.removeAttribute('inputmode') : h.setAttribute('inputmode', 'none')));
    document.body.classList.toggle('m-typing', on && !!document.activeElement && (document.activeElement as HTMLElement).isContentEditable);
    paintSelection();
  }
  /** While the keyboard is down the text isn't focused (see the keyboard notes below), so the browser shows no selection:
   *  the selection the commands work on is painted instead (CSS Custom Highlight API, ::highlight(m-sel) in ui.css). */
  function paintSelection() {
    const reg = (CSS as any).highlights, HL = (window as any).Highlight;
    if (!reg || !HL) return;
    const r = M.on && !M.typing ? App.sel.range() : null;
    if (r && !r.collapsed) reg.set('m-sel', new HL(r.cloneRange())); else reg.delete('m-sel');
  }
  /** Let go of the text's focus, which puts the keyboard away; the selection is kept for the commands (Sel.saved). */
  function release() {
    const a = document.activeElement as HTMLElement;
    if (a && a.isContentEditable && document.getElementById('docroot').contains(a)) a.blur();
  }
  /** Put the keyboard away (Hide Keyboard, the ribbon sheet, a menu or a dialog opening). */
  function hideKeyboard() {
    typing(false);
    release();
    paintSelection();
  }
  /** Print Layout on a phone: the page as wide as the screen, as in Word. The zoom isn't kept as the computer's (prefs
   *  zoom), which it gets back when the phone layout ends. */
  function fitPage() {
    if (!M.on || App.layout.view !== 'print' || !App.layout.g) return;
    const keep = App.prefs.get('zoom', 1);
    App.layout.fit('width');
    App.prefs.set('zoom', keep);
  }

  /** On iPhones the keyboard covers the page instead of shrinking it: size the app to what stays visible. */
  function fitViewport() {
    const app = document.getElementById('app'), vv = window.visualViewport;
    if (!app) return;
    if (!M.on || !vv || !IOS) { app.style.height = ''; app.style.transform = ''; return; }
    if (Math.abs(vv.scale - 1) > 0.01) return; // zoomed in with two fingers: leave the page as it is
    app.style.height = vv.height + 'px';
    app.style.transform = vv.offsetTop ? `translateY(${vv.offsetTop}px)` : '';
    document.body.classList.toggle('m-kb-up', vv.height < window.innerHeight - 120); // the bar needs no room for the home bar then
  }

  const M = {
    /** The phone layout is in use. */
    on: false,
    /** The keyboard may come up for the text (it was tapped). */
    typing: false,
    sheetOpen: false,

    init() {
      if (App.native.available || !window.matchMedia) return;
      mq = matchMedia(PHONE);
      const change = () => M.apply(mq.matches);
      if (mq.addEventListener) mq.addEventListener('change', change); else mq.addListener(change);
      M.apply(mq.matches, true);
    },

    /** Turn the phone layout on or off (at start-up, and when the screen turns or a DevTools device is picked). */
    apply(on: boolean, starting?: boolean) {
      if (on === M.on) return;
      M.on = on;
      document.body.classList.toggle('phone', on);
      const L = App.layout;
      if (on) {
        deskView = L.view;
        M.build();
        typing(false);
        if (IOS) { // iOS zooms the page into text under 16px when it gets the cursor; this stops that (pinching still zooms)
          const vp = document.querySelector('meta[name="viewport"]');
          if (vp && !/maximum-scale/.test(vp.getAttribute('content'))) vp.setAttribute('content', vp.getAttribute('content') + ', maximum-scale=1');
        }
        const v = App.prefs.get('phoneView', 'web');
        if (starting) { L.view = v; document.body.classList.toggle('view-web', v === 'web'); }
        else L.setView(v);
        if (v === 'print') setTimeout(fitPage, 0); // after the first layout
      } else {
        M.teardown();
        hosts().forEach((h) => h.removeAttribute('inputmode'));
        document.body.classList.remove('m-typing', 'm-sheet-open');
        if (!starting && L.view !== deskView) L.setView(deskView);
        else if (!starting) L.applySettings();
        L.setZoom(App.prefs.get('zoom', 1)); // the computer's zoom again
        App.ribbon.fit();
      }
      fitViewport();
      if (!starting && App.comments) App.comments.refresh(true); // its column beside the text, or its panel on a phone
    },

    build() {
      const app = document.getElementById('app');
      top = M.topBar();
      bar = M.formatBar();
      sheet = M.sheetEl();
      app.insertBefore(top, app.firstChild);
      objMenu = M.objectMenu();
      app.append(sheet, bar, objMenu);
      // the document's name, as the title bar shows it
      const src = document.getElementById('doc-title'), title = top.querySelector('.m-title');
      const sync = () => { title.textContent = src.textContent; title.classList.toggle('dirty', src.classList.contains('dirty')); };
      titleObs = new MutationObserver(sync);
      titleObs.observe(src, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      sync();
      // a menu or a dialog opening puts the keyboard away (on an iPhone it would cover a sheet at the bottom)
      openObs = new MutationObserver((recs) => {
        if (!M.typing) return;
        for (const r of recs) for (const n of Array.from(r.addedNodes)) {
          if (n instanceof HTMLElement && (n.classList.contains('menu') || n.classList.contains('dlg-back'))) { hideKeyboard(); return; }
        }
      });
      openObs.observe(document.getElementById('layer'), { childList: true });
      openObs.observe(document.body, { childList: true });
      App.ribbon.sync(barControls, true);
      App.ribbon.updateQat();
    },

    teardown() {
      [top, bar, sheet, objMenu].forEach((x) => x && x.remove());
      top = bar = sheet = tabsEl = body = objMenu = null;
      barControls = []; sheetControls = [];
      M.sheetOpen = false;
      tabsKey = '';
      if (titleObs) titleObs.disconnect();
      if (openObs) openObs.disconnect();
      titleObs = openObs = null;
    },

    /** Build it all again (the interface language changed). */
    rebuild() {
      if (!M.on) return;
      const open = M.sheetOpen;
      M.teardown();
      M.build();
      if (open) M.sheet(true);
    },

    /** Word's little menu over a tapped object, since a phone has no Delete key: Cut, Copy, Delete and, for a shape
     *  that holds text, Edit Text. Copy and Cut write the object itself (App.shapes.copyOut); Paste is then in the
     *  system's own menu when you hold your finger on the text. */
    objectMenu() {
      const S = App.shapes;
      const item = (label: string, run: () => void, cls?: string) => el('button', { class: cls || '', text: label, onmousedown: prevent, onclick: run });
      return el('div', { id: 'm-objmenu', role: 'toolbar', hidden: true },
        item(t('cmd.cut'), () => S.copyOut(true)),
        item(t('cmd.copy'), () => { S.copyOut(false); menuOff = S.selected; placeObjMenu(); }), // closes, as the system's menus do
        item(t('ctx.delete'), () => S.remove()),
        // the focus comes from this tap, so the keyboard comes up for the text (focusin below)
        item(t('cmd.shapeText'), () => { const sh = S.current(); if (!sh) return; shapeAt = Date.now(); S.enterText(sh, null); }, 'm-om-text'));
    },

    topBar() {
      const btn = (icon: string, label: string, run: (e: Event) => void) =>
        el('button', { class: 'm-ic', html: App.icon(icon), 'aria-label': label, title: label, onmousedown: prevent, onclick: run });
      const file = btn('mFile', t('tab.file'), () => { hideKeyboard(); App.backstage.open(); });
      const title = el('button', { class: 'm-title', onmousedown: prevent, onclick: () => { hideKeyboard(); App.backstage.open('info'); } });
      const undo = btn('undo', t('cmd.undo'), () => App.commands.exec('undo'));
      const redo = btn('redo', t('cmd.redo'), () => App.commands.exec('redo'));
      undo.dataset.qat = 'undo'; // App.ribbon.updateQat greys them out when there is nothing to undo or redo
      redo.dataset.qat = 'redo';
      const find = btn('find', t('cmd.find'), () => App.commands.exec('find'));
      const more = btn('more', t('m.more'), (e) => M.moreMenu(e.currentTarget as HTMLElement));
      return el('header', { id: 'm-top' }, file, title, undo, redo, find, more);
    },

    moreMenu(anchor: HTMLElement) {
      const it = (id: string, arg?: any, extra?: any) => App.ui.item(id, arg, extra);
      const web = App.layout.view === 'web';
      const items: MenuItem[] = [
        it('save'), it('exportPDF'), it('print'),
        { type: 'sep' },
        { label: t('m.mobileView'), icon: 'mobileView', checked: web, action: () => App.layout.setView('web') },
        { label: t('cmd.printLayout'), icon: 'printLayout', checked: !web, action: () => App.layout.setView('print') },
        it('showMarks'), it('darkMode'),
        { label: t('cmd.uiLanguage'), icon: 'globe', submenu: () => App.i18n.languages.map((l) => ({ label: l.name, checked: App.i18n.lang === l.id, action: () => App.commands.exec('uiLanguage', l.id) })) },
        { type: 'sep' },
        App.install && App.install.canInstall() ? { label: t('bs.install'), icon: 'installPhone', action: () => App.install.start() } : null,
        it('feedback'), it('about'),
      ];
      App.ui.menu(items, anchor);
    },

    formatBar() {
      const built = App.ribbon.build(BAR);
      barControls = built.list;
      const ribbon = el('button', { class: 'rbtn m-ribbon-btn', html: App.icon('mRibbon'), 'aria-label': t('m.ribbon'), title: t('m.ribbon'), onmousedown: prevent, onclick: () => M.sheet(true) });
      const kb = el('button', { class: 'rbtn m-kb', html: App.icon('kbHide'), 'aria-label': t('m.hideKb'), title: t('m.hideKb'), onmousedown: prevent, onclick: () => hideKeyboard() });
      return el('div', { id: 'm-bar', role: 'toolbar', 'aria-label': t('m.formatting') }, ribbon, el('div', { class: 'm-bar-scroll' }, ...built.nodes), kb);
    },

    sheetEl() {
      tabsEl = el('div', { class: 'm-tabs', role: 'tablist', 'aria-label': t('m.tabs') });
      const close = el('button', { class: 'm-ic m-sheet-x', html: App.icon('chevDown'), 'aria-label': t('m.hideRibbon'), title: t('m.hideRibbon'), onmousedown: prevent, onclick: () => M.sheet(false) });
      body = el('div', { class: 'm-sheet-body' });
      return el('section', { id: 'm-sheet', hidden: true, 'aria-label': t('m.ribbon') }, el('div', { class: 'm-sheet-head' }, tabsEl, close), body);
    },

    /** Open the ribbon sheet (the keyboard steps aside) or close it (back to the formatting bar). */
    sheet(open: boolean) {
      if (!M.on) return;
      M.sheetOpen = open;
      sheet.hidden = !open;
      bar.hidden = open;
      document.body.classList.toggle('m-sheet-open', open);
      if (open) {
        hideKeyboard();
        tabsKey = '';
        M.tabs();
        // the text being formatted stays in sight above the sheet
        requestAnimationFrame(() => { const r = App.sel.range(); if (r && App.layout.reveal) App.layout.reveal(r); });
      }
    },

    /** The tabs shown now: the usual ones, and contextual ones while they apply (a table, a picture, a header). */
    visibleTabs() {
      const s = App.state || ({} as EditorState);
      return App.ribbonSpec.filter((x) => !x.contextual || x.contextual(s));
    },

    /** Draw the tab row again when the tabs shown change; a contextual tab that Word opens by itself opens here too. */
    tabs() {
      if (!tabsEl) return;
      const vis = M.visibleTabs(), key = vis.map((x) => x.id).join();
      if (key === tabsKey) return;
      const fresh = vis.find((x) => x.contextual && x.autoSelect && !shownTabs.has(x.id));
      if (fresh) tab = fresh.id;
      else if (!vis.some((x) => x.id === tab)) tab = 'home';
      shownTabs = new Set(vis.map((x) => x.id));
      tabsKey = key;
      tabsEl.replaceChildren(...vis.map((x) => el('button', {
        class: 'm-tab' + (x.contextual ? ' ctx' : '') + (x.id === tab ? ' active' : ''), role: 'tab', 'aria-selected': String(x.id === tab),
        'data-tab': x.id, text: t(x.label), onmousedown: prevent, onclick: () => M.select(x.id),
      })));
      M.fill();
    },

    select(id: string) {
      tab = id;
      tabsEl.querySelectorAll('.m-tab').forEach((b: HTMLElement) => { const on = b.dataset.tab === id; b.classList.toggle('active', on); b.setAttribute('aria-selected', String(on)); });
      const cur = tabsEl.querySelector('.m-tab.active') as HTMLElement;
      if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      M.fill();
    },

    /** The active tab's groups, each under its name, with a row for the group's dialog (Font…, Paragraph…). */
    fill() {
      const spec = App.ribbonSpec.find((x) => x.id === tab) || App.ribbonSpec[0];
      sheetControls = [];
      const groups = (spec.groups as any[]).filter((g) => !SKIP_GROUPS.has(g.id)).map((g) => {
        const items = prune(g.items);
        if (!items.length) return null;
        const built = App.ribbon.build(items);
        sheetControls.push(...built.list);
        const gbody = el('div', { class: 'm-group-body' }, ...built.nodes);
        const launcher = g.launcher && App.commands.get(g.launcher);
        if (launcher) {
          gbody.appendChild(el('button', { class: 'rbtn labeled m-launch', onmousedown: prevent, onclick: () => App.commands.exec(g.launcher) },
            el('span', { class: 'rbtn-icon', html: App.icon('launcher') }), el('span', { class: 'rbtn-label', text: t(launcher.label) })));
        }
        return el('div', { class: 'm-group', 'data-group': g.id }, el('div', { class: 'm-group-label', text: t(g.label) }), gbody);
      }).filter(Boolean);
      body.replaceChildren(...groups);
      body.scrollTop = 0;
      touchUp(body);
      App.ribbon.sync(sheetControls, true);
    },
  };
  export const mobile = M;

  /** A ribbon group's items without what a phone leaves out (rows and stacks are pruned inside). */
  function prune(items: any[]): any[] {
    const out = [];
    for (let c of items) {
      if (typeof c === 'function') c = c();
      if (c.type === 'rows') {
        const rows = c.rows.map((r) => prune(typeof r === 'function' ? r() : r)).filter((r) => r.some((i) => i.type !== 'sep'));
        if (rows.length) out.push(Object.assign({}, c, { rows }));
      } else if (c.type === 'col') {
        const list = prune(c.items);
        if (list.length) out.push(Object.assign({}, c, { items: list }));
      } else if (!c.cmd || !SKIP.has(c.cmd)) out.push(c);
    }
    return out;
  }

  /** Ribbon controls made for fingers: a font or size box opens its list instead of the keyboard, and Web Layout is
   *  Word's Mobile View on a phone. */
  function touchUp(root: HTMLElement) {
    root.querySelectorAll('.rcombo').forEach((w) => {
      const input = w.querySelector('input') as HTMLInputElement, arrow = w.querySelector('.rcombo-arrow') as HTMLElement;
      if (!input || !arrow) return;
      input.readOnly = true;
      input.addEventListener('mousedown', prevent);
      input.addEventListener('click', () => arrow.click());
    });
    root.querySelectorAll('[data-cmd="webLayout"]').forEach((b) => {
      const label = b.querySelector('.rbtn-label'), icon = b.querySelector('.rbtn-icon');
      if (label) label.textContent = t('m.mobileView');
      if (icon) icon.innerHTML = App.icon('mobileView');
      b.setAttribute('aria-label', t('m.mobileView'));
    });
  }

  /* the keyboard. An iPhone shows it only when a tap itself focuses the text: never for a focus made by script, and a
     tap in text that already has the focus just shows its Paste menu. So while the keyboard is down the text is not
     focused: a command run from the bar, the ribbon or a menu focuses it for a moment (the editor does that), and it lets
     go again straight after, while paintSelection keeps the selection in sight. The next tap then focuses the text the
     way iOS expects, and the keyboard comes up; Android works the same way. A scroll instead of a tap changes nothing. */
  /** The text a touch or click landed in (the document, or a header, footer or shape being edited), if any. */
  function textHost(target: EventTarget): HTMLElement | null {
    const node = target as Node, elt = node && node.nodeType === 1 ? node as Element : node && node.parentElement;
    const host = elt && elt.closest ? elt.closest('[contenteditable="true"]') as HTMLElement : null;
    const page = document.getElementById('docroot');
    return host && page && page.contains(host) && !document.body.classList.contains('ink-mode') ? host : null;
  }
  /** A touch on a shape or its handles selects, moves or sizes the shape (shapes.ts) and puts no cursor in the text,
   *  except in the text of a shape being typed in. */
  function onShape(target: EventTarget) {
    const node = target as Node, elt = node && node.nodeType === 1 ? node as Element : node && node.parentElement;
    if (!elt || !elt.closest) return false;
    if (elt.closest('.shape-ui')) return true;
    const sh = elt.closest('.shape');
    return !!sh && !(sh.classList.contains('editing') && elt.closest('.shape-text'));
  }
  let downAt = 0; // when a finger (or a mouse or pen) last went down on the text while the keyboard was down
  let shapeAt = 0; // … or on a shape: a tap on the selected one types in it (shapes.ts), and the keyboard comes for that
  document.addEventListener('pointerdown', (e) => {
    if (!M.on || M.typing || !e.isPrimary || !textHost(e.target)) return;
    if (onShape(e.target)) { shapeAt = Date.now(); return; }
    downAt = Date.now();
    hosts().forEach((h) => h.removeAttribute('inputmode')); // the focus this tap brings may show the keyboard
  }, true);
  document.addEventListener('pointercancel', () => { // the finger scrolled instead of tapping
    if (!downAt) return;
    downAt = 0;
    if (M.on && !M.typing) typing(false);
  }, true);
  // like Word, tapping the text puts the ribbon sheet away: once the tap has focused the text (below), because an iPhone
  // drops a tap's click when the page changes under the finger; later if the tap focused nothing
  document.addEventListener('pointerup', (e) => {
    if (downAt && M.sheetOpen && textHost(e.target)) setTimeout(() => { if (M.sheetOpen && !M.typing) M.sheet(false); }, 450);
  }, true);
  document.addEventListener('focusin', (e) => {
    const host = e.target as HTMLElement;
    if (!M.on || !host.isContentEditable || !textHost(host)) return;
    const tapped = downAt && Date.now() - downAt < 3000, shapeText = shapeAt && Date.now() - shapeAt < 1500 && !!host.closest('.shape-text');
    if (tapped || shapeText) { // a tap: the keyboard comes up
      downAt = shapeAt = 0;
      typing(true);
      if (M.sheetOpen) M.sheet(false);
      return;
    }
    if (!M.typing) setTimeout(() => { if (M.on && !M.typing && document.activeElement === host) { release(); paintSelection(); } }, 0); // a script: let go again
  }, true);
  document.addEventListener('focusout', (e) => {
    if (M.on && (e.target as HTMLElement).isContentEditable) { typing(false); document.body.classList.remove('m-typing'); }
  }, true);
  // the Navigation pane covers the screen on a phone: a heading picked there closes it, so you land on the heading
  document.addEventListener('click', (e) => {
    if (M.on && (e.target as Element).closest && (e.target as Element).closest('#navpane .np-item')) setTimeout(() => App.navpane.toggle(false), 0);
  });

  /* the object menu sits above the selected object (below it when there's no room), and hides while a finger is on the
     object or the object is being typed in */
  let menuOff: HTMLElement = null; // the object whose menu was closed (Copy) until it is touched again
  function placeObjMenu() {
    if (!objMenu) return;
    const S = App.shapes, sh = S ? S.selected : null, ws = document.getElementById('workspace');
    if (menuOff && menuOff !== sh) menuOff = null;
    const r = sh && sh.isConnected ? sh.getBoundingClientRect() : null, area = ws.getBoundingClientRect();
    if (!r || S.editing === sh || sh === menuOff || document.body.classList.contains('m-obj-touch') || r.bottom < area.top || r.top > area.bottom) { objMenu.hidden = true; return; }
    (objMenu.querySelector('.m-om-text') as HTMLElement).hidden = S.noText(sh);
    objMenu.hidden = false;
    const app = document.getElementById('app').getBoundingClientRect(), w = objMenu.offsetWidth, h = objMenu.offsetHeight;
    const above = r.top - 44 - h; // room for the rotation handle
    const y = above >= area.top + 6 ? above : r.bottom + 16 + h <= area.bottom - 6 ? r.bottom + 16 : Math.max(area.top + 6, Math.min(r.top + 6, area.bottom - h - 6));
    const x = Math.max(area.left + 8, Math.min(r.left + r.width / 2 - w / 2, area.right - w - 8));
    objMenu.style.transform = `translate(${Math.round(x - app.left)}px, ${Math.round(y - app.top)}px)`;
  }
  const placeObjMenuSoon = U.rafThrottle(placeObjMenu);
  ['layout', 'change', 'zoom'].forEach((ev) => App.on(ev, () => { if (M.on) placeObjMenuSoon(); }));
  document.addEventListener('scroll', () => { if (M.on && objMenu && !objMenu.hidden) placeObjMenuSoon(); }, true);
  window.addEventListener('resize', () => { if (M.on) placeObjMenuSoon(); });
  // while a finger is on an object the menu is hidden, and it comes back a moment after the finger lifts: content that
  // appears during a tap makes iOS take the tap for a hover and drop its click (a tap on another object would fail)
  let untouchTimer: any = 0;
  document.addEventListener('touchstart', (e) => {
    const n = e.target as Element;
    if (!M.on || !n || !n.closest || !n.closest('#docroot') || !n.closest('.shape, .shape-ui')) return;
    clearTimeout(untouchTimer);
    menuOff = null;
    document.body.classList.add('m-obj-touch');
  }, { capture: true, passive: true });
  const untouch = () => {
    if (!document.body.classList.contains('m-obj-touch')) return;
    clearTimeout(untouchTimer);
    untouchTimer = setTimeout(() => { document.body.classList.remove('m-obj-touch'); placeObjMenu(); }, 400);
  };
  document.addEventListener('touchend', untouch, true);
  document.addEventListener('touchcancel', untouch, true);

  /* the bar and the sheet show the selection's formatting; the view picked on the phone is kept for it */
  App.on('selection', U.rafThrottle(() => {
    if (!M.on) return;
    if (M.typing && App.shapes && App.shapes.selected && !App.shapes.editing) hideKeyboard(); // a shape was tapped: nothing to type
    placeObjMenu();
    paintSelection();
    App.ribbon.sync(barControls);
    if (M.sheetOpen) { M.tabs(); App.ribbon.sync(sheetControls); }
  }));
  App.on('layout', () => {
    if (!M.on || App.prefs.get('phoneView', 'web') === App.layout.view) return;
    App.prefs.set('phoneView', App.layout.view);
    if (App.layout.view === 'print') requestAnimationFrame(fitPage);
  });
  App.on('lang', () => M.rebuild());
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitViewport);
    window.visualViewport.addEventListener('scroll', fitViewport);
  }
}

/* Qalam — File tab ("backstage"): New (templates), Open (recent), Info, Save, Save As, Print, Export, Close, Options, About.
 * The templates themselves are in src/templates/ (kit.ts says how to add one); New shows them by category, with search. */
namespace App {
  const U = App.util, t = App.t, el = U.el;

  const pages = ['new', 'open', 'info', 'save', 'saveAs', 'print', 'export', 'close'];
  const icons = { new: 'newDoc', open: 'open', info: 'info', save: 'save', saveAs: 'save', print: 'print', export: 'export', close: 'close', options: 'gear', about: 'help' };

  /* ---- template thumbnails ---- */
  const THUMB_H = 188, THUMB_W = 272;     // tile height; landscape pages are as wide as THUMB_W at most
  const docCache = new Map();
  /** A template's document in a language (kept: the gallery draws it again each time New opens). */
  function tplDoc(def, lang) {
    const key = def.id + ':' + lang + ':' + App.prefs.get('defPaper', 'A4');
    if (!docCache.has(key)) docCache.set(key, App.tk.doc(def, lang));
    return docCache.get(key);
  }
  /** Page size in px of document settings. */
  function pagePx(s) {
    let [w, h] = s.size === 'custom' ? [s.width, s.height] : App.layout.PAPERS[s.size] || App.layout.PAPERS.A4;
    if (s.orientation === 'landscape' ? w < h : w > h) [w, h] = [h, w];
    return [Math.round(U.ptToPx(w)), Math.round(U.ptToPx(h))];
  }
  /** Draw a template's first page into its tile, as the editor shows it (shapes and pictures included). */
  function drawThumb(thumb, d, scale) {
    const s = d.settings, [pw, ph] = pagePx(s), px = (v) => Math.round(U.ptToPx(v));
    const m = s.margins;
    const page = el('div', { class: 'tpl-page doc', dir: s.dir });
    Object.assign(page.style, { width: pw + 'px', height: ph + 'px', padding: `${px(m.top)}px ${px(m.right)}px ${px(m.bottom)}px ${px(m.left)}px`,
      transform: `scale(${scale})`, fontFamily: App.layout.fontStack(s.font || 'Arial'), fontSize: (s.fontSize || 14) + 'pt' });
    page.innerHTML = d.html.split('<div class="page-break"')[0]; // the first page (a tile has no pagination)
    const hf = (html, top) => {
      if (!html) return;
      const box = el('div', { class: 'tpl-hf doc', dir: s.dir, html });
      Object.assign(box.style, { left: px(m.left) + 'px', right: px(m.right) + 'px', [top ? 'top' : 'bottom']: px(top ? s.headerDist || 36 : s.footerDist || 36) + 'px' });
      page.appendChild(box);
    };
    hf(d.header, true);
    hf(d.footer, false);
    page.querySelectorAll('.shape').forEach((sh) => { try { App.shapes.render(sh); } catch (e) { /* a broken shape doesn't stop the gallery */ } });
    thumb.textContent = '';
    thumb.appendChild(page);
  }

  const BS = {
    page: 'new',
    open(page?) {
      UIclose();
      const root = document.getElementById('backstage');
      root.hidden = false;
      document.body.classList.add('backstage-open');
      this.show(page || (App.history.isDirty() || !App.files.isPristine() ? 'info' : 'new'));
    },
    close() {
      document.getElementById('backstage').hidden = true;
      document.body.classList.remove('backstage-open');
      App.editor.focus();
    },
    isOpen: () => !document.getElementById('backstage').hidden,

    show(page) {
      if (page === 'save') { this.close(); App.files.save(); return; }
      if (page === 'close') { this.close(); App.files.close(); return; }
      this.page = page;
      const root = document.getElementById('backstage');
      root.innerHTML = '';
      const nav = el('nav', { class: 'bs-nav' });
      nav.appendChild(el('button', { class: 'bs-back', html: App.icon('back'), 'aria-label': t('bs.back'), onclick: () => this.close() }));
      const item = (p) => el('button', { class: 'bs-item' + (p === page ? ' active' : ''), onclick: () => this.show(p) }, el('span', { html: App.icon(icons[p]) }), el('span', { text: t('bs.' + p) }));
      pages.forEach((p) => nav.appendChild(item(p)));
      nav.appendChild(el('div', { class: 'bs-spacer' }));
      if (App.install && App.install.canInstall()) {
        const mobile = App.install.mobile; // a phone or tablet: the app goes on the home screen (ui/install.ts)
        const b = el('button', { class: 'bs-item', onclick: () => { this.close(); App.install.start(); } }, el('span', { html: App.icon(mobile ? 'installPhone' : 'install') }), el('span', { text: t('bs.install') }));
        b.title = t(mobile ? 'bs.installTipMobile' : 'bs.installTip');
        nav.appendChild(b);
      }
      nav.appendChild(item('options'));
      nav.appendChild(item('about'));
      const main = el('main', { class: 'bs-main' });
      root.append(nav, main);
      (this['page_' + page] || this.page_new).call(this, main);
    },

    heading(main, key) { main.appendChild(el('h1', { class: 'bs-h1', text: t(key) })); },

    /** A template's tile: its first page drawn small (when it scrolls into view) and its name. */
    tplTile(def, lang, io) {
      const name = def.id === 'blank' ? t('bs.blank') : App.tk.T(def.name);
      const thumb = el('div', { class: 'tpl-thumb' });
      const tile = el('button', { class: 'tpl', title: name, 'aria-label': name, onclick: () => { this.close(); App.tk.open(def); } },
        thumb, el('div', { class: 'tpl-name', text: name }));
      const d = tplDoc(def, lang), [pw, ph] = pagePx(d.settings);
      const H = Math.min(THUMB_H, (THUMB_W * ph) / pw);
      thumb.style.width = Math.round((H * pw) / ph) + 'px';
      thumb.style.height = Math.round(H) + 'px';
      (thumb as any)._draw = () => drawThumb(thumb, d, H / ph);
      if (io) io.observe(thumb); else (thumb as any)._draw();
      (tile as any)._find = (name + ' ' + App.tk.T(def.name) + ' ' + (def.name as any).en + ' ' + (def.tags || '')).toLowerCase();
      return tile;
    },

    page_new(main) {
      this.heading(main, 'bs.new');
      const lang = App.i18n.lang;
      const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const draw = (e.target as any)._draw;
        if (draw) { (e.target as any)._draw = null; draw(); }
      }), { root: main, rootMargin: '600px 0px' }) : null;
      const search = el('input', { class: 'inp tpl-search', type: 'search', placeholder: t('bs.searchTpl'), 'aria-label': t('bs.searchTpl') }) as HTMLInputElement;
      const chips = el('div', { class: 'tpl-chips', role: 'navigation' });
      const bar = el('div', { class: 'tpl-bar' }, search, chips);
      const none = el('div', { class: 'muted tpl-none', hidden: true });
      main.append(bar, none);
      const sections = [];
      App.templateCats.forEach((cat) => {
        const defs = App.templates.filter((d) => d.cat === cat.id && App.tk.shown(d, lang));
        if (!defs.length) return;
        const label = cat[lang] || cat.en;
        const head = el('h2', { class: 'bs-h2 tpl-cat', text: label });
        const grid = el('div', { class: 'tpl-grid' });
        defs.forEach((d) => grid.appendChild(this.tplTile(d, lang, io)));
        const sec = el('section', { class: 'tpl-sec' }, head, grid);
        (sec as any)._cat = (label + ' ' + cat.en).toLowerCase();
        main.appendChild(sec);
        sections.push(sec);
        chips.appendChild(el('button', { class: 'tpl-chip', text: label, onclick: () => { search.value = ''; filter(); main.scrollTo({ top: sec.offsetTop - bar.offsetHeight - 8, behavior: 'smooth' }); } }));
      });
      const filter = () => {
        const q = search.value.trim().toLowerCase();
        let shown = 0;
        sections.forEach((sec) => {
          const catHit = q && sec._cat.includes(q);
          let n = 0;
          sec.querySelectorAll('.tpl').forEach((tile) => { const on = !q || catHit || tile._find.includes(q); tile.hidden = !on; if (on) n++; });
          sec.hidden = !n;
          shown += n;
        });
        none.hidden = !!shown;
        none.textContent = shown ? '' : t('bs.noTpl', { q: search.value.trim() });
        if (io) sections.forEach((sec) => sec.querySelectorAll('.tpl-thumb').forEach((th) => { if (th._draw && !sec.hidden) { io.unobserve(th); io.observe(th); } }));
      };
      search.addEventListener('input', filter);
    },

    async page_open(main) {
      this.heading(main, 'bs.open');
      main.appendChild(el('div', { class: 'bs-row' },
        el('button', { class: 'bs-big', onclick: () => { this.close(); App.files.open(); } }, el('span', { html: App.icon('open') }), el('span', { text: t('bs.browse') })),
        el('div', { class: 'muted', text: t('bs.browseHint') })));
      main.appendChild(el('h2', { class: 'bs-h2', text: t('bs.recent') }));
      const list = el('div', { class: 'recent' });
      main.appendChild(list);
      const items = await App.files.recent();
      if (!items.length) { list.appendChild(el('div', { class: 'muted', text: t('bs.noRecent') })); return; }
      const fmtDate = (ms) => new Date(ms).toLocaleString(App.i18n.lang === 'ar' ? 'ar-u-nu-latn' : App.i18n.lang, { dateStyle: 'medium', timeStyle: 'short' });
      items.forEach((it) => list.appendChild(el('button', { class: 'recent-item', onclick: async () => { this.close(); await App.files.openRecent(it); } },
        el('span', { class: 'ri-icon', html: App.icon((App.formats.get(it.format) || {}).icon || 'docx') }),
        el('span', { class: 'ri-text' }, el('span', { class: 'ri-title', text: it.title || it.fileName }), el('span', { class: 'ri-sub', text: (it.path || it.fileName || '') })),
        el('span', { class: 'ri-date', text: fmtDate(it.time) }))));
    },

    page_info(main) {
      this.heading(main, 'bs.info');
      const s = App.stats(App.editor.text(), null);
      const fmt = (ms) => new Date(ms).toLocaleString(App.i18n.lang === 'ar' ? 'ar-u-nu-latn' : App.i18n.lang, { dateStyle: 'medium', timeStyle: 'short' });
      const author = el('input', { class: 'inp', value: App.prefs.get('author', ''), onchange: (e) => App.prefs.set('author', e.target.value) });
      const row = (k, v) => el('tr', {}, el('th', { text: t(k) }), el('td', {}, v));
      main.appendChild(el('div', { class: 'info-card' },
        el('div', { class: 'info-doc' }, el('span', { html: App.icon('docx') }), el('div', {}, el('div', { class: 'info-name', text: App.files.displayName() }), el('div', { class: 'muted', text: App.doc.path || App.doc.fileName || t('info.notSaved') }))),
        el('h2', { class: 'bs-h2', text: t('info.props') }),
        el('table', { class: 'props' }, el('tbody', {},
          row('info.title', App.doc.docTitle || App.files.displayName()),
          row('info.author', author),
          row('info.pages', String(App.layout.pages)),
          row('info.words', String(s.words)),
          row('info.created', fmt(App.doc.created)),
          row('info.modified', fmt(Date.now()))))));
    },

    formatCards(main, onPick) {
      const grid = el('div', { class: 'fmt-grid' });
      App.formats.list.filter((f) => f.save || f.exportOnly).forEach((f) => grid.appendChild(el('button', { class: 'fmt-card', onclick: () => onPick(f.id) },
        el('span', { class: 'fmt-icon', html: App.icon(f.icon) }), el('span', { class: 'fmt-text' }, el('b', { text: t(f.label) }), el('span', { class: 'muted', text: t(f.desc) })))));
      main.appendChild(grid);
    },

    page_saveAs(main) {
      this.heading(main, 'bs.saveAs');
      main.appendChild(el('p', { class: 'muted', text: t('bs.saveAsHint') }));
      this.formatCards(main, (id) => { this.close(); App.files.saveAs(id); });
    },

    page_export(main) {
      this.heading(main, 'bs.export');
      this.formatCards(main, (id) => { this.close(); App.files.saveAs(id); });
    },

    page_print(main) {
      this.heading(main, 'bs.print');
      const s = App.doc.settings;
      main.appendChild(el('div', { class: 'bs-row' },
        el('button', { class: 'bs-big primary', onclick: () => { this.close(); setTimeout(() => App.layout.print(), 50); } }, el('span', { html: App.icon('print') }), el('span', { text: t('bs.print') })),
        el('div', {}, el('div', { text: t('bs.printHint') }), el('div', { class: 'muted', text: t('bs.pages', { n: App.layout.pages }) + ' · ' + (s.size === 'custom' ? t('paper.custom') : s.size) + ' · ' + t('orient.' + s.orientation) }))));
      main.appendChild(el('div', { class: 'bs-row' },
        el('button', { class: 'btn', onclick: () => { this.close(); App.commands.exec('pageSetup'); } }, t('cmd.pageSetup')),
        el('button', { class: 'btn', onclick: () => { this.close(); App.commands.exec('exportPDF'); } }, t('cmd.exportPDF'))));
    },

    page_options(main) {
      this.heading(main, 'bs.options');
      const sel = (key, def, opts, onchange?) => {
        const s = App.ui.select(opts, App.prefs.get(key, def));
        s.addEventListener('change', () => { App.prefs.set(key, isNaN(+s.value) || s.value === '' ? s.value : +s.value); if (onchange) onchange(s.value); });
        return s;
      };
      const fonts = App.format.getFonts().map((f) => ({ value: f.name, label: f.name }));
      const row = (label, ctl) => el('div', { class: 'opt-row' }, el('label', { text: t(label) }), ctl);
      main.append(
        el('h2', { class: 'bs-h2', text: t('opt.general') }),
        row('opt.lang', sel('lang', App.i18n.lang, App.i18n.languages.map((l) => ({ value: l.id, label: l.name })), (v) => { App.i18n.lang = null; App.i18n.setLang(v); })),
        row('opt.theme', sel('theme', 'light', [{ value: 'light', label: t('opt.light') }, { value: 'dark', label: t('opt.dark') }])),
        ...(App.native.glass ? [row('opt.look', sel('look', 'classic', [{ value: 'classic', label: t('opt.lookClassic') }, { value: 'glass', label: t('opt.lookGlass') }]))] : []),
        row('opt.units', sel('units', 'cm', [{ value: 'cm', label: t('opt.cm') }, { value: 'in', label: t('opt.in') }], () => { App.ribbon.render(); App.layout.drawRuler(); })),
        row('opt.miniToolbar', sel('miniToolbar', true, [{ value: 'true', label: t('opt.on') }, { value: 'false', label: t('opt.off') }], (v) => App.prefs.set('miniToolbar', v === 'true'))),
        row('opt.author', el('input', { class: 'inp', value: App.prefs.get('author', ''), placeholder: App.user.name(), onchange: (e) => { App.prefs.set('author', e.target.value.trim()); App.emit('user'); } })),
        row('opt.initials', el('input', { class: 'inp', value: App.prefs.get('initials', ''), placeholder: App.user.initials(), maxlength: '6', onchange: (e) => { App.prefs.set('initials', e.target.value.trim()); App.emit('user'); } })),
        row('opt.autosave', sel('autosave', true, [{ value: 'true', label: t('opt.on') }, { value: 'false', label: t('opt.off') }].map((o) => o), (v) => App.prefs.set('autosave', v === 'true'))),
        el('h2', { class: 'bs-h2', text: t('opt.newDocs') }),
        row('opt.dir', sel('defDir', App.i18n.dir(), [{ value: 'rtl', label: t('ps.dirRtl') }, { value: 'ltr', label: t('ps.dirLtr') }])),
        row('opt.font', sel('defFont', 'Arial', fonts)),
        row('opt.size', sel('defSize', App.i18n.lang === 'ar' ? 14 : 11, App.format.SIZES.map((v) => ({ value: v, label: String(v) })))),
        row('opt.paper', sel('defPaper', 'A4', Object.keys(App.layout.PAPERS).map((k) => ({ value: k, label: k })))));
    },

    page_about(main) {
      this.heading(main, 'bs.about');
      main.appendChild(el('div', { class: 'about big' }, el('div', { class: 'about-logo' }), el('h2', { text: t('app.name') }), el('div', { class: 'muted', text: t('about.version', { v: App.version }) }), el('p', { text: t('about.text') }),
        el('button', { class: 'btn', onclick: () => { this.close(); App.commands.exec('shortcuts'); } }, t('cmd.shortcuts'))));
    },
  };
  export const backstage = BS;
  function UIclose() { if (App.ui) App.ui.closeAll(); }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && BS.isOpen() && !document.querySelector('.dlg-back')) { e.preventDefault(); BS.close(); } });
  App.on('lang', () => { if (BS.isOpen()) BS.show(BS.page); });
  App.commands.register('fileMenu', { label: 'tab.file', run: () => BS.open() });
}

/* Qalam — File tab ("backstage"): New (templates), Open (recent), Info, Save, Save As, Print, Export, Close, Options, About.
 * Add a template: App.templates.push({ id, label: 'tpl.x', html: { ar: '...', en: '...', de: '...' }, settings: {...} })
 * (a language without its own text gets the English one). */
namespace App {
  const U = App.util, t = App.t, el = U.el;

  export const templates = [
    { id: 'blank', label: 'bs.blank', html: { ar: '<p><br></p>', en: '<p><br></p>', de: '<p><br></p>' } },
    {
      id: 'letter', label: 'tpl.letter',
      html: {
        ar: '<p style="text-align:left">التاريخ: ١٤ / ١١ / ٢٠٢٦</p><p><b>السيد/ ............................ المحترم</b></p><p>السلام عليكم ورحمة الله وبركاته،</p><p style="text-align:center"><b>الموضوع: ............................</b></p><p>تحية طيبة وبعد،</p><p>يسرّني أن أتقدم إليكم بهذه الرسالة بخصوص ............................ واكتب هنا نص الرسالة بالتفصيل.</p><p>وتفضلوا بقبول فائق الاحترام والتقدير،</p><p><br></p><p style="text-align:left"><b>الاسم: ......................</b></p><p style="text-align:left">التوقيع: ......................</p>',
        en: '<p style="text-align:right">November 14, 2026</p><p><b>Mr./Ms. ............................</b></p><p>Dear ............................,</p><p style="text-align:center"><b>Subject: ............................</b></p><p>I am writing to you regarding ............................ Write the body of your letter here.</p><p>Yours sincerely,</p><p><br></p><p><b>Name: ......................</b></p><p>Signature: ......................</p>',
        de: '<p style="text-align:right">14. November 2026</p><p><b>Frau/Herrn ............................</b></p><p style="text-align:center"><b>Betreff: ............................</b></p><p>Sehr geehrte Damen und Herren,</p><p>ich wende mich mit diesem Schreiben an Sie bezüglich ............................ Schreiben Sie hier den Text Ihres Briefes.</p><p>Mit freundlichen Grüßen</p><p><br></p><p><b>Name: ......................</b></p><p>Unterschrift: ......................</p>',
      },
    },
    {
      id: 'report', label: 'tpl.report',
      html: {
        ar: '<p class="st-title">عنوان التقرير</p><p class="st-subtitle">عنوان فرعي — اسم الجهة أو الكاتب</p><h1>المقدمة</h1><p>اكتب هنا مقدمة التقرير وأهدافه الرئيسية.</p><h1>النتائج</h1><ul><li>النتيجة الأولى</li><li>النتيجة الثانية</li><li>النتيجة الثالثة</li></ul><table class="tbl-grid tbl-header"><tbody><tr><td><p>البند</p></td><td><p>القيمة</p></td><td><p>ملاحظات</p></td></tr><tr><td><p>البند الأول</p></td><td><p>١٠٠</p></td><td><p><br></p></td></tr><tr><td><p>البند الثاني</p></td><td><p>٢٥٠</p></td><td><p><br></p></td></tr></tbody></table><h1>الخلاصة</h1><p>اكتب هنا خلاصة التقرير والتوصيات.</p>',
        en: '<p class="st-title">Report Title</p><p class="st-subtitle">Subtitle — organization or author</p><h1>Introduction</h1><p>Describe the purpose and main goals of the report here.</p><h1>Findings</h1><ul><li>First finding</li><li>Second finding</li><li>Third finding</li></ul><table class="tbl-grid tbl-header"><tbody><tr><td><p>Item</p></td><td><p>Value</p></td><td><p>Notes</p></td></tr><tr><td><p>First item</p></td><td><p>100</p></td><td><p><br></p></td></tr><tr><td><p>Second item</p></td><td><p>250</p></td><td><p><br></p></td></tr></tbody></table><h1>Conclusion</h1><p>Summarize the report and recommendations here.</p>',
        de: '<p class="st-title">Titel des Berichts</p><p class="st-subtitle">Untertitel – Organisation oder Verfasser</p><h1>Einleitung</h1><p>Beschreiben Sie hier den Zweck und die wichtigsten Ziele des Berichts.</p><h1>Ergebnisse</h1><ul><li>Erstes Ergebnis</li><li>Zweites Ergebnis</li><li>Drittes Ergebnis</li></ul><table class="tbl-grid tbl-header"><tbody><tr><td><p>Position</p></td><td><p>Wert</p></td><td><p>Anmerkungen</p></td></tr><tr><td><p>Erste Position</p></td><td><p>100</p></td><td><p><br></p></td></tr><tr><td><p>Zweite Position</p></td><td><p>250</p></td><td><p><br></p></td></tr></tbody></table><h1>Fazit</h1><p>Fassen Sie hier den Bericht und die Empfehlungen zusammen.</p>',
      },
      footer: '<p style="text-align:center"><span class="fld-page" contenteditable="false">1</span></p>',
    },
    {
      id: 'cv', label: 'tpl.cv',
      html: {
        ar: '<p class="st-title">الاسم الكامل</p><p class="st-subtitle">المسمى الوظيفي · البريد الإلكتروني · رقم الجوال · المدينة</p><h1>نبذة مختصرة</h1><p>اكتب فقرة قصيرة تلخص خبراتك وأهدافك المهنية.</p><h1>الخبرات العملية</h1><h3>المسمى الوظيفي — اسم الشركة (٢٠٢٢ - الآن)</h3><ul><li>إنجاز أو مسؤولية رئيسية</li><li>إنجاز أو مسؤولية رئيسية</li></ul><h1>التعليم</h1><p><b>الدرجة العلمية</b> — اسم الجامعة (سنة التخرج)</p><h1>المهارات</h1><ul><li>مهارة</li><li>مهارة</li><li>مهارة</li></ul>',
        en: '<p class="st-title">Full Name</p><p class="st-subtitle">Job Title · Email · Phone · City</p><h1>Summary</h1><p>Write a short paragraph summarizing your experience and goals.</p><h1>Experience</h1><h3>Job Title — Company (2022 – Present)</h3><ul><li>Key achievement or responsibility</li><li>Key achievement or responsibility</li></ul><h1>Education</h1><p><b>Degree</b> — University (Graduation year)</p><h1>Skills</h1><ul><li>Skill</li><li>Skill</li><li>Skill</li></ul>',
        de: '<p class="st-title">Vor- und Nachname</p><p class="st-subtitle">Berufsbezeichnung · E-Mail · Telefon · Ort</p><h1>Kurzprofil</h1><p>Fassen Sie in einem kurzen Absatz Ihre Erfahrung und Ihre beruflichen Ziele zusammen.</p><h1>Berufserfahrung</h1><h3>Berufsbezeichnung – Unternehmen (2022 – heute)</h3><ul><li>Wichtiger Erfolg oder wichtige Aufgabe</li><li>Wichtiger Erfolg oder wichtige Aufgabe</li></ul><h1>Ausbildung</h1><p><b>Abschluss</b> – Hochschule (Abschlussjahr)</p><h1>Kenntnisse und Fähigkeiten</h1><ul><li>Fähigkeit</li><li>Fähigkeit</li><li>Fähigkeit</li></ul>',
      },
    },
  ];

  const pages = ['new', 'open', 'info', 'save', 'saveAs', 'print', 'export', 'close'];
  const icons = { new: 'newDoc', open: 'open', info: 'info', save: 'save', saveAs: 'save', print: 'print', export: 'export', close: 'close', options: 'gear', about: 'help' };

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
        const b = el('button', { class: 'bs-item', onclick: () => { this.close(); App.install.prompt(); } }, el('span', { html: App.icon('install') }), el('span', { text: t('bs.install') }));
        b.title = t('bs.installTip');
        nav.appendChild(b);
      }
      nav.appendChild(item('options'));
      nav.appendChild(item('about'));
      const main = el('main', { class: 'bs-main' });
      root.append(nav, main);
      (this['page_' + page] || this.page_new).call(this, main);
    },

    heading(main, key) { main.appendChild(el('h1', { class: 'bs-h1', text: t(key) })); },

    tplTile(tpl) {
      const lang = tpl.html[App.i18n.lang] ? App.i18n.lang : 'en';
      const dir = lang === 'ar' ? 'rtl' : 'ltr';
      const prev = el('div', { class: 'tpl-page doc', dir, html: tpl.html[lang] });
      prev.style.fontFamily = App.layout.fontStack(App.prefs.get('defFont', 'Arial'));
      return el('button', { class: 'tpl', onclick: () => {
        this.close();
        App.files.newDoc({ id: tpl.id, html: tpl.html[lang], footer: tpl.footer || '', settings: { dir } });
      } }, el('div', { class: 'tpl-thumb' }, prev), el('div', { class: 'tpl-name', text: t(tpl.label) }));
    },

    page_new(main) {
      this.heading(main, 'bs.new');
      const grid = el('div', { class: 'tpl-grid' });
      App.templates.forEach((tp) => grid.appendChild(this.tplTile(tp)));
      main.appendChild(grid);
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
          row('info.title', App.files.displayName()),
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
      // the Claude assistant: the person's own Anthropic API key (kept on this device) and the model
      const keyInput = el('input', { type: 'password', class: 'inp', value: App.claude.key(), placeholder: 'sk-ant-…', autocomplete: 'off', spellcheck: 'false', dir: 'ltr',
        onchange: () => { App.claude.setKey(keyInput.value); keyRemove.hidden = !App.claude.key(); } });
      const keyRemove = el('button', { class: 'btn', text: t('opt.claudeRemove'), onclick: () => { keyInput.value = ''; App.claude.setKey(''); keyRemove.hidden = true; } });
      keyRemove.hidden = !App.claude.key();
      main.append(
        el('h2', { class: 'bs-h2', text: t('opt.general') }),
        row('opt.lang', sel('lang', App.i18n.lang, App.i18n.languages.map((l) => ({ value: l.id, label: l.name })), (v) => { App.i18n.lang = null; App.i18n.setLang(v); })),
        row('opt.theme', sel('theme', 'light', [{ value: 'light', label: t('opt.light') }, { value: 'dark', label: t('opt.dark') }])),
        ...(App.native.glass ? [row('opt.look', sel('look', 'classic', [{ value: 'classic', label: t('opt.lookClassic') }, { value: 'glass', label: t('opt.lookGlass') }]))] : []),
        row('opt.units', sel('units', 'cm', [{ value: 'cm', label: t('opt.cm') }, { value: 'in', label: t('opt.in') }], () => { App.ribbon.render(); App.layout.drawRuler(); })),
        row('opt.author', el('input', { class: 'inp', value: App.prefs.get('author', ''), placeholder: App.user.name(), onchange: (e) => { App.prefs.set('author', e.target.value.trim()); App.emit('user'); } })),
        row('opt.initials', el('input', { class: 'inp', value: App.prefs.get('initials', ''), placeholder: App.user.initials(), maxlength: '6', onchange: (e) => { App.prefs.set('initials', e.target.value.trim()); App.emit('user'); } })),
        row('opt.autosave', sel('autosave', true, [{ value: 'true', label: t('opt.on') }, { value: 'false', label: t('opt.off') }].map((o) => o), (v) => App.prefs.set('autosave', v === 'true'))),
        el('h2', { class: 'bs-h2', text: t('opt.newDocs') }),
        row('opt.dir', sel('defDir', App.i18n.dir(), [{ value: 'rtl', label: t('ps.dirRtl') }, { value: 'ltr', label: t('ps.dirLtr') }])),
        row('opt.font', sel('defFont', 'Arial', fonts)),
        row('opt.size', sel('defSize', App.i18n.lang === 'ar' ? 14 : 11, App.format.SIZES.map((v) => ({ value: v, label: String(v) })))),
        row('opt.paper', sel('defPaper', 'A4', Object.keys(App.layout.PAPERS).map((k) => ({ value: k, label: k })))),
        el('h2', { class: 'bs-h2', text: t('opt.claude') }),
        row('opt.claudeKey', el('div', { class: 'opt-key' }, keyInput, keyRemove)),
        row('opt.claudeModel', sel('claudeModel', App.claude.MODELS[0].id, App.claude.MODELS.map((m) => ({ value: m.id, label: t(m.desc) })))),
        el('p', { class: 'muted opt-note' }, t('ai.privacy') + ' ', el('a', { href: 'https://console.anthropic.com/settings/keys', target: '_blank', rel: 'noopener noreferrer', text: t('ai.setup.get') })));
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

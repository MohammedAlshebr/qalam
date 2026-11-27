/* Qalam — tables of contents, as in Word (References › Table of Contents).
 * A table of contents is a block in the document, <div class="toc" contenteditable="false" data-toc="…">, usually after a
 * title in the TOC Heading style (.st-tocheading). Its settings are saved (data-toc: levels, page numbers, right-aligned
 * numbers, tab leader); its entries are not: they are built here from the headings (Heading 1–3 by default, numbered ones
 * with their numbers; a heading marked data-notoc — Add Text › Do Not Show — is left out) and the pages they are on, and
 * kept up to date as the document changes (layout.paginate calls build before the pages are laid out and pages after).
 * An entry is a paragraph with a right tab stop and its leader (tabstops.ts) before the page number; Ctrl/⌘+click goes to
 * the heading. Word files keep it as a TOC field in a Table of Contents content control (io/docx.ts). */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  /** cap: a table of figures, of this caption label's captions (lab: with their labels and numbers, Word's \\c, else \\a). */
  export interface TocOpts { levels: number; pages: boolean; right: boolean; leader: '' | 'dot' | 'hyphen' | 'underscore'; cap?: string; lab?: boolean }
  const DEF: TocOpts = { levels: 3, pages: true, right: true, leader: 'dot', cap: '', lab: true };
  const LEADERS = ['', 'dot', 'hyphen', 'underscore'];
  /** Titles of the built-in tables, in the document's language (Automatic Table 1 and 2). */
  const TITLES = { ar: ['المحتويات', 'جدول المحتويات'], en: ['Contents', 'Table of Contents'], de: ['Inhalt', 'Inhaltsverzeichnis'] };
  const target = new WeakMap<Element, HTMLElement>(); // an entry → its heading
  const keys = new WeakMap<Element, string>();         // a table → what its entries were built from

  const T = {
    DEF,
    parse(attr: string | null): TocOpts {
      const o: TocOpts = Object.assign({}, DEF);
      (attr || '').trim().split(/\s+/).forEach((kv) => {
        const [k, v] = kv.split(':');
        if (k === 'levels' && +v >= 1 && +v <= 6) o.levels = Math.floor(+v);
        else if (k === 'pages') o.pages = v !== '0';
        else if (k === 'right') o.right = v !== '0';
        else if (k === 'leader' && LEADERS.includes(v || '')) o.leader = (v || '') as TocOpts['leader'];
        else if (k === 'cap') { try { o.cap = decodeURIComponent(v || '').slice(0, 40); } catch (e) { o.cap = ''; } }
        else if (k === 'lab') o.lab = v !== '0';
      });
      return o;
    },
    serialize: (o: TocOpts) => `levels:${o.levels} pages:${o.pages ? 1 : 0} right:${o.right ? 1 : 0} leader:${o.leader || ''}` + (o.cap ? ` cap:${encodeURIComponent(o.cap)} lab:${o.lab === false ? 0 : 1}` : ''),
    valid: (attr: string | null) => !!attr && /^(\s*((levels|pages|right|leader|lab):\w*|cap:[^\s"<>]*))+\s*$/.test(attr),
    optsOf: (toc: Element) => T.parse(toc.getAttribute('data-toc')),
    isFigures: (toc: Element) => !!T.optsOf(toc).cap,
    /** The tables of contents and tables of figures in the document. */
    all(): HTMLElement[] { return Array.from(E().el.querySelectorAll(':scope > .toc')) as HTMLElement[]; },
    /** The tables of contents (not the tables of figures). */
    blocks(): HTMLElement[] { return T.all().filter((x) => !T.isFigures(x)); },
    /** The tables of figures. */
    figs(): HTMLElement[] { return T.all().filter((x) => T.isFigures(x)); },
    headingOf: (entry: Element) => target.get(entry) || null,

    /** The headings a table lists, in order, with their numbers (numbered headings) and their text. */
    headings(levels: number) {
      const ed = E().el;
      const nums = App.format.headingNumbers(ed);
      const out: { h: HTMLElement; level: number; text: string }[] = [];
      ed.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h: HTMLElement) => {
        const level = +h.tagName.charAt(1);
        if (level > levels || h.hasAttribute('data-notoc') || h.closest('.toc, .q-endnotes, .shape')) return;
        const c = h.cloneNode(true) as HTMLElement;
        c.querySelectorAll('sup.note-ref, del, [data-hidden], .q-mark').forEach((n) => n.remove());
        c.querySelectorAll('br').forEach((n) => n.replaceWith(' '));
        const text = (c.textContent || '').replace(/[\s​]+/g, ' ').trim();
        if (!text) return;
        const num = nums.get(h);
        out.push({ h, level, text: num ? num + ' ' + text : text });
      });
      return out;
    },
    /** The captions a table of figures lists: their text with their labels and numbers (lab), or without. */
    figures(label: string, lab: boolean) {
      const C = App.captions;
      return C.captions(label).map((b) => { const p = C.captionParts(b); return { h: b, level: 1, text: lab ? p.all : p.text }; }).filter((x) => x.text);
    },

    /** Before the pages are laid out: each table's entries, built again when its headings or settings changed (the page
     *  numbers stay those of the last layout until pages sets them). */
    build() {
      const L = App.layout, web = L.view === 'web';
      T.all().forEach((toc) => {
        const o = T.optsOf(toc), list = o.cap ? T.figures(o.cap, o.lab !== false) : T.headings(o.levels);
        const cw = L.g ? U.round(U.pxToPt(web ? E().el.clientWidth : L.g.CW), 2) : 451.3;
        const key = [T.serialize(o), web, cw, App.doc.settings.dir, list.map((x) => x.level + ':' + x.text).join('\u0001')].join('|');
        if (keys.get(toc) === key && toc.firstChild) { list.forEach((x, i) => { const e = toc.children[i]; if (e) target.set(e, x.h); }); return; }
        keys.set(toc, key);
        toc.innerHTML = '';
        if (!list.length) { toc.appendChild(U.el('p', { class: 'toc-none', text: t(o.cap ? 'tof.none' : 'toc.none') })); return; }
        const pages = o.pages && !web; // Web Layout: no page numbers (Word's \z), the entries are the links
        list.forEach((x) => {
          const e = U.el('p', { class: 'toc-e toc-' + x.level, 'data-level': String(x.level) });
          if (pages && o.right) e.setAttribute('data-tabs', `right:${cw}${o.leader ? ':' + o.leader : ''}`);
          e.appendChild(U.el('span', { class: 'toc-t', text: x.text }));
          if (pages) {
            e.appendChild(document.createTextNode(o.right ? '\t' : ' '));
            e.appendChild(U.el('span', { class: 'toc-pg', text: '0' }));
          }
          target.set(e, x.h);
          toc.appendChild(e);
        });
      });
    },
    /** After the pages are laid out: each entry's page number. Returns whether a table changed height (the pages are then
     *  laid out once more). */
    pages(): boolean {
      const L = App.layout;
      if (L.view === 'web' || !L.g) return false;
      const tocs = T.all();
      if (!tocs.length) return false;
      const fr = document.getElementById('flow').getBoundingClientRect(), z = L.zoom || 1;
      let grew = false;
      tocs.forEach((toc) => {
        const before = toc.offsetHeight;
        let changed = false;
        toc.querySelectorAll('.toc-e').forEach((e) => {
          const pg = e.querySelector('.toc-pg'), h = target.get(e);
          if (!pg || !h || !h.isConnected) return;
          const r = document.createRange();
          r.selectNodeContents(h);
          const first = Array.from(r.getClientRects()).find((x) => x.height > 0) || h.getBoundingClientRect(); // its first line
          const n = L.pageLabel(U.clamp(Math.floor((first.top + first.height / 2 - fr.top) / z / L.g.STEP), 0, L.pages - 1)); // as the page shows its number (sections.ts)
          if (pg.textContent !== n) { pg.textContent = n; changed = true; }
        });
        if (changed && App.tabStops) App.tabStops.layout(toc);
        if (toc.offsetHeight !== before) grew = true;
      });
      return grew;
    },

    /* ---------------- commands ---------------- */
    /** A built-in table (Automatic Table 1 or 2): put at the caret, or the one already there replaced, as in Word. */
    insert(kind: 1 | 2, opts?: TocOpts) {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      const lang = App.i18n.textLang(App.doc.settings.dir === 'ltr' ? 'ltr' : 'rtl');
      const title = (TITLES[lang] || TITLES.en)[kind === 2 ? 1 : 0];
      const data = T.serialize(opts || DEF);
      const old = T.blocks()[0];
      ed.change(() => {
        if (old) {
          old.setAttribute('data-toc', data);
          const prev = old.previousElementSibling;
          if (prev && prev.classList.contains('st-tocheading')) prev.textContent = title;
          else old.before(U.el('p', { class: 'st-tocheading', text: title }));
          return;
        }
        const r = Sel.range();
        if (r) { r.collapse(true); Sel.select(r); }
        const frag = document.createDocumentFragment();
        frag.append(U.el('p', { class: 'st-tocheading', text: title }), U.el('div', { class: 'toc', contenteditable: 'false', 'data-toc': data }));
        ed.insertFragment(frag);
      });
      const toc = T.blocks()[0];
      if (toc) App.layout.scrollToElement(toc.previousElementSibling || toc, false);
    },
    /** Remove Table of Contents: the table and its title. */
    remove() {
      const tocs = T.blocks();
      if (!tocs.length) return;
      E().change(() => tocs.forEach((toc) => {
        const prev = toc.previousElementSibling;
        if (prev && prev.classList.contains('st-tocheading')) prev.remove();
        toc.remove();
      }));
    },
    /** Update Table: the entries and their pages are worked out again now (they also follow every change). */
    update() {
      const tocs = T.blocks();
      if (!tocs.length) { App.ui.toast(t('toc.missing')); return; }
      tocs.forEach((toc) => keys.delete(toc));
      App.layout.paginate();
      App.ui.toast(t('toc.updated'));
    },
    /** Ctrl/⌘+click on an entry: to its heading. */
    go(entry: Element) {
      const h = target.get(entry);
      if (h && h.isConnected) App.layout.scrollToElement(h);
    },
    /** Add Text: the selected paragraphs into the table at a level (a heading style), or out of it (0). */
    addText(level: number) {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      ed.change(() => {
        if (level) App.format.setStyle('h' + Math.min(4, level));
        Sel.blocks().forEach((b) => {
          if (level) b.removeAttribute('data-notoc');
          else if (/^H[1-6]$/.test(b.tagName)) b.setAttribute('data-notoc', '1');
        });
      });
    },
    /** The level Add Text shows checked for the current paragraph (0: not in the table). */
    level() {
      const b = App.state && App.state.block;
      return b && /^H[1-6]$/.test(b.tagName) && !b.hasAttribute('data-notoc') ? +b.tagName.charAt(1) : 0;
    },

    /** Custom Table of Contents: page numbers, their alignment and leader, and how many levels. */
    dialog() {
      const UI = App.ui, el = U.el;
      const cur = T.blocks()[0];
      const o = cur ? T.optsOf(cur) : Object.assign({}, DEF);
      const check = (label: string, on: boolean) => { const c = el('input', { type: 'checkbox' }); c.checked = on; return { c, row: el('label', { class: 'chk' }, c, el('span', { text: label })) }; };
      const pages = check(t('toc.showPages'), o.pages), right = check(t('toc.rightAlign'), o.right);
      const leader = UI.select([{ value: '', label: t('tabs.none') }, { value: 'dot', label: '.......' }, { value: 'hyphen', label: '-------' }, { value: 'underscore', label: '_______' }], o.leader);
      const levels = UI.select([1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) })), String(o.levels));
      const preview = el('div', { class: 'toc-preview doc' });
      const read = (): TocOpts => ({ levels: +levels.value, pages: pages.c.checked, right: right.c.checked, leader: (leader.value || '') as TocOpts['leader'] });
      const draw = () => {
        const v = read();
        right.c.disabled = !v.pages;
        leader.disabled = !v.pages || !v.right;
        preview.innerHTML = '';
        preview.setAttribute('dir', App.doc.settings.dir || 'rtl');
        [1, 2, 3].filter((n) => n <= v.levels).forEach((n, i) => {
          const row = el('div', { class: 'toc-pv-row toc-pv-' + n }, el('span', { text: t('style.h' + n) }));
          if (v.pages) {
            if (v.right) row.appendChild(el('span', { class: 'toc-pv-fill' + (v.leader ? ' ' + v.leader : '') }));
            row.appendChild(el('span', { text: String(1 + i * 2) }));
          }
          preview.appendChild(row);
        });
      };
      [pages.c, right.c].forEach((c) => c.addEventListener('change', draw));
      [leader, levels].forEach((s) => s.addEventListener('change', draw));
      draw();
      const body = el('div', { class: 'form toc-dlg' },
        el('div', { class: 'fs-title', text: t('toc.preview') }), preview,
        pages.row, right.row,
        el('div', { class: 'grid2' }, UI.field(t('toc.leader'), leader), UI.field(t('toc.levels'), levels)));
      UI.dialog({
        title: t('toc.dlgTitle'), width: 420, body,
        buttons: [{
          label: t('dlg.ok'), primary: true, action: () => {
            const v = read(), toc = T.blocks()[0];
            setTimeout(() => {
              if (toc) E().change(() => toc.setAttribute('data-toc', T.serialize(v)), { focus: false });
              else T.insert(1, v);
            }, 0);
          },
        }, { label: t('dlg.cancel'), cancel: true }],
      });
    },

    /* ---------------- tables of figures (References › Captions) ---------------- */
    /** Insert Table of Figures: a table of one label's captions at the caret (no title, as in Word). */
    insertFigures(o: TocOpts) {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText || !o.cap) return;
      let made: HTMLElement = null;
      ed.change(() => {
        const r = Sel.range();
        if (r) { r.collapse(true); Sel.select(r); }
        made = U.el('div', { class: 'toc', contenteditable: 'false', 'data-toc': T.serialize(o) });
        const frag = document.createDocumentFragment();
        frag.appendChild(made);
        ed.insertFragment(frag);
      });
      if (made && made.isConnected) App.layout.scrollToElement(made, false);
    },
    /** Update Table (Captions group): the tables of figures worked out again now (they also follow every change). */
    updateFigures() {
      const figs = T.figs();
      if (!figs.length) { App.ui.toast(t('tof.missing')); return; }
      figs.forEach((toc) => keys.delete(toc));
      App.layout.paginate();
      App.ui.toast(t('tof.updated'));
    },
    /** The Table of Figures dialog: the caption label, with labels and numbers or not, page numbers and their leader. */
    figuresDialog() {
      const UI = App.ui, el = U.el, C = App.captions;
      const labels = C.labels();
      const used = labels.find((l) => C.seqs(l).length) || labels[0];
      const o: TocOpts = Object.assign({}, DEF, { cap: used, lab: true });
      const check = (label: string, on: boolean) => { const c = el('input', { type: 'checkbox' }); c.checked = on; return { c, row: el('label', { class: 'chk' }, c, el('span', { text: label })) }; };
      const pages = check(t('toc.showPages'), o.pages), right = check(t('toc.rightAlign'), o.right), lab = check(t('tof.withLabel'), true);
      const leader = UI.select([{ value: '', label: t('tabs.none') }, { value: 'dot', label: '.......' }, { value: 'hyphen', label: '-------' }, { value: 'underscore', label: '_______' }], o.leader);
      const label = UI.select(labels.map((l) => ({ value: l, label: l })), o.cap);
      const preview = el('div', { class: 'toc-preview doc' });
      const read = (): TocOpts => Object.assign({}, DEF, { pages: pages.c.checked, right: right.c.checked, leader: (leader.value || '') as TocOpts['leader'], cap: label.value, lab: lab.c.checked });
      const draw = () => {
        const v = read();
        right.c.disabled = !v.pages;
        leader.disabled = !v.pages || !v.right;
        preview.innerHTML = '';
        preview.setAttribute('dir', App.doc.settings.dir || 'rtl');
        const list = T.figures(v.cap, v.lab).slice(0, 4);
        const rows = list.length ? list.map((x) => x.text) : [1, 2, 3].map((n) => (v.lab ? v.cap + ' ' + n + ': ' : '') + t('tof.sample'));
        rows.forEach((txt, i) => {
          const row = el('div', { class: 'toc-pv-row' }, el('span', { class: 'toc-pv-t', text: txt }));
          if (v.pages) {
            if (v.right) row.appendChild(el('span', { class: 'toc-pv-fill' + (v.leader ? ' ' + v.leader : '') }));
            row.appendChild(el('span', { text: String(1 + i * 2) }));
          }
          preview.appendChild(row);
        });
      };
      [pages.c, right.c, lab.c].forEach((c) => c.addEventListener('change', draw));
      [leader, label].forEach((s) => s.addEventListener('change', draw));
      draw();
      const body = el('div', { class: 'form toc-dlg' },
        el('div', { class: 'fs-title', text: t('toc.preview') }), preview,
        pages.row, right.row, UI.field(t('toc.leader'), leader),
        el('div', { class: 'grid2' }, UI.field(t('tof.label'), label), el('div', { class: 'tof-lab' }, lab.row)));
      UI.dialog({
        title: t('tof.title'), width: 440, body,
        buttons: [{ label: t('dlg.ok'), primary: true, action: () => { const v = read(); setTimeout(() => T.insertFigures(v), 0); } }, { label: t('dlg.cancel'), cancel: true }],
      });
    },

    /* ---------------- saving ---------------- */
    /** The entries are not part of the document (cleanHTML: undo steps, files): they are built again. */
    strip(root: Element) { root.querySelectorAll('.toc').forEach((toc) => { toc.innerHTML = ''; }); },
    /** For a file other programs read (Save as Web Page): the tables with their entries as now shown. */
    fillHTML(html: string) {
      const live = T.all();
      if (!live.length || !/class="toc"/.test(html)) return html;
      const tp = document.createElement('template');
      tp.innerHTML = html;
      tp.content.querySelectorAll('.toc').forEach((toc, i) => {
        if (!live[i]) return;
        const c = live[i].cloneNode(true) as HTMLElement;
        if (App.tabStops) App.tabStops.unwrap(c);
        toc.innerHTML = c.innerHTML;
      });
      const d = document.createElement('div');
      d.appendChild(tp.content);
      return d.innerHTML;
    },
  };
  export const toc = T;

  const inBody = (s: EditorState) => !s.hf && !s.note && !s.shapeText;
  App.commands.registerAll({
    tableOfContents: { label: 'cmd.tableOfContents', tip: 'tip.tableOfContents', icon: 'toc', run: () => T.insert(1), enabled: inBody },
    insertToc: { label: 'cmd.tableOfContents', icon: 'toc', run: (kind) => T.insert(kind === 2 ? 2 : 1), enabled: inBody },
    tocDialog: { label: 'toc.custom', icon: 'toc', run: () => T.dialog(), enabled: inBody },
    removeToc: { label: 'toc.remove', icon: 'trash', run: () => T.remove(), enabled: () => T.blocks().length > 0 },
    updateToc: { label: 'cmd.updateToc', tip: 'tip.updateToc', icon: 'tocUpdate', run: () => T.update() },
    tocAddText: { label: 'cmd.tocAddText', tip: 'tip.tocAddText', icon: 'tocAddText', run: (lvl) => T.addText(+lvl || 0), enabled: inBody },
    tableOfFigures: { label: 'cmd.tableOfFigures', tip: 'tip.tableOfFigures', icon: 'tableOfFigures', run: () => T.figuresDialog(), enabled: inBody },
    updateTof: { label: 'cmd.updateTof', tip: 'tip.updateTof', icon: 'tocUpdate', run: () => T.updateFigures() },
  });
}

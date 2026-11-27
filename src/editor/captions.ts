/* Qalam — captions and cross-references, as in Word (References › Captions: Insert Caption, Insert Table of Figures,
 * Update Table, Cross-reference).
 * A caption is a paragraph in the Caption style that starts with its label and number:
 *   <p class="st-caption">Figure <span class="fld-seq" contenteditable="false" data-seq="Figure">1</span>: text</p>
 * The number is Word's SEQ field: the numbers of each label are counted here in document order (data-fmt: their format,
 * 1, 2, 3 by default; data-chap: chapter numbers, the number of the last Heading data-chap before the caption and a
 * separator, data-sep, the count starting again at each such heading).
 * A cross-reference is <span class="fld-ref" contenteditable="false" data-ref="_Ref…" data-show="…" [data-link="1"]>,
 * Word's REF, PAGEREF or NOTEREF field: what it shows (data-show) of the element with that id — a caption, a heading
 * or a note's mark — kept up to date as the document changes (layout.paginate: page numbers after the layout).
 * A table of figures is a table of contents of one label's captions (toc.ts). Word files: io/docx.ts. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  /** A label's numbering: format, chapter level (0: no chapter numbers) and the separator after the chapter number. */
  export interface CapNum { fmt: string; chap: number; sep: string }
  export interface CapItem { el: HTMLElement; table: boolean }

  /** The built-in labels (Figure, Table, Equation), in the document's language. */
  const LABELS = { ar: ['شكل', 'جدول', 'معادلة'], en: ['Figure', 'Table', 'Equation'], de: ['Abbildung', 'Tabelle', 'Formel'] };
  const TABLE_LABELS = ['جدول', 'Table', 'Tabelle'];
  /** What fields show in the document's language: Word's words for above and below, and its error results. */
  const WORDS = {
    ar: { above: 'أعلاه', below: 'أدناه', missing: 'خطأ! لم يتم العثور على مصدر المرجع.', noChap: 'خطأ! لا يوجد نص بالنمط المحدد في المستند.' },
    en: { above: 'above', below: 'below', missing: 'Error! Reference source not found.', noChap: 'Error! No text of specified style in document.' },
    de: { above: 'oben', below: 'unten', missing: 'Fehler! Verweisquelle konnte nicht gefunden werden.', noChap: 'Fehler! Kein Text mit angegebener Formatvorlage im Dokument.' },
  };
  const SEPS = { hyphen: '-', period: '.', colon: ':', emDash: '—', enDash: '–' };
  const FORMATS = ['decimal', 'lower-alpha', 'upper-alpha', 'lower-roman', 'upper-roman', 'arabic-indic', 'arabic-alpha', 'arabic-abjad'];
  /** What a cross-reference can show: the entire caption, its label and number, its text (or a heading's), the page,
   *  above or below, a heading's number (relative, no context, full context) or a note's (as text, or formatted). */
  const SHOWS = ['caption', 'labnum', 'text', 'page', 'pos', 'num', 'numn', 'numw', 'numf'];
  const ID_RE = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/; // what Word takes as a bookmark name
  const HEADS = 'h1,h2,h3,h4,h5,h6';
  const lang = () => App.i18n.textLang(App.doc.settings && App.doc.settings.dir === 'ltr' ? 'ltr' : 'rtl');
  const words = () => WORDS[lang()] || WORDS.en;
  const numPrefs: Record<string, CapNum> = {}; // numbering chosen in the Numbering dialog for labels without captions yet

  /** The text a cross-reference shows of some content: without note marks, deleted or hidden text, pictures. */
  function plain(n: Node) {
    const d = document.createElement('div');
    d.appendChild(n.nodeType === 11 ? n : n.cloneNode(true));
    d.querySelectorAll('sup.note-ref, del, [data-hidden], .q-mark, .shape').forEach((x) => x.remove());
    d.querySelectorAll('br').forEach((x) => x.replaceWith(' '));
    return (d.textContent || '').replace(/[\s​]+/g, ' ').trim();
  }
  const isHeading = (el: Element) => /^H[1-6]$/.test(el.tagName);

  const C = {
    FORMATS, SEPS, SHOWS, ID_RE,
    words,
    builtIn: (): string[] => (LABELS[lang()] || LABELS.en).slice(),
    isTableLabel: (l: string) => TABLE_LABELS.includes(l),
    /** The label tables get (Table, in the document's language). */
    tableLabel: () => C.builtIn()[1],
    /** Labels for the Label lists: the built-in ones, the user's own (New Label), others the document uses. */
    labels(): string[] {
      const out = C.builtIn();
      const add = (l) => { if (l && !out.includes(l)) out.push(l); };
      (App.prefs.get('capLabels', []) as string[]).forEach(add);
      C.seqs().forEach((s) => add(s.getAttribute('data-seq')));
      return out;
    },
    /** The caption numbers in the document, in order (of one label). */
    seqs(label?: string): HTMLElement[] {
      const all = (Array.from(E().el.querySelectorAll('span.fld-seq')) as HTMLElement[]).filter((s) => !s.closest('.q-endnotes, .toc'));
      return label == null ? all : all.filter((s) => s.getAttribute('data-seq') === label);
    },
    /** The cross-references in the document, in order. */
    refs(): HTMLElement[] { return (Array.from(E().el.querySelectorAll('span.fld-ref')) as HTMLElement[]).filter((r) => !r.closest('.q-endnotes')); },
    blockOf: (n: Element) => n.closest('p,h1,h2,h3,h4,h5,h6,li,td,th') as HTMLElement,
    /** The captions of a label: each paragraph with one of its numbers (its first), in order. */
    captions(label: string): HTMLElement[] {
      const out: HTMLElement[] = [];
      C.seqs(label).forEach((s) => { const b = C.blockOf(s); if (b && !out.includes(b)) out.push(b); });
      return out;
    },

    /* ---------------- numbering ---------------- */
    numOf(seq: Element): CapNum {
      const fmt = seq.getAttribute('data-fmt'), chap = +seq.getAttribute('data-chap') || 0, sep = seq.getAttribute('data-sep');
      return { fmt: FORMATS.includes(fmt) ? fmt : 'decimal', chap: chap >= 1 && chap <= 6 ? Math.floor(chap) : 0, sep: SEPS[sep] ? sep : 'hyphen' };
    },
    setNum(seq: HTMLElement, n: CapNum) {
      if (n.fmt && n.fmt !== 'decimal') seq.setAttribute('data-fmt', n.fmt); else seq.removeAttribute('data-fmt');
      if (n.chap) seq.setAttribute('data-chap', String(n.chap)); else seq.removeAttribute('data-chap');
      if (n.chap && n.sep !== 'hyphen') seq.setAttribute('data-sep', n.sep); else seq.removeAttribute('data-sep');
    },
    /** A label's numbering: its last caption's, else the one chosen for it, else 1, 2, 3. */
    numbering(label: string): CapNum {
      const last = C.seqs(label).pop();
      return last ? C.numOf(last) : numPrefs[label] || { fmt: 'decimal', chap: 0, sep: 'hyphen' };
    },
    /** A chapter number as Word's STYLEREF n \s shows it: the number of the heading (0 when it has none). */
    chapterOf(h: Element | null, parts?: Map<Element, { parts: string[] }>) {
      if (!h) return words().noChap;
      const p = (parts || App.format.headingParts(E().el)).get(h);
      return p ? p.parts.join('.') : '0';
    },
    /** Number the captions: each label counted on (from 1 again after each chapter heading, with chapter numbers).
     *  Returns whether a number changed. */
    number(): boolean {
      const ed = E().el;
      if (!ed.querySelector('span.fld-seq')) return false;
      const fmtNum = App.notes.fmtNum;
      let parts = null;
      const count = new Map<string, number>(), mark = new Map<string, number>();
      const seen = [0, 0, 0, 0, 0, 0, 0]; // headings so far at each level or above
      const last: Element[] = [];          // the last heading of each level
      let changed = false;
      ed.querySelectorAll(HEADS + ',span.fld-seq').forEach((n) => {
        if (n.closest('.q-endnotes, .toc')) return;
        if (n.tagName !== 'SPAN') { const lv = +n.tagName.charAt(1); for (let k = lv; k <= 6; k++) seen[k]++; last[lv] = n; return; }
        const label = n.getAttribute('data-seq') || '', o = C.numOf(n);
        let c = count.get(label) || 0;
        if (o.chap && mark.get(label) !== seen[o.chap]) { c = 0; mark.set(label, seen[o.chap]); } // a new chapter (Word's \s)
        count.set(label, ++c);
        let txt = fmtNum(c, o.fmt);
        if (o.chap) {
          if (!parts && last[o.chap]) parts = App.format.headingParts(ed);
          txt = C.chapterOf(last[o.chap] || null, parts) + SEPS[o.sep] + txt;
        }
        if (n.textContent !== txt) { n.textContent = txt; changed = true; }
      });
      return changed;
    },
    /** The number a new caption of a label would get before or after a node (the Insert Caption dialog's preview). */
    preview(label: string, n: CapNum, at: Node | null, after: boolean) {
      const ed = E().el;
      let c = 0, mk = -1, h: Element = null;
      const seen = [0, 0, 0, 0, 0, 0, 0];
      for (const x of Array.from(ed.querySelectorAll(HEADS + ',span.fld-seq'))) {
        if (x.closest('.q-endnotes, .toc')) continue;
        if (at && at !== x) {
          const pos = at.compareDocumentPosition(x);
          const inside = !!(pos & Node.DOCUMENT_POSITION_CONTAINED_BY);
          if (pos & Node.DOCUMENT_POSITION_FOLLOWING && !(after && inside)) break; // past the caption's place
        }
        if (x.tagName !== 'SPAN') { const lv = +x.tagName.charAt(1); for (let k = lv; k <= 6; k++) seen[k]++; if (lv === n.chap) h = x; continue; }
        if (x.getAttribute('data-seq') !== label) continue;
        if (n.chap && mk !== seen[n.chap]) { c = 0; mk = seen[n.chap]; }
        c++;
      }
      if (n.chap && mk !== seen[n.chap]) c = 0;
      const num = App.notes.fmtNum(c + 1, n.fmt);
      return n.chap ? C.chapterOf(h) + SEPS[n.sep] + num : num;
    },

    /* ---------------- what cross-references show ---------------- */
    /** A cross-reference's target: the element in the document with its id. */
    target(ref: Element): HTMLElement | null {
      const id = ref.getAttribute('data-ref');
      const tg = id ? document.getElementById(id) : null;
      return tg && E().el.contains(tg) && !tg.closest('.q-endnotes') ? tg : null;
    },
    /** A caption's text: all of it, its label and number (up to the end of its number), its text after them. */
    captionParts(block: HTMLElement) {
      const all = plain(block);
      const seq = block.querySelector('span.fld-seq');
      if (!seq) return { all, labnum: all, text: all };
      const r = document.createRange();
      r.setStart(block, 0);
      r.setEndAfter(seq);
      const labnum = plain(r.cloneContents());
      r.setStartAfter(seq);
      r.setEnd(block, block.childNodes.length);
      return { all, labnum, text: plain(r.cloneContents()).replace(/^[\s:.\-–—،؛]+/, '') };
    },
    headingText: (h: Element) => plain(h),
    /** The page an element starts on (its first line), from the last layout. */
    pageOf(el: Element) {
      const L = App.layout;
      if (!L.g || L.view === 'web') return 1;
      const fr = document.getElementById('flow').getBoundingClientRect(), z = L.zoom || 1;
      const r = document.createRange();
      r.selectNodeContents(el);
      const first = Array.from(r.getClientRects()).find((x) => x.height > 0) || el.getBoundingClientRect();
      return U.clamp(Math.floor((first.top + first.height / 2 - fr.top) / z / L.g.STEP) + 1, 1, L.pages || 1);
    },
    /** What a cross-reference shows now (null for a page number: that comes after the layout). rel: the number of the
     *  numbered heading before it (a heading number in relative context leaves out the levels they share). */
    refText(ref: Element, rel?: string[] | null, parts?: Map<Element, { parts: string[] }>): string | null {
      const show = ref.getAttribute('data-show') || 'text';
      const tg = C.target(ref);
      if (!tg) return words().missing;
      if (show === 'pos') return tg.compareDocumentPosition(ref) & Node.DOCUMENT_POSITION_FOLLOWING ? words().above : words().below;
      if (show === 'page') return null;
      if (tg.matches('sup.note-ref')) return App.notes ? App.notes.markOf(tg) : tg.textContent;
      if (isHeading(tg)) {
        if (show !== 'num' && show !== 'numn' && show !== 'numw') return C.headingText(tg);
        const p = (parts || App.format.headingParts(E().el)).get(tg);
        if (!p) return '0';
        if (show === 'numw') return p.parts.join('.');
        if (show === 'numn') return p.parts[p.parts.length - 1];
        let j = 0;
        while (rel && j < p.parts.length - 1 && rel[j] === p.parts[j]) j++;
        return p.parts.slice(j).join('.');
      }
      const cp = C.captionParts(tg);
      return show === 'labnum' ? cp.labnum : show === 'text' ? cp.text : cp.all;
    },
    /** Before the layout: the caption numbers, and what the cross-references show (their page numbers stay those of
     *  the last layout until pages sets them). Returns whether something changed. */
    update(): boolean {
      const ed = E().el;
      if (!ed.querySelector('span.fld-seq, span.fld-ref')) return false;
      let changed = C.number();
      if (!ed.querySelector('span.fld-ref')) return changed;
      const parts = App.format.headingParts(ed);
      let rel: string[] = null; // the number of the last numbered heading so far
      ed.querySelectorAll(HEADS + ',span.fld-ref').forEach((n) => {
        if (n.closest('.q-endnotes')) return;
        if (n.tagName !== 'SPAN') { const p = parts.get(n); if (p) rel = p.parts; return; }
        const txt = C.refText(n, rel, parts);
        if (txt != null && n.textContent !== txt) { n.textContent = txt; changed = true; }
      });
      return changed;
    },
    /** After the layout: the page numbers cross-references show. Returns whether one changed (the pages are then laid
     *  out once more). */
    pages(): boolean {
      const L = App.layout;
      if (L.view === 'web' || !L.g) return false;
      let changed = false;
      C.refs().forEach((ref) => {
        if (ref.getAttribute('data-show') !== 'page') return;
        const tg = C.target(ref);
        const txt = tg ? App.layout.pageLabel(C.pageOf(tg) - 1) : words().missing; // as the page shows its number
        if (ref.textContent !== txt) { ref.textContent = txt; changed = true; }
      });
      return changed;
    },
    /** Ctrl/⌘+click on a cross-reference inserted as a hyperlink: to what it refers to. */
    follow(ref: Element) {
      const tg = C.target(ref);
      if (!tg) return;
      const b = tg.matches('sup.note-ref') ? C.blockOf(tg) || tg : tg;
      App.layout.scrollToElement(b);
    },
    newId() {
      let id: string;
      do id = '_Ref' + (100000000 + Math.floor(Math.random() * 900000000)); while (document.getElementById(id));
      return id;
    },
    /** Two elements with one id (a paragraph split in two, a paste): the later one gives it up. */
    fixIds(root: Element) {
      const els = root.querySelectorAll('[id]');
      if (els.length < 2) return;
      const seen = new Set<string>();
      els.forEach((e) => { if (seen.has(e.id)) e.removeAttribute('id'); else seen.add(e.id); });
    },
    /** Pasted content keeps no id the document already has: what a cross-reference points to stays where it was. */
    dedupe(frag: DocumentFragment) {
      frag.querySelectorAll('[id]').forEach((e) => { if (document.getElementById(e.id)) e.removeAttribute('id'); });
      return frag;
    },

    /* ---------------- Insert Caption ---------------- */
    /** What a caption goes with: the selected picture or shape, or the table the caret is in. */
    item(): CapItem | null {
      const ed = E();
      const sh = App.shapes && App.shapes.selected;
      if (sh && sh.isConnected && ed.el.contains(sh) && !sh.closest('.q-endnotes')) return { el: sh, table: false };
      const r = Sel.range();
      const tbl = r && Sel.closest(r.startContainer, 'table');
      if (tbl && ed.el.contains(tbl) && !tbl.closest('.q-endnotes')) return { el: tbl as HTMLElement, table: true };
      return null;
    },
    /** The block a caption goes before or after for an item: a table itself; a picture's paragraph (a cell's own text
     *  becomes a paragraph first); a list as a whole. */
    hostOf(it: CapItem): HTMLElement {
      if (it.table) return it.el;
      const b = it.el.closest('p,h1,h2,h3,h4,h5,h6,li,td,th,pre,blockquote') as HTMLElement;
      if (!b || !E().el.contains(b)) return null;
      if (b.tagName === 'TD' || b.tagName === 'TH') {
        const p = document.createElement('p');
        while (b.firstChild) p.appendChild(b.firstChild);
        b.appendChild(p);
        return p;
      }
      if (b.tagName === 'LI') {
        let l = b.closest('ul,ol') as HTMLElement;
        for (let up = l && l.parentElement && l.parentElement.closest('ul,ol') as HTMLElement; up && E().el.contains(up); up = up.parentElement && up.parentElement.closest('ul,ol') as HTMLElement) l = up;
        return l;
      }
      return b;
    },
    /** Insert Caption: a caption paragraph above or below the item (else after the current paragraph, or in place of
     *  an empty one), the caret at its end. */
    insert(o: { label: string; text: string; pos: 'above' | 'below'; noLabel: boolean; num: CapNum; item: CapItem | null }) {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return null;
      let made: HTMLElement = null;
      ed.change(() => {
        const p = U.el('p', { class: 'st-caption' });
        if (!o.noLabel) p.appendChild(document.createTextNode(o.label + ' '));
        const seq = U.el('span', { class: 'fld-seq', contenteditable: 'false', 'data-seq': o.label, text: '1' });
        C.setNum(seq, o.num);
        p.appendChild(seq);
        if (o.text) p.appendChild(document.createTextNode(o.text));
        const it = o.item && o.item.el.isConnected ? o.item : null;
        const host = it ? C.hostOf(it) : null;
        if (host) {
          // the caption lines up with what it is for: centred under a centred picture or table, as in Word
          const centred = it.table ? host.style.marginLeft === 'auto' || host.style.marginInlineStart === 'auto' : getComputedStyle(host).textAlign === 'center';
          if (centred) p.style.textAlign = 'center';
          if (host.getAttribute('dir')) p.setAttribute('dir', host.getAttribute('dir'));
          if (o.pos === 'above') host.before(p); else host.after(p);
          if (!it.table && App.shapes) App.shapes.deselect();
        } else {
          const r = Sel.range();
          let b = r ? Sel.blockOf(r.startContainer, r.startOffset) : null;
          if (b && !ed.el.contains(b)) b = null;
          if (b && b.tagName === 'LI') b = C.hostOf({ el: b, table: false });
          if (b && b.tagName === 'P' && ed.isEmptyBlock(b) && !b.className) { // an empty paragraph becomes the caption
            if (b.getAttribute('dir')) p.setAttribute('dir', b.getAttribute('dir'));
            if (b.style.textAlign) p.style.textAlign = b.style.textAlign;
            b.replaceWith(p);
          } else if (b) b.after(p);
          else ed.el.appendChild(p);
        }
        made = p;
        Sel.caret(p, p.childNodes.length);
      });
      return made;
    },

    /** The Caption dialog: the caption as it will read (its label and number, then what is typed), the label, the
     *  position above or below the selected item, Exclude label; New Label, Delete Label, Numbering. */
    dialog() {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      const UI = App.ui, el = U.el;
      const item = C.item();
      const custom = () => (App.prefs.get('capLabels', []) as string[]).slice();
      let labels = C.labels();
      const last = App.prefs.get('capLabel', '') as string;
      let label = item && item.table ? C.tableLabel() : last && labels.includes(last) && !(item && C.isTableLabel(last)) ? last : labels[0];
      const labelSel = el('select', { class: 'inp' }) as HTMLSelectElement;
      const fillLabels = () => {
        labelSel.innerHTML = '';
        labels.forEach((l) => { const op = el('option', { value: l, text: l }); if (l === label) op.selected = true; labelSel.appendChild(op); });
      };
      fillLabels();
      const posSel = UI.select([{ value: 'above', label: t('cap.above') }, { value: 'below', label: t('cap.below') }], C.isTableLabel(label) ? 'above' : 'below') as HTMLSelectElement;
      posSel.disabled = !item;
      const excl = el('input', { type: 'checkbox' }) as HTMLInputElement;
      const prefix = el('span', { class: 'cap-prefix' });
      const text = el('input', { type: 'text', class: 'cap-text', 'aria-label': t('cap.caption') }) as HTMLInputElement;
      const box = el('div', { class: 'inp cap-box', dir: App.doc.settings.dir || 'rtl' }, prefix, text);
      box.addEventListener('mousedown', (e) => { if (e.target !== text) { e.preventDefault(); text.focus(); } });
      const draw = () => {
        const n = C.numbering(label);
        const at = item ? item.el : (() => { const r = Sel.range(); return r ? Sel.blockOf(r.startContainer, r.startOffset) : null; })();
        const num = C.preview(label, n, at, !item || posSel.value === 'below');
        prefix.textContent = (excl.checked ? '' : label + ' ') + num;
        delBtn.disabled = !custom().includes(label);
      };
      const newBtn = el('button', { class: 'btn', text: t('cap.newLabel') });
      const delBtn = el('button', { class: 'btn', text: t('cap.delLabel') }) as HTMLButtonElement;
      const numBtn = el('button', { class: 'btn', text: t('cap.numbering') });
      labelSel.addEventListener('change', () => {
        label = labelSel.value;
        if (item) posSel.value = C.isTableLabel(label) ? 'above' : 'below';
        draw();
      });
      [posSel, excl].forEach((x) => x.addEventListener('change', draw));
      newBtn.addEventListener('click', () => C.labelDialog((l) => {
        const own = custom();
        if (!own.includes(l) && !C.builtIn().includes(l)) { own.push(l); App.prefs.set('capLabels', own); }
        labels = C.labels();
        if (!labels.includes(l)) labels.push(l);
        label = l;
        fillLabels();
        draw();
      }));
      delBtn.addEventListener('click', () => {
        App.prefs.set('capLabels', custom().filter((l) => l !== label));
        labels = C.labels();
        label = labels[0];
        fillLabels();
        draw();
      });
      numBtn.addEventListener('click', () => C.numberingDialog(label, draw));
      draw();
      const body = el('div', { class: 'form cap-dlg' },
        UI.field(t('cap.caption'), box),
        el('div', { class: 'fs-title', text: t('cap.options') }),
        el('div', { class: 'grid2' }, UI.field(t('cap.label'), labelSel), UI.field(t('cap.position'), posSel)),
        el('label', { class: 'chk' }, excl, el('span', { text: t('cap.exclude') })),
        el('div', { class: 'cap-btns' }, newBtn, delBtn, numBtn));
      UI.dialog({
        title: t('cap.title'), width: 440, body,
        buttons: [{
          label: t('dlg.ok'), primary: true, action: () => {
            const o = { label, text: text.value, pos: (posSel.value === 'above' ? 'above' : 'below') as 'above' | 'below', noLabel: excl.checked, num: C.numbering(label), item };
            App.prefs.set('capLabel', label);
            setTimeout(() => C.insert(o), 0);
          },
        }, { label: t('dlg.cancel'), cancel: true }],
      });
    },
    /** New Label: the name of a label of one's own (kept for every document, as Word keeps them). */
    labelDialog(done: (label: string) => void) {
      const UI = App.ui, el = U.el;
      const inp = el('input', { type: 'text', class: 'inp', maxlength: '40' }) as HTMLInputElement;
      UI.dialog({
        title: t('cap.newLabelTitle'), width: 340, restoreFocus: false,
        body: el('div', { class: 'form' }, UI.field(t('cap.label'), inp)),
        buttons: [{
          label: t('dlg.ok'), primary: true, action: () => {
            const l = inp.value.replace(/\s+/g, ' ').trim().slice(0, 40);
            if (!l) return false;
            done(l);
            return true;
          },
        }, { label: t('dlg.cancel'), cancel: true }],
      });
    },
    /** Caption Numbering: a label's number format and chapter numbers (its captions in the document change too). */
    numberingDialog(label: string, done?: () => void) {
      const UI = App.ui, el = U.el, fmtNum = App.notes.fmtNum;
      const cur = C.numbering(label);
      const fmt = UI.select(FORMATS.map((f) => ({ value: f, label: [1, 2, 3].map((n) => fmtNum(n, f)).join(', ') + ', …' })), cur.fmt) as HTMLSelectElement;
      const chap = el('input', { type: 'checkbox' }) as HTMLInputElement;
      chap.checked = !!cur.chap;
      const level = UI.select([1, 2, 3, 4].map((n) => ({ value: String(n), label: t('style.h' + n) })), String(cur.chap || 1)) as HTMLSelectElement;
      const sep = UI.select(Object.keys(SEPS).map((k) => ({ value: k, label: SEPS[k] + ' ' + t('cap.sep.' + k) })), cur.sep) as HTMLSelectElement;
      const ex = el('div', { class: 'cap-example', dir: App.doc.settings.dir || 'rtl' });
      const read = (): CapNum => ({ fmt: fmt.value, chap: chap.checked ? +level.value : 0, sep: sep.value });
      const draw = () => {
        const n = read();
        level.disabled = sep.disabled = !n.chap;
        const one = (k: number) => label + ' ' + (n.chap ? '1' + SEPS[n.sep] : '') + fmtNum(k, n.fmt);
        ex.textContent = one(1) + (lang() === 'ar' ? '، ' : ', ') + one(2);
      };
      [fmt, level, sep, chap].forEach((x) => x.addEventListener('change', draw));
      draw();
      const body = el('div', { class: 'form cap-num' },
        UI.field(t('cap.format'), fmt),
        el('label', { class: 'chk' }, chap, el('span', { text: t('cap.chapter') })),
        el('div', { class: 'grid2' }, UI.field(t('cap.chapStyle'), level), UI.field(t('cap.separator'), sep)),
        el('div', { class: 'fs-title', text: t('cap.examples') }), ex);
      UI.dialog({
        title: t('cap.numTitle'), width: 380, restoreFocus: false, body,
        buttons: [{
          label: t('dlg.ok'), primary: true, action: () => {
            const n = read();
            numPrefs[label] = n;
            const list = C.seqs(label);
            if (list.length) E().change(() => list.forEach((s) => C.setNum(s, n)), { focus: false });
            if (n.chap && !E().el.querySelector(`h${n.chap}[data-hnum]`)) App.ui.toast(t('cap.chapWarn'), 5000);
            if (done) done();
          },
        }, { label: t('dlg.cancel'), cancel: true }],
      });
    },

    /* ---------------- Cross-reference ---------------- */
    /** The things a reference type lists: headings, footnotes, endnotes or one label's captions. */
    targets(type: string): { el: HTMLElement; text: string }[] {
      const ed = E().el;
      if (type === 'heading') {
        const parts = App.format.headingParts(ed);
        return (Array.from(ed.querySelectorAll(HEADS)) as HTMLElement[]).filter((h) => !h.closest('.toc, .q-endnotes, .shape') && C.headingText(h)).map((h) => {
          const p = parts.get(h), lv = +h.tagName.charAt(1);
          return { el: h, text: ' '.repeat((lv - 1) * 3) + (p ? p.parts.join('.') + ' ' : '') + C.headingText(h) };
        });
      }
      if (type === 'foot' || type === 'end') {
        return App.notes ? App.notes.refs(type).map((r) => { const s = App.notes.textOf(r); return { el: r, text: App.notes.markOf(r) + ' ' + (s.length > 90 ? s.slice(0, 89) + '…' : s) }; }) : [];
      }
      const label = type.replace(/^cap:/, '');
      return C.captions(label).map((b) => ({ el: b, text: plain(b) }));
    },
    /** What a reference type can show (Insert reference to). */
    shows(type: string): string[] {
      if (type === 'heading') return ['text', 'page', 'num', 'numn', 'numw', 'pos'];
      if (type === 'foot' || type === 'end') return ['num', 'page', 'pos', 'numf'];
      return ['caption', 'labnum', 'text', 'page', 'pos'];
    },
    showLabel(type: string, show: string) {
      if (show === 'page' || show === 'pos') return t('xref.' + show);
      if (type === 'heading') return t('xref.h.' + show);
      if (type === 'foot' || type === 'end') return t('xref.' + type + '.' + show);
      return t('xref.c.' + show);
    },
    /** Insert a cross-reference to an element at the caret (with " above"/" below" after it: Include above/below). */
    insertRef(tg: HTMLElement, show: string, link: boolean, withPos: boolean) {
      const ed = E();
      if (!tg || !tg.isConnected || ed.hfActive || ed.noteActive || ed.shapeText) return;
      ed.change(() => {
        if (!tg.id || !ID_RE.test(tg.id)) tg.id = C.newId();
        const mk = (s: string) => {
          const r = U.el('span', { class: 'fld-ref', contenteditable: 'false', 'data-ref': tg.id, 'data-show': s });
          if (link) r.setAttribute('data-link', '1');
          r.textContent = (s === 'page' ? App.layout.pageLabel(C.pageOf(tg) - 1) : C.refText(r)) || '?';
          return r;
        };
        const frag = document.createDocumentFragment();
        frag.appendChild(mk(show));
        if (withPos && show !== 'pos') frag.append(' ', mk('pos'));
        ed.insertFragment(frag);
      });
    },
    /** The Cross-reference dialog: reference type, what to insert, as a hyperlink or not, with above/below, and the
     *  heading, note or caption it refers to. */
    refDialog() {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      const UI = App.ui, el = U.el;
      const types = [{ value: 'heading', label: t('xref.heading') }, { value: 'foot', label: t('xref.footnote') }, { value: 'end', label: t('xref.endnote') }]
        .concat(C.labels().map((l) => ({ value: 'cap:' + l, label: l })));
      const lastType = App.prefs.get('xrefType', 'heading') as string;
      const typeSel = UI.select(types, types.some((x) => x.value === lastType) ? lastType : 'heading') as HTMLSelectElement;
      const showSel = el('select', { class: 'inp' }) as HTMLSelectElement;
      const check = (label: string, on: boolean) => { const c = el('input', { type: 'checkbox' }) as HTMLInputElement; c.checked = on; return { c, row: el('label', { class: 'chk' }, c, el('span', { text: label })) }; };
      const link = check(t('xref.link'), App.prefs.get('xrefLink', true) !== false), pos = check(t('xref.withPos'), false);
      const which = el('div', { class: 'field-label' });
      const list = el('select', { class: 'inp xref-list', size: '9', dir: App.doc.settings.dir || 'rtl' }) as HTMLSelectElement;
      let items: { el: HTMLElement; text: string }[] = [];
      const lastShow: Record<string, string> = App.prefs.get('xrefShow', {}) || {};
      const kindOf = (v: string) => (v.startsWith('cap:') ? 'cap' : v);
      const fill = () => {
        const type = typeSel.value, shows = C.shows(type);
        showSel.innerHTML = '';
        const want = lastShow[kindOf(type)];
        shows.forEach((s) => { const op = el('option', { value: s, text: C.showLabel(type, s) }); if (s === want) op.selected = true; showSel.appendChild(op); });
        which.textContent = type === 'heading' ? t('xref.whichHeading') : type === 'foot' ? t('xref.whichFoot') : type === 'end' ? t('xref.whichEnd') : t('xref.whichCaption');
        items = C.targets(type);
        list.innerHTML = '';
        items.forEach((x, i) => { const op = el('option', { value: String(i), text: x.text }); list.appendChild(op); });
        if (items.length) list.selectedIndex = 0;
        sync();
      };
      const sync = () => { pos.c.disabled = !/^(page|num|numn|numw|labnum)$/.test(showSel.value); if (pos.c.disabled) pos.c.checked = false; insBtn(); };
      let dlg: { el: HTMLElement; close: (ok?: boolean) => void } = null;
      const insBtn = () => { const b = dlg && dlg.el.querySelector('.dlg-foot .btn.primary') as HTMLButtonElement; if (b) b.disabled = !items.length || list.selectedIndex < 0; };
      const go = () => {
        const it = items[list.selectedIndex];
        if (!it) return false;
        App.prefs.set('xrefType', typeSel.value);
        lastShow[kindOf(typeSel.value)] = showSel.value;
        App.prefs.set('xrefShow', lastShow);
        App.prefs.set('xrefLink', link.c.checked);
        const show = showSel.value, ln = link.c.checked, wp = pos.c.checked;
        setTimeout(() => C.insertRef(it.el, show, ln, wp), 0);
        return true;
      };
      typeSel.addEventListener('change', fill);
      showSel.addEventListener('change', sync);
      list.addEventListener('change', insBtn);
      list.addEventListener('dblclick', () => { if (go()) dlg.close(true); });
      const body = el('div', { class: 'form xref-dlg' },
        el('div', { class: 'grid2' }, UI.field(t('xref.type'), typeSel), UI.field(t('xref.insertTo'), showSel)),
        el('div', { class: 'grid2' }, link.row, pos.row),
        el('label', { class: 'field' }, which, list));
      dlg = UI.dialog({
        title: t('xref.title'), width: 480, body,
        buttons: [{ label: t('xref.insert'), primary: true, action: go }, { label: t('dlg.cancel'), cancel: true }],
      });
      fill();
    },
  };
  export const captions = C;

  const inBody = (s: EditorState) => !s.hf && !s.note && !s.shapeText;
  App.commands.registerAll({
    insertCaption: { label: 'cmd.insertCaption', tip: 'tip.insertCaption', icon: 'caption', run: () => C.dialog(), enabled: inBody },
    crossRef: { label: 'cmd.crossRef', tip: 'tip.crossRef', icon: 'crossRef', run: () => C.refDialog(), enabled: inBody },
  });
}

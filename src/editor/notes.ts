/* Qalam — footnotes and endnotes, as in Word (References › Insert Footnote, Insert Endnote).
 * A note's reference mark is a <sup class="note-ref" data-kind="foot|end" contenteditable="false"> in the text, and the
 * note's own text (its paragraphs, as HTML) is kept in the mark's data-note attribute: undo, copy and paste, cutting,
 * moving or deleting the mark take the note along, and the document's HTML holds everything (data-mark: a custom mark
 * such as * instead of a number).
 * Here the marks are numbered (1, 2, 3… or the format chosen in the Footnote and Endnote dialog, settings.notes) and the
 * notes drawn: footnotes at the bottom of the page their mark is on (layout.paginate keeps that space free, see plan),
 * endnotes after the last paragraph (in a block at the end of the editor, .q-endnotes, which is never saved; in Web
 * Layout the footnotes go there too). A note is edited where it is drawn: a click makes it the editing root
 * (App.editor.noteActive) and what is typed goes back into its mark (sync). */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  export type NoteKind = 'foot' | 'end';
  const FORMATS = ['decimal', 'lower-alpha', 'upper-alpha', 'lower-roman', 'upper-roman', 'symbols', 'arabic-indic', 'arabic-alpha', 'arabic-abjad'];
  const AR_ALPHA = ['أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'هـ', 'و', 'ي'];
  const AR_ABJAD = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ي', 'ك', 'ل', 'م', 'ن', 'س', 'ع', 'ف', 'ص', 'ق', 'ر', 'ش', 'ت', 'ث', 'خ', 'ذ', 'ض', 'ظ', 'غ'];
  const SYMBOLS = ['*', '†', '‡', '§'];

  function roman(n: number) {
    if (n >= 4000) return String(n);
    const R: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of R) while (n >= v) { s += r; n -= v; }
    return s;
  }
  /** A note number in one of Word's formats (a, b … z, aa, bb as Word counts letters; *, †, ‡, §, then doubled). */
  function fmtNum(n: number, fmt: string): string {
    n = Math.max(1, Math.floor(n));
    switch (fmt) {
      case 'lower-alpha': case 'upper-alpha': { const c = String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.ceil(n / 26)); return fmt === 'upper-alpha' ? c.toUpperCase() : c; }
      case 'lower-roman': return roman(n).toLowerCase();
      case 'upper-roman': return roman(n);
      case 'symbols': return SYMBOLS[(n - 1) % 4].repeat(Math.ceil(n / 4));
      case 'arabic-indic': return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
      case 'arabic-alpha': { let s = '', k = n; while (k > 0) { k--; s = AR_ALPHA[k % 28] + s; k = Math.floor(k / 28); } return s; }
      case 'arabic-abjad': return n <= 28 ? AR_ABJAD[n - 1] : String(n);
      default: return String(n);
    }
  }

  const els = new WeakMap<Element, HTMLElement>();    // a mark → its note as drawn
  const owner = new WeakMap<Element, HTMLElement>();  // a drawn note → its mark
  const keys = new WeakMap<Element, string>();        // a drawn note → what it was filled with
  const nums = new WeakMap<Element, string>();        // a mark → its number as shown
  const pageOf = new WeakMap<Element, number>();      // a footnote mark → its page, from the last layout
  const hcache = new WeakMap<Element, { key: string; h: number }>();
  let measurer: HTMLElement = null, sepCache = { key: '', h: 0 };

  /** Per call of layout.paginate: the pages whose space grew in it (see plan). */
  export interface NotePass { inc: Set<number> }

  const N = {
    FORMATS, fmtNum,
    /** Footnotes drawn on each page after the last layout (notes carried on from the page before come first). */
    perPage: [] as HTMLElement[][],
    cont: [] as boolean[],
    /** Pages that kept their footnote space after the line with the mark that needed it moved on to the next page. */
    stuck: new Map<number, { ref: Element; need: number; h: number }>(),

    /** A kind's numbering (Footnote and Endnote dialog): Word's defaults are 1, 2, 3 and i, ii, iii. */
    opts(kind: NoteKind) {
      const s = App.doc.settings || ({} as DocSettings);
      const o = (s.notes && s.notes[kind]) || {};
      return {
        fmt: FORMATS.includes(o.fmt) ? o.fmt : kind === 'foot' ? 'decimal' : 'lower-roman',
        start: o.start >= 1 ? Math.floor(o.start) : 1,
        restart: kind === 'foot' && o.restart === 'page' ? 'page' : 'continuous',
      };
    },
    kindOf: (ref: Element): NoteKind => (ref.getAttribute('data-kind') === 'end' ? 'end' : 'foot'),
    /** The marks in the document, in order (of one kind). */
    refs(kind?: NoteKind): HTMLElement[] {
      const all = (Array.from(E().el.querySelectorAll('sup.note-ref')) as HTMLElement[]).filter((r) => !r.closest('.q-endnotes'));
      return kind ? all.filter((r) => N.kindOf(r) === kind) : all;
    },
    any(kind?: NoteKind) { return N.refs(kind).length > 0; },

    /** Number the marks (numbering that starts again on each page uses the pages of the last layout). Returns
     *  whether a mark changed. */
    number(page?: (r: Element) => number): boolean {
      const f = N.opts('foot'), e = N.opts('end');
      let fi = f.start - 1, ei = e.start - 1, last = -1, changed = false;
      for (const r of N.refs()) {
        const kind = N.kindOf(r), custom = r.getAttribute('data-mark');
        let txt: string;
        if (custom) txt = custom; // a custom mark takes no number, as in Word
        else if (kind === 'foot') {
          if (f.restart === 'page') { const p = page ? page(r) : pageOf.get(r) ?? last; if (p !== last) { fi = f.start - 1; last = p; } }
          txt = fmtNum(++fi, f.fmt);
        } else txt = fmtNum(++ei, e.fmt);
        nums.set(r, txt);
        if (r.textContent !== txt) { r.textContent = txt; changed = true; }
      }
      return changed;
    },
    markOf(ref: Element) { return ref.getAttribute('data-mark') || nums.get(ref) || ref.textContent || '1'; },

    /** A mark's note as drawn: made once, filled again when its text or number changed (never while being edited). */
    el(ref: HTMLElement): HTMLElement {
      let el = els.get(ref);
      if (!el) { el = U.el('div', { class: 'note' }); els.set(ref, el); owner.set(el, ref); }
      el.setAttribute('data-kind', N.kindOf(ref));
      const mark = N.markOf(ref);
      if (el === E().noteActive) {
        const num = el.querySelector('.note-num');
        if (num && num.textContent !== mark) num.textContent = mark;
        return el;
      }
      const src = ref.getAttribute('data-note') || '';
      const key = src + '\u0001' + mark;
      if (keys.get(el) === key) return el;
      keys.set(el, key);
      el.innerHTML = src || '<p><br></p>';
      N.number1(el, mark);
      return el;
    },
    /** The number at the start of a note's first paragraph. */
    number1(el: HTMLElement, mark: string) {
      let first: Element = null;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (Sel.isLeafBlock(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
      first = w.nextNode() as Element;
      if (!first) { first = document.createElement('p'); el.insertBefore(first, el.firstChild); }
      const num = U.el('sup', { class: 'note-num', contenteditable: 'false', text: mark });
      first.insertBefore(num, first.firstChild);
      if (!num.nextSibling) first.appendChild(document.createElement('br'));
    },
    /** A drawn note's mark (null when it has none any more). */
    refOf(el: Element): HTMLElement | null {
      const r = el && owner.get(el);
      return r && r.isConnected && els.get(r) === el ? r : null;
    },
    /** The plain text of a mark's note (the tooltip over the mark). */
    textOf(ref: Element) {
      const d = document.createElement('div');
      d.innerHTML = ref.getAttribute('data-note') || '';
      d.querySelectorAll('p,li,h1,h2,h3,h4,h5,h6,br').forEach((b) => b.after(document.createTextNode(' ')));
      return (d.textContent || '').replace(/\s+/g, ' ').trim();
    },

    /* ---------------- inserting, editing ---------------- */
    /** References › Insert Footnote / Insert Endnote: a mark after the selection, then the caret in its note. */
    insert(kind: NoteKind, mark?: string) {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      ed.focus();
      const r = Sel.range();
      if (!r || (r.startContainer.parentElement || (r.startContainer as Element)).closest('.q-endnotes')) return; // not in the drawn notes
      const ref = U.el('sup', { class: 'note-ref', 'data-kind': kind, contenteditable: 'false', 'data-note': '<p><br></p>', text: mark || '1' });
      if (mark) ref.setAttribute('data-mark', mark);
      ed.change(() => {
        const rr = Sel.range();
        if (!rr) return;
        rr.collapse(false); // Word puts the mark after the selected text
        Sel.select(rr);
        const frag = document.createDocumentFragment();
        frag.appendChild(ref);
        ed.insertFragment(frag);
      });
      if (ref.isConnected) N.edit(ref);
    },

    /** Start editing a note where it is drawn: target is its mark or the drawn note; the caret goes to the point clicked
     *  (x, y) or to the note's end. */
    edit(target: HTMLElement, o?: { x?: number; y?: number; scroll?: boolean }) {
      const ed = E();
      o = o || {};
      const ref = target.classList.contains('note-ref') ? target : N.refOf(target);
      if (!ref) return false;
      let el = els.get(ref);
      if (!el || !el.isConnected) { App.layout.paginate(); el = els.get(ref); }
      if (!el || !el.isConnected) return false;
      if (ed.hfActive) App.layout.exitHF(true);
      if (App.shapes && ed.shapeText) App.shapes.exitText(true);
      if (ed.noteActive && ed.noteActive !== el) N.exit(true);
      if (ed.noteActive !== el) {
        App.history.before();
        el.setAttribute('contenteditable', 'true');
        el.spellcheck = ed.el.spellcheck;
        ed.noteActive = el;
        App.emit('note', true);
      }
      el.focus({ preventScroll: true });
      const at = o.x != null ? Sel.caretRangeFromPoint(o.x, o.y) : null;
      if (at && el.contains(at.startContainer) && !(at.startContainer.parentElement && at.startContainer.parentElement.closest('.note-num'))) Sel.select(at);
      else Sel.caretEnd(el);
      if (o.scroll !== false) N.reveal(el);
      ed.updateState();
      return true;
    },
    /** Stop editing the note (its text is already in its mark). */
    exit(silent?: boolean) {
      const ed = E(), el = ed.noteActive;
      if (!el) return;
      N.sync();
      el.removeAttribute('contenteditable');
      ed.noteActive = null;
      if (!silent) App.history.commit();
      App.emit('note', false);
      ed.updateState();
    },
    /** What was typed in the note being edited goes back into its mark. */
    sync() {
      const el = E().noteActive as HTMLElement;
      const ref = el && N.refOf(el);
      if (!ref) return;
      if (!el.querySelector('.note-num')) Sel.preserve(() => N.number1(el, N.markOf(ref))); // its number was deleted
      const c = el.cloneNode(true) as HTMLElement;
      c.querySelectorAll('.note-num, .q-mark, sup.note-ref').forEach((n) => n.remove()); // no notes inside notes
      App.layout.stripArtifacts(c);
      if (App.tabStops) App.tabStops.unwrap(c);
      // loose text (typed after the paragraphs were deleted) goes into a paragraph
      let run: HTMLElement = null;
      Array.from(c.childNodes).forEach((n) => {
        if (n.nodeType === 1 && Sel.isBlockLevel(n)) { run = null; return; }
        if (n.nodeType === 3 && !(n as Text).data.trim() && !run) { n.remove(); return; }
        if (!run) { run = document.createElement('p'); c.insertBefore(run, n); }
        run.appendChild(n);
      });
      c.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li').forEach((b) => { if (!b.firstChild) b.appendChild(document.createElement('br')); });
      const html = c.innerHTML.trim() || '<p><br></p>';
      if (ref.getAttribute('data-note') !== html) ref.setAttribute('data-note', html);
      keys.set(el, html + '\u0001' + N.markOf(ref)); // what is drawn is already this
    },

    /** Bring a note (or a mark) into view. */
    reveal(el: Element) {
      const ws = document.getElementById('workspace');
      const r = el.getBoundingClientRect(), w = ws.getBoundingClientRect();
      if (r.top < w.top + 40 || r.bottom > w.bottom - 40) ws.scrollTop += r.top - w.top - w.height * 0.55;
    },
    /** From a note back to its mark in the text (the caret just after it). */
    goToRef(ref?: HTMLElement) {
      ref = ref || N.refOf(E().noteActive);
      if (!ref) return;
      N.exit();
      const ed = E();
      ed.el.focus({ preventScroll: true });
      const r = document.createRange();
      r.setStartAfter(ref);
      r.collapse(true);
      Sel.select(r);
      N.reveal(ref);
      ed.updateState();
    },
    /** Next / Previous Footnote or Endnote: the caret just before the next mark of that kind after it (before it). */
    go(kind: NoteKind, dir: 1 | -1) {
      const ed = E();
      const list = N.refs(kind);
      if (!list.length) { App.ui.toast(t('notes.none')); return; }
      let pos: Range = null;
      if (ed.noteActive) { const own = N.refOf(ed.noteActive); N.exit(); if (own) { pos = document.createRange(); pos.setStartAfter(own); } }
      else pos = Sel.range();
      ed.el.focus({ preventScroll: true });
      const before = (r: HTMLElement) => { const x = document.createRange(); x.setStartBefore(r); return pos ? x.compareBoundaryPoints(Range.START_TO_START, pos) : 1; };
      let target: HTMLElement = null;
      if (dir > 0) target = list.find((r) => before(r) > 0) || null;
      else { const prev = list.filter((r) => before(r) < 0); target = prev[prev.length - 1] || null; }
      if (!target) target = dir > 0 ? list[0] : list[list.length - 1]; // round again from the start / end
      const r = document.createRange();
      r.setStartBefore(target);
      r.collapse(true);
      Sel.select(r);
      N.reveal(target);
      ed.updateState();
    },
    /** Show Notes: from a mark to its note and back. */
    show() {
      const ed = E();
      if (ed.noteActive) { N.goToRef(); return; }
      const list = N.refs();
      if (!list.length) { App.ui.toast(t('notes.none')); return; }
      const pos = Sel.range();
      let target = list[0];
      if (pos) {
        const after = list.find((r) => { const x = document.createRange(); x.setStartAfter(r); return x.compareBoundaryPoints(Range.START_TO_START, pos) >= 0; });
        target = after || list[list.length - 1];
      }
      N.edit(target);
    },

    /* ---------------- mouse ---------------- */
    /** layout.onMouseDown: a press on a note starts editing it (true: taken); one anywhere else ends the editing. */
    onMouseDown(e: MouseEvent): boolean {
      if (e.button !== 0) return false;
      const ed = E();
      const tgt = e.target as HTMLElement;
      const box = tgt.closest && tgt.closest<HTMLElement>('.notes, .q-endnotes');
      if (box && !ed.hfActive) {
        const el = tgt.closest<HTMLElement>('.note') || (box.lastElementChild as HTMLElement);
        if (!el) return false;
        if (el === ed.noteActive && !tgt.closest('.note-num')) return true; // the browser places the caret
        e.preventDefault();
        if (tgt.closest('.note-num') && el === ed.noteActive) return true;
        N.edit(el, { x: e.clientX, y: e.clientY, scroll: false });
        return true;
      }
      if (ed.noteActive) N.exit();
      return false;
    },
    /** layout.onDblClick: a mark opens its note; a note's number goes back to its mark. */
    onDblClick(e: MouseEvent): boolean {
      const tgt = e.target as HTMLElement;
      const ref = tgt.closest && tgt.closest<HTMLElement>('sup.note-ref');
      if (ref && E().el.contains(ref) && !ref.closest('.q-endnotes')) { e.preventDefault(); N.edit(ref); return true; }
      const num = tgt.closest && tgt.closest('.note-num');
      if (num) { const own = N.refOf(num.closest('.note')); if (own) { e.preventDefault(); N.goToRef(own); return true; } }
      return false;
    },

    /* ---------------- layout ---------------- */
    /** The size of notes' text: Word's Footnote Text is 10 pt beside 11 or 12 pt text; beside larger text, a size smaller. */
    fontSize(base?: number) {
      base = base || (App.doc.settings && App.doc.settings.fontSize) || 12;
      return base <= 12 ? Math.min(base, 10) : Math.round(base * (5 / 6) * 2) / 2;
    },
    /** Font, size and direction of the boxes notes are drawn in. */
    style(box: HTMLElement) {
      const s = App.doc.settings;
      box.setAttribute('dir', s.dir || 'rtl');
      box.style.fontFamily = App.layout.fontStack(s.font || 'Arial');
      box.style.fontSize = N.fontSize() + 'pt';
    },
    measurer(): HTMLElement {
      const L = App.layout;
      if (!measurer || !measurer.isConnected) {
        measurer = U.el('div', { class: 'notes doc notes-measure', 'aria-hidden': 'true' });
        document.getElementById('docroot').appendChild(measurer);
      }
      N.style(measurer);
      measurer.style.width = (L.view === 'web' ? E().el.clientWidth : L.g.CW) + 'px';
      return measurer;
    },
    measureKey() { const s = App.doc.settings, L = App.layout; return [L.view === 'web' ? E().el.clientWidth : L.g && L.g.CW, s.font, s.fontSize, s.dir].join('|'); },
    /** The height of the separator line and the space above it. */
    sepHeight() {
      const key = N.measureKey();
      if (sepCache.key !== key) { const m = N.measurer(); m.innerHTML = ''; sepCache = { key, h: m.offsetHeight }; }
      return sepCache.h;
    },
    /** The height a mark's note takes (measured on a copy, kept until its text, number or the page changes). */
    height(ref: HTMLElement) {
      const el = N.el(ref);
      const key = (keys.get(el) || '') + '|' + (el === E().noteActive ? el.innerHTML : '') + '|' + N.measureKey();
      const c = hcache.get(el);
      if (c && c.key === key) return c.h;
      const m = N.measurer();
      const cl = el.cloneNode(true) as HTMLElement;
      cl.removeAttribute('contenteditable');
      m.innerHTML = '';
      m.appendChild(cl);
      const h = cl.offsetHeight;
      cl.remove();
      hcache.set(el, { key, h });
      return h;
    },

    /** Before the pages are laid out: the endnotes (and in Web Layout the footnotes) in their block after the text. */
    placeEnd() {
      const ed = E(), L = App.layout;
      const web = L.view === 'web';
      const list = (web ? N.refs('foot') : []).concat(N.refs('end')).map((r) => N.el(r));
      let host = ed.el.querySelector(':scope > .q-endnotes') as HTMLElement;
      if (list.length) {
        if (!host) host = U.el('div', { class: 'q-endnotes', contenteditable: 'false' });
        host.classList.toggle('web', web && N.any('foot'));
        if (host !== ed.el.lastElementChild) ed.el.appendChild(host);
        N.setChildren(host, list);
      } else if (host) {
        if (ed.noteActive && host.contains(ed.noteActive)) N.exit(true);
        host.remove();
      }
      if (ed.noteActive && !N.refOf(ed.noteActive)) N.exit(true); // its mark was deleted
    },
    /** After the pages are laid out: each page's footnotes at its bottom. */
    placeFoot() {
      const L = App.layout, g = L.g, web = L.view === 'web';
      const sheets = document.querySelectorAll<HTMLElement>('#sheets .sheet');
      const sep = web || !N.any('foot') ? 0 : N.sepHeight();
      sheets.forEach((sh, k) => {
        const box = sh.querySelector<HTMLElement>(':scope > .notes');
        if (!box) return;
        const list = web ? [] : N.perPage[k] || [];
        N.setChildren(box, list);
        box.classList.toggle('cont', !!N.cont[k]);
        box.hidden = !list.length;
        if (!list.length) return;
        N.style(box);
        const h = sep + list.reduce((a, el) => a + N.height(N.refOf(el) || (el as any)), 0);
        const res = (L.noteRes && L.noteRes[k]) || 0;
        // at the bottom of the page's text (Word: Bottom of page), or from the top of their space when they are taller
        const top = g.MT + g.CH - (h <= res || !res ? h : res);
        Object.assign(box.style, { left: g.ML + 'px', width: g.CW + 'px', top: top + 'px' });
      });
      const ed = E();
      if (ed.noteActive && !ed.noteActive.isConnected) N.exit(true);
    },
    /** Make box hold exactly these notes, in order (the caret in the note being edited stays put). */
    setChildren(box: HTMLElement, list: HTMLElement[]) {
      const cur = Array.from(box.children);
      if (cur.length === list.length && cur.every((c, i) => c === list[i])) return;
      const act = E().noteActive;
      const keep = act && list.includes(act) && cur.indexOf(act) !== list.indexOf(act);
      const m = keep ? Sel.mark(Sel.get()) : null;
      cur.forEach((c) => { if (!list.includes(c as HTMLElement)) c.remove(); });
      list.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); });
      if (keep) { act.focus({ preventScroll: true }); if (m) Sel.unmark(m); }
    },

    /** Footnote space per page (layout.paginate, after each pass over the pages): which page each footnote's mark is
     *  on and the room its notes need at the bottom of that page. Returns the spaces to lay the pages out with again, or
     *  null when the current ones are right. Only the first page that changes is changed in a pass, as what follows it
     *  moves. A page whose space grew and so pushed the line with the mark onto the next page keeps that space (Word
     *  moves such a line, mark and all, to the next page), in later layouts too while nothing about it changed. */
    plan(res: number[], st: NotePass, pages: number): number[] | null {
      const L = App.layout, g = L.g;
      const refs = N.refs('foot');
      if (!refs.length) {
        N.perPage = []; N.cont = []; N.stuck.clear();
        return res.some((x) => x > 0) ? [] : null;
      }
      const fr = document.getElementById('flow').getBoundingClientRect(), z = L.zoom || 1;
      // each mark's line (the text beside the mark: the raised mark itself sticks out above its line), in the flow
      const lines = refs.map((r) => {
        const txt = (n: Node, first: boolean) => {
          if (!n || n.nodeType !== 3 || !(n as Text).data.length) return null;
          const rg = document.createRange(), i = first ? 0 : (n as Text).data.length - 1;
          rg.setStart(n, i); rg.setEnd(n, i + 1);
          const b = rg.getBoundingClientRect();
          return b.height ? b : null;
        };
        const b = txt(r.previousSibling, false) || txt(r.nextSibling, true);
        if (b) return { top: (b.top - fr.top) / z, h: b.height / z };
        const rc = r.getBoundingClientRect(), lh = parseFloat(getComputedStyle(r.parentElement).lineHeight) || 18;
        return { top: ((rc.top + rc.bottom) / 2 - fr.top) / z - lh / 2, h: lh };
      });
      const pg = refs.map((r, i) => {
        const p = U.clamp(Math.floor((lines[i].top + lines[i].h / 2) / g.STEP), 0, Math.max(0, pages - 1));
        pageOf.set(r, p);
        return p;
      });
      const renumbered = N.opts('foot').restart === 'page' && N.number((r) => pageOf.get(r) ?? 0);
      const own: HTMLElement[][] = [];
      refs.forEach((r, i) => { (own[pg[i]] = own[pg[i]] || []).push(r); });
      const sep = N.sepHeight();
      const cap = Math.max(g.CH * 0.25, g.CH - 3 * U.ptToPx((App.doc.settings.fontSize || 12) * 1.24));
      const need: number[] = [], per: HTMLElement[][] = [], cont: boolean[] = [];
      let carry: HTMLElement[] = [];
      const P = Math.max(pages, own.length);
      for (let k = 0; k < P; k++) {
        const carried = new Set(carry), list = carry.concat(own[k] || []);
        cont[k] = carry.length > 0;
        carry = [];
        per[k] = [];
        need[k] = 0;
        if (!list.length) continue;
        let h = sep, endAt = -1;
        for (let i = 0; i < list.length; i++) {
          const r = list[i], nh = N.height(r);
          if (!carried.has(r)) {
            // a mark whose line would end below its note: the page ends before that line (it goes on to the next page
            // with its note, as in Word), unless it is the page's first line
            const ln = lines[refs.indexOf(r)], top = ln.top - k * g.STEP;
            if (top + ln.h + 1 + h + nh > g.CH && top > ln.h) { endAt = top + ln.h / 2; break; }
          }
          if (i && h + nh > cap && k < P - 1) { carry = list.slice(i); break; } // the rest go on on the next page
          per[k].push(N.el(r));
          h += nh;
        }
        need[k] = U.round(Math.max(per[k].length ? Math.min(h, cap) : 0, endAt >= 0 ? g.CH - endAt : 0), 2);
      }
      N.perPage = per;
      N.cont = cont;
      const firstRef = (k: number) => refs.find((r, i) => pg[i] === k) || null;
      let out: number[] = null;
      for (let k = 0; k < Math.max(need.length, res.length); k++) {
        const cur = res[k] || 0, nd = need[k] || 0;
        if (Math.abs(nd - cur) < 0.5) continue;
        if (nd < cur) {
          const next = firstRef(k + 1);
          if (st.inc.has(k)) { if (next) N.stuck.set(k, { ref: next, need: nd, h: N.height(next as HTMLElement) }); continue; } // grew in this layout: forced
          const sk = N.stuck.get(k);
          if (sk && sk.ref === next && sk.ref.isConnected && Math.abs(sk.need - nd) < 0.5 && Math.abs(sk.h - N.height(next as HTMLElement)) < 0.5) {
            const i = refs.indexOf(next as HTMLElement);
            if (i >= 0 && lines[i].top - (k + 1) * g.STEP < lines[i].h * 1.6) continue; // still the first line of the next page
          }
          N.stuck.delete(k);
        } else { st.inc.add(k); N.stuck.delete(k); }
        out = res.slice();
        for (let j = out.length; j <= k; j++) out[j] = out[j] || 0;
        out[k] = nd;
        break;
      }
      return out || (renumbered ? res.slice() : null);
    },

    /* ---------------- saving ---------------- */
    /** The block of drawn notes is not part of the document (cleanHTML, copies). */
    strip(root: Element) {
      root.querySelectorAll('.q-endnotes').forEach((n) => n.remove());
      root.querySelectorAll('sup.note-ref[title]').forEach((n) => n.removeAttribute('title'));
    },
    /** The notes of a document's HTML as a list for other programs (File › Save as Web Page): footnotes, then endnotes. */
    htmlList(html: string) {
      const d = document.createElement('div');
      d.innerHTML = html;
      const refs = Array.from(d.querySelectorAll('sup.note-ref'));
      if (!refs.length) return '';
      const part = (kind: NoteKind) => refs.filter((r) => N.kindOf(r) === kind).map((r) => {
        const n = document.createElement('div');
        n.className = 'q-note';
        n.innerHTML = r.getAttribute('data-note') || '<p></p>';
        const first = n.querySelector('p,h1,h2,h3,h4,h5,h6,li') || n.appendChild(document.createElement('p'));
        const sup = document.createElement('sup');
        sup.textContent = r.textContent || '';
        first.insertBefore(document.createTextNode(' '), first.firstChild);
        first.insertBefore(sup, first.firstChild);
        return n.outerHTML;
      }).join('');
      const f = part('foot'), e = part('end');
      return `<div class="q-notes">${f ? '<hr>' + f : ''}${e ? '<hr>' + e : ''}</div>`;
    },
    /** The notes as plain text (File › Save as Plain Text puts them after the text). */
    text() {
      const out = [];
      (['foot', 'end'] as NoteKind[]).forEach((kind) => N.refs(kind).forEach((r) => out.push(N.markOf(r) + ' ' + N.textOf(r))));
      return out.join('\n');
    },

    /* ---------------- Footnote and Endnote dialog ---------------- */
    dialog() {
      const UI = App.ui, el = U.el;
      const ed = E();
      const s = App.doc.settings;
      let kind: NoteKind = ed.noteActive && N.refOf(ed.noteActive) ? N.kindOf(N.refOf(ed.noteActive)) : 'foot';
      const sample = (f) => [1, 2, 3].map((n) => fmtNum(n, f)).join(', ') + (f === 'symbols' ? ', §' : '') + ', …';
      const fmtSel = UI.select(FORMATS.map((f) => ({ value: f, label: sample(f) })), N.opts(kind).fmt);
      const custom = el('input', { class: 'inp', type: 'text', maxlength: '8', style: { width: '90px' } });
      const start = UI.select([], '');
      const numbering = UI.select([{ value: 'continuous', label: t('notes.continuous') }, { value: 'page', label: t('notes.restartPage') }], N.opts('foot').restart);
      const radio = (k: NoteKind, label: string, where: string) => {
        const r = el('input', { type: 'radio', name: 'q-note-kind', value: k });
        r.checked = k === kind;
        r.addEventListener('change', () => { if (r.checked) { kind = k; load(); } });
        return el('label', { class: 'chk' }, r, el('span', { text: label }), el('span', { class: 'note-where', text: where }));
      };
      const load = () => {
        const o = N.opts(kind);
        fmtSel.value = o.fmt;
        fill(o.fmt, o.start);
        numbering.value = o.restart;
        numbering.disabled = kind === 'end';
      };
      const fill = (f: string, val: number) => { // Start at: the first numbers in the chosen format
        start.innerHTML = '';
        for (let n = 1; n <= 60; n++) start.appendChild(el('option', { value: String(n), text: fmtNum(n, f) }));
        start.value = String(Math.min(60, val || 1));
      };
      fmtSel.addEventListener('change', () => fill(fmtSel.value, +start.value));
      const save = () => {
        const notes = JSON.parse(JSON.stringify(s.notes || {}));
        notes[kind] = Object.assign({}, notes[kind] || {}, { fmt: fmtSel.value, start: +start.value || 1 });
        if (kind === 'foot') notes.foot.restart = numbering.value === 'page' ? 'page' : 'continuous';
        App.commands.exec('setPageSettings', { notes });
      };
      const convert = () => {
        const opts = [['toEnd', 'foot'], ['toFoot', 'end'], ['swap', '']].filter(([, k]) => !k || N.any(k as NoteKind));
        if (!opts.length) { UI.toast(t('notes.none')); return; }
        let pick = opts[0][0];
        const box = el('div', { class: 'form' }, ...opts.map(([id], i) => {
          const r = el('input', { type: 'radio', name: 'q-note-conv', value: id });
          r.checked = !i;
          r.addEventListener('change', () => { if (r.checked) pick = id; });
          return el('label', { class: 'chk' }, r, el('span', { text: t('notes.' + id) }));
        }));
        UI.dialog({ title: t('notes.convertTitle'), width: 400, body: box, buttons: [{ label: t('dlg.ok'), primary: true, action: () => { setTimeout(() => N.convert(pick as any), 0); } }, { label: t('dlg.cancel'), cancel: true }] });
      };
      load();
      const body = el('div', { class: 'form notes-dlg' },
        el('div', { class: 'fs-title', text: t('notes.location') }),
        radio('foot', t('notes.footnotes'), t('notes.bottom')),
        radio('end', t('notes.endnotes'), t('notes.docEnd')),
        el('div', { class: 'opts' }, el('button', { class: 'btn', type: 'button', text: t('notes.convert'), onclick: convert })),
        el('div', { class: 'fs-title', text: t('notes.format') }),
        UI.field(t('notes.numFmt'), fmtSel),
        UI.field(t('notes.custom'), custom),
        el('div', { class: 'grid2' }, UI.field(t('notes.start'), start), UI.field(t('notes.numbering'), numbering)));
      const canInsert = !ed.hfActive && !ed.noteActive && !ed.shapeText;
      UI.dialog({
        title: t('notes.title'), width: 430, body,
        buttons: [
          ...(canInsert ? [{ label: t('notes.insert'), primary: true, action: () => { save(); const mk = custom.value.trim(); setTimeout(() => N.insert(kind, mk || undefined), 0); } }] : []),
          { label: t('notes.apply'), primary: !canInsert, action: () => { save(); } },
          { label: t('dlg.cancel'), cancel: true },
        ],
      });
    },
    /** Convert Notes: all footnotes to endnotes, endnotes to footnotes, or both ways. */
    convert(how: 'toEnd' | 'toFoot' | 'swap') {
      const ed = E();
      if (ed.noteActive) N.exit(true);
      ed.change(() => N.refs().forEach((r) => {
        const k = N.kindOf(r);
        if (how === 'toEnd' && k === 'foot') r.setAttribute('data-kind', 'end');
        else if (how === 'toFoot' && k === 'end') r.setAttribute('data-kind', 'foot');
        else if (how === 'swap') r.setAttribute('data-kind', k === 'foot' ? 'end' : 'foot');
      }), { focus: false });
    },
  };
  export const notes = N;

  // what cannot go into a note: notes, breaks, headers, comments and floating objects (Word allows none of them there either)
  const NOT_IN_NOTES = new Set(['insertFootnote', 'insertEndnote', 'pageBreak', 'blankPage', 'breaks', 'colBreak', 'columns', 'columnsDialog', 'sectNext', 'sectCont', 'sectEven', 'sectOdd', 'newComment', 'editHeader', 'editFooter', 'header', 'footer', 'pageNumber', 'textBox', 'shapes', 'picture']);
  App.commands.guard((id, s) => !(s && s.note && NOT_IN_NOTES.has(id)));
  const inBody = (s: EditorState) => !s.hf && !s.note && !s.shapeText;
  App.commands.registerAll({
    insertFootnote: { label: 'cmd.insertFootnote', tip: 'tip.insertFootnote', icon: 'footnote', shortcut: 'Mod+Alt+F', run: () => N.insert('foot'), enabled: inBody },
    insertEndnote: { label: 'cmd.insertEndnote', tip: 'tip.insertEndnote', icon: 'endnote', shortcut: App.isMac ? 'Mod+Alt+E' : 'Mod+Alt+D', run: () => N.insert('end'), enabled: inBody },
    nextFootnote: { label: 'cmd.nextFootnote', tip: 'tip.nextFootnote', icon: 'nextFootnote', run: () => N.go('foot', 1) },
    prevFootnote: { label: 'cmd.prevFootnote', icon: 'nextFootnote', run: () => N.go('foot', -1) },
    nextEndnote: { label: 'cmd.nextEndnote', icon: 'nextFootnote', run: () => N.go('end', 1) },
    prevEndnote: { label: 'cmd.prevEndnote', icon: 'nextFootnote', run: () => N.go('end', -1) },
    showNotes: { label: 'cmd.showNotes', tip: 'tip.showNotes', icon: 'showNotes', run: () => N.show() },
    notesDialog: { label: 'notes.title', icon: 'footnote', run: () => N.dialog() },
    goToNote: { label: 'cmd.goToNote', icon: 'showNotes', run: (ref) => { if (ref) N.edit(ref); } },
    convertNote: { label: 'cmd.convertNote', icon: 'endnote', run: (ref) => { if (!ref) return; E().change(() => ref.setAttribute('data-kind', N.kindOf(ref) === 'foot' ? 'end' : 'foot'), { focus: false }); } },
  });
}

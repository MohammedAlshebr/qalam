/* Qalam — sections, and headers and footers like Word's (Layout › Breaks › Section Breaks; the Header & Footer tab).
 * A section break is a block between two sections, <div class="sect-break" contenteditable="false" data-type="…"
 * data-sect="{…}">: data-type is how the section after it starts (next: on a new page, cont: on the same page, even or
 * odd: on the next even- or odd-numbered page), data-sect the settings of the section before it (JSON: as Word keeps a
 * section's settings in its last paragraph, so deleting a break joins its text to the section after it). The last
 * section's settings are the document's (App.doc.header and footer, settings.sect).
 * A section's settings: its headers and footers (header, footer, and the first-page and even-page ones; one it has not
 * got of its own is Word's Link to Previous: the section before shows through, none in the first section), Different
 * First Page (titlePg), and its page numbers' format and first number (pgFmt, pgStart: else numbering goes on from the
 * section before). Different Odd & Even Pages is the document's (settings.evenOdd), as in Word.
 * layout.paginate lays the breaks out (a new page; one more, blank, for an even or odd page) and then asks pages() which
 * section's header and footer each page shows and its number. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  export type HFKind = 'header' | 'footer' | 'headerFirst' | 'footerFirst' | 'headerEven' | 'footerEven';
  export type SectStart = 'next' | 'cont' | 'even' | 'odd';
  export interface SectProps { hf: { [k in HFKind]?: string }; titlePg?: boolean; pgFmt?: string; pgStart?: number }
  export interface Section { i: number; el: HTMLElement | null; props: SectProps; start: SectStart }
  /** A page: the section its header comes from (the one it starts in) and its footer's (the one it ends in), whether it
   *  is that section's first page, and its number. */
  export interface PageInfo { hs: number; fs: number; first: boolean; firstF: boolean; num: number }

  const KINDS: HFKind[] = ['header', 'footer', 'headerFirst', 'footerFirst', 'headerEven', 'footerEven'];
  const STARTS: SectStart[] = ['next', 'cont', 'even', 'odd'];
  const PG_FMTS = ['decimal', 'dash', 'lower-alpha', 'upper-alpha', 'lower-roman', 'upper-roman', 'arabic-indic', 'arabic-alpha', 'arabic-abjad'];
  const known = new Map<HTMLElement, string>(); // the breaks as last seen, and their settings (a deleted one: check)
  let order: HTMLElement[] = [];

  /** A section's settings from JSON (checked). */
  function parse(json: string | null): SectProps {
    const o: SectProps = { hf: {} };
    let j: any = null;
    try { j = JSON.parse(json || '{}'); } catch (e) { j = null; }
    if (!j || typeof j !== 'object') return o;
    if (j.hf && typeof j.hf === 'object') KINDS.forEach((k) => { if (typeof j.hf[k] === 'string') o.hf[k] = j.hf[k]; });
    if (j.titlePg) o.titlePg = true;
    if (PG_FMTS.includes(j.pgFmt) && j.pgFmt !== 'decimal') o.pgFmt = j.pgFmt;
    if (j.pgStart !== null && j.pgStart !== undefined && j.pgStart !== '' && +j.pgStart >= 0 && +j.pgStart < 100000) o.pgStart = Math.floor(+j.pgStart);
    return o;
  }
  const serialize = (p: SectProps) => JSON.stringify({ hf: p.hf, titlePg: p.titlePg || undefined, pgFmt: p.pgFmt && p.pgFmt !== 'decimal' ? p.pgFmt : undefined, pgStart: p.pgStart != null ? p.pgStart : undefined });
  const copy = (p: SectProps): SectProps => parse(serialize(p));
  const startOf = (b: Element): SectStart => (STARTS.includes(b.getAttribute('data-type') as SectStart) ? (b.getAttribute('data-type') as SectStart) : 'next');

  const S = {
    KINDS, STARTS, PG_FMTS, parse, serialize, copy,
    /** The section breaks in the document, in order. */
    breaks(): HTMLElement[] { return Array.from(E().el.querySelectorAll(':scope > .sect-break')) as HTMLElement[]; },
    /** The last section's settings: the document's. */
    lastProps(): SectProps {
      const s = App.doc.settings || ({} as DocSettings), x = s.sect || {};
      const p = parse(JSON.stringify({ hf: x.hf || {}, titlePg: x.titlePg, pgFmt: x.pgFmt, pgStart: x.pgStart }));
      const link: string[] = Array.isArray(x.link) ? x.link : [];
      delete p.hf.header; delete p.hf.footer;
      if (!link.includes('header')) p.hf.header = App.doc.header || '';
      if (!link.includes('footer')) p.hf.footer = App.doc.footer || '';
      return p;
    },
    /** The sections, in order, with their settings. */
    list(): Section[] {
      const bs = S.breaks(), out: Section[] = [];
      bs.forEach((b, i) => out.push({ i, el: b, props: parse(b.getAttribute('data-sect')), start: i ? startOf(bs[i - 1]) : 'next' }));
      out.push({ i: bs.length, el: null, props: S.lastProps(), start: bs.length ? startOf(bs[bs.length - 1]) : 'next' });
      return out;
    },
    /** Write a section's settings back (to its break, or to the document for the last section). */
    write(sec: Section, p: SectProps) {
      sec.props = p;
      if (sec.el) { sec.el.setAttribute('data-sect', serialize(p)); known.set(sec.el, sec.el.getAttribute('data-sect')); return; }
      const s = App.doc.settings, x: any = {}, hf: any = {};
      ['headerFirst', 'footerFirst', 'headerEven', 'footerEven'].forEach((k) => { if (p.hf[k] != null) hf[k] = p.hf[k]; });
      if (Object.keys(hf).length) x.hf = hf;
      const link = ['header', 'footer'].filter((k) => p.hf[k] == null);
      if (link.length) x.link = link;
      if (p.titlePg) x.titlePg = true;
      if (p.pgFmt && p.pgFmt !== 'decimal') x.pgFmt = p.pgFmt;
      if (p.pgStart != null) x.pgStart = p.pgStart;
      App.doc.header = p.hf.header != null ? p.hf.header : '';
      App.doc.footer = p.hf.footer != null ? p.hf.footer : '';
      if (Object.keys(x).length) s.sect = x; else delete s.sect;
    },
    /** A header or footer as a section shows it, following Link to Previous: its HTML and the section that has it (the
     *  first section when none has: typing into it gives it one). */
    resolve(secs: Section[], i: number, kind: HFKind): { html: string; src: number } {
      for (let k = Math.min(i, secs.length - 1); k >= 0; k--) { const v = secs[k].props.hf[kind]; if (v != null) return { html: v, src: k }; }
      return { html: '', src: 0 };
    },
    /** Change a header or footer of a section (the one that has it, after Link to Previous). */
    setHF(src: number, kind: HFKind, html: string) {
      const secs = S.list(), sec = secs[Math.max(0, Math.min(src, secs.length - 1))];
      const p = copy(sec.props);
      p.hf[kind] = html;
      S.write(sec, p);
    },
    /** Whether a document has any section settings beyond one plain header and footer (Word files and saving use it). */
    any() { const s = App.doc.settings || ({} as DocSettings); return !!(S.breaks().length || s.sect || s.evenOdd); },

    /* ---------------- pages ---------------- */
    /** A page number in a section's format: 1, - 1 -, a, A, i, I, ١, أ (letters), أ (abjad). */
    fmtPage(n: number, fmt?: string) {
      if (!fmt || fmt === 'decimal') return String(n);
      if (fmt === 'dash') return '- ' + n + ' -';
      return n < 1 ? String(n) : App.notes.fmtNum(n, fmt);
    },
    /** After the pages are laid out: each page's sections (header, footer), whether it is a section's first page, and
     *  its number (from 1, or a section's own first number, on from the page before otherwise). */
    pages(n: number, g: any, secs: Section[]): PageInfo[] {
      const startY = [0];
      for (let k = 1; k < secs.length; k++) {
        const b = secs[k - 1].el;
        startY[k] = secs[k].start === 'cont' ? b.offsetTop : b.offsetTop + b.offsetHeight;
      }
      const secAt = (y: number) => { let k = 0; while (k + 1 < startY.length && startY[k + 1] <= y + 0.5) k++; return k; };
      const firstPage = startY.map((y) => Math.max(0, Math.floor((y + 0.5) / g.STEP))); // a section after the last page: none
      const out: PageInfo[] = [];
      let num = 0;
      for (let i = 0; i < n; i++) {
        const top = i * g.STEP, hs = secAt(top), fs = secAt(top + g.CH - 1);
        let restart: number = null;
        for (let k = 0; k < secs.length; k++) if (firstPage[k] === i && secs[k].props.pgStart != null) restart = secs[k].props.pgStart;
        num = restart != null ? restart : i === 0 ? 1 : num + 1;
        out.push({ hs, fs, first: firstPage[hs] === i, firstF: firstPage[fs] === i, num });
      }
      return out;
    },
    /** Which of its section's headers (or footers) a page shows: the first page's (Different First Page), the even
     *  pages' (Different Odd & Even Pages: by the page's number, as in Word), or the usual one. */
    variant(secs: Section[], info: PageInfo, kind: 'header' | 'footer'): HFKind {
      const k = kind === 'header' ? info.hs : info.fs, first = kind === 'header' ? info.first : info.firstF;
      const sec = secs[Math.min(k, secs.length - 1)];
      if (first && sec && sec.props.titlePg) return (kind + 'First') as HFKind;
      if (App.doc.settings.evenOdd && info.num % 2 === 0) return (kind + 'Even') as HFKind;
      return kind;
    },
    /** A page's number as its header (or footer) shows it, in that section's format. */
    label(secs: Section[], info: PageInfo, kind?: 'header' | 'footer') {
      const sec = secs[Math.min(kind === 'footer' ? info.fs : info.hs, secs.length - 1)];
      return S.fmtPage(info.num, sec && sec.props.pgFmt);
    },
    /** Layout state for one pass over the document: the breaks as they are laid out, for the page numbers that decide
     *  whether an even- or odd-page break needs a blank page. */
    state(secs: Section[]) { return { secs, k: 0, starts: [{ page: 0, start: secs[0].props.pgStart }] as { page: number; start: number }[] }; },
    numberAt(st: { starts: { page: number; start: number }[] }, p: number): number {
      for (let j = st.starts.length - 1; j >= 0; j--) {
        const s = st.starts[j];
        if (s.page > p) continue;
        const base = s.start != null ? s.start : s.page > 0 ? S.numberAt({ starts: st.starts.slice(0, j) }, s.page - 1) + 1 : 1;
        return base + (p - s.page);
      }
      return p + 1;
    },
    /** A section break laid out: a new page (and a blank one when an even or odd page is wanted and the next page's
     *  number is not), nothing for a continuous one. */
    layoutBreak(el: HTMLElement, g: any, st: any) {
      const k = st.k++, next: Section = st.secs[k + 1];
      const nextStart = next ? next.props.pgStart : undefined;
      el.style.height = '0px';
      const top = el.offsetTop, p = Math.floor(top / g.STEP);
      const type = startOf(el);
      if (type === 'cont') { st.starts.push({ page: p, start: nextStart }); return; }
      let target = p + 1;
      if ((type === 'even' || type === 'odd') && nextStart == null) {
        const n1 = S.numberAt(st, p) + 1;
        if ((n1 % 2 === 0) !== (type === 'even')) target++;
      }
      el.style.height = Math.max(0, target * g.STEP - top) + 'px';
      st.starts.push({ page: target, start: nextStart });
    },

    /* ---------------- where the caret is ---------------- */
    /** The section the caret is in (or the header or footer being edited is shown for). */
    current(): number {
      const ed = E(), hf = ed.hfActive;
      if (hf && hf.dataset.sec != null) return +hf.dataset.sec || 0;
      const bs = S.breaks();
      if (!bs.length) return 0;
      const r = Sel.range();
      let n: Node = r ? r.startContainer : null;
      if (!n || !ed.el.contains(n)) { const pg = App.layout.currentPage() - 1, info = App.layout.pageInfo[pg]; return info ? info.hs : 0; }
      for (let i = 0; i < bs.length; i++) if (bs[i].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING) return i;
      return bs.length;
    },
    /** The header or footer being edited: its section, which of its headers, and the section that has it. */
    editing(): { el: HTMLElement; sec: number; kind: HFKind; src: number } | null {
      const el = E().hfActive;
      if (!el || el.dataset.var == null) return null;
      return { el, sec: +el.dataset.sec || 0, kind: el.dataset.var as HFKind, src: +el.dataset.src || 0 };
    },

    /* ---------------- breaks: inserting, deleting ---------------- */
    /** Layout › Breaks › Section Breaks: a break at the caret. The section before it keeps the settings; the one after it
     *  shows the same headers and footers through Link to Previous and numbers its pages on, as in Word. */
    insertBreak(type: SectStart) {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      const cur = S.current();
      ed.change(() => {
        const secs = S.list(), sec = secs[Math.min(cur, secs.length - 1)];
        const br = U.el('div', { class: 'sect-break', contenteditable: 'false', 'data-type': type, 'data-sect': serialize(sec.props) });
        const rest = copy(sec.props);
        rest.hf = {};
        delete rest.pgStart;
        S.write(sec, rest);
        const frag = document.createDocumentFragment();
        frag.appendChild(br);
        ed.insertFragment(frag);
        // in columns: the column section is split at the break (a break is never inside one)
        const cols = br.parentElement;
        if (cols && cols.classList.contains('cols') && cols.parentElement === ed.el) {
          const after = cols.cloneNode(false) as HTMLElement;
          while (br.nextSibling) after.appendChild(br.nextSibling);
          cols.after(br);
          if (after.firstChild) br.after(after);
          if (!cols.firstChild) cols.remove();
        }
        known.set(br, br.getAttribute('data-sect'));
        // the caret after the break
        let nx = br.nextElementSibling as HTMLElement;
        if (!nx) { nx = U.el('p'); nx.appendChild(document.createElement('br')); br.after(nx); }
        Sel.caretStart(nx.classList.contains('cols') ? (nx.firstElementChild as HTMLElement) || nx : nx);
      });
      S.remember();
    },
    /** Note the breaks there are now (after loading a document, undo, or a change). */
    remember() {
      known.clear();
      order = S.breaks();
      order.forEach((b) => known.set(b, b.getAttribute('data-sect') || ''));
    },
    /** After an edit: a break that was deleted leaves its section's own headers and footers to the section after it
     *  where that one showed them through Link to Previous (so deleting a break never loses a header). */
    check() {
      const now = S.breaks();
      if (now.length === order.length && now.every((b, i) => b === order[i])) { now.forEach((b) => known.set(b, b.getAttribute('data-sect') || '')); return; }
      const gone = order.filter((b) => !b.isConnected || !now.includes(b));
      if (gone.length) {
        for (let gi = gone.length - 1; gi >= 0; gi--) {
          const b = gone[gi], p = parse(known.get(b) || '');
          // the section after it: the first break after it in the old order that is still there, else the last section
          const idx = order.indexOf(b);
          let nextEl: HTMLElement = null;
          for (let j = idx + 1; j < order.length; j++) if (now.includes(order[j])) { nextEl = order[j]; break; }
          const secs = S.list(), sec = nextEl ? secs.find((s) => s.el === nextEl) : secs[secs.length - 1];
          if (!sec) continue;
          const q = copy(sec.props);
          let changed = false;
          KINDS.forEach((k) => { if (q.hf[k] == null && p.hf[k] != null) { q.hf[k] = p.hf[k]; changed = true; } });
          if (changed) S.write(sec, q);
        }
      }
      order = now;
      known.clear();
      now.forEach((b) => known.set(b, b.getAttribute('data-sect') || ''));
    },

    /* ---------------- the Header & Footer tab ---------------- */
    /** Change the settings of the current section (or of the document: even and odd pages), then lay the pages out. */
    change(fn: (p: SectProps, sec: Section) => void) {
      const cur = S.current();
      const ed = E();
      const run = () => {
        const secs = S.list(), sec = secs[Math.min(cur, secs.length - 1)];
        const p = copy(sec.props);
        fn(p, sec);
        S.write(sec, p);
      };
      if (ed.hfActive) { App.history.before(); run(); App.layout._hfVersion++; App.layout.paginate(); App.history.commit(); ed.updateState(); return; }
      ed.change(run, { focus: false });
    },
    /** Different First Page (the current section's). */
    toggleFirst() { S.change((p) => { p.titlePg = !p.titlePg; }); S.reenter(); },
    /** Different Odd & Even Pages (the document's). */
    toggleOddEven() {
      const ed = E();
      const run = () => { const st = App.doc.settings; if (st.evenOdd) delete st.evenOdd; else st.evenOdd = true; };
      if (ed.hfActive) { App.history.before(); run(); App.layout._hfVersion++; App.layout.paginate(); App.history.commit(); ed.updateState(); }
      else ed.change(run, { focus: false });
      S.reenter();
    },
    /** After Different First Page or Odd & Even changed while a header was edited: edit the one now on that page. */
    reenter() {
      const ed = E(), el = ed.hfActive;
      if (!el) return;
      const kind = el.dataset.kind, sh = el.closest('.sheet');
      const i = sh ? Array.from(sh.parentElement.children).indexOf(sh) : 0;
      App.layout.exitHF(true);
      App.layout.enterHF(kind, i);
    },
    /** Link to Previous: off copies what shows into the section's own header; on deletes its own one (after asking, as
     *  Word does) so the section before shows through. */
    async toggleLink() {
      const e = S.editing();
      if (!e || e.sec === 0) return;
      const secs = S.list(), sec = secs[e.sec], own = sec.props.hf[e.kind] != null;
      if (own) {
        const ok = await App.ui.confirm({ message: t('hf.relinkAsk'), buttons: [{ id: 'yes', label: t('dlg.yes'), primary: true }, { id: 'no', label: t('dlg.no') }] });
        if (ok !== 'yes') { E().focus(); return; }
      }
      const kind = e.el.dataset.kind, sh = e.el.closest('.sheet');
      const i = sh ? Array.from(sh.parentElement.children).indexOf(sh) : 0;
      App.layout.exitHF(true);
      App.history.before();
      const secs2 = S.list(), sec2 = secs2[e.sec], p = copy(sec2.props);
      if (own) delete p.hf[e.kind];
      else p.hf[e.kind] = S.resolve(secs2, e.sec, e.kind).html;
      S.write(sec2, p);
      App.layout._hfVersion++;
      App.layout.paginate();
      App.history.commit();
      App.layout.enterHF(kind, i);
    },
    linked(): boolean { const e = S.editing(); if (!e || e.sec === 0) return false; const secs = S.list(); return secs[e.sec] && secs[e.sec].props.hf[e.kind] == null; },
    /** Previous / Next: the header (or footer) of the section before or after this one, on its first page. */
    go(dir: 1 | -1) {
      const e = S.editing();
      if (!e) return;
      const L = App.layout, info = L.pageInfo, kind = e.el.dataset.kind;
      const sh = e.el.closest('.sheet'), i = sh ? Array.from(sh.parentElement.children).indexOf(sh) : 0;
      const secOf = (p: number) => (kind === 'footer' ? info[p].fs : info[p].hs);
      let j = i + dir;
      while (j >= 0 && j < info.length && secOf(j) === secOf(i)) j += dir;
      if (j < 0 || j >= info.length) return;
      if (dir < 0) { const s = secOf(j); while (j > 0 && secOf(j - 1) === s) j--; } // that section's first page
      L.enterHF(kind, j);
      L.scrollToPage(j + 1);
    },
    /** Go to Header / Go to Footer: the other one on the same page. */
    goTo(kind: 'header' | 'footer') {
      const el = E().hfActive;
      if (!el || el.dataset.kind === kind) return;
      const sh = el.closest('.sheet'), i = sh ? Array.from(sh.parentElement.children).indexOf(sh) : 0;
      App.layout.enterHF(kind, i);
    },

    /** Format Page Numbers: the current section's number format, and whether it goes on from the section before or
     *  starts at a number. */
    formatDialog() {
      const UI = App.ui, el = U.el;
      const cur = S.current(), secs = S.list(), sec = secs[Math.min(cur, secs.length - 1)];
      const p = sec.props;
      const samples = (f: string) => [1, 2, 3].map((n) => S.fmtPage(n, f)).join(', ') + ', …';
      const fmt = UI.select(PG_FMTS.map((f) => ({ value: f, label: samples(f) })), p.pgFmt || 'decimal') as HTMLSelectElement;
      const radio = (on: boolean) => { const r = el('input', { type: 'radio', name: 'pgnum' }) as HTMLInputElement; r.checked = on; return r; };
      const cont = radio(p.pgStart == null), at = radio(p.pgStart != null);
      const start = UI.num(p.pgStart != null ? p.pgStart : 1, { min: 0, step: 1 }) as HTMLInputElement;
      const sync = () => { start.disabled = !at.checked; };
      [cont, at].forEach((r) => r.addEventListener('change', sync));
      start.addEventListener('focus', () => { at.checked = true; sync(); });
      sync();
      const body = el('div', { class: 'form pgnum-dlg' },
        UI.field(t('pgnum.format'), fmt),
        el('div', { class: 'fs-title', text: t('pgnum.numbering') }),
        el('label', { class: 'chk' }, cont, el('span', { text: t('pgnum.continue') })),
        el('div', { class: 'pgnum-at' }, el('label', { class: 'chk' }, at, el('span', { text: t('pgnum.startAt') })), start));
      UI.dialog({
        title: t('pgnum.title'), width: 360, body,
        buttons: [{
          label: t('dlg.ok'), primary: true, action: () => {
            const f = fmt.value, st = at.checked ? Math.max(0, Math.floor(+start.value || 0)) : null;
            setTimeout(() => S.change((q) => { if (f === 'decimal') delete q.pgFmt; else q.pgFmt = f; if (st == null) delete q.pgStart; else q.pgStart = st; }), 0);
          },
        }, { label: t('dlg.cancel'), cancel: true }],
      });
    },
  };
  export const sections = S;

  const body = (s: EditorState) => !s.hf && !s.note && !s.shapeText && !s.inTable;
  App.commands.registerAll({
    sectNext: { label: 'sect.next', tip: 'tip.sectNext', icon: 'sectNext', run: () => S.insertBreak('next'), enabled: body },
    sectCont: { label: 'sect.cont', tip: 'tip.sectCont', icon: 'sectCont', run: () => S.insertBreak('cont'), enabled: body },
    sectEven: { label: 'sect.even', tip: 'tip.sectEven', icon: 'sectEven', run: () => S.insertBreak('even'), enabled: body },
    sectOdd: { label: 'sect.odd', tip: 'tip.sectOdd', icon: 'sectOdd', run: () => S.insertBreak('odd'), enabled: body },
    hfFirst: { label: 'hf.diffFirst', tip: 'tip.hfFirst', icon: 'header', run: () => S.toggleFirst(), active: () => { const secs = S.list(); return !!(secs[Math.min(S.current(), secs.length - 1)] || secs[0]).props.titlePg; } },
    hfOddEven: { label: 'hf.diffOddEven', tip: 'tip.hfOddEven', icon: 'header', run: () => S.toggleOddEven(), active: () => !!App.doc.settings.evenOdd },
    hfLink: { label: 'hf.link', tip: 'tip.hfLink', icon: 'hfLink', run: () => S.toggleLink(), active: () => S.linked(), enabled: (s) => !!s.hf && !!S.editing() && S.editing().sec > 0 },
    hfPrev: { label: 'hf.prev', tip: 'tip.hfPrev', icon: 'hfPrev', run: () => S.go(-1), enabled: (s) => !!s.hf },
    hfNext: { label: 'hf.next', tip: 'tip.hfNext', icon: 'hfNext', run: () => S.go(1), enabled: (s) => !!s.hf },
    hfGoHeader: { label: 'hf.goHeader', tip: 'tip.hfGoHeader', icon: 'header', run: () => S.goTo('header'), enabled: (s) => !!s.hf && !!E().hfActive && E().hfActive.dataset.kind !== 'header' },
    hfGoFooter: { label: 'hf.goFooter', tip: 'tip.hfGoFooter', icon: 'footer', run: () => S.goTo('footer'), enabled: (s) => !!s.hf && !!E().hfActive && E().hfActive.dataset.kind !== 'footer' },
    pageNumFormat: { label: 'pgnum.menu', icon: 'pageNumber', run: () => S.formatDialog() },
  });
}

/* Qalam — page layout ("Print Layout" view): pages, pagination, zoom, header/footer, footnote room, ruler and printing.
 *
 * How pagination works: the document is ONE contenteditable element laid over a stack of page "sheets".
 * Before it, in the same block formatting context, we put invisible floats: a zero-width float the
 * height of a page's text area, then a full-width float covering [bottom margin + gap + top margin].
 * Lines of text cannot overlap the full-width floats, so the browser itself pushes each line that
 * doesn't fit onto the next page — real line-by-line pagination with no DOM surgery.
 * Tables (which avoid floats as a whole) and page breaks get a little extra help in paginate().
 * Columns (columns.ts) are boxes the flow treats like tables, one per page.
 * Footnotes: a page's gap float starts higher by the room its footnotes need (noteRes, from App.notes.plan), so its
 * text ends above them; the notes themselves are drawn on the sheet (App.notes.placeFoot).
 * Text wrapping (pictures/shapes with Square, Tight, Through or Top and Bottom wrapping) uses the same trick:
 * the object's area becomes an extra float in that sequence (left or right side, or full width), so lines
 * flow beside or below it. Objects move with their paragraph, so paginate() repeats until positions settle. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const GAP = 18; // px between sheets on screen
  const PAPERS = { A4: [595.28, 841.89], A3: [841.89, 1190.55], A5: [419.53, 595.28], B5: [498.9, 708.66], Letter: [612, 792], Legal: [612, 1008], Executive: [522, 756], Tabloid: [792, 1224] };
  const MARGINS = { normal: [72, 72, 72, 72], narrow: [36, 36, 36, 36], moderate: [72, 72, 54, 54], wide: [72, 72, 144, 144] }; // top, bottom, left, right (pt)
  const $ = (id) => document.getElementById(id);
  let workspace, zoomer, docroot, sheets, flow, floats, editor;

  /** A font with fallbacks of the same kind, for fonts this computer may lack (Office fonts in Word files): serif fonts
   *  (Cambria, Times…) fall back to a serif, code fonts to a monospace, the rest to Arial. */
  const SERIF_RE = /^(cambria|times|georgia|garamond|book antiqua|bookman|palatino|constantia|baskerville|didot|hoefler|traditional arabic|simplified arabic|sakkal majalla|arabic typesetting|amiri|scheherazade|lotus|mitra|nazanin|badr)/i;
  const MONO_RE = /^(consolas|courier|lucida console|menlo|monaco|andale mono)/i;
  const fontStack = (name) => {
    const q = `"${String(name).replace(/"/g, '')}"`;
    if (MONO_RE.test(name)) return `${q}, Menlo, Consolas, "Courier New", monospace`;
    if (SERIF_RE.test(name)) return `${q}, "Times New Roman", Georgia, "Geeza Pro", serif`;
    return `${q}, Arial, "Geeza Pro", "SF Arabic", sans-serif`;
  };

  const L = {
    /** Repaginates at most once per frame (set up in init). */
    schedule: undefined as () => void,
    rulerVisible: undefined as boolean,
    _gz: undefined as number,   // zoom when a pinch gesture started
    _excl: undefined as any[],   // text-wrap exclusions of the last pagination
    _typedAt: 0,                 // when the text was last typed in (performance.now())
    PAPERS, MARGINS, GAP, fontStack,
    zoom: 1, pages: 1, view: 'print', g: null, floatCount: 0, _floatKey: '', _hfVersion: 0,
    /** Space kept free at the bottom of each page for its footnotes (px), from App.notes.plan. */
    noteRes: [] as number[],
    _tocAgain: false,
    /** The sections (sections.ts) and, after the last layout, each page's sections and number. */
    secs: [] as Section[],
    pageInfo: [] as PageInfo[],

    init() {
      workspace = $('workspace'); zoomer = $('zoomer'); docroot = $('docroot'); sheets = $('sheets');
      flow = $('flow'); floats = $('pg-floats'); editor = $('editor');
      this.zoom = App.prefs.get('zoom', 1);
      this.rulerVisible = App.prefs.get('ruler', true);
      this.schedule = U.rafThrottle(() => this.paginate());
      if (window.ResizeObserver) new ResizeObserver(() => this.schedule()).observe(editor);
      window.addEventListener('resize', U.rafThrottle(() => { if (this.view === 'web') this.applySettings(); this.drawRuler(); }));
      workspace.addEventListener('scroll', U.rafThrottle(() => { this.drawRuler(); App.emit('scroll'); }));
      editor.addEventListener('input', () => { this._typedAt = performance.now(); }); // for keepCaretInView
      workspace.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
      workspace.addEventListener('gesturestart', (e) => { e.preventDefault(); this._gz = this.zoom; });
      workspace.addEventListener('gesturechange', (e) => { e.preventDefault(); this.setZoom(this._gz * e.scale); });
      workspace.addEventListener('mousedown', (e) => {
        if (e.target === workspace || e.target === zoomer) { e.preventDefault(); App.editor.focus(); }
      });
      docroot.addEventListener('dblclick', (e) => this.onDblClick(e));
      docroot.addEventListener('mousedown', (e) => this.onMouseDown(e));
      App.on('selection', U.rafThrottle(() => this.drawRuler()));
      App.on('lang', () => {
        this.breakLabels();
        editor.setAttribute('lang', App.i18n.textLang(App.doc.settings.dir === 'ltr' ? 'ltr' : 'rtl'));   // left-to-right text follows the interface (German or English)
        this._hfVersion++;
        this.renderSheets();
      });
      if (App.prefs.get('showMarks', false)) docroot.classList.add('show-marks');
    },

    /** What Show/Hide ¶ writes on breaks, in the interface's language. */
    breakLabels() {
      const v = (name, key) => docroot.style.setProperty(name, JSON.stringify(t(key)));
      v('--pb-label', 'cmd.pageBreak'); v('--cb-label', 'cmd.colBreak');
      v('--sb-next', 'sect.markNext'); v('--sb-cont', 'sect.markCont'); v('--sb-even', 'sect.markEven'); v('--sb-odd', 'sect.markOdd');
    },
    /** Paper size in points, orientation applied. */
    paperPt() {
      const s = App.doc.settings;
      let [w, h] = s.size === 'custom' ? [s.width || 595.28, s.height || 841.89] : PAPERS[s.size] || PAPERS.A4;
      if (s.orientation === 'landscape' ? w < h : w > h) [w, h] = [h, w];
      return [w, h];
    },
    geom() {
      const s = App.doc.settings, px = (v) => Math.round(U.ptToPx(v));
      const [w, h] = this.paperPt();
      const m = s.margins;
      const PW = px(w), PH = px(h), MT = px(m.top), MB = px(m.bottom), ML = px(m.left), MR = px(m.right);
      const CH = Math.max(48, PH - MT - MB), CW = Math.max(48, PW - ML - MR);
      return { PW, PH, MT, MB, ML, MR, CW, CH, D: PH - CH + GAP, STEP: PH + GAP, HD: px(s.headerDist || 36), FD: px(s.footerDist || 36) };
    },

    /** Apply document settings (paper, margins, direction, default font) and repaginate. */
    applySettings() {
      const s = App.doc.settings;
      editor.setAttribute('dir', s.dir || 'rtl');
      editor.setAttribute('lang', App.i18n.textLang(s.dir === 'ltr' ? 'ltr' : 'rtl'));
      editor.style.fontFamily = fontStack(s.font || 'Arial');
      editor.style.fontSize = (s.fontSize || 14) + 'pt';
      editor.style.tabSize = s.tabStop > 0 ? s.tabStop + 'pt' : ''; // a Word file's default tab stops (else every 0.5 inch)
      this.breakLabels();
      const g = (this.g = this.geom());
      if (this.view === 'web') {
        const mw = this.markupWidth(), left = mw && App.comments.side() === 'left';
        const phone = App.mobile && App.mobile.on, pad = phone ? 14 : 32; // a phone's Mobile View: a narrow margin (ui/mobile.ts)
        const w = Math.max(phone ? 200 : 320, workspace.clientWidth - 2 * pad - mw);
        docroot.classList.add('web');
        Object.assign(flow.style, { left: (left ? pad + mw : pad) + 'px', top: (phone ? 14 : 24) + 'px', width: w + 'px' });
        docroot.style.width = w + 2 * pad + mw + 'px';
        editor.style.minHeight = Math.max(200, workspace.clientHeight - 72) + 'px';
      } else {
        docroot.classList.remove('web');
        Object.assign(flow.style, { left: g.ML + 'px', top: g.MT + 'px', width: g.CW + 'px' });
        docroot.style.width = g.PW + 'px';
        editor.style.minHeight = g.CH + 'px';
      }
      editor.style.setProperty('--content-h', g.CH + 'px');
      this._floatKey = '';
      this._hfVersion++;
      if (App.tabStops) App.tabStops.invalidate(); // the margins may have moved: tabs are measured again
      this.paginate();
    },

    /* ---------------- pagination ---------------- */
    paginate() {
      if (!this.g) return;
      if (App.tableStyles) App.tableStyles.decorateAll(editor); // table styles mark their cells before the layout is measured
      if (App.captions) App.captions.update(); // caption numbers, and what cross-references show (page numbers after the layout)
      if (App.toc) App.toc.build(); // tables of contents and of figures: their entries (pages come after the layout)
      if (App.tabStops) App.tabStops.layout(editor); // tabs to their tab stops before the lines are measured
      const N = App.notes;
      if (N) { N.number(); N.placeEnd(); } // note numbers first (their widths count), endnotes after the text
      if (this.view === 'web') {
        if (App.columns) App.columns.flatten(); // Web Layout: one column, as in Word
        this.clearArtifacts();
        floats.innerHTML = ''; this._floatKey = '';
        sheets.innerHTML = '';
        flow.style.height = ''; // as tall as the text (Print Layout sets it to the pages)
        this.pages = 1;
        const h = Math.max(workspace.clientHeight - 48, editor.offsetHeight + 72);
        docroot.style.height = h + 'px';
        this.applyZoom();
        if (N) N.placeFoot();
        if (App.sections) { this.secs = App.sections.list(); this.pageInfo = [{ hs: 0, fs: 0, first: true, firstF: true, num: 1 }]; }
        App.emit('layout');
        return;
      }
      const g = this.g, pagesBefore = this.pages;
      const secs = App.sections ? App.sections.list() : null; // section breaks: a new page, a blank one for an even or odd page
      this.clearArtifacts();
      // floats for the text's pages and a few more; kept while the text shrinks a little (not rebuilt for every line),
      // fewer when far fewer are needed (a long document emptied, another document opened)
      const need = Math.max(Math.ceil(editor.offsetHeight / g.CH) + 3, 4);
      let count = this.floatCount >= need && this.floatCount <= need + 8 ? this.floatCount : need;
      let excl = this._excl || [], pages = this.pages;
      // footnotes: each page keeps room at its bottom for the notes of the marks on it (App.notes.plan), which moves
      // lines and so marks: lay the pages out again until the rooms settle
      let res: number[] = N && N.any('foot') ? this.noteRes || [] : [];
      const pass: NotePass = { inc: new Set() };
      for (let np = 0; ; np++) {
        this.noteRes = res;
        for (let attempt = 0; attempt < 10; attempt++) {
          const suppressed = new Set();
          this._excl = excl;
          this.buildFloats(count, suppressed);
          const kids = editor.children;
          const sst = secs && App.sections.state(secs);
          for (let i = 0; i < kids.length; i++) {
            const el = kids[i];
            if (sst && el.classList.contains('sect-break')) App.sections.layoutBreak(el, g, sst);
            else if (el.classList.contains('page-break') || el.classList.contains('col-break')) this.layoutBreak(el, g); // a column break outside columns: the next page
            else if (el.tagName === 'TABLE') this.layoutTable(el, g, suppressed);
            else if (App.columns && el.classList.contains('cols') && !el.classList.contains('q-colfrag')) App.columns.layout(el, g, (k) => (this.noteRes && this.noteRes[k]) || 0); // columns: a box per page
          }
          const h = editor.offsetHeight;
          pages = Math.max(1, Math.floor(Math.max(0, h - 1) / g.STEP) + 1);
          if (pages + 2 > count) { this.clearArtifacts(); count = pages + 6; continue; }
          // wrapped objects move with their paragraphs: recompute their areas until they stop moving
          const next = App.shapes ? App.shapes.exclusions() : [];
          if (sameExcl(next, excl) || attempt === 9) break;
          excl = next;
          this.clearArtifacts();
        }
        const nextRes = N ? N.plan(res, pass, pages) : null;
        if (!nextRes) break;
        if (np >= 15) { this.schedule(); break; } // not settled yet: go on in the next frame
        res = nextRes;
        this.clearArtifacts();
      }
      this.pages = pages;
      if (secs) { this.secs = secs; this.pageInfo = App.sections.pages(pages, g, secs); } // each page's header, footer and number
      this.renderSheets();
      if (pages > pagesBefore && performance.now() - this._typedAt < 1500) this.keepCaretInView();
      if (N) N.placeFoot();
      // a table of contents' page numbers and cross-references to pages, now that the pages are known; once more if that
      // changed them (a table's height, a line's width)
      const tocMoved = !!(App.toc && App.toc.pages()), refsMoved = !!(App.captions && App.captions.pages());
      if ((tocMoved || refsMoved) && !this._tocAgain) { this._tocAgain = true; try { this.paginate(); } finally { this._tocAgain = false; } return; }
      App.emit('layout');
    },

    buildFloats(count, suppressed) {
      const g = this.g, excl = this._excl || [];
      const r = (k) => (this.noteRes && this.noteRes[k]) || 0; // a page's footnote room: its gap starts that much higher
      const key = count + '|' + Array.from(suppressed).sort((a, b) => a - b).join(',') + '|' + g.CH + '|' + g.D + '|' + excl.map((e) => e.side + e.top.toFixed(1) + ':' + e.bottom.toFixed(1) + ':' + e.w.toFixed(1)).join(',') + '|' + (this.noteRes || []).join(',');
      if (key === this._floatKey) return;
      this._floatKey = key;
      this.floatCount = count;
      if (!excl.length) {
        let html = '', sp = g.CH - r(0);
        for (let k = 0; k < count; k++) {
          if (suppressed.has(k)) { sp += g.D + r(k) + g.CH - r(k + 1); continue; }
          html += `<div class="pg-sp" style="height:${sp}px"></div><div class="pg-gap" style="height:${g.D + r(k)}px"></div>`;
          sp = g.CH - r(k + 1);
        }
        floats.innerHTML = html;
        return;
      }
      // Left side: page gaps (full width) and left exclusions; right side: right exclusions.
      // Each side becomes a gap-free column of floats (zero-width spacers in between); both columns are then
      // written in order of their top edge, which keeps every float exactly where it belongs.
      const left = [], right = [];
      for (let k = 0; k < count; k++) if (!suppressed.has(k)) left.push({ top: k * g.STEP + g.CH - r(k), bottom: (k + 1) * g.STEP, w: Infinity });
      excl.forEach((e) => (e.side === 'right' ? right : left).push({ top: e.top, bottom: e.bottom, w: e.w }));
      const column = (items, side) => {
        const pts = Array.from(new Set<number>(items.flatMap((x) => [x.top, x.bottom]))).sort((a, b) => a - b);
        const segs = [];
        for (let q = 0; q < pts.length - 1; q++) {
          const a = pts[q], b = pts[q + 1];
          if (b - a < 0.01) continue;
          let w = 0;
          for (const x of items) if (x.top <= a + 0.001 && x.bottom >= b - 0.001) w = Math.max(w, x.w);
          if (w <= 0) continue;
          const last = segs[segs.length - 1];
          if (last && Math.abs(last.bottom - a) < 0.01 && last.w === w) last.bottom = b; else segs.push({ top: a, bottom: b, w });
        }
        const out = [];
        let y = 0;
        const spacer = side === 'left' ? 'pg-sp' : 'pg-spr', box = side === 'left' ? 'pg-ex' : 'pg-exr';
        for (const sgm of segs) {
          if (sgm.top > y + 0.01) out.push({ top: y, html: `<div class="${spacer}" style="height:${U.round(sgm.top - y, 3)}px"></div>` });
          const h = U.round(sgm.bottom - sgm.top, 3);
          out.push({ top: sgm.top, html: sgm.w === Infinity ? (side === 'left' ? `<div class="pg-gap" style="height:${h}px"></div>` : `<div class="${box}" style="height:${h}px;width:100%"></div>`) : `<div class="${box}" style="height:${h}px;width:${U.round(Math.min(sgm.w, g.CW), 2)}px"></div>` });
          y = sgm.bottom;
        }
        return out;
      };
      const all = column(left, 'left').concat(column(right, 'right')).sort((a, b) => a.top - b.top);
      floats.innerHTML = all.map((x) => x.html).join('');
    },

    /** A page break fills the rest of its page, so what follows starts on the next page. */
    layoutBreak(el, g) {
      el.style.height = '0px';
      const top = el.offsetTop;
      const p = Math.floor(top / g.STEP);
      el.style.height = Math.max(0, (p + 1) * g.STEP - top) + 'px';
    },

    /** Tables avoid floats as a whole, so we place them ourselves: suppress the page gaps they cover
     *  and insert invisible spacer rows so rows that don't fit move to the next page. */
    layoutTable(tbl, g, suppressed) {
      const rows = Array.from(tbl.rows);
      if (!rows.length) return;
      const prev = tbl.previousElementSibling;
      let prevBottom = 0, prevMB = 0;
      if (prev) { prevBottom = prev.offsetTop + prev.offsetHeight; prevMB = parseFloat(getComputedStyle(prev).marginBottom) || 0; }
      const tMT = parseFloat(getComputedStyle(tbl).marginTop) || 0;
      const T = prevBottom + Math.max(prevMB, tMT);
      const fr = (k) => (this.noteRes && this.noteRes[k]) || 0; // the page's footnote room
      const p = Math.floor(T / g.STEP), cEnd = p * g.STEP + g.CH - fr(p);
      let start = T;
      if (T >= cEnd - 0.5 || (T + rows[0].offsetHeight > cEnd + 0.5 && T > p * g.STEP + 0.5)) {
        start = (p + 1) * g.STEP;
        tbl.style.marginTop = start - prevBottom + 'px';
        tbl.setAttribute('data-pg', '');
      }
      const cols = Math.max(1, App.tables.grid(tbl).cols);
      // Rows held together by a cell merged down over them move as one block: the spacer goes before the block's
      // first row (never inside the merged cell), unless the block already starts at the top of a page or on an
      // earlier one (it is taller than a page): then it runs on across the page edge.
      let spanEnd = -1, lead = 0;
      rows.forEach((r, i) => {
        if (i > spanEnd) lead = i;
        Array.from(r.cells).forEach((c) => { spanEnd = Math.max(spanEnd, i + (c.rowSpan || 1) - 1); });
        const top = start + r.offsetTop, h = r.offsetHeight;
        const q = Math.floor(top / g.STEP), qEnd = q * g.STEP + g.CH - fr(q);
        if (top + h <= qEnd + 0.5) return;
        const first = rows[lead], ftop = start + first.offsetTop;
        if (ftop <= q * g.STEP + 0.5 || Math.floor(ftop / g.STEP) !== q) return;
        const target = (q + 1) * g.STEP;
        const tr = document.createElement('tr');
        tr.className = 'pg-spacer';
        tr.setAttribute('contenteditable', 'false');
        const td = document.createElement('td');
        td.colSpan = cols;
        td.style.height = target - ftop + 'px';
        tr.appendChild(td);
        first.parentNode.insertBefore(tr, first);
        const actual = start + first.offsetTop;
        if (Math.abs(actual - target) > 0.5) td.style.height = Math.max(0, target - ftop + (target - actual)) + 'px';
      });
      const end = start + tbl.offsetHeight;
      for (let k = Math.floor(start / g.STEP); k * g.STEP + g.CH - fr(k) < end - 0.5; k++) suppressed.add(k);
      this.buildFloats(this.floatCount, suppressed);
    },

    /** Take the layout's and the selection's marks out of the document's HTML: a copy's (saving, undo, copying) or, with
     *  live, the page's own before it is laid out again, which keeps a selected shape and the text being typed in one. */
    stripArtifacts(c, live?) {
      c.querySelectorAll('tr.pg-spacer').forEach((n) => n.remove());
      c.querySelectorAll('[data-pg]').forEach((n) => { n.style.removeProperty('margin-top'); n.removeAttribute('data-pg'); if (!n.getAttribute('style')) n.removeAttribute('style'); });
      c.querySelectorAll('.page-break, .col-break, .sect-break').forEach((n) => { n.style.removeProperty('height'); if (!n.getAttribute('style')) n.removeAttribute('style'); });
      c.querySelectorAll('.q-mark').forEach((n) => n.remove());
      c.querySelectorAll('.q-selected').forEach((n) => { n.classList.remove('q-selected'); if (!n.className) n.removeAttribute('class'); });
      c.querySelectorAll('.cmt-on').forEach((n) => n.classList.remove('cmt-on'));
      c.querySelectorAll('.q-cellsel, .q-cellsel-on').forEach((n) => { n.classList.remove('q-cellsel', 'q-cellsel-on'); if (!n.className) n.removeAttribute('class'); });
      if (!live) {
        c.querySelectorAll('.shape.sel, .shape.editing').forEach((n) => n.classList.remove('sel', 'editing'));
        c.querySelectorAll('.shape-text[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
        c.querySelectorAll('.eq.eq-on').forEach((n) => n.classList.remove('eq-on')); // the equation being edited
      }
      c.querySelectorAll('ins[title], del[title], a[title]').forEach((n) => n.removeAttribute('title')); // hover tooltips
    },
    clearArtifacts() { this.stripArtifacts(editor, true); },
    cleanHTML(el) {
      const c = el.cloneNode(true);
      this.stripArtifacts(c);
      if (App.notes) App.notes.strip(c); // the notes as drawn after the text (they live in their marks)
      if (App.toc) App.toc.strip(c); // a table of contents' entries are built again from the headings
      if (App.columns) App.columns.merge(c); // columns: each section whole, as it is saved
      if (App.tabStops) App.tabStops.unwrap(c); // laid-out tabs are saved as plain tabs
      if (App.tableStyles) App.tableStyles.strip(c); // the marks of table styles are worked out again, not saved
      return c.innerHTML;
    },

    /* ---------------- sheets, header & footer ---------------- */
    renderSheets() {
      const g = this.g;
      if (this.view === 'web' || !g) return;
      const n = this.pages;
      if (App.sections) this.secs = App.sections.list(); // the headers' contents as they are now
      while (sheets.children.length < n) sheets.appendChild(this.makeSheet());
      while (sheets.children.length > n) {
        const s = sheets.lastChild;
        if (App.editor.hfActive && s.contains(App.editor.hfActive)) this.exitHF(true);
        s.remove();
      }
      for (let i = 0; i < n; i++) {
        const sh = sheets.children[i];
        sh.style.top = i * g.STEP + 'px';
        sh.style.width = g.PW + 'px';
        sh.style.height = g.PH + 'px';
        this.renderHF(sh, i, n);
      }
      docroot.style.height = n * g.STEP - GAP + 'px';
      // the text column ends with the last page: grown to hold the page floats past it, it made the window scroll on
      // into nothing (what reaches past it doesn't count for scrolling: ui.css #flow, contain: layout)
      flow.style.height = Math.max(0, n * g.STEP - GAP - g.MT) + 'px';
      this.applyZoom();
    },

    makeSheet() {
      const sh = U.el('div', { class: 'sheet' });
      ['header', 'footer'].forEach((kind) => sh.appendChild(U.el('div', { class: 'hf doc hf-' + kind, 'data-kind': kind })));
      const notes = U.el('div', { class: 'notes doc' }); // the page's footnotes (App.notes.placeFoot)
      notes.hidden = true;
      sh.appendChild(notes);
      return sh;
    },

    /** Which header or footer a page shows (sections.ts): its section, which of the section's headers, the section that
     *  has it (Link to Previous), and its HTML. */
    hfOf(i, kind) {
      const info = this.pageInfo[i], secs = this.secs;
      if (!App.sections || !info || !secs.length) return { sec: 0, v: kind, src: 0, html: App.doc[kind] || '' };
      const v = App.sections.variant(secs, info, kind), sec = Math.min(kind === 'header' ? info.hs : info.fs, secs.length - 1);
      const r = App.sections.resolve(secs, sec, v);
      return { sec, v, src: r.src, html: r.html };
    },
    /** A page's number as its header shows it (tables of contents, cross-references to pages). */
    pageLabel(i) {
      const info = this.pageInfo[i];
      return info && App.sections && this.secs.length ? App.sections.label(this.secs, info) : String(i + 1);
    },
    renderHF(sh, i, n) {
      const g = this.g, s = App.doc.settings;
      const multi = this.secs.length > 1;
      for (const el of sh.querySelectorAll('.hf')) {
        const kind = el.dataset.kind;
        const hf = this.hfOf(i, kind);
        el.style.left = g.ML + 'px';
        el.style.width = g.CW + 'px';
        if (kind === 'header') { el.style.top = g.HD + 'px'; el.style.bottom = ''; el.style.maxHeight = Math.max(20, g.MT - g.HD) + 'px'; }
        else { el.style.bottom = g.FD + 'px'; el.style.top = ''; el.style.maxHeight = Math.max(20, g.MB - g.FD) + 'px'; }
        el.setAttribute('dir', s.dir || 'rtl');
        el.style.fontFamily = fontStack(s.font || 'Arial');
        el.style.fontSize = (s.fontSize || 14) + 'pt';
        el.style.tabSize = s.tabStop > 0 ? s.tabStop + 'pt' : '';
        // Word's tab on the header being edited: First Page Header, Even Page Header, Odd Page Header, -Section 2-, and
        // Same as Previous when the section shows the one before's
        const vk = hf.v.replace(/^(header|footer)/, '') || (s.evenOdd ? 'Odd' : '');
        el.dataset.label = t('hf.' + kind + vk) + (multi ? ' ' + t('hf.section', { n: hf.sec + 1 }) : '');
        const linked = multi && hf.sec > 0 && this.secs[hf.sec].props.hf[hf.v] == null;
        if (linked) el.dataset.same = t('hf.same'); else delete el.dataset.same;
        const key = this._hfVersion + ':' + hf.src + ':' + hf.v;
        if (el !== App.editor.hfActive) {
          Object.assign(el.dataset, { sec: String(hf.sec), var: hf.v, src: String(hf.src) });
          if (el.dataset.v !== key || el._hfHtml !== hf.html) { // drawn again when what it shows changed
            el.innerHTML = hf.html;
            el.dataset.v = key;
            el._hfHtml = hf.html;
            if (App.tableStyles) App.tableStyles.decorateAll(el);
          }
        }
        this.fillFields(el, i, n);
        if (App.tabStops) App.tabStops.layout(el); // a header's tab stops (Word's Header style: centre and right)
      }
    },

    fillFields(el, i, n) {
      const info = this.pageInfo[i];
      const pg = info && App.sections && this.secs.length ? App.sections.label(this.secs, info, el.dataset && el.dataset.kind === 'footer' ? 'footer' : 'header') : String(i + 1);
      el.querySelectorAll('.fld-page').forEach((f) => { if (f.textContent !== pg) f.textContent = pg; });
      el.querySelectorAll('.fld-pages').forEach((f) => { if (f.textContent !== String(n)) f.textContent = String(n); });
    },

    enterHF(kind, i) {
      const ed = App.editor;
      if (this.view !== 'print') this.setView('print');
      if (ed.hfActive) this.exitHF(true);
      const sh = sheets.children[Math.min(i || 0, sheets.children.length - 1)];
      if (!sh) return;
      App.history.before();
      const el = sh.querySelector('.hf-' + kind);
      docroot.classList.add('hf-editing');
      el.setAttribute('contenteditable', 'true');
      el.spellcheck = editor.spellcheck;
      if (!el.innerHTML.trim()) el.innerHTML = '<p><br></p>';
      ed.hfActive = el;
      el.focus({ preventScroll: true });
      Sel.caretEnd(el);
      App.emit('hf', true);
      ed.updateState();
    },

    exitHF(silent?) {
      const ed = App.editor, el = ed.hfActive;
      if (!el) return;
      this.syncHF();
      el.removeAttribute('contenteditable');
      ed.hfActive = null;
      docroot.classList.remove('hf-editing');
      if (!el.textContent.trim() && !el.querySelector('img,.fld-page,.fld-pages,table,.shape,.eq')) { // nothing in it: empty, not an empty paragraph
        if (App.sections && el.dataset.var) App.sections.setHF(+el.dataset.src || 0, el.dataset.var, '');
        else App.doc[el.dataset.kind] = '';
      }
      this._hfVersion++;
      this.renderSheets();
      if (!silent) { App.history.commit(); ed.focus(); }
      App.emit('hf', false);
      ed.updateState();
    },

    syncHF() {
      const el = App.editor.hfActive;
      if (!el) return;
      const kind = el.dataset.kind;
      if (App.tableStyles) App.tableStyles.decorateAll(el); // the header/footer being edited: its tables' style marks
      const c = el.cloneNode(true);
      c.querySelectorAll('.fld-page,.fld-pages').forEach((f) => { f.textContent = '1'; });
      if (App.tableStyles) App.tableStyles.strip(c);
      if (App.tabStops) App.tabStops.unwrap(c);
      const html = c.innerHTML;
      if (App.sections && el.dataset.var) App.sections.setHF(+el.dataset.src || 0, el.dataset.var, html); // the section that has it
      else App.doc[kind] = html;
      if (App.sections) this.secs = App.sections.list();
      this._hfVersion++;
      const n = sheets.children.length;
      Array.from(sheets.children).forEach((sh, i) => {
        const o = sh.querySelector('.hf-' + kind);
        if (o !== el && o.dataset.src === el.dataset.src && o.dataset.var === el.dataset.var) { // the pages that show the same one
          o.innerHTML = html;
          o.dataset.v = this._hfVersion + ':' + o.dataset.src + ':' + o.dataset.var;
          o._hfHtml = html;
          if (App.tableStyles) App.tableStyles.decorateAll(o);
        }
        this.fillFields(o, i, n);
      });
    },

    /** Change header/footer content programmatically (undoable). */
    setHF(kind, html) {
      if (App.editor.hfActive) this.exitHF(true);
      App.history.before();
      if (App.sections && this.pageInfo.length) { // the one the current page shows (Link to Previous: the section that has it)
        const hf = this.hfOf(Math.max(0, this.currentPage() - 1), kind);
        App.sections.setHF(hf.src, hf.v, html);
      } else App.doc[kind] = html;
      this._hfVersion++;
      this.renderSheets();
      App.history.commit();
    },

    pageNumber(pos) {
      const ar = App.doc.settings.dir === 'rtl';
      const fld = '<span class="fld-page" contenteditable="false">1</span>';
      if (pos === 'remove') { // from every header and footer of every section
        if (App.editor.hfActive) this.exitHF(true);
        const strip = (html) => {
          const d = document.createElement('div');
          d.innerHTML = html || '';
          d.querySelectorAll('.fld-page,.fld-pages').forEach((f) => f.remove());
          d.querySelectorAll('p').forEach((p) => { if (!p.textContent.trim().replace(/^(الصفحة|من|Page|of|Seite|von|\s)+$/g, '') && !p.querySelector('img')) p.remove(); });
          return d.innerHTML.trim();
        };
        App.history.before();
        if (App.sections) App.sections.list().forEach((sec) => {
          const p = App.sections.copy(sec.props);
          App.sections.KINDS.forEach((k) => { if (p.hf[k] != null) p.hf[k] = strip(p.hf[k]); });
          App.sections.write(sec, p);
        });
        else ['header', 'footer'].forEach((k) => { App.doc[k] = strip(App.doc[k]); });
        this._hfVersion++;
        this.paginate();
        App.history.commit();
        return;
      }
      const [where, align] = pos.split('-');
      let inner = fld;
      if (align === 'total') {
        // in the document's language: Arabic for a right-to-left document, else German or English like the interface
        const w = { ar: ['الصفحة', 'من'], de: ['Seite', 'von'] }[App.i18n.textLang(ar ? 'rtl' : 'ltr')] || ['Page', 'of'];
        inner = w[0] + ' ' + fld + ' ' + w[1] + ' <span class="fld-pages" contenteditable="false">1</span>';
      }
      const a = align === 'total' ? 'center' : align;
      this.setHF(where === 'top' ? 'header' : 'footer', `<p style="text-align:${a}">${inner}</p>`);
    },

    /* ---------------- zoom & view ---------------- */
    /** Width of the comments column beside the page (0 when there is none). */
    markupWidth() { return App.comments ? App.comments.marginWidth() : 0; },
    applyZoom() {
      const g = this.g;
      if (!g) return;
      const web = this.view === 'web';
      const z = web ? 1 : this.zoom;
      docroot.style.transform = z === 1 ? '' : `scale(${z})`;
      // the comments column sits beside the page: left of right-to-left documents, right of left-to-right ones
      const mw = web ? 0 : this.markupWidth();
      const left = mw && App.comments.side() === 'left';
      docroot.style.left = left ? mw * z + 'px' : '0px';
      const w = (web ? docroot.offsetWidth : g.PW + mw) * z;
      zoomer.style.width = w + 'px';
      const h = Math.max(docroot.offsetHeight, App.comments ? App.comments.bottom() : 0);
      zoomer.style.height = h * z + 'px';
      if (App.comments) {
        const C = App.comments;
        let x;
        if (web) { const fl = parseFloat(flow.style.left) || 32, fw = parseFloat(flow.style.width) || 0; x = C.side() === 'left' ? 32 : fl + fw + C.GAP; }
        else x = left ? 0 : (g.PW + C.GAP) * z;
        C.place(x, z);
      }
      this.drawRuler();
      App.emit('zoom', z);
    },
    setZoom(z) {
      z = U.clamp(Math.round(z * 100) / 100, 0.1, 5);
      if (z === this.zoom) return;
      const ws = workspace, old = this.zoom;
      const cy = ws.scrollTop + ws.clientHeight / 2 - zoomer.offsetTop;
      const cx = ws.scrollLeft + ws.clientWidth / 2 - zoomer.offsetLeft;
      this.zoom = z;
      this.applyZoom();
      ws.scrollTop = (cy * z) / old + zoomer.offsetTop - ws.clientHeight / 2;
      ws.scrollLeft = (cx * z) / old + zoomer.offsetLeft - ws.clientWidth / 2;
      App.prefs.set('zoom', z);
    },
    fit(mode) {
      const g = this.g;
      const aw = workspace.clientWidth - 48, ah = workspace.clientHeight - 40;
      const pw = g.PW + this.markupWidth();
      this.setZoom(mode === 'page' ? Math.min(aw / pw, ah / g.PH) : aw / pw);
    },
    onWheel(e) {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const f = Math.abs(e.deltaY) >= 40 ? (e.deltaY < 0 ? 1.1 : 1 / 1.1) : Math.exp(-e.deltaY * 0.01);
      this.setZoom(this.zoom * f);
    },
    setView(v) {
      if (App.editor.hfActive) this.exitHF(true);
      this.view = v;
      document.body.classList.toggle('view-web', v === 'web');
      this.applySettings();
      App.emit('selection', App.state);
    },
    toggleRuler() {
      this.rulerVisible = !this.rulerVisible;
      App.prefs.set('ruler', this.rulerVisible);
      this.drawRuler();
      App.emit('selection', App.state);
    },

    /* ---------------- coordinates & navigation ---------------- */
    toDoc(x, y) {
      const r = docroot.getBoundingClientRect();
      const z = this.view === 'web' ? 1 : this.zoom;
      return { x: (x - r.left) / z, y: (y - r.top) / z };
    },
    pageOfRange(r) {
      if (!r || this.view === 'web' || !this.g) return 1;
      const rect = Sel.rectOf(r);
      const y = this.toDoc(rect.left, rect.top + rect.height / 2).y;
      return U.clamp(Math.floor(y / this.g.STEP) + 1, 1, this.pages);
    },
    currentPage() {
      if (!this.g) return 1;
      const r = Sel.range();
      if (r && document.activeElement === App.editor.activeRoot()) return this.pageOfRange(r);
      // otherwise: the page in the middle of the viewport
      if (this.view === 'web') return 1;
      const ws = workspace.getBoundingClientRect();
      const y = this.toDoc(0, ws.top + ws.height / 3).y;
      return U.clamp(Math.floor(y / this.g.STEP) + 1, 1, this.pages);
    },
    scrollToPage(n) {
      n = U.clamp(n | 0, 1, this.pages);
      const z = this.view === 'web' ? 1 : this.zoom;
      workspace.scrollTop = zoomer.offsetTop + (n - 1) * this.g.STEP * z - 12;
    },
    scrollToElement(el, select?) {
      const y = this.toDoc(0, el.getBoundingClientRect().top).y;
      const z = this.view === 'web' ? 1 : this.zoom;
      workspace.scrollTop = zoomer.offsetTop + y * z - 60;
      if (select !== false && App.editor.el.contains(el)) { App.editor.el.focus({ preventScroll: true }); Sel.caretStart(el); }
    },
    /** Typing at the end of the text started a new page, before the window could scroll that far (what is past the last
     *  page doesn't count for scrolling, ui.css #flow): now that the page is there, the caret comes into view. */
    keepCaretInView() {
      const r = Sel.get();
      if (!r || !r.collapsed || document.activeElement !== editor) return;
      const rect = Sel.rectOf(r), w = workspace.getBoundingClientRect();
      if (rect.bottom > w.bottom - 8) workspace.scrollTop += rect.bottom - w.bottom + 32;
    },
    /** Keep a range visible (used by Find). */
    reveal(r) {
      const rect = Sel.rectOf(r), ws = workspace.getBoundingClientRect();
      if (rect.top < ws.top + 40 || rect.bottom > ws.bottom - 40) workspace.scrollTop += rect.top - ws.top - ws.height / 3;
    },

    /* ---------------- mouse ---------------- */
    onDblClick(e) {
      if (App.notes && App.notes.onDblClick(e)) return; // a note's mark opens the note, its number goes back
      if (this.view !== 'print' || (e.target.closest && e.target.closest('.shape, .shape-ui'))) return;
      const ed = App.editor;
      if (ed.hfActive) { if (!e.target.closest('.hf')) this.exitHF(); return; }
      const p = this.toDoc(e.clientX, e.clientY), g = this.g;
      const i = Math.floor(p.y / g.STEP);
      if (i < 0 || i >= this.pages) return;
      const y = p.y - i * g.STEP;
      if (y < g.MT) this.enterHF('header', i);
      else if (y > g.PH - g.MB && y <= g.PH) this.enterHF('footer', i);
    },
    onMouseDown(e) {
      if (App.notes && App.notes.onMouseDown(e)) return; // a press on a footnote or endnote edits it
      if (e.button !== 0 || this.view !== 'print') return;
      const ed = App.editor;
      if (ed.hfActive) { if (!e.target.closest('.hf') && !e.target.closest('.img-overlay')) e.preventDefault(); return; }
      if (e.target.closest('#editor') || e.target.closest('.img-overlay') || !e.target.closest('.sheet')) return;
      e.preventDefault();
      const fr = flow.getBoundingClientRect(), er = editor.getBoundingClientRect();
      ed.el.focus({ preventScroll: true });
      if (e.clientY >= er.bottom - 1) { Sel.caretEnd(ed.el); return; }
      const r = Sel.caretRangeFromPoint(U.clamp(e.clientX, fr.left + 1, fr.right - 1), e.clientY);
      if (r && ed.el.contains(r.startContainer)) Sel.select(r);
    },

    /* ---------------- ruler ---------------- */
    /** The rulers (editor/ruler.ts). */
    drawRuler() { if (App.ruler) App.ruler.draw(); },

    /* ---------------- printing ---------------- */
    buildPrintDOM() {
      const g = this.g, n = this.pages;
      const [wPt, hPt] = this.paperPt();
      const root = U.el('div', { id: 'print-root' });
      const shapes = App.shapes ? App.shapes.floating() : []; // printed unclipped, above/below the text of their page
      const kids = Array.from(editor.children);
      const metrics = kids.map((k) => ({ top: k.offsetTop, h: k.offsetHeight, mt: parseFloat(getComputedStyle(k).marginTop) || 0 }));
      for (let i = 0; i < n; i++) {
        const page = U.el('div', { class: 'print-page', style: { width: `calc(${wPt}pt - 0.5px)`, height: `calc(${hPt}pt - 3px)` } });
        const sheet = sheets.children[i].cloneNode(true);
        sheet.style.top = '0';
        page.appendChild(sheet);
        const layer = (behind) => {
          const lay = U.el('div', { class: 'print-shapes doc' });
          shapes.forEach((s) => {
            if (s.behind !== behind || s.bottom < i * g.STEP || s.top > i * g.STEP + g.PH) return;
            const c = s.el.cloneNode(true);
            c.classList.remove('sel', 'editing');
            Object.assign(c.style, { left: s.box.x + 'px', top: s.box.y - i * g.STEP + 'px' });
            lay.appendChild(c);
          });
          return lay;
        };
        page.appendChild(layer(true));
        const clip = U.el('div', { class: 'print-clip', style: { left: g.ML + 'px', top: g.MT + 'px', width: g.CW + 'px', height: g.CH + 'px' } });
        const fl = U.el('div', { class: 'print-flow', style: { top: -i * g.STEP + 'px', width: g.CW + 'px' } });
        const fc = floats.cloneNode(true);
        fc.removeAttribute('id');
        fl.appendChild(fc);
        const ed = editor.cloneNode(false);
        ed.removeAttribute('id');
        ed.removeAttribute('contenteditable');
        const winTop = i * g.STEP, winBot = winTop + g.CH;
        let first = -1;
        kids.forEach((k, idx) => {
          const m = metrics[idx];
          if (m.top >= winBot || m.top + m.h <= winTop - 1) return;
          if (first < 0) first = idx;
          ed.appendChild(k.cloneNode(true));
        });
        if (first > 0) ed.insertBefore(U.el('div', { style: { height: metrics[first].top - metrics[first].mt + 'px' } }), ed.firstChild);
        fl.appendChild(ed);
        clip.appendChild(fl);
        page.appendChild(clip);
        page.appendChild(layer(false));
        root.appendChild(page);
      }
      root.querySelectorAll('.q-cellsel, .q-cellsel-on').forEach((n) => n.classList.remove('q-cellsel', 'q-cellsel-on')); // a selected block of table cells
      root.querySelectorAll('.eq.eq-on').forEach((n) => n.classList.remove('eq-on')); // the equation being edited
      root.querySelectorAll('.notes [contenteditable], .q-endnotes [contenteditable]').forEach((n) => n.removeAttribute('contenteditable')); // a note being edited
      return root;
    },

    async print(opts?) {
      opts = opts || {};
      if (App.tableStyles) App.tableStyles.preview(null); // a table style being previewed is not printed
      if (App.editor.hfActive) this.exitHF(true);
      const wasWeb = this.view === 'web';
      if (wasWeb) this.setView('print');
      this.paginate();
      const g = this.g;
      const root = this.buildPrintDOM();
      const [wPt, hPt] = this.paperPt();
      const style = U.el('style', { id: 'print-page-style', text: `@page { size: ${wPt}pt ${hPt}pt; margin: 0; }` });
      document.head.appendChild(style);
      document.body.appendChild(root);
      document.body.classList.add('printing');
      const cleanup = () => { root.remove(); style.remove(); document.body.classList.remove('printing'); if (wasWeb) this.setView('web'); };
      try {
        if (App.native.available) {
          await App.native.call('print', { width: wPt, height: hPt, pdf: !!opts.pdf, name: App.files ? App.files.baseName() : 'document' });
          cleanup();
        } else {
          if (opts.pdf) App.ui.toast(t('msg.pdfHint'));
          await new Promise((res) => setTimeout(res, 60));
          window.print();
          setTimeout(cleanup, 500);
        }
      } catch (e) { console.error(e); cleanup(); }
    },
  };
  export const layout = L;

  function sameExcl(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const x = a[i], y = b[i];
      if (x.side !== y.side || Math.abs(x.top - y.top) > 0.5 || Math.abs(x.bottom - y.bottom) > 0.5 || (x.w !== y.w && Math.abs(x.w - y.w) > 0.5)) return false;
    }
    return true;
  }

  /* ---------------- commands ---------------- */
  const setPage = (fn) => {
    App.history.before();
    fn(App.doc.settings);
    L.applySettings();
    App.history.commit();
    App.emit('change');
  };
  App.commands.registerAll({
    margins: { label: 'cmd.margins', tip: 'tip.margins', icon: 'margins', run: (k) => { const m = MARGINS[k]; if (m) setPage((s) => { s.margins = { top: m[0], bottom: m[1], left: m[2], right: m[3] }; }); } },
    orientation: { label: 'cmd.orientation', tip: 'tip.orientation', icon: 'orientation', run: (o) => setPage((s) => { s.orientation = o; }) },
    pageSize: { label: 'cmd.size', tip: 'tip.size', icon: 'pageSize', run: (sz) => setPage((s) => { s.size = sz; }) },
    setPageSettings: { label: 'cmd.pageSetup', icon: 'margins', run: (obj) => setPage((s) => Object.assign(s, obj)) },
    editHeader: { label: 'cmd.editHeader', icon: 'header', run: () => L.enterHF('header', L.currentPage() - 1) },
    editFooter: { label: 'cmd.editFooter', icon: 'footer', run: () => L.enterHF('footer', L.currentPage() - 1) },
    headerDist: { label: 'hf.headerDist', run: (v) => setPage((s) => { s.headerDist = Math.max(0, +v || 0); }), value: () => (App.doc.settings.headerDist != null ? App.doc.settings.headerDist : 36) },
    footerDist: { label: 'hf.footerDist', run: (v) => setPage((s) => { s.footerDist = Math.max(0, +v || 0); }), value: () => (App.doc.settings.footerDist != null ? App.doc.settings.footerDist : 36) },
    removeHeader: { label: 'cmd.removeHeader', icon: 'trash', run: () => L.setHF('header', '') },
    removeFooter: { label: 'cmd.removeFooter', icon: 'trash', run: () => L.setHF('footer', '') },
    pageNumber: { label: 'cmd.pageNumber', tip: 'tip.pageNumber', icon: 'pageNumber', run: (pos) => L.pageNumber(pos || 'bottom-center') },
    closeHF: { label: 'cmd.closeHF', icon: 'closeBox', run: () => L.exitHF() },
    zoomIn: { label: 'cmd.zoomIn', icon: 'zoom', shortcut: ['Mod+Alt+=', 'Mod+Alt+Equal'], run: () => L.setZoom(L.zoom + 0.1) },
    zoomOut: { label: 'cmd.zoomOut', icon: 'zoomOut', shortcut: 'Mod+Alt+-', run: () => L.setZoom(L.zoom - 0.1) },
    zoom100: { label: 'cmd.zoom100', icon: 'zoom100', run: () => L.setZoom(1) },
    zoomTo: { label: 'cmd.zoom', icon: 'zoom', run: (z) => L.setZoom(z) },
    onePage: { label: 'cmd.onePage', icon: 'onePage', run: () => L.fit('page') },
    pageWidth: { label: 'cmd.pageWidth', icon: 'pageWidth', run: () => L.fit('width') },
    printLayout: { label: 'cmd.printLayout', icon: 'printLayout', run: () => L.setView('print'), active: () => L.view === 'print' },
    webLayout: { label: 'cmd.webLayout', icon: 'webLayout', run: () => L.setView('web'), active: () => L.view === 'web' },
    ruler: { label: 'cmd.ruler', icon: 'ruler', run: () => L.toggleRuler(), active: () => L.rulerVisible },
    focusMode: {
      label: 'cmd.focus', tip: 'tip.focus', icon: 'focus', shortcut: 'F11',
      run: () => { document.body.classList.toggle('focus-mode'); L.drawRuler(); App.emit('selection', App.state); },
      active: () => document.body.classList.contains('focus-mode'),
    },
    print: { label: 'cmd.print', icon: 'print', shortcut: 'Mod+P', run: () => L.print() },
    exportPDF: { label: 'cmd.exportPDF', icon: 'pdf', run: () => L.print({ pdf: true }) },
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('focus-mode') && !document.querySelector('.dlg-back,.menu')) {
      document.body.classList.remove('focus-mode');
      L.drawRuler();
    }
  });
}

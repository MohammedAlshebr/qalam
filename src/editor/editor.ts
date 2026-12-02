/* Qalam — the editing surface (a contenteditable element) and its event handling.
 * All programmatic document changes should go through App.editor.change(fn) so that
 * undo/redo, pagination and the ribbon state stay in sync. */
namespace App {
  /** What the selection looks like (App.state, also sent with the 'selection' event): drives the ribbon, menus and status bar. */
  export interface EditorState {
    hf: boolean; image: HTMLElement | null; shape: HTMLElement | null; shapeText: boolean; picture?: HTMLElement | null;
    bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean; sub?: boolean; sup?: boolean;
    fontName?: string; fontSize?: number; dir?: string; align?: string; lineHeight?: number; block?: HTMLElement | null;
    style?: string | null; marginTop?: number; marginBottom?: number; list?: string | null; listStyle?: string;
    cell?: HTMLElement | null; inTable?: boolean; link?: HTMLElement | null; collapsed?: boolean;
    /** the caret is in a footnote or endnote (App.notes) */
    note?: boolean;
    /** an equation is being edited (App.equations.info()) */
    eq?: { span: HTMLElement; linear: boolean; nor: boolean; display: boolean; sel: boolean } | null;
  }
  export let state: EditorState;   // set on every selection change (undefined until the editor starts)
  const U = App.util, Sel = App.sel;
  const HTML_SIZES = { 1: '10px', 2: '13px', 3: '16px', 4: '18px', 5: '24px', 6: '32px', 7: '48px' };
  let inExec = 0; // WebKit fires beforeinput for execCommand; ignore our own commands
  const exec = (cmd, val?) => {
    inExec++;
    try { return document.execCommand(cmd, false, val == null ? null : val); } catch (e) { return false; } finally { inExec--; }
  };

  function resolveAlign(a, dir) {
    if (a === 'start' || a === '-webkit-auto' || !a) return dir === 'rtl' ? 'right' : 'left';
    if (a === 'end') return dir === 'rtl' ? 'left' : 'right';
    if (a === '-webkit-right') return 'right';
    if (a === '-webkit-left') return 'left';
    if (a === '-webkit-center') return 'center';
    return a;
  }
  const cleanFamily = (f) => (f || '').split(',')[0].replace(/["']/g, '').trim();

  const Editor = {
    /** Recomputes App.state at most once per frame (set up in init). */
    updateState: undefined as () => void,
    _dragInternal: undefined as boolean,
    _dirKey: undefined as any,
    _pasteTextOnly: undefined as boolean,
    el: null,
    hfActive: null,
    noteActive: null as HTMLElement, // the footnote or endnote being edited (App.notes)
    exec,
    resolveAlign,
    _depth: 0,
    _pendingSize: null,

    shapeText: null, // the text box of a shape while its text is being edited

    activeRoot() { return this.hfActive || this.noteActive || this.shapeText || this.el; },

    init() {
      const el = (this.el = document.getElementById('editor'));
      el.setAttribute('contenteditable', 'true');
      el.classList.add('doc');
      el.setAttribute('role', 'textbox');
      el.setAttribute('aria-multiline', 'true');
      el.spellcheck = App.prefs.get('spellcheck', true);
      exec('defaultParagraphSeparator', 'p');
      exec('styleWithCSS', false);

      const host = document.getElementById('docroot');
      host.addEventListener('beforeinput', (e) => this.onBeforeInput(e));
      host.addEventListener('input', (e) => this.onInput(e));
      host.addEventListener('keydown', (e) => this.onKeyDown(e));
      host.addEventListener('keyup', (e) => this.onKeyUp(e));
      host.addEventListener('paste', (e) => this.onPaste(e));
      host.addEventListener('copy', (e) => this.onCopy(e, false));
      host.addEventListener('cut', (e) => this.onCopy(e, true));
      host.addEventListener('contextmenu', (e) => this.onContextMenu(e));
      host.addEventListener('compositionstart', () => { if (App.format) App.format.setComposing(true); });
      host.addEventListener('compositionend', (e) => { if (App.format) App.format.setComposing(false); if (App.equations) App.equations.onCompositionEnd(e); });
      el.addEventListener('dragstart', () => { this._dragInternal = true; });
      el.addEventListener('dragend', () => { this._dragInternal = false; });
      el.addEventListener('drop', (e) => this.onDrop(e));
      el.addEventListener('click', (e) => this.onClick(e));
      el.addEventListener('mouseover', (e) => this.onHover(e));
      document.addEventListener('selectionchange', U.rafThrottle(() => this.onSelectionChange()));
      this.updateState = U.rafThrottle(() => this._updateState());
    },

    focus(restore = true) {
      const root = this.activeRoot();
      const was = document.activeElement === root;
      if (!was) root.focus({ preventScroll: true });
      if (restore && (!was || !Sel.get())) {
        if (!Sel.restore() && !Sel.get()) Sel.caretStart(root);
      }
    },

    /** Wrap a programmatic change: undo step + normalisation + pagination + ribbon refresh. Re-entrant. */
    change(fn, opts?) {
      if (this._depth) return fn();
      opts = opts || {};
      this._depth = 1;
      let res;
      try {
        if (opts.focus !== false) this.focus();
        if (App.columns) App.columns.mergeLive(); // columns: commands see whole paragraphs (laid out over the pages again after)
        App.history.before();
        App.layout.clearArtifacts();
        res = fn();
      } catch (e) {
        console.error(e);
      } finally {
        this._depth = 0;
        this.normalize();
        if (this.hfActive) App.layout.syncHF();
        if (this.noteActive) App.notes.sync();
        if (App.notes) App.notes.number(); // the marks numbered before the undo step is taken (not as a step of their own)
        if (App.captions) App.captions.update(); // …and the captions, and what cross-references show
        App.history.commit();
        App.layout.paginate();
        this.updateState();
        App.emit('change');
      }
      return res;
    },

    /* ---------------- events ---------------- */
    onBeforeInput(e) {
      if (inExec || this._depth) return;
      switch (e.inputType) {
        case 'historyUndo': e.preventDefault(); App.commands.exec('undo'); return;
        case 'historyRedo': e.preventDefault(); App.commands.exec('redo'); return;
        case 'formatBold': e.preventDefault(); App.commands.exec('bold'); return;
        case 'formatItalic': e.preventDefault(); App.commands.exec('italic'); return;
        case 'formatUnderline': e.preventDefault(); App.commands.exec('underline'); return;
      }
      if (App.equations && App.equations.onBeforeInput(e)) return; // typing in an equation (equations.ts)
      if (App.format) App.format.beforeTyping(e.inputType || ''); // formatting picked with only a caret goes to what is typed there
      if (App.tables && App.tables.onBeforeInput(e)) return; // over a selected block of table cells
      if (App.track && App.track.beforeInput(e)) { // Track Changes: typing becomes <ins>/<del>
        if (App.format && App.format.afterTyping()) { App.layout.schedule(); this.updateState(); App.emit('change'); }
        return;
      }
      if (!App.history.pending && !this._depth) App.history.before();
    },

    onInput(e) {
      if (this._depth) return;
      if (App.format && !e.isComposing) App.format.afterTyping();
      if (e.inputType === 'insertFromDrop' && App.track && App.track.active()) App.track.afterDrop();
      App.history.typing();
      if (this.hfActive && this.hfActive.contains(e.target)) { App.layout.syncHF(); return; }
      if (this.noteActive && this.noteActive.contains(e.target)) { App.notes.sync(); App.layout.schedule(); this.updateState(); App.emit('change'); return; }
      this.normalize();
      App.layout.schedule();
      this.updateState();
      App.emit('change');
    },

    onKeyDown(e) {
      if (e.isComposing || e.defaultPrevented) return;
      const mod = App.isMac ? e.metaKey : e.ctrlKey;
      if (e.key === 'Shift' && e.ctrlKey && !e.altKey && !e.metaKey) { this._dirKey = e.code; return; }
      this._dirKey = null;
      if (App.equations && App.equations.handleKey(e)) return; // the keys in an equation being edited
      if (App.shapes && App.shapes.handleKey(e)) return;
      if (App.images && App.images.handleKey(e)) return;
      if (App.columns) App.columns.onKey(e); // at a page edge in columns: the paragraph whole again first
      if (e.key === 'Tab' && !mod && !e.altKey) return this.onTab(e);
      if (e.key === 'Enter' && !e.shiftKey && !mod && !e.altKey) return this.onEnter(e);
      if (e.key === 'Backspace' && !mod && !e.altKey && !e.shiftKey) return this.onBackspace(e);
      if (e.key === ' ' && !mod && !e.altKey) return this.onSpace(e);
      if (e.key === 'Escape' && this.hfActive) { e.preventDefault(); App.layout.exitHF(); }
      if (e.key === 'Escape' && this.noteActive) { e.preventDefault(); App.notes.goToRef(); } // back to the note's mark
    },

    onKeyUp(e) {
      if (e.key === 'Shift' && this._dirKey && e.ctrlKey) App.commands.exec(this._dirKey === 'ShiftRight' ? 'rtl' : 'ltr');
      this._dirKey = null;
    },

    onTab(e) {
      const r = Sel.range();
      if (!r) return;
      e.preventDefault();
      const cell = Sel.closest(r.startContainer, 'td,th');
      if (cell && App.tables) { App.tables.moveCell(cell, e.shiftKey ? -1 : 1); return; }
      if (Sel.closest(r.startContainer, 'li')) { App.format.listLevel(e.shiftKey ? -1 : 1); return; }
      // at the start of a numbered heading, Tab / Shift+Tab move it a level down / up (Heading 1 → Heading 2), as in Word
      const head = Sel.blockOf(r.startContainer, r.startOffset);
      if (head && /^H[1-6]$/.test(head.tagName) && head.hasAttribute('data-hnum') && r.collapsed && Sel.atBlockStart(head, r.startContainer, r.startOffset)) {
        const n = +head.tagName.charAt(1) + (e.shiftKey ? -1 : 1);
        if (n >= 1 && n <= 6) this.change(() => { const m = Sel.mark(Sel.range()); App.format.headingLevel(head, n); Sel.unmark(m); });
        return;
      }
      if (!e.shiftKey) this.change(() => this.typeText('\t'));
    },

    onEnter(e) {
      const r = Sel.get();
      if (!r || !r.collapsed) return;
      const b = Sel.blockOf(r.startContainer, r.startOffset);
      if (b && b.tagName === 'LI' && this.isEmptyBlock(b)) { e.preventDefault(); App.format.listLevel(-1); return; } // Enter on an empty item ends the list
      if (!b || b.tagName === 'LI') return;
      const headingLike = /^H[1-6]$/.test(b.tagName) || b.matches('.st-title,.st-subtitle,.st-quote,.st-intense,.st-caption');
      if (headingLike && Sel.atBlockEnd(b, r.startContainer, r.startOffset)) {
        e.preventDefault();
        this.change(() => {
          const p = document.createElement('p');
          p.appendChild(document.createElement('br'));
          if (b.getAttribute('dir')) p.setAttribute('dir', b.getAttribute('dir'));
          ['data-tc', 'data-tca', 'data-tcd'].forEach((a) => { if (b.hasAttribute(a)) p.setAttribute(a, b.getAttribute(a)); });
          b.after(p);
          if (App.track && App.track.active()) App.track.flag(b, 'ins'); // the new paragraph mark ends the heading
          Sel.caret(p, 0);
        });
      }
    },

    onBackspace(e) {
      const r = Sel.get();
      if (!r || !r.collapsed) return;
      if (this.noteActive) { // the note's number stays (it is its mark's): Backspace at the start of the note does nothing
        const pre = document.createRange();
        pre.setStart(this.noteActive, 0);
        pre.setEnd(r.startContainer, r.startOffset);
        const before = pre.toString(), num = this.noteActive.querySelector('.note-num');
        if (!before || (num && before === num.textContent)) { e.preventDefault(); return; }
      }
      const head = Sel.blockOf(r.startContainer, r.startOffset);
      if (head && /^H[1-6]$/.test(head.tagName) && head.hasAttribute('data-hnum') && Sel.atBlockStart(head, r.startContainer, r.startOffset)) {
        e.preventDefault(); // like a list item: the first Backspace takes the number away
        this.change(() => App.format.setHeadNum(head, null));
        return;
      }
      const li = Sel.closest(r.startContainer, 'li');
      if (!li || Sel.blockOf(r.startContainer, r.startOffset) !== li) return;
      if (!Sel.atBlockStart(li, r.startContainer, r.startOffset)) return;
      e.preventDefault(); // like Word: first Backspace removes the bullet/number
      App.format.listLevel(-1);
    },

    /** AutoFormat as you type: "- " / "* " → bullets, "1. " / "١. " / "أ. " → numbering. */
    onSpace(e) {
      if (!App.prefs.get('autoFormat', true) || (App.track && App.track.active())) return;
      const r = Sel.get();
      if (!r || !r.collapsed) return;
      const b = Sel.blockOf(r.startContainer, r.startOffset);
      if (!b || b.tagName !== 'P' || (b.parentNode && Sel.closest(b.parentNode, 'li,td,th'))) return;
      const pre = document.createRange();
      pre.setStart(b, 0);
      pre.setEnd(r.startContainer, r.startOffset);
      const txt = pre.toString();
      let type = null, style = null;
      if (/^[*\-•]$/.test(txt)) { type = 'ul'; style = txt === '-' ? '"– "' : null; }
      else if (/^1[.)]$/.test(txt)) type = 'ol';
      else if (/^١[.)]$/.test(txt)) { type = 'ol'; style = 'arabic-indic'; }
      else if (/^أ[.)\-]$/.test(txt)) { type = 'ol'; style = 'arabic-alpha'; }
      else if (/^a[.)]$/.test(txt)) { type = 'ol'; style = 'lower-alpha'; }
      if (!type) return;
      e.preventDefault();
      this.change(() => {
        pre.deleteContents();
        // deleting "1." leaves an empty text node (and maybe empty formatting wrappers): an empty paragraph needs its
        // <br>, or the list item collapses to nothing and what is typed next lands in the paragraph above
        if (!b.textContent.length && !b.querySelector('br,img,.shape,.eq,.fld-page,.fld-pages,.fld-seq,.fld-ref')) { b.textContent = ''; b.appendChild(document.createElement('br')); }
        Sel.caretStart(b);
        App.format.list(type, style);
      });
    },

    onPaste(e) {
      if (App.equations && App.equations.onPaste(e)) return; // into an equation being edited
      const root = this.activeRoot();
      if (!root.contains(e.target) && e.target !== root) return;
      e.preventDefault();
      const cd = e.clipboardData;
      if (!cd) return;
      const html = cd.getData('text/html');
      const text = cd.getData('text/plain');
      const images = Array.from(cd.files || []).filter((f) => /^image\//.test(f.type));
      const textOnly = this._pasteTextOnly;
      this._pasteTextOnly = false;
      if (html && !textOnly && App.shapes && !this.shapeText && App.shapes.pasteHTML(html)) return; // copied shapes
      if (App.shapes && App.shapes.selected) App.shapes.deselect(true); // paste next to a selected shape, never over it
      if (images.length && !html && App.images) { if (App.tables && App.tables.block()) this.change(() => App.tables.takeBlock()); App.images.insertFiles(images); return; }
      this.change(() => {
        if (App.tables) App.tables.takeBlock(); // over a selected block of table cells: replaces their contents
        if (html && !textOnly) { // what a cross-reference points to keeps its id: a pasted copy gets none
          const frag = App.sanitize.html(html, { own: App.sanitize.isOwn(html), inNote: !!this.noteActive });
          this.insertFragment(App.captions ? App.captions.dedupe(frag) : frag);
        }
        else if (text) this.insertPlainText(text);
      });
    },

    onCopy(e, cut) {
      if (App.equations && App.equations.onCopy(e, cut)) return; // part of an equation being edited
      const r = Sel.get();
      if (!r || r.collapsed) return;
      if (App.tables && App.tables.copyBlock(e, cut)) return; // a selected block of table cells: copied as a table
      if (cut && App.shapes && App.shapes.selected) { // cut a selected shape: copy it, then really remove it
        const sh = App.shapes.selected, c = sh.cloneNode(true);
        c.classList.remove('sel');
        e.preventDefault();
        e.clipboardData.setData('text/html', '<meta charset="utf-8">' + c.outerHTML);
        e.clipboardData.setData('text/plain', (App.shapes.textOf(sh) || { textContent: '' }).textContent);
        App.shapes.remove(sh);
        return;
      }
      let frag = r.cloneContents();
      // keep inline formatting of the common ancestor chain (e.g. copying part of a bold word)
      let n = r.commonAncestorContainer;
      if (n.nodeType === 3) n = n.parentNode;
      const root = this.activeRoot();
      while (n && n !== root && !Sel.isBlockLevel(n)) {
        const w = n.cloneNode(false);
        (w as HTMLElement).removeAttribute && (w as HTMLElement).removeAttribute('id');
        w.appendChild(frag);
        frag = document.createDocumentFragment();
        frag.appendChild(w);
        n = n.parentNode;
      }
      const div = document.createElement('div');
      div.appendChild(frag);
      App.layout.stripArtifacts(div);
      if (App.notes) App.notes.strip(div); // notes go along inside their marks
      if (App.columns) App.columns.merge(div); // columns: the copied part whole
      if (App.tabStops) App.tabStops.unwrap(div); // laid-out tabs are copied as plain tabs
      const review = !!div.querySelector('ins, del, span.cmt, [data-tc]');
      if (review) App.review.cleanCopy(div); // copy the text as it reads with all changes accepted
      e.preventDefault();
      e.clipboardData.setData('text/html', '<meta charset="utf-8">' + App.sanitize.OWN + div.innerHTML);
      e.clipboardData.setData('text/plain', review || div.querySelector('span.eq') ? App.review.finalText(div) : window.getSelection().toString()); // equations as linear text
      if (cut) this.change(() => (App.track && App.track.active() ? App.track.deleteRange(r.cloneRange(), 'forward') : exec('delete')));
    },

    onDrop(e) {
      const dt = e.dataTransfer;
      if (!dt) return;
      const files = Array.from(dt.files || []);
      const point = Sel.caretRangeFromPoint(e.clientX, e.clientY);
      const imgs = files.filter((f) => /^image\//.test(f.type));
      if (imgs.length && App.images) {
        e.preventDefault();
        e.stopPropagation();
        if (point) Sel.select(point);
        App.images.insertFiles(imgs);
        return;
      }
      if (files.length) return; // documents: handled by App.files (drop on workspace)
      if (this._dragInternal) return; // moving text inside the document: native behaviour
      const html = dt.getData('text/html'), text = dt.getData('text/plain');
      if (html || text) {
        e.preventDefault();
        e.stopPropagation();
        if (point) Sel.select(point);
        this.change(() => (html ? this.insertFragment(App.sanitize.html(html)) : this.insertPlainText(text)));
      }
    },

    onClick(e) {
      const xref = e.target.closest && e.target.closest('span.fld-ref[data-link]');
      if (xref && App.captions && this.el.contains(xref)) { if (App.isMac ? e.metaKey : e.ctrlKey) { e.preventDefault(); App.captions.follow(xref); } return; } // a cross-reference inserted as a hyperlink
      const entry = e.target.closest && e.target.closest('.toc .toc-e');
      if (entry && App.toc) { if (App.isMac ? e.metaKey : e.ctrlKey) { e.preventDefault(); App.toc.go(entry); } return; } // a table of contents' entry, as in Word
      const img = e.target.closest && e.target.closest('img');
      if (img && !img.closest('.shape') && this.el.contains(img) && App.images) { App.images.select(img); return; }
      const a = e.target.closest && e.target.closest('a[href]');
      if (a && (App.isMac ? e.metaKey : e.ctrlKey)) {
        e.preventDefault();
        const href = a.getAttribute('href');
        if (href.startsWith('#')) {
          const target = this.el.querySelector('[id="' + CSS.escape(href.slice(1)) + '"]');
          if (target) App.layout.scrollToElement(target);
        } else App.files.openURL(href);
      }
    },

    onHover(e) {
      const ref = e.target.closest && e.target.closest('sup.note-ref');
      if (ref && !ref.title && App.notes) { // Word's ScreenTip: the note's text
        const txt = App.notes.textOf(ref);
        if (txt) { ref.title = txt.length > 300 ? txt.slice(0, 299) + '…' : txt; ref.addEventListener('mouseleave', () => ref.removeAttribute('title'), { once: true }); }
        return;
      }
      const entry = e.target.closest && e.target.closest('.toc .toc-e, span.fld-ref[data-link]');
      if (entry && !entry.title) { entry.title = App.t('link.follow', { key: App.isMac ? '⌘' : App.t('key.ctrl') }); entry.addEventListener('mouseleave', () => entry.removeAttribute('title'), { once: true }); return; }
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.title) return;
      a.title = a.getAttribute('href') + '\n' + App.t('link.follow', { key: App.isMac ? '⌘' : App.t('key.ctrl') });
      a.addEventListener('mouseleave', () => a.removeAttribute('title'), { once: true });
    },

    onContextMenu(e) {
      if (e.shiftKey) return; // native menu (spelling suggestions)
      if (App.mobile && App.mobile.on) return; // a phone: the system's own text menu (holding a finger on the text)
      const root = this.activeRoot();
      if (!root.contains(e.target)) return;
      e.preventDefault();
      App.ui.contextMenu(e.clientX, e.clientY, e.target);
    },

    onSelectionChange() {
      const r = Sel.get();
      if (!r) return;
      Sel.saved = r.cloneRange();
      if (App.equations) App.equations.onSelection(r); // moved away from an equation being edited: it is left
      if (App.format) App.format.caretMoved(r);
      const img = App.images && App.images.selected;
      if (img) {
        const p = img.parentNode;
        const exact = p && !r.collapsed && r.startContainer === p && r.endContainer === p && r.endOffset - r.startOffset === 1 && p.childNodes[r.startOffset] === img;
        if (!exact) App.images.deselect();
      }
      this.updateState();
    },

    _updateState() {
      App.state = this.formatState();
      App.emit('selection', App.state);
    },

    formatState(): EditorState {
      const st: EditorState = { hf: !!this.hfActive, image: App.images ? App.images.selected : null, shape: App.shapes ? App.shapes.current() : null, shapeText: !!this.shapeText, note: !!this.noteActive };
      st.picture = st.shape && st.shape.dataset.shape === 'picture' ? st.shape : null;
      const r = Sel.range();
      if (!r) return Object.assign({}, App.state || ({} as EditorState), st);
      let node = r.startContainer;
      if (node.nodeType === 1 && !r.collapsed && node.childNodes[r.startOffset]) node = node.childNodes[r.startOffset];
      const el = node.nodeType === 1 ? node : node.parentElement;
      const cs = getComputedStyle(el);
      const q = (c) => { try { return document.queryCommandState(c); } catch (e) { return false; } };
      st.bold = q('bold'); st.italic = q('italic'); st.underline = q('underline');
      st.strike = q('strikeThrough'); st.sub = q('subscript'); st.sup = q('superscript');
      st.fontName = cleanFamily(cs.fontFamily);
      st.fontSize = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
      const block = Sel.blockOf(r.startContainer, r.startOffset);
      if (block) {
        const bcs = getComputedStyle(block);
        st.dir = bcs.direction;
        st.align = resolveAlign(bcs.textAlign, bcs.direction);
        const lh = parseFloat(bcs.lineHeight), fs = parseFloat(bcs.fontSize);
        st.lineHeight = lh && fs ? lh / fs : 1.24;
        st.block = block;
        st.style = App.format ? App.format.styleOf(block) : null;
        st.marginTop = parseFloat(bcs.marginTop) || 0;
        st.marginBottom = parseFloat(bcs.marginBottom) || 0;
      }
      const li = Sel.closest(r.startContainer, 'li');
      st.list = li ? li.parentElement.tagName.toLowerCase() : null;
      st.listStyle = li ? li.parentElement.style.listStyleType : '';
      const hnum = !li && block && block.getAttribute('data-hnum'); // a numbered heading shows as numbered (Numbering is on)
      if (hnum) {
        st.list = hnum === 'bullet' ? 'ul' : 'ol';
        st.listStyle = hnum === 'bullet' ? App.format.bulletStyle(block.getAttribute('data-hchar') || '•') : hnum === 'decimal' ? '' : hnum;
      }
      st.cell = Sel.closest(r.startContainer, 'td,th');
      st.inTable = !!st.cell;
      st.link = Sel.closest(r.startContainer, 'a');
      st.collapsed = r.collapsed;
      st.eq = App.equations ? App.equations.info() : null;
      if (st.eq) { // the equation's own size and math styles
        st.fontSize = Math.round(parseFloat(getComputedStyle(st.eq.span).fontSize) * 0.75 * 2) / 2;
        st.bold = App.equations.styleState('b');
        st.italic = App.equations.styleState('i');
      }
      if (App.format) App.format.overlay(st, r); // formatting picked with only a caret, for the text typed there next
      return st;
    },

    /* ---------------- content helpers ---------------- */
    isEmptyBlock(b) {
      return !b.textContent.replace(/[​\n]/g, '').length && !b.querySelector('img,hr,table,.page-break,.shape,.eq');
    },

    /** Convert block content to inline nodes separated by <br> (used when pasting blocks into a cell/list item). */
    flatten(frag) {
      const out = document.createDocumentFragment();
      const add = (node) => {
        if (node.nodeType === 1 && (Sel.isBlockLevel(node) || node.classList.contains('page-break'))) {
          if (node.tagName === 'HR' || node.matches('.page-break, .sect-break')) return;
          const before = out.childNodes.length;
          Array.from(node.childNodes).forEach(add);
          if (out.childNodes.length > before && Sel.isLeafBlock(node)) out.appendChild(document.createElement('br'));
        } else out.appendChild(node);
      };
      Array.from(frag.childNodes).forEach(add);
      if (out.lastChild && out.lastChild.nodeName === 'BR') out.lastChild.remove();
      return out;
    },

    /** Insert a DocumentFragment at the caret, splitting paragraphs when block content is inserted.
     *  With Track Changes on, the inserted content is marked as an insertion. */
    insertFragment(frag) {
      // a selected floating shape stays: what is inserted goes into its paragraph, after it, as in Word (deleting the
      // selection would delete the shape, and its emptied paragraph could merge into a table above). An inline one is
      // replaced, like the character it stands for
      const shp = App.shapes && !this.shapeText ? App.shapes.selected : null;
      if (shp && App.shapes.wrap(shp) !== 'inline') App.shapes.deselect(true);
      if (App.tables) App.tables.leaveBlock(); // a selected block of table cells: insert into its first cell
      if (App.track && App.track.active()) return App.track.trackedInsert(() => this.insertFragment(frag));
      let r = Sel.range();
      if (!r) { Sel.caretEnd(this.activeRoot()); r = Sel.range(); }
      if (!r.collapsed) { this.focus(false); exec('delete'); r = Sel.range() || r; }
      if (!frag.childNodes.length) return;
      const isBlockNode = (n) => n.nodeType === 1 && (Sel.isBlockLevel(n) || n.classList.contains('page-break'));
      const hasBlock = Array.from(frag.childNodes).some(isBlockNode);
      const block = Sel.blockOf(r.startContainer, r.startOffset);
      const nested = block && (block.tagName === 'LI' || block.tagName === 'TD' || block.tagName === 'TH' || (block.parentNode && Sel.closest(block.parentNode, 'li,td,th')));
      const tableInside = Array.from(frag.childNodes).some((n) => n.nodeName === 'TABLE');

      if (!hasBlock || !block || (nested && !tableInside)) {
        if (hasBlock) frag = this.flatten(frag);
        const last = frag.lastChild;
        r.insertNode(frag);
        if (last && last.parentNode) {
          const nr = document.createRange();
          nr.setStartAfter(last);
          nr.collapse(true);
          Sel.select(nr);
        }
        return;
      }

      const nodes = Array.from(frag.childNodes);
      const tail = document.createRange();
      tail.setStart(r.startContainer, r.startOffset);
      tail.setEnd(block, block.childNodes.length);
      const after = block.cloneNode(false);
      after.removeAttribute('id');
      after.appendChild(tail.extractContents());
      block.after(after);

      const isPara = (n) => n && n.nodeType === 1 && /^(P|H[1-6])$/.test(n.tagName);
      const stripBr = (el) => { if (el.lastChild && el.lastChild.nodeName === 'BR') el.lastChild.remove(); };
      let i = 0, anchor = block;
      const blockEmpty = this.isEmptyBlock(block);
      if (isPara(nodes[0]) && !blockEmpty) {
        stripBr(block);
        while (nodes[0].firstChild) block.appendChild(nodes[0].firstChild);
        i = 1;
      }
      for (; i < nodes.length; i++) { anchor.after(nodes[i]); anchor = nodes[i]; }
      const last = anchor;
      let caret;
      if (!this.isEmptyBlock(after) && isPara(last)) {
        stripBr(last);
        caret = { node: last, offset: last.childNodes.length };
        while (after.firstChild) last.appendChild(after.firstChild);
        after.remove();
      } else if (this.isEmptyBlock(after) && isPara(last) && last !== block) {
        after.remove();
        caret = { node: last, offset: last.childNodes.length };
      } else {
        caret = { node: after, offset: 0 };
      }
      // an emptied paragraph goes, except in front of a page, column or section break at the start of the document (or
      // of its container): the first page keeps a line to type on, as Word keeps the paragraph mark before the break
      const breakFirst = nodes[0] && nodes[0].nodeType === 1 && (nodes[0] as Element).matches('.page-break, .col-break, .sect-break');
      if (blockEmpty && block !== last && block.isConnected && !(breakFirst && !block.previousElementSibling)) block.remove();
      // a split can leave a paragraph holding only an empty text node: give it a line break so it keeps its height
      [block, last, after].forEach((b) => {
        if (!b.isConnected || !/^(P|H[1-6]|LI|TD|TH|PRE|BLOCKQUOTE)$/.test(b.tagName)) return;
        if (!b.textContent.length && !b.querySelector('img,br,table,hr,ul,ol,.page-break,.fld-page,.fld-pages,.fld-seq,.fld-ref,.shape,.eq')) { b.textContent = ''; b.appendChild(document.createElement('br')); }
      });
      Sel.caret(caret.node, caret.offset);
      if (caret.node.lastChild && caret.offset === caret.node.childNodes.length && caret.node.lastChild.nodeName === 'BR') Sel.caret(caret.node, caret.offset - 1);
    },

    /** Insert trusted HTML (templates, tables...). */
    insertHTML(html) {
      const frag = document.createRange().createContextualFragment(html);
      this.insertFragment(frag);
    },

    insertPlainText(text) {
      if (App.tables) App.tables.leaveBlock();
      if (App.track && App.track.active()) return App.track.trackedInsert(() => this.insertPlainText(text));
      text = String(text).replace(/\r\n?/g, '\n');
      if (!text.includes('\n')) { exec('insertText', text); return; }
      const docDir = App.doc.settings.dir;
      const frag = document.createDocumentFragment();
      text.split('\n').forEach((line) => {
        const p = document.createElement('p');
        if (line) p.textContent = line; else p.appendChild(document.createElement('br'));
        const d = U.strongDir(line);
        if (d && d !== docDir) p.setAttribute('dir', d);
        frag.appendChild(p);
      });
      this.insertFragment(frag);
    },

    insertText(s) { this.change(() => this.typeText(s)); },
    /** Type text at the caret (tracked when Track Changes is on). */
    typeText(s) {
      if (App.tables) App.tables.leaveBlock();
      if (App.format) App.format.beforeTyping('insertText'); // a symbol or a tab takes formatting waiting at the caret
      if (App.track && App.track.active()) App.track.insertText(s);
      else exec('insertText', s);
      if (App.format) App.format.afterTyping();
    },

    /** Keep the document structure valid: only blocks at top level, never empty. */
    normalize() {
      const root = this.el;
      Sel.preserve(() => {
        let run = null;
        for (const n of Array.from(root.childNodes)) {
          if (n.nodeType === 8 || (n.nodeType === 3 && !n.data.length)) { n.remove(); continue; }
          if (n.nodeType === 1 && (Sel.isBlockLevel(n) || n.classList.contains('page-break'))) { run = null; continue; }
          if (n.nodeType === 3 && /^[\n\r]+$/.test(n.data)) { n.remove(); continue; }
          if (!run) { run = document.createElement('p'); root.insertBefore(run, n); }
          run.appendChild(n);
        }
        this.fixNesting(root);
        if (App.captions) App.captions.fixIds(root); // one id, one element (what cross-references point to)
        if (App.sections) App.sections.check(); // a deleted section break leaves its headers to the section after it
        if (App.pictures) App.pictures.adopt(root); // loose <img> → picture objects (Word-like pictures)
        if (App.equations) { App.equations.tidy(root); if (this.activeRoot() !== root) App.equations.tidy(this.activeRoot()); } // display or inline equations
        if (App.review) App.review.tidy(root);
        if (App.comments) App.comments.gc();
        if (!root.firstChild) root.innerHTML = '<p><br></p>';
        let last = root.lastElementChild;
        if (last && last.classList.contains('q-endnotes')) { // the endnotes drawn after the text stay last (App.notes)
          last = last.previousElementSibling;
          if (!last) { root.insertBefore(document.createElement('p'), root.firstChild).appendChild(document.createElement('br')); last = null; }
        }
        if (last && (last.tagName === 'TABLE' || last.tagName === 'HR' || last.matches('.page-break, .col-break, .sect-break'))) {
          const p = document.createElement('p');
          p.appendChild(document.createElement('br'));
          last.after(p);
        }
      });
      this.convertFontTags();
    },

    /** Paragraphs must not contain block content. WebKit (Safari) creates lists inside the current
     *  paragraph (<p><ul>…</ul></p>); hoist such blocks out so pagination and export stay correct. */
    fixNesting(root) {
      const SEL = ':scope :is(p,h1,h2,h3,h4,h5,h6,div:not(.page-break)):not(.q-endnotes, .q-endnotes *, .toc, .toc *, .cols) > :is(ul,ol,table,p,div,blockquote,hr,h1,h2,h3,h4,h5,h6,pre)';
      for (let guard = 0; guard < 200; guard++) {
        const c = root.querySelector(SEL);
        if (!c) break;
        const b = c.parentNode;
        if (b === root || !root.contains(b)) break;
        const after = b.cloneNode(false);
        after.removeAttribute('id');
        while (c.nextSibling) after.appendChild(c.nextSibling);
        b.after(c);
        c.after(after);
        if (b.getAttribute('dir') && !c.getAttribute('dir') && /^(UL|OL|TABLE)$/.test(c.tagName)) c.setAttribute('dir', b.getAttribute('dir'));
        const empty = (x) => !x.textContent.replace(/[\u200B\s]/g, '').length && !x.querySelector('img,table,hr,ul,ol,.page-break,.shape,.eq');
        if (empty(b)) b.remove();
        if (empty(after)) after.remove();
      }
    },

    /** execCommand creates <font> tags (fontSize trick, fontName fallback). Convert them to styled spans. */
    convertFontTags() {
      const fonts = this.activeRoot().querySelectorAll('font');
      if (!fonts.length) return;
      Sel.preserve(() => {
        fonts.forEach((f) => {
          const span = document.createElement('span');
          if (f.getAttribute('style')) span.setAttribute('style', f.getAttribute('style'));
          const size = f.getAttribute('size'), face = f.getAttribute('face'), color = f.getAttribute('color');
          if (size) span.style.fontSize = size === '7' && this._pendingSize ? this._pendingSize + 'pt' : HTML_SIZES[size] || '';
          if (face) span.style.fontFamily = face;
          if (color) span.style.color = color;
          while (f.firstChild) span.appendChild(f.firstChild);
          f.replaceWith(span);
        });
      });
    },

    getHTML() {
      this.el.normalize();
      return App.layout.cleanHTML(this.el);
    },
    setHTML(html) {
      this.el.innerHTML = html || '<p><br></p>';
      if (App.images) App.images.deselect();
      if (App.sections) App.sections.remember(); // the section breaks of this document (not deleted ones of the last)
      this.normalize();
      if (App.equations) App.equations.tidy(this.el, true); // equations drawn again from their data
      if (App.tableStyles) App.tableStyles.decorateAll(this.el);
    },
    text() {
      const all = this.el.innerText || '';
      const notes = this.el.querySelector(':scope > .q-endnotes'); // the endnotes drawn after the text are not its text
      if (!notes) return all;
      const tail = notes.innerText || '', i = tail ? all.lastIndexOf(tail) : -1;
      return i >= 0 ? all.slice(0, i) : all;
    },
    isBlank() { return !this.text().trim() && !this.el.querySelector('img,table,hr,.shape,.eq'); },
  };
  export const editor = Editor;
}

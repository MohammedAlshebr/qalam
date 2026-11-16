/* Qalam — Track Changes (Review › Track Changes), like Microsoft Word.
 *
 * While tracking is on nothing is really deleted: typed text is wrapped in <ins>, removed text is kept and
 * wrapped in <del>. Both carry data-a (author) and data-d (ISO date). A paragraph mark that was inserted or
 * deleted is flagged on its block: data-tc="ins|del" (+ data-tca author, data-tcd date); inserted/deleted
 * tables, page breaks and lines carry the same flag. Accept / Reject turn the markup into normal content.
 * Formatting changes are not tracked in this version.
 *
 * Hooks used by App.editor: beforeInput(e) for keystrokes, trackedInsert(fn) around programmatic inserts
 * (paste, symbols, pictures, tables…), deleteRange(range) for cut. App.review holds DOM helpers shared with
 * comments; App.user is the current author (Options › User name). */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  const now = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const COLORS = ['#c42b1c', '#0f6cbd', '#107c10', '#8764b8', '#ca5010', '#038387', '#c239b3', '#986f0b'];
  const OBJ_SEL = 'table, hr, div.page-break';
  const FLAG_ATTRS = ['data-tc', 'data-tca', 'data-tcd'];
  const MODES = ['simple', 'all', 'none', 'original'];
  let bars = null, authorStyle = null;

  /* ---------------- the current user ---------------- */
  let actingAs = ''; // set by App.user.as() while someone else's changes are made
  export const user = {
    name() { return actingAs || String(App.prefs.get('author', '') || App.native.userName || t('user.default')).trim() || t('user.default'); },
    /** Make the changes in fn as another author: with Track Changes on, the assistant's edits are marked as Claude's. */
    as<R>(name: string, fn: () => R): R {
      const was = actingAs;
      actingAs = name;
      try { return fn(); } finally { actingAs = was; }
    },
    initials(name?) {
      if (name == null) {
        const v = String(App.prefs.get('initials', '') || '').trim();
        if (v) return v;
        name = App.user.name();
      }
      const words = String(name).trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/^ال(?=\S{2,})/, ''));
      if (!words.length) return '?';
      const first = Array.from(words[0])[0] || '';
      const last = words.length > 1 ? Array.from(words[words.length - 1])[0] || '' : '';
      return (first + last).toUpperCase();
    },
    color(name) {
      let h = 0;
      for (const ch of String(name || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
      return COLORS[h % COLORS.length];
    },
  };

  /* ---------------- shared DOM helpers ---------------- */
  const R = {
    now,
    /** Nearest ancestor (or self) element of node passing test, below stop. */
    up(node, test, stop) {
      for (let n = node && node.nodeType === 3 ? node.parentNode : node; n && n !== stop && n.nodeType === 1; n = n.parentNode) if (test(n)) return n;
      return null;
    },
    unwrap(el) {
      const p = el.parentNode;
      if (!p) return;
      while (el.firstChild) p.insertBefore(el.firstChild, el);
      el.remove();
    },
    wrap(node, wrapper) {
      node.parentNode.insertBefore(wrapper, node);
      wrapper.appendChild(node);
      return wrapper;
    },
    /** Is node entirely inside range? */
    contains(range, node) {
      const r = document.createRange();
      try { r.selectNode(node); } catch (e) { return false; }
      return range.compareBoundaryPoints(Range.START_TO_START, r) <= 0 && range.compareBoundaryPoints(Range.END_TO_END, r) >= 0;
    },
    cellOf(n, root) { return R.up(n, (x) => x.tagName === 'TD' || x.tagName === 'TH', root); },
    /** A <br> that only keeps an empty line/paragraph open (nothing meaningful follows it in its block). */
    isTrailingBr(br) {
      const blk = Sel.blockOf(br, 0) || br.parentNode;
      for (let n = br; n && n !== blk; n = n.parentNode) {
        for (let s = n.nextSibling; s; s = s.nextSibling) {
          if (s.nodeType === 3 && s.data.length) return false;
          if (s.nodeType === 1 && !s.classList.contains('q-mark')) return false;
        }
      }
      return true;
    },
    leafWalker(root) { return document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (Sel.isLeafBlock(n) ? 1 : 3) }); },
    nextLeaf(b, root) { const w = R.leafWalker(root); w.currentNode = b; return w.nextNode(); },
    prevLeaf(b, root) { const w = R.leafWalker(root); w.currentNode = b; return w.previousNode(); },

    /** Text nodes, line breaks, pictures and fields inside the range, in document order.
     *  Text nodes are split at the range boundaries so they can be wrapped individually. */
    atoms(range, root) {
      const { nodes, range: r } = Sel.textNodes(range);
      const out = [];
      const locked = (n) => R.up(n, (x) => x.getAttribute('contenteditable') === 'false', root);
      for (const n of nodes) {
        const p = n.parentNode;
        if (!p || p === root || Sel.CONTAINERS.has(p.tagName)) continue; // formatting whitespace between blocks
        if (locked(n)) continue;
        out.push(n);
      }
      let anc = r.commonAncestorContainer;
      if (anc.nodeType !== 1) anc = anc.parentNode;
      if (anc) {
        (anc as HTMLElement).querySelectorAll('img, br, .fld-page, .fld-pages').forEach((e) => {
          if (!R.contains(r, e)) return;
          if (e.tagName === 'BR' && R.isTrailingBr(e)) return;
          if (e.tagName !== 'SPAN' && locked(e.parentNode)) return;
          out.push(e);
        });
      }
      out.sort((a, b) => (a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      return out;
    },

    /** Leaf blocks whose paragraph mark lies inside the range (never across table cells). */
    marks(range, root) {
      const start = Sel.blockOf(range.startContainer, range.startOffset);
      const end = Sel.blockOf(range.endContainer, range.endOffset);
      if (!start || start === end) return [];
      const out = [];
      const w = R.leafWalker(root);
      w.currentNode = start;
      for (let b = start, guard = 0; b && guard < 100000; b = w.nextNode(), guard++) {
        if (b === end || b.contains(range.endContainer)) break;
        if (b !== start && !range.intersectsNode(b)) break;
        const next = R.nextLeaf(b, root);
        if (next && R.cellOf(next, root) === R.cellOf(b, root)) out.push(b);
      }
      return out;
    },

    /** Tables, lines and page breaks entirely inside the range (outermost ones only). */
    objects(range, root) {
      const out = [];
      root.querySelectorAll(OBJ_SEL).forEach((o) => {
        if (out.some((x) => x.contains(o))) return;
        if (R.contains(range, o)) out.push(o);
      });
      return out;
    },

    /** Move node out of its ancestor anc, splitting anc around it (formatting in between is cloned). */
    liftOut(node, anc) {
      const p = anc.parentNode;
      if (!p || !anc.contains(node) || anc === node) return;
      const after = document.createRange();
      after.setStartAfter(node);
      after.setEnd(anc, anc.childNodes.length);
      const fa = after.extractContents();
      const before = document.createRange();
      before.setStart(anc, 0);
      before.setEndBefore(node);
      const fb = before.extractContents();
      const has = (f) => f.textContent.length || f.querySelector('img,br,.fld-page,.fld-pages');
      if (has(fb)) { const a = anc.cloneNode(false); a.appendChild(fb); p.insertBefore(a, anc); }
      if (has(fa)) { const a = anc.cloneNode(false); a.appendChild(fa); p.insertBefore(a, anc.nextSibling); }
      R.unwrap(anc);
    },

    /** Keep review markup tidy: drop empty wrappers, merge neighbours of the same change/comment. */
    tidy(root) {
      Sel.preserve(() => {
        const all = Array.from(root.querySelectorAll('ins, del, span.cmt'));
        for (const e of all) {
          if (!e.isConnected) continue;
          if (!e.textContent.length && !e.querySelector('img,br,.fld-page,.fld-pages')) { e.remove(); continue; }
          if (e.tagName !== 'SPAN' && e.querySelector('p,h1,h2,h3,h4,h5,h6,li,ul,ol,table,div,blockquote,pre,hr')) { R.unwrap(e); continue; }
          let p = e.previousSibling;
          while (p && p.nodeType === 3 && !p.data.length) { const x = p.previousSibling; p.remove(); p = x; }
          if (p && p.nodeType === 1 && p.tagName === e.tagName && R.sameMark(p, e)) {
            while (e.firstChild) p.appendChild(e.firstChild);
            e.remove();
          }
        }
      });
    },
    sameMark(a, b) {
      if (a.tagName === 'SPAN') return a.getAttribute('data-cid') === b.getAttribute('data-cid');
      return a.getAttribute('data-a') === b.getAttribute('data-a');
    },

    /** Final text view for copying: no deletions, insertions and comment anchors unwrapped. */
    cleanCopy(root) {
      root.querySelectorAll('del').forEach((d) => d.remove());
      root.querySelectorAll('ins, span.cmt').forEach((i) => R.unwrap(i));
      root.querySelectorAll('[data-tc]').forEach((b) => FLAG_ATTRS.forEach((a) => b.removeAttribute(a)));
    },
    /** Plain text of an element as shown with all changes accepted. */
    finalText(el) {
      const c = el.cloneNode(true);
      R.cleanCopy(c);
      App.layout.stripArtifacts(c);
      const host = U.el('div', { class: 'doc', style: { position: 'fixed', left: '-99999px', top: '0', width: (el.offsetWidth || 600) + 'px' } });
      host.appendChild(c);
      document.body.appendChild(host);
      const txt = c.innerText || c.textContent || '';
      host.remove();
      return txt;
    },

    /** "Just now", "5 minutes ago"… (falls back to a date). */
    ago(iso) {
      const d = new Date(iso);
      if (!iso || isNaN(+d)) return '';
      const s = (Date.now() - d.getTime()) / 1000;
      const ar = App.i18n.lang === 'ar';
      const loc = ar ? 'ar-u-nu-latn' : App.i18n.lang;
      if (s < 45) return t('cmt.justNow');
      try {
        const rtf = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
        if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), 'minute');
        if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
        if (s < 7 * 86400) return rtf.format(-Math.round(s / 86400), 'day');
      } catch (e) { /* old engines */ }
      return R.fullDate(iso);
    },
    fullDate(iso) {
      const d = new Date(iso);
      if (!iso || isNaN(+d)) return '';
      return d.toLocaleString(App.i18n.lang === 'ar' ? 'ar-u-nu-latn' : App.i18n.lang, { dateStyle: 'medium', timeStyle: 'short' });
    },
  };
  export const review = R;

  const toRange = (sr) => { const r = document.createRange(); r.setStart(sr.startContainer, sr.startOffset); r.setEnd(sr.endContainer, sr.endOffset); return r; };
  const norm = (s) => String(s).replace(/ /g, ' ');

  /* ---------------- track changes ---------------- */
  const T = {
    _comp: undefined as Range | null,   // IME composition range
    mode: MODES.includes(App.prefs.get('markupMode', 'all')) ? App.prefs.get('markupMode', 'all') : 'all',
    MODES,
    busy: 0,

    /** Track the edit being made now? (not in header/footer) */
    active() { return !!App.doc.track && !E().hfActive && !E().shapeText && !T.busy; },
    isIns: (n) => !!n && n.nodeType === 1 && n.tagName === 'INS',
    isDel: (n) => !!n && n.nodeType === 1 && n.tagName === 'DEL',
    isObj: (n) => !!n && n.nodeType === 1 && n.matches(OBJ_SEL),
    authorOf: (e) => e.getAttribute('data-a') || e.getAttribute('data-tca') || '',
    dateOf: (e) => e.getAttribute('data-d') || e.getAttribute('data-tcd') || '',
    mine: (e) => T.authorOf(e) === App.user.name(),
    flagOf: (b) => b.getAttribute('data-tc'),
    kindOf: (e) => (T.isIns(e) ? 'ins' : T.isDel(e) ? 'del' : e.getAttribute('data-tc')),
    make(tag) {
      const e = document.createElement(tag);
      e.setAttribute('data-a', App.user.name());
      e.setAttribute('data-d', now());
      return e;
    },
    flag(b, type) { b.setAttribute('data-tc', type); b.setAttribute('data-tca', App.user.name()); b.setAttribute('data-tcd', now()); },
    unflag(b) { FLAG_ATTRS.forEach((a) => b.removeAttribute(a)); },
    has() { return !!(E().el && E().el.querySelector('ins, del, [data-tc]')); },

    init() {
      const docroot = document.getElementById('docroot');
      bars = U.el('div', { id: 'tc-bars', 'aria-hidden': 'true' });
      docroot.appendChild(bars);
      authorStyle = U.el('style', { id: 'tc-authors' });
      document.head.appendChild(authorStyle);
      T.applyMode();
      const host = document.getElementById('docroot');
      host.addEventListener('compositionstart', () => { const r = Sel.get(); T._comp = r && T.active() ? (() => { const c = r.cloneRange(); c.collapse(true); return c; })() : null; });
      host.addEventListener('compositionend', () => T.compositionEnd());
      E().el.addEventListener('mouseover', (e) => T.hoverInfo(e));
      E().el.addEventListener('dragstart', (e) => { if (T.active() && e.dataTransfer) e.dataTransfer.effectAllowed = 'copyMove'; });
      const refresh = U.rafThrottle(() => { T.renderBars(); T.updateAuthors(); });
      App.on('layout', refresh);
      App.on('change', refresh);
      App.on('markup', refresh);
      App.on('zoom', refresh);
    },

    toggle(on?) {
      App.doc.track = on === undefined ? !App.doc.track : !!on;
      App.ui.toast(t(App.doc.track ? 'tc.onToast' : 'tc.offToast'));
      App.emit('track', App.doc.track);
      App.emit('selection', App.state);
    },

    setMode(m) {
      if (!MODES.includes(m)) return;
      T.mode = m;
      App.prefs.set('markupMode', m);
      T.applyMode();
      App.layout.paginate();
      App.emit('markup', m);
      App.emit('selection', App.state);
    },
    applyMode() {
      const ed = E().el;
      if (!ed) return;
      MODES.forEach((k) => ed.classList.toggle('tc-' + k, T.mode === k));
    },

    /* ---------- keystrokes ---------- */
    /** Called by the editor for every beforeinput event. Returns true when the edit was handled here. */
    beforeInput(e) {
      if (!T.active()) return false;
      const type = e.inputType || '';
      const tr = e.getTargetRanges ? e.getTargetRanges() : [];
      if (type === 'insertText' || type === 'insertReplacementText' || type === 'insertFromYank') {
        const data = e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        e.preventDefault();
        if (!data) return true;
        T.typing(() => {
          if (type === 'insertReplacementText' && tr[0] && !tr[0].collapsed) {
            const r = toRange(tr[0]);
            Sel.select(r);
          }
          T.insertText(data);
        });
        return true;
      }
      if (type === 'insertParagraph') { e.preventDefault(); T.typing(() => T.insertParagraph()); return true; }
      if (type === 'insertLineBreak') { e.preventDefault(); T.typing(() => T.insertLineBreak()); return true; }
      if (type.startsWith('delete')) {
        if (type === 'deleteByCut') return false; // the cut event does it
        e.preventDefault();
        const fwd = /Forward$/.test(type) || type === 'deleteByDrag' || type === 'deleteContent';
        T.typing(() => {
          const r = T.deletionRange(type, tr);
          if (r && !r.collapsed) T.deleteRange(r, fwd ? 'forward' : 'backward');
        });
        return true;
      }
      if (type === 'insertTranspose') { e.preventDefault(); return true; }
      return false;
    },

    /** Run a keystroke-sized tracked edit, grouped into the typing undo step like native typing. */
    typing(fn) {
      const ed = E();
      if (!App.history.pending) App.history.before();
      ed._depth++;
      T.busy++;
      try { fn(); } catch (err) { console.error(err); } finally { T.busy--; ed._depth--; }
      App.history.typing();
      ed.normalize();
      App.layout.schedule();
      ed.updateState();
      App.emit('change');
    },

    /** Range to delete for a delete* input at a collapsed caret, skipping text that is already deleted. */
    deletionRange(type, tr) {
      const cur = Sel.get();
      if (type === 'deleteByDrag' && tr[0]) return toRange(tr[0]);
      if (!cur) return null;
      if (!cur.collapsed) return cur.cloneRange();
      const fwd = /Forward$/.test(type);
      const gran = /Word/.test(type) ? 'word' : /SoftLine/.test(type) ? 'lineboundary' : /HardLine/.test(type) ? 'paragraphboundary' : 'character';
      let r = tr[0] && !tr[0].collapsed ? toRange(tr[0]) : T.extend(cur, fwd, gran);
      for (let i = 0; i < 500 && r && !r.collapsed && T.allDeleted(r); i++) {
        const c = r.cloneRange();
        c.collapse(!fwd);
        const nr = T.extend(c, fwd, gran);
        if (!nr || nr.collapsed) { Sel.select(c); return null; }
        if (nr.compareBoundaryPoints(Range.START_TO_START, r) === 0 && nr.compareBoundaryPoints(Range.END_TO_END, r) === 0) return null;
        r = nr;
      }
      return r;
    },
    extend(caret, fwd, gran) {
      const sel = window.getSelection();
      Sel.select(caret.cloneRange());
      try { sel.modify('extend', fwd ? 'forward' : 'backward', gran); } catch (e) { return null; }
      const r = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      Sel.select(caret.cloneRange());
      return r && E().el.contains(r.commonAncestorContainer) ? r : null;
    },
    /** Does the range only cover content that is already marked as deleted? */
    allDeleted(r) {
      const root = E().el;
      let any = false;
      const anc = r.commonAncestorContainer;
      const texts = [];
      if (anc.nodeType === 3) texts.push(anc);
      else {
        const w = document.createTreeWalker(anc, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) if (r.intersectsNode(n)) texts.push(n);
      }
      for (const n of texts) {
        const s = n === r.startContainer ? r.startOffset : 0;
        const e = n === r.endContainer ? r.endOffset : n.length;
        if (e <= s || !n.parentNode || Sel.CONTAINERS.has(n.parentNode.tagName)) continue;
        any = true;
        if (!R.up(n, T.isDel, root)) return false;
      }
      if (anc.nodeType === 1) for (const img of anc.querySelectorAll('img')) if (R.contains(r, img)) { any = true; if (!R.up(img, T.isDel, root)) return false; }
      for (const b of R.marks(r, root)) { any = true; if (T.flagOf(b) !== 'del') return false; }
      return any;
    },

    /** Insert text at the caret as a tracked insertion (a selection is marked as deleted first). */
    insertText(text) {
      const root = E().el;
      let r = Sel.get();
      if (!r) return;
      if (!r.collapsed) { T.deleteRange(r.cloneRange(), 'forward'); r = Sel.get(); if (!r) return; }
      // never type inside deleted text: step out of it
      const d = R.up(r.startContainer, T.isDel, root);
      if (d) {
        let top = d;
        for (let x = d.parentNode; x && x !== root; x = x.parentNode) if (T.isDel(x)) top = x;
        const pre = document.createRange();
        pre.setStart(top, 0);
        pre.setEnd(r.startContainer, r.startOffset);
        const c = document.createRange();
        if (!pre.toString().length) c.setStartBefore(top); else c.setStartAfter(top);
        c.collapse(true);
        Sel.select(c);
        r = c;
      }
      const start = r.cloneRange();
      start.collapse(true);
      const ok = E().exec('insertText', text);
      let cur = Sel.get();
      if (!ok || !cur) {
        const tn = document.createTextNode(text);
        start.insertNode(tn);
        Sel.caret(tn, tn.length);
        cur = Sel.get();
      }
      let ins = document.createRange();
      try { ins.setStart(start.startContainer, start.startOffset); ins.setEnd(cur.startContainer, cur.startOffset); } catch (e) { ins = null; }
      if (!ins || ins.collapsed || norm(ins.toString()) !== norm(text)) ins = T.backRange(cur, text.length) || ins;
      const last = T.wrapInserted(ins);
      T.caretAfter(last);
    },
    /** Range of the `len` characters before a caret (fallback when the browser put text somewhere unexpected). */
    backRange(caret, len) {
      if (!caret) return null;
      let node = caret.startContainer, off = caret.startOffset;
      if (node.nodeType !== 3) {
        const w = document.createTreeWalker(E().el, NodeFilter.SHOW_TEXT);
        let prev = null, n;
        const probe = document.createRange();
        probe.setStart(node, off);
        while ((n = w.nextNode())) { if (probe.comparePoint(n, n.length) <= 0) prev = n; else break; }
        if (!prev) return null;
        node = prev; off = prev.length;
      }
      const r = document.createRange();
      r.setEnd(node, off);
      let need = len;
      const w = document.createTreeWalker(E().el, NodeFilter.SHOW_TEXT);
      w.currentNode = node;
      let cur = node, o = off;
      while (cur) {
        if (o >= need) { r.setStart(cur, o - need); return r; }
        need -= o;
        cur = w.previousNode();
        o = cur ? cur.length : 0;
      }
      return null;
    },
    caretAfter(node) {
      if (!node || !node.isConnected) return;
      if (node.nodeType === 3) { Sel.caret(node, node.length); return; }
      const r = document.createRange();
      r.setStartAfter(node);
      r.collapse(true);
      Sel.select(r);
    },

    insertParagraph() {
      let r = Sel.get();
      if (!r) return;
      if (!r.collapsed) { T.deleteRange(r.cloneRange(), 'forward'); r = Sel.get(); if (!r) return; }
      E().exec('insertParagraph');
      const cur = Sel.get();
      if (!cur) return;
      const b = Sel.blockOf(cur.startContainer, cur.startOffset);
      const prev = b && R.prevLeaf(b, E().el);
      if (prev && !(T.flagOf(prev) === 'ins' && T.mine(prev))) T.flag(prev, 'ins');
    },

    insertLineBreak() {
      let r = Sel.get();
      if (!r) return;
      if (!r.collapsed) { T.deleteRange(r.cloneRange(), 'forward'); r = Sel.get(); if (!r) return; }
      const start = r.cloneRange();
      start.collapse(true);
      E().exec('insertLineBreak');
      const cur = Sel.get();
      if (!cur) return;
      const rr = document.createRange();
      try { rr.setStart(start.startContainer, start.startOffset); rr.setEnd(cur.startContainer, cur.startOffset); } catch (e) { return; }
      const last = T.wrapInserted(rr);
      if (last) T.caretAfter(last);
    },

    compositionEnd() {
      const start = T._comp;
      T._comp = null;
      if (!start || !T.active()) return;
      setTimeout(() => {
        const cur = Sel.get();
        if (!cur || !start.startContainer.isConnected) return;
        const r = document.createRange();
        try { r.setStart(start.startContainer, start.startOffset); r.setEnd(cur.startContainer, cur.startOffset); } catch (e) { return; }
        if (r.collapsed) return;
        T.typing(() => { const last = T.wrapInserted(r); T.caretAfter(last); });
      }, 0);
    },

    /** Text dropped by drag & drop is selected afterwards: mark it as inserted. */
    afterDrop() {
      const r = Sel.get();
      if (!r || r.collapsed) return;
      T.busy++;
      try { T.wrapInserted(r.cloneRange()); } finally { T.busy--; }
    },

    /** Run fn (which inserts content at the caret) and mark everything it inserted. */
    trackedInsert(fn) {
      let r = Sel.range();
      if (r && !r.collapsed) { T.deleteRange(r.cloneRange(), 'forward'); r = Sel.range(); }
      if (!r) { T.busy++; try { return fn(); } finally { T.busy--; } }
      const start = r.cloneRange();
      start.collapse(true);
      let res;
      T.busy++;
      try { res = fn(); } finally { T.busy--; }
      const cur = Sel.range();
      if (!cur || !start.startContainer.isConnected) return res;
      const ins = document.createRange();
      try { ins.setStart(start.startContainer, start.startOffset); ins.setEnd(cur.startContainer, cur.startOffset); } catch (e) { return res; }
      if (ins.collapsed) return res;
      const keep = cur.cloneRange();
      const last = T.wrapInserted(ins);
      if (keep.startContainer.isConnected && keep.startContainer.nodeType === 3) Sel.select(keep);
      else if (last) T.caretAfter(last);
      return res;
    },

    /** Mark everything inside the range as inserted by the current user. Returns the last atom. */
    wrapInserted(range) {
      const root = E().el;
      if (!range || range.collapsed) return null;
      const objs = R.objects(range, root);
      objs.forEach((o) => { if (!(T.flagOf(o) === 'ins' && T.mine(o))) T.flag(o, 'ins'); });
      const inObj = (n) => objs.some((o) => o.contains(n));
      R.marks(range, root).forEach((b) => { if (!inObj(b) && !(T.flagOf(b) === 'ins' && T.mine(b))) T.flag(b, 'ins'); });
      const atoms = R.atoms(range, root).filter((a) => !inObj(a));
      let last = null;
      for (const a of atoms) {
        last = a;
        if (R.up(a, (x) => T.isIns(x) && T.mine(x), root)) continue;
        const d = R.up(a, T.isDel, root);
        if (d) R.liftOut(a, d);
        const oi = R.up(a, T.isIns, root);
        if (oi) R.liftOut(a, oi);
        R.wrap(a, T.make('ins'));
      }
      return last;
    },

    /** Mark the range as deleted (the current user's own insertions really disappear). The caret ends
     *  before the deletion for dir 'backward', after it for 'forward'. */
    deleteRange(range, dir) {
      const root = E().el;
      if (!range || range.collapsed) return;
      const m = Sel.mark(range);
      if (!m) return;
      const inner = document.createRange();
      inner.setStartAfter(m.s);
      inner.setEndBefore(m.e);
      const objs = R.objects(inner, root);
      const inObj = (n) => objs.some((o) => o.contains(n));
      const marks = R.marks(inner, root).filter((b) => !inObj(b));
      const atoms = R.atoms(inner, root).filter((a) => !inObj(a));
      for (const a of atoms) {
        if (R.up(a, (x) => T.isIns(x) && T.mine(x), root)) { a.remove(); continue; }
        if (R.up(a, T.isDel, root)) continue;
        R.wrap(a, T.make('del'));
      }
      objs.forEach((o) => { if (T.flagOf(o) === 'ins' && T.mine(o)) o.remove(); else if (T.flagOf(o) !== 'del') T.flag(o, 'del'); });
      for (let i = marks.length - 1; i >= 0; i--) {
        const b = marks[i];
        if (!b.isConnected) continue;
        if (T.flagOf(b) === 'ins' && T.mine(b)) T.mergeNext(b);
        else if (T.flagOf(b) !== 'del') T.flag(b, 'del');
      }
      const target = dir === 'backward' ? m.s : m.e;
      if (target.isConnected) {
        const r = document.createRange();
        const prev = target.previousSibling, next = target.nextSibling;
        if (prev && prev.nodeType === 3) r.setStart(prev, (prev as Text).length);
        else if (next && next.nodeType === 3) r.setStart(next, 0);
        else r.setStartBefore(target);
        r.collapse(true);
        Sel.select(r);
      }
      m.s.remove();
      (m.e as HTMLElement).remove();
    },

    /** Join a block with the next one (a paragraph mark really goes away). */
    mergeNext(b) {
      const root = E().el;
      const n = R.nextLeaf(b, root);
      T.unflag(b);
      if (!n || R.cellOf(n, root) !== R.cellOf(b, root) || n.contains(b) || b.contains(n)) return;
      if (b.lastChild && b.lastChild.nodeName === 'BR' && R.isTrailingBr(b.lastChild)) b.lastChild.remove();
      while (n.firstChild && !(n.firstChild.nodeType === 1 && Sel.isBlockLevel(n.firstChild))) b.appendChild(n.firstChild);
      FLAG_ATTRS.forEach((a) => { const v = (n as HTMLElement).getAttribute(a); if (v) b.setAttribute(a, v); });
      if (!n.firstChild) {
        let p = n.parentNode;
        (n as HTMLElement).remove();
        while (p && p !== root && /^(UL|OL)$/.test((p as HTMLElement).tagName) && !p.children.length) { const q = p.parentNode; (p as HTMLElement).remove(); p = q; }
      }
      if (!b.firstChild) b.appendChild(document.createElement('br'));
    },

    /* ---------- accept / reject ---------- */
    elements() { return Array.from(E().el.querySelectorAll('ins, del, [data-tc]')); },
    /** Changes as groups of adjacent pieces (same kind and author, nothing in between). */
    groups() {
      const out = [];
      let cur = null;
      for (const e of T.elements()) {
        const inline = T.isIns(e) || T.isDel(e);
        if (cur && inline && cur.inline && cur.kind === T.kindOf(e) && cur.author === T.authorOf(e)) {
          const last = cur.els[cur.els.length - 1];
          if (last.contains(e)) continue;
          const gap = document.createRange();
          gap.setStartAfter(last);
          gap.setEndBefore(e);
          if (!gap.collapsed && !gap.toString().length && Sel.blockOf(last, 0) === Sel.blockOf(e, 0)) { cur.els.push(e); continue; }
          if (gap.collapsed) { cur.els.push(e); continue; }
        }
        cur = { els: [e], kind: T.kindOf(e), author: T.authorOf(e), date: T.dateOf(e), inline };
        out.push(cur);
      }
      return out;
    },
    groupRange(g) {
      const r = document.createRange();
      const f = g.els[0], l = g.els[g.els.length - 1];
      if (g.inline) { r.setStartBefore(f); r.setEndAfter(l); }
      else if (f.tagName === 'TABLE') { const p = f.querySelector('td,th'); r.selectNodeContents(p || f); r.collapse(true); }
      else if (T.isObj(f)) r.selectNode(f);
      else { r.selectNodeContents(f); r.collapse(false); if (f.lastChild && f.lastChild.nodeName === 'BR') { r.setStartBefore(f.lastChild); r.collapse(true); } }
      return r;
    },
    /** Changes touched by the selection (or containing the caret). */
    groupsAt(range) {
      if (!range) return [];
      const gs = T.groups();
      if (!range.collapsed) return gs.filter((g) => g.els.some((e) => range.intersectsNode(e)));
      const p = [range.startContainer, range.startOffset];
      const around = (e) => { const nr = document.createRange(); nr.selectNode(e); return nr.comparePoint(p[0], p[1]) === 0; };
      const inl = gs.filter((g) => g.inline && g.els.some((e) => e.contains(p[0]) || around(e)));
      if (inl.length) return inl;
      return gs.filter((g) => !g.inline && g.els.some((e) => e.contains(p[0])));
    },
    apply(groups, accept) {
      const els = [];
      groups.forEach((g) => g.els.forEach((e) => els.push(e)));
      els.sort((a, b) => (a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      for (let i = els.length - 1; i >= 0; i--) {
        const e = els[i];
        if (!e.isConnected) continue;
        if (T.isIns(e)) { if (accept) R.unwrap(e); else e.remove(); continue; }
        if (T.isDel(e)) { if (accept) e.remove(); else R.unwrap(e); continue; }
        const goes = (T.flagOf(e) === 'ins') !== accept; // a rejected insertion or an accepted deletion
        if (!goes) { T.unflag(e); continue; }
        if (T.isObj(e)) e.remove();
        else T.mergeNext(e);
      }
    },
    /** Accept/Reject the change at the selection; then (optionally) move to the next one, like Word. */
    current(accept, moveNext) {
      const r = Sel.range();
      const gs = T.groupsAt(r);
      if (!gs.length) { T.go(1); return; }
      E().change(() => {
        // remember where the change ends so the caret can stay there
        const last = gs[gs.length - 1].els.slice(-1)[0];
        const marker = U.el('span', { class: 'q-mark' });
        if (!T.isIns(last) && !T.isDel(last) && !T.isObj(last)) {
          const br = last.lastChild && last.lastChild.nodeName === 'BR' && R.isTrailingBr(last.lastChild) ? last.lastChild : null;
          last.insertBefore(marker, br);
        } else last.after(marker);
        T.apply(gs, accept);
        if (marker.isConnected) {
          const p = marker.parentNode;
          if (Sel.blockOf(marker, 0) && Sel.isLeafBlock(Sel.blockOf(marker, 0))) {
            const c = document.createRange();
            c.setStartBefore(marker);
            c.collapse(true);
            Sel.select(c);
            marker.remove();
            p.normalize();
          } else {
            const next = R.nextLeaf(marker, E().el);
            marker.remove();
            if (next) Sel.caretStart(next);
          }
        }
      });
      if (moveNext && T.has()) T.go(1, true);
    },
    all(accept) {
      if (!T.has()) { App.ui.toast(t('tc.none')); return; }
      E().change(() => T.apply(T.groups(), accept));
      App.ui.toast(t(accept ? 'tc.acceptedAll' : 'tc.rejectedAll'));
    },
    /** Select the next (dir 1) or previous (dir -1) change. */
    go(dir, quiet?) {
      const gs = T.groups();
      if (!gs.length) { if (!quiet) App.ui.toast(t('tc.none')); return false; }
      const r = Sel.range();
      let target = null;
      if (r) {
        // next: first change starting at/after the end of the selection; previous: last change ending before its start
        const pos = r.cloneRange();
        pos.collapse(dir < 0);
        if (dir > 0) {
          target = gs.find((g) => {
            const gr = T.groupRange(g), c = gr.compareBoundaryPoints(Range.START_TO_START, pos);
            return gr.collapsed ? c > 0 : c >= 0;
          });
        } else {
          target = gs.slice().reverse().find((g) => {
            const gr = T.groupRange(g), c = gr.compareBoundaryPoints(Range.START_TO_END, pos);
            return gr.collapsed ? c < 0 : c <= 0;
          });
        }
      }
      if (!target) target = dir > 0 ? gs[0] : gs[gs.length - 1];
      const gr = T.groupRange(target);
      E().el.focus({ preventScroll: true });
      Sel.select(gr);
      App.layout.reveal(gr);
      E().updateState();
      return true;
    },

    /* ---------- display ---------- */
    renderBars() {
      if (!bars) return;
      const show = T.mode === 'all' || T.mode === 'simple';
      const els = show && App.layout.g ? T.elements() : [];
      if (!els.length) { if (bars.firstChild) bars.innerHTML = ''; return; }
      const L = App.layout, z = L.view === 'web' ? 1 : L.zoom;
      const dr = document.getElementById('docroot').getBoundingClientRect();
      const er = E().el.getBoundingClientRect();
      const rtl = App.doc.settings.dir === 'rtl';
      const x = rtl ? (er.right - dr.left) / z + 9 : (er.left - dr.left) / z - 12;
      const spans = [];
      const add = (rc) => { if (rc && rc.height > 0) spans.push([(rc.top - dr.top) / z, (rc.bottom - dr.top) / z]); };
      for (const e of els) {
        const rects = e.getClientRects();
        if (!rects.length) { add(T.visibleRect(e)); continue; }
        if (!T.isObj(e) && e.hasAttribute('data-tc')) {
          const r = document.createRange();
          r.selectNodeContents(e);
          const rs = r.getClientRects();
          add(rs.length ? rs[rs.length - 1] : rects[rects.length - 1]);
          continue;
        }
        for (const rc of rects) add(rc);
      }
      spans.sort((a, b) => a[0] - b[0]);
      const merged = [];
      for (const s of spans) {
        const l = merged[merged.length - 1];
        if (l && s[0] <= l[1] + 2) l[1] = Math.max(l[1], s[1]); else merged.push(s.slice());
      }
      bars.classList.toggle('simple', T.mode === 'simple');
      bars.innerHTML = merged.map(([a, b]) => `<div class="tc-bar" style="left:${x.toFixed(1)}px;top:${a.toFixed(1)}px;height:${(b - a).toFixed(1)}px"></div>`).join('');
    },
    /** Rect for a change hidden by the current markup mode: the text next to it, or its block. */
    visibleRect(e) {
      const sib = (n, back) => { for (let s = back ? n.previousSibling : n.nextSibling; s; s = back ? s.previousSibling : s.nextSibling) if (s.nodeType === 3 && s.data.length) return s; return null; };
      const p = sib(e, true), n = sib(e, false);
      const r = document.createRange();
      if (p) { r.setStart(p, Math.max(0, p.length - 1)); r.setEnd(p, p.length); }
      else if (n) { r.setStart(n, 0); r.setEnd(n, Math.min(1, n.length)); }
      else { const b = Sel.blockOf(e, 0); if (!b) return null; return b.getBoundingClientRect(); }
      const rs = r.getClientRects();
      return rs.length ? rs[0] : null;
    },
    updateAuthors() {
      if (!authorStyle || !E().el) return;
      const names = new Set<string>();
      E().el.querySelectorAll('[data-a],[data-tca]').forEach((e) => names.add(T.authorOf(e)));
      const css = Array.from(names).map((n) => { const q = CSS.escape(n); return `.doc [data-a="${q}"], .doc [data-tca="${q}"] { --tc: ${App.user.color(n)}; }`; }).join('\n');
      if (css !== authorStyle.textContent) authorStyle.textContent = css;
    },
    hoverInfo(e) {
      const x = e.target.closest && e.target.closest('ins, del');
      if (!x || x.title || !E().el.contains(x)) return;
      x.title = `${T.authorOf(x)} · ${R.ago(T.dateOf(x))}\n${t(T.isIns(x) ? 'tc.inserted' : 'tc.deleted')}`;
      x.addEventListener('mouseleave', () => x.removeAttribute('title'), { once: true });
    },
  };
  export const track = T;

  /* ---------------- user name dialog ---------------- */
  function userDialog() {
    const el = U.el;
    const name = el('input', { class: 'inp', value: App.user.name() });
    const ini = el('input', { class: 'inp', value: App.user.initials(), maxlength: '6' });
    name.addEventListener('input', () => { if (!App.prefs.get('initials', '')) ini.value = App.user.initials(name.value || App.user.name()); });
    App.ui.dialog({
      title: t('user.title'), width: 420,
      body: el('div', { class: 'form' }, el('p', { class: 'muted', text: t('user.hint') }), App.ui.field(t('opt.author'), name), App.ui.field(t('opt.initials'), ini)),
      buttons: [
        { label: t('dlg.ok'), primary: true, action: () => {
          App.prefs.set('author', name.value.trim());
          const auto = App.user.initials(name.value.trim() || t('user.default'));
          App.prefs.set('initials', ini.value.trim() === auto ? '' : ini.value.trim());
          App.emit('user');
        } },
        { label: t('dlg.cancel'), cancel: true },
      ],
    });
  }

  const has = () => T.has();
  App.commands.registerAll({
    trackChanges: { label: 'cmd.trackChanges', tip: 'tip.trackChanges', icon: 'track', shortcut: 'Mod+Shift+E', run: () => T.toggle(), active: () => !!App.doc.track },
    markupMode: { label: 'cmd.markupMode', tip: 'tip.markupMode', icon: 'markup', run: (m) => T.setMode(MODES.includes(m) ? m : (MODES.find((k) => t('markup.' + k) === m) || T.mode)), value: () => t('markup.' + T.mode) },
    acceptChange: { label: 'cmd.acceptChange', tip: 'tip.acceptChange', icon: 'accept', run: () => T.current(true, true), enabled: has },
    acceptThis: { label: 'cmd.acceptThis', icon: 'accept', run: () => T.current(true, false), enabled: has },
    acceptAll: { label: 'cmd.acceptAll', icon: 'acceptAll', run: () => T.all(true), enabled: has },
    acceptAllStop: { label: 'cmd.acceptAllStop', icon: 'acceptAll', run: () => { T.all(true); if (App.doc.track) T.toggle(false); }, enabled: has },
    rejectChange: { label: 'cmd.rejectChange', tip: 'tip.rejectChange', icon: 'reject', run: () => T.current(false, true), enabled: has },
    rejectThis: { label: 'cmd.rejectThis', icon: 'reject', run: () => T.current(false, false), enabled: has },
    rejectAll: { label: 'cmd.rejectAll', icon: 'rejectAll', run: () => T.all(false), enabled: has },
    rejectAllStop: { label: 'cmd.rejectAllStop', icon: 'rejectAll', run: () => { T.all(false); if (App.doc.track) T.toggle(false); }, enabled: has },
    prevChange: { label: 'cmd.prevChange', tip: 'tip.prevChange', icon: 'changePrev', run: () => T.go(-1), enabled: has },
    nextChange: { label: 'cmd.nextChange', tip: 'tip.nextChange', icon: 'changeNext', run: () => T.go(1), enabled: has },
    userName: { label: 'cmd.userName', tip: 'tip.userName', icon: 'user', run: () => userDialog() },
  });
}

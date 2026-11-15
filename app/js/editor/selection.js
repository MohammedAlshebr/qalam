/* Qalam — selection & DOM helpers for the editable document. */
(function () {
  'use strict';
  const BLOCKS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BLOCKQUOTE', 'PRE', 'DIV', 'TD', 'TH', 'DD', 'DT', 'ADDRESS', 'CAPTION', 'FIGCAPTION']);
  const CONTAINERS = new Set(['UL', 'OL', 'TABLE', 'TBODY', 'THEAD', 'TFOOT', 'TR', 'COLGROUP', 'COL', 'HR']);

  const maxOffset = (n) => (n.nodeType === 3 ? n.data.length : n.childNodes.length);
  const isArtifact = (n) => n.nodeType === 1 && n.classList && n.classList.contains('pg-spacer');

  const Sel = (App.sel = {
    BLOCKS,
    CONTAINERS,
    saved: null,

    root() { return App.editor.activeRoot(); },
    isBlock: (n) => !!n && n.nodeType === 1 && BLOCKS.has(n.tagName),
    isBlockLevel: (n) => !!n && n.nodeType === 1 && (BLOCKS.has(n.tagName) || CONTAINERS.has(n.tagName)),

    /** A block that directly contains inline content (text, br, img, span...). */
    isLeafBlock(n) {
      if (!n || n.nodeType !== 1 || !BLOCKS.has(n.tagName)) return false;
      if (n.classList.contains('page-break') || n.getAttribute('contenteditable') === 'false') return false;
      if (!n.firstChild) return true;
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { if (c.data.length && !/^[\n\r\t ]*\n[\n\r\t ]*$/.test(c.data)) return true; }
        else if (c.nodeType === 1 && !BLOCKS.has(c.tagName) && !CONTAINERS.has(c.tagName)) return true;
      }
      return false;
    },

    /** Current range if it lies inside the active editable root. */
    get() {
      const s = window.getSelection();
      if (!s || !s.rangeCount) return null;
      const r = s.getRangeAt(0);
      const root = Sel.root();
      return root && root.contains(r.commonAncestorContainer) ? r : null;
    },
    /** Current range, or the last saved one (e.g. while focus is in a ribbon input). */
    range() {
      const r = Sel.get();
      if (r) return r;
      const root = Sel.root();
      if (Sel.saved && root.contains(Sel.saved.commonAncestorContainer) && Sel.saved.startContainer.isConnected) return Sel.saved;
      return null;
    },
    save() { const r = Sel.get(); if (r) Sel.saved = r.cloneRange(); },
    restore() {
      const root = Sel.root();
      if (!Sel.saved || !root.contains(Sel.saved.commonAncestorContainer)) return false;
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(Sel.saved);
      return true;
    },
    select(r) {
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(r);
      Sel.saved = r.cloneRange();
    },
    caret(node, offset) {
      const r = document.createRange();
      r.setStart(node, Math.min(offset, maxOffset(node)));
      r.collapse(true);
      Sel.select(r);
    },
    caretStart(el) {
      let n = el;
      while (n.firstChild && n.firstChild.nodeType === 1 && n.firstChild.tagName !== 'BR' && n.firstChild.tagName !== 'IMG') n = n.firstChild;
      Sel.caret(n.firstChild && n.firstChild.nodeType === 3 ? n.firstChild : n, 0);
    },
    caretEnd(el) {
      const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let lastText = null, tn;
      while ((tn = tw.nextNode())) if (tn.data.length && !/^[\n\r]+$/.test(tn.data)) lastText = tn;
      if (lastText && !(lastText.parentNode && lastText.parentNode.closest && lastText.parentNode.closest('[contenteditable="false"]'))) {
        // prefer a text position (more robust with execCommand) unless something follows it in the last block
        const blk = Sel.isLeafBlock(lastText.parentNode) ? lastText.parentNode : lastText.parentNode.closest('p,h1,h2,h3,h4,h5,h6,li,td,th,pre,div');
        const lastBlk = el.lastElementChild && (Sel.isLeafBlock(el.lastElementChild) ? el.lastElementChild : null);
        if (!lastBlk || lastBlk === blk || lastBlk.contains(lastText)) { Sel.caret(lastText, lastText.data.length); return; }
      }
      const r = document.createRange();
      let n = el;
      while (n.lastElementChild && Sel.isBlockLevel(n.lastElementChild) && n.lastElementChild.tagName !== 'HR') n = n.lastElementChild;
      r.selectNodeContents(n);
      r.collapse(false);
      // place before a trailing <br> so typing goes on the same line
      if (n.lastChild && n.lastChild.nodeName === 'BR') r.setStartBefore(n.lastChild), r.collapse(true);
      Sel.select(r);
    },

    closest(node, selector) {
      let n = node && node.nodeType === 3 ? node.parentNode : node;
      const root = Sel.root();
      while (n && n !== root && n.nodeType === 1) {
        if (n.matches(selector)) return n;
        n = n.parentNode;
      }
      return null;
    },

    /** Nearest leaf block for a position. For boundaries between children of a container, the
     *  following child (start) or the preceding child (end, isEnd=true) is used. */
    blockOf(node, offset, isEnd) {
      const root = Sel.root();
      if (!node) return null;
      if (node.nodeType === 1 && node.childNodes.length && !Sel.isLeafBlock(node)) {
        let c = isEnd ? node.childNodes[(offset || 0) - 1] || node.childNodes[0] : node.childNodes[Math.min(offset || 0, node.childNodes.length - 1)];
        if (c && c.nodeType === 1 && !Sel.isLeafBlock(c) && (Sel.isBlockLevel(c) || c === root)) {
          let d = c;
          while (d && d.nodeType === 1 && !Sel.isLeafBlock(d)) d = isEnd ? d.lastElementChild : d.firstElementChild;
          if (d && Sel.isLeafBlock(d)) return d;
        } else if (c) node = c;
      }
      let n = node.nodeType === 3 ? node.parentNode : node;
      while (n && n !== root) {
        if (Sel.isLeafBlock(n)) return n;
        n = n.parentNode;
      }
      return null;
    },

    atBlockStart(block, node, offset) {
      const r = document.createRange();
      r.setStart(block, 0);
      try { r.setEnd(node, offset); } catch (e) { return false; }
      return r.toString().length === 0 && !r.cloneContents().querySelector('img');
    },
    atBlockEnd(block, node, offset) {
      const r = document.createRange();
      try { r.setStart(node, offset); } catch (e) { return false; }
      r.setEnd(block, block.childNodes.length);
      return r.toString().replace(/\n$/, '').length === 0 && !r.cloneContents().querySelector('img');
    },

    /** All leaf blocks touched by the range, in document order. */
    blocks(range) {
      const r = range || Sel.range();
      if (!r) return [];
      const start = Sel.blockOf(r.startContainer, r.startOffset);
      const end = Sel.blockOf(r.endContainer, r.endOffset, true);
      if (!start) return end ? [end] : [];
      if (r.collapsed || start === end) return [start];
      const out = [start];
      const root = Sel.root();
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
        acceptNode: (n) => (Sel.isLeafBlock(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP),
      });
      w.currentNode = start;
      let n;
      while ((n = w.nextNode())) {
        if (!r.intersectsNode(n)) break;
        out.push(n);
        if (n === end) break;
      }
      if (out.length > 1 && out[out.length - 1] === end && Sel.atBlockStart(end, r.endContainer, r.endOffset)) out.pop();
      return out;
    },

    /** Split text nodes at the range boundaries and return the text nodes fully inside it. */
    textNodes(range) {
      let sc = range.startContainer, so = range.startOffset, ec = range.endContainer, eo = range.endOffset;
      if (ec.nodeType === 3 && eo > 0 && eo < ec.length) ec.splitText(eo);
      if (sc.nodeType === 3 && so > 0 && so < sc.length) {
        const n = sc.splitText(so);
        if (ec === sc) { ec = n; eo -= so; }
        sc = n; so = 0;
      }
      const r = document.createRange();
      r.setStart(sc, so);
      r.setEnd(ec, ec.nodeType === 3 ? Math.min(eo, ec.length) : eo);
      const out = [];
      const anc = r.commonAncestorContainer;
      if (anc.nodeType === 3) {
        if (r.toString().length) out.push(anc);
      } else {
        const w = document.createTreeWalker(anc, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          if (!n.length || !r.intersectsNode(n)) continue;
          if (n === sc && so >= n.length) continue;
          if (n === ec && ec.nodeType === 3 && eo === 0) continue;
          out.push(n);
        }
      }
      return { nodes: out, range: r };
    },

    /** Run fn and put the caret/selection back on the same nodes afterwards. */
    preserve(fn) {
      const r = Sel.get() || Sel.saved;
      const b = r ? [r.startContainer, r.startOffset, r.endContainer, r.endOffset] : null;
      const res = fn();
      if (b && b[0].isConnected && b[2].isConnected) {
        try {
          const nr = document.createRange();
          nr.setStart(b[0], Math.min(b[1], maxOffset(b[0])));
          nr.setEnd(b[2], Math.min(b[3], maxOffset(b[2])));
          if (Sel.get() || document.activeElement === Sel.root()) Sel.select(nr); else Sel.saved = nr;
        } catch (e) { /* ignore */ }
      }
      return res;
    },

    /** Insert invisible marker spans at both ends of the range (survive DOM restructuring). */
    mark(range) {
      const r = range || Sel.range();
      if (!r) return null;
      const s = document.createElement('span');
      s.className = 'q-mark';
      const e = s.cloneNode();
      const re = r.cloneRange(); re.collapse(false); re.insertNode(e);
      const rs = r.cloneRange(); rs.collapse(true); rs.insertNode(s);
      return { s, e };
    },
    unmark(m) {
      if (!m) return;
      const { s, e } = m;
      const ps = s.parentNode, pe = e.parentNode;
      if (s.isConnected && e.isConnected) {
        const r = document.createRange();
        r.setStartAfter(s);
        r.setEndBefore(e);
        Sel.select(r);
      }
      s.remove(); e.remove();
      if (ps) ps.normalize();
      if (pe && pe !== ps) pe.normalize();
    },

    /* ---- serialisation for undo/redo (paths ignore pagination artifacts) ---- */
    pathOf(node, offset) {
      const root = App.editor.el;
      if (!root.contains(node)) return null;
      if (node.nodeType === 1) {
        let o = 0;
        for (let i = 0; i < offset && i < node.childNodes.length; i++) if (!isArtifact(node.childNodes[i])) o++;
        offset = o;
      }
      const path = [];
      let n = node;
      while (n && n !== root) {
        const p = n.parentNode;
        let i = 0;
        for (let c = p.firstChild; c && c !== n; c = c.nextSibling) if (!isArtifact(c)) i++;
        path.unshift(i);
        n = p;
      }
      return { p: path, o: offset };
    },
    resolve(pp) {
      if (!pp) return null;
      let n = App.editor.el;
      for (const i of pp.p) {
        let k = -1, found = null;
        for (let c = n.firstChild; c; c = c.nextSibling) { if (isArtifact(c)) continue; if (++k === i) { found = c; break; } }
        if (!found) return null;
        n = found;
      }
      return { node: n, offset: Math.min(pp.o, maxOffset(n)) };
    },
    serialize() {
      const r = Sel.get() || Sel.saved;
      const root = App.editor.el;
      if (!r || !root.contains(r.startContainer) || App.editor.hfActive) return null;
      return { s: Sel.pathOf(r.startContainer, r.startOffset), e: Sel.pathOf(r.endContainer, r.endOffset) };
    },
    deserialize(sel) {
      const root = App.editor.el;
      const a = sel && Sel.resolve(sel.s), b = sel && Sel.resolve(sel.e);
      try {
        if (a && b) {
          const r = document.createRange();
          r.setStart(a.node, a.offset);
          r.setEnd(b.node, b.offset);
          Sel.select(r);
          return;
        }
      } catch (e) { /* fall through */ }
      Sel.caretEnd(root);
    },

    caretRangeFromPoint(x, y) {
      if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
      const p = document.caretPositionFromPoint && document.caretPositionFromPoint(x, y);
      if (!p) return null;
      const r = document.createRange();
      r.setStart(p.offsetNode, p.offset);
      r.collapse(true);
      return r;
    },

    /** Bounding rect of a (possibly collapsed) range. */
    rectOf(r) {
      let rect = r.getBoundingClientRect();
      if (!rect || (!rect.height && !rect.width)) {
        const rs = r.getClientRects();
        if (rs.length) rect = rs[0];
        else {
          const n = r.startContainer.nodeType === 1 ? (r.startContainer.childNodes[r.startOffset] || r.startContainer) : r.startContainer.parentElement;
          rect = (n.nodeType === 1 ? n : n.parentElement).getBoundingClientRect();
        }
      }
      return rect;
    },
  });
})();

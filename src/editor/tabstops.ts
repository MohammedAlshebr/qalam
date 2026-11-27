/* Qalam — tab stops, as in Word: left, center, right, decimal and bar stops, with leaders (dots, hyphens, a line).
 * A paragraph's stops are in data-tabs ("center:180 right:432:dot"): positions in points from the start margin (the
 * left margin of a left-to-right paragraph, the right margin of a right-to-left one, or a table cell's or a text box's
 * text edge), as Word measures them. Left and right are logical: in a right-to-left paragraph "left" is the start side.
 * Browsers have no tab stops, so tabs are laid out here (in every paragraph with a tab: see blocks): each tab gets a span
 * (span.q-tab, not editable) whose width carries the text after it to its stop, measured on the page; the leader is
 * drawn by CSS (doc-styles.ts). After a paragraph's own stops come Word's default stops (every 0.5 inch from the margin).
 * Bar tabs draw a hairline through the paragraph (a background in --q-bars).
 * The spans and lines are a display matter only: the saved HTML (layout.cleanHTML), undo snapshots and copies hold
 * plain tabs. */
namespace App {
  const U = App.util;
  export type TabType = 'left' | 'center' | 'right' | 'decimal' | 'bar';
  export type TabLeader = '' | 'dot' | 'hyphen' | 'underscore' | 'heavy' | 'middleDot';
  export interface TabStop { type: TabType; pos: number; leader?: TabLeader }
  const TYPES: TabType[] = ['left', 'center', 'right', 'decimal', 'bar'];
  const LEADERS: TabLeader[] = ['dot', 'hyphen', 'underscore', 'heavy', 'middleDot'];
  const PX = 96 / 72;
  const STOP_RE = /^(left|center|right|decimal|bar):(-?\d+(?:\.\d+)?)(?::(dot|hyphen|underscore|heavy|middleDot))?$/;
  let gen = 0; // bumped when the page geometry changes: every paragraph is measured again
  const done = new WeakMap<Element, string>();

  /** Is el one of block's own tab spans (not one in a nested block, such as a sub-list)? */
  const ownBlock = (n: Node, block: Element) => {
    for (let p = n.parentElement; p; p = p.parentElement) {
      if (p === block) return true;
      if (App.sel.isBlockLevel(p) || p.classList.contains('shape')) return false;
    }
    return false;
  };

  /** The paragraph (or cell, or text box) a node is in, short of root. */
  const blockOf = (n: Node, root: Element): Element | null => {
    for (let p = n.parentElement; p && p !== root; p = p.parentElement) if (App.sel.isBlockLevel(p)) return p;
    return null;
  };

  const TS = {
    TYPES, LEADERS, PX,
    parse(attr: string | null): TabStop[] {
      const out: TabStop[] = [];
      (attr || '').trim().split(/\s+/).forEach((x) => {
        const m = STOP_RE.exec(x);
        if (m) out.push({ type: m[1] as TabType, pos: +m[2], leader: (m[3] || '') as TabLeader });
      });
      return out.sort((a, b) => a.pos - b.pos);
    },
    serialize(stops: TabStop[]) {
      return stops.slice().sort((a, b) => a.pos - b.pos)
        .map((s) => `${s.type}:${U.round(s.pos, 2)}${s.leader ? ':' + s.leader : ''}`).join(' ');
    },
    valid: (attr: string | null) => !!attr && attr.trim().split(/\s+/).every((x) => STOP_RE.test(x)),
    of(block: Element | null): TabStop[] { return block ? TS.parse(block.getAttribute('data-tabs')) : []; },
    write(block: Element, stops: TabStop[]) {
      const v = TS.serialize(stops);
      if (v) block.setAttribute('data-tabs', v); else block.removeAttribute('data-tabs');
      done.delete(block);
    },
    /** The document's default tab stop, in points (Word: 0.5 inch). */
    step() { return (App.doc.settings && App.doc.settings.tabStop > 0 && App.doc.settings.tabStop) || 36; },
    /** The element tab positions (and the ruler) are measured from: a table cell, a shape's text, a header/footer or
     *  the page's text. */
    refOf(block: Element): HTMLElement {
      return block.closest<HTMLElement>('td,th') || block.closest<HTMLElement>('.shape-text') || block.closest<HTMLElement>('.hf') || App.editor.el;
    },
    /** The edges tab stops of a block are measured from: its column in columns, else those of refOf. */
    refBox(block: Element, rtl: boolean) {
      const c = App.columns && block.closest('.cols') ? App.columns.columnBox(block, rtl) : null;
      return c || TS.edges(TS.refOf(block), rtl);
    },
    /** The start and end edges (client px) of an element's content box, and the zoom it is drawn at. */
    edges(el: Element, rtl: boolean) {
      const z = App.layout.view === 'web' ? 1 : App.layout.zoom || 1;
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const l = r.left + ((parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.paddingLeft) || 0)) * z;
      const rr = r.right - ((parseFloat(cs.borderRightWidth) || 0) + (parseFloat(cs.paddingRight) || 0)) * z;
      return { start: rtl ? rr : l, end: rtl ? l : rr, z };
    },
    invalidate() { gen++; },
    /** Tab spans back to plain tab characters (in a copy for saving, undo or a header/footer's stored HTML). */
    unwrap(root: Element) {
      root.querySelectorAll('.q-tab').forEach((s) => s.replaceWith(document.createTextNode(s.textContent || '\t')));
      root.querySelectorAll<HTMLElement>('[style*="--q-bars"]').forEach((b) => { b.style.removeProperty('--q-bars'); if (!b.getAttribute('style')) b.removeAttribute('style'); });
      root.normalize();
    },

    /** Lay out the tabs of the paragraphs with tab stops in root (paragraphs already laid out and unchanged are
     *  skipped). Returns whether some tab changed width, so the pages may need laying out again. */
    layout(root?: Element, force?: boolean) {
      root = root || App.editor.el;
      if (!root || !root.isConnected) return false;
      let changed = false;
      const blocks = TS.blocks(root);
      blocks.forEach((b) => { if (TS.layoutBlock(b, force)) changed = true; });
      root.querySelectorAll<HTMLElement>('[style*="--q-bars"]:not([data-tabs*="bar:"])').forEach((b) => { if (TS.drawBars(b, [], 0, false, 1)) changed = true; });
      // a tab span whose paragraph is no longer laid out here goes back to a plain tab
      root.querySelectorAll('.q-tab[style]').forEach((s) => {
        if (blocks.has(blockOf(s, root))) return;
        s.removeAttribute('style'); s.removeAttribute('data-leader'); s.removeAttribute('data-ldir');
        changed = true;
      });
      return changed;
    },

    /** The paragraphs whose tabs are laid out here: those with stops of their own and every other one with a tab in
     *  it, since a browser measures default stops from the paragraph's own edge where Word measures them from the
     *  margin (they differ in an indented paragraph), and Word also stops at a hanging indent ("1.<tab>text"). */
    blocks(root: Element) {
      const out = new Set<Element>(Array.from(root.querySelectorAll('[data-tabs]')));
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => ((n as Text).data.indexOf('\t') >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) });
      let n: Node;
      while ((n = w.nextNode())) { const b = blockOf(n, root); if (b) out.add(b); }
      return out;
    },

    /** Each tab character of the paragraph in a span of its own (the caret stays where it was). */
    wrap(block: Element) {
      const texts: Text[] = [];
      const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode: (n) => {
          if (n.nodeType === 3) return (n as Text).data.includes('\t') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          const e = n as HTMLElement;
          if (e === block) return NodeFilter.FILTER_SKIP;
          if (e.classList.contains('q-tab') || e.classList.contains('shape') || e.getAttribute('contenteditable') === 'false' || App.sel.isBlockLevel(e)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_SKIP;
        },
      });
      let n;
      while ((n = w.nextNode())) texts.push(n as Text);
      if (!texts.length) return false;
      for (let node of texts) {
        let i;
        while (node && (i = node.data.indexOf('\t')) >= 0) {
          const tab = i ? node.splitText(i) : node; // live ranges (the selection) follow the splits
          const rest = tab.data.length > 1 ? tab.splitText(1) : null;
          const span = document.createElement('span');
          span.className = 'q-tab';
          span.setAttribute('contenteditable', 'false');
          tab.parentNode.insertBefore(span, tab);
          span.appendChild(tab);
          node = rest;
        }
      }
      // a caret left inside a (non-editable) tab span goes after it
      const s = window.getSelection();
      if (s && s.rangeCount) {
        const r = s.getRangeAt(0);
        const fix = (node, set) => { const sp = node && (node.nodeType === 1 ? node : node.parentElement); const q = sp && sp.closest && sp.closest('.q-tab'); if (q && block.contains(q)) { const nr = document.createRange(); nr.setStartAfter(q); set(nr); } };
        if (r.collapsed) fix(r.startContainer, (nr) => { nr.collapse(true); s.removeAllRanges(); s.addRange(nr); });
      }
      return true;
    },

    /** Lay out one paragraph's tabs: each goes to the next stop after it (the paragraph's own, then the default stops
     *  after the last of them, and on the first line a hanging indent's position), its width set so that the text
     *  after it starts (left), ends (right), is centred (center) or has its decimal separator (decimal) there. */
    layoutBlock(block: Element, force?: boolean) {
      const all = TS.of(block);
      const stops = all.filter((s) => s.type !== 'bar');
      TS.wrap(block);
      const bcs = getComputedStyle(block);
      const rtl = bcs.direction === 'rtl';
      const ref = TS.refBox(block, rtl), z = ref.z;
      const posOf = (x: number) => (rtl ? ref.start - x : x - ref.start) / z; // client x → CSS px from the start margin
      const own = TS.edges(block, rtl);
      const indent = posOf(own.start); // the paragraph's left (start) indent
      // measured again when its text, stops, indents, width or font change (or the page's geometry: gen)
      const head = [gen, U.round(indent, 1), U.round(Math.abs(own.end - own.start) / z, 1), bcs.textIndent, bcs.fontFamily, bcs.fontSize,
        bcs.fontWeight, bcs.fontStyle, bcs.letterSpacing, block.getAttribute('data-tabs')].join('|');
      if (!force && done.get(block) === head + '|' + block.innerHTML) return false;
      let changed = TS.drawBars(block as HTMLElement, all.filter((s) => s.type === 'bar'), ref.start, rtl, z);
      const spans = Array.from(block.querySelectorAll<HTMLElement>('.q-tab')).filter((s) => ownBlock(s, block));
      if (!spans.length) { done.set(block, head + '|' + block.innerHTML); return changed; }
      const before = spans.map((s) => s.style.width + (s.getAttribute('data-leader') || ''));
      const ti = parseFloat(bcs.textIndent) || 0;
      const lh = parseFloat(bcs.lineHeight) || parseFloat(bcs.fontSize) * 1.2 || 16;
      const blockTop = block.getBoundingClientRect().top + ((parseFloat(bcs.borderTopWidth) || 0) + (parseFloat(bcs.paddingTop) || 0)) * z;
      const custom = stops.map((s) => ({ type: s.type, px: s.pos * PX, leader: s.leader || '' }));
      const last = custom.length ? custom[custom.length - 1].px : -Infinity;
      const step = TS.step() * PX;
      spans.forEach((s) => { s.style.width = '0px'; s.removeAttribute('data-leader'); s.removeAttribute('data-ldir'); });
      spans.forEach((sp, k) => {
        const r = sp.getBoundingClientRect();
        const x = posOf(rtl ? r.right : r.left);
        const seg = segment(sp, spans[k + 1] || null, block, r, z);
        const firstLine = r.top - blockTop < lh * 0.6;
        let stop = custom.find((c) => c.px > x + 0.5) || null;
        if (firstLine && ti < 0 && indent > x + 0.5 && (!stop || stop.px > indent)) stop = { type: 'left', px: indent, leader: '' }; // hanging indent
        if (!stop) stop = { type: 'left', px: (Math.floor((Math.max(x, last) + 0.5) / step) + 1) * step, leader: '' };
        let w = stop.px - x;
        if (stop.type === 'right') w -= seg.w; else if (stop.type === 'center') w -= seg.w / 2; else if (stop.type === 'decimal') w -= seg.dec;
        sp.style.width = U.round(Math.max(0, w), 2) + 'px';
        if (stop.leader) { sp.setAttribute('data-leader', stop.leader); sp.setAttribute('data-ldir', rtl ? 'rtl' : 'ltr'); }
      });
      done.set(block, head + '|' + block.innerHTML);
      return spans.some((s, i) => s.style.width + (s.getAttribute('data-leader') || '') !== before[i]) || changed;
    },

    /** Bar tabs: Word draws a vertical line through the paragraph at each (here a background of hairlines, kept out of
     *  the saved HTML by unwrap). Returns whether the lines changed. */
    drawBars(block: HTMLElement, bars: TabStop[], start: number, rtl: boolean, z: number) {
      const old = block.style.getPropertyValue('--q-bars');
      let v = '';
      if (bars.length) {
        const br = block.getBoundingClientRect(), cs = getComputedStyle(block);
        const left = br.left + (parseFloat(cs.borderLeftWidth) || 0) * z, w = br.width / z;
        const xs = bars.map((s) => U.round(((rtl ? start - s.pos * PX * z : start + s.pos * PX * z) - left) / z, 2))
          .filter((x) => x >= 0 && x < w).sort((a, b) => a - b);
        if (xs.length) v = `linear-gradient(to right, ${xs.map((x) => `transparent ${x}px, currentColor ${x}px, currentColor ${U.round(x + 1, 2)}px, transparent ${U.round(x + 1, 2)}px`).join(', ')})`;
      }
      if (v === old.trim()) return false;
      if (v) block.style.setProperty('--q-bars', v);
      else { block.style.removeProperty('--q-bars'); if (!block.getAttribute('style')) block.removeAttribute('style'); }
      return true;
    },
  };

  /** The text after a tab, up to the next tab or the paragraph's end, on the tab's line: its width, and the width up
   *  to its decimal separator (the last . , or ٫ before a digit; all of it when there is none). */
  function segment(sp: HTMLElement, next: HTMLElement | null, block: Element, line: DOMRect, z: number) {
    const r = document.createRange();
    r.setStartAfter(sp);
    if (next) r.setEndBefore(next); else r.setEnd(block, block.childNodes.length);
    const width = (rg: Range) => {
      let lo = Infinity, hi = -Infinity;
      Array.from(rg.getClientRects()).forEach((c) => {
        if (!c.width || c.bottom <= line.top + 1 || c.top >= line.bottom - 1) return; // another line
        lo = Math.min(lo, c.left); hi = Math.max(hi, c.right);
      });
      return hi > lo ? (hi - lo) / z : 0;
    };
    const w = width(r);
    let dec = w;
    const text = r.toString();
    let m, at = -1;
    const re = /[.,٫](?=[0-9٠-٩])/g;
    while ((m = re.exec(text))) at = m.index;
    if (at >= 0) {
      // the separator's place: walk the range's text nodes to the character
      const it = document.createTreeWalker(r.commonAncestorContainer, NodeFilter.SHOW_TEXT);
      let n, seen = 0;
      while ((n = it.nextNode())) {
        if (!r.intersectsNode(n)) continue;
        const t = n as Text, from = n === r.startContainer ? r.startOffset : 0, to = n === r.endContainer ? r.endOffset : t.length;
        if (seen + (to - from) > at) { const d = document.createRange(); d.setStart(r.startContainer, r.startOffset); d.setEnd(t, from + (at - seen)); dec = width(d); break; }
        seen += to - from;
      }
    }
    return { w, dec };
  }

  export const tabStops = TS;
}

/* Qalam — columns, as in Word (Layout › Columns, Layout › Breaks › Column).
 * Columns belong to a section: <div class="cols" data-cols="2" data-gap="36" data-rule="1"> around the blocks set in
 * columns (the whole document, or what Word would put in a section of its own: from a point on, or the selected
 * paragraphs); data-gap is the space between columns in points, data-rule a line between them.
 * The page flow (layout.ts) can only push lines down to the next page, never back up into the next column, so a section is
 * shown as one multi-column box per page: the browser fills a box's columns one after another, and what does not fit in a
 * page's columns goes on in the next page's box (a fragment, div.cols.q-colfrag), the paragraph or list item that crosses
 * the page edge split in two there (data-cont on the second part). Fragments and split parts are put back together for
 * undo, saving and copying (merge, from layout.cleanHTML), and before any change to the document (mergeLive, from
 * editor.change), so editing commands always see whole paragraphs. The last page of a section followed by more text has its
 * columns balanced, as Word does before a continuous section break. A column break (div.col-break) starts the next column,
 * and acts as a page break outside columns. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  export interface ColOpts { n: number; gap: number; rule: boolean }
  const DEF_GAP = 36; // Word: 1.27 cm (0.5 inch) between columns
  const MAX = 6;
  let composing = false;

  const isCont = (b: Element, a: Element) => !!a && !!b && b.hasAttribute('data-cont') && b.tagName === a.tagName;

  const C = {
    DEF_GAP, MAX,
    parse(sec: Element): ColOpts {
      const gap = parseFloat(sec.getAttribute('data-gap'));
      return { n: U.clamp(parseInt(sec.getAttribute('data-cols'), 10) || 1, 1, 12), gap: gap >= 0 && gap < 400 ? gap : DEF_GAP, rule: sec.getAttribute('data-rule') === '1' };
    },
    attrs(o: ColOpts) { return { 'data-cols': String(o.n), 'data-gap': String(U.round(o.gap, 2)), ...(o.rule ? { 'data-rule': '1' } : {}) }; },
    /** The column sections of the document (their first fragments). */
    sections(): HTMLElement[] { return Array.from(E().el.querySelectorAll(':scope > .cols:not(.q-colfrag)')) as HTMLElement[]; },
    /** A section and the fragments that carry it on to later pages. */
    fragsOf(sec: Element): HTMLElement[] {
      const out = [sec as HTMLElement];
      for (let n = sec.nextElementSibling as HTMLElement; n && n.classList.contains('q-colfrag'); n = n.nextElementSibling as HTMLElement) out.push(n);
      return out;
    },
    /** The section a node is in (null: none). */
    sectionOf(node: Node): HTMLElement | null {
      const el = node && (node.nodeType === 1 ? node as Element : node.parentElement);
      let f: Element = el && el.closest('.cols');
      if (!f || !E().el.contains(f)) return null;
      while (f && f.classList.contains('q-colfrag')) f = f.previousElementSibling;
      return f && f.classList.contains('cols') ? f as HTMLElement : null;
    },

    /* ---------------- putting fragments and split parts back together ---------------- */
    /** In root (a copy for saving or the editor itself): each section in one piece, its split paragraphs whole again. */
    merge(root: Element) {
      root.querySelectorAll('.cols:not(.q-colfrag)').forEach((sec) => {
        for (let n = sec.nextElementSibling; n && n.classList.contains('q-colfrag');) {
          const nx = n.nextElementSibling;
          while (n.firstChild) sec.appendChild(n.firstChild);
          n.remove();
          n = nx;
        }
      });
      root.querySelectorAll('.q-colfrag').forEach((f) => f.classList.remove('q-colfrag')); // one whose section is gone
      root.querySelectorAll('[data-cont]').forEach((c) => { // in document order: a list before its items
        const prev = c.previousElementSibling;
        if (prev && isCont(c, prev)) C.join(prev, c); else c.removeAttribute('data-cont');
      });
      root.querySelectorAll('.cols').forEach((s) => ['style', 'data-pg'].forEach((a) => s.removeAttribute(a)));
    },
    /** The second part of a split paragraph, list or list item back into the first. */
    join(a: Element, b: Element) {
      if (b.tagName === 'OL' || b.tagName === 'UL') {
        const last = a.lastElementChild, first = b.firstElementChild;
        while (b.firstChild) a.appendChild(b.firstChild);
        if (first && last && isCont(first, last)) { while (first.firstChild) last.appendChild(first.firstChild); first.remove(); }
      } else while (b.firstChild) a.appendChild(b.firstChild);
      b.remove();
    },
    /** Before a change to the document (editor.change) or an edit at a split: everything whole again, the caret kept;
     *  the next layout lays the sections out over their pages again. */
    mergeLive() {
      const ed = E().el;
      if (!ed.querySelector(':scope > .q-colfrag, .cols [data-cont]')) return;
      const r = Sel.get();
      const m = r && ed.contains(r.commonAncestorContainer) ? Sel.mark(r) : null;
      C.merge(ed);
      if (m) Sel.unmark(m);
    },
    /** editor.onKeyDown: Enter, Backspace or Delete in a paragraph split at a page edge works on the whole paragraph. */
    onKey(e: KeyboardEvent) {
      if (e.key !== 'Enter' && e.key !== 'Backspace' && e.key !== 'Delete') return;
      const r = Sel.get();
      if (!r) return;
      const b = Sel.blockOf(r.startContainer, r.startOffset);
      if (!b || !b.closest('.cols')) return;
      const split = (x: Element) => x.hasAttribute('data-cont') || (x.parentElement && x.parentElement.hasAttribute('data-cont')) || C.partner(x);
      if (split(b) || (b.parentElement && split(b.parentElement))) C.mergeLive();
    },
    /** The part that carries a block on in the next fragment (null: none). */
    partner(b: Element) {
      const f = b.parentElement;
      if (!f || b !== f.lastElementChild) return null;
      const next = f.nextElementSibling;
      const first = next && next.classList.contains('q-colfrag') ? next.firstElementChild : null;
      return first && isCont(first, b) ? first : null;
    },

    /* ---------------- layout ---------------- */
    /** A fragment's content box and its columns (client px). */
    box(f: HTMLElement, o: ColOpts) {
      const r = f.getBoundingClientRect(), cs = getComputedStyle(f), z = App.layout.view === 'web' ? 1 : App.layout.zoom || 1;
      const left = r.left + (parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) || 0) * z;
      const right = r.right - (parseFloat(cs.borderRightWidth) + parseFloat(cs.paddingRight) || 0) * z;
      const gap = (parseFloat(cs.columnGap) || U.ptToPx(o.gap)) * z;
      const w = Math.max(1, (right - left - gap * (o.n - 1)) / o.n);
      return { left, right, top: r.top, bottom: r.bottom, w, gap, rtl: cs.direction === 'rtl', z };
    },
    /** Which column a rectangle is in (columns run from the start side; n and more: past the page's columns). */
    col(box, r: DOMRect) {
      const off = box.rtl ? box.right - r.right : r.left - box.left;
      return Math.max(0, Math.floor((off + 1) / (box.w + box.gap)));
    },
    /** The column a block (or its first line) is in: its start and end edges, for tab stops and the ruler. */
    columnBox(block: Element, rtl: boolean) {
      let f = block.closest('.cols') as HTMLElement;
      if (!f) return null;
      const o = C.parse(f), b = C.box(f, o);
      const r = block.getClientRects()[0] || block.getBoundingClientRect();
      const k = Math.min(o.n - 1, C.col(b, r as DOMRect));
      const start = b.rtl ? b.right - k * (b.w + b.gap) : b.left + k * (b.w + b.gap);
      const end = b.rtl ? start - b.w : start + b.w;
      return rtl === b.rtl ? { start, end, z: b.z } : { start: end, end: start, z: b.z };
    },
    /** The first child of a fragment that runs past its page's columns (whole: not one line of it fits). */
    overflow(f: HTMLElement, o: ColOpts) {
      const box = C.box(f, o);
      const kids = Array.from(f.children);
      const past = (el: Element) => Array.from(el.getClientRects()).findIndex((r) => (r.width || r.height) && C.col(box, r) >= o.n);
      if (!kids.length || past(kids[kids.length - 1]) < 0) return null; // the last block fits: everything does
      let i = kids.length - 1;
      while (i > 0 && past(kids[i - 1]) >= 0) i--;
      return { block: kids[i] as HTMLElement, whole: past(kids[i]) === 0, box };
    },
    /** Is there room at the foot of a fragment for (the first line of) the block that comes next? */
    room(f: HTMLElement, o: ColOpts, next: Element) {
      const last = f.lastElementChild;
      if (!last) return true;
      if (last.classList.contains('page-break') || last.classList.contains('col-break')) return false;
      const box = C.box(f, o);
      const rs = last.getClientRects(), r = rs[rs.length - 1];
      if (!r) return true;
      if (C.col(box, r) < o.n - 1) return true; // whole columns are free
      // a line of the next block, or two when it has more (a paragraph split across columns keeps two lines at the foot
      // of a column: CSS orphans, Word's widow/orphan control)
      const ncs = getComputedStyle(next), lh = (parseFloat(ncs.lineHeight) || 18) * box.z;
      const lines = Math.round(next.getBoundingClientRect().height / lh);
      return box.bottom - r.bottom >= (lines > 1 ? 2 : 1) * lh + (next.hasAttribute('data-cont') ? 0 : (parseFloat(ncs.marginTop) || 0) * box.z);
    },
    /** Where a block crosses the page's last column into the next page: the first character past it, never inside a
     *  mark or a tab (non-editable). */
    edgeIn(b: HTMLElement, box, o: ColOpts) {
      const texts: Text[] = [];
      const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement.closest('[contenteditable="false"]') && b.contains(n.parentElement.closest('[contenteditable="false"]')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
      let n: Node;
      while ((n = w.nextNode())) if ((n as Text).data.length) texts.push(n as Text);
      const starts: number[] = [];
      let total = 0;
      texts.forEach((x) => { starts.push(total); total += x.data.length; });
      if (!total) return null;
      const at = (k: number) => { let i = starts.length - 1; while (i > 0 && starts[i] > k) i--; return { node: texts[i], offset: k - starts[i] }; };
      const past = (k: number) => {
        const p = at(k), r = document.createRange();
        r.setStart(p.node, p.offset);
        r.setEnd(p.node, Math.min(p.node.data.length, p.offset + 1));
        const rc = r.getClientRects()[0] || r.getBoundingClientRect();
        return !!rc && (rc.width > 0 || rc.height > 0) && C.col(box, rc) >= o.n;
      };
      if (!past(total - 1)) return null;
      let lo = 0, hi = total - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (past(mid)) hi = mid; else lo = mid + 1; }
      return lo === 0 ? null : at(lo);
    },
    /** Split a block where it crosses the page edge: the part past it, to go on in the next fragment (null: not
     *  splittable here, it moves whole). Lists split between items, or inside the item that crosses. */
    split(b: HTMLElement, box, o: ColOpts): HTMLElement | null {
      if (b.tagName === 'OL' || b.tagName === 'UL') {
        const items = Array.from(b.children).filter((li) => li.tagName === 'LI') as HTMLElement[];
        let k = items.findIndex((li) => Array.from(li.getClientRects()).some((r) => (r.width || r.height) && C.col(box, r) >= o.n));
        if (k < 0) return null;
        const tail = b.cloneNode(false) as HTMLElement;
        tail.removeAttribute('id');
        tail.setAttribute('data-cont', '1');
        if (b.tagName === 'OL') tail.setAttribute('start', String((parseInt(b.getAttribute('start'), 10) || 1) + k)); // numbers go on
        const lr = items[k].getClientRects();
        if (lr.length && C.col(box, lr[0]) < o.n && Sel.isLeafBlock(items[k])) {
          const part = C.split(items[k], box, o);
          if (part) { tail.appendChild(part); k++; }
        }
        if (k === 0) return null; // all of it is past the edge
        items.slice(k).forEach((li) => tail.appendChild(li));
        return tail.firstChild ? tail : null;
      }
      if (!Sel.isLeafBlock(b) || /^(TD|TH)$/.test(b.tagName)) return null;
      const p = C.edgeIn(b, box, o);
      if (!p) return null;
      const r = document.createRange();
      r.setStart(p.node, p.offset);
      r.setEnd(b, b.childNodes.length);
      const tail = b.cloneNode(false) as HTMLElement;
      tail.removeAttribute('id');
      tail.setAttribute('data-cont', '1');
      tail.appendChild(r.extractContents());
      return tail;
    },
    /** A fragment's columns: count, space and line between, how they fill, its height. */
    style(f: HTMLElement, o: ColOpts, fill: string, h: number | null) {
      const set = (k: string, v: string) => { if (f.style[k] !== v) f.style[k] = v; }; // only what changed (no layout work otherwise)
      set('columnCount', String(o.n));
      set('columnGap', U.round(o.gap, 2) + 'pt');
      set('columnRule', o.rule ? '0.75pt solid' : '');
      set('columnFill', fill);
      set('height', h == null ? '' : U.round(h, 2) + 'px');
      // full width: a box that cannot fit beside the page-gap float above it goes below it, never squeezed beside it
      set('width', '100%');
      set('boxSizing', 'border-box');
    },

    /** Lay a section out over its pages (layout.paginate, in page order): each page's box as tall as the room left on its
     *  page (res: the footnote room of a page), what it cannot hold carried on to the next page's box. */
    layout(sec: HTMLElement, g, res: (k: number) => number) {
      const o = C.parse(sec);
      if (!sec.firstElementChild) sec.appendChild(U.el('p', {}, document.createElement('br')));
      let marks = null;
      const touch = () => { // before the first change to the document: the selection is kept on marks
        if (marks !== null || composing) return;
        const r = Sel.get();
        marks = r && E().el.contains(r.commonAncestorContainer) ? Sel.mark(r) : false;
      };
      const frags = C.fragsOf(sec);
      const avails = new Map<HTMLElement, number>();
      let after = frags[frags.length - 1].nextElementSibling;
      while (after && (after.classList.contains('q-endnotes') || after.classList.contains('q-mark'))) after = after.nextElementSibling; // drawn endnotes, the caret's marks
      const followed = !!after; // text after the section: its last page's columns are balanced (Word's continuous break)
      for (let i = 0; i < frags.length && i < 500; i++) {
        const f = frags[i];
        let top = f.offsetTop, page = Math.floor(top / g.STEP);
        let bottom = page * g.STEP + g.CH - res(page);
        if (bottom - top < 24 && top > page * g.STEP + 1) { // no room on this page: the box starts on the next
          const next = (page + 1) * g.STEP;
          f.style.marginTop = U.round(next - top + (parseFloat(f.style.marginTop) || 0), 2) + 'px';
          f.setAttribute('data-pg', '');
          top = next; page++; bottom = page * g.STEP + g.CH - res(page);
        }
        const avail = Math.max(24, bottom - top);
        avails.set(f, avail);
        const kids = Array.from(f.children);
        const breakIn = kids.some((c, k) => c.classList.contains('page-break') && k < kids.length - 1);
        // the section's last box, balanced in the last layout: left so while it still fits its page (balancing a box
        // holding everything still to come would be slow; the box is balanced after the loop)
        if (followed && i === frags.length - 1 && !composing && !breakIn && f.style.columnFill === 'balance' && f.offsetHeight <= avail + 1) continue;
        C.style(f, o, 'auto', avail);
        if (composing) continue;
        // 1. room at the foot of the page: the part that went on to the next page comes back, and more while it fits
        let nx = frags[i + 1];
        if (nx && nx.firstElementChild && C.room(f, o, nx.firstElementChild)) {
          if (isCont(nx.firstElementChild, f.lastElementChild)) { touch(); C.join(f.lastElementChild, nx.firstElementChild); }
          for (let guard = 0; guard < 300 && !C.overflow(f, o); guard++) {
            nx = frags[i + 1];
            const b = nx && nx.firstElementChild;
            if (!b || !C.room(f, o, b)) break;
            touch();
            f.appendChild(b);
          }
        }
        // 2. a page break inside: what follows starts on the next page
        const pb = Array.from(f.children).find((c) => c.classList.contains('page-break'));
        if (pb && pb.nextElementSibling) {
          touch();
          if (!frags[i + 1]) frags.push(C.newFrag(frags[i]));
          const into = frags[i + 1], rest = [];
          for (let s = pb.nextElementSibling; s; s = s.nextElementSibling) rest.push(s);
          into.prepend(...rest);
        }
        // 3. what runs past the page's columns goes on to the next page's box (the block crossing the edge split there)
        const ov = C.overflow(f, o);
        if (ov && !(ov.block === f.firstElementChild && (ov.whole || !C.splittable(ov.block)))) {
          touch();
          const part = ov.whole ? null : C.split(ov.block, ov.box, o);
          const moving: Element[] = [];
          if (part) moving.push(part); else if (ov.block !== f.firstElementChild) moving.push(ov.block);
          for (let s = ov.block.nextElementSibling; s; s = s.nextElementSibling) moving.push(s);
          if (moving.length) {
            if (!frags[i + 1]) frags.push(C.newFrag(frags[i]));
            const head = frags[i + 1].firstElementChild, lastMoved = moving[moving.length - 1];
            frags[i + 1].prepend(...moving);
            if (head && isCont(head, lastMoved)) C.join(lastMoved, head); // the rest of the same paragraph: one part again
          }
        }
      }
      // fragments emptied by what came back
      for (let i = frags.length - 1; i > 0; i--) if (!frags[i].firstChild) { frags[i].remove(); frags.splice(i, 1); }
      // a box that became the last one (the boxes after it emptied): balanced too, when that fits
      const last = frags[frags.length - 1];
      if (followed && !composing && last.style.columnFill !== 'balance') {
        const room = avails.get(last) || last.offsetHeight;
        C.style(last, o, 'balance', null);
        if (last.offsetHeight > room + 1) C.style(last, o, 'auto', room);
      }
      if (marks) Sel.unmark(marks);
    },
    /** Can a block be split where it crosses the page edge? */
    splittable(b: Element) { return /^(P|H[1-6]|LI|OL|UL|PRE|BLOCKQUOTE)$/.test(b.tagName) && (b.tagName === 'OL' || b.tagName === 'UL' || Sel.isLeafBlock(b)); },
    newFrag(f: HTMLElement) {
      const n = f.cloneNode(false) as HTMLElement;
      n.classList.add('q-colfrag');
      ['id', 'style', 'data-pg'].forEach((a) => n.removeAttribute(a));
      const sec = C.sectionOf(f) || f;
      // after the section's last fragment
      let end: Element = sec;
      while (end.nextElementSibling && end.nextElementSibling.classList.contains('q-colfrag')) end = end.nextElementSibling;
      end.after(n);
      return n;
    },
    /** For other programs (Save as Web Page): each section's columns as CSS (balanced, as a browser shows them). */
    styleHTML(html: string) {
      if (!/class="cols"/.test(html)) return html;
      const tp = document.createElement('template');
      tp.innerHTML = html;
      tp.content.querySelectorAll('.cols').forEach((sec: HTMLElement) => {
        const o = C.parse(sec);
        sec.setAttribute('style', `column-count: ${o.n}; column-gap: ${U.round(o.gap, 2)}pt;${o.rule ? ' column-rule: 0.75pt solid currentColor;' : ''}`);
      });
      const d = document.createElement('div');
      d.appendChild(tp.content);
      return d.innerHTML;
    },
    /** Web Layout (one long page): no page boxes, the sections in one column, as Word shows them there. */
    flatten() {
      const ed = E().el;
      if (!ed.querySelector('.cols')) return;
      C.mergeLive();
      ed.querySelectorAll('.cols').forEach((s) => s.removeAttribute('style'));
    },

    /* ---------------- commands ---------------- */
    /** The paragraphs, lists and tables of the document in order, those in sections one by one (drawn endnotes left out). */
    units(): HTMLElement[] {
      const out: HTMLElement[] = [];
      (Array.from(E().el.children) as HTMLElement[]).forEach((c) => {
        if (c.classList.contains('q-endnotes')) return;
        if (c.classList.contains('cols')) out.push(...(Array.from(c.children) as HTMLElement[])); else out.push(c);
      });
      return out;
    },
    /** The unit a node is in. */
    unitOf(node: Node): HTMLElement | null {
      const ed = E().el;
      let el = node && (node.nodeType === 1 ? node as HTMLElement : node.parentElement);
      while (el && el.parentElement && el.parentElement !== ed && !(el.parentElement.classList.contains('cols') && el.parentElement.parentElement === ed)) el = el.parentElement;
      return el && el !== ed && !el.classList.contains('cols') ? el : null;
    },
    /** A section's blocks become plain blocks of the document again. */
    unwrap(sec: Element) { while (sec.firstChild) sec.before(sec.firstChild); sec.remove(); },
    /** The units from first to last taken out of their sections: a section is cut there, its parts before and after keep
     *  their columns. Returns them (now plain blocks of the document, one after another). */
    isolate(first: HTMLElement, last: HTMLElement): HTMLElement[] {
      const ed = E().el, units = C.units();
      let i0 = units.indexOf(first), i1 = units.indexOf(last);
      if (i0 < 0) i0 = 0;
      if (i1 < i0) i1 = i0;
      const inside = units.slice(i0, i1 + 1);
      const secs = new Set(inside.map((u) => u.parentElement).filter((p) => p !== ed));
      secs.forEach((sec: HTMLElement) => {
        const kids = Array.from(sec.children) as HTMLElement[];
        const before = kids.filter((k) => units.indexOf(k) < i0), after = kids.filter((k) => units.indexOf(k) > i1);
        let anchor: Element = sec;
        kids.filter((k) => inside.includes(k)).forEach((m) => { anchor.after(m); anchor = m; });
        if (after.length) { const rest = sec.cloneNode(false) as HTMLElement; rest.removeAttribute('id'); after.forEach((a) => rest.appendChild(a)); anchor.after(rest); }
        if (!before.length) sec.remove();
      });
      return inside;
    },
    /** Layout › Columns (and More Columns): n columns for the whole document, from the caret on, the selected paragraphs,
     *  the caret's section, or the plain text around the caret between sections, as Word applies them. */
    apply(o: ColOpts, scope?: 'whole' | 'forward' | 'selected' | 'section') {
      const ed = E();
      if (ed.hfActive || ed.noteActive || ed.shapeText) return;
      ed.change(() => {
        const sel0 = Sel.range();
        const marks = sel0 && ed.el.contains(sel0.commonAncestorContainer) ? Sel.mark(sel0) : null; // the caret stays where it is
        try { C.applyIn(o, scope); } finally { if (marks) Sel.unmark(marks); }
      });
    },
    applyIn(o: ColOpts, scope?: 'whole' | 'forward' | 'selected' | 'section') {
      const ed = E();
      {
        C.merge(ed.el);
        const r = Sel.range();
        const cur = r ? C.sectionOf(r.startContainer) : null;
        const a = r ? C.unitOf(r.startContainer) : null, b = r ? C.unitOf(r.endContainer) : null;
        const units = C.units();
        const multi = !!r && !r.collapsed && a !== b;
        if (!scope) scope = multi && !(cur && C.sectionOf(r.endContainer) === cur) ? 'selected' : cur ? 'section' : C.sections().length ? null : 'whole';
        const wrap = (blocks: HTMLElement[]) => {
          if (!blocks.length || o.n < 2) return;
          const sec = U.el('div', Object.assign({ class: 'cols' }, C.attrs(o)));
          blocks[0].before(sec);
          blocks.forEach((x) => sec.appendChild(x));
        };
        if (scope === 'section' && cur) {
          if (o.n < 2) { C.unwrap(cur); return; }
          Object.entries(C.attrs(o)).forEach(([k, v]) => cur.setAttribute(k, v));
          if (!o.rule) cur.removeAttribute('data-rule');
          return;
        }
        if (scope === 'whole') {
          C.sections().forEach((sec) => C.unwrap(sec));
          wrap(C.units());
          return;
        }
        let first = a || units[0], last = scope === 'forward' ? units[units.length - 1] : b || first;
        if (!scope) { // the plain text around the caret, between the sections before and after it
          let i = units.indexOf(first), j = i;
          while (i > 0 && units[i - 1].parentElement === ed.el) i--;
          while (j < units.length - 1 && units[j + 1].parentElement === ed.el) j++;
          first = units[i]; last = units[j];
        }
        if (units.indexOf(last) < units.indexOf(first)) [first, last] = [last, first];
        wrap(C.isolate(first, last));
      }
    },
    /** The caret's columns (Layout › Columns shows them checked). */
    current(): ColOpts {
      const r = Sel.range();
      const sec = r ? C.sectionOf(r.startContainer) : null;
      return sec ? C.parse(sec) : { n: 1, gap: DEF_GAP, rule: false };
    },
    /** More Columns: number, spacing, line between, and what they apply to. */
    dialog() {
      const UI = App.ui, el = U.el;
      const cur = C.current();
      const r = Sel.range();
      const inSec = !!(r && C.sectionOf(r.startContainer));
      const multi = !!(r && !r.collapsed && C.unitOf(r.startContainer) !== C.unitOf(r.endContainer));
      const cm = App.prefs.get('units', 'cm') === 'cm';
      const toUI = (pt: number) => U.round(cm ? U.ptToCm(pt) : pt / 72, 2), fromUI = (v) => (cm ? U.cmToPt(+v || 0) : (+v || 0) * 72);
      const num = UI.num(cur.n, { min: 1, max: MAX, step: 1 });
      const gap = UI.num(toUI(cur.gap), { min: 0, step: 0.1 });
      const line = el('input', { type: 'checkbox' });
      line.checked = cur.rule;
      const scopes = [['whole', 'cols.whole'], ['forward', 'cols.forward']].concat(multi ? [['selected', 'cols.selected']] : []).concat(inSec ? [['section', 'cols.section']] : []);
      const applyTo = UI.select(scopes.map(([v, k]) => ({ value: v, label: t(k) })), multi ? 'selected' : inSec ? 'section' : App.columns.sections().length ? 'forward' : 'whole');
      const preview = el('div', { class: 'cols-preview' });
      const draw = () => {
        const n = U.clamp(+num.value || 1, 1, MAX);
        preview.innerHTML = '';
        preview.style.columnCount = String(n);
        preview.style.columnRule = line.checked ? '1px solid #888' : '';
        preview.style.columnGap = Math.max(4, Math.min(24, fromUI(gap.value) / 3)) + 'px';
        for (let i = 0; i < 14; i++) preview.appendChild(el('div', { class: 'cols-pv-line' + (i % 5 === 4 ? ' short' : '') }));
      };
      const presets = el('div', { class: 'cols-presets' }, ...[1, 2, 3].map((n) => el('button', { class: 'btn cols-preset', type: 'button', title: t(['', 'cols.one', 'cols.two', 'cols.three'][n]), html: App.icon('cols' + n) + `<span>${t(['', 'cols.one', 'cols.two', 'cols.three'][n])}</span>`, onclick: () => { num.value = String(n); draw(); } })));
      [num, gap].forEach((x) => x.addEventListener('input', draw));
      line.addEventListener('change', draw);
      draw();
      const body = el('div', { class: 'form cols-dlg' },
        el('div', { class: 'fs-title', text: t('cols.presets') }), presets,
        el('div', { class: 'grid2' }, UI.field(t('cols.number'), num), UI.field(t('cols.spacing') + ' (' + t(cm ? 'unit.cm' : 'unit.in') + ')', gap)),
        el('label', { class: 'chk' }, line, el('span', { text: t('cols.line') })),
        el('div', { class: 'grid2' }, UI.field(t('cols.applyTo'), applyTo), el('div', {}, el('div', { class: 'field-label', text: t('cols.preview') }), preview)));
      UI.dialog({
        title: t('cols.title'), width: 460, body,
        buttons: [{
          label: t('dlg.ok'), primary: true, action: () => {
            const o = { n: U.clamp(+num.value || 1, 1, MAX), gap: Math.max(0, fromUI(gap.value)), rule: line.checked };
            const sc = applyTo.value as any;
            setTimeout(() => C.apply(o, sc), 0);
          },
        }, { label: t('dlg.cancel'), cancel: true }],
      });
    },
  };
  export const columns = C;

  // typing in a language that composes characters (IME): the boxes are not changed under it
  document.addEventListener('compositionstart', () => { composing = true; }, true);
  document.addEventListener('compositionend', () => { composing = false; if (App.layout && App.layout.schedule) App.layout.schedule(); }, true);

  const inBody = (s: EditorState) => !s.hf && !s.note && !s.shapeText;
  App.commands.registerAll({
    columns: { label: 'cmd.columns', tip: 'tip.columns', icon: 'cols2', run: (n) => C.apply({ n: U.clamp(+n || 1, 1, MAX), gap: C.current().gap, rule: C.current().rule }), enabled: inBody },
    columnsDialog: { label: 'cols.more', icon: 'cols2', run: () => C.dialog(), enabled: inBody },
    colBreak: {
      label: 'cmd.colBreak', tip: 'tip.colBreak', icon: 'colBreak', shortcut: 'Mod+Shift+Enter',
      run: () => E().change(() => E().insertHTML('<div class="col-break" contenteditable="false"></div>')),
      enabled: (s) => inBody(s) && !s.inTable,
    },
  });
}

/* Qalam — equations in the document, edited in place as in Word (Insert › Equation, Alt+= / ⌃=).
 *
 * An equation is an object in the text (eq-model.ts): in a line of text (inline) or alone in its paragraph (display,
 * centred, with big operators: data-mode="display"; one that gets text beside it becomes inline, as in Word). A click
 * puts a caret inside it. While an equation is being edited the document's own caret waits just after it, invisible,
 * so that the keyboard (and a phone's on-screen keyboard) keeps typing into the document: what is typed, deleted or
 * pasted there is taken here and goes into the equation instead, and the caret, the selection and the dotted
 * placeholder boxes are drawn over the page (#overlay). The arrows move through the equation and out of it at its ends;
 * Escape leaves it. Each change is an undo step like any other (typing is grouped), and data-eq always holds the
 * equation, so saving, copying and printing need nothing more. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t, el = U.el;
  const EM = App.eqModel;
  const E = () => App.editor;
  const isS = EM.isStruct;
  const prevent = (e: Event) => e.preventDefault();

  interface Pos { arg: EqArg; i: number }
  interface Parent { s: EqStruct; k: number; pa: EqArg; pi: number }

  let span: HTMLElement = null;     // the equation being edited
  let root: EqArg = null;           // what it holds
  let view: EqView = null;          // how it is drawn: every argument's row
  const parents = new Map<EqArg, Parent>();
  let pos: Pos = null;              // the caret
  let anchor: number = null;        // the other end of a selection, in pos.arg (null: nothing selected)
  let goalX: number = null;         // where Up and Down aim (client x) while they repeat
  let nor = false;                  // Normal Text (the Equation tab): what is typed is text, not maths
  let typeStyle: string = undefined; // Bold / Italic picked with nothing selected: the math style of what is typed next
  let ui: { caret: HTMLElement; sel: HTMLElement; opt: HTMLButtonElement } = null;

  const BLOCK_RE = /^(P|H[1-6]|LI|TD|TH|BLOCKQUOTE|PRE|DIV|DD|DT|CAPTION|FIGCAPTION)$/;
  /** The paragraph (or cell, or text of a shape) an equation is in. */
  function blockOf(sp: Element): HTMLElement {
    for (let n = sp.parentElement; n; n = n.parentElement) if (BLOCK_RE.test(n.tagName) || n.classList.contains('shape-text')) return n as HTMLElement;
    return null;
  }
  /** Does node hold nothing but sp (empty formatting around it, a line break at the very end)? */
  function onlyHolds(node: Node, sp: Element, block: Element): boolean {
    for (let c = node.firstChild; c; c = c.nextSibling) {
      if (c === sp) continue;
      if (c.nodeType === 3) { if ((c as Text).data.replace(/[\u200B\s]/g, '').length) return false; continue; }
      if (c.nodeType !== 1) continue;
      const e = c as Element;
      if (e.tagName === 'BR') { if (e !== block.lastChild) return false; continue; }
      if (e.matches('img, hr, table, .shape, .eq, [contenteditable="false"]')) return false;
      if (!onlyHolds(e, sp, block)) return false;
    }
    return true;
  }
  /** Alone in its paragraph: a display equation (Word's math paragraph, oMathPara). */
  function alone(sp: HTMLElement) { const b = blockOf(sp); return !!b && onlyHolds(b, sp, b); }

  /** The arguments of a structure in the order the arrows go through them (hidden ones left out). */
  function navArgs(s: EqStruct): number[] {
    const o = s.o || {};
    if (s.k === 'rad') return o.dh ? [1] : [0, 1];
    if (s.k === 'nary') return [...(o.sh ? [] : [0]), ...(o.ph ? [] : [1]), 2];
    return s.a.map((x, i) => i);
  }
  /** The argument above (dir -1) or below (1) argument k of a structure, or null. */
  function vertical(s: EqStruct, k: number, dir: number): number | null {
    const o = s.o || {}, upw = dir < 0;
    switch (s.k) {
      case 'f': return upw ? (k === 1 ? 0 : null) : (k === 0 ? 1 : null);
      case 'sSup': case 'limUpp': return upw ? (k === 0 ? 1 : null) : (k === 1 ? 0 : null);
      case 'sSub': case 'limLow': return upw ? (k === 1 ? 0 : null) : (k === 0 ? 1 : null);
      case 'sSubSup': return k === 0 ? (upw ? 2 : 1) : k === 1 ? (upw ? 2 : null) : (upw ? null : 1);
      case 'sPre': return k === 2 ? (upw ? 1 : 0) : k === 0 ? (upw ? 1 : null) : (upw ? null : 0);
      case 'rad': return o.dh ? null : upw ? (k === 1 ? 0 : null) : (k === 0 ? 1 : null);
      case 'nary': {
        const b = !o.sh, p = !o.ph;
        if (k === 2) return upw ? (p ? 1 : null) : (b ? 0 : null);
        if (k === 1) return upw ? null : (b ? 0 : 2);
        return upw ? (p ? 1 : 2) : null;
      }
      case 'eqArr': { const j = k + dir; return j >= 0 && j < s.a.length ? j : null; }
      case 'm': { const c = o.c || 1, j = k + dir * c; return j >= 0 && j < s.a.length ? j : null; }
    }
    return null;
  }
  const emptyStruct = (s: EqStruct) => s.a.every((x) => !x.length);

  /* ---------------- drawing ---------------- */
  function redraw() {
    view = Q.draw(span, root);
    parents.clear();
    EM.walk(root, (arg, par) => { if (par) parents.set(arg, par); });
  }
  function ensureUI() {
    if (ui) return ui;
    const ov = document.getElementById('overlay');
    // Word's handle at the end of the equation being edited: its options (Professional, Linear, inline or display…)
    const opt = el('button', { class: 'eq-opt', hidden: true, html: App.icon('chevDown'), 'aria-label': t('eq.options') }) as HTMLButtonElement;
    opt.dataset.tip = t('eq.options');
    opt.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
    opt.addEventListener('click', (e) => { e.stopPropagation(); if (here()) App.ui.menu(Q.optionsMenu(), opt); });
    ui = { sel: el('div', { class: 'eq-sel', hidden: true }), caret: el('div', { class: 'eq-caret', hidden: true }), opt };
    ov.append(ui.sel, ui.caret, opt);
    return ui;
  }
  const docBox = (r: { left: number; top: number; right: number; bottom: number }) => {
    const a = App.layout.toDoc(r.left, r.top), b = App.layout.toDoc(r.right, r.bottom);
    return { left: a.x + 'px', top: a.y + 'px', width: Math.max(0, b.x - a.x) + 'px', height: Math.max(0, b.y - a.y) + 'px' };
  };
  /** Where the baseline of a drawn row is (client y): a zero-size probe put in it for a moment. */
  function baseline(row: Element): number {
    if (!(row.namespaceURI === EM.MML)) { const r = row.getBoundingClientRect(); return r.bottom - r.height * 0.22; }
    if (row.localName === 'mtr') row = row.querySelector('mrow') || row; // a row of an aligned equation array: its first cell
    const probe = document.createElementNS(EM.MML, 'mspace');
    probe.setAttribute('width', '0'); probe.setAttribute('height', '0'); probe.setAttribute('depth', '0');
    row.insertBefore(probe, row.firstChild);
    const y = probe.getBoundingClientRect().top;
    probe.remove();
    return y;
  }
  /** The caret's place at position p, in client coordinates. */
  function caretBox(p: Pos): { x: number; top: number; bottom: number } | null {
    const row = view && view.rows.get(p.arg);
    if (!row || !row.row.isConnected) return null;
    if (!p.arg.length) { const r = (row.ph || row.row).getBoundingClientRect(); return { x: r.left + 1, top: r.top - 1, bottom: r.bottom + 1 }; }
    const L = p.i > 0 ? row.els[p.i - 1].getBoundingClientRect() : null;
    const R = p.i < row.els.length ? row.els[p.i].getBoundingClientRect() : null;
    const x = L && R ? (L.right + R.left) / 2 : L ? L.right : R.left;
    const fs = parseFloat(getComputedStyle(row.row).fontSize) || 16, base = baseline(row.row);
    let top = base - fs * 0.78, bottom = base + fs * 0.24;
    // beside a structure (a fraction, a root…) the caret is as tall as it
    [p.i - 1, p.i].forEach((j, n) => {
      const a = p.arg[j], r = n ? R : L;
      if (a && r && isS(a)) { top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); }
    });
    return { x, top, bottom };
  }
  /** x of each place between atoms of an argument (client coordinates). */
  function stops(arg: EqArg): number[] {
    const row = view.rows.get(arg);
    if (!row) return [0];
    if (!arg.length) { const r = (row.ph || row.row).getBoundingClientRect(); return [r.left]; }
    const rs = row.els.map((e) => e.getBoundingClientRect());
    const out = [rs[0].left];
    for (let i = 1; i < rs.length; i++) out.push((rs[i - 1].right + rs[i].left) / 2);
    out.push(rs[rs.length - 1].right);
    return out;
  }
  function nearest(arg: EqArg, x: number): number {
    const xs = stops(arg);
    let best = 0;
    xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i; });
    return best;
  }
  function argRect(arg: EqArg): DOMRect | null {
    const row = view.rows.get(arg);
    if (!row || !row.row.isConnected) return null;
    const r = (arg.length ? row.row : row.ph || row.row).getBoundingClientRect();
    return r.width || r.height ? r : null;
  }
  /** The place in the equation nearest a point (client coordinates): into the structure under it, into the nearest of
   *  its arguments; on a part that is no argument (a radical sign, a bracket, a big operator) before or after it. */
  function hitArg(arg: EqArg, x: number, y: number): Pos {
    const row = view.rows.get(arg);
    for (let i = 0; row && i < arg.length; i++) {
      const a = arg[i];
      if (!isS(a)) continue;
      const r = row.els[i].getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top - 2 || y > r.bottom + 2) continue;
      let best = -1, bd = Infinity, minL = Infinity, maxR = -Infinity;
      for (const k of navArgs(a)) {
        const q = argRect(a.a[k]);
        if (!q) continue;
        minL = Math.min(minL, q.left); maxR = Math.max(maxR, q.right);
        const dx = x < q.left ? q.left - x : x > q.right ? x - q.right : 0, dy = y < q.top ? q.top - y : y > q.bottom ? y - q.bottom : 0;
        const dist = Math.hypot(dx, dy);
        if (dist < bd) { bd = dist; best = k; }
      }
      if (best < 0) return { arg, i: x < (r.left + r.right) / 2 ? i : i + 1 };
      if (bd > 0 && x < minL) return { arg, i };
      if (bd > 0 && x > maxR) return { arg, i: i + 1 };
      return hitArg(a.a[best], x, y);
    }
    return { arg, i: nearest(arg, x) };
  }

  /** Draw the caret and the selection over the page (or the placeholder the caret is in, highlighted as in Word). */
  function paint() {
    const u = ensureUI();
    if (!span || !span.isConnected || !view || !pos) { u.caret.hidden = u.sel.hidden = u.opt.hidden = true; return; }
    const zr = span.getBoundingClientRect(), onLeft = rtlAround(span); // the handle comes after the equation as one reads
    Object.assign(u.opt.style, docBox({ left: zr.right + 1, top: zr.top - 1, right: zr.right + 1, bottom: zr.bottom + 1 }));
    u.opt.style.width = '';
    u.opt.classList.toggle('eq-opt-l', onLeft);
    u.opt.hidden = false;
    if (onLeft) u.opt.style.left = (App.layout.toDoc(zr.left - 1, zr.top).x - u.opt.offsetWidth) + 'px'; // right-to-left text: on its left, off the word before it
    const s = selRange(), row = view.rows.get(pos.arg);
    let box: { left: number; top: number; right: number; bottom: number } = null;
    if (s && row) {
      const rs = row.els.slice(s.a, s.b).map((e) => e.getBoundingClientRect());
      box = { left: Math.min(...rs.map((r) => r.left)), top: Math.min(...rs.map((r) => r.top)), right: Math.max(...rs.map((r) => r.right)), bottom: Math.max(...rs.map((r) => r.bottom)) };
    } else if (!pos.arg.length && row && row.ph && row.ph.namespaceURI === EM.MML) box = row.ph.getBoundingClientRect();
    if (box) { Object.assign(u.sel.style, docBox(box)); u.sel.classList.toggle('ph', !s); }
    u.sel.hidden = !box;
    const c = s ? null : caretBox(pos);
    if (c) {
      Object.assign(u.caret.style, docBox({ left: c.x, top: c.top, right: c.x, bottom: c.bottom }));
      u.caret.classList.remove('blink'); void u.caret.offsetWidth; u.caret.classList.add('blink'); // visible at once after a move
    }
    u.caret.hidden = !c;
  }
  const paintSoon = U.rafThrottle(() => { if (span) paint(); });

  /* ---------------- selection and moving ---------------- */
  function selRange() { return anchor == null || !pos || anchor === pos.i ? null : { a: Math.min(anchor, pos.i), b: Math.max(anchor, pos.i) }; }
  function delSel(): boolean {
    const s = selRange();
    anchor = null;
    if (!s) return false;
    pos.arg.splice(s.a, s.b - s.a);
    pos.i = s.a;
    return true;
  }
  /** One place to the right (dir 1) or left (-1), into and out of structures; false at the equation's end. */
  function step(dir: number): boolean {
    const { arg, i } = pos;
    if (dir > 0 && i < arg.length) {
      const a = arg[i];
      if (isS(a)) { const k = navArgs(a)[0]; pos = { arg: a.a[k], i: 0 }; } else pos = { arg, i: i + 1 };
      return true;
    }
    if (dir < 0 && i > 0) {
      const a = arg[i - 1];
      if (isS(a)) { const nav = navArgs(a), x = a.a[nav[nav.length - 1]]; pos = { arg: x, i: x.length }; } else pos = { arg, i: i - 1 };
      return true;
    }
    const par = parents.get(arg);
    if (!par) return false;
    const nav = navArgs(par.s), j = nav.indexOf(par.k) + dir;
    if (j >= 0 && j < nav.length) { const x = par.s.a[nav[j]]; pos = { arg: x, i: dir > 0 ? 0 : x.length }; }
    else pos = { arg: par.pa, i: par.pi + (dir > 0 ? 1 : 0) };
    return true;
  }
  /** Shift+arrow: the selection grows by an atom; past the end of an argument it takes in the whole structure. */
  function extend(dir: number) {
    if (anchor == null) anchor = pos.i;
    const { arg, i } = pos;
    if ((dir > 0 && i < arg.length) || (dir < 0 && i > 0)) { pos = { arg, i: i + dir }; return; }
    const par = parents.get(arg);
    if (!par) return;
    pos = { arg: par.pa, i: par.pi + (dir > 0 ? 1 : 0) };
    anchor = par.pi + (dir > 0 ? 0 : 1);
  }
  /** Up or down into the argument above or below (from inner structures outwards); false when there is none. */
  function moveVertical(dir: number): boolean {
    const c = caretBox(pos);
    const x = goalX != null ? goalX : c ? c.x : 0;
    for (let arg = pos.arg; ;) {
      const par = parents.get(arg);
      if (!par) return false;
      const j = vertical(par.s, par.k, dir);
      if (j != null) { const target = par.s.a[j]; pos = { arg: target, i: nearest(target, x) }; anchor = null; goalX = x; return true; }
      arg = par.pa;
    }
  }
  /** Tab: the start of the next argument (Shift+Tab: the previous one), in reading order. */
  function nextArg(dir: number) {
    const all: EqArg[] = [];
    EM.walk(root, (arg, par) => { if (!par || navArgs(par.s).includes(par.k)) all.push(arg); });
    const j = all.indexOf(pos.arg) + dir;
    if (j < 0 || j >= all.length) return;
    pos = { arg: all[j], i: dir > 0 ? 0 : all[j].length };
    anchor = null;
  }

  /** The places a position lies in, from the equation's own argument down to it: each argument with the index there
   *  (of the structure the position is in, or the position itself at the end). */
  function chainOf(p: Pos): { arg: EqArg; i: number }[] {
    const out = [{ arg: p.arg, i: p.i }];
    for (let a = p.arg, par = parents.get(a); par; a = par.pa, par = parents.get(a)) out.unshift({ arg: par.pa, i: par.pi });
    return out;
  }
  /** A selection from one place to another, as a drag makes it: in the innermost argument holding both, with a structure
   *  that either end is inside of taken whole. */
  function selectBetween(p0: Pos, p1: Pos) {
    const c0 = chainOf(p0), c1 = chainOf(p1);
    let L = 0;
    while (L + 1 < c0.length && L + 1 < c1.length && c0[L + 1].arg === c1[L + 1].arg) L++;
    const arg = c0[L].arg, deep0 = L < c0.length - 1, deep1 = L < c1.length - 1;
    let a = c0[L].i, b = c1[L].i;
    if (deep0 && deep1 && a === b) b = a + 1; // two arguments of the same structure: all of it
    else if (b >= a) { if (deep1) b += 1; } else if (deep0) a += 1;
    anchor = a === b ? null : a;
    pos = { arg, i: b };
  }
  /** The first empty argument in atoms, in reading order (where the caret goes after a structure is put in). */
  function firstEmpty(atoms: EqArg): EqArg | null {
    for (const a of atoms) {
      if (!isS(a)) continue;
      for (const k of navArgs(a)) { const x = a.a[k]; if (!x.length) return x; const y = firstEmpty(x); if (y) return y; }
    }
    return null;
  }

  /* ---------------- changes ---------------- */
  /** Make a change to the equation: an undo step (typing is grouped into one), drawn again, the page laid out again. */
  function edit(fn: () => void, typing = false) {
    if (!span || !span.isConnected) return;
    if (!typing || !App.history.pending) App.history.before();
    goalX = null;
    fn();
    span.setAttribute('data-eq', EM.stringify(root));
    redraw();
    if (E().hfActive) App.layout.syncHF();
    if (E().noteActive && App.notes) App.notes.sync();
    if (typing) App.history.typing(); else App.history.commit();
    App.layout.schedule();
    paint();
    E().updateState();
    App.emit('change');
  }
  /** Put atoms in at the caret (over a selection). */
  function put(atoms: EqArg) {
    delSel();
    pos.arg.splice(pos.i, 0, ...atoms);
    pos.i += atoms.length;
  }
  /** Characters as typed in an equation, as in Word: what is typed is Word's linear format (eq-linear.ts), built up
   *  when a space, Enter or an operator follows a finished part (each build-up its own undo step, so Undo goes back to
   *  the linear text); spaces only separate, maths has its own spacing. A hyphen is a minus sign, an apostrophe a prime,
   *  and Math AutoCorrect turns \alpha into α, <= into ≤… In Linear (data-linear) nothing is built up and spaces stay;
   *  with Normal Text the characters are text. */
  function typeText(text: string) {
    const L = App.eqLinear;
    for (let c of Array.from(text.replace(/\r\n?/g, '\n'))) {
      if (!span || !span.isConnected) return;
      if (c === '\n' || c === '\t') continue;
      const linear = span.hasAttribute('data-linear');
      if (nor) { edit(() => put([EM.ch(c, 'n')]), true); continue; }
      if (c === ' ') {
        if (linear) edit(() => { delSel(); if (!L.autoCorrect(pos)) put([EM.ch(' ')]); }, true);
        else edit(() => { delSel(); L.buildUp(pos, 'space'); });
        continue;
      }
      if (c === '-') c = '−';
      else if (c === "'") c = '′';
      const cc = c, ends = !/[\p{L}\\]/u.test(cc); // a character that ends a \name
      if (!linear && L.buildsAfter(cc)) edit(() => { delSel(); if (ends) L.autoCorrect(pos); L.buildUp(pos, 'op'); });
      edit(() => { delSel(); if (ends) L.autoCorrect(pos); put([EM.ch(cc, typeStyle)]); L.autoCorrectPair(pos); }, true);
    }
  }
  /** Backspace: the character before the caret goes; a structure is selected first and goes with the next Backspace, as
   *  in Word. At the start of an argument the whole structure is selected (an empty one goes at once). Returns false at
   *  the very start of the equation, where Backspace goes on before it. */
  function backspace(fwd: boolean): boolean {
    if (selRange()) { edit(() => delSel()); return true; }
    if (!root.length) { removeEq(); return true; } // an empty equation goes, as in Word
    anchor = null;
    const { arg, i } = pos;
    const j = fwd ? i : i - 1;
    if (j >= 0 && j < arg.length) {
      const a = arg[j];
      if (isS(a) && !emptyStruct(a)) { pos = { arg, i: fwd ? j + 1 : j }; anchor = fwd ? j : j + 1; paint(); E().updateState(); return true; }
      edit(() => { arg.splice(j, 1); pos.i = j; }, !isS(a));
      return true;
    }
    const par = parents.get(arg);
    if (!par) return false;
    if (emptyStruct(par.s)) { edit(() => { par.pa.splice(par.pi, 1); pos = { arg: par.pa, i: par.pi }; }); return true; }
    pos = { arg: par.pa, i: fwd ? par.pi : par.pi + 1 };
    anchor = fwd ? par.pi + 1 : par.pi;
    paint();
    E().updateState();
    return true;
  }

  /** Delete the equation being edited (Backspace in an empty one, Remove Equation in its handle's menu); the caret goes
   *  where it was. */
  function removeEq() {
    const sp = span;
    E().change(() => { // the undo step starts inside the equation, so Undo brings it back with the caret in it
      Q.exit(null, true);
      const b = blockOf(sp);
      const r = document.createRange();
      r.setStartBefore(sp);
      r.collapse(true);
      sp.remove();
      Sel.select(r);
      if (b && b.isConnected && E().isEmptyBlock(b)) { b.textContent = ''; b.appendChild(document.createElement('br')); Sel.caret(b, 0); }
    });
  }

  /* ---------------- the document's caret ---------------- */
  /** Is nothing (but empty text) after the equation in its paragraph? */
  function endsBlock(sp: Element, b: Element) {
    for (let n: Node = sp; n && n !== b; n = n.parentNode) for (let x = n.nextSibling; x; x = x.nextSibling) if (x.nodeType !== 3 || (x as Text).data.length) return false;
    return true;
  }
  /** Keep the document's own caret just after the equation (and its text focused), so typing comes here. Chrome drops a
   *  caret after an object that ends its paragraph when the window gets the focus back: a line break after the equation
   *  gives the caret its place, as in Chrome's own empty paragraphs (one at the end is never saved). */
  function domCaret() {
    const host = E().activeRoot();
    if (host && document.activeElement !== host) host.focus({ preventScroll: true });
    const b = blockOf(span);
    if (b && !b.classList.contains('shape-text') && endsBlock(span, b)) span.after(document.createElement('br'));
    const r = document.createRange();
    r.setStartAfter(span);
    r.collapse(true);
    Sel.select(r);
  }
  /** Is a (collapsed) range right beside the equation, with nothing but empty formatting between? */
  function beside(r: Range): boolean {
    if (!r.collapsed || !span.parentNode) return false;
    const test = (after: boolean) => {
      const x = document.createRange();
      try {
        if (after) { x.setStartAfter(span); if (x.comparePoint(r.startContainer, r.startOffset) < 0) return false; x.setEnd(r.startContainer, r.startOffset); }
        else { x.setEndBefore(span); if (x.comparePoint(r.startContainer, r.startOffset) > 0) return false; x.setStart(r.startContainer, r.startOffset); }
      } catch (e) { return false; }
      if (x.toString().replace(/\u200B/g, '').length) return false;
      const f = x.cloneContents();
      return !f.querySelector('img, br, table, .shape, .eq, p, li, td, th, div, h1, h2, h3, h4, h5, h6');
    };
    return test(true) || test(false);
  }

  /** Is the paragraph around an equation right to left (the equation itself always runs left to right)? */
  const rtlAround = (sp: Element) => { const b = blockOf(sp); return !!b && getComputedStyle(b).direction === 'rtl'; };
  /** The equation right next to a collapsed range, after it (fwd) or before it, with only empty text or the ends of
   *  formatting between; or null. */
  function eqNextTo(r: Range, fwd: boolean): HTMLElement | null {
    let n: Node = r.startContainer, off = r.startOffset;
    for (let guard = 0; guard < 20 && n; guard++) {
      if (n.nodeType === 3) {
        const t = (n as Text).data;
        if (fwd ? t.slice(off).replace(/\u200B/g, '').length : t.slice(0, off).replace(/\u200B/g, '').length) return null;
        off = Array.prototype.indexOf.call(n.parentNode.childNodes, n) + (fwd ? 1 : 0);
        n = n.parentNode;
        continue;
      }
      const kids = n.childNodes;
      let c = fwd ? kids[off] : kids[off - 1];
      while (c && c.nodeType === 3 && !(c as Text).data.replace(/\u200B/g, '').length) c = fwd ? c.nextSibling : c.previousSibling;
      if (c && c.nodeType === 1) return (c as Element).matches('span.eq') ? c as HTMLElement : null;
      if (c) return null;
      if (n === E().activeRoot() || Sel.isBlock(n)) return null; // the end of the paragraph
      off = Array.prototype.indexOf.call(n.parentNode.childNodes, n) + (fwd ? 1 : 0); // out of formatting around the caret
      n = n.parentNode;
    }
    return null;
  }

  /** A phone's keyboard corrects and capitalises words: not in maths (its suggestions read the text around the caret). */
  let aided: { host: HTMLElement; ac: string | null; cap: string | null } = null;
  function typingAid(on: boolean) {
    if (on) {
      if (!aided) return;
      const { host, ac, cap } = aided;
      if (ac == null) host.removeAttribute('autocorrect'); else host.setAttribute('autocorrect', ac);
      if (cap == null) host.removeAttribute('autocapitalize'); else host.setAttribute('autocapitalize', cap);
      aided = null;
      return;
    }
    const host = E().activeRoot();
    if (!host || aided) return;
    aided = { host, ac: host.getAttribute('autocorrect'), cap: host.getAttribute('autocapitalize') };
    host.setAttribute('autocorrect', 'off');
    host.setAttribute('autocapitalize', 'off');
  }

  let holding = false; // a command works on the whole equation: the selection around it doesn't end the editing

  /** Is the equation still being edited? The document's selection may have moved before its selectionchange event came
   *  (a script, a command, a phone), so this checks it now; the selection away from the equation ends the editing. */
  function here(): boolean {
    if (!span) return false;
    if (holding) return true;
    if (!span.isConnected || !view) { Q.exit(null, true); return false; }
    const r = Sel.get();
    if (r && !beside(r)) { Q.exit(null, true); return false; }
    return true;
  }

  const Q = {
    /** An equation from linear text (selected text made an equation, pasted text). */
    fromText: (text: string): EqArg => App.eqLinear.fromText(text),

    init() {
      const docroot = document.getElementById('docroot');
      docroot.addEventListener('mousedown', (e) => Q.onMouseDown(e), true);
      App.on('layout', paintSoon);
      App.on('zoom', paintSoon);
      App.on('change', paintSoon);
      window.addEventListener('resize', paintSoon);
      App.on('lang', () => { // the hint of empty equations, in the new language
        (document.getElementById('docroot').querySelectorAll('span.eq') as NodeListOf<HTMLElement>).forEach((sp) => { if (sp.getAttribute('data-eq') === '[]' && sp !== span) Q.draw(sp); });
        if (span) { redraw(); paint(); }
      });
    },

    /* ---- equations in the document ---- */
    /** Draw an equation again from its data-eq (or from the atoms given). */
    draw(sp: HTMLElement, arg?: EqArg): EqView {
      if (!arg) arg = EM.parse(sp.getAttribute('data-eq')) || [];
      const v = EM.render(arg, { display: sp.getAttribute('data-mode') === 'display', hint: t('eq.hint') });
      sp.replaceChildren(v.math);
      return v;
    },
    /** A new equation object. */
    make(arg: EqArg, display?: boolean): HTMLElement {
      const sp = document.createElement('span');
      sp.className = 'eq';
      sp.setAttribute('contenteditable', 'false');
      sp.setAttribute('dir', 'ltr');
      sp.setAttribute('data-eq', EM.stringify(arg));
      if (display) sp.setAttribute('data-mode', 'display');
      Q.draw(sp, arg);
      return sp;
    },
    /** An equation from pasted or loaded HTML: made again from its (checked) data-eq, never trusted as markup. */
    rebuild(src: Element): HTMLElement | null {
      const arg = EM.parse(src.getAttribute('data-eq'));
      if (!arg) return null;
      const sp = Q.make(arg, src.getAttribute('data-mode') === 'display');
      if (src.hasAttribute('data-linear')) sp.setAttribute('data-linear', '1');
      const st = document.createElement('span'); // its size, colour and highlight (Home tab), checked
      st.style.cssText = src.getAttribute('style') || '';
      ['font-size', 'color', 'background-color'].forEach((k) => { const v = st.style.getPropertyValue(k); if (v) sp.style.setProperty(k, v); });
      const jc = src.getAttribute('data-jc');
      if (sp.getAttribute('data-mode') === 'display' && /^(left|right|center)$/.test(jc || '')) sp.setAttribute('data-jc', jc);
      return sp;
    },
    /** After every change (App.editor.normalize): a display equation that got text beside it becomes inline, as in Word;
     *  equations without a drawing (all of them with all, after a document was loaded) are drawn. */
    tidy(rootEl: Element, all?: boolean) {
      rootEl.querySelectorAll<HTMLElement>('span.eq').forEach((sp) => {
        let again = all || !sp.firstElementChild;
        if (sp.getAttribute('data-mode') === 'display' && !alone(sp)) { sp.removeAttribute('data-mode'); sp.removeAttribute('data-jc'); again = true; }
        if (!again) return;
        if (sp === span) { redraw(); paintSoon(); } else Q.draw(sp);
      });
    },

    /* ---- editing ---- */
    active: () => here(),
    /** What the ribbon shows while an equation is edited (App.state.eq). */
    info: () => (Q.active() ? { span, linear: span.hasAttribute('data-linear'), nor, display: span.getAttribute('data-mode') === 'display', sel: !!selRange() } : null),
    /** Start editing an equation, with the caret at its start, its end, or a place in it. */
    enter(sp: HTMLElement, where?: 'start' | 'end' | { x: number; y: number }) {
      if (span && span !== sp) Q.exit(null, true);
      if (App.shapes && App.shapes.selected) App.shapes.deselect();
      if (span !== sp) {
        span = sp;
        root = EM.parse(sp.getAttribute('data-eq')) || [];
        redraw();
        nor = false;
      }
      anchor = null; goalX = null;
      pos = where && typeof where === 'object' ? hitArg(root, where.x, where.y) : { arg: root, i: where === 'start' ? 0 : root.length };
      sp.classList.add('eq-on');
      document.getElementById('docroot').classList.add('eq-editing');
      typingAid(false);
      domCaret();
      paint();
      E().updateState();
    },
    /** Stop editing; the document's caret goes before or after the equation (or stays where it is). */
    exit(where?: 'before' | 'after' | null, silent?: boolean) {
      const sp = span;
      if (!sp) return;
      span = root = view = pos = null; anchor = goalX = null; nor = false; typeStyle = undefined;
      parents.clear();
      sp.classList.remove('eq-on');
      document.getElementById('docroot').classList.remove('eq-editing');
      typingAid(true);
      if (ui) ui.caret.hidden = ui.sel.hidden = ui.opt.hidden = true;
      if (where && sp.isConnected) {
        const r = document.createRange();
        if (where === 'before') r.setStartBefore(sp); else r.setStartAfter(sp);
        r.collapse(true);
        Sel.select(r);
      }
      if (!silent) E().updateState();
    },
    /** The document's selection moved: away from the equation, editing it ends. */
    onSelection(r: Range) {
      if (!span || holding) return;
      if (!span.isConnected) { Q.exit(null, true); return; }
      if (!beside(r)) Q.exit();
    },

    /* ---- keyboard, typing and the clipboard (called by the editor first) ---- */
    handleKey(e: KeyboardEvent): boolean {
      if (!here()) return Q.enterByKey(e);
      const k = e.key, mod = App.isMac ? e.metaKey : e.ctrlKey;
      if (mod && !/^(ArrowLeft|ArrowRight|Home|End)$/.test(k)) return false; // shortcuts are commands (⌘Z, ⌘B…)
      const done = () => { e.preventDefault(); paint(); E().updateState(); return true; };
      switch (k) {
        case 'ArrowLeft': case 'ArrowRight': {
          const dir = k === 'ArrowRight' ? 1 : -1; // equations run left to right, in Arabic text too
          goalX = null;
          if (mod) { if (e.shiftKey && anchor == null) anchor = pos.i; else if (!e.shiftKey) anchor = null; pos.i = dir > 0 ? pos.arg.length : 0; return done(); }
          if (e.shiftKey) { extend(dir); return done(); }
          const s = selRange();
          if (s) { pos.i = dir > 0 ? s.b : s.a; anchor = null; return done(); }
          if (!step(dir)) { e.preventDefault(); Q.exit((dir > 0) !== rtlAround(span) ? 'after' : 'before'); return true; } // out on the side the arrow points to
          return done();
        }
        case 'ArrowUp': case 'ArrowDown':
          if (!e.shiftKey && moveVertical(k === 'ArrowUp' ? -1 : 1)) return done();
          Q.exit(k === 'ArrowUp' ? 'before' : 'after'); // on to the line above or below
          return false;
        case 'Home': case 'End': {
          if (e.shiftKey && anchor == null) anchor = pos.i;
          if (!e.shiftKey) anchor = null;
          const end = k === 'End', at = end ? pos.arg.length : 0;
          if (pos.i === at && !e.shiftKey && parents.get(pos.arg)) pos = { arg: root, i: end ? root.length : 0 }; // already there: the whole equation's
          else pos.i = at;
          goalX = null;
          return done();
        }
        case 'Backspace': case 'Delete':
          if (e.altKey || e.shiftKey && k === 'Delete') return false;
          if (backspace(k === 'Delete')) { e.preventDefault(); return true; }
          Q.exit(k === 'Delete' ? 'after' : 'before'); // at the edge: Backspace/Delete goes on outside, on the text
          return false;
        case 'Enter': // as in Word: what was typed is built up, and the paragraph ends after the equation (one Enter)
          Q.leave();
          return false; // the editor's own Enter, after the equation
        case 'Escape': e.preventDefault(); Q.exit('after'); return true;
        case 'Tab': nextArg(e.shiftKey ? -1 : 1); return done();
        case ' ': return true; // typed (beforeinput), not the editor's AutoFormat
        case 'PageUp': case 'PageDown': Q.exit('after'); return false;
      }
      return false;
    },
    /** An arrow towards an equation beside the caret goes into it, at the end it comes from (as in Word). */
    enterByKey(e: KeyboardEvent): boolean {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.shiftKey || e.altKey || e.metaKey || e.ctrlKey) return false;
      const r = Sel.get();
      if (!r || !r.collapsed) return false;
      const block = Sel.blockOf(r.startContainer, r.startOffset);
      const rtl = !!block && getComputedStyle(block).direction === 'rtl';
      const fwd = (e.key === 'ArrowRight') !== rtl; // towards the text after the caret
      const sp = eqNextTo(r, fwd);
      if (!sp) return false;
      e.preventDefault();
      Q.enter(sp, (e.key === 'ArrowRight') ? 'start' : 'end'); // the equation's left end when coming from its left
      return true;
    },
    onBeforeInput(e: InputEvent): boolean {
      if (!here()) return false;
      const tp = e.inputType || '';
      if (tp === 'insertCompositionText') return true; // an input method: its text is taken when it is done (compositionend)
      e.preventDefault();
      if (tp === 'insertText' || tp === 'insertReplacementText' || tp === 'insertFromComposition') {
        const data = e.data != null ? e.data : e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        typeText(data);
      } else if (/^delete.*Backward$/.test(tp) || tp === 'deleteContent') { if (!backspace(false)) { Q.exit('before'); E().change(() => E().exec('delete')); } }
      else if (/^delete.*Forward$/.test(tp)) { if (!backspace(true)) { Q.exit('after'); E().change(() => E().exec('forwardDelete')); } }
      else if (tp === 'insertParagraph' || tp === 'insertLineBreak') { Q.leave(); E().change(() => E().exec(tp)); }
      return true;
    },
    /** Text an input method composed beside the equation (it couldn't be stopped) is taken out and typed in it. */
    onCompositionEnd(e: CompositionEvent) {
      if (!span || !span.isConnected || !e.data) return;
      const r = Sel.get();
      if (!r || !r.collapsed || r.startContainer.nodeType !== 3) return;
      const tn = r.startContainer as Text, at = r.startOffset - e.data.length;
      if (at < 0 || tn.data.slice(at, r.startOffset) !== e.data) return;
      tn.deleteData(at, e.data.length);
      domCaret();
      typeText(e.data);
    },
    onCopy(e: ClipboardEvent, cut: boolean): boolean {
      if (!here()) return false;
      e.preventDefault();
      const s = selRange();
      if (!s || !e.clipboardData) return true;
      const atoms = EM.clone(pos.arg.slice(s.a, s.b)), sp = Q.make(atoms);
      e.clipboardData.setData('text/html', '<meta charset="utf-8">' + App.sanitize.OWN + sp.outerHTML);
      e.clipboardData.setData('text/plain', Q.linear(atoms));
      if (cut) edit(() => delSel());
      return true;
    },
    onPaste(e: ClipboardEvent): boolean {
      if (!here()) return false;
      e.preventDefault();
      const cd = e.clipboardData;
      if (!cd) return true;
      const html = cd.getData('text/html'), text = cd.getData('text/plain');
      let atoms: EqArg = null;
      if (html && /class="?eq\b/.test(html)) { // equations copied in Qalam: their atoms go in
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const eqs = Array.from(doc.querySelectorAll('span.eq[data-eq]'));
        if (eqs.length) { atoms = []; eqs.forEach((x) => atoms.push(...(EM.parse(x.getAttribute('data-eq')) || []))); }
      }
      if (!atoms && text) atoms = nor ? EM.chars(text.replace(/\s+/g, ' '), 'n') : Q.fromText(text);
      if (atoms && atoms.length) edit(() => put(atoms));
      return true;
    },
    /** Leave the equation as Word does with Enter or Alt+=: what was typed is built up and the caret goes on after the
     *  equation, in the text. */
    leave() {
      if (!here()) return;
      if (!span.hasAttribute('data-linear')) edit(() => { delSel(); App.eqLinear.buildUp(pos, 'space'); });
      Q.exit('after');
    },
    /** Where the caret is in the equation being edited, for undo and redo (history.ts): which equation, and the way down
     *  to its argument. null when no equation is edited. */
    mark(): { n: number; path: number[][]; i: number } | null {
      if (!span || !span.isConnected || !pos) return null;
      const n = Array.from(E().el.querySelectorAll('span.eq')).indexOf(span);
      if (n < 0) return null;
      const path: number[][] = [];
      for (let a = pos.arg, par = parents.get(a); par; a = par.pa, par = parents.get(a)) path.unshift([par.pi, par.k]);
      return { n, path, i: pos.i };
    },
    /** After undo or redo: back into the equation, with the caret where it was (Word keeps you in the equation). */
    restoreMark(m: { n: number; path: number[][]; i: number } | null) {
      if (!m) return;
      const sp = E().el.querySelectorAll('span.eq')[m.n] as HTMLElement;
      if (!sp) return;
      Q.enter(sp, 'end');
      let arg = root;
      for (const [pi, k] of m.path) {
        const st = arg && arg[pi];
        arg = st && isS(st) && st.a[k] ? st.a[k] : null;
      }
      if (arg) { pos = { arg, i: Math.min(m.i, arg.length) }; anchor = null; paint(); E().updateState(); }
    },
    /** An equation in Word's linear format (its plain text). */
    linear: (arg: EqArg): string => App.eqLinear.toLinear(arg),
    /** The equations in a copy of the document become their linear text (plain text: a copy, a .txt file). */
    asText(root: Element) {
      root.querySelectorAll('span.eq').forEach((sp) => sp.replaceWith(document.createTextNode(Q.linear(EM.parse(sp.getAttribute('data-eq')) || []))));
    },
    /** Equation › Professional: the equation built up (from Linear, or what was typed and not built yet). */
    professional() {
      if (!here()) return;
      edit(() => {
        const r = App.eqLinear.parse(root, 'full');
        if (r) root.splice(0, root.length, ...r.atoms);
        pos = { arg: root, i: root.length }; anchor = null;
        span.removeAttribute('data-linear');
      });
    },
    /** Equation › Linear: the equation as Word's linear text, edited as text until Professional. */
    toLinear() {
      if (!here()) return;
      edit(() => {
        const text = App.eqLinear.toLinear(root);
        root.splice(0, root.length, ...EM.chars(text));
        pos = { arg: root, i: root.length }; anchor = null;
        span.setAttribute('data-linear', '1');
      });
    },
    /** Equation › Normal Text: what is typed next is text, not maths (with a selection: the selection becomes it, or
     *  maths again). */
    normalText() {
      if (!here()) return;
      const s = selRange();
      if (!s) { nor = !nor; paint(); E().updateState(); return; }
      const chars = pos.arg.slice(s.a, s.b).filter((a) => !isS(a)) as EqChar[];
      const on = !chars.every((a) => a.s === 'n');
      edit(() => chars.forEach((a) => { if (on) a.s = 'n'; else delete a.s; }));
      nor = on;
    },
    /** Is the equation's text (what is selected, or what is typed next) normal text? */
    isNormalText: () => { if (!here()) return false; const s = selRange(); if (!s) return nor; const chars = pos.arg.slice(s.a, s.b).filter((a) => !isS(a)) as EqChar[]; return !!chars.length && chars.every((a) => a.s === 'n'); },

    /* ---- the mouse ---- */
    onMouseDown(e: MouseEvent) {
      if (e.button !== 0) return;
      const t0 = e.target as Element;
      if (t0 && t0.closest && t0.closest('.eq-opt')) return; // the equation's handle
      const sp = t0 && t0.closest ? (t0.closest('span.eq') as HTMLElement) : null;
      if (!sp || !E().activeRoot().contains(sp) || (sp.closest('.shape') && !sp.closest('.shape.editing'))) { if (span) Q.exit(null); return; }
      e.preventDefault();
      e.stopPropagation();
      Q.enter(sp, { x: e.clientX, y: e.clientY });
      if (e.shiftKey && pos) return;
      // dragging selects, as in Word: from where the button went down to where the pointer is
      const p0 = { arg: pos.arg, i: pos.i };
      const move = (ev: MouseEvent) => {
        if (!span || !view) return;
        selectBetween(p0, hitArg(root, ev.clientX, ev.clientY));
        paint();
      };
      const up = () => { document.removeEventListener('mousemove', move, true); document.removeEventListener('mouseup', up, true); E().updateState(); };
      document.addEventListener('mousemove', move, true);
      document.addEventListener('mouseup', up, true);
    },

    /* ---- inserting ---- */
    /** Insert › Equation: a new equation at the caret, with "Type equation here." (selected text becomes the equation,
     *  as in Word). Alone in its paragraph it is a display equation. */
    insertNew(arg?: EqArg) {
      if (here()) Q.exit('after', true); // from inside an equation: the new one goes after it
      const r = Sel.range();
      const text = !arg && r && !r.collapsed ? r.toString() : '';
      let sp: HTMLElement = null;
      E().change(() => {
        sp = Q.make(arg || (text ? Q.fromText(text) : []));
        const f = document.createDocumentFragment();
        f.appendChild(sp);
        E().insertFragment(f);
        if (!sp.isConnected) return;
        if (alone(sp)) { sp.setAttribute('data-mode', 'display'); Q.draw(sp); }
      });
      if (sp && sp.isConnected) Q.enter(sp, 'end');
    },
    /** A structure (or anything from a gallery) at the caret, as in Word: a selection goes into its main argument (the
     *  numerator, the base, what is under the root…), and the caret into its first empty one. Outside an equation, a new
     *  equation holding it. */
    insertAtoms(atoms: EqArg) {
      if (!here()) {
        Q.insertNew(atoms);
        if (!here()) return;
        const x = firstEmpty(root);
        if (x) { pos = { arg: x, i: 0 }; anchor = null; paint(); E().updateState(); }
        return;
      }
      if (span.hasAttribute('data-linear')) { edit(() => put(EM.chars(App.eqLinear.toLinear(atoms)))); return; } // Linear: its linear text
      edit(() => {
        const s = selRange();
        if (s && atoms.length === 1 && isS(atoms[0])) {
          const st = atoms[0] as EqStruct, k = EM.MAIN[st.k];
          if (k != null && st.a[k] && !st.a[k].length) st.a[k] = pos.arg.slice(s.a, s.b);
        }
        put(atoms);
        const x = firstEmpty(atoms);
        if (x) pos = { arg: x, i: 0 };
      });
    },
    insertTemplate(id: string) {
      for (const c of App.eqData.STRUCTS) for (const sec of c.sections) { const tp = sec.items.find((x) => x.id === id); if (tp) { Q.insertAtoms(tp.eq()); return; } }
    },
    insertSymbol(c: string) {
      if (!c) return;
      if (!here()) { Q.insertNew(EM.chars(c)); return; }
      edit(() => put([EM.ch(c, nor ? 'n' : undefined)]), true);
    },
    /** A gallery of Word's structures (the Equation tab's Fraction, Script, Radical… buttons): sections of templates,
     *  each drawn as it will look. */
    structGallery(id: string): HTMLElement {
      const cat = App.eqData.STRUCTS.find((x) => x.id === id);
      const box = el('div', { class: 'eq-sgal' });
      const lang = App.i18n.lang;
      if (!cat) return box;
      cat.sections.forEach((sec) => {
        box.appendChild(el('div', { class: 'mhead', text: sec.name[lang] || sec.name.en }));
        const grid = el('div', { class: 'eq-sgrid' });
        sec.items.forEach((tp) => {
          const name = tp.name[lang] || tp.name.en;
          const b = el('button', { class: 'eq-sitem', title: name, 'aria-label': name, dir: 'ltr', onmousedown: prevent, onclick: () => { App.ui.closeAll(); App.commands.exec('eqStruct', tp.id); } });
          b.appendChild(EM.render(tp.eq(), { display: true }).math);
          grid.appendChild(b);
        });
        box.appendChild(grid);
      });
      return box;
    },
    /** The Symbols gallery's buttons (the category picked last, Word's Basic Math at first). */
    symbolItems(): HTMLElement[] {
      const cat = App.eqData.SYMBOLS.find((x) => x.id === App.prefs.get('eqSymCat', 'basic')) || App.eqData.SYMBOLS[0];
      return Array.from(cat.chars).map((c) => el('button', { class: 'gal-item eqsym-item', text: c, title: c, 'aria-label': c, onmousedown: prevent, onclick: () => App.commands.exec('eqSymbol', c) }));
    },
    /** All of a category's symbols, with Word's list of categories at the top (the gallery's More button). */
    symbolPanel(): HTMLElement {
      const lang = App.i18n.lang, grid = el('div', { class: 'eq-symgrid' });
      const pick = el('select', { class: 'eq-symcat', 'aria-label': t('eq.symbolSet') }) as HTMLSelectElement;
      App.eqData.SYMBOLS.forEach((c) => pick.appendChild(el('option', { value: c.id, text: c.name[lang] || c.name.en })));
      const fill = () => {
        const cat = App.eqData.SYMBOLS.find((x) => x.id === pick.value) || App.eqData.SYMBOLS[0];
        grid.replaceChildren(...Array.from(cat.chars).map((c) => el('button', { class: 'eq-sym', text: c, title: c, 'aria-label': c, onmousedown: prevent, onclick: () => { App.ui.closeAll(); App.commands.exec('eqSymbol', c); } })));
      };
      pick.value = App.prefs.get('eqSymCat', 'basic');
      if (!pick.value) pick.value = 'basic';
      pick.addEventListener('change', () => { App.prefs.set('eqSymCat', pick.value); fill(); App.ribbon.update(true); });
      fill();
      return el('div', { class: 'eq-sympanel' }, el('div', { class: 'eq-symhead' }, pick), grid);
    },
    /** The handle's menu, as Word's: Professional or Linear, Change to Inline or Display, and a display equation's
     *  Justification; then Remove Equation (not in Word's), so an equation goes without selecting it. */
    optionsMenu(): MenuItem[] {
      const linear = span.hasAttribute('data-linear'), display = span.getAttribute('data-mode') === 'display';
      const jc = span.getAttribute('data-jc') || 'centerGroup';
      const items: MenuItem[] = [
        { label: t('eq.professional'), icon: 'eqProfessional', checked: !linear, action: () => Q.professional() },
        { label: t('eq.linear'), icon: 'eqLinear', checked: linear, action: () => Q.toLinear() },
        { type: 'sep' },
        { label: t(display ? 'eq.toInline' : 'eq.toDisplay'), action: () => Q.setDisplay(!display) },
      ];
      if (display) items.push({ label: t('eq.justification'), submenu: () => ['left', 'right', 'center', 'centerGroup'].map((k) => ({ label: t('eq.jc.' + k), checked: jc === k, action: () => Q.setJustification(k) })) });
      items.push({ type: 'sep' }, { label: t('eq.remove'), icon: 'trash', action: () => Q.remove() });
      return items;
    },
    /** Remove Equation: the whole equation goes, as one step (Undo brings it back with the caret in it). */
    remove() { if (here()) removeEq(); },
    /** Change to Display (the equation moves to a paragraph of its own, as in Word) or Change to Inline. */
    setDisplay(on: boolean) {
      if (!here()) return;
      const sp = span;
      E().change(() => {
        if (!on) { sp.removeAttribute('data-mode'); sp.removeAttribute('data-jc'); return; }
        const b = blockOf(sp);
        if (b && !alone(sp)) {
          const tail = document.createRange();
          tail.setStartAfter(sp);
          tail.setEnd(b, b.childNodes.length);
          const after = b.cloneNode(false) as HTMLElement, mid = b.cloneNode(false) as HTMLElement;
          after.removeAttribute('id'); mid.removeAttribute('id');
          after.appendChild(tail.extractContents());
          mid.appendChild(sp);
          b.after(mid);
          mid.after(after);
          [b, after].forEach((x) => { if (E().isEmptyBlock(x)) x.remove(); });
        }
        sp.setAttribute('data-mode', 'display');
      });
      if (sp.isConnected) { redraw(); Q.enter(sp, 'end'); }
    },
    /** A display equation's Justification (Word's math paragraph: centred as a group unless set). */
    setJustification(k: string) {
      if (!here()) return;
      const sp = span;
      E().change(() => { if (k === 'centerGroup') sp.removeAttribute('data-jc'); else sp.setAttribute('data-jc', k); });
      if (sp.isConnected) Q.enter(sp, 'end');
    },
    /** Bold and Italic in an equation: the selected maths (or what is typed next) bold or upright, as Word's math styles. */
    toggleStyle(which: 'b' | 'i') {
      const flags = (s?: string) => ({ b: s === 'b' || s === 'bi', i: s !== 'p' && s !== 'b' });
      const styleOf = (f: { b: boolean; i: boolean }) => (f.b ? (f.i ? 'bi' : 'b') : f.i ? undefined : 'p');
      const sel = selRange();
      if (!sel) {
        const f = flags(typeStyle);
        f[which] = !f[which];
        typeStyle = styleOf(f);
        E().updateState();
        return;
      }
      const chars = pos.arg.slice(sel.a, sel.b).filter((a) => !isS(a) && (a as EqChar).s !== 'n') as EqChar[];
      if (!chars.length) return;
      const on = !flags(chars[0].s)[which];
      edit(() => chars.forEach((c) => { const f = flags(c.s); f[which] = on; const st = styleOf(f); if (st) c.s = st; else delete c.s; }));
    },
    /** Is the equation's selection (or what is typed next) bold, or italic? */
    styleState(which: 'b' | 'i'): boolean {
      const sel = selRange();
      const c = sel ? (pos.arg.slice(sel.a, sel.b).find((a) => !isS(a) && (a as EqChar).s !== 'n') as EqChar) : null;
      const s = c ? c.s : typeStyle;
      return which === 'b' ? s === 'b' || s === 'bi' : s !== 'p' && s !== 'b';
    },
    insertBuiltIn(id: string) {
      const b = App.eqData.BUILT_IN.find((x) => x.id === id);
      if (b) Q.insertNew(b.eq());
    },
    /** Word's gallery of built-in equations (Insert › Equation's arrow). */
    builtInGallery(): HTMLElement {
      const box = el('div', { class: 'eq-gal' });
      const lang = App.i18n.lang;
      App.eqData.BUILT_IN.forEach((b) => {
        const name = b.name[lang] || b.name.en;
        const item = el('button', { class: 'eq-gal-item', 'aria-label': name, onmousedown: prevent, onclick: () => { App.ui.closeAll(); App.commands.exec('eqBuiltIn', b.id); } },
          el('span', { class: 'eq-gal-name', text: name }), el('span', { class: 'eq-gal-prev', dir: 'ltr' }, EM.render(b.eq(), { display: true }).math));
        box.appendChild(item);
      });
      return box;
    },
  };
  export const equations = Q;

  // WebKit draws MathML accents too high above their letters: doc-styles brings them down (not needed in Chrome or Firefox)
  if (/AppleWebKit/.test(navigator.userAgent) && !/(Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent)) document.documentElement.classList.add('eq-wk');
  const serif = 'font-family="\'STIX Two Math\', \'Cambria Math\', Georgia, serif"';
  Object.assign(App.icons, {
    equation: `<text x="10" y="15.6" font-size="16" text-anchor="middle" ${serif}>π</text>`,
    eqProfessional: `<text x="10" y="8" font-size="8" text-anchor="middle" font-style="italic" ${serif}>a</text><path d="M5.5 10.2h9"/><text x="10" y="17.6" font-size="8" text-anchor="middle" font-style="italic" ${serif}>b</text>`,
    eqLinear: `<text x="10" y="14.2" font-size="10.5" text-anchor="middle" font-style="italic" ${serif}>a/b</text>`,
    eqNormalText: '<text x="10" y="13.8" font-size="9" text-anchor="middle" font-family="Arial, sans-serif">abc</text>',
    eqFraction: `<text x="10" y="8.3" font-size="8.5" text-anchor="middle" font-style="italic" ${serif}>x</text><path d="M5 10.4h10"/><text x="10" y="18.2" font-size="8.5" text-anchor="middle" font-style="italic" ${serif}>y</text>`,
    eqScript: `<text x="3" y="16" font-size="12" font-style="italic" ${serif}>e</text><text x="11" y="9" font-size="8" font-style="italic" class="at" ${serif}>x</text>`,
    eqRadical: `<path d="M2.5 11.5l2-1 2.6 5.5L11 3.5h7"/><text x="10.6" y="15.5" font-size="9" font-style="italic" ${serif}>x</text>`,
    eqIntegral: `<text x="5.5" y="16.5" font-size="15" ${serif}>∫</text><text x="12" y="7" font-size="5.5" class="at" ${serif}>b</text><text x="10.5" y="18.5" font-size="5.5" class="at" ${serif}>a</text>`,
    eqLargeOp: `<text x="10" y="14.6" font-size="12" text-anchor="middle" ${serif}>∑</text><text x="10" y="4.6" font-size="4.6" text-anchor="middle" class="at" ${serif}>n</text><text x="10" y="19.6" font-size="4.6" text-anchor="middle" class="at" ${serif}>i=0</text>`,
    eqBracket: `<text x="10" y="14.6" font-size="12" text-anchor="middle" ${serif}>{()}</text>`,
    eqFunction: `<text x="10" y="13.6" font-size="8.5" text-anchor="middle" ${serif}>sin<tspan font-style="italic">θ</tspan></text>`,
    eqAccent: `<text x="10" y="16.5" font-size="14" text-anchor="middle" font-style="italic" ${serif}>a</text><circle class="f" cx="8" cy="5.4" r="1.1"/><circle class="f" cx="12" cy="5.4" r="1.1"/>`,
    eqLimitLog: `<text x="10" y="10.8" font-size="8.2" text-anchor="middle" ${serif}>lim</text><text x="10" y="17.6" font-size="5" text-anchor="middle" font-style="italic" class="at" ${serif}>n→∞</text>`,
    eqOperator: `<text x="10" y="15.5" font-size="14" text-anchor="middle" ${serif}>≜</text>`,
    eqMatrix: `<path d="M5 3H3.5v14H5M15 3h1.5v14H15"/><text x="10" y="9" font-size="6" text-anchor="middle" ${serif}>1  0</text><text x="10" y="16" font-size="6" text-anchor="middle" ${serif}>0  1</text>`,
  });

  App.commands.registerAll({
    equation: { label: 'cmd.equation', tip: 'tip.equation', icon: 'equation', run: (arg) => (arg === 'key' && here() ? Q.leave() : Q.insertNew()) },
    // ⌥= on the Mac too (as on Windows), but not inside an equation, where it types ≠
    equationKey: { icon: 'equation', shortcut: App.isMac ? 'Alt+=' : [], enabled: () => !Q.active(), run: () => Q.insertNew() },
    insertEquation: { label: 'eq.insertNew', icon: 'equation', run: () => Q.insertNew() },
    eqBuiltIn: { label: 'cmd.equation', icon: 'equation', run: (id) => Q.insertBuiltIn(id) },
    eqProfessional: { label: 'eq.professional', tip: 'tip.eqProfessional', icon: 'eqProfessional', enabled: () => Q.active(), active: (s) => !!s && !!s.eq && !s.eq.linear, run: () => Q.professional() },
    eqLinear: { label: 'eq.linear', tip: 'tip.eqLinear', icon: 'eqLinear', enabled: () => Q.active(), active: (s) => !!s && !!s.eq && s.eq.linear, run: () => Q.toLinear() },
    eqNormalText: { label: 'eq.normalText', tip: 'tip.eqNormalText', icon: 'eqNormalText', enabled: () => Q.active(), active: () => Q.isNormalText(), run: () => Q.normalText() },
    eqStruct: { label: 'cmd.equation', icon: 'equation', run: (id) => Q.insertTemplate(id) },
    eqSymbol: { label: 'eq.symbols', icon: 'symbol', run: (c) => Q.insertSymbol(c), value: () => null },
  });
  // the Equation tab's Structures: each button opens Word's gallery (its own command, from the search box, puts in the first)
  App.eqData.STRUCTS.forEach((c) => {
    const id = 'eq' + c.id[0].toUpperCase() + c.id.slice(1);
    App.commands.register(id, { label: 'cmd.' + id, tip: 'tip.' + id, icon: id, run: () => Q.insertAtoms(c.sections[0].items[0].eq()) });
  });
  // Word's shortcut: Alt+= (⌃= on the Mac) puts in a new equation, and inside one it leaves it (the button still inserts)
  const EQ_KEYS = App.isMac ? ['Ctrl+='] : ['Alt+='];
  App.commands.get('equation').shortcut = EQ_KEYS; // shown in its tooltip and the shortcuts list
  EQ_KEYS.forEach((k) => App.commands.bindKey(k, 'equation', 'key'));

  /** Bold and Italic in an equation are its math styles; size, colour and highlight go on the whole equation (its own
   *  style, saved with it); the math font stays. */
  const WHOLE = new Set(['fontSize', 'growFont', 'shrinkFont', 'fontColor', 'highlight']);
  App.commands.around((id, c, arg) => {
    if (!here()) return false;
    if (id === 'bold' || id === 'italic') { Q.toggleStyle(id === 'bold' ? 'b' : 'i'); return true; }
    if (id === 'fontName') return true; // an equation keeps its math font, as in Word
    if (!WHOLE.has(id)) return false;
    const sp = span, at = { arg: pos.arg, i: pos.i }, an = anchor;
    E().change(() => {
      const pt = parseFloat(getComputedStyle(sp).fontSize) * 0.75, sizes = App.format.SIZES;
      if (id === 'fontSize') { const v = parseFloat(arg); if (v > 0 && v <= 1638) sp.style.fontSize = v + 'pt'; }
      else if (id === 'growFont') sp.style.fontSize = (sizes.find((x) => x > pt + 0.1) || Math.round(pt + 10)) + 'pt';
      else if (id === 'shrinkFont') sp.style.fontSize = ([...sizes].reverse().find((x) => x < pt - 0.1) || Math.max(1, Math.round(pt - 1))) + 'pt';
      else if (id === 'fontColor') { const v = arg === undefined ? App.prefs.get('lastColor', '#C00000') : arg; if (v) sp.style.color = v; else sp.style.removeProperty('color'); }
      else if (id === 'highlight') { const v = arg === undefined ? App.prefs.get('lastHighlight', '#FFFF00') : arg; if (v && v !== 'transparent') sp.style.backgroundColor = v; else sp.style.removeProperty('background-color'); }
      if (!sp.getAttribute('style')) sp.removeAttribute('style');
    });
    if (sp.isConnected) { Q.enter(sp); pos = at; anchor = an; paint(); E().updateState(); }
    return true;
  });
  App.commands.registerAll({
  });
}

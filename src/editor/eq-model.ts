/* Qalam — equations (Insert › Equation), like Microsoft Word's: the model and how it is drawn.
 *
 * An equation is <span class="eq" contenteditable="false" data-eq="…" [data-mode="display"]> in the text. data-eq is the
 * source of truth: the equation as JSON, modelled on Word's own (OMML), and the MathML drawn inside the span is made
 * again from it whenever a document loads or something is pasted (never trusted as markup). equations.ts edits
 * equations in place; Word's linear format (UnicodeMath) is in eq-linear.ts and Word files (OMML) in io/docx.ts.
 *
 * The model. An argument (OMML's m:e, m:num, m:den, m:sub, m:sup, m:deg, m:lim, m:fName) is an array of atoms. An atom is
 *   a character   { c: 'x' }, with a style s: 'p' upright, 'b' bold, 'bi' bold italic, 'n' normal text (OMML m:nor);
 *                 letters are math italic without one, as in Word;
 *   a structure   { k: kind, a: [arguments], o: {options} } — the kinds below, named as in OMML.
 * In data-eq a character without a style is written as a plain string.
 *
 *   kind       arguments            options
 *   f          num, den             t: bar (stacked) | skw (skewed) | lin (linear) | noBar (a stack, as in a binomial)
 *   sSup       e, sup
 *   sSub       e, sub
 *   sSubSup    e, sub, sup
 *   sPre       sub, sup, e          (scripts on the left)
 *   rad        deg, e               dh: the degree is hidden (a square root)
 *   nary       sub, sup, e          chr (∫ when missing, as in OMML), ll: undOvr | subSup, sh / ph: no sub / sup
 *   d          e, e, …              b, e: the brackets ('' for none; '(' and ')' when missing), s: the separator ('|')
 *   func       fName, e
 *   acc        e                    chr: the accent, a combining character (U+0302 ^ when missing)
 *   bar        e                    pos: top | bot (bot when missing)
 *   groupChr   e                    chr (⏟ when missing), pos: top | bot, vj: top | bot
 *   limLow     e, lim
 *   limUpp     e, lim
 *   borderBox  e
 *   box        e
 *   phant      e                    show: false hides what is in it
 *   eqArr      a row each
 *   m          a cell each, by rows c: the number of columns */
namespace App {
  export interface EqChar { c: string; s?: string }
  export interface EqStruct { k: string; a: EqAtom[][]; o?: Record<string, any> }
  export type EqAtom = EqChar | EqStruct;
  export type EqArg = EqAtom[];
  /** A drawn argument: its row element and the element of each atom (els[i] for arg[i]). */
  export interface EqRow { row: Element; els: Element[]; ph: Element | null }
  export interface EqView { math: Element; rows: Map<EqArg, EqRow> }

  const MML = 'http://www.w3.org/1998/Math/MathML';
  /** How many arguments each kind has (-1: any number, at least one). */
  const KINDS: Record<string, number> = { f: 2, sSup: 2, sSub: 2, sSubSup: 3, sPre: 3, rad: 2, nary: 3, d: -1, func: 2, acc: 1, bar: 1, groupChr: 1, limLow: 2, limUpp: 2, borderBox: 1, box: 1, phant: 1, eqArr: -1, m: -1 };
  /** The argument a selection goes into when a structure is put around it (Word: the selected text becomes the base, the
   *  numerator, what is under the root…). */
  const MAIN: Record<string, number> = { f: 0, sSup: 0, sSub: 0, sSubSup: 0, sPre: 2, rad: 1, nary: 2, d: 0, func: 1, acc: 0, bar: 0, groupChr: 0, limLow: 0, limUpp: 0, borderBox: 0, box: 0, phant: 0, eqArr: 0, m: 0 };
  const INTEGRALS = '∫∬∭∮∯∰∱∲∳⨌⨍⨎⨏⨐⨑⨒⨓⨔⨕⨖⨗⨘⨙⨚⨛⨜';
  /** Brackets typed as characters: drawn at their own size (a bracket structure, d, grows). */
  const FENCES = '()[]{}|‖⟨⟩⌊⌋⌈⌉⟦⟧';
  /** Symbols that are drawn as identifiers (not operators with space around them). */
  const IDENT_SYM = '∞∂∇∅ℏℓ℘ℵℶℷℸ∀∃∄';
  /** Combining accents (as OMML stores them) → the spacing characters drawn above or below the base. */
  const ACC_DRAW: Record<string, string> = {
    '\u0300': '`', '\u0301': '´', '\u0302': 'ˆ', '\u0303': '˜', '\u0304': '¯', '\u0305': '‾', '\u0306': '˘', '\u0307': '˙', '\u0308': '¨',
    '\u030C': 'ˇ', '\u033F': '‾', '\u20D0': '↼', '\u20D1': '⇀', '\u20D6': '←', '\u20D7': '→', '\u20DB': '\u20DB', '\u20E1': '↔', '\u0311': '⌢',
  };
  /** Accents that stretch over a longer base. */
  const ACC_STRETCH = new Set(['\u0302', '\u0303', '\u030C', '\u0305', '\u033F', '\u20D6', '\u20D7', '\u20E1', '\u20D0', '\u20D1', '\u0304']);

  const isStruct = (a: EqAtom): a is EqStruct => !!a && typeof (a as EqStruct).k === 'string';
  const isDigit = (c: string) => c >= '0' && c <= '9';
  const isLetter = (c: string) => /\p{L}/u.test(c);
  const ch = (c: string, s?: string): EqChar => (s ? { c, s } : { c });

  /* ---------------- JSON ---------------- */
  const OPT_KEYS: Record<string, string[]> = {
    f: ['t'], rad: ['dh'], nary: ['chr', 'll', 'sh', 'ph'], d: ['b', 'e', 's'], acc: ['chr'], bar: ['pos'], groupChr: ['chr', 'pos', 'vj'], phant: ['show'], m: ['c'],
  };
  const STYLES = new Set(['p', 'b', 'bi', 'n']);
  /** One character (a code point, with any combining marks after it), or '' — what the options' characters may be. */
  const oneChar = (v: unknown, def: string) => { const s = typeof v === 'string' ? v : def; const m = /^(?:\P{M}\p{M}*|\p{M}+)?/u.exec(s); return m ? m[0].slice(0, 8) : ''; };

  /** A checked atom from data-eq (or null): only known kinds, the right number of arguments, sane options. */
  function atomFrom(v: any, depth: number): EqAtom | null {
    if (typeof v === 'string') return v ? ch(Array.from(v)[0]) : null;
    if (!v || typeof v !== 'object' || depth > 40) return null;
    if (typeof v.c === 'string') { const c = Array.from(v.c)[0] as string; return c ? ch(c, STYLES.has(v.s) ? v.s : undefined) : null; }
    const k = v.k;
    if (typeof k !== 'string' || !(k in KINDS) || !Array.isArray(v.a)) return null;
    let args = v.a.slice(0, 400).map((x) => argFrom(x, depth + 1));
    const n = KINDS[k];
    if (n > 0) { while (args.length < n) args.push([]); args = args.slice(0, n); }
    else if (!args.length) args = [[]];
    const o: Record<string, any> = {};
    const src = v.o && typeof v.o === 'object' ? v.o : {};
    for (const key of OPT_KEYS[k] || []) {
      if (!(key in src)) continue;
      const x = src[key];
      if (key === 'dh' || key === 'sh' || key === 'ph') { if (x) o[key] = true; }
      else if (key === 'show') { if (x === false) o.show = false; }
      else if (key === 't') { if (/^(bar|skw|lin|noBar)$/.test(x)) o.t = x; }
      else if (key === 'll') { if (/^(undOvr|subSup)$/.test(x)) o.ll = x; }
      else if (key === 'pos' || key === 'vj') { if (/^(top|bot)$/.test(x)) o[key] = x; }
      else if (key === 'c') { const c = Math.round(+x); if (c >= 1 && c <= 50) o.c = c; }
      else o[key] = oneChar(x, '');
    }
    if (k === 'm') { const c = o.c || 1; while (args.length % c) args.push([]); }
    const st: EqStruct = { k, a: args };
    if (Object.keys(o).length) st.o = o;
    return st;
  }
  function argFrom(v: any, depth: number): EqArg {
    if (!Array.isArray(v)) return [];
    const out: EqArg = [];
    for (const x of v.slice(0, 2000)) {
      if (typeof x === 'string' && x.length > 1 && !/^\P{M}\p{M}+$/u.test(x)) { Array.from(x).forEach((c) => out.push(ch(c))); continue; } // a run of characters
      const a = atomFrom(x, depth);
      if (a) out.push(a);
    }
    return out;
  }
  function atomJSON(a: EqAtom): any {
    if (!isStruct(a)) return a.s ? { c: a.c, s: a.s } : a.c;
    const o: any = { k: a.k, a: a.a.map(argJSON) };
    if (a.o && Object.keys(a.o).length) o.o = a.o;
    return o;
  }
  /** Characters without a style next to each other are joined into one string, to keep data-eq short. */
  function argJSON(arg: EqArg): any[] {
    const out = [];
    for (const a of arg) {
      const j = atomJSON(a);
      if (typeof j === 'string' && typeof out[out.length - 1] === 'string') out[out.length - 1] += j;
      else out.push(j);
    }
    return out;
  }

  /* ---------------- drawing (MathML) ---------------- */
  function mk(tag: string, attrs?: Record<string, string> | null, ...kids: (Node | string)[]) {
    const e = document.createElementNS(MML, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    for (const k of kids) e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
    return e;
  }
  interface Ctx { rows: Map<EqArg, EqRow>; linear?: boolean }
  /** An empty argument's dotted box (Word's placeholder). */
  const placeholder = () => mk('mspace', { class: 'eq-ph', width: '0.6em', height: '0.68em', depth: '0.12em' });

  function charEl(arg: EqArg, i: number): Element {
    const a = arg[i] as EqChar, c = a.c, s = a.s;
    if (s === 'n') return mk('mtext', null, c === ' ' ? '\u00A0' : c);
    const digit = (j: number) => { const x = arg[j]; return !!x && !isStruct(x) && x.s !== 'n' && isDigit(x.c); };
    if (isDigit(c) || (c === '.' && (digit(i - 1) || digit(i + 1)))) return mk('mn', s === 'b' || s === 'bi' ? { class: 'eq-b' } : null, c);
    if (isLetter(c) || IDENT_SYM.includes(c)) {
      const at: Record<string, string> = {};
      // upright: plain or bold text, Greek capitals (Word keeps them upright), and the symbols that aren't letters
      if (s === 'p' || s === 'b' || /[Α-Ω]/.test(c) || !isLetter(c)) at.mathvariant = 'normal';
      if (s === 'b' || s === 'bi') at.class = 'eq-b';
      return mk('mi', at, c);
    }
    if (c === ' ') return mk('mspace', { width: '0.25em' });
    if (c === '&') return mk('mspace', { width: '0' }); // an alignment point (equation arrays)
    const at: Record<string, string> = {};
    if (FENCES.includes(c)) at.stretchy = 'false';
    if (c === '\u2061') { at.lspace = '0'; at.rspace = '0.1667em'; }
    if (s === 'b' || s === 'bi') at.class = 'eq-b';
    return mk('mo', at, c);
  }

  /** Draw an argument: an <mrow> with an element per atom (a placeholder when empty, unless hidden). */
  function rowEl(arg: EqArg, ctx: Ctx, hidden?: boolean): Element {
    const row = mk('mrow');
    const els: Element[] = [];
    let ph: Element = null;
    if (!arg.length && !hidden) { ph = placeholder(); row.appendChild(ph); }
    for (let i = 0; i < arg.length; i++) {
      const a = arg[i];
      const e = isStruct(a) ? structEl(a, ctx) : charEl(arg, i);
      els.push(e);
      row.appendChild(e);
    }
    ctx.rows.set(arg, { row, els, ph });
    return row;
  }

  /** A row of an equation array split at its & into cells (the & stays at the end of its cell, as a zero-width mark). */
  function alignedRow(arg: EqArg, ctx: Ctx): Element {
    const tr = mk('mtr'), els: Element[] = [];
    let cell = mk('mrow'), col = 0, ph: Element = null;
    const flush = () => {
      const side = col % 2 ? 'left' : 'right';
      tr.appendChild(mk('mtd', { columnalign: side, class: 'eq-al-' + side }, cell));
      col++;
      cell = mk('mrow');
    };
    if (!arg.length) { ph = placeholder(); cell.appendChild(ph); }
    arg.forEach((a, i) => {
      const e = isStruct(a) ? structEl(a, ctx) : charEl(arg, i);
      els.push(e);
      cell.appendChild(e);
      if (!isStruct(a) && a.c === '&') flush();
    });
    flush();
    ctx.rows.set(arg, { row: tr, els, ph });
    return tr;
  }

  function structEl(st: EqStruct, ctx: Ctx): Element {
    const o = st.o || {}, A = st.a, R = (i: number, hidden?: boolean) => rowEl(A[i], ctx, hidden);
    switch (st.k) {
      case 'f': {
        if (o.t === 'lin') return mk('mrow', null, R(0), mk('mo', { stretchy: 'false' }, '/'), R(1));
        if (o.t === 'skw') return mk('mrow', { class: 'eq-skw' },
          mk('mpadded', { voffset: '0.32em', height: '+0.32em' }, mk('mstyle', { scriptlevel: '+1' }, R(0))),
          mk('mo', { stretchy: 'false', lspace: '0.05em', rspace: '0.05em' }, '/'),
          mk('mpadded', { voffset: '-0.18em', depth: '+0.18em' }, mk('mstyle', { scriptlevel: '+1' }, R(1))));
        return mk('mfrac', o.t === 'noBar' ? { linethickness: '0' } : null, R(0), R(1));
      }
      case 'sSup': return mk('msup', null, R(0), R(1));
      case 'sSub': return mk('msub', null, R(0), R(1));
      case 'sSubSup': return mk('msubsup', null, R(0), R(1), R(2));
      case 'sPre': return mk('mmultiscripts', null, R(2), mk('mprescripts'), R(0), R(1));
      case 'rad': return o.dh ? mk('msqrt', null, R(1)) : mk('mroot', null, R(1), R(0));
      case 'nary': {
        const c = o.chr || '∫', und = (o.ll || (INTEGRALS.includes(c) ? 'subSup' : 'undOvr')) === 'undOvr';
        const op = mk('mo', { largeop: 'true', ...(und ? {} : { movablelimits: 'false' }) }, c);
        let lim: Element;
        if (o.sh && o.ph) { lim = op; R(0, true); R(1, true); }
        else if (o.sh) { R(0, true); lim = mk(und ? 'mover' : 'msup', null, op, R(1)); }
        else if (o.ph) { R(1, true); lim = mk(und ? 'munder' : 'msub', null, op, R(0)); }
        else lim = mk(und ? 'munderover' : 'msubsup', null, op, R(0), R(1));
        return mk('mrow', { class: 'eq-nary' }, lim, R(2));
      }
      case 'd': {
        const b = o.b == null ? '(' : o.b, e = o.e == null ? ')' : o.e, s = o.s == null ? '|' : o.s;
        const row = mk('mrow', { class: 'eq-d' });
        if (b) row.appendChild(mk('mo', { fence: 'true', stretchy: 'true', symmetric: 'true', form: 'prefix' }, b));
        A.forEach((x, i) => {
          if (i && s) row.appendChild(mk('mo', { separator: 'true', stretchy: 'true', symmetric: 'true' }, s));
          row.appendChild(R(i));
        });
        if (e) row.appendChild(mk('mo', { fence: 'true', stretchy: 'true', symmetric: 'true', form: 'postfix' }, e));
        return row;
      }
      case 'func': return mk('mrow', { class: 'eq-func' }, R(0), mk('mo', { lspace: '0', rspace: '0.1667em' }, '\u2061'), R(1));
      case 'acc': {
        const c = o.chr || '\u0302', base = A[0], wide = base.length > 1 || (base.length === 1 && isStruct(base[0]));
        const draw = ACC_DRAW[c] || c, stretch = wide && ACC_STRETCH.has(c) ? 'true' : 'false';
        const mark = () => mk('mo', { class: 'eq-acc', stretchy: stretch, lspace: '0', rspace: '0', 'data-acc': c }, draw);
        if (c === '\u033F') return mk('mrow', { class: 'eq-dbar' }, R(0)); // a double bar: drawn as a double line (doc-styles), which every engine places alike
        return mk('mover', { accent: 'true' }, R(0), mark());
      }
      case 'bar': return o.pos === 'top'
        ? mk('mover', null, R(0), mk('mo', { stretchy: 'true', lspace: '0', rspace: '0' }, '‾'))
        : mk('munder', null, R(0), mk('mo', { stretchy: 'true', lspace: '0', rspace: '0' }, '_'));
      case 'groupChr': {
        const c = o.chr || '⏟', top = o.pos === 'top';
        return mk(top ? 'mover' : 'munder', null, R(0), mk('mo', { stretchy: 'true', lspace: '0', rspace: '0' }, c));
      }
      case 'limLow': return mk('munder', null, R(0), R(1));
      case 'limUpp': return mk('mover', null, R(0), R(1));
      case 'borderBox': return mk('mrow', { class: 'eq-box' }, R(0));
      case 'box': return mk('mrow', null, R(0));
      case 'phant': return o.show === false ? mk('mphantom', null, R(0)) : mk('mrow', null, R(0));
      case 'eqArr': {
        // rows with & are aligned there, as Word aligns an equation array: right- and left-aligned columns in turn
        if (A.some((row) => row.some((a) => !isStruct(a) && a.c === '&'))) return mk('mtable', { class: 'eq-arr eq-al' }, ...A.map((x) => alignedRow(x, ctx)));
        return mk('mtable', { class: 'eq-arr' }, ...A.map((x, i) => mk('mtr', null, mk('mtd', null, R(i)))));
      }
      case 'm': {
        const c = o.c || 1, rows: Element[] = [];
        for (let r = 0; r * c < A.length; r++) rows.push(mk('mtr', null, ...A.slice(r * c, r * c + c).map((x, j) => mk('mtd', null, R(r * c + j)))));
        return mk('mtable', { class: 'eq-mat' }, ...rows);
      }
    }
    return mk('mrow');
  }

  /* ---------------- MathML from elsewhere (pasted from a web page) ---------------- */
  const NARY_OPS = '∑∏∐∫∬∭∮∯∰∱∲∳⋀⋁⋂⋃⨀⨁⨂⨄⨆';
  const OPEN_B = '([{⟨⌊⌈⟦|‖', CLOSE_B = ')]}⟩⌋⌉⟧|‖';
  const ACC_FROM: Record<string, string> = {};
  Object.keys(ACC_DRAW).forEach((k) => { if (!ACC_FROM[ACC_DRAW[k]]) ACC_FROM[ACC_DRAW[k]] = k; });
  Object.assign(ACC_FROM, { '^': '\u0302', '~': '\u0303', '.': '\u0307', '¨': '\u0308', '→': '\u20D7', '←': '\u20D6', '↔': '\u20E1', '¯': '\u0305', '‾': '\u0305', 'ˇ': '\u030C', '˘': '\u0306', '´': '\u0301', '`': '\u0300' });
  const tag = (e: Element) => (e.localName || '').toLowerCase().replace(/^m:/, '');
  const elems = (e: Element) => Array.from(e.children).filter((c) => !/^(annotation|annotation-xml|none)$/.test(tag(c)));
  /** The single character an element holds (an operator, a letter), or ''. */
  const charOf = (e: Element | null) => { if (!e) return ''; const t = (e.textContent || '').trim(); return Array.from(t).length === 1 ? t : ''; };
  /** A MathML element as atoms (the presentation elements; whatever else, its text). */
  function fromML(e: Element): EqArg {
    const k = tag(e), K = elems(e), A = (i: number) => (K[i] ? fromML(K[i]) : []);
    switch (k) {
      case 'math': case 'mrow': case 'mstyle': case 'mpadded': case 'merror': case 'maction': case 'mtd': return rowML(K);
      case 'semantics': return K[0] ? fromML(K[0]) : [];
      case 'mphantom': return [struct('phant', [rowML(K)], { show: false })];
      case 'mi': case 'mn': case 'mo': case 'ms': {
        const text = (e.textContent || '').replace(/\s+/g, ' ').trim();
        const chars = Array.from(text);
        const upright = k === 'mi' && (chars.length > 1 || e.getAttribute('mathvariant') === 'normal');
        return chars.map((c) => ch(c === '-' ? '−' : c, upright && /\p{L}/u.test(c) ? 'p' : undefined));
      }
      case 'mtext': return Array.from((e.textContent || '').replace(/\s+/g, ' ')).map((c) => ch(c, 'n'));
      case 'mspace': return [];
      case 'mfrac': {
        const lt = e.getAttribute('linethickness'), o: Record<string, any> = {};
        if (lt != null && /^0(\.0*)?([a-z%]*)$/.test(lt.trim())) o.t = 'noBar';
        else if (e.getAttribute('bevelled') === 'true') o.t = 'skw';
        return [struct('f', [A(0), A(1)], o)];
      }
      case 'msqrt': return [struct('rad', [[], rowML(K)], { dh: true })];
      case 'mroot': return [struct('rad', [A(1), A(0)])];
      case 'msub': case 'msup': case 'msubsup': case 'munder': case 'mover': case 'munderover': {
        const base = K[0], bc = charOf(base);
        const under = k === 'munder' || k === 'munderover', script = k[1] === 's';
        if (bc && NARY_OPS.includes(bc) && tag(base) === 'mo') { // a big operator: its limits (what it applies to follows it)
          const sub = k === 'msup' || k === 'mover' ? null : A(1), sup = k === 'msub' || k === 'munder' ? null : A(k === 'msubsup' || k === 'munderover' ? 2 : 1);
          const o: Record<string, any> = { chr: bc, ll: script ? 'subSup' : 'undOvr' };
          if (!sub) o.sh = true;
          if (!sup) o.ph = true;
          return [struct('nary', [sub || [], sup || [], []], o)];
        }
        if (k === 'msub') return [struct('sSub', [A(0), A(1)])];
        if (k === 'msup') return [struct('sSup', [A(0), A(1)])];
        if (k === 'msubsup') return [struct('sSubSup', [A(0), A(1), A(2)])];
        const sc = charOf(K[1]);
        if (k === 'mover' && sc && tag(K[1]) === 'mo') { // an accent, a bar or a brace above
          if (sc === '⏞' || sc === '⎴') return [struct('groupChr', [A(0)], { chr: '⏞', pos: 'top', vj: 'bot' })];
          if ((sc === '‾' || sc === '¯' || sc === '_') && e.getAttribute('accent') !== 'true') return [struct('bar', [A(0)], { pos: 'top' })];
          if (ACC_FROM[sc]) return [struct('acc', [A(0)], ACC_FROM[sc] === '\u0302' ? null : { chr: ACC_FROM[sc] })];
        }
        if (k === 'munder' && sc && tag(K[1]) === 'mo') {
          if (sc === '⏟' || sc === '⎵') return [struct('groupChr', [A(0)], { chr: '⏟' })];
          if (sc === '_' || sc === '‾' || sc === '¯') return [struct('bar', [A(0)])];
        }
        if (k === 'munder') return [struct('limLow', [A(0), A(1)])];
        if (k === 'mover') return [struct('limUpp', [A(0), A(1)])];
        return [struct('limUpp', [[struct('limLow', [A(0), A(1)])], A(2)])];
      }
      case 'mmultiscripts': {
        const at = K.findIndex((c) => tag(c) === 'mprescripts');
        if (at < 0) return K[2] ? [struct('sSubSup', [A(0), A(1), A(2)])] : rowML(K);
        const pre = K.slice(at + 1);
        return [struct('sPre', [pre[0] ? fromML(pre[0]) : [], pre[1] ? fromML(pre[1]) : [], A(0)])];
      }
      case 'mtable': {
        const rows = K.filter((r) => /^m(labeled)?tr$/.test(tag(r))).map((r) => elems(r).filter((c) => tag(c) === 'mtd').map((c) => fromML(c)));
        const cols = Math.max(1, ...rows.map((r) => r.length));
        if (cols === 1) return [struct('eqArr', rows.length ? rows.map((r) => r[0] || []) : [[]])];
        const cells: EqArg[] = [];
        rows.forEach((r) => { for (let j = 0; j < cols; j++) cells.push(r[j] || []); });
        return [struct('m', cells.length ? cells : [[]], { c: cols })];
      }
      case 'menclose': return [struct(/box|roundedbox|circle/.test(e.getAttribute('notation') || 'longdiv') ? 'borderBox' : 'box', [rowML(K)])];
      case 'mfenced': {
        const o: Record<string, any> = {}, b = e.getAttribute('open'), c = e.getAttribute('close'), sep = e.getAttribute('separators');
        if (b != null && b !== '(') o.b = b;
        if (c != null && c !== ')') o.e = c;
        if (sep != null && sep.trim() && sep.trim()[0] !== '|') o.s = sep.trim()[0];
        return [struct('d', K.length ? K.map((x) => fromML(x)) : [[]], o)];
      }
    }
    return Array.from((e.textContent || '').replace(/\s+/g, '')).map((c) => ch(c));
  }
  /** A row of MathML elements: a big operator with limits takes the element after it as what it applies to, and brackets around
   *  the whole row (fences) become a bracket structure that grows. */
  function rowML(K: Element[]): EqArg {
    const first = K[0], last = K[K.length - 1], b = charOf(first), e = charOf(last);
    if (K.length >= 2 && tag(first) === 'mo' && tag(last) === 'mo' && OPEN_B.includes(b) && CLOSE_B.includes(e) && (first.getAttribute('fence') === 'true' || first.getAttribute('stretchy') !== 'false')) {
      const o: Record<string, any> = {};
      if (b !== '(') o.b = b;
      if (e !== ')') o.e = e;
      return [struct('d', [rowML(K.slice(1, -1))], o)];
    }
    const out: EqArg = [];
    for (let i = 0; i < K.length; i++) {
      const atoms = fromML(K[i]);
      const op = atoms.length === 1 && isStruct(atoms[0]) && atoms[0].k === 'nary' ? atoms[0] : null;
      if (op && !op.a[2].length && K[i + 1]) op.a[2] = fromML(K[++i]);
      out.push(...atoms);
    }
    return out;
  }
  function struct(k: string, a: EqArg[], o?: Record<string, any> | null): EqStruct { const st: EqStruct = { k, a }; if (o && Object.keys(o).length) st.o = o; return st; }

  const EM = {
    MML, KINDS, MAIN, INTEGRALS, ACC_DRAW,
    /** A pasted <math> element (MathML from a web page) as an equation. */
    fromMathML: (math: Element): EqArg => EM.parse(EM.stringify(fromML(math))) || [],
    isStruct,
    ch,
    /** The equation in data-eq (an argument), or null when it can't be read. */
    parse(json: string | null | undefined): EqArg | null {
      if (json == null) return null;
      try { const v = JSON.parse(json); return Array.isArray(v) ? argFrom(v, 0) : null; } catch (e) { return null; }
    },
    stringify: (arg: EqArg) => JSON.stringify(argJSON(arg)),
    /** A deep copy of atoms (a structure from a gallery, a selection being copied). */
    clone: (arg: EqArg): EqArg => argFrom(argJSON(arg), 0),
    /** Characters from a string (each with style s). */
    chars: (text: string, s?: string): EqArg => Array.from(text).map((c) => ch(c, s)),
    struct(k: string, args: EqArg[], o?: Record<string, any>): EqStruct {
      const st: EqStruct = { k, a: args };
      if (o && Object.keys(o).length) st.o = o;
      return st;
    },
    isEmpty: (arg: EqArg) => !arg.length,
    /** Plain text of the characters (structures are left out): a word typed so far, a name after a backslash. */
    text: (arg: EqArg, from = 0, to = arg.length) => arg.slice(from, to).map((a) => (isStruct(a) ? '￼' : a.c)).join(''),
    isIntegral: (c: string) => INTEGRALS.includes(c),

    /** Draw an equation as MathML. display: a display equation (big operators, limits above and below); hint: what an
     *  empty equation shows (Word's "Type equation here."). */
    render(arg: EqArg, opts?: { display?: boolean; hint?: string }): EqView {
      const ctx: Ctx = { rows: new Map() };
      if (!arg.length && opts && opts.hint != null) { // the hint is drawn from an attribute (ui: doc-styles), so it isn't the document's text
        const hint = document.createElement('span');
        hint.className = 'eq-hint';
        hint.setAttribute('data-hint', opts.hint);
        ctx.rows.set(arg, { row: hint, els: [], ph: hint });
        return { math: hint, rows: ctx.rows };
      }
      const math = mk('math', opts && opts.display ? { displaystyle: 'true', class: 'eq-disp' } : null);
      math.appendChild(rowEl(arg, ctx));
      return { math, rows: ctx.rows };
    },

    /** Walk every argument (depth first, in reading order) with its structure and its index there. */
    walk(arg: EqArg, fn: (arg: EqArg, parent: { s: EqStruct; k: number; pa: EqArg; pi: number } | null) => void, parent = null) {
      fn(arg, parent);
      arg.forEach((a, pi) => { if (isStruct(a)) a.a.forEach((x, k) => EM.walk(x, fn, { s: a, k, pa: arg, pi })); });
    },
  };
  export const eqModel = EM;
}

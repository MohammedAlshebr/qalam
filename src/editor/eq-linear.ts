/* Qalam — Word's linear format for equations (UnicodeMath, as in Word's Equation › Linear), and Math AutoCorrect.
 *
 * Typing in an equation works as in Word: what is typed is linear text (x^2, a/b, \sqrt(x), \sum_(k=0)^n …) and it is
 * built up into the professional form when a space, Enter or an operator follows a finished part. parse() turns atoms
 * (characters, and structures already built, which it leaves as they are) into built-up atoms; toLinear() writes an
 * equation as linear text (Equation › Linear, and the plain text of a copy). The subset of UnicodeMath:
 *   a/b fraction (a¦b a stack, a∕b skewed, a⁄b linear)   x^2  x_i  x_i^2  _a^b X (scripts on the left)
 *   √x  √(n&x)  ∛x  ∜x   ∑_(k=0)^n▒a_k (any n-ary operator; ▒ introduces what it applies to)   sin x, log_2 x, lim_(n→∞) …
 *   brackets of every kind, growing: (…) […] {…} ⟨…⟩ |…| ‖…‖ ⌊…⌋ ⌈…⌉ ⟦…⟧, ∣ separates, ├ ┤ are invisible ones,
 *   〖…〗 groups without brackets; ( ) around the whole argument of a fraction, script or root are left out
 *   x\u0302 (an accent: a combining mark after its base)  ¯(x) ▁(x) over- and underbar  ⏞(x) ⏟(x) braces  ▭(x) boxed  □(x)
 *   x┬y below  x┴y above  ■(a&b@c&d) matrix  █(x=1@y=2) equation array  "text" normal text  ⬚ an empty argument */
namespace App {
  const EM = App.eqModel;
  const isS = EM.isStruct;
  const S = EM.struct;
  type Pos = { arg: EqArg; i: number };

  /* ---------------- Math AutoCorrect (Word's \names) ---------------- */
  const AC: Record<string, string> = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι',
    kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', omicron: 'ο', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς',
    tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Alpha: 'Α', Beta: 'Β', Gamma: 'Γ', Delta: 'Δ', Epsilon: 'Ε', Zeta: 'Ζ', Eta: 'Η', Theta: 'Θ', Iota: 'Ι', Kappa: 'Κ', Lambda: 'Λ', Mu: 'Μ',
    Nu: 'Ν', Xi: 'Ξ', Omicron: 'Ο', Pi: 'Π', Rho: 'Ρ', Sigma: 'Σ', Tau: 'Τ', Upsilon: 'Υ', Phi: 'Φ', Chi: 'Χ', Psi: 'Ψ', Omega: 'Ω',
    pm: '±', mp: '∓', times: '×', div: '÷', cdot: '⋅', ast: '∗', bullet: '∙', circ: '∘', star: '⋆', le: '≤', leq: '≤', ge: '≥', geq: '≥',
    ne: '≠', neq: '≠', approx: '≈', equiv: '≡', cong: '≅', sim: '∼', simeq: '≃', propto: '∝', ll: '≪', gg: '≫', prec: '≺', succ: '≻',
    in: '∈', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃', subseteq: '⊆', supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅',
    forall: '∀', exists: '∃', nexists: '∄', neg: '¬', wedge: '∧', vee: '∨', oplus: '⊕', ominus: '⊖', otimes: '⊗', odot: '⊙', oslash: '⊘',
    perp: '⊥', parallel: '∥', mid: '∣', nmid: '∤', angle: '∠', partial: '∂', nabla: '∇', infty: '∞', degree: '°', prime: '′', pprime: '″',
    dots: '…', ldots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱', adots: '⋰', therefore: '∴', because: '∵', aleph: 'ℵ', beth: 'ℶ', hbar: 'ℏ',
    ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', wp: '℘', coloneq: '≔', eqdef: '≝', defeq: '≝', degc: '℃', degf: '℉', dd: 'ⅆ', Dd: 'ⅅ', ee: 'ⅇ', ii: 'ⅈ', jj: 'ⅉ',
    to: '→', rightarrow: '→', leftarrow: '←', gets: '←', uparrow: '↑', downarrow: '↓', leftrightarrow: '↔', updownarrow: '↕',
    Rightarrow: '⇒', Leftarrow: '⇐', Uparrow: '⇑', Downarrow: '⇓', Leftrightarrow: '⇔', iff: '⟺', implies: '⟹', mapsto: '↦',
    longrightarrow: '⟶', longleftarrow: '⟵', nearrow: '↗', searrow: '↘', nwarrow: '↖', swarrow: '↙', rightharpoonup: '⇀', leftharpoonup: '↼',
    sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮', oiint: '∯', oiiint: '∰', bigcup: '⋃', bigcap: '⋂',
    bigvee: '⋁', bigwedge: '⋀', bigoplus: '⨁', bigotimes: '⨂', bigodot: '⨀', biguplus: '⨄', bigsqcup: '⨆',
    sqrt: '√', cbrt: '∛', qdrt: '∜', of: '▒', naryand: '▒', matrix: '■', eqarray: '█', box: '□', rect: '▭', overbar: '¯', underbar: '▁',
    overbrace: '⏞', underbrace: '⏟', above: '┴', below: '┬', atop: '¦', sdiv: '∕', ldiv: '⁄', funcapply: '\u2061', begin: '〖', end: '〗',
    hat: '\u0302', check: '\u030C', tilde: '\u0303', acute: '\u0301', grave: '\u0300', dot: '\u0307', ddot: '\u0308', dddot: '\u20DB',
    bar: '\u0305', Bar: '\u033F', vec: '\u20D7', breve: '\u0306', lhvec: '\u20D0', hvec: '\u20D1', tvec: '\u20E1',
    langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']', norm: '‖',
    vbar: '│', open: '├', close: '┤', quad: '\u2003', qquad: '\u2003\u2003', thicksp: '\u2005', medsp: '\u205F', thinsp: '\u2009', nbsp: '\u00A0',
  };
  // \doubleA → 𝔸, \scriptA → 𝒜, \frakturA → 𝔄 (Word's names), with the letters Unicode keeps elsewhere
  (() => {
    const HOLES: Record<string, Record<string, string>> = {
      double: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
      script: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' },
      fraktur: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' },
    };
    const BASE: Record<string, [number, number]> = { double: [0x1D538, 0x1D552], script: [0x1D49C, 0x1D4B6], fraktur: [0x1D504, 0x1D51E] };
    for (const kind of Object.keys(BASE)) {
      for (let k = 0; k < 26; k++) {
        const U = String.fromCharCode(65 + k), L = String.fromCharCode(97 + k);
        AC[kind + U] = HOLES[kind][U] || String.fromCodePoint(BASE[kind][0] + k);
        AC[kind + L] = HOLES[kind][L] || String.fromCodePoint(BASE[kind][1] + k);
      }
    }
  })();
  /** Two- and three-character sequences Word's Math AutoCorrect replaces as they are typed. */
  const PAIRS: [string, string][] = [['<=>', '⇔'], ['−>', '→'], ['<−', '←'], ['<=', '≤'], ['>=', '≥'], ['/=', '≠'], ['+−', '±'], ['−+', '∓'], [':=', '≔'], ['~=', '≅'], ['<<', '≪'], ['>>', '≫'], ['!!', '‼'], ['::', '∷'], ['′′', '″'], ['″′', '‴']];

  /* ---------------- characters ---------------- */
  const NARY = '∑∏∐∫∬∭∮∯∰∱∲∳⋀⋁⋂⋃⨀⨁⨂⨄⨆⨉⨊⨋⨌';
  const OPEN: Record<string, string> = { '(': ')', '[': ']', '{': '}', '⟨': '⟩', '⌊': '⌋', '⌈': '⌉', '⟦': '⟧', '〖': '〗', '├': '┤', '|': '|', '‖': '‖' };
  const CLOSE = ')]}⟩⌋⌉⟧〗┤';
  const FRAC_OPS: Record<string, string | null> = { '/': null, '¦': 'noBar', '∕': 'skw', '⁄': 'lin' };
  const PREFIX = '¯▁⏞⏟▭□';
  /** Function names Word recognises (they become upright, with their argument after them). */
  const FUNCS = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'arccot', 'arcsec', 'arccsc', 'sinh', 'cosh', 'tanh',
    'coth', 'sech', 'csch', 'arsinh', 'arcosh', 'artanh', 'arcoth', 'log', 'ln', 'lg', 'exp', 'lim', 'liminf', 'limsup', 'max', 'min', 'sup', 'inf',
    'det', 'dim', 'gcd', 'lcm', 'hom', 'ker', 'arg', 'deg', 'sgn', 'Pr', 'tr', 'mod', 'Re', 'Im']);
  /** …and those whose subscript goes below them (Word's lim_(n→∞)). */
  const LIM_FUNCS = new Set(['lim', 'liminf', 'limsup', 'max', 'min', 'sup', 'inf']);
  /** Operators after which what was typed before them is built up (Word does it as you type). */
  const BUILD_OPS = new Set(Array.from('+−=<>≤≥≠±∓×÷⋅∗∘∙,;:→←↔⇒⇐⇔⟹⟺∈∉∋⊂⊃⊆⊇∪∩∧∨≈≡≅∼≃∝≪≫∥⊥≔'));
  const SPACES = ' \u2061\u00A0';
  /** Symbols that are operands, like letters (∞, ∂…). */
  const IDENT = '∞∂∇∅ℏℓ℘ℵℶℷℸ∀∃∄';

  const chAt = (a: EqAtom): string | null => (a && !isS(a) && a.s !== 'n' ? a.c : null);
  const isLetter = (c: string) => !!c && /\p{L}/u.test(c);
  const isDigit = (c: string) => !!c && c >= '0' && c <= '9';
  const isMark = (c: string) => !!c && /\p{M}/u.test(c);
  const isFrac = (c: string | null) => c != null && c in FRAC_OPS;

  /* ---------------- the parser ---------------- */
  /** mode: 'space' (a space or Enter was typed: an operator with nothing after it gets an empty argument, and the caret
   *  goes there), 'op' (an operator was typed: only finished parts are built), 'full' (Professional: everything). */
  type Mode = 'space' | 'op' | 'full';
  class Parser {
    i = 0;
    bad = false;
    caret: Pos | null = null;
    constructor(public t: EqAtom[], public mode: Mode) {}
    get end() { return this.i >= this.t.length; }
    c(k = 0): string | null { return chAt(this.t[this.i + k]); }
    isSpace() { const c = this.c(); return c != null && SPACES.includes(c); }
    skipSpaces() { while (!this.end && this.isSpace()) this.i++; }
    /** An operand is missing (nothing after ^, /, …): at the very end with a space it becomes an empty argument with the
     *  caret in it; while typing an operator nothing is built. */
    missing(): EqArg {
      const arg: EqArg = [];
      if (this.mode === 'op') this.bad = true;
      else if (this.mode === 'space' && this.end) this.caret = { arg, i: 0 };
      return arg;
    }

    /** Elements until stop() or the end: operands and the operators between them (spaces are dropped). */
    exp(stop: () => boolean): EqArg {
      const out: EqArg = [];
      while (!this.end && !stop()) {
        if (this.isSpace()) { this.i++; continue; }
        const run = this.operand(stop);
        if (run) { out.push(...run); continue; }
        if (this.end) break;
        out.push(this.t[this.i++]); // an operator, or a character with no part to play here
      }
      return out;
    }
    /** An operand (factors one after another), and fractions of operands: 2x/3y is (2x)/(3y). */
    operand(stop: () => boolean): EqArg | null {
      let num = this.factors(stop);
      if (num == null && !isFrac(this.c())) return null;
      while (!this.end && !stop() && isFrac(this.c())) {
        const t = FRAC_OPS[this.c()];
        this.i++;
        const den = this.factors(stop);
        num = [S('f', [unwrap(num || []), den ? unwrap(den) : this.missing()], t ? { t } : null)];
      }
      return num;
    }
    /** Factors with nothing between them (no operator, no space): letters, numbers, brackets, structures… */
    factors(stop: () => boolean): EqArg | null {
      let run: EqArg = null;
      while (!this.end && !stop() && !this.isSpace()) {
        const f = this.factor(stop, true);
        if (!f) break;
        (run = run || []).push(...f);
      }
      return run;
    }
    /** One factor, with its accents, scripts and limits (scripts: false for a script's own argument). */
    factor(stop: () => boolean, scripts: boolean): EqArg | null {
      if (this.end) return null;
      const a = this.t[this.i], c = chAt(a);
      let base: EqArg;
      if (isS(a)) { this.i++; base = [a]; }
      else if (c == null) { // normal text: as it is
        base = [];
        while (!this.end && !isS(this.t[this.i]) && (this.t[this.i] as EqChar).s === 'n') base.push(this.t[this.i++]);
      } else if (c === '"') { // "normal text"
        const j = this.t.findIndex((x, k) => k > this.i && chAt(x) === '"');
        if (j < 0) return null;
        base = this.t.slice(this.i + 1, j).map((x) => (isS(x) ? x : EM.ch(x.c, 'n')));
        this.i = j + 1;
      } else if (isDigit(c) || (c === '.' && isDigit(this.c(1)))) {
        base = [];
        while (!this.end && (isDigit(this.c()) || (this.c() === '.' && isDigit(this.c(1))))) base.push(this.t[this.i++]);
      } else if (IDENT.includes(c)) { this.i++; base = [a];
      } else if (isLetter(c)) {
        let j = this.i;
        while (j < this.t.length && isLetter(chAt(this.t[j])) && (this.t[j] as EqChar).s !== 'b' && (this.t[j] as EqChar).s !== 'bi') j++;
        const word = EM.text(this.t, this.i, j);
        if (FUNCS.has(word)) return this.func(word, stop);
        base = [this.t[this.i++]];
      } else if (c in OPEN) {
        const g = this.bracket(stop);
        if (!g) return null;
        base = g;
      } else if (c === '√' || c === '∛' || c === '∜') base = this.radical(stop);
      else if (NARY.includes(c)) base = this.nary(stop);
      else if (PREFIX.includes(c)) base = this.prefix(stop);
      else if (c === '■' || c === '█') base = this.matrix();
      else if (c === '⬚') { this.i++; base = []; }
      else if ((c === '_' || c === '^') && scripts) return this.prescripts(stop);
      else return null;
      if (!base) return null;
      while (!this.end && isMark(this.c())) { base = [S('acc', [unwrap(base)], this.c() === '\u0302' ? null : { chr: this.c() })]; this.i++; } // x\u0302
      if (scripts) base = this.scripts(base, stop);
      while (!this.end && (this.c() === '┬' || this.c() === '┴')) {
        const k = this.c() === '┬' ? 'limLow' : 'limUpp';
        this.i++;
        base = [S(k, [unwrapGroup(base), this.scriptArg(stop)])];
      }
      return base;
    }
    /** x^2, x_i, x_i^2 (and x^a^b, which is x^(a^b)). */
    scripts(base: EqArg, stop: () => boolean, low?: string, high?: string): EqArg {
      let sub: EqArg = null, sup: EqArg = null;
      while (!this.end && !stop()) {
        const c = this.c();
        if (c === '_' && !sub) { this.i++; sub = this.scriptArg(stop); }
        else if (c === '^' && !sup) { this.i++; sup = this.scriptArg(stop); }
        else if (c === '^' && sup) { this.i++; sup = [S('sSup', [unwrap(sup), this.scriptArg(stop)])]; }
        else break;
      }
      if (!sub && !sup) return base;
      const b = unwrapGroup(base); // a base keeps its brackets: (x+a)^n
      if (low && sub && !sup) return [S(low, [b, sub])]; // lim_x, a brace's text: below
      if (high && sup && !sub) return [S(high, [b, sup])];
      if (sub && sup) return [S('sSubSup', [b, sub, sup])];
      return [S(sup ? 'sSup' : 'sSub', [b, sup || sub])];
    }
    /** A script's (or a root's, a limit's…) argument: one factor (a leading sign goes with it: e^−x), brackets left out. */
    scriptArg(stop: () => boolean): EqArg {
      const sign = this.c() === '−' || this.c() === '+' || this.c() === '±' || this.c() === '∓' ? [this.t[this.i++]] : [];
      const f = this.end || stop() || this.isSpace() ? null : this.factor(stop, false);
      if (!f) return sign.length ? sign : this.missing();
      return sign.length ? [...sign, ...f] : unwrap(f);
    }
    /** _a^b X: scripts on the left (sPre). */
    prescripts(stop: () => boolean): EqArg | null {
      const at = this.i;
      let sub: EqArg = [], sup: EqArg = [];
      while (!this.end && (this.c() === '_' || this.c() === '^')) { const low = this.c() === '_'; this.i++; const a = this.scriptArg(stop); if (low) sub = a; else sup = a; }
      this.skipSpaces();
      const e = this.end || stop() ? null : this.factor(stop, true);
      if (!e) { this.i = at; return null; }
      return [S('sPre', [sub, sup, unwrap(e)])];
    }
    /** (…), […], |…|… with ∣ between arguments; 〖…〗 groups without brackets. An opening bracket never closed: nothing is
     *  built while typing (the bracket is just a character in Professional). */
    bracket(stop: () => boolean): EqArg | null {
      const open = this.c(), amb = open === '|' || open === '‖';
      const at = this.i;
      this.i++;
      const closes = () => { const c = this.c(); return c != null && (amb ? c === open : CLOSE.includes(c) && !(open === '〖' && c !== '〗')); };
      const args: EqArg[] = [];
      for (;;) {
        args.push(this.exp(() => closes() || this.c() === '∣' || (amb && this.c() === open)));
        if (this.end) { // never closed
          if (this.mode !== 'full') { this.bad = true; this.i = this.t.length; return null; }
          this.i = at + 1;
          return [this.t[at]];
        }
        if (this.c() === '∣') { this.i++; continue; }
        break;
      }
      const close = this.c();
      this.i++;
      if (open === '〖') return [S('d', [args.flat()], { b: '〖', e: '〗' })]; // taken apart by unwrap or flat
      const o: Record<string, any> = {};
      const b = open === '├' ? '' : open, e = close === '┤' ? '' : close;
      if (b !== '(') o.b = b;
      if (e !== ')') o.e = e;
      return [S('d', args, o)];
    }
    radical(stop: () => boolean): EqArg {
      const c = this.c();
      const at = this.i;
      this.i++;
      const deg: EqArg = c === '∛' ? [EM.ch('3')] : c === '∜' ? [EM.ch('4')] : null;
      if (this.c() === '(') { // √(n&x): the degree before &
        const g = this.bracket(stop);
        if (!g) return null;
        const inner = (g[0] as EqStruct).a[0], k = inner.findIndex((x) => chAt(x) === '&');
        if (k >= 0 && !deg) return [S('rad', [inner.slice(0, k), inner.slice(k + 1)])];
        return [deg ? S('rad', [deg, unwrap(g)]) : S('rad', [[], unwrap(g)], { dh: true })];
      }
      const e = this.end || stop() || this.isSpace() ? null : this.factor(stop, false);
      if (!e) { this.i = at + 1; return [this.t[at]]; } // √ alone: still a character
      return [deg ? S('rad', [deg, unwrap(e)]) : S('rad', [[], unwrap(e)], { dh: true })];
    }
    /** ∑_(k=0)^n▒a_k: the limits, then what it applies to (after ▒, or the next operand). */
    nary(stop: () => boolean): EqArg {
      const chr = this.c(), at = this.i;
      this.i++;
      let sub: EqArg = null, sup: EqArg = null;
      while (!this.end && (this.c() === '_' || this.c() === '^')) { const low = this.c() === '_'; this.i++; const a = this.scriptArg(stop); if (low) sub = a; else sup = a; }
      this.skipSpaces();
      let e: EqArg = null;
      if (this.c() === '▒') { this.i++; this.skipSpaces(); const f = this.end || stop() ? null : this.operand(stop); e = f ? unwrapGroup(f) : this.missing(); }
      else if (!this.end && !stop()) e = this.operand(stop);
      if (!e && !sub && !sup) { this.i = at + 1; return [this.t[at]]; } // ∑ alone: still a character
      if (!e) e = this.missing();
      const o: Record<string, any> = { chr };
      if (!EM.isIntegral(chr)) o.ll = 'undOvr'; else o.ll = 'subSup';
      if (!sub) o.sh = true;
      if (!sup) o.ph = true;
      return [S('nary', [sub || [], sup || [], e], o)];
    }
    /** sin x, log_2 x, lim_(n→∞) a_n: an upright name and its argument (the next operand; one still to come gets the caret). */
    func(word: string, stop: () => boolean): EqArg {
      let name: EqArg = this.t.slice(this.i, this.i + word.length).map((x) => EM.ch((x as EqChar).c, 'p'));
      this.i += word.length;
      name = this.scripts(name, stop, LIM_FUNCS.has(word) ? 'limLow' : null, null);
      while (!this.end && (this.c() === '┬' || this.c() === '┴')) { const k = this.c() === '┬' ? 'limLow' : 'limUpp'; this.i++; name = [S(k, [name, this.scriptArg(stop)])]; } // lim┬(n→∞)
      this.skipSpaces();
      const e = this.end || stop() ? null : this.operand(stop);
      return [S('func', [name, e || this.missing()])];
    }
    /** ¯(x) ▁(x) ⏞(x) ⏟(x) ▭(x) □(x); a brace takes a text below or above it (⏟(a+b)_n). */
    prefix(stop: () => boolean): EqArg {
      const c = this.c(), at = this.i;
      this.i++;
      const f = this.end || stop() || this.isSpace() ? null : this.factor(stop, false);
      if (!f) { this.i = at + 1; return [this.t[at]]; }
      const e = unwrap(f);
      const st = c === '¯' ? S('bar', [e], { pos: 'top' }) : c === '▁' ? S('bar', [e]) : c === '⏞' ? S('groupChr', [e], { chr: '⏞', pos: 'top', vj: 'bot' })
        : c === '⏟' ? S('groupChr', [e], { chr: '⏟' }) : c === '▭' ? S('borderBox', [e]) : S('box', [e]);
      return this.scripts([st], stop, c === '⏟' ? 'limLow' : null, c === '⏞' ? 'limUpp' : null);
    }
    /** ■(a&b@c&d) a matrix, █(x+y=1@x−y=2) an equation array (& in its rows are alignment points). */
    matrix(): EqArg {
      const c = this.c(), at = this.i;
      this.i++;
      if (this.c() !== '(') { this.i = at + 1; return [this.t[at]]; }
      this.i++;
      const rows: EqArg[][] = [[]];
      const cell = () => rows[rows.length - 1];
      for (;;) {
        cell().push(this.exp(() => this.c() === ')' || this.c() === '@' || (c === '■' && this.c() === '&')));
        if (this.end) { if (this.mode !== 'full') this.bad = true; this.i = this.t.length; break; }
        const k = this.c();
        this.i++;
        if (k === ')') break;
        if (k === '@') rows.push([]);
      }
      if (c === '█') return [S('eqArr', rows.map((r) => r.flatMap((x, j) => (j ? [EM.ch('&'), ...x] : x))))];
      const cols = Math.max(...rows.map((r) => r.length));
      const cells: EqArg[] = [];
      rows.forEach((r) => { for (let j = 0; j < cols; j++) cells.push(r[j] || []); });
      return [S('m', cells, { c: cols })];
    }
  }

  /** The argument a factor or operand gives a structure: ( ) around all of it and 〖 〗 are left out. */
  function unwrap(run: EqArg): EqArg {
    if (run.length === 1 && isS(run[0]) && run[0].k === 'd' && run[0].a.length === 1) {
      const o = run[0].o || {};
      if ((o.b == null || o.b === '〖') && (o.e == null || o.e === '〗')) return run[0].a[0];
    }
    return flat(run);
  }
  /** What an n-ary operator applies to: only 〖 〗 are left out (its own brackets stay, as in Word). */
  function unwrapGroup(run: EqArg): EqArg {
    if (run.length === 1 && isS(run[0]) && run[0].k === 'd' && (run[0].o || {}).b === '〖') return run[0].a[0];
    return flat(run);
  }
  /** 〖 〗 groups left in the result are taken apart (they only group). */
  function flat(run: EqArg): EqArg {
    const out: EqArg = [];
    for (const a of run) {
      if (isS(a) && a.k === 'd' && (a.o || {}).b === '〖') out.push(...flat(a.a[0]));
      else out.push(a);
    }
    return out;
  }
  /** …everywhere in the result, in place (the caret may be in one of its arguments already). */
  function clean(arg: EqArg): EqArg {
    for (let i = 0; i < arg.length; i++) {
      const a = arg[i];
      if (isS(a) && a.k === 'd' && (a.o || {}).b === '〖') { arg.splice(i, 1, ...a.a[0]); i--; }
      else if (isS(a)) a.a.forEach(clean);
    }
    return arg;
  }

  /* ---------------- writing linear text ---------------- */
  /** Is an argument one factor in linear text (needing no brackets)? loose: any one structure (what a function or an
   *  n-ary operator applies to takes a whole operand). A number, and a function's name, are one factor too. */
  const single = (arg: EqArg, loose?: boolean) => (arg.length === 1 && (!isS(arg[0]) || loose || ['d', 'rad', 'acc', 'box', 'borderBox', 'nary'].includes(arg[0].k)))
    || (arg.length > 0 && arg.every((a) => !isS(a) && a.s !== 'n' && isDigit(a.c)))
    || (arg.length > 1 && L.FUNCS.has(EM.text(arg)) && arg.every((a) => !isS(a) && a.s === 'p'));
  /** An argument as linear text, in brackets (br) when it is more than one factor; an empty one is ⬚. */
  function grp(arg: EqArg, br = '()', loose?: boolean): string {
    if (!arg.length) return '⬚';
    return single(arg, loose) ? lin(arg) : br[0] + lin(arg) + br[1];
  }
  /** Could atom a be part of the operand next to it (a letter, a number, a structure, a bracket)? */
  const operandLike = (a: EqAtom, after: boolean) => !!a && (isS(a) || (a.s !== 'n' && (/[\p{L}\p{N}]/u.test(a.c) || IDENT.includes(a.c) || (after ? a.c in OPEN && a.c !== '|' : CLOSE.includes(a.c)))));
  function lin(arg: EqArg): string {
    let out = '';
    arg.forEach((a, i) => {
      // a fraction takes the whole operand on each side: one with more of the operand beside it is grouped, 〖1/2〗(α+β)
      if (isS(a) && a.k === 'f' && (operandLike(arg[i - 1], false) || operandLike(arg[i + 1], true))) { out += '〖' + linStruct(a) + '〗'; return; }
      if (!isS(a)) {
        if (a.s === 'n') { // normal text in quotes
          const prev = arg[i - 1], next = arg[i + 1];
          const first = !prev || isS(prev) || prev.s !== 'n', last = !next || isS(next) || next.s !== 'n';
          out += (first ? '"' : '') + a.c + (last ? '"' : '');
        } else out += a.c;
        return;
      }
      const text = linStruct(a);
      out += text;
      // a function or an n-ary operator takes the next operand as its argument, and a number ending a script would go on
      // with digits after it: a space keeps what follows apart
      const next = arg[i + 1];
      if (next && (((a.k === 'func' || a.k === 'nary') && operandLike(next, true)) || (!isS(next) && next.s !== 'n' && /\d$/.test(text) && isDigit(next.c)))) out += ' ';
    });
    return out;
  }
  function linStruct(s: EqStruct): string {
    const o = s.o || {}, A = s.a;
    switch (s.k) {
      case 'f': return grp(A[0]) + ({ skw: '∕', lin: '⁄', noBar: '¦' }[o.t] || '/') + grp(A[1]);
      case 'sSup': return grp(A[0], '〖〗') + '^' + grp(A[1]);
      case 'sSub': return grp(A[0], '〖〗') + '_' + grp(A[1]);
      case 'sSubSup': return grp(A[0], '〖〗') + '_' + grp(A[1]) + '^' + grp(A[2]);
      case 'sPre': return '_' + grp(A[0]) + '^' + grp(A[1]) + grp(A[2], '〖〗');
      case 'rad': return o.dh ? '√' + grp(A[1]) : (lin(A[0]) === '3' ? '∛' + grp(A[1]) : lin(A[0]) === '4' ? '∜' + grp(A[1]) : '√(' + lin(A[0]) + '&' + lin(A[1]) + ')');
      case 'nary': return (o.chr || '∫') + (o.sh ? '' : '_' + grp(A[0])) + (o.ph ? '' : '^' + grp(A[1])) + '▒' + grp(A[2], '〖〗', true);
      case 'd': {
        const b = o.b == null ? '(' : o.b || '├', e = o.e == null ? ')' : o.e || '┤';
        return b + A.map(lin).join('∣') + e;
      }
      case 'func': return lin(A[0]) + '\u2061' + grp(A[1], '〖〗', true);
      case 'acc': return grp(A[0]) + (o.chr || '\u0302');
      case 'bar': return (o.pos === 'top' ? '¯' : '▁') + grp(A[0]);
      case 'groupChr': return (o.chr || '⏟') + grp(A[0]);
      case 'limLow': return grp(A[0], '〖〗') + '┬' + grp(A[1]);
      case 'limUpp': return grp(A[0], '〖〗') + '┴' + grp(A[1]);
      case 'borderBox': return '▭' + grp(A[0]);
      case 'box': case 'phant': return '□' + grp(A[0]);
      case 'eqArr': return '█(' + A.map(lin).join('@') + ')';
      case 'm': {
        const c = o.c || 1, rows: string[] = [];
        for (let r = 0; r * c < A.length; r++) rows.push(A.slice(r * c, r * c + c).map(lin).join('&'));
        return '■(' + rows.join('@') + ')';
      }
    }
    return '';
  }

  const same = (a: EqArg, b: EqArg) => EM.stringify(a) === EM.stringify(b);

  const L = {
    AC, FUNCS,
    /** Build up atoms written in linear format; null when they are not finished (a bracket still open, or, while an
     *  operator is typed, an operator still waiting for its operand). caret: an empty argument the caret should go to. */
    parse(atoms: EqArg, mode: Mode): { atoms: EqArg; caret: Pos | null } | null {
      const p = new Parser(atoms, mode);
      const out = p.exp(() => false);
      if (p.bad) return null;
      return { atoms: clean(out), caret: p.caret };
    },
    /** An equation from linear text (selected text made an equation, pasted text, Professional). */
    fromText(text: string): EqArg {
      const atoms = EM.chars(text.replace(/\r\n?|\n/g, ' ').replace(/-/g, '−'));
      const r = L.parse(atoms, 'full');
      return r ? r.atoms : atoms.filter((a) => (a as EqChar).c !== ' ');
    },
    toLinear: (arg: EqArg) => lin(arg),
    /** Typing: a space or Enter (or an operator: mode op) builds up what was typed before the caret in its argument, after
     *  Math AutoCorrect. p is changed to the caret's new place. Returns true when something changed. */
    buildUp(p: Pos, mode: 'space' | 'op'): boolean {
      let changed = L.autoCorrect(p);
      const before = p.arg.slice(0, p.i);
      const r = L.parse(before, mode);
      if (!r || same(r.atoms, before)) return changed;
      p.arg.splice(0, p.i, ...r.atoms);
      if (r.caret) { p.arg = r.caret.arg; p.i = r.caret.i; } else p.i = r.atoms.length;
      changed = true;
      return changed;
    },
    /** Is c an operator after which Word builds up what was typed? */
    buildsAfter: (c: string) => BUILD_OPS.has(c),
    /** \alpha (a backslash name just before the caret) → α. */
    autoCorrect(p: Pos): boolean {
      const arg = p.arg, j = p.i;
      let k = j;
      while (k > 0 && !isS(arg[k - 1]) && (arg[k - 1] as EqChar).s !== 'n' && /[A-Za-z]/.test((arg[k - 1] as EqChar).c)) k--;
      if (k === j || k === 0 || chAt(arg[k - 1]) !== '\\') return false;
      const rep = AC[EM.text(arg, k, j)];
      if (!rep) return false;
      const atoms = EM.chars(rep);
      arg.splice(k - 1, j - k + 1, ...atoms);
      p.i = k - 1 + atoms.length;
      return true;
    },
    /** <= → ≤, −> → → … just typed before the caret. */
    autoCorrectPair(p: Pos): boolean {
      for (const [from, to] of PAIRS) {
        const n = Array.from(from).length;
        if (p.i < n || EM.text(p.arg, p.i - n, p.i) !== from) continue;
        if (p.arg.slice(p.i - n, p.i).some((a) => isS(a) || (a as EqChar).s === 'n')) continue;
        p.arg.splice(p.i - n, n, EM.ch(to));
        p.i -= n - 1;
        return true;
      }
      return false;
    },
  };
  export const eqLinear = L;
}

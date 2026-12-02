/* Qalam — what Word's equation galleries hold: the built-in equations of Insert › Equation, the Structures and the
 * Symbols of the Equation tab. Names are given in Arabic, English and German, as Word shows them.
 * Equations are built with the small helpers below (eqModel's atoms); P() is an empty argument, which shows Word's dotted
 * placeholder box. */
namespace App {
  const EM = App.eqModel;
  type Part = string | EqAtom | EqArg;
  /** Atoms from strings (characters), atoms and arguments, one after another. */
  const A = (...parts: Part[]): EqArg => {
    const out: EqArg = [];
    for (const p of parts) {
      if (typeof p === 'string') out.push(...EM.chars(p));
      else if (Array.isArray(p)) out.push(...p);
      else if (p) out.push(p);
    }
    return out;
  };
  const P = (): EqArg => [];
  const up = (s: string) => EM.chars(s, 'p'); // upright (function names, the d of a differential)
  const S = EM.struct;
  const B = {
    A, P, up,
    fr: (n: Part, d: Part, t?: string) => S('f', [A(n), A(d)], t ? { t } : null),
    sup: (e: Part, s: Part) => S('sSup', [A(e), A(s)]),
    sub: (e: Part, s: Part) => S('sSub', [A(e), A(s)]),
    subsup: (e: Part, b: Part, p: Part) => S('sSubSup', [A(e), A(b), A(p)]),
    pre: (b: Part, p: Part, e: Part) => S('sPre', [A(b), A(p), A(e)]),
    sqrt: (e: Part) => S('rad', [[], A(e)], { dh: true }),
    root: (deg: Part, e: Part) => S('rad', [A(deg), A(e)]),
    /** n-ary operator: chr, lower and upper limit (null: hidden), what it applies to; ll: undOvr | subSup. */
    nary: (chr: string, b: Part | null, p: Part | null, e: Part, ll?: string) => {
      const o: Record<string, any> = { chr };
      if (ll) o.ll = ll;
      if (b == null) o.sh = true;
      if (p == null) o.ph = true;
      return S('nary', [b == null ? [] : A(b), p == null ? [] : A(p), A(e)], o);
    },
    /** Brackets around one or more arguments (sep between them); '' for no bracket. */
    d: (b: string, e: string, args: Part[], s?: string) => {
      const o: Record<string, any> = {};
      if (b !== '(') o.b = b;
      if (e !== ')') o.e = e;
      if (s != null && s !== '|') o.s = s;
      return S('d', args.map((x) => A(x)), o);
    },
    par: (...parts: Part[]) => S('d', [A(...parts)]),
    fn: (name: Part, e: Part) => S('func', [typeof name === 'string' ? up(name) : A(name), A(e)]),
    acc: (chr: string, e: Part) => S('acc', [A(e)], chr === '\u0302' ? null : { chr }),
    bar: (pos: string, e: Part) => S('bar', [A(e)], pos === 'top' ? { pos } : null),
    grp: (chr: string, pos: string, e: Part) => S('groupChr', [A(e)], { chr, pos }),
    low: (e: Part, lim: Part) => S('limLow', [A(e), A(lim)]),
    upp: (e: Part, lim: Part) => S('limUpp', [A(e), A(lim)]),
    boxed: (e: Part) => S('borderBox', [A(e)]),
    arr: (rows: Part[]) => S('eqArr', rows.map((r) => A(r))),
    mat: (c: number, cells: Part[]) => S('m', cells.map((x) => A(x)), { c }),
  };
  const { fr, sup, sub, nary, d, par, fn, sqrt } = B;
  const half = () => fr('1', '2');

  /** Word's built-in equations (Insert › Equation): inserted as display equations. */
  const BUILT_IN: { id: string; name: { ar: string; en: string; de: string }; eq: () => EqArg }[] = [
    { id: 'area', name: { ar: 'مساحة الدائرة', en: 'Area of Circle', de: 'Kreisfläche' }, eq: () => A('A=π', sup('r', '2')) },
    { id: 'binomial', name: { ar: 'نظرية ذات الحدين', en: 'Binomial Theorem', de: 'Binomischer Lehrsatz' },
      eq: () => A(sup(par('x+a'), 'n'), '=', nary('∑', 'k=0', 'n', A(d('(', ')', [fr('n', 'k', 'noBar')]), sup('x', 'k'), sup('a', 'n−k')), 'undOvr')) },
    { id: 'sum', name: { ar: 'مفكوك مجموع', en: 'Expansion of a Sum', de: 'Erweiterung einer Summe' },
      eq: () => A(sup(par('1+x'), 'n'), '=1+', fr('nx', '1!'), '+', fr(A('n', par('n−1'), sup('x', '2')), '2!'), '+⋯') },
    { id: 'fourier', name: { ar: 'متسلسلة فورييه', en: 'Fourier Series', de: 'Fourier-Reihe' },
      eq: () => A('f', par('x'), '=', sub('a', '0'), '+', nary('∑', 'n=1', '∞', par(sub('a', 'n'), fn('cos', fr('nπx', 'L')), '+', sub('b', 'n'), fn('sin', fr('nπx', 'L'))), 'undOvr')) },
    { id: 'pythagoras', name: { ar: 'نظرية فيثاغورس', en: 'Pythagorean Theorem', de: 'Satz des Pythagoras' }, eq: () => A(sup('a', '2'), '+', sup('b', '2'), '=', sup('c', '2')) },
    { id: 'quadratic', name: { ar: 'الصيغة التربيعية', en: 'Quadratic Formula', de: 'Quadratische Formel' },
      eq: () => A('x=', fr(A('−b±', sqrt(A(sup('b', '2'), '−4ac'))), '2a')) },
    { id: 'taylor', name: { ar: 'مفكوك تايلور', en: 'Taylor Expansion', de: 'Taylor-Erweiterung' },
      eq: () => A(sup('e', 'x'), '=1+', fr('x', '1!'), '+', fr(sup('x', '2'), '2!'), '+', fr(sup('x', '3'), '3!'), '+⋯,\u2003−∞<x<∞') },
    { id: 'trig1', name: { ar: 'متطابقة مثلثية 1', en: 'Trig Identity 1', de: 'Trigonometrische Identität 1' },
      eq: () => A(fn('sin', 'α'), '±', fn('sin', 'β'), '=2', fn('sin', A(half(), par('α±β'))), fn('cos', A(half(), par('α∓β')))) },
    { id: 'trig2', name: { ar: 'متطابقة مثلثية 2', en: 'Trig Identity 2', de: 'Trigonometrische Identität 2' },
      eq: () => A(fn('cos', 'α'), '+', fn('cos', 'β'), '=2', fn('cos', A(half(), par('α+β'))), fn('cos', A(half(), par('α−β')))) },
  ];

  export const eqData = { B, BUILT_IN };
}

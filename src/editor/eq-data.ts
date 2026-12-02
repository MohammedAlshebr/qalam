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

  /* ---------------- the Structures of the Equation tab ---------------- */
  type Name = { ar: string; en: string; de: string };
  const N = (ar: string, en: string, de: string): Name => ({ ar, en, de });
  /** One template of a gallery. */
  export interface EqTemplate { id: string; name: Name; eq: () => EqArg }
  const T = (id: string, name: Name, eq: () => EqArg): EqTemplate => ({ id, name, eq });
  const { subsup, pre, root, acc, bar, grp, low, upp, boxed, arr, mat } = B;
  const cells = (n: number, f?: (i: number) => Part) => Array.from({ length: n }, (x, i) => (f ? f(i) : P()));
  const fname = (name: string, script?: Part) => (script == null ? up(name) : A(sup(up(name), script)));

  /** An integral and its two kinds of limits. */
  const integrals = (id: string, chr: string, [ar, en, de]: string[]) => [
    T(id, N(ar, en, de), () => A(nary(chr, null, null, P(), 'subSup'))),
    T(id + 'L', N(ar + ' بحدود', en + ' with Limits', de + ' mit Grenzen'), () => A(nary(chr, P(), P(), P(), 'subSup'))),
    T(id + 'S', N(ar + ' بحدود مكدسة', en + ' with Stacked Limits', de + ' mit gestapelten Grenzen'), () => A(nary(chr, P(), P(), P(), 'undOvr'))),
  ];
  /** A large operator alone, with limits above and below or beside it, and with a lower limit only. */
  const operators = (id: string, chr: string, [ar, en, de]: string[]) => [
    T(id, N(ar, en, de), () => A(nary(chr, null, null, P(), 'undOvr'))),
    T(id + 'L', N(ar + ' بحدود', en + ' with Limits', de + ' mit Grenzen'), () => A(nary(chr, P(), P(), P(), 'undOvr'))),
    T(id + 'LS', N(ar + ' بحدود منخفضة ومرتفعة', en + ' with Subscript/Superscript Limits', de + ' mit tief- und hochgestellten Grenzen'), () => A(nary(chr, P(), P(), P(), 'subSup'))),
    T(id + 'B', N(ar + ' بحد سفلي', en + ' with Lower Limit', de + ' mit unterer Grenze'), () => A(nary(chr, P(), null, P(), 'undOvr'))),
    T(id + 'BS', N(ar + ' بحد سفلي منخفض', en + ' with Subscript Lower Limit', de + ' mit tiefgestellter unterer Grenze'), () => A(nary(chr, P(), null, P(), 'subSup'))),
  ];
  const BRACKETS: [string, string, string, Name][] = [
    ['Paren', '(', ')', N('أقواس', 'Parentheses', 'Runde Klammern')], ['Square', '[', ']', N('أقواس مربعة', 'Brackets', 'Eckige Klammern')],
    ['Brace', '{', '}', N('أقواس متعرجة', 'Braces', 'Geschweifte Klammern')], ['Angle', '⟨', '⟩', N('أقواس زاوية', 'Angle Brackets', 'Spitze Klammern')],
    ['Floor', '⌊', '⌋', N('أرضية', 'Floor', 'Abrundungsklammern')], ['Ceil', '⌈', '⌉', N('سقف', 'Ceiling', 'Aufrundungsklammern')],
    ['Bars', '|', '|', N('أشرطة رأسية مفردة', 'Single Vertical Bars', 'Einfache senkrechte Striche')], ['Norm', '‖', '‖', N('أشرطة رأسية مزدوجة', 'Double Vertical Bars', 'Doppelte senkrechte Striche')],
    ['WhiteSq', '⟦', '⟧', N('أقواس مربعة مزدوجة', 'Double Square Brackets', 'Doppelte eckige Klammern')],
  ];
  const ARROWS: [string, string, Name][] = [['L', '←', N('سهم لليسار', 'Leftwards Arrow', 'Pfeil nach links')], ['R', '→', N('سهم لليمين', 'Rightwards Arrow', 'Pfeil nach rechts')],
    ['LL', '⇐', N('سهم مزدوج لليسار', 'Leftwards Double Arrow', 'Doppelpfeil nach links')], ['RR', '⇒', N('سهم مزدوج لليمين', 'Rightwards Double Arrow', 'Doppelpfeil nach rechts')],
    ['LR', '↔', N('سهم ثنائي الاتجاه', 'Left Right Arrow', 'Pfeil nach links und rechts')], ['LLRR', '⇔', N('سهم مزدوج ثنائي الاتجاه', 'Left Right Double Arrow', 'Doppelpfeil nach links und rechts')]];
  const FUNCS: [string, Name][] = [['sin', N('الجيب', 'Sine', 'Sinus')], ['cos', N('جيب التمام', 'Cosine', 'Kosinus')], ['tan', N('الظل', 'Tangent', 'Tangens')],
    ['csc', N('قاطع التمام', 'Cosecant', 'Kosekans')], ['sec', N('القاطع', 'Secant', 'Sekans')], ['cot', N('ظل التمام', 'Cotangent', 'Kotangens')]];
  const fnName = (n: Name, [ar, en, de]: string[]) => N(`دالة ${n.ar}${ar}`, `${en}${n.en} Function`, `${de}${n.de}funktion`);

  const STRUCTS: { id: string; sections: { name: Name; items: EqTemplate[] }[] }[] = [
    { id: 'fraction', sections: [
      { name: N('كسر', 'Fraction', 'Bruch'), items: [
        T('frStacked', N('كسر مكدّس', 'Stacked Fraction', 'Gestapelter Bruch'), () => A(fr(P(), P()))),
        T('frSkewed', N('كسر مائل', 'Skewed Fraction', 'Schräger Bruch'), () => A(fr(P(), P(), 'skw'))),
        T('frLinear', N('كسر خطي', 'Linear Fraction', 'Linearer Bruch'), () => A(fr(P(), P(), 'lin'))),
      ] },
      { name: N('كسور شائعة', 'Common Fractions', 'Häufig verwendete Brüche'), items: [
        T('frDydx', N('تفاضل', 'Differential', 'Differenzial'), () => A(fr('dy', 'dx'))),
        T('frDelta', N('دلتا y على دلتا x', 'Delta y over delta x', 'Delta y durch Delta x'), () => A(fr('Δy', 'Δx'))),
        T('frPartial', N('تفاضل جزئي', 'Partial Differential', 'Partielles Differenzial'), () => A(fr('∂y', '∂x'))),
        T('frSmallDelta', N('دلتا y على دلتا x (صغيرتان)', 'Small delta y over small delta x', 'Kleines Delta y durch kleines Delta x'), () => A(fr('δy', 'δx'))),
        T('frPi2', N('باي على 2', 'Pi Over 2', 'Pi durch 2'), () => A(fr('π', '2'))),
      ] },
    ] },
    { id: 'script', sections: [
      { name: N('المرتفع والمنخفض', 'Subscripts and Superscripts', 'Tief- und Hochgestellt'), items: [
        T('scSup', N('مرتفع', 'Superscript', 'Hochgestellt'), () => A(sup(P(), P()))),
        T('scSub', N('منخفض', 'Subscript', 'Tiefgestellt'), () => A(sub(P(), P()))),
        T('scSubSup', N('منخفض ومرتفع', 'Subscript-Superscript', 'Tiefgestellt-Hochgestellt'), () => A(subsup(P(), P(), P()))),
        T('scPre', N('منخفض ومرتفع على اليسار', 'Left Subscript-Superscript', 'Links tiefgestellt-hochgestellt'), () => A(pre(P(), P(), P()))),
      ] },
      { name: N('المرتفع والمنخفض الشائعان', 'Common Subscripts and Superscripts', 'Häufig verwendete Tief- und Hochstellungen'), items: [
        T('scXy2', N('منخفض ومرتفع', 'Subscript-Superscript', 'Tiefgestellt-Hochgestellt'), () => A(subsup('x', 'y', '2'))),
        T('scEiwt', N('e أُس سالب i أوميغا t', 'e to the minus i omega t', 'e hoch minus i Omega t'), () => A(sup('e', '−iωt'))),
        T('scX2', N('x تربيع', 'x squared', 'x zum Quadrat'), () => A(sup('x', '2'))),
        T('scY1n', N('منخفض ومرتفع على اليسار', 'Left Subscript-Superscript', 'Links tiefgestellt-hochgestellt'), () => A(pre('1', 'n', 'Y'))),
      ] },
    ] },
    { id: 'radical', sections: [
      { name: N('جذور', 'Radicals', 'Wurzeln'), items: [
        T('rdSqrt', N('جذر تربيعي', 'Square Root', 'Quadratwurzel'), () => A(sqrt(P()))),
        T('rdDeg', N('جذر بدرجة', 'Radical with Degree', 'Wurzel mit Grad'), () => A(root(P(), P()))),
        T('rdSqrt2', N('جذر تربيعي بدرجة', 'Square Root with Degree', 'Quadratwurzel mit Grad'), () => A(root('2', P()))),
        T('rdCube', N('جذر تكعيبي', 'Cube Root', 'Kubikwurzel'), () => A(root('3', P()))),
      ] },
      { name: N('جذور شائعة', 'Common Radicals', 'Häufig verwendete Wurzeln'), items: [
        T('rdQuad', N('الصيغة التربيعية', 'Quadratic Formula', 'Quadratische Formel'), () => A(fr(A('−b±', sqrt(A(sup('b', '2'), '−4ac'))), '2a'))),
        T('rdHyp', N('جذر a تربيع زائد b تربيع', 'Square root of a squared plus b squared', 'Quadratwurzel aus a Quadrat plus b Quadrat'), () => A(sqrt(A(sup('a', '2'), '+', sup('b', '2'))))),
      ] },
    ] },
    { id: 'integral', sections: [
      { name: N('تكاملات', 'Integrals', 'Integrale'), items: [
        ...integrals('inInt', '∫', ['تكامل', 'Integral', 'Integral']), ...integrals('inDouble', '∬', ['تكامل مزدوج', 'Double Integral', 'Doppelintegral']),
        ...integrals('inTriple', '∭', ['تكامل ثلاثي', 'Triple Integral', 'Dreifachintegral']),
      ] },
      { name: N('تكاملات محيطية', 'Contour Integrals', 'Kurvenintegrale'), items: [
        ...integrals('inContour', '∮', ['تكامل محيطي', 'Contour Integral', 'Kurvenintegral']), ...integrals('inSurface', '∯', ['تكامل سطحي', 'Surface Integral', 'Oberflächenintegral']),
        ...integrals('inVolume', '∰', ['تكامل حجمي', 'Volume Integral', 'Volumenintegral']),
      ] },
      { name: N('تفاضلات', 'Differentials', 'Differenziale'), items: [
        T('inDx', N('التفاضل x', 'Differential x', 'Differenzial x'), () => A(up('d'), 'x')),
        T('inDy', N('التفاضل y', 'Differential y', 'Differenzial y'), () => A(up('d'), 'y')),
        T('inDtheta', N('التفاضل ثيتا', 'Differential theta', 'Differenzial Theta'), () => A(up('d'), 'θ')),
      ] },
    ] },
    { id: 'largeOp', sections: [
      { name: N('مجاميع', 'Summations', 'Summen'), items: operators('opSum', '∑', ['مجموع', 'Summation', 'Summe']) },
      { name: N('جداءات وجداءات مرافقة', 'Products and Coproducts', 'Produkte und Koprodukte'), items: [
        ...operators('opProd', '∏', ['جداء', 'Product', 'Produkt']), ...operators('opCoprod', '∐', ['جداء مرافق', 'Co-Product', 'Koprodukt'])] },
      { name: N('اتحادات وتقاطعات', 'Unions and Intersections', 'Vereinigungen und Schnittmengen'), items: [
        ...operators('opUnion', '⋃', ['اتحاد', 'Union', 'Vereinigung']), ...operators('opInter', '⋂', ['تقاطع', 'Intersection', 'Schnittmenge'])] },
      { name: N('عوامل كبيرة أخرى', 'Other Large Operators', 'Andere große Operatoren'), items: [
        ...operators('opOr', '⋁', ['أو منطقية', 'Logical Or', 'Logisches ODER']), ...operators('opAnd', '⋀', ['و منطقية', 'Logical And', 'Logisches UND']),
        ...operators('opOdot', '⨀', ['عامل نقطة في دائرة', 'Circled Dot Operator', 'Punktoperator im Kreis']), ...operators('opOplus', '⨁', ['عامل جمع في دائرة', 'Circled Plus Operator', 'Plusoperator im Kreis']),
        ...operators('opOtimes', '⨂', ['عامل ضرب في دائرة', 'Circled Times Operator', 'Maloperator im Kreis']), ...operators('opUplus', '⨄', ['اتحاد متعدد', 'Multiset Union', 'Multimengenvereinigung']),
        ...operators('opSqcup', '⨆', ['اتحاد مربع', 'Square Union', 'Quadratische Vereinigung'])] },
      { name: N('عوامل كبيرة شائعة', 'Common Large Operators', 'Häufig verwendete große Operatoren'), items: [
        T('opSumBinom', N('مجموع', 'Summation', 'Summe'), () => A(nary('∑', 'k', null, A(d('(', ')', [fr('n', 'k', 'noBar')])), 'undOvr'))),
        T('opSum0n', N('مجموع', 'Summation', 'Summe'), () => A(nary('∑', 'i=0', 'n', P(), 'undOvr'))),
        T('opSumIJ', N('مجموع', 'Summation', 'Summe'), () => A(nary('∑', A(arr(['0≤i≤m', '0<j<n'])), null, A('P', d('(', ')', ['i,j'])), 'undOvr'))),
        T('opProdK', N('جداء', 'Product', 'Produkt'), () => A(nary('∏', 'k=1', 'n', sub('A', 'k'), 'undOvr'))),
        T('opUnionN', N('اتحاد', 'Union', 'Vereinigung'), () => A(nary('⋃', 'n=1', 'm', A(d('(', ')', [A(sub('X', 'n'), '∩', sub('Y', 'n'))])), 'undOvr'))),
      ] },
    ] },
    { id: 'bracket', sections: [
      { name: N('أقواس', 'Brackets', 'Klammern'), items: [
        ...BRACKETS.slice(0, 8).map(([id, b, e, n]) => T('bk' + id, n, () => A(d(b, e, [P()])))),
        T('bkSqOpen', N('أقواس مربعة', 'Brackets', 'Eckige Klammern'), () => A(d('[', '[', [P()]))),
        T('bkSqClose', N('أقواس مربعة', 'Brackets', 'Eckige Klammern'), () => A(d(']', ']', [P()]))),
        T('bkSqOut', N('أقواس مربعة', 'Brackets', 'Eckige Klammern'), () => A(d(']', '[', [P()]))),
        T('bkWhiteSq', BRACKETS[8][3], () => A(d('⟦', '⟧', [P()]))),
      ] },
      { name: N('أقواس بفواصل', 'Brackets with Separators', 'Klammern mit Trennzeichen'), items: [
        T('bkParenSep', N('أقواس بفاصل', 'Parentheses with Separator', 'Runde Klammern mit Trennzeichen'), () => A(d('(', ')', [P(), P()]))),
        T('bkBraceSep', N('أقواس متعرجة بفاصل', 'Braces with Separator', 'Geschweifte Klammern mit Trennzeichen'), () => A(d('{', '}', [P(), P()]))),
        T('bkAngleSep', N('أقواس زاوية بفاصل', 'Angle Brackets with Separator', 'Spitze Klammern mit Trennzeichen'), () => A(d('⟨', '⟩', [P(), P()]))),
        T('bkAngleSep2', N('أقواس زاوية بفاصلين', 'Angle Brackets with Two Separators', 'Spitze Klammern mit zwei Trennzeichen'), () => A(d('⟨', '⟩', [P(), P(), P()]))),
      ] },
      { name: N('أقواس مفردة', 'Single Brackets', 'Einzelne Klammern'), items: BRACKETS.flatMap(([id, b, e, n]) => [
        T('bk1' + id, N(n.ar + ' (يسرى فقط)', 'Single ' + n.en + ' (Left)', n.de + ' (nur links)'), () => A(d(b, '', [P()]))),
        T('bk2' + id, N(n.ar + ' (يمنى فقط)', 'Single ' + n.en + ' (Right)', n.de + ' (nur rechts)'), () => A(d('', e, [P()]))),
      ]) },
      { name: N('حالات وأكوام', 'Cases and Stacks', 'Fälle und Stapel'), items: [
        T('bkCases2', N('حالات (شرطان)', 'Cases (Two Conditions)', 'Fälle (zwei Bedingungen)'), () => A(d('{', '', [A(arr([P(), P()]))]))),
        T('bkCases3', N('حالات (ثلاثة شروط)', 'Cases (Three Conditions)', 'Fälle (drei Bedingungen)'), () => A(d('{', '', [A(arr([P(), P(), P()]))]))),
        T('bkStack', N('كائن مكدّس', 'Stack Object', 'Stapelobjekt'), () => A(fr(P(), P(), 'noBar'))),
        T('bkStackParen', N('كائن مكدّس بين أقواس', 'Stack Object in Parentheses', 'Stapelobjekt in runden Klammern'), () => A(d('(', ')', [A(fr(P(), P(), 'noBar'))]))),
      ] },
      { name: N('أقواس شائعة', 'Common Brackets', 'Häufig verwendete Klammern'), items: [
        T('bkCasesEx', N('مثال على الحالات', 'Cases Example', 'Beispiel für Fälle'), () => A('f', par('x'), '=', d('{', '', [A(arr([A('−x,', '&', 'x<0'), A('x,', '&', 'x≥0')]))]))),
        T('bkBinom', N('معامل ذات الحدين', 'Binomial Coefficient', 'Binomialkoeffizient'), () => A(d('(', ')', [A(fr('n', 'k', 'noBar'))]))),
        T('bkBinomAngle', N('معامل ذات الحدين بين أقواس زاوية', 'Binomial Coefficient in Angle Brackets', 'Binomialkoeffizient in spitzen Klammern'), () => A(d('⟨', '⟩', [A(fr('n', 'k', 'noBar'))]))),
      ] },
    ] },
    { id: 'function', sections: [
      { name: N('دوال مثلثية', 'Trigonometric Functions', 'Trigonometrische Funktionen'), items: FUNCS.map(([f, n]) => T('fn' + f, fnName(n, ['', '', '']), () => A(fn(f, P())))) },
      { name: N('دوال عكسية', 'Inverse Functions', 'Umkehrfunktionen'), items: FUNCS.map(([f, n]) => T('fnInv' + f, fnName(n, [' العكسية', 'Inverse ', 'Umkehr-']), () => A(fn(fname(f, '−1'), P())))) },
      { name: N('دوال زائدية', 'Hyperbolic Functions', 'Hyperbolische Funktionen'), items: FUNCS.map(([f, n]) => T('fnH' + f, fnName(n, [' الزائدية', 'Hyperbolic ', 'Hyperbel-']), () => A(fn(f + 'h', P())))) },
      { name: N('دوال زائدية عكسية', 'Inverse Hyperbolic Functions', 'Inverse hyperbolische Funktionen'), items: FUNCS.map(([f, n]) => T('fnInvH' + f, fnName(n, [' الزائدية العكسية', 'Inverse Hyperbolic ', 'Umkehr-Hyperbel-']), () => A(fn(fname(f + 'h', '−1'), P())))) },
      { name: N('دوال شائعة', 'Common Functions', 'Häufig verwendete Funktionen'), items: [
        T('fnSinTheta', N('دالة الجيب', 'Sine theta', 'Sinus Theta'), () => A(fn('sin', 'θ'))),
        T('fnCos2x', N('دالة جيب التمام', 'Cosine 2x', 'Kosinus 2x'), () => A(fn('cos', '2x'))),
        T('fnTanFormula', N('صيغة الظل', 'Tangent formula', 'Tangensformel'), () => A(fn('tan', 'θ'), '=', fr(A(fn('sin', 'θ')), A(fn('cos', 'θ'))))),
      ] },
    ] },
    { id: 'accent', sections: [
      { name: N('علامات', 'Accents', 'Akzente'), items: [
        T('acDot', N('نقطة', 'Dot', 'Punkt'), () => A(acc('̇', P()))),
        T('acDdot', N('نقطتان', 'Double Dot', 'Doppelpunkt'), () => A(acc('̈', P()))),
        T('acTdot', N('ثلاث نقاط', 'Triple Dot', 'Dreifachpunkt'), () => A(acc('⃛', P()))),
        T('acHat', N('قبعة', 'Hat', 'Zirkumflex'), () => A(acc('̂', P()))),
        T('acCheck', N('علامة إقرار', 'Check', 'Hatschek'), () => A(acc('̌', P()))),
        T('acAcute', N('علامة حادة', 'Acute', 'Akut'), () => A(acc('́', P()))),
        T('acGrave', N('علامة منخفضة', 'Grave', 'Gravis'), () => A(acc('̀', P()))),
        T('acBreve', N('قوس قصر', 'Breve', 'Brevis'), () => A(acc('̆', P()))),
        T('acTilde', N('مدّة', 'Tilde', 'Tilde'), () => A(acc('̃', P()))),
        T('acBar', N('شريط', 'Bar', 'Strich'), () => A(acc('̅', P()))),
        T('acDbar', N('شريط مزدوج', 'Double Bar', 'Doppelstrich'), () => A(acc('̿', P()))),
        T('acOverbrace', N('قوس متعرج علوي', 'Overbrace', 'Geschweifte Klammer oben'), () => A(grp('⏞', 'top', P()))),
        T('acUnderbrace', N('قوس متعرج سفلي', 'Underbrace', 'Geschweifte Klammer unten'), () => A(grp('⏟', 'bot', P()))),
        T('acOverbraceT', N('قوس متعرج علوي مع نص', 'Overbrace with Text', 'Geschweifte Klammer oben mit Text'), () => A(upp(A(grp('⏞', 'top', P())), P()))),
        T('acUnderbraceT', N('قوس متعرج سفلي مع نص', 'Underbrace with Text', 'Geschweifte Klammer unten mit Text'), () => A(low(A(grp('⏟', 'bot', P())), P()))),
        T('acLarrow', N('سهم لليسار في الأعلى', 'Leftwards Arrow Above', 'Pfeil nach links darüber'), () => A(acc('⃖', P()))),
        T('acRarrow', N('سهم لليمين في الأعلى', 'Rightwards Arrow Above', 'Pfeil nach rechts darüber'), () => A(acc('⃗', P()))),
        T('acLRarrow', N('سهم ثنائي الاتجاه في الأعلى', 'Left Right Arrow Above', 'Pfeil nach links und rechts darüber'), () => A(acc('⃡', P()))),
        T('acLharpoon', N('رمح لليسار في الأعلى', 'Leftwards Harpoon Above', 'Harpune nach links darüber'), () => A(acc('⃐', P()))),
        T('acRharpoon', N('رمح لليمين في الأعلى', 'Rightwards Harpoon Above', 'Harpune nach rechts darüber'), () => A(acc('⃑', P()))),
      ] },
      { name: N('صيغ داخل مربع', 'Boxed Formulas', 'Formeln im Kasten'), items: [
        T('acBoxed', N('صيغة داخل مربع (فارغة)', 'Boxed Formula (Empty)', 'Formel im Kasten (leer)'), () => A(boxed(P()))),
        T('acBoxedEx', N('صيغة داخل مربع', 'Boxed Formula', 'Formel im Kasten'), () => A(boxed(A(sup('a', '2'), '=', sup('b', '2'), '+', sup('c', '2'))))),
      ] },
      { name: N('شريط علوي وسفلي', 'Overbars and Underbars', 'Über- und Unterstriche'), items: [
        T('acOverbar', N('شريط علوي', 'Overbar', 'Überstrich'), () => A(bar('top', P()))),
        T('acUnderbar', N('شريط سفلي', 'Underbar', 'Unterstrich'), () => A(bar('bot', P()))),
      ] },
      { name: N('علامات شائعة', 'Common Accent Objects', 'Häufig verwendete Akzentobjekte'), items: [
        T('acVecA', N('المتجه A', 'Vector A', 'Vektor A'), () => A(acc('⃗', 'A'))),
        T('acVecAB', N('المتجه AB', 'Vector AB', 'Vektor AB'), () => A(acc('⃗', 'AB'))),
        T('acXorBar', N('شريط علوي', 'Overbar', 'Überstrich'), () => A(bar('top', 'x⊕y'))),
      ] },
    ] },
    { id: 'limitLog', sections: [
      { name: N('دوال', 'Functions', 'Funktionen'), items: [
        T('lgLogN', N('لوغاريتم للأساس n', 'Logarithm to Base n', 'Logarithmus zur Basis n'), () => A(fn(A(sub(up('log'), P())), P()))),
        T('lgLog', N('لوغاريتم', 'Logarithm', 'Logarithmus'), () => A(fn('log', P()))),
        T('lgLim', N('نهاية', 'Limit', 'Grenzwert'), () => A(fn(A(low(up('lim'), P())), P()))),
        T('lgMin', N('القيمة الصغرى', 'Minimum', 'Minimum'), () => A(fn(A(low(up('min'), P())), P()))),
        T('lgMax', N('القيمة العظمى', 'Maximum', 'Maximum'), () => A(fn(A(low(up('max'), P())), P()))),
        T('lgLn', N('لوغاريتم طبيعي', 'Natural Logarithm', 'Natürlicher Logarithmus'), () => A(fn('ln', P()))),
      ] },
      { name: N('دوال شائعة', 'Common Functions', 'Häufig verwendete Funktionen'), items: [
        T('lgLimEx', N('مثال على النهاية', 'Limit Example', 'Grenzwertbeispiel'), () => A(fn(A(low(up('lim'), 'n→∞')), A(sup(par(A('1+', fr('1', 'n'))), 'n'))))),
        T('lgMaxEx', N('مثال على القيمة العظمى', 'Maximum Example', 'Maximumbeispiel'), () => A(fn(A(low(up('max'), '0≤x≤1')), A('x', sup('e', A('−', sup('x', '2'))))))),
      ] },
    ] },
    { id: 'operator', sections: [
      { name: N('عوامل أساسية', 'Basic Operators', 'Grundlegende Operatoren'), items: [
        T('orColonEq', N('نقطتان ويساوي', 'Colon Equal', 'Doppelpunkt gleich'), () => A('≔')),
        T('orEqEq', N('يساوي يساوي', 'Equal Equal', 'Gleich gleich'), () => A('==')),
        T('orPlusEq', N('زائد يساوي', 'Plus Equal', 'Plus gleich'), () => A('+=')),
        T('orMinusEq', N('ناقص يساوي', 'Minus Equal', 'Minus gleich'), () => A('−=')),
        T('orDefEq', N('يساوي بالتعريف', 'Equal by Definition', 'Gleich per Definition'), () => A('≝')),
        T('orMeasured', N('يُقاس بـ', 'Measured By', 'Gemessen durch'), () => A('≞')),
        T('orDeltaEq', N('دلتا يساوي', 'Delta Equal To', 'Delta gleich'), () => A('≜')),
      ] },
      { name: N('تراكيب العوامل', 'Operator Structures', 'Operatorstrukturen'), items: ARROWS.flatMap(([id, chr, n]) => [
        T('orBelow' + id, N(n.ar + ' في الأسفل', n.en + ' Below', n.de + ' darunter'), () => A(grp(chr, 'bot', P()))),
        T('orAbove' + id, N(n.ar + ' في الأعلى', n.en + ' Above', n.de + ' darüber'), () => A(grp(chr, 'top', P()))),
      ]) },
      { name: N('تراكيب عوامل شائعة', 'Common Operator Structures', 'Häufig verwendete Operatorstrukturen'), items: [
        T('orYields', N('ينتج مع دلتا', 'Yields with Delta', 'Ergibt mit Delta'), () => A(grp('→', 'bot', 'Δ'))),
        T('orDef', N('يساوي بالتعريف', 'Equal by Definition', 'Gleich per Definition'), () => A(upp('=', up('def')))),
      ] },
    ] },
    { id: 'matrix', sections: [
      { name: N('مصفوفات فارغة', 'Empty Matrices', 'Leere Matrizen'), items: [[1, 2], [2, 1], [1, 3], [3, 1], [2, 2], [2, 3], [3, 2], [3, 3]].map(([r, c]) =>
        T(`mt${r}x${c}`, N(`مصفوفة فارغة ${r}×${c}`, `${r}×${c} Empty Matrix`, `Leere ${r}×${c}-Matrix`), () => A(mat(c, cells(r * c))))) },
      { name: N('نقاط', 'Dots', 'Punkte'), items: [
        T('mtDotsMid', N('نقاط في المنتصف', 'Midline Dots', 'Punkte auf Mittellinie'), () => A('⋯')),
        T('mtDotsBase', N('نقاط على خط الأساس', 'Baseline Dots', 'Punkte auf Grundlinie'), () => A('…')),
        T('mtDotsVert', N('نقاط رأسية', 'Vertical Dots', 'Vertikale Punkte'), () => A('⋮')),
        T('mtDotsDiag', N('نقاط قطرية', 'Diagonal Dots', 'Diagonale Punkte'), () => A('⋱')),
      ] },
      { name: N('مصفوفات الوحدة', 'Identity Matrices', 'Einheitsmatrizen'), items: [
        T('mtId2', N('مصفوفة الوحدة 2×2', '2×2 Identity Matrix', '2×2-Einheitsmatrix'), () => A(mat(2, ['1', '0', '0', '1']))),
        T('mtId3', N('مصفوفة الوحدة 3×3', '3×3 Identity Matrix', '3×3-Einheitsmatrix'), () => A(mat(3, cells(9, (i) => (i % 4 ? '0' : '1'))))),
      ] },
      { name: N('مصفوفات بين أقواس', 'Matrices with Brackets', 'Matrizen mit Klammern'), items: [
        T('mtParen', N('مصفوفة فارغة بين أقواس', 'Empty Matrix with Parentheses', 'Leere Matrix mit runden Klammern'), () => A(d('(', ')', [A(mat(2, cells(4)))]))),
        T('mtSquare', N('مصفوفة فارغة بين أقواس مربعة', 'Empty Matrix with Brackets', 'Leere Matrix mit eckigen Klammern'), () => A(d('[', ']', [A(mat(2, cells(4)))]))),
        T('mtBars', N('مصفوفة فارغة بين أشرطة', 'Empty Matrix with Bars', 'Leere Matrix mit Strichen'), () => A(d('|', '|', [A(mat(2, cells(4)))]))),
        T('mtNorm', N('مصفوفة فارغة بين أشرطة مزدوجة', 'Empty Matrix with Double Bars', 'Leere Matrix mit doppelten Strichen'), () => A(d('‖', '‖', [A(mat(2, cells(4)))]))),
        T('mtDotsParen', N('مصفوفة بنقاط بين أقواس', 'Matrix with Dots in Parentheses', 'Matrix mit Punkten in runden Klammern'), () => A(d('(', ')', [A(mat(3, [P(), '⋯', P(), '⋮', '⋱', '⋮', P(), '⋯', P()]))]))),
        T('mtDotsSquare', N('مصفوفة بنقاط بين أقواس مربعة', 'Matrix with Dots in Brackets', 'Matrix mit Punkten in eckigen Klammern'), () => A(d('[', ']', [A(mat(3, [P(), '⋯', P(), '⋮', '⋱', '⋮', P(), '⋯', P()]))]))),
      ] },
    ] },
  ];

  /* ---------------- the Symbols of the Equation tab ---------------- */
  /** Letters of the mathematical alphabets (script, fraktur, double-struck), with those Unicode keeps elsewhere. */
  const alphabet = (base: number, holes: Record<string, string>) => Array.from({ length: 26 }, (x, k) => holes[String.fromCharCode(65 + k)] || String.fromCodePoint(base + k)).join('')
    + Array.from({ length: 26 }, (x, k) => holes[String.fromCharCode(97 + k)] || String.fromCodePoint(base + 26 + k)).join('');
  const SYMBOLS: { id: string; name: Name; chars: string }[] = [
    { id: 'basic', name: N('الرياضيات الأساسية', 'Basic Math', 'Grundlegende Mathematik'), chars: '±∞=≠∼×÷!∝<≪>≫≤≥∓≅≈≡∀∁∂√∛∜∪∩∅%°℉℃∆∇∃∄∈∋←↑→↓↔∴+−¬αβγδεϵθϑμπρστφω∗∙⋮⋯⋰⋱ℵℶ∎' },
    { id: 'greek', name: N('الأحرف اليونانية', 'Greek Letters', 'Griechische Buchstaben'), chars: 'αβγδεϵζηθϑικλμνξοπϖρϱσςτυφϕχψωΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ' },
    { id: 'letterlike', name: N('رموز شبيهة بالأحرف', 'Letter-Like Symbols', 'Buchstabenähnliche Symbole'), chars: '∀∁ℂ∂ðℇϝℲℊℋℌℍℎℏıℑȷℒℓℕ℘ℙℚℛℜℝℤΩ℧ℨKÅℬℭℯℰℱℳℴℵℶℷℸ' },
    { id: 'operators', name: N('عوامل التشغيل', 'Operators', 'Operatoren'), chars: '+−÷×±∓∝∕∗∘∙√∛∜⋅∪∩⊎⊓⊔∧∨=≠<>≤≥≮≰≯≱≡∼≃≈≅≢≄≉≇≪≫∈∋∉⊂⊃⊆⊇≺≻≼≽⊏⊐⊑⊒∥⊥⊢⊣⋈≍∑∫∏∐∬∭∮∯∰∱∲∳⋀⋁⋂⋃⨀⨁⨂⨄⨆∔∸∖⋒⋓⊟⊠⊡⊞⋇⋉⋊⋋⋌⋏⋎⊝⊺⊕⊖⊗⊘⊙⊛⊚†‡⋆⋄≀△∴∵⋘⋙≦≧≲≳⋖⋗≶⋚≷⋛≑≒≓∽≊⋍⋞⋟≾≿⋜⋝⊲⊳⊴⊵⊨⊩⊪⋐⋑⊸∣∦≏≎≐≗≜≝≞≔≕' },
    { id: 'arrows', name: N('الأسهم', 'Arrows', 'Pfeile'), chars: '←→↑↓↔↕⇐⇒⇑⇓⇔⇕⟵⟶⟷⟸⟹⟺↗↖↘↙↚↛↮⇍⇏⇎⇠⇢↤↦⟻⟼↩↪↼↽⇀⇁↿↾⇃⇂⇋⇌⇇⇉⇈⇊⇆⇄↫↬↢↣↰↱↲↳⇚⇛↞↠↶↷↺↻↭↜↝⇜⇝' },
    { id: 'negated', name: N('العلاقات المنفية', 'Negated Relations', 'Negierte Beziehungen'), chars: '≠≮≯≰≱≢≁≄≉≇≭≨≩⊀⊁⋠⋡∉∌⊄⊅⊈⊉⊊⊋⋢⋣⋦⋧⋨⋩⋪⋫⋬⋭∤∦⊬⊭⊮⊯∄' },
    { id: 'scripts', name: N('الخطوط الرياضية', 'Scripts', 'Skripts'), chars:
      alphabet(0x1D49C, { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' })
      + alphabet(0x1D504, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' })
      + alphabet(0x1D538, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }) },
    { id: 'geometry', name: N('الهندسة', 'Geometry', 'Geometrie'), chars: '∟∠∡∢⊾⊿⋕⊥∤∣∥∦∶∷∴∵∎∼∻≅△▱▭○⌒' },
  ];

  export const eqData = { B, BUILT_IN, STRUCTS, SYMBOLS };
}

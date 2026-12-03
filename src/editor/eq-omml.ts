/* Qalam — equations in Word files: Office Math Markup Language (OMML, m:oMath and m:oMathPara in document.xml).
 * The model (eq-model.ts) follows OMML, so each structure is written as the element Word writes for it, with its
 * properties in the schema's order, and Word's equations are read back into the model: Word opens Qalam's equations as
 * real, editable equations, and Qalam opens Word's (and LibreOffice's) the same way. io/docx.ts calls these. */
namespace App {
  const EM = App.eqModel;
  const isS = EM.isStruct;
  const S = EM.struct;
  const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

  /* ---------------- writing ---------------- */
  const STY: Record<string, string> = { p: 'p', b: 'b', bi: 'bi' };
  /** Characters of one style become one run (m:r): its math style (m:rPr), the text formatting (w:rPr) and the text. */
  function runs(arg: EqArg, wrPr: string): string {
    let out = '', i = 0;
    while (i < arg.length) {
      const a = arg[i];
      if (isS(a)) { out += struct(a, wrPr); i++; continue; }
      let text = '';
      const s = a.s;
      while (i < arg.length && !isS(arg[i]) && (arg[i] as EqChar).s === s) text += (arg[i++] as EqChar).c;
      const mrPr = s === 'n' ? '<m:rPr><m:nor/></m:rPr>' : STY[s] ? `<m:rPr><m:sty m:val="${STY[s]}"/></m:rPr>` : '';
      out += `<m:r>${mrPr}${wrPr}<m:t xml:space="preserve">${esc(text)}</m:t></m:r>`;
    }
    return out;
  }
  const part = (tag: string, arg: EqArg, wrPr: string) => { const x = runs(arg, wrPr); return x ? `<m:${tag}>${x}</m:${tag}>` : `<m:${tag}/>`; };
  const pr = (tag: string, body: string) => (body ? `<m:${tag}>${body}</m:${tag}>` : '');
  const v = (tag: string, val: string) => `<m:${tag} m:val="${esc(val)}"/>`;

  function struct(st: EqStruct, w: string): string {
    const o = st.o || {}, A = st.a, P = (tag: string, i: number) => part(tag, A[i], w);
    switch (st.k) {
      case 'f': return `<m:f>${pr('fPr', o.t && o.t !== 'bar' ? v('type', o.t) : '')}${P('num', 0)}${P('den', 1)}</m:f>`;
      case 'sSup': return `<m:sSup>${P('e', 0)}${P('sup', 1)}</m:sSup>`;
      case 'sSub': return `<m:sSub>${P('e', 0)}${P('sub', 1)}</m:sSub>`;
      case 'sSubSup': return `<m:sSubSup>${P('e', 0)}${P('sub', 1)}${P('sup', 2)}</m:sSubSup>`;
      case 'sPre': return `<m:sPre>${P('sub', 0)}${P('sup', 1)}${P('e', 2)}</m:sPre>`;
      case 'rad': return `<m:rad>${pr('radPr', o.dh ? v('degHide', '1') : '')}${P('deg', 0)}${P('e', 1)}</m:rad>`;
      case 'nary': {
        const chr = o.chr || '∫', ll = o.ll || (EM.isIntegral(chr) ? 'subSup' : 'undOvr');
        const props = (chr !== '∫' ? v('chr', chr) : '') + v('limLoc', ll) + (o.sh ? v('subHide', '1') : '') + (o.ph ? v('supHide', '1') : '');
        return `<m:nary>${pr('naryPr', props)}${P('sub', 0)}${P('sup', 1)}${P('e', 2)}</m:nary>`;
      }
      case 'd': {
        const props = (o.b != null ? v('begChr', o.b) : '') + (o.s != null ? v('sepChr', o.s) : '') + (o.e != null ? v('endChr', o.e) : '');
        return `<m:d>${pr('dPr', props)}${A.map((x) => part('e', x, w)).join('')}</m:d>`;
      }
      case 'func': return `<m:func>${P('fName', 0)}${P('e', 1)}</m:func>`;
      case 'acc': return `<m:acc>${pr('accPr', o.chr && o.chr !== '̂' ? v('chr', o.chr) : '')}${P('e', 0)}</m:acc>`;
      case 'bar': return `<m:bar>${pr('barPr', o.pos === 'top' ? v('pos', 'top') : '')}${P('e', 0)}</m:bar>`;
      case 'groupChr': return `<m:groupChr>${pr('groupChrPr', v('chr', o.chr || '⏟') + (o.pos ? v('pos', o.pos) : '') + (o.vj ? v('vertJc', o.vj) : ''))}${P('e', 0)}</m:groupChr>`;
      case 'limLow': return `<m:limLow>${P('e', 0)}${P('lim', 1)}</m:limLow>`;
      case 'limUpp': return `<m:limUpp>${P('e', 0)}${P('lim', 1)}</m:limUpp>`;
      case 'borderBox': return `<m:borderBox>${P('e', 0)}</m:borderBox>`;
      case 'box': return `<m:box>${P('e', 0)}</m:box>`;
      case 'phant': return `<m:phant>${pr('phantPr', o.show === false ? v('show', '0') : '')}${P('e', 0)}</m:phant>`;
      case 'eqArr': return `<m:eqArr>${A.map((x) => part('e', x, w)).join('')}</m:eqArr>`;
      case 'm': {
        const c = o.c || 1;
        let rows = '';
        for (let r = 0; r * c < A.length; r++) rows += `<m:mr>${A.slice(r * c, r * c + c).map((x) => part('e', x, w)).join('')}</m:mr>`;
        return `<m:m><m:mPr><m:mcs><m:mc><m:mcPr>${v('count', String(c))}${v('mcJc', 'center')}</m:mcPr></m:mc></m:mcs></m:mPr>${rows}</m:m>`;
      }
    }
    return '';
  }

  /* ---------------- reading ---------------- */
  const kid = (el: Element | null, name: string) => (el ? Array.from(el.children).find((c) => c.localName === name && c.namespaceURI === M) || null : null);
  const kids = (el: Element | null, name: string) => (el ? Array.from(el.children).filter((c) => c.localName === name && c.namespaceURI === M) : []);
  const val = (el: Element | null) => (el ? el.getAttributeNS(M, 'val') ?? el.getAttribute('m:val') : null);
  /** A property's value (null when the property is missing). */
  const prop = (st: Element, prName: string, name: string) => { const p = kid(kid(st, prName), name); return p ? val(p) ?? '' : null; };
  /** An on/off property: on when present without a value, or with 1, on, true. */
  const flag = (st: Element, prName: string, name: string) => { const x = prop(st, prName, name); return x != null && !/^(0|off|false)$/i.test(x); };
  // OMML's script styles on plain letters (m:scr): the mathematical alphabets
  const HOLES: Record<string, Record<string, string>> = {
    script: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' },
    fraktur: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' },
    'double-struck': { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
  };
  const BASE: Record<string, number> = { script: 0x1D49C, fraktur: 0x1D504, 'double-struck': 0x1D538, 'sans-serif': 0x1D5A0, monospace: 0x1D670 };
  function scriptChar(c: string, scr: string): string {
    const b = BASE[scr];
    if (!b || !/^[A-Za-z]$/.test(c)) return c;
    const h = HOLES[scr] && HOLES[scr][c];
    if (h) return h;
    const k = c.charCodeAt(0);
    return String.fromCodePoint(b + (k >= 97 ? 26 + k - 97 : k - 65));
  }
  function run(r: Element, out: EqArg) {
    const mrPr = kid(r, 'rPr');
    let style: string;
    if (mrPr && kid(mrPr, 'nor') && !/^(0|off|false)$/i.test(val(kid(mrPr, 'nor')) || '')) style = 'n';
    else {
      const sty = val(kid(mrPr, 'sty'));
      style = sty === 'p' ? 'p' : sty === 'b' ? 'b' : sty === 'bi' ? 'bi' : undefined;
    }
    const scr = val(kid(mrPr, 'scr'));
    for (const c of Array.from(r.children)) {
      if (c.localName === 't') for (const ch of Array.from(c.textContent || '')) out.push(EM.ch(scr ? scriptChar(ch, scr) : ch, style));
      else if (c.localName === 'tab') out.push(EM.ch(' '));
    }
  }
  function argOf(el: Element | null): EqArg {
    const out: EqArg = [];
    if (!el) return out;
    for (const c of Array.from(el.children)) {
      const n = c.localName;
      if (c.namespaceURI !== M) { // Word's own elements inside maths: tracked insertions, hyperlinks… (a deletion is left out)
        if (n === 'r') Array.from(c.children).forEach((t) => { if (t.localName === 't') Array.from(t.textContent || '').forEach((ch) => out.push(EM.ch(ch))); });
        else if (/^(ins|moveTo|hyperlink|smartTag|customXml|sdt|sdtContent)$/.test(n)) out.push(...argOf(c));
        continue;
      }
      const A = (name: string) => argOf(kid(c, name));
      switch (n) {
        case 'r': run(c, out); break;
        case 'f': { const t = prop(c, 'fPr', 'type'); out.push(S('f', [A('num'), A('den')], t && /^(skw|lin|noBar)$/.test(t) ? { t } : null)); break; }
        case 'sSup': out.push(S('sSup', [A('e'), A('sup')])); break;
        case 'sSub': out.push(S('sSub', [A('e'), A('sub')])); break;
        case 'sSubSup': out.push(S('sSubSup', [A('e'), A('sub'), A('sup')])); break;
        case 'sPre': out.push(S('sPre', [A('sub'), A('sup'), A('e')])); break;
        case 'rad': out.push(S('rad', [A('deg'), A('e')], flag(c, 'radPr', 'degHide') ? { dh: true } : null)); break;
        case 'nary': {
          const chr = prop(c, 'naryPr', 'chr') || '∫', ll = prop(c, 'naryPr', 'limLoc');
          const o: Record<string, any> = { chr, ll: ll === 'undOvr' || ll === 'subSup' ? ll : EM.isIntegral(chr) ? 'subSup' : 'undOvr' };
          if (flag(c, 'naryPr', 'subHide')) o.sh = true;
          if (flag(c, 'naryPr', 'supHide')) o.ph = true;
          out.push(S('nary', [A('sub'), A('sup'), A('e')], o));
          break;
        }
        case 'd': {
          const o: Record<string, any> = {};
          const b = prop(c, 'dPr', 'begChr'), e = prop(c, 'dPr', 'endChr'), s = prop(c, 'dPr', 'sepChr');
          if (b != null && b !== '(') o.b = b;
          if (e != null && e !== ')') o.e = e;
          if (s != null && s !== '|') o.s = s;
          const es = kids(c, 'e').map((x) => argOf(x));
          out.push(S('d', es.length ? es : [[]], o));
          break;
        }
        case 'func': out.push(S('func', [A('fName'), A('e')])); break;
        case 'acc': { const chr = prop(c, 'accPr', 'chr'); out.push(S('acc', [A('e')], chr && chr !== '̂' ? { chr } : null)); break; }
        case 'bar': out.push(S('bar', [A('e')], prop(c, 'barPr', 'pos') === 'top' ? { pos: 'top' } : null)); break;
        case 'groupChr': {
          const o: Record<string, any> = { chr: prop(c, 'groupChrPr', 'chr') || '⏟' };
          const pos = prop(c, 'groupChrPr', 'pos'), vj = prop(c, 'groupChrPr', 'vertJc');
          if (pos === 'top' || pos === 'bot') o.pos = pos;
          if (vj === 'top' || vj === 'bot') o.vj = vj;
          out.push(S('groupChr', [A('e')], o));
          break;
        }
        case 'limLow': out.push(S('limLow', [A('e'), A('lim')])); break;
        case 'limUpp': out.push(S('limUpp', [A('e'), A('lim')])); break;
        case 'borderBox': out.push(S('borderBox', [A('e')])); break;
        case 'box': out.push(S('box', [A('e')])); break;
        case 'phant': out.push(S('phant', [A('e')], prop(c, 'phantPr', 'show') === '0' || prop(c, 'phantPr', 'show') === 'off' ? { show: false } : null)); break;
        case 'eqArr': { const rows = kids(c, 'e').map((x) => argOf(x)); out.push(S('eqArr', rows.length ? rows : [[]])); break; }
        case 'm': {
          const rows = kids(c, 'mr').map((mr) => kids(mr, 'e').map((x) => argOf(x)));
          const cols = Math.max(1, ...rows.map((r) => r.length));
          const cells: EqArg[] = [];
          rows.forEach((r) => { for (let j = 0; j < cols; j++) cells.push(r[j] || []); });
          out.push(S('m', cells.length ? cells : [[]], { c: cols }));
          break;
        }
        case 'oMath': out.push(...argOf(c)); break; // an equation inside an equation (from an oMathPara's line)
        default: if (c.children.length) out.push(...argOf(c)); // something unknown: what it holds
      }
    }
    return out;
  }

  /* ---------------- Word's clipboard ---------------- */
  /** OMML element names as Word's HTML clipboard writes them (the HTML parser lowercases them) → their real names;
   *  null: left out. */
  const NAMES: Record<string, string | null> = {};
  ['oMath', 'oMathPara', 'oMathParaPr', 'jc', 'r', 'rPr', 'sty', 'nor', 'scr', 'f', 'fPr', 'type', 'num', 'den', 'sSup', 'sSub', 'sSubSup', 'sPre', 'e',
    'sup', 'sub', 'rad', 'radPr', 'degHide', 'deg', 'nary', 'naryPr', 'chr', 'limLoc', 'subHide', 'supHide', 'd', 'dPr', 'begChr', 'endChr', 'sepChr',
    'func', 'fName', 'acc', 'accPr', 'bar', 'barPr', 'pos', 'groupChr', 'groupChrPr', 'vertJc', 'limLow', 'limUpp', 'lim', 'borderBox', 'box', 'phant',
    'phantPr', 'show', 'eqArr', 'm', 'mPr', 'mcs', 'mc', 'mcPr', 'count', 'mcJc', 'mr'].forEach((n) => { NAMES[n.toLowerCase()] = n; });
  NAMES.ctrlpr = null; NAMES.argpr = null;
  /** Word's HTML OMML (HTML formatting around the runs, the text right in m:r) written as real OMML. */
  function rebuild(node: Node): string {
    if (node.nodeType !== 1) return '';
    const el = node as Element, ln = (el.localName || '').toLowerCase(), inner = () => Array.from(el.childNodes).map(rebuild).join('');
    if (!ln.startsWith('m:')) return inner(); // <i>, <span style=…> around maths
    const name = NAMES[ln.slice(2)];
    if (name === null) return '';
    if (name === undefined) return inner();
    if (name === 'r') {
      const pr = Array.from(el.children).find((c) => c.localName.toLowerCase() === 'm:rpr');
      let text = '';
      el.childNodes.forEach((c) => { if (c !== pr) text += c.textContent || ''; });
      return `<m:r>${pr ? rebuild(pr) : ''}<m:t xml:space="preserve">${esc(text)}</m:t></m:r>`;
    }
    const v = el.getAttribute('m:val');
    return `<m:${name}${v != null ? ` m:val="${esc(v)}"` : ''}>${inner()}</m:${name}>`;
  }

  export const eqOmml = {
    NS: M,
    /** The equations in a piece of Word's HTML clipboard (the OMML in its conditional comment): each with whether it is
     *  a display equation. */
    fromWordHTML(html: string): { atoms: EqArg; display: boolean }[] {
      const body = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html').body;
      const out: { atoms: EqArg; display: boolean }[] = [];
      const read = (el: Element, display: boolean) => {
        const xml = new DOMParser().parseFromString(`<m:oMath xmlns:m="${M}">${Array.from(el.childNodes).map(rebuild).join('')}</m:oMath>`, 'application/xml');
        if (!xml.querySelector('parsererror')) out.push({ atoms: eqOmml.read(xml.documentElement), display });
      };
      body.querySelectorAll('*').forEach((el) => {
        const ln = el.localName.toLowerCase();
        if (ln === 'm:omath' && !(el.parentElement && el.parentElement.localName.toLowerCase() === 'm:omathpara')) read(el, false);
        else if (ln === 'm:omathpara') Array.from(el.children).filter((c) => c.localName.toLowerCase() === 'm:omath').forEach((c) => read(c, true));
      });
      return out;
    },
    /** An equation object as OMML: m:oMath, in an m:oMathPara (with its justification) for a display equation. wrPr is
     *  the text formatting (w:rPr) of its runs. */
    xml(sp: Element, wrPr: string): string {
      const arg = EM.parse(sp.getAttribute('data-eq')) || [];
      const math = `<m:oMath>${runs(arg, wrPr)}</m:oMath>`;
      if (sp.getAttribute('data-mode') !== 'display') return math;
      const jc = sp.getAttribute('data-jc');
      return `<m:oMathPara>${pr('oMathParaPr', v('jc', /^(left|right|center)$/.test(jc || '') ? jc : 'centerGroup'))}${math}</m:oMathPara>`;
    },
    /** An m:oMath element as the model. */
    read: (oMath: Element): EqArg => EM.parse(EM.stringify(argOf(oMath))) || [],
    /** The justification of an m:oMathPara (left, right, center; null for Word's default, centred as a group). */
    paraJc(oMathPara: Element): string | null { const j = val(kid(kid(oMathPara, 'oMathParaPr'), 'jc')); return j === 'left' || j === 'right' || j === 'center' ? j : null; },
    /** The text formatting of an equation's first run, which Word gives the whole equation (size and colour). */
    firstRunPr(oMath: Element): Element | null {
      const r = oMath.getElementsByTagNameNS(M, 'r')[0];
      return r ? Array.from(r.children).find((c) => c.localName === 'rPr' && c.namespaceURI !== M) || null : null;
    },
  };
}

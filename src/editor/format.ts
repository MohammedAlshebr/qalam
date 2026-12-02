/* Qalam — text & paragraph formatting commands, paragraph styles, lists, fonts and colours. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t;
  const E = () => App.editor;
  const exec = (c, v?) => App.editor.exec(c, v);

  /* ---------------- fonts ---------------- */
  const ARABIC_FONTS = ['Arial', 'Times New Roman', 'Tahoma', 'Geeza Pro', 'SF Arabic', 'Al Nile', 'Baghdad', 'Damascus', 'Al Bayan',
    'Al Tarikh', 'DecoType Naskh', 'Diwan Kufi', 'Diwan Thuluth', 'Farah', 'KufiStandardGK', 'Mishafi', 'Mishafi Gold', 'Muna',
    'Nadeem', 'Sana', 'Waseem', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'Noto Kufi Arabic', 'Noto Nastaliq Urdu', 'Simplified Arabic',
    'Traditional Arabic', 'Sakkal Majalla', 'Arabic Typesetting', 'Andalus', 'Aldhabi', 'Amiri', 'Cairo', 'Tajawal', 'Almarai',
    'Lateef', 'Scheherazade New', 'Segoe UI', 'Courier New'];
  const LATIN_FONTS = ['Calibri', 'Calibri Light', 'Cambria', 'Aptos', 'Candara', 'Consolas', 'Constantia', 'Corbel', 'Arial Black',
    'Arial Narrow', 'Avenir', 'Avenir Next', 'Baskerville', 'Book Antiqua', 'Bookman Old Style', 'Century Gothic', 'Comic Sans MS',
    'Copperplate', 'Courier', 'Didot', 'Futura', 'Garamond', 'Geneva', 'Georgia', 'Gill Sans', 'Helvetica', 'Helvetica Neue',
    'Hoefler Text', 'Impact', 'Lucida Grande', 'Menlo', 'Monaco', 'Optima', 'Palatino', 'Rockwell', 'Trebuchet MS', 'Verdana',
    'American Typewriter', 'Chalkboard', 'Marker Felt', 'Noteworthy', 'Papyrus', 'Snell Roundhand'];
  const SIZES = [8, 9, 10, 10.5, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];

  function detectFonts() {
    const c = document.createElement('canvas').getContext('2d');
    const sample = 'mmmmmmmmmwwwwwlli10 أبجد هوز حطي';
    const arabic = 'أبجد هوز حطي كلمن';
    const base = ['monospace', 'serif'];
    const w = (font, txt) => { c.font = '40px ' + font; return c.measureText(txt).width; };
    const baseW = base.map((b) => w(b, sample));
    const baseA = base.map((b) => w(b, arabic));
    const has = (f) => base.some((b, i) => w(`"${f}", ${b}`, sample) !== baseW[i]);
    const hasArabic = (f) => base.some((b, i) => w(`"${f}", ${b}`, arabic) !== baseA[i]);
    const all = Array.from(new Set(ARABIC_FONTS.concat(LATIN_FONTS)));
    const out = [];
    for (const f of all) {
      if (has(f)) out.push({ name: f, arabic: ARABIC_FONTS.includes(f) && hasArabic(f) });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }

  /* ---------------- colours (Office palette; the colour panel in ui/components.ts adds the lighter/darker rows) ---------------- */
  const THEME = ['#FFFFFF', '#000000', '#E7E6E6', '#44546A', '#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47'];
  const STANDARD = ['#C00000', '#FF0000', '#FFC000', '#FFFF00', '#92D050', '#00B050', '#00B0F0', '#0070C0', '#002060', '#7030A0'];
  const HIGHLIGHT = ['#FFFF00', '#00FF00', '#00FFFF', '#FF00FF', '#0000FF', '#FF0000', '#000080', '#008080', '#008000', '#800080', '#800000', '#808000', '#808080', '#C0C0C0', '#000000'];

  /* ---------------- paragraph styles ---------------- */
  const STYLES = [
    { id: 'normal', tag: 'P', cls: '', docx: 'Normal', shortcut: 'Mod+Shift+N' },
    { id: 'nospace', tag: 'P', cls: 'st-nospace', docx: 'NoSpacing' },
    { id: 'h1', tag: 'H1', docx: 'Heading1', shortcut: 'Mod+Alt+1' },
    { id: 'h2', tag: 'H2', docx: 'Heading2', shortcut: 'Mod+Alt+2' },
    { id: 'h3', tag: 'H3', docx: 'Heading3', shortcut: 'Mod+Alt+3' },
    { id: 'h4', tag: 'H4', docx: 'Heading4' },
    { id: 'title', tag: 'P', cls: 'st-title', docx: 'Title' },
    { id: 'subtitle', tag: 'P', cls: 'st-subtitle', docx: 'Subtitle' },
    { id: 'quote', tag: 'P', cls: 'st-quote', docx: 'Quote' },
    { id: 'intense', tag: 'P', cls: 'st-intense', docx: 'IntenseQuote' },
    { id: 'code', tag: 'P', cls: 'st-code', docx: 'Code', gallery: false },
    { id: 'tocheading', tag: 'P', cls: 'st-tocheading', docx: 'TOCHeading', gallery: false }, // a table of contents' title
    { id: 'caption', tag: 'P', cls: 'st-caption', docx: 'Caption', gallery: false }, // a caption (captions.ts)
  ];
  const ST_CLASSES = STYLES.map((s) => s.cls).filter(Boolean);
  const LH_BASE = 1.15; // CSS line-height for Word "single" spacing
  const HEAD_RE = /^H[1-6]$/;
  /** The bullet character of a list style (as the bullet library sets it: disc, circle, square or a "X  " string). */
  const bulletChar = (ls) => { const m = /^"\s*([^"]*?)\s*"$/.exec(ls || ''); return m ? Array.from(m[1])[0] || '•' : ({ circle: '○', square: '■' }[ls] || '•'); };
  /** …and back: the list style that draws a bullet character. */
  const bulletStyle = (ch) => ({ '•': 'disc', '○': 'circle', '■': 'square' }[ch] || `"${ch}  "`);
  const roman = (n) => { let s = ''; [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, r]: [number, string]) => { while (n >= v) { s += r; n -= v; } }); return s; };

  function ptOf(v) {
    if (!v) return 0;
    const m = /^(-?[\d.]+)(pt|px|in|cm|mm|em)?$/.exec(String(v).trim());
    if (!m) return 0;
    const n = parseFloat(m[1]);
    switch (m[2]) {
      case 'px': return U.pxToPt(n);
      case 'in': return n * 72;
      case 'cm': return U.cmToPt(n);
      case 'mm': return U.cmToPt(n / 10);
      case 'em': return n * 12;
      default: return n;
    }
  }
  const cleanAttr = (el) => { if (el.getAttribute('style') === '') el.removeAttribute('style'); if (el.getAttribute('class') === '') el.removeAttribute('class'); };
  const eachBlock = (fn) => E().change(() => Sel.blocks().forEach(fn));

  /* ---------------- character formatting with only a caret, as in Word ----------------
   * Inside a word, bold, a font, a size, a colour… format the whole word and the caret stays where it was. Anywhere else
   * (an empty paragraph, the end of a word, between words) the formatting waits at the caret: the ribbon shows it
   * (overlay, from App.editor.formatState) and the text typed there next gets it (beforeTyping/afterTyping, from the
   * editor's input events). The browser's own way, execCommand at a caret, keeps a "typing style" that is lost as soon
   * as the selection is set again, which every change does (Sel.preserve), and that the ribbon can't show. */
  type CharCmd = [string, any];
  interface Piece { node: Node; at: number; len: number; atom?: boolean }
  interface Pieces { list: Piece[]; text: string }
  /** A paragraph's own text in pieces with character offsets: its text nodes, a line break for a <br> and one object
   *  character for a picture or a non-editable element (a field, a laid-out tab, a shape, a note's mark). Blocks inside
   *  it (a list in a list item) and the selection's marks are left out, so its offsets stay when the pages are laid out. */
  function pieces(block: Element): Pieces {
    const list: Piece[] = [];
    let text = '';
    const walk = (n: Node) => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { list.push({ node: c, at: text.length, len: (c as Text).data.length }); text += (c as Text).data; continue; }
        if (c.nodeType !== 1) continue;
        const e = c as HTMLElement;
        if (Sel.isBlockLevel(e) || e.classList.contains('q-mark')) continue;
        if (e.tagName === 'BR' || e.tagName === 'IMG' || e.getAttribute('contenteditable') === 'false') {
          list.push({ node: e, at: text.length, len: 1, atom: true });
          text += e.tagName === 'BR' ? '\n' : '\uFFFC';
        } else walk(e);
      }
    };
    walk(block);
    return { list, text };
  }
  /** The character offset of a DOM position (one inside a non-editable element counts as before it). */
  function offsetIn(ps: Pieces, node: Node, offset: number) {
    const probe = document.createRange();
    try { probe.setStart(node, offset); } catch (e) { return 0; }
    let off = 0;
    for (const p of ps.list) {
      if (!p.atom && p.node === node) return p.at + Math.min(offset, p.len);
      if (probe.comparePoint(p.node, p.atom ? p.node.childNodes.length : p.len) > 0) break; // the piece ends after it
      off = p.at + p.len;
    }
    return off;
  }
  /** The DOM position of a character offset: upstream at the end of the piece before it (where typed text takes the
   *  formatting of the character before it), otherwise at the start of the piece after it. */
  function pointAt(block: Element, ps: Pieces, off: number, upstream: boolean) {
    const edge = (n: Node, after: boolean) => ({ node: n.parentNode, offset: Array.prototype.indexOf.call(n.parentNode.childNodes, n) + (after ? 1 : 0) });
    let found: { node: Node; offset: number } = null;
    for (const p of ps.list) {
      if (off < p.at) break;
      if (off > p.at + p.len) continue;
      found = p.atom ? edge(p.node, off > p.at) : { node: p.node, offset: off - p.at };
      if (upstream) break;
    }
    return found || { node: block, offset: off ? block.childNodes.length : 0 };
  }
  /** Where a caret is: its paragraph, the paragraph's pieces and the caret's offset in them. */
  function caretPlace(r: Range) {
    if (!r || !r.collapsed) return null;
    const block = Sel.blockOf(r.startContainer, r.startOffset);
    if (!block) return null;
    const ps = pieces(block);
    return { block, ps, off: offsetIn(ps, r.startContainer, r.startOffset) };
  }
  const SEGMENTER = (Intl as any).Segmenter ? new (Intl as any).Segmenter(undefined, { granularity: 'word' }) : null;
  const WORD_CH = /[\p{L}\p{M}\p{N}_]/u;
  /** The word a caret offset is inside (not at its start or end), as [start, end], or null. */
  function wordAround(text: string, off: number): [number, number] {
    if (off <= 0 || off >= text.length) return null;
    if (SEGMENTER) {
      const s = SEGMENTER.segment(text).containing(off - 1);
      return s && s.isWordLike && s.index + s.segment.length > off ? [s.index, s.index + s.segment.length] : null;
    }
    if (!WORD_CH.test(text[off - 1]) || !WORD_CH.test(text[off])) return null;
    let a = off, z = off;
    while (a > 0 && WORD_CH.test(text[a - 1])) a--;
    while (z < text.length && WORD_CH.test(text[z])) z++;
    return [a, z];
  }
  /** One character format on the selection, with the browser's commands. */
  function applyChar(cmd: string, v?) {
    switch (cmd) {
      case 'fontName': exec('styleWithCSS', true); exec('fontName', v); exec('styleWithCSS', false); break;
      case 'fontSize': E()._pendingSize = v; exec('styleWithCSS', false); exec('fontSize', '7'); E().convertFontTags(); break;
      case 'foreColor': exec('styleWithCSS', true); exec('foreColor', v); exec('styleWithCSS', false); break;
      case 'hiliteColor': exec('styleWithCSS', true); if (!exec('hiliteColor', v)) exec('backColor', v); exec('styleWithCSS', false); break;
      case 'removeFormat': exec('removeFormat'); break;
      default: exec('styleWithCSS', false); exec(cmd); // bold, italic, underline, strikeThrough, subscript, superscript
    }
  }
  /** The formatting waiting at a caret: its paragraph, the caret's offset there and the commands, in order. */
  let waiting: { block: Element; off: number; cmds: CharCmd[] } = null;
  /** Text being typed with the formatting that waited: where it starts. */
  let typed: { block: Element; off: number; cmds: CharCmd[] } = null;
  /** Formatting going on with Enter, to wait at the start of the new line (Word keeps it). */
  let carried: CharCmd[] = null;
  let composing = false;
  const waitsAt = (p) => !!(waiting && p && waiting.block === p.block && waiting.off === p.off && p.block.isConnected);

  const F = {
    _painterUp: undefined as () => unknown,
    SIZES, STYLES, THEME, STANDARD, HIGHLIGHT, LH_BASE, ptOf, bulletChar, bulletStyle,
    fonts: null,
    getFonts() { if (!F.fonts) F.fonts = detectFonts(); return F.fonts; },
    recentFonts() { return App.prefs.get('recentFonts', []); },

    styleOf(block) {
      if (!block) return 'normal';
      const m = /^H([1-6])$/.exec(block.tagName);
      if (m) return 'h' + Math.min(4, +m[1]);
      for (const s of STYLES) if (s.cls && block.classList.contains(s.cls)) return s.id;
      return 'normal';
    },

    setStyle(id) {
      const st = STYLES.find((s) => s.id === id);
      if (!st) return;
      E().change(() => {
        const blocks = Sel.blocks();
        const m = Sel.mark(Sel.range());
        blocks.forEach((b) => {
          // a list item given a heading style leaves its list and becomes a heading that keeps its number or bullet (Word)
          if (b.tagName === 'LI' && HEAD_RE.test(st.tag) && b.parentElement && !Sel.closest(b.parentElement, 'td,th')) {
            const L = b.parentElement;
            const num = L.tagName === 'OL' ? F.headNumValue('OL', L.style.listStyleType || null) : 'bullet';
            const ch = L.tagName === 'UL' ? bulletChar(L.style.listStyleType || getComputedStyle(L).listStyleType) : null;
            b = F.unlistItem(b);
            F.setHeadNum(b, num, ch);
          }
          let target = b;
          const convertible = /^(P|H[1-6]|DIV|PRE|BLOCKQUOTE)$/.test(b.tagName) && !(b.tagName === 'DIV' && b.matches('.page-break, .sect-break'));
          if (convertible && b.tagName !== st.tag) {
            target = document.createElement(st.tag);
            for (const a of Array.from(b.attributes)) if (a.name !== 'class') target.setAttribute(a.name, a.value);
            while (b.firstChild) target.appendChild(b.firstChild);
            b.replaceWith(target);
          }
          if (!HEAD_RE.test(target.tagName)) F.setHeadNum(target, null); // numbering belongs to headings
          ST_CLASSES.forEach((c) => target.classList.remove(c));
          if (st.cls && (convertible || target.tagName === 'LI')) target.classList.add(st.cls);
          cleanAttr(target);
        });
        Sel.unmark(m);
      });
    },

    /* ---- numbered headings: Numbering (or Bullets) on a heading keeps it a heading, like Word's heading numbering.
     * data-hnum holds the number style (decimal, arabic-indic, upper-roman…; "bullet" with data-hchar for a bullet);
     * doc-styles.ts numbers the headings 1., 1.1., 1.1.1. … with CSS counters, and Word files carry them as numPr. ---- */
    headNumValue(want, styleType) {
      if (want === 'UL') return 'bullet';
      return !styleType || styleType === 'legal' || styleType === 'decimal' ? 'decimal' : styleType;
    },
    setHeadNum(h, val, ch?) {
      if (!val) { h.removeAttribute('data-hnum'); h.removeAttribute('data-hchar'); return; }
      h.setAttribute('data-hnum', val);
      if (val === 'bullet') h.setAttribute('data-hchar', ch || '•'); else h.removeAttribute('data-hchar');
    },
    /** Tab / Shift+Tab at the start of a numbered heading: one level down or up (Heading 1 ↔ 2 …), as in Word. */
    headingLevel(h, n) {
      if (n < 1 || n > 6 || !HEAD_RE.test(h.tagName)) return h;
      const x = document.createElement('H' + n);
      for (const a of Array.from(h.attributes)) x.setAttribute(a.name, a.value);
      while (h.firstChild) x.appendChild(h.firstChild);
      h.replaceWith(x);
      return x;
    },
    /** The numbers the numbered headings show (for the Navigation pane), worked out as the CSS counters do. */
    headingNumbers(root) {
      const out = new Map<Element, string>();
      F.headingParts(root).forEach((v, h) => out.set(h, v.parts.join('.') + v.suffix));
      return out;
    },
    /** …as their parts (2.1. → 2 and 1, then the "." after them): chapter numbers in captions and cross-references to
     *  heading numbers (captions.ts) take them without that end. */
    headingParts(root): Map<Element, { parts: string[]; suffix: string }> {
      const out = new Map<Element, { parts: string[]; suffix: string }>();
      const c = [0, 0, 0, 0, 0, 0, 0];
      root.querySelectorAll('h1[data-hnum],h2[data-hnum],h3[data-hnum],h4[data-hnum],h5[data-hnum],h6[data-hnum]').forEach((h) => {
        const v = h.getAttribute('data-hnum'), n = +h.tagName.charAt(1);
        if (v === 'bullet') { out.set(h, { parts: [h.getAttribute('data-hchar') || '•'], suffix: '' }); return; }
        c[n]++;
        for (let k = n + 1; k <= 6; k++) c[k] = 0;
        const fmt = (x) => {
          if (v === 'arabic-indic') return String(x).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
          if (/roman/.test(v)) { const r = roman(x); return v === 'lower-roman' ? r.toLowerCase() : r; }
          if (/alpha/.test(v) && !/arabic/.test(v)) { const a = String.fromCharCode(64 + (((x - 1) % 26) + 1)); return v === 'lower-alpha' ? a.toLowerCase() : a; }
          return String(x);
        };
        out.set(h, { parts: c.slice(1, n + 1).map(fmt), suffix: v === 'paren-decimal' ? ')' : '.' });
      });
      return out;
    },

    /* ---- inline formatting ---- */
    /** A character format (cmd: bold, italic, underline, strikeThrough, subscript, superscript, fontName, fontSize,
     *  foreColor, hiliteColor or removeFormat) on the selection or, with only a caret, as in Word (see above): on the
     *  word the caret is in, or on the text typed at the caret next. */
    charFormat(cmd: string, v?) {
      E().change(() => {
        const r = Sel.range();
        if (!r) return;
        const p = caretPlace(r);
        if (!p) { applyChar(cmd, v); return; }
        const w = wordAround(p.ps.text, p.off);
        if (w) {
          const a = pointAt(p.block, p.ps, w[0], false), z = pointAt(p.block, p.ps, w[1], true);
          const wr = document.createRange();
          wr.setStart(a.node, a.offset);
          wr.setEnd(z.node, z.offset);
          Sel.select(wr);
          applyChar(cmd, v);
          if (!p.block.isConnected) return;
          const c = pointAt(p.block, pieces(p.block), p.off, true); // the same text, newly formatted: the caret goes back
          Sel.caret(c.node, c.offset);
          return;
        }
        if (!waitsAt(p)) waiting = { block: p.block, off: p.off, cmds: [] };
        waiting.cmds.push([cmd, v]);
      });
    },
    /** The formatting waiting at the caret, put into the state the ribbon shows (App.editor.formatState calls it). */
    overlay(st: EditorState, r: Range) {
      if (!waiting || !waitsAt(caretPlace(r))) return;
      for (const [cmd, v] of waiting.cmds) {
        if (cmd === 'bold') st.bold = !st.bold;
        else if (cmd === 'italic') st.italic = !st.italic;
        else if (cmd === 'underline') st.underline = !st.underline;
        else if (cmd === 'strikeThrough') st.strike = !st.strike;
        else if (cmd === 'subscript') { st.sub = !st.sub; if (st.sub) st.sup = false; }
        else if (cmd === 'superscript') { st.sup = !st.sup; if (st.sup) st.sub = false; }
        else if (cmd === 'fontName') st.fontName = v;
        else if (cmd === 'fontSize') st.fontSize = v;
        else if (cmd === 'removeFormat') { // the paragraph's own font
          const cs = getComputedStyle(waiting.block);
          st.bold = st.italic = st.underline = st.strike = st.sub = st.sup = false;
          st.fontName = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
          st.fontSize = Math.round(parseFloat(cs.fontSize) * 0.75 * 2) / 2;
        }
      }
    },
    /** The caret moved (the editor's selectionchange): formatting waiting somewhere else is dropped, as in Word. */
    caretMoved(r: Range) {
      if (waiting && !waitsAt(caretPlace(r))) waiting = null;
    },
    /** Before an input (the editor's beforeinput, or text inserted by a command): text typed at the caret takes the
     *  formatting waiting there, Enter takes it to the new line. */
    beforeTyping(type: string) {
      if (composing && typed) return; // the same composition (an input method) goes on
      typed = carried = null;
      if (!waiting) return;
      const p = caretPlace(Sel.get());
      if (!waitsAt(p)) { waiting = null; return; }
      if (/^insert(Text|CompositionText|FromComposition)$/.test(type)) typed = { block: p.block, off: p.off, cmds: waiting.cmds };
      else if (type === 'insertParagraph' || type === 'insertLineBreak') carried = waiting.cmds;
      else return;
      waiting = null;
    },
    /** After the input: formats the text typed since beforeTyping and leaves the caret at its end, inside the new
     *  formatting, so that typing goes on in it. Returns true when the document changed. */
    afterTyping() {
      if (carried) {
        const cmds = carried, p = caretPlace(Sel.get());
        carried = null;
        if (p) waiting = { block: p.block, off: p.off, cmds };
        return false;
      }
      if (!typed || composing) return false;
      const t0 = typed;
      typed = null;
      const q = caretPlace(Sel.get());
      if (!q || q.block !== t0.block || q.off <= t0.off) return false;
      const a = pointAt(q.block, q.ps, t0.off, false), z = pointAt(q.block, q.ps, q.off, true);
      const r = document.createRange();
      try { r.setStart(a.node, a.offset); r.setEnd(z.node, z.offset); } catch (e) { return false; }
      const ed = E();
      ed._depth++; // the commands' own input events are not typing
      try {
        Sel.select(r);
        t0.cmds.forEach(([cmd, v]) => applyChar(cmd, v));
        const c = pointAt(q.block, pieces(q.block), q.off, true);
        Sel.caret(c.node, c.offset);
      } finally { ed._depth--; }
      return true;
    },
    /** An input method's composition starts or ends (its text is formatted once it is done). */
    setComposing(on: boolean) {
      composing = on;
      if (!on) setTimeout(() => { if (F.afterTyping()) { E().normalize(); App.layout.schedule(); E().updateState(); App.emit('change'); } }, 0);
    },

    inline(cmd) { F.charFormat(cmd); },
    fontName(name) {
      if (!name) return;
      F.charFormat('fontName', name);
      const rec = F.recentFonts().filter((f) => f !== name);
      rec.unshift(name);
      App.prefs.set('recentFonts', rec.slice(0, 6));
    },
    fontSize(pt) {
      pt = parseFloat(pt);
      if (!(pt > 0) || pt > 1638) return;
      F.charFormat('fontSize', pt);
    },
    growFont(dir) {
      const cur = E().formatState().fontSize || 11; // now, with a size waiting at the caret (App.state follows a frame later)
      let next;
      if (dir > 0) next = SIZES.find((s) => s > cur) || cur + 10;
      else next = SIZES.slice().reverse().find((s) => s < cur) || Math.max(1, cur - 1);
      F.fontSize(next);
    },
    color(c) { F.charFormat('foreColor', c || '#000000'); App.prefs.set('lastColor', c); },
    highlight(c) {
      F.charFormat('hiliteColor', c || 'transparent');
      if (c) App.prefs.set('lastHighlight', c);
    },

    changeCase(mode) {
      E().change(() => {
        let r = Sel.range();
        if (!r) return;
        if (r.collapsed) {
          const s = window.getSelection();
          s.modify('move', 'backward', 'word');
          s.modify('extend', 'forward', 'word');
          r = Sel.get();
          if (!r) return;
        }
        const { nodes, range } = Sel.textNodes(r);
        let sentenceStart = mode === 'sentence', wordStart = true;
        for (const n of nodes) {
          let out = '';
          for (const ch of n.data) {
            let c = ch;
            if (mode === 'lower') c = ch.toLowerCase();
            else if (mode === 'upper') c = ch.toUpperCase();
            else if (mode === 'toggle') c = ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase();
            else if (mode === 'title') c = wordStart ? ch.toUpperCase() : ch.toLowerCase();
            else if (mode === 'sentence') c = sentenceStart && /\p{L}/u.test(ch) ? ch.toUpperCase() : ch.toLowerCase();
            if (/\p{L}/u.test(ch)) { wordStart = false; if (mode === 'sentence') sentenceStart = false; }
            if (/\s/.test(ch)) wordStart = true;
            if (/[.!?؟]/.test(ch)) sentenceStart = true;
            out += c;
          }
          if (out !== n.data) n.data = out;
        }
        if (nodes.length) { const nr = document.createRange(); nr.setStart(nodes[0], 0); const l = nodes[nodes.length - 1]; nr.setEnd(l, l.length); Sel.select(nr); }
        else Sel.select(range);
      });
    },

    clearFormat() {
      E().change(() => {
        F.charFormat('removeFormat');
        F.setStyle('normal');
        Sel.blocks().forEach((b) => { const d = b.getAttribute('dir'); b.removeAttribute('style'); if (d) b.setAttribute('dir', d); });
      });
    },

    /* ---- format painter ---- */
    painter: null,
    startPainter(sticky) {
      if (F.painter) { F.stopPainter(); return; }
      const r = Sel.range();
      if (!r) return;
      let el = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
      const cs = getComputedStyle(el);
      let bg = '', n = el;
      while (n && n !== E().el && !bg) { const b = getComputedStyle(n).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && Sel.isBlock(n) === false) bg = b; n = n.parentElement; }
      const st = App.state || ({} as EditorState);
      let color = cs.color, bold = st.bold, italic = st.italic;
      // in a table with a table style, colour, bold and italic can come from the style (white bold header text):
      // take only what the text has itself, between its first character and its cell (a selection of whole cells
      // starts at a paragraph or the cell, so look from the first text inside it)
      const cell = el.closest && el.closest('td.ts, th.ts');
      if (cell) {
        let first: Node = r.startContainer.nodeType === 1 && r.startContainer.childNodes[r.startOffset] ? r.startContainer.childNodes[r.startOffset] : r.startContainer;
        while (first.nodeType === 1 && first.firstChild) first = first.firstChild;
        const from = (first.nodeType === 3 ? first.parentElement : first) as HTMLElement;
        const own = (test: (n: HTMLElement) => boolean) => { for (let x = from; x && x !== cell && x !== E().el; x = x.parentElement) if (test(x)) return true; return false; };
        if (!own((x) => !!x.style.color || (x.tagName === 'FONT' && x.hasAttribute('color')))) color = ''; else color = getComputedStyle(from).color;
        if (!own((x) => /^(B|STRONG)$/.test(x.tagName) || /bold|[6-9]00/.test(x.style.fontWeight))) bold = false;
        if (!own((x) => /^(I|EM)$/.test(x.tagName) || /italic|oblique/.test(x.style.fontStyle))) italic = false;
      }
      F.painter = { sticky, fmt: { bold, italic, underline: st.underline, strike: st.strike, font: st.fontName, size: st.fontSize, color, bg } };
      document.body.classList.add('painting');
      App.ui.toast(t('msg.painterOn'));
      F._painterUp = () => setTimeout(F.applyPainter, 0);
      E().el.addEventListener('mouseup', F._painterUp);
      App.emit('selection', App.state);
    },
    applyPainter() {
      const r = Sel.get();
      if (!F.painter || !r || r.collapsed) return;
      const f = F.painter.fmt;
      E().change(() => App.tables.eachCell(() => { // a selected block of table cells: each cell
        exec('removeFormat');
        exec('styleWithCSS', false);
        if (f.bold) exec('bold');
        if (f.italic) exec('italic');
        if (f.underline) exec('underline');
        if (f.strike) exec('strikeThrough');
        exec('styleWithCSS', true);
        if (f.font) exec('fontName', f.font);
        if (f.color) exec('foreColor', f.color);
        if (f.bg) exec('hiliteColor', f.bg);
        exec('styleWithCSS', false);
        if (f.size) { E()._pendingSize = f.size; exec('fontSize', '7'); E().convertFontTags(); }
      }));
      if (!F.painter.sticky) F.stopPainter();
    },
    stopPainter() {
      F.painter = null;
      document.body.classList.remove('painting');
      if (F._painterUp) E().el.removeEventListener('mouseup', F._painterUp);
      App.emit('selection', App.state);
    },

    /* ---- lists (own implementation: execCommand lists behave differently in WebKit and Chrome) ---- */
    list(type, styleType) {
      return E().change(() => {
        const r = Sel.range();
        if (!r) return;
        const want = type.toUpperCase();
        const blocks = Sel.blocks(r);
        if (!blocks.length) return;
        const marks = Sel.mark(r);
        // headings stay headings: they get (or lose) heading numbering instead of turning into list items
        const heads = blocks.filter((b) => HEAD_RE.test(b.tagName)), rest = blocks.filter((b) => !HEAD_RE.test(b.tagName));
        const val = F.headNumValue(want, styleType), ch = want === 'UL' ? bulletChar(styleType) : null;
        const headsOn = heads.every((h) => {
          const v = h.getAttribute('data-hnum');
          if (!v) return false;
          if (want === 'UL') return v === 'bullet' && (styleType === undefined || h.getAttribute('data-hchar') === ch);
          return v !== 'bullet' && (styleType === undefined || v === val);
        });
        const sameStyle = (L) => (L.style.listStyleType || '') === (styleType || '');
        const allIn = rest.every((b) => b.tagName === 'LI' && b.parentElement.tagName === want);
        if (headsOn && allIn && (styleType === undefined || rest.every((b) => sameStyle(b.parentElement)))) {
          heads.forEach((h) => F.setHeadNum(h, null));
          rest.slice().reverse().forEach((li) => F.unlistItem(li));
        } else {
          heads.forEach((h) => F.setHeadNum(h, val, ch));
          rest.forEach((b) => F.listify(b, want, styleType));
        }
        Sel.unmark(marks);
      });
    },
    setListStyle(L, styleType) {
      if (styleType === undefined) return;
      if (styleType) L.style.listStyleType = styleType; else L.style.removeProperty('list-style-type');
      cleanAttr(L);
    },
    retagList(L, want) {
      if (L.tagName === want) return L;
      const n = document.createElement(want);
      for (const a of Array.from(L.attributes)) n.setAttribute(a.name, a.value);
      n.style.removeProperty('list-style-type');
      while (L.firstChild) n.appendChild(L.firstChild);
      L.replaceWith(n);
      cleanAttr(n);
      return n;
    },
    /** Turn one leaf block into a list item (or change the type of its list). */
    listify(b, want, styleType) {
      if (b.tagName === 'LI') { F.setListStyle(F.retagList(b.parentElement, want), styleType); return; }
      const li = document.createElement('li');
      while (b.firstChild) li.appendChild(b.firstChild);
      if (!li.firstChild) li.appendChild(document.createElement('br'));
      if (b.style.textAlign) li.style.textAlign = b.style.textAlign;
      const dir = b.getAttribute('dir');
      if (b.tagName === 'TD' || b.tagName === 'TH') {
        const L = document.createElement(want);
        F.setListStyle(L, styleType);
        L.appendChild(li);
        b.appendChild(L);
        return;
      }
      const prev = b.previousElementSibling;
      let L = prev && prev.tagName === want && (prev.style.listStyleType || '') === (styleType || '') && (prev.getAttribute('dir') || '') === (dir || '') ? prev : null;
      if (!L) {
        L = document.createElement(want);
        F.setListStyle(L, styleType);
        if (dir) L.setAttribute('dir', dir);
        b.before(L);
      }
      L.appendChild(li);
      b.remove();
      const next = L.nextElementSibling;
      if (next && next.tagName === want && (next.style.listStyleType || '') === (L.style.listStyleType || '') && (next.getAttribute('dir') || '') === (L.getAttribute('dir') || '')) {
        while (next.firstChild) L.appendChild(next.firstChild);
        next.remove();
      }
    },
    /** Convert a list item back into a paragraph, splitting its list. */
    unlistItem(li) {
      const L = li.parentElement;
      const p = document.createElement('p');
      const nested = [];
      Array.from(li.childNodes).forEach((c) => { if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) nested.push(c); else p.appendChild(c); });
      if (!p.firstChild) p.appendChild(document.createElement('br'));
      const dir = li.getAttribute('dir') || L.getAttribute('dir');
      if (dir && getComputedStyle(L.parentElement).direction !== dir) p.setAttribute('dir', dir);
      if (li.style.textAlign) p.style.textAlign = li.style.textAlign;
      li.classList.forEach((c) => { if (/^st-/.test(c)) p.classList.add(c); });
      const after = L.cloneNode(false);
      while (li.nextSibling) after.appendChild(li.nextSibling);
      li.remove();
      L.after(p);
      let anchor = p;
      nested.forEach((n) => { anchor.after(n); anchor = n; });
      anchor.after(after);
      if (!L.children.length) L.remove();
      if (!after.children.length) after.remove();
      return p;
    },
    /** Tab in a list: nest the item under the previous one. */
    listIndent(li) {
      const prev = li.previousElementSibling;
      if (!prev || prev.tagName !== 'LI') return false;
      const L = li.parentElement;
      let sub = Array.from(prev.children).reverse().find((c) => c.tagName === 'UL' || c.tagName === 'OL');
      if (!sub) {
        sub = document.createElement(L.tagName);
        prev.appendChild(sub);
      }
      sub.appendChild(li);
      // bring li's own nested list items along at the same relative depth
      return true;
    },
    /** Shift+Tab / Backspace at start: move the item one level up (or out of the list). */
    listOutdent(li) {
      const L = li.parentElement;
      const parentLi = L.parentElement && L.parentElement.tagName === 'LI' ? L.parentElement : null;
      if (!parentLi) return F.unlistItem(li);
      const rest = [];
      for (let n = li.nextElementSibling; n; n = n.nextElementSibling) rest.push(n);
      if (rest.length) {
        const sub = document.createElement(L.tagName);
        if (L.getAttribute('style')) sub.setAttribute('style', L.getAttribute('style'));
        rest.forEach((n) => sub.appendChild(n));
        li.appendChild(sub);
      }
      parentLi.after(li);
      if (!L.children.length) L.remove();
      return li;
    },
    /** Run a list indent/outdent on the selected items. */
    listLevel(delta) {
      E().change(() => {
        const r = Sel.range();
        if (!r) return;
        const items = Sel.blocks(r).filter((b) => b.tagName === 'LI');
        if (!items.length) return;
        const marks = Sel.mark(r);
        (delta > 0 ? items : items.slice().reverse()).forEach((li) => (delta > 0 ? F.listIndent(li) : F.listOutdent(li)));
        Sel.unmark(marks);
      });
    },

    /* ---- paragraph formatting ---- */
    align(a) {
      if (App.shapes && App.shapes.current() && App.shapes.alignText(a === 'justify' ? 'justify' : a)) return; // text inside a shape
      eachBlock((b) => {
        b.style.removeProperty('text-align');
        const cs = getComputedStyle(b);
        if (E().resolveAlign(cs.textAlign, cs.direction) !== a) b.style.textAlign = a;
        cleanAttr(b);
      });
    },
    setDir(d) {
      if (App.shapes && App.shapes.current() && App.shapes.setTextDir(d)) return;
      E().change(() => {
        const targets = new Set<HTMLElement>();
        Sel.blocks().forEach((b) => targets.add(b.tagName === 'LI' ? b.parentElement : b));
        targets.forEach((el) => {
          el.removeAttribute('dir');
          const inherited = getComputedStyle(el.parentElement).direction;
          if (inherited !== d) el.setAttribute('dir', d);
          // alignment equal to the old "start" becomes the new start automatically
          if (el.style.textAlign === (d === 'rtl' ? 'left' : 'right')) el.style.removeProperty('text-align');
          cleanAttr(el);
        });
      });
    },
    indent(delta) {
      const r = Sel.range();
      if (!r) return;
      if (Sel.closest(r.startContainer, 'li')) { F.listLevel(delta); return; }
      eachBlock((b) => {
        if (b.tagName === 'TD' || b.tagName === 'TH') return;
        const cur = ptOf(b.style.marginInlineStart);
        const v = Math.max(0, Math.round((cur + delta * 36) / 36) * 36);
        if (v) b.style.marginInlineStart = v + 'pt'; else b.style.removeProperty('margin-inline-start');
        cleanAttr(b);
      });
    },
    setBlockStyleProp(prop, value) {
      eachBlock((b) => {
        if (value === null || value === '') b.style.removeProperty(prop); else b.style.setProperty(prop, value);
        cleanAttr(b);
      });
    },
    lineSpacing(m) { F.setBlockStyleProp('line-height', String(+(m * LH_BASE).toFixed(3))); },
    currentLineSpacing() { const st = App.state || ({} as EditorState); return Math.round(((st.lineHeight || 1.24) / LH_BASE) * 100) / 100; },
    toggleSpace(which) {
      const st = App.state || ({} as EditorState);
      const cur = which === 'top' ? st.marginTop : st.marginBottom;
      F.setBlockStyleProp('margin-' + which, cur > 0.5 ? '0pt' : '12pt');
    },
    shading(c) { F.setBlockStyleProp('background-color', c || null); },
    borders(kind) {
      eachBlock((b) => {
        ['border', 'border-top', 'border-bottom', 'padding', 'padding-top', 'padding-bottom'].forEach((p) => b.style.removeProperty(p));
        const line = '0.75pt solid #000';
        if (kind === 'bottom') { b.style.borderBottom = line; b.style.paddingBottom = '1pt'; }
        else if (kind === 'top') { b.style.borderTop = line; b.style.paddingTop = '1pt'; }
        else if (kind === 'box') { b.style.border = line; b.style.padding = '1pt 4pt'; }
        cleanAttr(b);
      });
    },
    /** Insert › Blank Page, as in Word: a page break, the blank page's empty paragraph with the caret in it, and a second
     *  break that moves what follows the caret on to the page after it. At the end of the document nothing follows, and
     *  that second break would only add another empty page. */
    blankPage() {
      E().change(() => {
        const r = Sel.range();
        if (!r) return;
        const root = E().el;
        /** Nothing but spaces and empty lines from the caret (or the selection's end) to where `to` ends the range. */
        const emptyTo = (to: (x: Range) => void) => {
          const x = document.createRange();
          try { x.setStart(r.endContainer, r.endOffset); to(x); } catch (e) { return false; }
          return !x.toString().replace(/[\s\u200B]/g, '') && !x.cloneContents().querySelector('img, table, hr, .shape, [contenteditable="false"]');
        };
        const block = Sel.blockOf(r.endContainer, r.endOffset, true);
        const endsBlock = !!block && emptyTo((x) => x.setEnd(block, block.childNodes.length));
        const notes = root.lastElementChild && root.lastElementChild.classList.contains('q-endnotes') ? root.lastElementChild : null; // drawn after the text
        const atEnd = root.contains(r.endContainer) && emptyTo((x) => (notes ? x.setEndBefore(notes) : x.setEnd(root, root.childNodes.length)));
        const PB = '<div class="page-break" contenteditable="false"></div>';
        E().insertHTML(PB + '<p data-q-blank=""><br></p>' + (atEnd ? '' : PB));
        const p = root.querySelector('p[data-q-blank]');
        if (!p) return; // a list item or a cell takes no page breaks
        p.removeAttribute('data-q-blank');
        // the caret ended its paragraph: the empty rest of it would start the next page with an empty line
        const pb = p.nextElementSibling, rest = pb && pb.classList.contains('page-break') ? pb.nextElementSibling : null;
        if (endsBlock && rest && rest.nextElementSibling && Sel.isLeafBlock(rest) && E().isEmptyBlock(rest)) rest.remove();
        Sel.caret(p, 0);
      });
    },
    sort(desc) {
      E().change(() => {
        const blocks = Sel.blocks();
        if (blocks.length < 2) return;
        const parent = blocks[0].parentNode;
        const same = blocks.filter((b) => b.parentNode === parent);
        const after = same[same.length - 1].nextSibling;
        const lang = App.i18n.lang;
        const sorted = same.slice().sort((a, b) => a.textContent.localeCompare(b.textContent, lang, { numeric: true, sensitivity: 'base' }));
        if (desc) sorted.reverse();
        sorted.forEach((b) => parent.insertBefore(b, after));
        const r = document.createRange();
        r.setStart(sorted[0], 0);
        r.setEnd(sorted[sorted.length - 1], sorted[sorted.length - 1].childNodes.length);
        Sel.select(r);
      });
    },
  };
  export const format = F;

  /* ---------------- commands ---------------- */
  const st = (k) => (s) => !!(s && s[k]);
  App.commands.registerAll({
    cut: { label: 'cmd.cut', tip: 'tip.cut', icon: 'cut', run: () => { E().focus(); exec('cut'); } },
    copy: { label: 'cmd.copy', tip: 'tip.copy', icon: 'copy', run: () => { E().focus(); exec('copy'); } },
    paste: {
      label: 'cmd.paste', tip: 'tip.paste', icon: 'paste',
      async run() {
        E().focus();
        if (App.native.available) { App.native.post({ cmd: 'paste' }); return; }
        try {
          const items = await navigator.clipboard.read();
          for (const it of items) {
            if (it.types.includes('text/html') && !E()._pasteTextOnly) {
              const html = await (await it.getType('text/html')).text();
              E().change(() => { App.tables.takeBlock(); E().insertFragment(App.sanitize.html(html, { own: App.sanitize.isOwn(html) })); });
              return;
            }
            const img = it.types.find((x) => x.startsWith('image/'));
            if (img && !E()._pasteTextOnly) { const b = await it.getType(img); if (App.tables.block()) E().change(() => App.tables.takeBlock()); App.images.insertFiles([new File([b], 'image.png', { type: img })]); return; }
            if (it.types.includes('text/plain')) {
              const txt = await (await it.getType('text/plain')).text();
              E().change(() => { App.tables.takeBlock(); E().insertPlainText(txt); });
              return;
            }
          }
        } catch (e) {
          App.ui.toast(t('msg.pasteHint', { key: App.isMac ? '⌘' : t('key.ctrl') }));
        } finally { E()._pasteTextOnly = false; }
      },
    },
    pasteText: { label: 'cmd.pasteText', icon: 'paste', run: () => { E()._pasteTextOnly = true; App.commands.exec('paste'); } },
    formatPainter: { label: 'cmd.formatPainter', tip: 'tip.formatPainter', icon: 'brush', run: (sticky) => F.startPainter(sticky === true), active: () => !!F.painter },
    fontName: { label: 'cmd.fontName', run: (v) => F.fontName(v), value: (s) => s.fontName || App.doc.settings.font },
    fontSize: { label: 'cmd.fontSize', run: (v) => F.fontSize(v), value: (s) => s.fontSize || App.doc.settings.fontSize },
    growFont: { label: 'cmd.growFont', icon: 'growFont', shortcut: ['Mod+]', 'Mod+Shift+>'], run: () => F.growFont(1) },
    shrinkFont: { label: 'cmd.shrinkFont', icon: 'shrinkFont', shortcut: ['Mod+[', 'Mod+Shift+<'], run: () => F.growFont(-1) },
    changeCase: { label: 'cmd.changeCase', icon: 'changeCase', run: (m) => F.changeCase(m || 'toggle') },
    clearFormat: { label: 'cmd.clearFormat', tip: 'tip.clearFormat', icon: 'clearFormat', run: () => F.clearFormat() },
    bold: { label: 'cmd.bold', tip: 'tip.bold', icon: 'bold', shortcut: 'Mod+B', run: () => F.inline('bold'), active: st('bold') },
    italic: { label: 'cmd.italic', tip: 'tip.italic', icon: 'italic', shortcut: 'Mod+I', run: () => F.inline('italic'), active: st('italic') },
    underline: { label: 'cmd.underline', tip: 'tip.underline', icon: 'underline', shortcut: 'Mod+U', run: () => F.inline('underline'), active: st('underline') },
    strike: { label: 'cmd.strike', icon: 'strike', shortcut: 'Mod+Shift+X', run: () => F.inline('strikeThrough'), active: st('strike') },
    subscript: { label: 'cmd.subscript', icon: 'subscript', shortcut: 'Mod+=', run: () => F.inline('subscript'), active: st('sub') },
    superscript: { label: 'cmd.superscript', icon: 'superscript', shortcut: 'Mod+Shift+=', run: () => F.inline('superscript'), active: st('sup') },
    fontColor: { label: 'cmd.fontColor', icon: 'fontColor', run: (c) => F.color(c === undefined ? App.prefs.get('lastColor', '#C00000') : c) },
    highlight: { label: 'cmd.highlight', icon: 'highlight', run: (c) => F.highlight(c === undefined ? App.prefs.get('lastHighlight', '#FFFF00') : c) },
    bullets: { label: 'cmd.bullets', icon: 'bullets', shortcut: 'Mod+Shift+L', run: (s) => F.list('ul', s), active: (s) => s.list === 'ul' },
    numbering: { label: 'cmd.numbering', icon: 'numbering', run: (s) => F.list('ol', s), active: (s) => s.list === 'ol' },
    indentDec: { label: 'cmd.indentDec', icon: 'indentDec', run: () => F.indent(-1) },
    indentInc: { label: 'cmd.indentInc', icon: 'indentInc', run: () => F.indent(1) },
    sort: { label: 'cmd.sort', icon: 'sort', run: (desc) => F.sort(!!desc) },
    showMarks: {
      label: 'cmd.showMarks', tip: 'tip.showMarks', icon: 'pilcrow', shortcut: 'Mod+Shift+8',
      run: () => { const on = !document.getElementById('docroot').classList.contains('show-marks'); document.getElementById('docroot').classList.toggle('show-marks', on); App.prefs.set('showMarks', on); App.emit('selection', App.state); },
      active: () => document.getElementById('docroot').classList.contains('show-marks'),
    },
    alignLeft: { label: 'cmd.alignLeft', icon: 'alignLeft', shortcut: 'Mod+L', run: () => F.align('left'), active: (s) => s.align === 'left' },
    alignCenter: { label: 'cmd.alignCenter', icon: 'alignCenter', shortcut: 'Mod+E', run: () => F.align('center'), active: (s) => s.align === 'center' },
    alignRight: { label: 'cmd.alignRight', icon: 'alignRight', shortcut: 'Mod+R', run: () => F.align('right'), active: (s) => s.align === 'right' },
    justify: { label: 'cmd.justify', icon: 'justify', shortcut: 'Mod+J', run: () => F.align('justify'), active: (s) => s.align === 'justify' },
    rtl: { label: 'cmd.rtl', tip: 'tip.rtl', icon: 'rtl', run: () => F.setDir('rtl'), active: (s) => s.dir === 'rtl' },
    ltr: { label: 'cmd.ltr', tip: 'tip.ltr', icon: 'ltr', run: () => F.setDir('ltr'), active: (s) => s.dir === 'ltr' },
    lineSpacing: { label: 'cmd.lineSpacing', tip: 'tip.lineSpacing', icon: 'lineSpacing', run: (m) => F.lineSpacing(m || 1) },
    spaceBefore: { label: 'ls.addBefore', run: () => F.toggleSpace('top') },
    spaceAfter: { label: 'ls.addAfter', run: () => F.toggleSpace('bottom') },
    shading: { label: 'cmd.shading', icon: 'shading', run: (c) => F.shading(c === undefined ? App.prefs.get('lastShading', '#D9E2F3') : c) },
    borders: { label: 'cmd.borders', icon: 'borders', run: (k) => F.borders(k || 'bottom') },
    style: { label: 'grp.styles', icon: 'style', run: (id) => F.setStyle(id), value: (s) => s.style },
    selectAll: { label: 'cmd.selectAll', icon: 'select', run: () => { E().focus(); exec('selectAll'); } },
    hr: { label: 'cmd.hr', icon: 'hr', run: () => E().change(() => E().insertHTML('<hr>')) },
    pageBreak: {
      label: 'cmd.pageBreak', tip: 'tip.pageBreak', icon: 'pageBreak', shortcut: 'Mod+Enter',
      run: () => E().change(() => E().insertHTML('<div class="page-break" contenteditable="false"></div>')),
      enabled: (s) => !s.hf && !s.inTable,
    },
    blankPage: {
      label: 'cmd.blankPage', icon: 'blankPage',
      run: () => F.blankPage(),
      enabled: (s) => !s.hf && !s.inTable,
    },
    insertSymbol: { label: 'cmd.symbol', icon: 'symbol', run: (ch) => { if (ch) { E().insertText(ch); const rec = App.prefs.get('recentSymbols', []).filter((c) => c !== ch); rec.unshift(ch); App.prefs.set('recentSymbols', rec.slice(0, 20)); } } },
    indentStart: { label: 'lbl.indentStart', run: (v) => F.setBlockStyleProp('margin-inline-start', v ? v + 'pt' : null), value: (s) => (s.block ? ptOf(s.block.style.marginInlineStart) : 0) },
    indentEnd: { label: 'lbl.indentEnd', run: (v) => F.setBlockStyleProp('margin-inline-end', v ? v + 'pt' : null), value: (s) => (s.block ? ptOf(s.block.style.marginInlineEnd) : 0) },
    spaceBeforeValue: { label: 'lbl.spaceBefore', run: (v) => F.setBlockStyleProp('margin-top', v + 'pt'), value: (s) => Math.round(U.pxToPt(s.marginTop || 0)) },
    spaceAfterValue: { label: 'lbl.spaceAfter', run: (v) => F.setBlockStyleProp('margin-bottom', v + 'pt'), value: (s) => Math.round(U.pxToPt(s.marginBottom || 0)) },
  });

  // Style shortcuts (Ctrl/Cmd+Alt+1..3, Ctrl/Cmd+Shift+N) and line spacing (Ctrl/Cmd+1/2/5)
  STYLES.forEach((s) => { if (s.shortcut) App.commands.bindKey(s.shortcut, 'style', s.id); });
  App.commands.bindKey('Mod+1', 'lineSpacing', 1);
  App.commands.bindKey('Mod+2', 'lineSpacing', 2);
  App.commands.bindKey('Mod+5', 'lineSpacing', 1.5);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && F.painter) F.stopPainter();
    if ((App.isMac ? e.metaKey : e.ctrlKey) && e.shiftKey && e.code === 'KeyV') E()._pasteTextOnly = true; // native paste follows
  }, true);
}

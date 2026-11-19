/* Qalam — tashkeel (Arabic diacritics) tools:
 *   • remove the diacritics from the selection or from the whole document (removeTashkeel / removeTashkeelDoc);
 *   • put a haraka on the letter before the caret from a small palette (haraka). Clicking a vowel replaces the vowel
 *     the letter already has (clicking the same one again takes it off); shadda toggles and combines with a vowel.
 * The palette lives in Insert › Symbols › Tashkeel (see ui/ribbon-spec.ts). */
namespace App {
  const Sel = App.sel;
  const E = () => App.editor;

  const SHADDA = '\u0651';
  /** The palette, in the usual order: three short vowels, sukun, shadda, the three tanween. */
  export const HARAKAT = [
    ['\u064E', 'fatha'], ['\u064F', 'damma'], ['\u0650', 'kasra'], ['\u0652', 'sukun'], [SHADDA, 'shadda'],
    ['\u064B', 'fathatan'], ['\u064C', 'dammatan'], ['\u064D', 'kasratan'],
  ];
  // What "remove diacritics" takes off: tanween, harakat, shadda, sukun, the small marks after them, the dagger alef and
  // the Quranic annotation marks. Not U+0653–U+0655 (madda and hamza above/below): those are part of letters such as آ أ إ
  // when the text is decomposed, so removing them would change the letter itself.
  const MARKS = /[\u064B-\u0652\u0656-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g;
  const isMark = (ch: string) => !!ch && /^[\u064B-\u0652\u0656-\u065F\u0670]$/.test(ch);
  const isVowel = (ch: string) => /^[\u064B-\u0650\u0652]$/.test(ch); // every palette mark but shadda
  const isArabicLetter = (ch: string) => !!ch && /^[\u0620-\u063F\u0641-\u064A\u066E\u066F\u0671-\u06D3\u06D5\u06EE\u06EF\u06FA-\u06FC\u06FF]$/.test(ch);

  /** Text inside a non-editable piece (a page break, a field) is left alone. */
  const editable = (n: Node) => { const c = (n.parentElement as HTMLElement)?.closest('[contenteditable]'); return !c || c.getAttribute('contenteditable') !== 'false'; };

  function strip(nodes: Text[]) {
    let n = 0;
    for (const t of nodes) {
      if (!editable(t)) continue;
      const out = t.data.replace(MARKS, () => { n++; return ''; });
      if (out !== t.data) t.data = out;
    }
    return n;
  }

  /** The text node and offset right before the caret, looking back past empty nodes and inline elements in the block. */
  function before(r: Range): { node: Text; offset: number } | null {
    const c = r.startContainer, o = r.startOffset;
    if (c.nodeType === 3 && o > 0) return { node: c as Text, offset: o };
    const blk = Sel.blockOf(c, o);
    if (!blk) return null;
    const w = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT);
    let last: Text = null, n: Text;
    const probe = document.createRange();
    probe.setStart(c, o);
    while ((n = w.nextNode() as Text)) {
      if (!n.length) continue;
      if (probe.comparePoint(n, n.length) > 0) break; // n ends after the caret
      last = n;
    }
    return last ? { node: last, offset: last.length } : null;
  }

  export const tashkeel = {
    MARKS,
    /** Remove the diacritics from the selection, or from the whole document (or the header/footer being edited). */
    remove(whole?: boolean) {
      let count = 0;
      E().change(() => {
        const r = Sel.range();
        if (whole || !r || r.collapsed) {
          const root = Sel.root();
          const nodes: Text[] = [];
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let n;
          while ((n = w.nextNode())) nodes.push(n);
          count = strip(nodes);
          return;
        }
        const { nodes, range } = Sel.textNodes(r);
        count = strip(nodes);
        if (nodes.length) {
          const nr = document.createRange();
          nr.setStart(nodes[0], 0);
          const l = nodes[nodes.length - 1];
          nr.setEnd(l, l.length);
          Sel.select(nr);
        } else Sel.select(range);
      });
      App.ui.toast(App.t(count ? 'tash.removedN' : 'tash.none', { n: count }));
      return count;
    },

    /** Put a haraka on the letter before the caret (or before the end of the selection). */
    apply(mark: string) {
      if (!mark) return;
      const r0 = Sel.range();
      if (!r0) { E().focus(); return; }
      E().change(() => {
        const r = r0.cloneRange();
        r.collapse(false);
        const at = before(r);
        const d = at && at.node.data;
        let s = at ? at.offset : 0;
        while (s > 0 && isMark(d[s - 1])) s--;
        if (!at || !isArabicLetter(d[s - 1])) { E().typeText(mark); return; } // nothing to put it on: type it as it is
        let e = at.offset;
        while (e < d.length && isMark(d[e])) e++;          // marks right after the caret belong to the same letter
        const old = d.slice(s, e);
        let shadda = old.includes(SHADDA);
        let vowel = Array.from(old).find(isVowel) || '';
        const rest = Array.from(old).filter((ch) => ch !== SHADDA && !isVowel(ch)).join('');
        if (mark === SHADDA) shadda = !shadda;
        else vowel = vowel === mark ? '' : mark;
        const cluster = (shadda ? SHADDA : '') + vowel + rest;
        at.node.replaceData(s, e - s, cluster);
        Sel.caret(at.node, s + cluster.length);
      });
    },
  };

  App.commands.registerAll({
    tashkeel: { label: 'cmd.tashkeel', tip: 'tip.tashkeel', icon: 'tashkeel', run: () => {} }, // the ribbon button only opens the palette
    haraka: { label: 'cmd.tashkeel', icon: 'tashkeel', run: (m) => tashkeel.apply(m) },
    removeTashkeel: { label: 'cmd.removeTashkeel', tip: 'tip.removeTashkeel', icon: 'removeTashkeel', run: () => tashkeel.remove(false) },
    removeTashkeelDoc: { label: 'cmd.removeTashkeelDoc', icon: 'removeTashkeel', run: () => tashkeel.remove(true) },
  });
}

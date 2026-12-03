/* Qalam — styles of the document content (paragraph styles, lists, tables...).
 * Kept as a string so the same CSS is used on screen, when printing and inside exported HTML files.
 * The .doc class is set on the editor and on header/footer areas. */
namespace App {
  export const docCSS = `
@counter-style arabic-alpha { system: alphabetic; symbols: "أ" "ب" "ت" "ث" "ج" "ح" "خ" "د" "ذ" "ر" "ز" "س" "ش" "ص" "ض" "ط" "ظ" "ع" "غ" "ف" "ق" "ك" "ل" "م" "ن" "هـ" "و" "ي"; suffix: ". "; }
@counter-style arabic-abjad { system: fixed; symbols: "أ" "ب" "ج" "د" "هـ" "و" "ز" "ح" "ط" "ي" "ك" "ل" "م" "ن" "س" "ع" "ف" "ص" "ق" "ر" "ش" "ت" "ث" "خ" "ذ" "ض" "ظ" "غ"; suffix: ". "; }
@counter-style paren-decimal { system: extends decimal; suffix: ") "; }
.doc { color: #000; font-size: 14pt; line-height: 1.24; white-space: pre-wrap; overflow-wrap: break-word;
  text-align: start; tab-size: 36pt; -moz-tab-size: 36pt; font-kerning: normal; }
.doc p { margin: 0 0 8pt; }
.doc h1, .doc h2, .doc h3, .doc h4, .doc h5, .doc h6 { font-weight: 600; line-height: 1.2; color: #2F5496; }
.doc h1 { font-size: 1.45em; margin: 12pt 0 4pt; }
.doc h2 { font-size: 1.2em; margin: 8pt 0 3pt; }
.doc h3 { font-size: 1.08em; margin: 6pt 0 2pt; color: #1F3763; }
.doc h4 { font-size: 1em; margin: 6pt 0 2pt; font-style: italic; }
.doc h5, .doc h6 { font-size: 1em; margin: 4pt 0 2pt; }
.doc .st-title { font-size: 2.4em; line-height: 1.1; margin: 0 0 4pt; font-weight: 400; color: #000; }
.doc .st-subtitle { font-size: 1.1em; color: #5A5A5A; margin: 0 0 10pt; }
.doc .st-quote { font-style: italic; color: #404040; text-align: center; margin: 10pt 0.6in; }
.doc .st-intense { font-style: italic; color: #2F5496; text-align: center; margin: 18pt 0.6in;
  padding: 10pt 0; border-top: 1px solid #2F5496; border-bottom: 1px solid #2F5496; }
.doc .st-nospace { margin: 0; }
.doc .st-code { font-family: Menlo, Consolas, "Courier New", monospace; font-size: 0.85em; background: #f4f4f4; margin: 0; padding: 0 4pt; }
.doc ul, .doc ol { margin: 0 0 8pt; padding-inline-start: 0.5in; }
.doc li { margin: 0; }
.doc li > ul, .doc li > ol { margin: 0; }
.doc ul ul { list-style-type: circle; } .doc ul ul ul { list-style-type: square; }
.doc ol ol { list-style-type: lower-alpha; } .doc ol ol ol { list-style-type: lower-roman; }
.doc table { border-collapse: collapse; width: 100%; table-layout: fixed; margin: 0; }
.doc td, .doc th { border: 1px solid #000; padding: 1pt 5.4pt; vertical-align: top; overflow-wrap: break-word; }
.doc th { font-weight: 600; }
.doc td > p, .doc th > p { margin: 0; }
.doc table.tbl-plain td, .doc table.tbl-plain th { border: 1px dashed #c3cbd9; }
.doc table.tbl-header:not([data-tsv]) tr:first-child > td, .doc table.tbl-header:not([data-tsv]) tr:first-child > th { background: #D9E2F3; font-weight: 600; }
/* table styles (editor/table-styles.ts): All Borders over a style draws a full grid over its lines */
.doc table.tbl-allb:not(.tbl-plain):not([data-tsprev]) > * > tr:not(.pg-spacer) > :is(td, th) { border: 1px solid #000; }
.doc tr.pg-spacer > td { border-top: none; border-bottom: none; border-left: none; border-right: none; padding: 0; background: transparent; }
.doc img { max-width: 100%; max-height: var(--content-h, 9in); vertical-align: baseline; }
.doc a { color: #0563C1; text-decoration: underline; }
.doc hr { border: none; border-top: 1px solid #8c8c8c; margin: 6pt 0; height: 0; }
.doc blockquote { margin: 0 0 8pt; padding-inline-start: 12pt; border-inline-start: 3px solid #c8c8c8; }
.doc pre { font-family: Menlo, Consolas, "Courier New", monospace; font-size: 0.8em; margin: 0 0 8pt; white-space: pre-wrap; }
.doc sub, .doc sup { font-size: 0.65em; line-height: 0; }
.doc .page-break { height: 0; margin: 0; padding: 0; position: relative; user-select: none; -webkit-user-select: none; }
.doc .col-break { height: 0; margin: 0; padding: 0; position: relative; user-select: none; -webkit-user-select: none; break-after: column; -webkit-column-break-after: always; }
.doc .sect-break { height: 0; margin: 0; padding: 0; position: relative; user-select: none; -webkit-user-select: none; } /* a section break (sections.ts) */
.doc .cols { margin: 0; } /* columns (columns.ts): a section, laid out one box per page; a paragraph split at a page edge goes on without its first-line indent */
.doc .cols [data-cont] { margin-top: 0 !important; text-indent: 0 !important; }
.doc .cols li[data-cont] { list-style: none; }
.doc .fld-page, .doc .fld-pages { white-space: nowrap; }
.doc ins { text-decoration: underline; color: var(--tc, #c42b1c); }
.doc del { text-decoration: line-through; color: var(--tc, #c42b1c); }
/* shapes (Insert › Shapes): floating shapes are positioned relative to their paragraph */
.doc :is(p,h1,h2,h3,h4,h5,h6,li,pre,blockquote):has(.shape) { position: relative; }
.doc .shape { position: absolute; display: block; box-sizing: border-box; transform-origin: 50% 50%; line-height: normal; white-space: normal;
  text-indent: 0; text-align: start; font-weight: 400; font-style: normal; text-decoration: none; letter-spacing: normal; }
.doc .shape[data-wrap="inline"] { position: relative; display: inline-block; vertical-align: bottom; left: 0 !important; top: 0 !important; }
.doc .shape > svg { position: absolute; left: 0; top: 0; overflow: visible; }
.doc .shape > .shape-text { position: absolute; display: flex; flex-direction: column; justify-content: center; box-sizing: border-box;
  padding: 4.8px 9.6px; overflow: hidden; white-space: pre-wrap; overflow-wrap: break-word; line-height: 1.2; outline: none; }
.doc .shape[data-valign="top"] > .shape-text { justify-content: flex-start; }
.doc .shape[data-valign="bottom"] > .shape-text { justify-content: flex-end; }
.doc .shape.sh-shadow > svg { filter: drop-shadow(2px 3px 2.5px rgba(0,0,0,.35)); }
.doc .shape[data-shape="picture"][data-wrap="inline"] { vertical-align: baseline; }
.doc .shape > .pic-box { position: absolute; inset: 0; display: block; overflow: hidden; }
.doc .shape > .pic-box > img { position: absolute; display: block; max-width: none; max-height: none; margin: 0; }
/* lists numbered 1. 1.1. 1.1.1. (Numbering › 1.1., or a Word list whose levels repeat the numbers above them): the
   list style "legal" is only a name; the numbers are counters drawn before each item, in the list's margin */
.doc ol[style*="list-style-type: legal"], .doc ol[style*="list-style-type: legal"] li > ol { list-style-type: legal; counter-reset: qlg; }
.doc ol[style*="list-style-type: legal"] > li, .doc ol[style*="list-style-type: legal"] li > ol > li { list-style-type: none; counter-increment: qlg; }
.doc ol[style*="list-style-type: legal"] > li::before, .doc ol[style*="list-style-type: legal"] li > ol > li::before { content: counters(qlg, ".") ".";
  display: inline-block; box-sizing: border-box; min-width: 0.5in; margin-inline-start: -0.5in; padding-inline-end: 0.4em; text-align: start;
  font-weight: normal; font-style: normal; text-decoration: none; }
/* hidden text (Word's Hidden font effect): kept, not shown (Show/Hide ¶ shows it) */
.doc [data-hidden] { display: none; }
/* a drop cap (Word's Insert › Drop Cap): the large first letter floats beside the first lines */
.doc span[data-dropcap] { float: left; float: inline-start; margin-inline-end: 3pt; }
/* …in a paragraph laid out on its own (flow-root): the page-break floats of the pagination (layout.ts) come earlier in the
   document, and a float may not sit higher than earlier ones, which would push the letter pages down */
.doc :is(p,h1,h2,h3,h4,h5,h6):has(> span[data-dropcap]) { display: flow-root; }
/* tabs laid out to a paragraph's tab stops (tabstops.ts): a box as wide as the way to the stop, its leader drawn
   from the stop back (so the dots of all lines end alike) */
.doc .st-tocheading { font-size: 1.45em; font-weight: 600; line-height: 1.2; color: #2F5496; margin: 12pt 0 4pt; } /* a table of contents (toc.ts): its title (TOC Heading) and entries (TOC 1–6) */
.doc .toc { margin: 0 0 8pt; }
.doc .toc p { margin: 0 0 5pt; }
.doc .toc .toc-2 { margin-inline-start: 11pt; } .doc .toc .toc-3 { margin-inline-start: 22pt; } .doc .toc .toc-4 { margin-inline-start: 33pt; }
.doc .toc .toc-5 { margin-inline-start: 44pt; } .doc .toc .toc-6 { margin-inline-start: 55pt; }
.doc .toc[data-toc*="cap:"] p { margin: 0; } /* a table of figures' entries (Word's Table of Figures style) */
.doc .st-caption { font-size: 0.82em; font-style: italic; color: #44546A; margin: 0 0 10pt; } /* Word's Caption style (captions.ts) */
.doc .fld-ref[data-show="numf"] { font-size: 0.65em; line-height: 0; vertical-align: super; } /* a note's number formatted as its mark */
.doc sup.note-ref { cursor: default; } /* footnotes and endnotes (notes.ts): a mark, and the notes as drawn */
.note p, .q-note p { margin: 0; }
.note .note-num, .q-note > :first-child > sup:first-child { font-size: 0.65em; line-height: 0; vertical-align: super; margin-inline-end: 0.3em; }
.notes { padding-top: 7pt; }
.notes::before, .q-endnotes::before, .q-notes hr { content: ""; display: block; width: 33%; max-width: 144pt; height: 0; border: 0; border-top: 0.75pt solid currentColor; margin: 0 0 4pt; }
.notes.cont::before { width: 100%; max-width: none; }
.q-endnotes { margin-top: 14pt; }
.q-notes { font-size: 0.85em; margin-top: 18pt; }
.doc [style*="--q-bars"] { background-image: var(--q-bars); background-repeat: no-repeat; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.doc .q-tab { white-space: pre; }
.doc .q-tab[style*="width"] { display: inline-block; position: relative; text-indent: 0; tab-size: 0; -moz-tab-size: 0; }
.doc .q-tab[data-leader]::after { position: absolute; left: 0; right: 0; top: 0; bottom: 0; overflow: hidden; white-space: nowrap;
  pointer-events: none; text-decoration: none; font-weight: normal; font-style: normal; }
.doc .q-tab[data-ldir="ltr"]::after { direction: rtl; }
.doc .q-tab[data-ldir="rtl"]::after { direction: ltr; }
.doc .q-tab[data-leader="dot"]::after { content: "${'.'.repeat(240)}"; letter-spacing: .12em; }
.doc .q-tab[data-leader="hyphen"]::after { content: "${'-'.repeat(200)}"; letter-spacing: .05em; }
.doc .q-tab[data-leader="middleDot"]::after { content: "${'·'.repeat(240)}"; letter-spacing: .12em; }
.doc .q-tab[data-leader="underscore"]::after, .doc .q-tab[data-leader="heavy"]::after { content: ""; top: auto; bottom: .2em; border-bottom: 1px solid currentColor; }
.doc .q-tab[data-leader="heavy"]::after { border-bottom-width: 2px; }
` + headingNumberCSS();

  /** Numbered headings (data-hnum, see format.ts): counters number them 1., 1.1., 1.1.1. … through the document in the
   *  heading's number style; a bulleted heading shows its data-hchar. */
  function headingNumberCSS() {
    const lv = [1, 2, 3, 4, 5, 6];
    // the counters live on the document; a heading sets the lower levels back to 0 with counter-set (a counter-reset on a
    // heading would start new counters that Chromium doesn't carry on to the headings after it); browsers without
    // counter-set (Safari before 17.2) reset them, which carries on there
    let css = '.doc { counter-reset: qh1 qh2 qh3 qh4 qh5 qh6; }\n', old = '';
    lv.forEach((n) => {
      const lower = lv.filter((k) => k > n).map((k) => 'qh' + k);
      const sel = `.doc h${n}[data-hnum]:not([data-hnum="bullet"])`;
      css += `${sel} { counter-increment: qh${n};${lower.length ? ` counter-set: ${lower.map((c) => c + ' 0').join(' ')};` : ''} }\n`;
      if (lower.length) old += `${sel} { counter-reset: ${lower.join(' ')}; }\n`;
    });
    css += `@supports not (counter-set: qh1 0) {\n${old}}\n`;
    css += '.doc :is(h1,h2,h3,h4,h5,h6)[data-hnum]::before { margin-inline-end: 0.45em; }\n';
    ['decimal', 'paren-decimal', 'arabic-indic', 'arabic-alpha', 'arabic-abjad', 'upper-roman', 'lower-roman', 'upper-alpha', 'lower-alpha'].forEach((st) => {
      const cs = st === 'paren-decimal' ? 'decimal' : st;
      lv.forEach((n) => {
        css += `.doc h${n}[data-hnum="${st}"]::before { content: ${lv.filter((k) => k <= n).map((k) => `counter(qh${k}, ${cs})`).join(' "." ')} "${st === 'paren-decimal' ? ')' : '.'}"; }\n`;
      });
    });
    return css + '.doc :is(h1,h2,h3,h4,h5,h6)[data-hnum="bullet"]::before { content: attr(data-hchar); }\n';
  }

  /* Extra on-screen-only rules (formatting marks, field shading...). */
  export const docScreenCSS = `
.doc .eq.eq-on { background: rgba(0, 0, 0, .06); box-shadow: 0 0 0 1px rgba(0, 0, 0, .16); } /* Word's math zone, while an equation is edited */
@media (hover: hover) { .doc .eq:not(.eq-on):hover { background: rgba(0, 0, 0, .035); } } /* not by touch: a phone keeps the last tapped object "hovered" */
.show-marks .doc p::after, .show-marks .doc h1::after, .show-marks .doc h2::after, .show-marks .doc h3::after,
.show-marks .doc h4::after, .show-marks .doc li::after { content: '¶'; color: #4a7fcb; font-weight: normal; font-style: normal; }
.show-marks .doc p:has(> br:last-child)::after, .show-marks .doc li:has(> br:last-child)::after,
.show-marks .doc h1:has(> br:last-child)::after, .show-marks .doc h2:has(> br:last-child)::after { content: none; }
.show-marks .doc p:has(> br:only-child)::before, .show-marks .doc li:has(> br:only-child)::before { content: '¶'; color: #4a7fcb; }
.show-marks .doc ol[style*="list-style-type: legal"] li:has(> br:only-child)::before { content: counters(qlg, ".") "."; color: inherit; }
.show-marks .doc [data-hidden] { display: inline; text-decoration: underline dotted #4a7fcb; }
.show-marks .doc .col-break::before { content: var(--cb-label, "Column Break"); position: absolute; inset-inline: 0; top: 2px;
  border-top: 1px dotted #4a7fcb; color: #4a7fcb; font: 9pt -apple-system, sans-serif; text-align: center; line-height: 1; padding-top: 2px; }
.show-marks .doc .sect-break::before { content: var(--sb-next, "Section Break (Next Page)"); position: absolute; inset-inline: 0; top: 2px;
  border-top: 3px double #4a7fcb; color: #4a7fcb; font: 9pt -apple-system, sans-serif; text-align: center; line-height: 1; padding-top: 2px; }
.show-marks .doc .sect-break[data-type="cont"] { min-height: 15px; }
.show-marks .doc .sect-break[data-type="cont"]::before { content: var(--sb-cont, "Section Break (Continuous)"); }
.show-marks .doc .sect-break[data-type="even"]::before { content: var(--sb-even, "Section Break (Even Page)"); }
.show-marks .doc .sect-break[data-type="odd"]::before { content: var(--sb-odd, "Section Break (Odd Page)"); }
.show-marks .doc .page-break::before { content: var(--pb-label, "Page Break"); position: absolute; inset-inline: 0; top: 2px;
  border-top: 1px dotted #4a7fcb; color: #4a7fcb; font: 9pt -apple-system, sans-serif; text-align: center; line-height: 1; padding-top: 2px; }
.doc .fld-page, .doc .fld-pages { background: rgba(0,0,0,.06); border-radius: 2px; }
.doc .fld-seq, .doc .fld-ref { cursor: default; border-radius: 2px; } /* captions' numbers and cross-references are fields: */
.doc .fld-seq:hover, .doc .fld-ref:hover { background: rgba(0,0,0,.09); } /* shaded under the mouse, as Word shades a field */
.doc .toc { cursor: default; border-radius: 2px; } /* a table of contents is a field: shaded under the mouse, as Word shades fields */
.doc .toc:hover { background: rgba(0,0,0,.04); box-shadow: 0 0 0 3px rgba(0,0,0,.04); }
/* Track Changes display modes (class on the editor) */
.doc.tc-all ins, .doc.tc-all ins *, .doc.tc-all del, .doc.tc-all del * { color: var(--tc, #c42b1c) !important; }
.doc.tc-all ins img, .doc.tc-all del img { outline: 2px solid var(--tc, #c42b1c); outline-offset: 1px; }
.doc.tc-all del img { opacity: .5; }
.doc.tc-simple ins, .doc.tc-none ins { text-decoration: none; color: inherit; }
.doc.tc-simple del, .doc.tc-none del, .doc.tc-original ins { display: none; }
.doc.tc-original del { text-decoration: none; color: inherit; }
.doc.tc-all table[data-tc] td, .doc.tc-all table[data-tc] th { color: var(--tc, #c42b1c); }
.doc.tc-all table[data-tc="ins"] td, .doc.tc-all table[data-tc="ins"] th { text-decoration: underline; }
.doc.tc-all table[data-tc="del"] td, .doc.tc-all table[data-tc="del"] th { text-decoration: line-through; }
.doc.tc-simple table[data-tc="del"], .doc.tc-none table[data-tc="del"], .doc.tc-original table[data-tc="ins"],
.doc.tc-simple hr[data-tc="del"], .doc.tc-none hr[data-tc="del"], .doc.tc-original hr[data-tc="ins"],
.doc.tc-simple .page-break[data-tc="del"], .doc.tc-none .page-break[data-tc="del"], .doc.tc-original .page-break[data-tc="ins"] { display: none; }
.doc.tc-all .page-break[data-tc]::after { content: ''; position: absolute; inset-inline: 0; top: 1px; border-top: 2px dashed var(--tc, #c42b1c); }
.doc.tc-all hr[data-tc] { border-top: 1px dashed var(--tc, #c42b1c); }
.show-marks .doc.tc-all [data-tc]::after { color: var(--tc, #c42b1c) !important; }
.show-marks .doc.tc-all [data-tc="del"]::after { text-decoration: line-through; }
/* comment anchors */
.doc span.cmt { background: rgba(255, 196, 0, .26); border-bottom: 1px solid rgba(214, 150, 0, .75); }
.doc span.cmt.cmt-on { background: rgba(255, 170, 0, .55); }
.doc.no-cmts span.cmt { background: none; border-bottom: none; }
::highlight(qalam-cmt-draft) { background-color: rgba(255, 170, 0, .5); }
@media print { .doc span.cmt { background: none !important; border-bottom: none !important; } }
.doc .shape { cursor: move; user-select: none; -webkit-user-select: none; }
.doc .shape.editing { cursor: text; }
.doc .shape.editing > .shape-text { user-select: text; -webkit-user-select: text; cursor: text; }
.doc .shape:not(.editing)::selection, .doc .shape:not(.editing) *::selection { background: transparent; }
/* equations (eq-model.ts, equations.ts): MathML in a math font, left to right inside Arabic text too; one alone in its
   paragraph is a display equation, centred as Word centres its math paragraphs */
.doc .eq { display: inline-block; direction: ltr; unicode-bidi: isolate; text-indent: 0; white-space: nowrap; font-style: normal;
  font-family: "Cambria Math", "STIX Two Math", math; line-height: normal; vertical-align: baseline; cursor: text; border-radius: 2px; }
.doc .eq math { font-family: inherit; font-size: 1em; }
.doc .eq .eq-b { font-weight: bold; }
.doc .eq mspace.eq-ph { border: 1px dotted #7f7f7f; }
.doc .eq .eq-hint::before { content: attr(data-hint); color: #7f7f7f; }
.doc .eq .eq-box { border: 1px solid; padding: 0.12em 0.18em; }
.doc .eq .eq-dbar { border-top: 0.2em double; padding-top: 0.08em; }
/* an equation array aligned at its & (eq-model.ts): WebKit follows columnalign; Chrome lays a cell's row out as a block,
   so the right-aligned cells push it to their end */
.doc .eq .eq-al mtd { padding-left: 0; padding-right: 0; } .doc .eq .eq-al mtd.eq-al-left { text-align: left; padding-left: 0.25em; }
:root:not(.eq-wk) .doc .eq .eq-al mtd.eq-al-right { display: flex; justify-content: flex-end; }
/* WebKit (Safari, the iPhone) puts a MathML accent too high above a letter: it comes down to it (equations.ts sets eq-wk) */
.eq-wk .doc .eq mo.eq-acc[stretchy="false"] { margin-bottom: -0.32em; }
.eq-wk .doc .eq mo.eq-acc[stretchy="false"]:is([data-acc="\u20D6"], [data-acc="\u20D7"], [data-acc="\u20E1"], [data-acc="\u20D0"], [data-acc="\u20D1"]) { margin-bottom: -0.12em; }
.doc :is(p, h1, h2, h3, h4, h5, h6, li, td, th):has(.eq[data-mode="display"]) { text-align: center !important; }
.doc :is(p, h1, h2, h3, h4, h5, h6, li, td, th):has(.eq[data-mode="display"][data-jc="left"]) { text-align: left !important; }
.doc :is(p, h1, h2, h3, h4, h5, h6, li, td, th):has(.eq[data-mode="display"][data-jc="right"]) { text-align: right !important; }
@media print { .doc .eq .eq-hint::before { content: none; } .doc .eq mspace.eq-ph { border-color: transparent; } }
/* a selected block of table cells (tables.ts): the cells are tinted, the text highlight in the table is hidden */
.doc table.q-cellsel-on ::selection { background: transparent; }
.doc td.q-cellsel, .doc th.q-cellsel { box-shadow: inset 0 0 0 100vmax rgba(0, 120, 215, .22);
  box-shadow: inset 0 0 0 100vmax color-mix(in srgb, Highlight 50%, transparent); }`;

  const style = document.createElement('style');
  style.id = 'doc-css';
  style.textContent = App.docCSS + App.docScreenCSS;
  document.head.appendChild(style);
}

/* Qalam — templates (File › New): the registry and the kit the templates are written with.
 *
 * A template is { id, cat, name: { ar, en, de }, page?, build }. build() runs with the language and the page geometry and
 * returns the document's HTML (or { html, header, footer }). It writes Qalam's own markup through the helpers below —
 * paragraphs with styled spans, tables, shapes, text boxes and pictures, exactly as the editor makes them — so a new
 * document from a template is an ordinary document that edits, prints and saves to Word like any other.
 *   • Text is given in the three languages: L('عربي', 'English', 'Deutsch') (German falls back to English, Arabic too).
 *   • Positions of shapes are logical: x runs from the start edge of the text column, so Arabic layouts come out mirrored.
 *   • Fonts are roles ('serif', 'display', 'kufi'…), each a list of fonts; the first one installed is written in, for the
 *     script of the language (Arabic templates get fonts that have Arabic letters).
 *   • Artwork is SVG drawn in code (templates/art.ts) and put in as pictures: Picture Format › Change Picture swaps in a photo.
 * Add a template:  App.tk.add({ id: 'x', cat: 'letters', name: L('…', '…', '…'), build: (c) => p(L('…', 'Hello', 'Hallo')) })
 * The gallery (ui/backstage.ts) shows the templates of the categories below in this order. */
namespace App {
  export type TplLang = 'ar' | 'en' | 'de';
  export type L3 = string | { ar?: string; en: string; de?: string };
  export interface TplGeom { PW: number; PH: number; ML: number; MR: number; MT: number; MB: number; CW: number; CH: number }
  export interface TplCtx { lang: TplLang; rtl: boolean; dir: string; S: string; E: string; g: TplGeom; us: boolean }
  /** Page of a template. size: 'paper' (A4 or Letter, the default paper of Options), a paper name or 'custom' (w × h in pt);
   *  m: margins in pt, one number or [top, bottom, start, end]; font / fs: the document's font (role) and size; hd / fd:
   *  header and footer distances (pt). */
  export interface TplPage { size?: string; w?: number; h?: number; land?: boolean; m?: number | number[]; font?: string; fs?: number; hd?: number; fd?: number; user?: boolean }
  export interface TplOut { html: string; header?: string; footer?: string }
  export interface TplDef {
    id: string; cat: string; name: L3;
    only?: TplLang[];   // shown only in these interface languages (a German DIN letter…)
    tags?: string;      // more words the gallery's search finds it by
    page?: TplPage | ((c: { lang: TplLang; us: boolean }) => TplPage);
    build: (c: TplCtx) => string | TplOut;
  }
  export interface TplRun { f?: string; sz?: number; c?: string; b?: boolean; i?: boolean; u?: boolean; caps?: boolean; ls?: number; bg?: string }
  export interface TplBlock { a?: string; mt?: number; mb?: number; lh?: number; ti?: number; ms?: number; me?: number; bt?: string; bb?: string; pt?: number; pb?: number; bg?: string; dir?: string }
  export interface TplBox { x: number; y: number; w: number; h: number }

  export const templates: TplDef[] = [];
  export const templateCats = [
    { id: 'basic', ar: 'أساسي', en: 'Basic', de: 'Allgemein' },
    { id: 'reports', ar: 'تقارير وأبحاث', en: 'Reports', de: 'Berichte' },
    { id: 'booksP', ar: 'كتب – عمودية', en: 'Books – Portrait', de: 'Bücher – Hochformat' },
    { id: 'booksL', ar: 'كتب – أفقية', en: 'Books – Landscape', de: 'Bücher – Querformat' },
    { id: 'letters', ar: 'رسائل', en: 'Letters', de: 'Briefe' },
    { id: 'resumes', ar: 'سير ذاتية', en: 'Resumes', de: 'Lebensläufe' },
    { id: 'flyers', ar: 'إعلانات وملصقات', en: 'Flyers & Posters', de: 'Flyer und Plakate' },
    { id: 'news', ar: 'نشرات إخبارية', en: 'Newsletters', de: 'Newsletter' },
    { id: 'cards', ar: 'بطاقات ودعوات', en: 'Cards & Invitations', de: 'Karten und Einladungen' },
    { id: 'envelopes', ar: 'أظرف', en: 'Envelopes', de: 'Briefumschläge' },
    { id: 'bcards', ar: 'بطاقات عمل', en: 'Business Cards', de: 'Visitenkarten' },
    { id: 'certs', ar: 'شهادات', en: 'Certificates', de: 'Urkunden' },
    { id: 'edu', ar: 'تعليم', en: 'Education', de: 'Schule und Lernen' },
    { id: 'business', ar: 'أعمال ونماذج', en: 'Business & Forms', de: 'Geschäft und Formulare' },
  ];

  /* ---------------- fonts: roles → candidates (the first installed wins) ---------------- */
  const FONTS: Record<string, string[]> = {
    sans: ['Helvetica Neue', 'Segoe UI', 'Arial'],
    modern: ['Avenir Next', 'Avenir', 'Segoe UI', 'Calibri', 'Arial'],
    geo: ['Futura', 'Century Gothic', 'Avenir Next', 'Trebuchet MS', 'Arial'],
    humanist: ['Gill Sans', 'Optima', 'Candara', 'Corbel', 'Trebuchet MS', 'Arial'],
    light: ['Avenir Next', 'Helvetica Neue', 'Calibri Light', 'Segoe UI', 'Arial'],
    serif: ['Georgia', 'Cambria', 'Times New Roman'],
    classic: ['Baskerville', 'Book Antiqua', 'Palatino', 'Georgia', 'Times New Roman'],
    didone: ['Didot', 'Constantia', 'Baskerville', 'Georgia', 'Times New Roman'],
    garamond: ['Hoefler Text', 'Garamond', 'Palatino', 'Book Antiqua', 'Georgia'],
    times: ['Times New Roman', 'Times', 'Georgia'],
    slab: ['Rockwell', 'American Typewriter', 'Georgia'],
    heavy: ['Arial Black', 'Impact', 'Arial'],
    condensed: ['Impact', 'Arial Narrow', 'Arial Black', 'Arial'],
    mono: ['Menlo', 'Consolas', 'Courier New'],
    typewriter: ['American Typewriter', 'Courier New', 'Courier'],
    script: ['Snell Roundhand', 'Palatino', 'Book Antiqua', 'Georgia'],
    rounded: ['Chalkboard', 'Comic Sans MS', 'Marker Felt', 'Trebuchet MS', 'Arial'],
    copper: ['Copperplate', 'Optima', 'Constantia', 'Georgia'],
  };
  const FONTS_AR: Record<string, string[]> = {
    sans: ['Geeza Pro', 'SF Arabic', 'Segoe UI', 'Noto Sans Arabic', 'Tahoma', 'Arial'],
    naskh: ['Noto Naskh Arabic', 'Amiri', 'Sakkal Majalla', 'Al Bayan', 'Traditional Arabic', 'Times New Roman'],
    kufi: ['Diwan Kufi', 'Noto Kufi Arabic', 'KufiStandardGK', 'Cairo', 'Sakkal Majalla', 'Tahoma', 'Arial'],
    display: ['Al Bayan', 'Noto Kufi Arabic', 'Cairo', 'Geeza Pro', 'Segoe UI', 'Tahoma', 'Arial'],
    thuluth: ['Diwan Thuluth', 'Aldhabi', 'Arabic Typesetting', 'DecoType Naskh', 'Al Bayan', 'Times New Roman'],
    playful: ['Farah', 'Baloo Bhaijaan 2', 'Tajawal', 'Geeza Pro', 'Tahoma', 'Arial'],
    mono: ['Courier New', 'Tahoma'],
  };
  // a Latin role used in an Arabic template: its nearest Arabic look
  const AR_OF: Record<string, string> = {
    sans: 'sans', modern: 'sans', geo: 'kufi', humanist: 'sans', light: 'sans', serif: 'naskh', classic: 'naskh', didone: 'naskh',
    garamond: 'naskh', times: 'naskh', slab: 'kufi', heavy: 'display', condensed: 'display', mono: 'mono', typewriter: 'naskh',
    script: 'thuluth', rounded: 'playful', copper: 'kufi',
  };

  const U = App.util;
  let cur: TplCtx = null;
  const fontCache = new Map<string, string>();
  function font(role: string): string {
    if (!role) return null;
    const ar = !!(cur && cur.rtl);
    const key = (ar ? 'a:' : 'l:') + role;
    if (fontCache.has(key)) return fontCache.get(key);
    const list = ar ? FONTS_AR[role] || FONTS_AR[AR_OF[role]] || FONTS_AR.sans : FONTS[role] || [role];
    const have = App.format.getFonts();
    let pick = list[list.length - 1];
    for (const f of list) { const x = have.find((h) => h.name === f); if (x && (!ar || x.arabic)) { pick = f; break; } }
    fontCache.set(key, pick);
    return pick;
  }
  const famCSS = (f: string) => (/[\s\d]/.test(f) ? `'${f}'` : f); // single quotes: it goes into a style="" attribute

  /* ---------------- text ---------------- */
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /** The text in the language of the template being made, else in the interface language (falls back to English). */
  function T(x: L3): string {
    if (x == null) return '';
    if (typeof x === 'string') return x;
    const v = x[cur ? cur.lang : App.i18n.lang];
    return v != null ? v : x.en;
  }
  /** Three-language text: L('عربي', 'English', 'Deutsch'). */
  const L = (ar: string, en: string, de?: string): L3 => ({ ar, en, de: de == null ? en : de });
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  /** Digits in the Arabic-Indic form for Arabic templates. */
  const N = (s: string | number) => (cur && cur.rtl ? String(s).replace(/[0-9]/g, (d) => AR_DIGITS[+d]) : String(s));

  function runCSS(r: TplRun): string {
    if (!r) return '';
    const o = [];
    if (r.f) o.push('font-family: ' + famCSS(font(r.f)));
    if (r.sz) o.push(`font-size: ${r.sz}pt`);
    if (r.c) o.push('color: ' + r.c);
    // Arabic has no heavy or condensed faces: the display fonts that stand in for them are set bold
    const b = r.b != null ? r.b : cur.rtl && /^(heavy|condensed|slab)$/.test(r.f || '') ? true : undefined;
    if (b) o.push('font-weight: bold'); else if (b === false) o.push('font-weight: normal');
    if (r.i) o.push('font-style: italic');
    if (r.u) o.push('text-decoration: underline');
    if (r.caps && !cur.rtl) o.push('text-transform: uppercase');
    if (r.ls && !cur.rtl) o.push(`letter-spacing: ${r.ls}pt`); // spacing would break the joins of Arabic letters
    if (r.bg) o.push('background-color: ' + r.bg);
    return o.join('; ');
  }
  function blockCSS(b: TplBlock): string {
    if (!b) return '';
    const o = [];
    if (b.a) o.push('text-align: ' + (b.a === 'start' ? cur.S : b.a === 'end' ? cur.E : b.a));
    if (b.mt != null) o.push(`margin-top: ${b.mt}pt`);
    if (b.mb != null) o.push(`margin-bottom: ${b.mb}pt`);
    if (b.lh) o.push(`line-height: ${U.round(b.lh * App.format.LH_BASE, 3)}`); // b.lh is Word's "multiple"
    if (b.ti) o.push(`text-indent: ${b.ti}pt`);
    if (b.ms) o.push(`margin-inline-start: ${b.ms}pt`);
    if (b.me) o.push(`margin-inline-end: ${b.me}pt`);
    if (b.bt) o.push('border-top: ' + b.bt);
    if (b.bb) o.push('border-bottom: ' + b.bb);
    if (b.pt) o.push(`padding-top: ${b.pt}pt`);
    if (b.pb) o.push(`padding-bottom: ${b.pb}pt`);
    if (b.bg) o.push('background-color: ' + b.bg);
    return o.join('; ');
  }
  const st = (css: string) => (css ? ` style="${css}"` : '');

  /** A run of text (escaped; \n is a line break) with character formatting. */
  function s(text: L3, r?: TplRun): string {
    const x = esc(T(text)).replace(/\n/g, '<br>');
    const css = runCSS(r);
    return css ? `<span style="${css}">${x}</span>` : x;
  }
  /** A paragraph of text. */
  const p = (text: L3, r?: TplRun, b?: TplBlock) => P(s(text, r), b);
  /** A paragraph of ready HTML (runs from s(), shapes, pictures). */
  function P(html: string, b?: TplBlock): string {
    const dir = b && b.dir ? ` dir="${b.dir}"` : '';
    return `<p${dir}${st(blockCSS(b))}>${html || '<br>'}</p>`;
  }
  /** A heading (h1–h4: they show in the Navigation pane and become Word's Heading styles). */
  const h = (level: number, text: L3, r?: TplRun, b?: TplBlock) => H(level, s(text, r), b);
  const H = (level: number, html: string, b?: TplBlock) => `<h${level}${st(blockCSS(b))}>${html || '<br>'}</h${level}>`;
  /** Title / Subtitle paragraph styles. */
  const title = (text: L3, r?: TplRun, b?: TplBlock) => `<p class="st-title"${st(blockCSS(b))}>${s(text, r)}</p>`;
  const subtitle = (text: L3, r?: TplRun, b?: TplBlock) => `<p class="st-subtitle"${st(blockCSS(b))}>${s(text, r)}</p>`;
  /** An empty paragraph (a gap) of a given height in pt. */
  const gap = (pt: number) => `<p style="margin: 0; line-height: ${U.round(pt, 1)}pt; font-size: ${U.round(Math.min(pt, 12), 1)}pt"><br></p>`;
  /** A bulleted (or numbered) list. */
  function ul(items: L3[], r?: TplRun, b?: TplBlock, o?: { ol?: boolean; type?: string }): string {
    const tag = o && o.ol ? 'ol' : 'ul';
    const lt = o && o.type ? ` style="list-style-type: ${o.type}"` : '';
    return `<${tag}${lt}>` + items.map((it) => `<li${st(blockCSS(b))}>${s(it, r)}</li>`).join('') + `</${tag}>`;
  }
  const pageBreak = () => '<div class="page-break" contenteditable="false"></div>';
  const fldPage = (r?: TplRun) => { const css = runCSS(r); return `<span class="fld-page" contenteditable="false"${st(css)}>1</span>`; };

  /* ---------------- tables ---------------- */
  interface TplCell { h: string; bg?: string; cs?: number; rs?: number; va?: string }
  /** A table: column widths in % (or any proportion), rows of cells (HTML, or { h, bg, cs, rs, va }).
   *  o.grid draws all borders; by default it has none (a layout table); o.rowH: row heights in px. */
  function table(widths: number[], rows: (string | TplCell)[][], o?: { grid?: boolean; rowH?: (number | null)[]; cls?: string; tstyle?: string }): string {
    o = o || {};
    const total = widths.reduce((a, b) => a + b, 0) || 1;
    const cols = widths.map((w) => `<col style="width: ${U.round((w / total) * 100, 3)}%">`).join('');
    const cls = (o.cls || '') + (o.grid ? '' : ' tbl-plain');
    const ts = o.tstyle ? ` data-tstyle="${o.tstyle}"` : '';
    const body = rows.map((row, ri) => {
      const rh = o.rowH && o.rowH[ri] ? ` style="height: ${o.rowH[ri]}px"` : '';
      return `<tr${rh}>` + row.map((c) => {
        const cell: TplCell = typeof c === 'string' ? { h: c } : c;
        const a = (cell.cs > 1 ? ` colspan="${cell.cs}"` : '') + (cell.rs > 1 ? ` rowspan="${cell.rs}"` : '');
        const css = [cell.bg ? 'background-color: ' + cell.bg : '', cell.va ? 'vertical-align: ' + cell.va : ''].filter(Boolean).join('; ');
        const inner = /^\s*<(p|h\d|ul|ol|table)\b/i.test(cell.h || '') ? cell.h : P(cell.h || '');
        return `<td${a}${st(css)}>${inner}</td>`;
      }).join('') + '</tr>';
    }).join('');
    return `<table class="${cls.trim()}"${ts}><colgroup>${cols}</colgroup><tbody>${body}</tbody></table>`;
  }

  /* ---------------- shapes, text boxes, pictures ---------------- */
  const r2 = (v: number) => U.round(v, 2);
  /** Physical left of a box given from the start edge (Arabic templates mirror). */
  const leftOf = (b: TplBox, mirror = true) => r2(mirror && cur.rtl ? cur.g.CW - b.x - b.w : b.x);
  let zNext = 1;
  interface ShapeOpt { line?: string; lw?: number; wrap?: string; z?: number; rot?: number; shape?: string; adj?: number[]; flip?: string; mirror?: boolean; shadow?: boolean; dash?: string }
  function shapeOpen(type: string, b: TplBox, o: ShapeOpt, extra: string): string {
    const wrap = o.wrap || 'behind';
    const z = o.z || zNext++;
    const pos = wrap === 'inline' ? '' : `left: ${leftOf(b, o.mirror !== false)}px; top: ${r2(b.y)}px; `;
    const a = (o.rot ? ` data-rot="${o.rot}"` : '') + (o.adj ? ` data-adj="${o.adj.join(',')}"` : '') + (o.flip ? ` data-flip="${o.flip}"` : '') + (o.shadow ? ' data-shadow="1"' : '') + (o.dash ? ` data-dash="${o.dash}"` : '');
    return `<span class="shape" contenteditable="false" data-shape="${type}" data-wrap="${wrap}" data-z="${z}"${a}${extra} style="${pos}width: ${r2(b.w)}px; height: ${r2(b.h)}px">`;
  }
  /** A filled shape (a rectangle unless o.shape says otherwise), behind the text unless o.wrap says otherwise. */
  function rect(b: TplBox, fill: string, o?: ShapeOpt): string {
    o = o || {};
    const line = o.line || 'none';
    return shapeOpen(o.shape || 'rect', b, o, ` data-fill="${fill ? fill.toUpperCase() : 'none'}" data-line="${line === 'none' ? 'none' : line.toUpperCase()}" data-lw="${o.lw || 1.33}"`) + '</span>';
  }
  /** A line from the box's start-top corner to its end-bottom corner (b.h = 0: horizontal). */
  function line(b: TplBox, color: string, lw = 1.33, o?: ShapeOpt): string {
    o = o || {};
    return shapeOpen('line', b, o, ` data-fill="none" data-line="${color.toUpperCase()}" data-lw="${lw}"`) + '</span>';
  }
  interface TboxOpt extends ShapeOpt { fill?: string; va?: string; a?: string; c?: string; sz?: number; r?: TplRun }
  /** A text box: html is inline content (runs from s(), lines separated by <br>). */
  function tbox(b: TplBox, html: string, o?: TboxOpt): string {
    o = o || {};
    const fill = o.fill || 'none', line = o.line || 'none';
    const css = [`color: ${o.c || '#000000'}`, 'text-align: ' + (o.a === 'center' ? 'center' : o.a === 'end' ? cur.E : o.a === 'justify' ? 'justify' : cur.S), `font-size: ${o.sz || 12}pt`].join('; ');
    const head = shapeOpen(o.shape || 'textbox', b, Object.assign({ wrap: 'front' }, o), ` data-fill="${fill === 'none' ? 'none' : fill.toUpperCase()}" data-line="${line === 'none' ? 'none' : line.toUpperCase()}" data-lw="${o.lw || 1}" data-valign="${o.va || 'top'}"`);
    return `${head}<span class="shape-text" dir="${cur.dir}" style="${css}">${html}</span></span>`;
  }
  interface PicOpt extends ShapeOpt { pgeo?: string; line?: string; lw?: number; alt?: string; shadow?: boolean }
  /** A picture from an SVG drawing (art.ts) or any image URL; o.wrap 'inline' puts it in the line like a character. */
  function pic(b: TplBox, svgOrURL: string, o?: PicOpt): string {
    o = o || {};
    const src = /^data:|^https?:/.test(svgOrURL) ? svgOrURL : svgURI(svgOrURL);
    const extra = (o.pgeo ? ` data-pgeo="${o.pgeo}"` : '') + (o.line ? ` data-line="${o.line.toUpperCase()}" data-lw="${o.lw || 1}"` : '');
    const head = shapeOpen('picture', b, Object.assign({}, o, { shadow: false }), extra + (o.shadow ? ' data-shadow="1"' : ''));
    return `${head}<span class="pic-box"><img src="${src}" alt="${esc(o.alt || '')}" draggable="false"></span></span>`;
  }
  /** A picture in the line of text, in a paragraph of its own. */
  const picP = (w: number, h: number, svg: string, b?: TplBlock, o?: PicOpt) => P(pic({ x: 0, y: 0, w, h }, svg, Object.assign({ wrap: 'inline' }, o)), Object.assign({ mb: 0 }, b));
  function svgURI(svg: string): string {
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  }
  /** The paragraph that carries a page's shapes: put it first on the page, its top-left is the top-left of the text column.
   *  Without html it is a tiny empty line (still a place for the cursor). */
  const anchor = (shapes: string, html?: string, b?: TplBlock) => html ? P(shapes + html, Object.assign({ mt: 0, mb: 0 }, b)) : `<p style="margin: 0; font-size: 2pt; line-height: 2pt">${shapes}<br></p>`;
  /** A thin coloured line (a paragraph with only a bottom border); inset (pt) shortens it on both sides (a centred rule). */
  const rule = (color: string, weight = 1, mt = 0, mb = 8, inset?: number) =>
    `<p style="margin: ${mt}pt 0 ${mb}pt; font-size: 1pt; line-height: 1pt; border-bottom: ${weight}pt solid ${color}${inset ? `; margin-inline-start: ${inset}pt; margin-inline-end: ${inset}pt` : ''}"><span style="font-size: 1pt">&nbsp;</span></p>`;
  /** One line with html at the start and html at the end (a two-cell table without borders). */
  const split = (start: string, end: string, b?: TplBlock, widths = [50, 50]) =>
    table(widths, [[P(start, Object.assign({ mb: 0 }, b, { a: 'start' })), P(end, Object.assign({ mb: 0 }, b, { a: 'end' }))]]);
  /** A box covering the whole page, from the anchor at the top of the text column. */
  const fullPage = (): TplBox => ({ x: -(cur.rtl ? cur.g.MR : cur.g.ML), y: -cur.g.MT, w: cur.g.PW, h: cur.g.PH });
  /** A box the width of the page (edge to edge), from y (px below the top of the text column; the page's top is -MT). */
  const band = (y: number, h: number): TplBox => ({ x: -(cur.rtl ? cur.g.MR : cur.g.ML), y, w: cur.g.PW, h });

  /* ---------------- documents ---------------- */
  const pt2px = (v: number) => Math.round(U.ptToPx(v));
  const PAPER: Record<string, number[]> = { A4: [595.28, 841.89], Letter: [612, 792], A5: [419.53, 595.28], A3: [841.89, 1190.55], Tabloid: [792, 1224] };
  /** Is the paper of new documents a US size (Letter)? Templates then use US sizes (Letter, #10 envelope, 6 × 4 in…). */
  function usPaper() { return /^(Letter|Legal|Executive|Tabloid)$/.test(App.prefs.get('defPaper', 'A4')); }

  /** The new document a template makes, in a language: { id, html, header, footer, settings }. */
  function doc(def: TplDef, lang?: TplLang) {
    lang = lang || (App.i18n.lang as TplLang);
    if (!/^(ar|en|de)$/.test(lang)) lang = 'en';
    const us = usPaper();
    const pg: TplPage = (typeof def.page === 'function' ? def.page({ lang, us }) : def.page) || {};
    const rtl = lang === 'ar';
    let size = pg.size || 'paper';
    if (size === 'paper') size = us ? 'Letter' : 'A4';
    let [w, h] = size === 'custom' ? [pg.w, pg.h] : PAPER[size] || PAPER.A4;
    if (pg.land ? w < h : w > h && size !== 'custom') [w, h] = [h, w];
    const m = pg.m == null ? [72, 72, 72, 72] : typeof pg.m === 'number' ? [pg.m, pg.m, pg.m, pg.m] : pg.m;
    const [mStart, mEnd] = [m[2], m[3]];
    const margins = { top: m[0], bottom: m[1], left: rtl ? mEnd : mStart, right: rtl ? mStart : mEnd };
    const PW = pt2px(w), PH = pt2px(h), MT = pt2px(margins.top), MB = pt2px(margins.bottom), ML = pt2px(margins.left), MR = pt2px(margins.right);
    const g: TplGeom = { PW, PH, MT, MB, ML, MR, CW: PW - ML - MR, CH: PH - MT - MB };
    const c: TplCtx = { lang, rtl, dir: rtl ? 'rtl' : 'ltr', S: rtl ? 'right' : 'left', E: rtl ? 'left' : 'right', g, us };
    const prev = cur;
    cur = c; zNext = 1;
    let out: TplOut;
    try {
      const r = def.build(c);
      out = typeof r === 'string' ? { html: r } : r;
    } finally { cur = prev; }
    let settings: DocSettings = {
      size: size === 'custom' ? 'custom' : size, orientation: w > h ? 'landscape' : 'portrait', margins,
      headerDist: pg.hd || 36, footerDist: pg.fd || 36, dir: c.dir,
      font: withCtx(c, () => font(pg.font || 'sans')), fontSize: pg.fs || (rtl ? 13 : 11),
    };
    if (size === 'custom') { settings.width = U.round(Math.min(w, h), 2); settings.height = U.round(Math.max(w, h), 2); }
    if (pg.user) settings = Object.assign(App.files.defaultSettings(), pg.land ? { orientation: 'landscape' } : {}); // the settings of Options › New documents
    return { id: def.id, html: out.html, header: out.header || '', footer: out.footer || '', settings };
  }
  function withCtx<R>(c: TplCtx, fn: () => R): R { const prev = cur; cur = c; try { return fn(); } finally { cur = prev; } }

  /** Make a new document from a template (in the interface language), with the cursor in its first text. */
  async function open(def: TplDef) {
    const n = App.doc.untitledN;
    await App.files.newDoc(doc(def));
    if (App.doc.untitledN === n) return; // cancelled, or opened in a new window (the Mac and Windows apps)
    // the first paragraph of the first page with text of its own (not a text box's), else the first normal one
    const blocks: Element[] = [];
    for (const b of Array.from(App.editor.el.children)) { if (b.classList.contains('page-break')) break; blocks.push(b); }
    const own = (b: Element) => Array.from(b.childNodes).map((n) => (n.nodeType === 1 && (n as Element).classList.contains('shape') ? '' : n.textContent)).join('').trim();
    const leaves = blocks.flatMap((b) => (b.matches('p, h1, h2, h3, h4') ? [b] : Array.from(b.querySelectorAll('p, h1, h2, h3, h4, li'))));
    const target = leaves.find((b) => !b.closest('.shape') && own(b)) || leaves.find((b) => !b.closest('.shape') && (b as HTMLElement).style.fontSize !== '2pt');
    if (target) App.sel.caretStart(target);
  }
  /** Is a template shown in this interface language? */
  const shown = (def: TplDef, lang: string) => !def.only || def.only.includes(lang as TplLang);
  function add(...defs: TplDef[]) { defs.forEach((d) => { if (!templates.some((x) => x.id === d.id)) templates.push(d); }); }

  /** The current context (inside build()). */
  const ctx = () => cur;

  export const tk = {
    add, doc, open, shown, ctx, font, T, L, N, s, p, P, h, H, title, subtitle, gap, ul, pageBreak, fldPage, table,
    rect, line, tbox, pic, picP, svgURI, anchor, fullPage, band, rule, split, esc, usPaper, runCSS, blockCSS,
  };
}

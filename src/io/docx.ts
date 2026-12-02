/* Qalam — Microsoft Word (.docx) export & import.
 * Export walks the live document DOM and writes WordprocessingML (paragraph styles, runs, lists, tables,
 * images, links, page breaks, header/footer with page numbers, page size & margins).
 * Arabic: right-to-left paragraphs get <w:bidi/>, Arabic runs get <w:rtl/> plus complex-script
 * bold/italic/size (<w:bCs/>, <w:iCs/>, <w:szCs/>) so Word shows them exactly.
 * Review: tracked changes become <w:ins>/<w:del> (paragraph marks: <w:rPr><w:ins/></w:rPr> in pPr,
 * tables: <w:trPr><w:ins/>), comments go to comments.xml (+ commentsExtended.xml for replies and
 * resolved threads) with commentRangeStart/End and commentReference in the text. */
namespace App {
  const U = App.util;
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const WPS = 'http://schemas.microsoft.com/office/word/2010/wordprocessingShape';
  const A_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const NS = `xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="${A_NS}" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:wps="${WPS}" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"`;
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const tw = (pt) => Math.round(pt * 20); // points → twips
  const pxTw = (px) => Math.round(px * 15); // css px → twips
  const RTL_RE = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
  const LTR_RE = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;
  const HL = { FFFF00: 'yellow', '00FF00': 'green', '00FFFF': 'cyan', FF00FF: 'magenta', '0000FF': 'blue', FF0000: 'red', '000080': 'darkBlue', '008080': 'darkCyan', '008000': 'darkGreen', '800080': 'darkMagenta', '800000': 'darkRed', '808000': 'darkYellow', '808080': 'darkGray', C0C0C0: 'lightGray', '000000': 'black' };
  const HL_REV = Object.fromEntries(Object.entries(HL).map(([k, v]) => [v, k]));
  const STYLE_IDS = { normal: 'Normal', nospace: 'NoSpacing', h1: 'Heading1', h2: 'Heading2', h3: 'Heading3', h4: 'Heading4', title: 'Title', subtitle: 'Subtitle', quote: 'Quote', intense: 'IntenseQuote', code: 'Code', tocheading: 'TOCHeading', caption: 'Caption' };
  const BM_RE = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/; // what Word takes as a bookmark name

  function hex(c) {
    if (!c) return null;
    let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
    if (m) { let h = m[1]; if (h.length === 3) h = h.split('').map((x) => x + x).join(''); return h.toUpperCase(); }
    m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(c);
    if (m) { if (m[4] !== undefined && +m[4] === 0) return null; return [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, '0')).join('').toUpperCase(); }
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillStyle = c;
    return /^#/.test(ctx.fillStyle as string) ? (ctx.fillStyle as string).slice(1).toUpperCase() : null;
  }
  const ptOf = (v, el?) => {
    if (!v) return 0;
    if (/(em|%|rem)$/.test(v) && el) return U.pxToPt(parseFloat(getComputedStyle(el).fontSize));
    return App.format.ptOf(v);
  };

  /* =============================== EXPORT =============================== */
  function makeCtx(shared) { return { rels: [], shared }; }
  function addRel(ctx, type, target, external?) {
    const id = 'rId' + (100 + ctx.rels.length);
    ctx.rels.push({ id, type, target, external });
    return id;
  }
  function relsXml(rels) {
    return XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      rels.map((r) => `<Relationship Id="${r.id}" Type="${/^https?:/.test(r.type) ? r.type : RT + r.type}" Target="${esc(r.target)}"${r.external ? ' TargetMode="External"' : ''}/>`).join('') + '</Relationships>';
  }

  /** Load image bytes for every <img> (async), so XML generation can stay synchronous. */
  async function prepImages(roots, shared) {
    const imgs = [];
    roots.forEach((r) => r && r.querySelectorAll('img').forEach((i) => imgs.push(i)));
    for (const img of imgs) {
      try {
        let bytes = null, ext = 'png';
        const src = img.getAttribute('src') || '';
        const m = /^data:image\/([a-z+]+);base64,(.*)$/i.exec(src);
        if (m && /^(png|jpeg|jpg|gif)$/i.test(m[1])) { bytes = U.base64ToBytes(m[2]); ext = m[1].toLowerCase() === 'jpg' ? 'jpeg' : m[1].toLowerCase(); }
        else {
          if (!img.complete || !img.naturalWidth) await new Promise((res) => { img.onload = img.onerror = res; setTimeout(res, 3000); });
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || 1; c.height = img.naturalHeight || 1;
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); // the size given: WebKit draws an SVG at its viewBox size otherwise
          const blob = await new Promise<Blob>((res) => c.toBlob(res, 'image/png'));
          bytes = new Uint8Array(await blob.arrayBuffer());
        }
        const n = shared.media.length + 1;
        const name = `image${n}.${ext}`;
        shared.media.push({ name, bytes });
        const w = img.offsetWidth || img.naturalWidth || 100, h = img.offsetHeight || img.naturalHeight || 100;
        shared.images.set(img, { name, cx: Math.round(w * 9525), cy: Math.round(h * 9525) });
      } catch (e) { console.warn('image export failed', e); }
    }
  }

  function scriptRuns(text) {
    const out = [];
    let cur = null;
    for (const ch of text) {
      const d = RTL_RE.test(ch) ? 'r' : LTR_RE.test(ch) ? 'l' : null;
      if (!cur) { cur = { t: ch, d }; continue; }
      if (d && cur.d && d !== cur.d) { out.push(cur); cur = { t: ch, d }; }
      else { cur.t += ch; if (!cur.d) cur.d = d; }
    }
    if (cur) out.push(cur);
    return out;
  }

  /* ---- tracked changes ---- */
  const REV = { id: 1000 };
  const isoNow = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const revAttrs = (a, d) => `w:id="${++REV.id}" w:author="${esc(a || 'Qalam')}" w:date="${esc(d || isoNow())}"`;
  /** Revision context of a node: nearest <ins>/<del> (or the inserted/deleted table it is in). */
  function revOf(node, stop, o) {
    let ins = null, del = null;
    for (let n = node.nodeType === 3 ? node.parentNode : node; n && n !== stop && n.nodeType === 1; n = n.parentNode) {
      if (!ins && n.tagName === 'INS') ins = n;
      if (!del && n.tagName === 'DEL') del = n;
    }
    const pick = (e) => (e ? { a: e.getAttribute('data-a'), d: e.getAttribute('data-d') } : null);
    const r = { ins: pick(ins), del: pick(del) };
    if (o && o.rev) { if (o.rev.type === 'ins' && !r.ins) r.ins = o.rev; if (o.rev.type === 'del' && !r.del) r.del = o.rev; }
    return r;
  }
  function withRev(xml, rev) {
    if (!xml) return '';
    if (rev.del) xml = `<w:del ${revAttrs(rev.del.a, rev.del.d)}>${xml}</w:del>`;
    if (rev.ins) xml = `<w:ins ${revAttrs(rev.ins.a, rev.ins.d)}>${xml}</w:ins>`;
    return xml;
  }
  const blockRev = (b) => { const tc = b && b.getAttribute && b.getAttribute('data-tc'); return tc === 'ins' || tc === 'del' ? { type: tc, a: b.getAttribute('data-tca'), d: b.getAttribute('data-tcd') } : null; };
  const markRev = (rv) => (rv ? `<w:rPr><w:${rv.type} ${revAttrs(rv.a, rv.d)}/></w:rPr>` : '');

  /** Character formatting gathered from the HTML around a text run. */
  interface RunProps { b?: boolean; i?: boolean; u?: boolean; strike?: boolean; vert?: 'subscript' | 'superscript'; link?: boolean; color?: string; bg?: string; size?: number; font?: string; caps?: boolean; ls?: number; hidden?: boolean }
  function runProps(node, stop) {
    const p: RunProps = {};
    const chain = [];
    for (let n = node.nodeType === 3 ? node.parentNode : node; n && n !== stop && n.nodeType === 1; n = n.parentNode) chain.unshift(n);
    for (const e of chain) {
      const tag = e.tagName;
      if (e.hasAttribute('data-hidden')) p.hidden = true; // Word's hidden text
      if (tag === 'B' || tag === 'STRONG') p.b = true;
      if (tag === 'I' || tag === 'EM') p.i = true;
      if (tag === 'U') p.u = true;
      if (tag === 'S' || tag === 'STRIKE') p.strike = true; // <del> is a tracked deletion, not formatting
      if (tag === 'SUB') p.vert = 'subscript';
      if (tag === 'SUP') p.vert = 'superscript';
      if (tag === 'A') p.link = true;
      const s = e.style;
      if (!s || !e.getAttribute('style')) continue;
      // only an explicit value turns bold or italic off; inherit, unset and the like are left to the paragraph or table style
      if (/bold|[6-9]00/.test(s.fontWeight)) p.b = true; else if (/^(normal|lighter|[1-5]00)$/.test(s.fontWeight)) p.b = false;
      if (/italic|oblique/.test(s.fontStyle)) p.i = true; else if (s.fontStyle === 'normal') p.i = false;
      const td = s.textDecorationLine || s.textDecoration;
      if (td) { if (/underline/.test(td)) p.u = true; if (/line-through/.test(td)) p.strike = true; if (td === 'none') p.u = p.strike = false; }
      if (s.color) p.color = hex(s.color);
      if (s.backgroundColor) p.bg = hex(s.backgroundColor);
      if (s.fontSize) p.size = ptOf(s.fontSize, e);
      if (s.fontFamily) p.font = s.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      if (s.verticalAlign === 'super') p.vert = 'superscript';
      if (s.verticalAlign === 'sub') p.vert = 'subscript';
      if (s.textTransform === 'uppercase') p.caps = true; else if (s.textTransform === 'none') p.caps = false;
      if (s.letterSpacing) p.ls = s.letterSpacing === 'normal' ? 0 : ptOf(s.letterSpacing, e);
    }
    return p;
  }

  function rPrXml(p, rtl) {
    let x = '';
    if (p.link) x += '<w:rStyle w:val="Hyperlink"/>';
    if (p.font) { const f = esc(p.font); x += `<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:eastAsia="${f}" w:cs="${f}"/>`; }
    // bold or italic turned off (over a table style's, or a heading's): written as off, or the style's would show again
    if (p.b) x += '<w:b/><w:bCs/>'; else if (p.b === false) x += '<w:b w:val="0"/><w:bCs w:val="0"/>';
    if (p.i) x += '<w:i/><w:iCs/>'; else if (p.i === false) x += '<w:i w:val="0"/><w:iCs w:val="0"/>';
    if (p.caps) x += '<w:caps/>';
    if (p.strike) x += '<w:strike/>';
    if (p.hidden) x += '<w:vanish/>';
    if (p.color) x += `<w:color w:val="${p.color}"/>`;
    if (p.ls) x += `<w:spacing w:val="${Math.max(-1584, Math.min(1584, tw(p.ls)))}"/>`; // letter spacing (twips)
    if (p.size) { const hp = Math.max(2, Math.round(p.size * 2)); x += `<w:sz w:val="${hp}"/><w:szCs w:val="${hp}"/>`; }
    if (p.bg && HL[p.bg]) x += `<w:highlight w:val="${HL[p.bg]}"/>`;
    if (p.u) x += '<w:u w:val="single"/>';
    if (p.bg && !HL[p.bg]) x += `<w:shd w:val="clear" w:color="auto" w:fill="${p.bg}"/>`;
    if (p.vert) x += `<w:vertAlign w:val="${p.vert}"/>`;
    if (rtl) x += '<w:rtl/>';
    return x ? '<w:rPr>' + x + '</w:rPr>' : '';
  }

  /** The text formatting of an equation's runs: Word's math font, and the equation's size, colour and highlight. */
  function mathRPr(p: RunProps) {
    let x = '<w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/>';
    if (p.color) x += `<w:color w:val="${p.color}"/>`;
    if (p.size) { const hp = Math.max(2, Math.round(p.size * 2)); x += `<w:sz w:val="${hp}"/><w:szCs w:val="${hp}"/>`; }
    if (p.bg && HL[p.bg]) x += `<w:highlight w:val="${HL[p.bg]}"/>`;
    else if (p.bg) x += `<w:shd w:val="clear" w:color="auto" w:fill="${p.bg}"/>`;
    return `<w:rPr>${x}</w:rPr>`;
  }

  function textRun(seg, p, deleted) {
    let body = '';
    const tt = deleted ? 'w:delText' : 'w:t';
    seg.t.split(/(\t|\n)/).forEach((part) => {
      if (part === '\t') body += '<w:tab/>';
      else if (part === '\n') body += '<w:br/>';
      else if (part) body += `<${tt} xml:space="preserve">${esc(part)}</${tt}>`;
    });
    return body ? `<w:r>${rPrXml(p, seg.d === 'r')}${body}</w:r>` : '';
  }

  function isTrailingBr(br, block) {
    for (let n = br; n && n !== block; n = n.parentNode) {
      for (let s = n.nextSibling; s; s = s.nextSibling) {
        if (s.nodeType === 3 && s.data.length) return false;
        if (s.nodeType === 1 && !s.classList.contains('q-mark')) return false;
      }
    }
    return true;
  }

  function imageXml(img, ctx) {
    const info = ctx.shared.images.get(img);
    if (!info) return '';
    if (!info.rels) info.rels = new Map();
    let rid = info.rels.get(ctx);
    if (!rid) { rid = addRel(ctx, 'image', 'media/' + info.name); info.rels.set(ctx, rid); }
    const id = ++ctx.shared.docPr;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${info.cx}" cy="${info.cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>` +
      `<wp:docPr id="${id}" name="Picture ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
      `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${info.name}"/><pic:cNvPicPr/></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${info.cx}" cy="${info.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  function runsXml(nodes, ctx, block, o) {
    const walk = (n) => {
      if (n.nodeType === 3) {
        if (!n.data) return '';
        const p = runProps(n, block);
        const rev = revOf(n, block, o);
        const runs = (txt) => withRev(scriptRuns(txt.replace(/​/g, '')).map((s) => textRun(s, p, !!rev.del)).join(''), rev);
        const cp = ctx.capPart; // a caption's text after its number and separator: the bookmark of "Only caption text"
        if (cp && cp.phase === 1 && cp.tx && !rev.del) {
          const sep = /^[\s:.\-–—،؛]*/.exec(n.data)[0];
          if (sep.length < n.data.length) { cp.phase = 2; return (sep ? runs(sep) : '') + `<w:bookmarkStart w:id="${cp.tx.id}" w:name="${esc(cp.tx.name)}"/>` + runs(n.data.slice(sep.length)); }
        }
        return runs(n.data);
      }
      if (n.nodeType !== 1 || n.classList.contains('q-mark')) return '';
      const tag = n.tagName;
      if (tag === 'SUP' && n.classList.contains('note-ref')) { // a footnote or endnote mark (its note goes to footnotes.xml)
        const id = ctx.shared.notes && ctx.shared.notes.get(n);
        if (!id) return '';
        const k = n.getAttribute('data-kind') === 'end' ? 'endnote' : 'footnote', mk = n.getAttribute('data-mark');
        const run = `<w:r><w:rPr><w:rStyle w:val="${k === 'footnote' ? 'Footnote' : 'Endnote'}Reference"/></w:rPr>` +
          (mk ? `<w:${k}Reference w:customMarkFollows="1" w:id="${id}"/><w:t>${esc(mk)}</w:t>` : `<w:${k}Reference w:id="${id}"/>`) + '</w:r>';
        const xr = withRev(run, revOf(n, block, o));
        if (!n.id || !BM_RE.test(n.id)) return xr;
        const bid = (ctx.shared.bm = (ctx.shared.bm || 900000) + 1); // the mark a cross-reference points to (NOTEREF)
        return `<w:bookmarkStart w:id="${bid}" w:name="${esc(n.id)}"/>${xr}<w:bookmarkEnd w:id="${bid}"/>`;
      }
      if (tag === 'SUP' && n.classList.contains('note-num')) { // a note's own number at its start, and the space after it
        const k = ctx.noteKind === 'end' ? 'endnote' : 'footnote';
        return `<w:r><w:rPr><w:rStyle w:val="${k === 'footnote' ? 'Footnote' : 'Endnote'}Reference"/></w:rPr>${n.getAttribute('data-custom') ? `<w:t>${esc(n.textContent)}</w:t>` : `<w:${k}Ref/>`}</w:r><w:r><w:t xml:space="preserve"> </w:t></w:r>`;
      }
      if (tag === 'BR') return isTrailingBr(n, block) ? '' : withRev('<w:r><w:br/></w:r>', revOf(n, block, o));
      if (tag === 'IMG') return withRev(imageXml(n, ctx), revOf(n, block, o));
      if (n.classList.contains('fld-page') || n.classList.contains('fld-pages')) {
        const instr = n.classList.contains('fld-page') ? 'PAGE' : 'NUMPAGES';
        return `<w:fldSimple w:instr=" ${instr} ">${withRev(`<w:r>${rPrXml(runProps(n, block), false)}<w:t>${esc(n.textContent || '1')}</w:t></w:r>`, revOf(n, block, o))}</w:fldSimple>`;
      }
      if (tag === 'SPAN' && n.classList.contains('fld-seq') && App.captions) { // a caption's number: Word's SEQ field
        let x = withRev(seqXml(n, block), revOf(n, block, o));
        const cp = ctx.capPart;
        if (cp && cp.seq === n) { if (cp.ln) x += `<w:bookmarkEnd w:id="${cp.ln.id}"/>`; cp.phase = 1; }
        return x;
      }
      if (tag === 'SPAN' && n.classList.contains('fld-ref') && App.captions) return withRev(refXml(n, ctx, block), revOf(n, block, o)); // REF, PAGEREF, NOTEREF
      if (tag === 'SPAN' && n.classList.contains('eq') && App.eqOmml) return App.eqOmml.xml(n, mathRPr(runProps(n, block))); // an equation: OMML (eq-omml.ts)
      if (tag === 'SPAN' && n.classList.contains('shape')) return withRev(n.dataset.shape === 'picture' ? pictureXml(n, ctx) : n.dataset.shape === 'ink' ? inkXml(n, ctx) : shapeXml(n, ctx), revOf(n, block, o));
      if (tag === 'SPAN' && n.classList.contains('cmt')) {
        // comment anchor: range markers around the first/last piece, then the reference mark
        const inner = Array.from(n.childNodes).map(walk).join('');
        const info = ctx.shared.cmts && ctx.shared.cmts.get(n.getAttribute('data-cid'));
        if (!info) return inner;
        const pre = info.first === n ? info.ids.map((id) => `<w:commentRangeStart w:id="${id}"/>`).join('') : '';
        const post = info.last === n ? info.ids.map((id) => `<w:commentRangeEnd w:id="${id}"/><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${id}"/></w:r>`).join('') : '';
        return pre + inner + post;
      }
      if (tag === 'A' && n.getAttribute('href')) {
        const href = n.getAttribute('href');
        const inner = Array.from(n.childNodes).map(walk).join('');
        if (href.startsWith('#')) return `<w:hyperlink w:anchor="${esc(href.slice(1))}">${inner}</w:hyperlink>`;
        return `<w:hyperlink r:id="${addRel(ctx, 'hyperlink', href, true)}" w:history="1">${inner}</w:hyperlink>`;
      }
      if (App.sel.isBlockLevel(n)) return '';
      return Array.from(n.childNodes).map(walk).join('');
    };
    return nodes.map(walk).join('');
  }

  /* ---- shapes (Insert › Shapes) as DrawingML wordprocessing shapes ---- */
  const DASH_X = { dot: 'sysDot', sqdot: 'sysDot', dash: 'dash', dashdot: 'dashDot', longdash: 'lgDash' };
  function shapeXml(sh, ctx) {
    const S = App.shapes, def = S.defOf(sh);
    const { w, h } = S.size(sh);
    const emu = (px) => Math.round(px * 9525);
    const id = ++ctx.shared.docPr;
    const line = def.kind === 'line', fl = S.flips(sh), rot = S.rot(sh);
    // a box of text turned a quarter is written the way Word keeps vertical text, an upright box whose text runs top to
    // bottom (vert) or bottom to top (vert270): every program shows that, not all turn the text of a turned box
    const r360 = ((rot % 360) + 360) % 360, tx0 = S.textOf(sh);
    const vert = !line && tx0 && tx0.textContent.trim() && !fl.h && !fl.v ? (Math.abs(r360 - 90) < 0.01 ? 'vert' : Math.abs(r360 - 270) < 0.01 ? 'vert270' : '') : '';
    const bw = vert ? h : w, bh = vert ? w : h;
    const xa = (rot && !vert ? ` rot="${Math.round(rot * 60000)}"` : '') + (fl.h ? ' flipH="1"' : '') + (fl.v ? ' flipV="1"' : '');
    const names = App.shapeDefs.adjNames(def.id), adj = S.adj(sh);
    const gd = names.map((nm, i) => `<a:gd name="${nm}" fmla="val ${Math.round(adj[i])}"/>`).join('');
    const col = (c) => `<a:solidFill><a:srgbClr val="${hex(c) || '000000'}"/></a:solidFill>`;
    const fillX = line || sh.dataset.fill === 'none' || !hex(sh.dataset.fill) ? '<a:noFill/>' : col(sh.dataset.fill);
    const lc = sh.dataset.line, lw = parseFloat(sh.dataset.lw) || 1.33, ds = DASH_X[sh.dataset.dash];
    const ar = line ? sh.dataset.arrows || def.arrows || 'none' : 'none';
    const lnX = !lc || lc === 'none' ? '<a:ln><a:noFill/></a:ln>' :
      `<a:ln w="${emu(lw)}"${sh.dataset.dash === 'dot' ? ' cap="rnd"' : ''}>${col(lc)}${ds ? `<a:prstDash val="${ds}"/>` : ''}${/start|both/.test(ar) ? '<a:headEnd type="triangle"/>' : ''}${/end|both/.test(ar) ? '<a:tailEnd type="triangle"/>' : ''}</a:ln>`;
    const effX = sh.dataset.shadow === '1' ? '<a:effectLst><a:outerShdw blurRad="38100" dist="25400" dir="2700000" algn="tl" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="40000"/></a:srgbClr></a:outerShdw></a:effectLst>' : '';
    const spPr = `<wps:spPr><a:xfrm${xa}><a:off x="0" y="0"/><a:ext cx="${emu(bw)}" cy="${emu(bh)}"/></a:xfrm><a:prstGeom prst="${def.prst}"><a:avLst>${gd}</a:avLst></a:prstGeom>${fillX}${lnX}${effX}</wps:spPr>`;
    // text: one Word paragraph per line of the shape's text
    let txbx = '';
    const tx = S.textOf(sh);
    if (tx && (tx.textContent.trim() || tx.querySelector('img'))) {
      const dirAttr = tx.getAttribute('dir');
      const rtl = dirAttr === 'rtl' || (dirAttr !== 'ltr' && (U.strongDir(tx.textContent) || App.doc.settings.dir) === 'rtl');
      const ta = tx.style.textAlign || 'center';
      const phys = ta === 'start' ? (rtl ? 'right' : 'left') : ta === 'end' ? (rtl ? 'left' : 'right') : ta;
      const jc = phys === 'center' ? '<w:jc w:val="center"/>' : phys === 'justify' ? '<w:jc w:val="both"/>' : phys !== (rtl ? 'right' : 'left') ? '<w:jc w:val="right"/>' : '';
      const paras = tx.innerHTML.split(/<br\s*\/?>/i).map((part) => {
        const holder = document.createElement('div'), sp = tx.cloneNode(false);
        sp.innerHTML = part;
        holder.appendChild(sp);
        return `<w:p><w:pPr>${rtl ? '<w:bidi/>' : '<w:bidi w:val="0"/>'}${jc}</w:pPr>${runsXml(Array.from(sp.childNodes), ctx, holder, {})}</w:p>`;
      });
      if (paras.length > 1 && /<w:p><w:pPr>[^]*?<\/w:pPr><\/w:p>$/.test(paras[paras.length - 1])) paras.pop(); // trailing line break
      txbx = `<wps:txbx><w:txbxContent>${paras.join('')}</w:txbxContent></wps:txbx>`;
    }
    const va = sh.dataset.valign === 'top' ? 't' : sh.dataset.valign === 'bottom' ? 'b' : 'ctr';
    const bodyPr = line ? '<wps:bodyPr/>' : `<wps:bodyPr rot="0" vert="${vert || 'horz'}" wrap="square" lIns="91440" tIns="45720" rIns="91440" bIns="45720" anchor="${va}" anchorCtr="0"><a:noAutofit/></wps:bodyPr>`;
    const nv = line ? '<wps:cNvCnPr/>' : def.style === 'textbox' ? '<wps:cNvSpPr txBox="1"/>' : '<wps:cNvSpPr/>';
    const graphic = `<a:graphic><a:graphicData uri="${WPS}"><wps:wsp>${nv}${spPr}${txbx}${bodyPr}</wps:wsp></a:graphicData></a:graphic>`;
    const name = def.en.replace(/[:"]/g, '') + ' ' + id;
    return `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${drawingXml(sh, bw, bh, id, name, '', graphic, false, (w - bw) / 2, (h - bh) / 2)}</w:drawing></mc:Choice></mc:AlternateContent></w:r>`;
  }

  /** An ink drawing (Draw tab) as freeform shapes, one per pen (colour, thickness, highlighter), a path per stroke,
   *  all with the drawing's box. Word shows and edits them; Qalam opens them as ink again (inkFromGeom). */
  function inkXml(sh, ctx) {
    const S = App.shapes, I = App.ink;
    const { w, h } = S.size(sh), emu = (px) => Math.round(px * 9525);
    const { sx, sy } = I.scale(sh), fl = S.flips(sh), rot = S.rot(sh);
    const W = emu(w), H = emu(h), P = (x, y) => `<a:pt x="${Math.round(x * sx * 9525)}" y="${Math.round(y * sy * 9525)}"/>`;
    const xa = (rot ? ` rot="${Math.round(rot * 60000)}"` : '') + (fl.h ? ' flipH="1"' : '') + (fl.v ? ' flipV="1"' : '');
    const groups = new Map();
    I.strokes(sh).forEach((st) => { const k = st.tool + st.color + st.w; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(st); });
    let out = '';
    groups.forEach((list) => {
      const s0 = list[0], id = ++ctx.shared.docPr;
      const paths = list.map((st) => {
        const p = st.pts;
        let d = `<a:moveTo>${P(p[0][0], p[0][1])}</a:moveTo>`;
        if (p.length === 1) d += `<a:lnTo>${P(p[0][0] + 0.05, p[0][1])}</a:lnTo>`;
        for (let i = 1; i < p.length - 1; i++) d += `<a:quadBezTo>${P(p[i][0], p[i][1])}${P((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2)}</a:quadBezTo>`;
        if (p.length > 1) d += `<a:lnTo>${P(p[p.length - 1][0], p[p.length - 1][1])}</a:lnTo>`;
        return `<a:path w="${W}" h="${H}" fill="none" extrusionOk="0">${d}</a:path>`;
      }).join('');
      const alpha = s0.tool === 'h' ? '<a:alpha val="50000"/>' : s0.tool === 'c' ? '<a:alpha val="82000"/>' : '';
      const spPr = `<wps:spPr><a:xfrm${xa}><a:off x="0" y="0"/><a:ext cx="${W}" cy="${H}"/></a:xfrm><a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>${paths}</a:pathLst></a:custGeom>` +
        `<a:noFill/><a:ln w="${emu(s0.w)}" cap="rnd"><a:solidFill><a:srgbClr val="${hex(s0.color) || '000000'}">${alpha}</a:srgbClr></a:solidFill><a:round/></a:ln></wps:spPr>`;
      const graphic = `<a:graphic><a:graphicData uri="${WPS}"><wps:wsp><wps:cNvSpPr/>${spPr}<wps:bodyPr/></wps:wsp></a:graphicData></a:graphic>`;
      out += `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${drawingXml(sh, w, h, id, 'Ink ' + id, '', graphic, false)}</w:drawing></mc:Choice></mc:AlternateContent></w:r>`;
    });
    return out;
  }

  /** <wp:inline> or <wp:anchor> (position, text wrapping, stacking) around a drawing. */
  /** dx, dy: where the box written (w × h) starts inside the shape's own box (a vertical text box keeps its centre). */
  function drawingXml(sh, w, h, id, name, descr, graphic, isPic, dx = 0, dy = 0) {
    const S = App.shapes, emu = (px) => Math.round(px * 9525), wrap = S.wrap(sh);
    const extent = `<wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>`;
    const docPr = `<wp:docPr id="${id}" name="${esc(name)}"${descr ? ` descr="${descr}"` : ''}/>`;
    const frame = isPic ? '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' : '<wp:cNvGraphicFramePr/>';
    if (wrap === 'inline') return `<wp:inline distT="0" distB="0" distL="0" distR="0">${extent}${docPr}${frame}${graphic}</wp:inline>`;
    // horizontal: from the edge of the text column where the anchor paragraph starts (Word measures from the
    // right in right-to-left paragraphs); vertical: from the top of the anchor paragraph
    const er = App.editor.el.getBoundingClientRect(), edX = App.layout.toDoc(er.left, er.top).x;
    let x = S.origin(sh).x - edX + (parseFloat(sh.style.left) || 0) + dx;
    const ap = S.anchorOf(sh);
    if (ap && getComputedStyle(ap).direction === 'rtl') x = App.layout.g.CW - x - w;
    const y = (parseFloat(sh.style.top) || 0) + dy;
    // Word has one relativeHeight order for the whole document: keep Behind Text objects below the ones above the text
    const z = Math.max(0, Math.round(parseFloat(sh.dataset.z) || 0)) + (wrap === 'behind' ? 0 : 1000);
    const d = (k, def) => emu(sh.dataset['dist' + k] != null ? +sh.dataset['dist' + k] : def);
    const poly = '<wp:wrapPolygon edited="0"><wp:start x="0" y="0"/><wp:lineTo x="0" y="21600"/><wp:lineTo x="21600" y="21600"/><wp:lineTo x="21600" y="0"/><wp:lineTo x="0" y="0"/></wp:wrapPolygon>';
    const wrapX = wrap === 'square' ? '<wp:wrapSquare wrapText="largest"/>' : wrap === 'tight' ? `<wp:wrapTight wrapText="largest">${poly}</wp:wrapTight>` : wrap === 'through' ? `<wp:wrapThrough wrapText="largest">${poly}</wp:wrapThrough>` : wrap === 'topBottom' ? '<wp:wrapTopAndBottom/>' : '<wp:wrapNone/>';
    return `<wp:anchor distT="${d('t', 0)}" distB="${d('b', 0)}" distL="${d('l', 12)}" distR="${d('r', 12)}" simplePos="0" relativeHeight="${251658240 + z * 1024}" behindDoc="${wrap === 'behind' ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/>` +
      `<wp:positionH relativeFrom="column"><wp:posOffset>${emu(x)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${emu(y)}</wp:posOffset></wp:positionV>` +
      `${extent}${wrapX}${docPr}${frame}${graphic}</wp:anchor>`;
  }

  /** A picture object: DrawingML picture with crop, colour adjustments, border, effects and alt text. */
  function pictureXml(sh, ctx) {
    const S = App.shapes, P = App.pictures;
    const img = sh.querySelector('img'), info = img && ctx.shared.images.get(img);
    if (!info) return '';
    if (!info.rels) info.rels = new Map();
    let rid = info.rels.get(ctx);
    if (!rid) { rid = addRel(ctx, 'image', 'media/' + info.name); info.rels.set(ctx, rid); }
    const { w, h } = S.size(sh);
    const emu = (px) => Math.round(px * 9525), n = (v, d) => (v == null || v === '' || isNaN(+v) ? d : +v);
    const id = ++ctx.shared.docPr, ds = sh.dataset;
    const descr = esc(img.getAttribute('alt') || '');
    const [cl, ct, cr, cb] = P.crop(sh);
    const srcRect = cl || ct || cr || cb ? `<a:srcRect l="${Math.round(cl * 100000)}" t="${Math.round(ct * 100000)}" r="${Math.round(cr * 100000)}" b="${Math.round(cb * 100000)}"/>` : '';
    let fx = '';
    const tr = n(ds.transp, 0), br = n(ds.bright, 0), co = n(ds.contrast, 0), sat = n(ds.sat, 100);
    if (tr) fx += `<a:alphaModFix amt="${Math.round((100 - tr) * 1000)}"/>`;
    if (ds.recolor === 'bw') fx += '<a:biLevel thresh="50000"/>';
    if (ds.recolor === 'sepia') fx += '<a:duotone><a:prstClr val="black"/><a:srgbClr val="D9C3A5"><a:tint val="50000"/><a:satMod val="180000"/></a:srgbClr></a:duotone>';
    if (ds.recolor === 'gray' || (sat === 0 && !ds.recolor)) fx += '<a:grayscl/>';
    if (ds.recolor === 'wash') fx += '<a:lum bright="70000" contrast="-70000"/>';
    else if (br || co) fx += `<a:lum${br ? ` bright="${Math.round(br * 1000)}"` : ''}${co ? ` contrast="${Math.round(co * 1000)}"` : ''}/>`;
    const fl = S.flips(sh), rot = S.rot(sh);
    const xa = (rot ? ` rot="${Math.round(rot * 60000)}"` : '') + (fl.h ? ' flipH="1"' : '') + (fl.v ? ' flipV="1"' : '');
    const geo = ds.pgeo === 'oval' ? 'ellipse' : ds.pgeo === 'round' ? 'roundRect' : ds.pgeo === 'diag' ? 'round2DiagRect' : 'rect';
    const lc = ds.line, lw = n(ds.lw, 0);
    const ln = lc && lc !== 'none' && lw > 0 && hex(lc) ? `<a:ln w="${emu(lw)}"><a:solidFill><a:srgbClr val="${hex(lc)}"/></a:solidFill>${DASH_X[ds.dash] ? `<a:prstDash val="${DASH_X[ds.dash]}"/>` : ''}</a:ln>` : '';
    let eff = '';
    if (ds.shadow === '1') eff += '<a:outerShdw blurRad="76200" dist="38100" dir="2700000" algn="tl" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="45000"/></a:srgbClr></a:outerShdw>';
    if (ds.shadow === 'c') eff += '<a:outerShdw blurRad="114300" dist="0" dir="0" algn="ctr" rotWithShape="0"><a:srgbClr val="000000"><a:alpha val="55000"/></a:srgbClr></a:outerShdw>';
    if (ds.reflect === '1') eff += '<a:reflection blurRad="6350" stA="38000" endPos="45000" dist="25400" dir="5400000" sy="-100000" algn="bl" rotWithShape="0"/>';
    if (n(ds.soft, 0)) eff += `<a:softEdge rad="${emu(n(ds.soft, 0))}"/>`;
    const spPr = `<pic:spPr><a:xfrm${xa}><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="${geo}"><a:avLst/></a:prstGeom>${ln}${eff ? `<a:effectLst>${eff}</a:effectLst>` : ''}</pic:spPr>`;
    const pic = `<pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${info.name}"${descr ? ` descr="${descr}"` : ''}/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr>` +
      `<pic:blipFill><a:blip r:embed="${rid}">${fx}</a:blip>${srcRect}<a:stretch><a:fillRect/></a:stretch></pic:blipFill>${spPr}</pic:pic>`;
    const graphic = `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">${pic}</a:graphicData></a:graphic>`;
    return `<w:r><w:drawing>${drawingXml(sh, w, h, id, 'Picture ' + id, descr, graphic, true)}</w:drawing></w:r>`;
  }

  function pPrXml(block, src, o, ctx?) {
    let x = '';
    let sid = o.num ? (block && block.className.match(/st-\w+/) ? STYLE_IDS[App.format.styleOf(block)] : 'ListParagraph') : block ? STYLE_IDS[App.format.styleOf(block)] : null;
    if (o.noteStyle && (!sid || sid === 'Normal')) sid = o.noteStyle; // a footnote's or endnote's paragraphs: Footnote Text
    if (sid && sid !== 'Normal') x += `<w:pStyle w:val="${sid}"/>`;
    if (o.num) x += `<w:numPr><w:ilvl w:val="${o.num.ilvl}"/><w:numId w:val="${o.num.id}"/></w:numPr>`;
    else if (ctx && block && /^H[1-6]$/.test(block.tagName) && block.getAttribute('data-hnum')) { // a numbered heading
      const num = headingNum(ctx.shared, block.getAttribute('data-hnum'), block.getAttribute('data-hchar'));
      x += `<w:numPr><w:ilvl w:val="${+block.tagName.charAt(1) - 1}"/><w:numId w:val="${num.id}"/></w:numPr>`;
    }
    const s = block && block.getAttribute('style') ? block.style : null;
    if (s) {
      // a border keeps its style, width (eighths of a point), colour and its distance from the text (padding)
      const KIND = { solid: 'single', double: 'double', dotted: 'dotted', dashed: 'dashed' };
      const bd = (side: string, Side: string, pad?: string) => {
        const kind = KIND[s['border' + Side + 'Style']];
        if (!kind) return '';
        const pt = ptOf(s['border' + Side + 'Width']) || 0.75;
        const sz = Math.max(2, Math.min(96, Math.round(pt * 8 * (kind === 'double' ? 1 / 3 : 1))));
        const space = Math.max(0, Math.min(31, Math.round(pad ? ptOf(s[pad]) : 1)));
        return `<w:${side} w:val="${kind}" w:sz="${sz}" w:space="${space}" w:color="${hex(s['border' + Side + 'Color']) || 'auto'}"/>`;
      };
      const b = bd('top', 'Top', 'paddingTop') + bd('left', 'Left') + bd('bottom', 'Bottom', 'paddingBottom') + bd('right', 'Right');
      if (b) x += `<w:pBdr>${b}</w:pBdr>`;
      const bg = hex(s.backgroundColor);
      if (bg) x += `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>`;
    }
    const stops = block && App.tabStops ? App.tabStops.of(block) : []; // the paragraph's tab stops (the ruler, Format › Tabs)
    if (stops.length) x += '<w:tabs>' + stops.map((st) => `<w:tab w:val="${st.type}"${st.leader ? ` w:leader="${st.leader}"` : ''} w:pos="${tw(st.pos)}"/>`).join('') + '</w:tabs>';
    const cs = getComputedStyle(src);
    const rtl = cs.direction === 'rtl';
    if (rtl) x += '<w:bidi/>';
    else if (App.doc.settings.dir !== 'ltr') x += '<w:bidi w:val="0"/>'; // Normal style is right-to-left
    if (s) {
      const sp = [];
      if (s.marginTop) sp.push(`w:before="${tw(ptOf(s.marginTop, block))}"`);
      if (s.marginBottom) sp.push(`w:after="${tw(ptOf(s.marginBottom, block))}"`);
      if (s.lineHeight) {
        const lh = s.lineHeight;
        const least = /^max\(.*?([\d.]+)(pt|px)\s*\)$/.exec(lh); // "At least": max(single spacing, the value)
        if (/^[\d.]+$/.test(lh)) sp.push(`w:line="${Math.round((parseFloat(lh) / App.format.LH_BASE) * 240)}" w:lineRule="auto"`);
        else if (least) sp.push(`w:line="${tw(ptOf(least[1] + least[2]))}" w:lineRule="atLeast"`);
        else if (/^[\d.]+(pt|px)$/.test(lh)) sp.push(`w:line="${tw(ptOf(lh))}" w:lineRule="exact"`); // a fixed line height is Word's "Exactly"
      }
      if (sp.length) x += `<w:spacing ${sp.join(' ')}/>`;
      if (!o.num) {
        const ms = ptOf(s.marginInlineStart) || ptOf(rtl ? s.marginRight : s.marginLeft);
        const me = ptOf(s.marginInlineEnd) || ptOf(rtl ? s.marginLeft : s.marginRight);
        const ti = ptOf(s.textIndent);
        const ind = [];
        if (ms) ind.push(`w:left="${tw(ms)}"`);
        if (me) ind.push(`w:right="${tw(me)}"`);
        if (ti > 0) ind.push(`w:firstLine="${tw(ti)}"`); else if (ti < 0) ind.push(`w:hanging="${tw(-ti)}"`);
        if (ind.length) x += `<w:ind ${ind.join(' ')}/>`;
      }
    }
    const a = App.editor.resolveAlign(cs.textAlign, cs.direction);
    const kashida = block && /^(low|medium|high)$/.test(block.getAttribute('data-kashida') || '') ? block.getAttribute('data-kashida') : null;
    if (a === 'center') x += '<w:jc w:val="center"/>';
    else if (a === 'justify') x += kashida ? `<w:jc w:val="${kashida}Kashida"/>` : '<w:jc w:val="both"/>'; // Arabic justified with kashida
    else if (a !== (rtl ? 'right' : 'left')) x += '<w:jc w:val="right"/>'; // "end" (Word swaps left/right inside bidi paragraphs)
    else if (block && /\bst-(quote|intense)\b/.test(block.className)) x += '<w:jc w:val="left"/>'; // these styles are centred: say "start"
    // the paragraph mark: an inserted/deleted mark, and the font size of a paragraph without text (an empty line keeps
    // its height in Word, which takes it from the mark)
    const rv = blockRev(block) || (o.rev ? o.rev : null);
    let mark = rv ? `<w:${rv.type} ${revAttrs(rv.a, rv.d)}/>` : '';
    // a numbered heading's number takes the look of the paragraph mark: give it the heading's own (a Word file's style)
    const hnum = !!block && /^H[1-6]$/.test(block.tagName) && block.hasAttribute('data-hnum');
    if (hnum) {
      const bs = block.style;
      if (bs.fontFamily) { const f = esc(bs.fontFamily.split(',')[0].replace(/["']/g, '').trim()); mark += `<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>`; }
      if (/bold|[6-9]00/.test(bs.fontWeight)) mark += '<w:b/><w:bCs/>'; else if (/^(normal|[1-5]00)$/.test(bs.fontWeight)) mark += '<w:b w:val="0"/><w:bCs w:val="0"/>';
      if (bs.fontStyle === 'italic') mark += '<w:i/><w:iCs/>'; else if (bs.fontStyle === 'normal') mark += '<w:i w:val="0"/><w:iCs w:val="0"/>';
      if (hex(bs.color)) mark += `<w:color w:val="${hex(bs.color)}"/>`;
    }
    if (block && block.style.fontSize && (hnum || !Array.from(block.childNodes).some((n: any) => (n.nodeType === 3 ? n.data.replace(/\u200B/g, '').trim() : n.nodeType === 1 && !n.classList.contains('shape') && n.tagName !== 'BR' && n.textContent.trim())))) {
      const hp = Math.max(2, Math.round(ptOf(block.style.fontSize, block) * 2));
      mark += `<w:sz w:val="${hp}"/><w:szCs w:val="${hp}"/>`;
    }
    if (mark) x += `<w:rPr>${mark}</w:rPr>`;
    if (o.sectPr) x += o.sectPr; // the section (columns) that ends with this paragraph
    return x ? '<w:pPr>' + x + '</w:pPr>' : '';
  }

  function paraXml(block, ctx, o, nodes?) {
    const src = block || o.styleSource;
    let list = nodes || Array.from(block.childNodes), pre = '';
    // a drop cap at the start of the paragraph: Word keeps it in a paragraph of its own (a frame) just before
    const dc = block && list.find((n) => n.nodeType === 1 && n.hasAttribute('data-dropcap'));
    if (dc && list.slice(0, list.indexOf(dc)).every((n) => (n.nodeType === 3 ? !n.data.trim() : n.nodeType === 1 && n.classList.contains('q-mark')))) {
      const lines = Math.max(1, Math.min(10, +dc.getAttribute('data-lines') || 3)), lh = ptOf(dc.style.lineHeight) || lines * 13.8;
      const rtl = getComputedStyle(block).direction === 'rtl';
      pre = `<w:p><w:pPr><w:keepNext/><w:framePr w:dropCap="${dc.getAttribute('data-dropcap') === 'margin' ? 'margin' : 'drop'}" w:lines="${lines}" w:wrap="around" w:vAnchor="text" w:hAnchor="text"/>` +
        `${rtl ? '<w:bidi/>' : ''}<w:spacing w:after="0" w:line="${tw(lh)}" w:lineRule="exact"/></w:pPr>${runsXml(Array.from(dc.childNodes), ctx, block, o)}</w:p>`;
      list = list.filter((n) => n !== dc);
    }
    const bm = bookmarkOf(block, ctx);
    // a caption whose label and number, or text, a cross-reference shows: a bookmark of its own around that part
    const part = block && ctx && ctx.shared && ctx.shared.capParts ? ctx.shared.capParts.get(block) : null;
    let cp = null, open = '', close = '';
    if (part) {
      const mk = (name) => (name ? { id: (ctx.shared.bm = (ctx.shared.bm || 900000) + 1), name } : null);
      cp = { seq: block.querySelector('span.fld-seq'), ln: mk(part.ln), tx: mk(part.tx), phase: 0 };
      if (cp.ln) open = `<w:bookmarkStart w:id="${cp.ln.id}" w:name="${esc(cp.ln.name)}"/>`;
    }
    const outer = ctx ? ctx.capPart : null;
    if (ctx) ctx.capPart = cp;
    const runs = runsXml(list, ctx, block || o.styleSource, o);
    if (ctx) ctx.capPart = outer;
    if (cp) {
      if (cp.ln && cp.phase === 0) close += `<w:bookmarkEnd w:id="${cp.ln.id}"/>`; // no number found: to the end
      if (cp.tx && cp.phase < 2) close += `<w:bookmarkStart w:id="${cp.tx.id}" w:name="${esc(cp.tx.name)}"/>`;
      if (cp.tx) close += `<w:bookmarkEnd w:id="${cp.tx.id}"/>`;
    }
    return pre + `<w:p>${pPrXml(block, src, o, ctx)}${bm ? `<w:bookmarkStart w:id="${bm.id}" w:name="${esc(bm.name)}"/>` : ''}${open}${runs}${close}${bm ? `<w:bookmarkEnd w:id="${bm.id}"/>` : ''}</w:p>`;
  }

  /* ---- captions and cross-references (captions.ts) ---- */
  /** A field as Word writes it: begin, its instruction, separate, its result (in the formatting around it), end. */
  function fieldXml(instr, result, p) {
    const rpr = rPrXml(p, false);
    const res = scriptRuns(result || '').map((sg) => textRun(sg, p, false)).join('');
    return `<w:r>${rpr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rpr}<w:instrText xml:space="preserve"> ${esc(instr)} </w:instrText></w:r>` +
      `<w:r>${rpr}<w:fldChar w:fldCharType="separate"/></w:r>${res}<w:r>${rpr}<w:fldChar w:fldCharType="end"/></w:r>`;
  }
  const SEQ_FMT = { decimal: 'ARABIC', 'lower-alpha': 'alphabetic', 'upper-alpha': 'ALPHABETIC', 'lower-roman': 'roman', 'upper-roman': 'ROMAN', 'arabic-indic': 'HindiArabic', 'arabic-alpha': 'ArabicAlpha', 'arabic-abjad': 'ArabicAbjad' };
  /** A caption's number: SEQ Label \* format (spaces in the label become _, as Word writes it); with chapter numbers,
   *  STYLEREF n \s, the separator and SEQ … \s n, which counts from 1 again after each Heading n. */
  function seqXml(n, block) {
    const C = App.captions, o = C.numOf(n), p = runProps(n, block);
    const id = (n.getAttribute('data-seq') || 'Figure').replace(/\s+/g, '_');
    const txt = n.textContent || '1', sw = ` \\* ${SEQ_FMT[o.fmt] || 'ARABIC'}`;
    if (!o.chap) return fieldXml(`SEQ ${id}${sw}`, txt, p);
    const sep = C.SEPS[o.sep], i = txt.lastIndexOf(sep);
    const sepX = sep === '-' ? `<w:r>${rPrXml(p, false)}<w:noBreakHyphen/></w:r>` : scriptRuns(sep).map((sg) => textRun(sg, p, false)).join(''); // as Word: a hyphen that keeps 1-1 on one line
    return fieldXml(`STYLEREF ${o.chap} \\s`, i > 0 ? txt.slice(0, i) : '1', p) + sepX +
      fieldXml(`SEQ ${id}${sw} \\s ${o.chap}`, i > 0 ? txt.slice(i + sep.length) : txt, p);
  }
  /** A cross-reference: REF (text, a heading's number \r \n \w, above/below \p), PAGEREF or NOTEREF (\f: formatted)
   *  to its target's bookmark (\h: a hyperlink); with no target any more, its text. */
  function refXml(n, ctx, block) {
    const C = App.captions, show = n.getAttribute('data-show') || 'text', tg = C.target(n);
    let p = runProps(n, block);
    const txt = n.textContent || '';
    if (!tg || !BM_RE.test(tg.id)) return scriptRuns(txt).map((sg) => textRun(sg, p, false)).join('');
    const part = ctx.shared.capParts && ctx.shared.capParts.get(tg);
    const name = part && show === 'labnum' && part.ln ? part.ln : part && show === 'text' && part.tx ? part.tx : tg.id;
    const h = n.hasAttribute('data-link') ? ' \\h' : '';
    const note = tg.matches('sup.note-ref');
    let instr = `REF ${name}${h}`;
    if (show === 'page') instr = `PAGEREF ${name}${h}`;
    else if (show === 'pos') instr = `REF ${name} \\p${h}`;
    else if (note) { instr = `NOTEREF ${name}${show === 'numf' ? ' \\f' : ''}${h}`; if (show === 'numf') p = Object.assign({}, p, { vert: 'superscript' }); }
    else if (show === 'num') instr = `REF ${name} \\r${h}`;
    else if (show === 'numn') instr = `REF ${name} \\n${h}`;
    else if (show === 'numw') instr = `REF ${name} \\w${h}`;
    return fieldXml(instr, txt, p);
  }
  /** A paragraph's bookmark: a heading a table of contents points to (_Toc…), or one with an id a link points to. */
  function bookmarkOf(block, ctx) {
    if (!block || !ctx || !ctx.shared) return null;
    const sh = ctx.shared;
    const name = (sh.tocNames && sh.tocNames.get(block)) || (block.id && BM_RE.test(block.id) ? block.id : null);
    if (!name) return null;
    sh.bm = (sh.bm || 900000) + 1;
    return { id: sh.bm, name };
  }

  /** A table of contents as Word keeps it: a TOC field in a Table of Contents content control, its title first, each
   *  entry a TOC 1–6 paragraph linking to its heading's bookmark, the page number a PAGEREF field after a right tab. */
  function tocXml(toc, ctx, o, title) {
    const T = App.toc, opts = T.optsOf(toc), fig = !!opts.cap; // fig: a table of figures (\c "Label", or \a: without labels and numbers)
    const entries = Array.from(toc.querySelectorAll('.toc-e')) as HTMLElement[];
    const instr = fig ? `TOC \\h \\z \\${opts.lab === false ? 'a' : 'c'} "${esc(opts.cap.replace(/\s+/g, '_'))}"${opts.pages ? '' : ' \\n'}` : `TOC \\o "1-${opts.levels}" \\h \\z \\u${opts.pages ? '' : ' \\n'}`;
    const begin = `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${instr} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>`;
    const end = '<w:r><w:fldChar w:fldCharType="end"/></w:r>';
    const g = App.layout.g, cw = tw(U.pxToPt(g ? g.CW : 602));
    const bidi = App.doc.settings.dir !== 'ltr' ? '<w:bidi/>' : '';
    let xml = title && !fig ? paraXml(title, ctx, Object.assign({}, o, { styleSource: title })) : '';
    if (!entries.length) xml += `<w:p>${begin}<w:r><w:t>${esc(App.t(fig ? 'tof.none' : 'toc.none'))}</w:t></w:r>${end}</w:p>`;
    entries.forEach((e, i) => {
      const lvl = Math.max(1, Math.min(6, +e.getAttribute('data-level') || 1));
      const h = T.headingOf(e), name = h && ctx.shared.tocNames ? ctx.shared.tocNames.get(h) : null;
      const te = e.querySelector('.toc-t'), pg = e.querySelector('.toc-pg');
      const text = scriptRuns((te ? te.textContent : e.textContent) || '').map((sg) => textRun(sg, {}, false)).join('');
      let page = '';
      if (pg) {
        page = opts.right ? '<w:r><w:tab/></w:r>' : '<w:r><w:t xml:space="preserve"> </w:t></w:r>';
        page += name ? `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGEREF ${name} \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>${esc(pg.textContent)}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`
          : `<w:r><w:t>${esc(pg.textContent)}</w:t></w:r>`;
      }
      const tabs = pg && opts.right ? `<w:tabs><w:tab w:val="right"${opts.leader ? ` w:leader="${opts.leader}"` : ''} w:pos="${cw}"/></w:tabs>` : '';
      const inner = name ? `<w:hyperlink w:anchor="${esc(name)}" w:history="1">${text}${page}</w:hyperlink>` : text + page;
      xml += `<w:p><w:pPr><w:pStyle w:val="${fig ? 'TableofFigures' : 'TOC' + lvl}"/>${tabs}${bidi}</w:pPr>${i === 0 ? begin : ''}${inner}${i === entries.length - 1 ? end : ''}</w:p>`;
    });
    if (fig) return xml; // Word keeps a table of figures as a field in the text, not in a content control
    return `<w:sdt><w:sdtPr><w:docPartObj><w:docPartGallery w:val="Table of Contents"/><w:docPartUnique/></w:docPartObj></w:sdtPr><w:sdtContent>${xml}</w:sdtContent></w:sdt>`;
  }

  function newNum(ctx) {
    const n = { id: ctx.shared.nums.length + 1, levels: [] };
    ctx.shared.nums.push(n);
    return n;
  }
  /** The numbering of numbered headings (data-hnum): one per number style, its levels are Heading 1…6. */
  function headingNum(shared, v, ch) {
    shared.hnums = shared.hnums || {};
    const key = v + (v === 'bullet' ? ch || '•' : '');
    if (!shared.hnums[key]) {
      const n = { id: shared.nums.length + 1, heading: true, levels: [] };
      for (let d = 0; d < 6; d++) n.levels[d] = v === 'bullet' ? { tag: 'UL', type: `"${ch || '•'}"` } : { tag: 'OL', type: v };
      shared.nums.push(n);
      shared.hnums[key] = n;
    }
    return shared.hnums[key];
  }

  function listXml(list, ctx, o, depth, num) {
    num = num || newNum(ctx);
    if (!num.levels[depth]) num.levels[depth] = { tag: list.tagName, type: list.style.listStyleType || getComputedStyle(list).listStyleType, start: Math.max(0, parseInt(list.getAttribute('start'), 10) || 1) };
    let x = '';
    for (const li of list.children) {
      if (li.tagName !== 'LI') continue;
      const inline = [], rest = [];
      for (const c of li.childNodes) {
        if (c.nodeType === 1 && (App.sel.isBlockLevel(c) || c.classList.contains('page-break'))) rest.push(c); else inline.push(c);
      }
      const no = Object.assign({}, o, { num: { id: num.id, ilvl: Math.min(depth, 8) }, styleSource: li });
      if (inline.some((n) => n.nodeType === 1 || n.data.trim()) || !rest.length) x += paraXml(li, ctx, no, inline);
      for (const c of rest) {
        if (c.tagName === 'UL' || c.tagName === 'OL') x += listXml(c, ctx, o, depth + 1, num);
        else if (App.sel.isLeafBlock(c)) x += paraXml(c, ctx, Object.assign({}, no, { styleSource: c }));
        else x += blocksXml(c, ctx, o);
      }
    }
    return x;
  }

  /** Merged cells: colspan → gridSpan; rowspan → vMerge="restart" on the cell, then an empty vMerge cell in each row
   *  below it that it covers (Word keeps one cell per row). */
  function tableXml(tbl, ctx, o) {
    const G = App.tables.grid(tbl); // rows without the pagination spacers
    if (!G.rows.length) return '';
    const rtl = getComputedStyle(tbl).direction === 'rtl';
    const plain = tbl.classList.contains('tbl-plain');
    // a table style (Table Design › Table Styles): its definition goes to styles.xml, its options to tblLook; set to
    // No Border, every cell gets nil borders, which win over the style's
    const tstyle = App.tableStyles && App.tableStyles.byId(tbl.getAttribute('data-tstyle'));
    if (tstyle) ctx.shared.tstyles.add(tstyle.id);
    const header = !tstyle && tbl.classList.contains('tbl-header'); // Qalam's shaded header row (a table without a style)
    const rev = blockRev(tbl) || o.rev || null; // inserted/deleted table: every row and run is a revision
    const grid = App.tables.measure(tbl, G).map((px) => Math.max(15, pxTw(px))); // column widths
    const total = grid.reduce((a, b) => a + b, 0);
    const centered = tbl.style.marginInlineStart === 'auto' || tbl.style.marginLeft === 'auto';
    const tblW = tbl.offsetWidth ? pxTw(tbl.offsetWidth) : total; // the table's own width, borders included (reopens the same)
    const look = tstyle ? lookXml(App.tableStyles.lookOf(tbl)) : '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>';
    // over a style, No Border puts nil borders on every cell and All Borders single ones, which win over the style's
    const cellBorders = !tstyle ? '' : plain ? '<w:tcBorders>' + ['top', 'left', 'bottom', 'right'].map((b) => `<w:${b} w:val="nil"/>`).join('') + '</w:tcBorders>'
      : tbl.classList.contains('tbl-allb') ? '<w:tcBorders>' + ['top', 'left', 'bottom', 'right'].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join('') + '</w:tcBorders>' : '';
    let x = `<w:tbl><w:tblPr><w:tblStyle w:val="${tstyle ? tstyle.id : plain ? 'TableNormal' : 'TableGrid'}"/>${rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="${tblW}" w:type="dxa"/>${centered ? '<w:jc w:val="center"/>' : ''}<w:tblLayout w:type="fixed"/>${look}</w:tblPr>`;
    x += '<w:tblGrid>' + grid.map((w) => `<w:gridCol w:w="${w}"/>`).join('') + '</w:tblGrid>';
    G.rows.forEach((_, ri) => {
      const rowH = parseFloat(G.rows[ri].style.height) || 0; // a row height set by resizing the table: Word's "at least"
      const trPr = (rowH > 0 ? `<w:trHeight w:val="${pxTw(rowH)}" w:hRule="atLeast"/>` : '') + (ri === 0 && header ? '<w:tblHeader/>' : '') + (rev ? `<w:${rev.type} ${revAttrs(rev.a, rev.d)}/>` : '');
      x += '<w:tr>' + (trPr ? `<w:trPr>${trPr}</w:trPr>` : '');
      for (let col = 0; col < G.cols;) {
        const c = G.m[ri][col];
        if (!c) { col++; continue; } // past the end of a short row
        const p = G.pos.get(c);
        col += p.cs;
        let tcPr = `<w:tcW w:w="${grid.slice(p.c, p.c + p.cs).reduce((a, b) => a + b, 0)}" w:type="dxa"/>`;
        if (p.cs > 1) tcPr += `<w:gridSpan w:val="${p.cs}"/>`;
        if (p.rs > 1) tcPr += p.r === ri ? '<w:vMerge w:val="restart"/>' : '<w:vMerge/>';
        tcPr += cellBorders;
        const bg = hex(c.style.backgroundColor) || (p.r === 0 && header ? 'D9E2F3' : null);
        if (bg) tcPr += `<w:shd w:val="clear" w:color="auto" w:fill="${bg}"/>`;
        const va = c.style.verticalAlign;
        if (va === 'middle' || va === 'bottom') tcPr += `<w:vAlign w:val="${va === 'middle' ? 'center' : 'bottom'}"/>`;
        if (p.r !== ri) { x += `<w:tc><w:tcPr>${tcPr}</w:tcPr><w:p/></w:tc>`; continue; } // covered by the merged cell above
        let inner = blocksXml(c, ctx, Object.assign({}, o, { styleSource: c, rev }));
        if (!inner.trim().endsWith('</w:p>') && !inner.trim().endsWith('<w:p/>')) inner += '<w:p/>';
        if (ri === 0 && header) inner = inner.replace(/<w:r>(?!<w:rPr>)/g, '<w:r><w:rPr><w:b/><w:bCs/></w:rPr>');
        x += `<w:tc><w:tcPr>${tcPr}</w:tcPr>${inner}</w:tc>`;
      }
      x += '</w:tr>';
    });
    return x + '</w:tbl>';
  }

  function blocksXml(container, ctx, o, nodes?) {
    let xml = '';
    let inline = [];
    // o.sectPrLast: a section ends with these blocks (its sectPr goes into the last paragraph, or a paragraph of its own)
    const sectPr = o.sectPrLast;
    if (sectPr) o = Object.assign({}, o, { sectPrLast: undefined });
    const list = (nodes || Array.from(container.childNodes)) as any[];
    const lastEl = sectPr ? list.filter((n) => n.nodeType === 1 && !n.classList.contains('q-endnotes') && !n.classList.contains('q-mark')).pop() : null;
    let placed = false;
    const flush = () => {
      if (inline.some((n) => n.nodeType === 1 || n.data.trim())) xml += paraXml(null, ctx, Object.assign({}, o, { styleSource: o.styleSource || container }), inline);
      inline = [];
    };
    for (const n of list) {
      if (n.nodeType === 3) { inline.push(n); continue; }
      if (n.nodeType !== 1) continue;
      if (n.classList.contains('pg-spacer') || n.classList.contains('q-mark') || n.classList.contains('q-endnotes')) continue;
      const tocNext = n.nextElementSibling && n.nextElementSibling.classList.contains('toc') && App.toc && !App.toc.isFigures(n.nextElementSibling);
      if (n.classList.contains('st-tocheading') && tocNext) continue; // goes into the table's content control
      if (n.classList.contains('toc') && App.toc) { flush(); const prev = n.previousElementSibling; xml += tocXml(n, ctx, o, prev && prev.classList.contains('st-tocheading') && !App.toc.isFigures(n) ? prev : null); continue; }
      const tag = n.tagName;
      if (n.classList.contains('col-break')) { flush(); xml += '<w:p><w:r><w:br w:type="column"/></w:r></w:p>'; continue; }
      if (n.classList.contains('page-break')) {
        flush();
        const rv = blockRev(n);
        const run = '<w:r><w:br w:type="page"/></w:r>';
        xml += rv ? `<w:p><w:pPr>${markRev(rv)}</w:pPr><w:${rv.type} ${revAttrs(rv.a, rv.d)}>${run}</w:${rv.type}></w:p>` : `<w:p>${run}</w:p>`;
        continue;
      }
      if (tag === 'TABLE') { flush(); xml += tableXml(n, ctx, o); continue; }
      if (tag === 'UL' || tag === 'OL') { flush(); xml += listXml(n, ctx, o, 0, null); continue; }
      if (tag === 'HR') { flush(); xml += `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="auto"/></w:pBdr>${markRev(blockRev(n))}</w:pPr></w:p>`; continue; }
      if (App.sel.isLeafBlock(n)) { flush(); const end = n === lastEl; xml += paraXml(n, ctx, Object.assign({}, o, { styleSource: n }, end ? { sectPr } : {})); if (end) placed = true; continue; }
      if (App.sel.isBlockLevel(n)) { flush(); xml += blocksXml(n, ctx, o); continue; }
      inline.push(n);
    }
    flush();
    if (sectPr && !placed) xml += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${sectPr}</w:pPr></w:p>`; // a section break of its own
    return xml;
  }

  /** The document's parts as Word sections: plain text, and each column section (columns.ts) a section of its own. */
  /** The body as Word sections: a column section is one, the text between them another, and a section break (sections.ts)
   *  ends one too; sec: the Qalam section each belongs to, first: whether it starts it (its headers and page numbers). */
  function segmentsOf(ed) {
    type Seg = { cols: ColOpts | null; el: Element; nodes: Node[]; sec: number; first?: boolean };
    let segs: Seg[] = [];
    let cur: Seg = null, sec = 0;
    Array.from(ed.childNodes).forEach((n: any) => {
      if (n.nodeType === 1 && n.classList.contains('q-endnotes')) return;
      if (n.nodeType === 1 && n.classList.contains('sect-break')) { cur = null; sec++; return; }
      if (n.nodeType === 1 && n.classList.contains('cols') && App.columns) { cur = null; segs.push({ cols: App.columns.parse(n), el: n, nodes: Array.from(n.childNodes), sec }); return; }
      if (!cur) { cur = { cols: null, el: ed, nodes: [], sec }; segs.push(cur); }
      cur.nodes.push(n);
    });
    segs = segs.filter((sg) => sg.cols || sg.nodes.some((n: any) => n.nodeType === 1 || n.data.trim()));
    for (let k = 0; k <= sec; k++) { // a section with nothing in it is still a Word section (its own paragraph)
      if (segs.some((sg) => sg.sec === k)) continue;
      const at = segs.findIndex((sg) => sg.sec > k);
      segs.splice(at < 0 ? segs.length : at, 0, { cols: null, el: ed, nodes: [], sec: k });
    }
    segs.forEach((sg, i) => { sg.first = i === 0 || segs[i - 1].sec !== sg.sec; });
    return segs;
  }

  function numberingXml(nums) {
    const fmtOf = (lv, depth, isUl) => {
      const tp = (lv && lv.type) || (isUl ? ['disc', 'circle', 'square'][depth % 3] : ['decimal', 'lower-alpha', 'lower-roman'][depth % 3]);
      const str = /^"(.*)"$/.exec(tp);
      if (isUl || str) {
        const ch = str ? str[1].trim().charAt(0) || '•' : { disc: '•', circle: 'o', square: '▪' }[tp] || '•';
        return { fmt: 'bullet', text: ch, font: ch === 'o' ? 'Courier New' : 'Arial' };
      }
      const map = { decimal: ['decimal', '%L.'], 'paren-decimal': ['decimal', '%L)'], 'lower-alpha': ['lowerLetter', '%L.'], 'upper-alpha': ['upperLetter', '%L.'], 'lower-latin': ['lowerLetter', '%L.'], 'upper-latin': ['upperLetter', '%L.'], 'lower-roman': ['lowerRoman', '%L.'], 'upper-roman': ['upperRoman', '%L.'], 'arabic-indic': ['hindiNumbers', '%L.'], 'arabic-alpha': ['arabicAlpha', '%L.'], 'arabic-abjad': ['arabicAbjad', '%L.'] };
      // 1. 1.1. 1.1.1.: each level repeats the numbers of the levels above it (lists set to "legal", numbered headings)
      if (tp === 'legal' || multi) {
        const m = map[tp] || map.decimal;
        return { fmt: m[0], text: Array.from({ length: depth + 1 }, (_, k) => '%' + (k + 1)).join('.') + (tp === 'paren-decimal' ? ')' : '.') };
      }
      const m = map[tp] || map.decimal;
      return { fmt: m[0], text: m[1].replace('%L', '%' + (depth + 1)) };
    };
    let abs = '', inst = '';
    let multi = false;
    nums.forEach((n, i) => {
      const isUl = n.levels[0] && n.levels[0].tag === 'UL';
      multi = !!n.heading;
      abs += `<w:abstractNum w:abstractNumId="${i}"><w:multiLevelType w:val="${n.heading ? 'multilevel' : 'hybridMultilevel'}"/>`;
      for (let d = 0; d < 9; d++) {
        const lv = n.levels[d];
        const f = fmtOf(lv, d, lv ? lv.tag === 'UL' : isUl);
        // headings show the number before the text (a space after it), with no indent of their own
        // (a 1.1. list hangs its longer numbers as Word's own legal list does)
        const legal = lv && lv.type === 'legal';
        const ind = n.heading ? '<w:ind w:left="0" w:firstLine="0"/>' : legal ? `<w:ind w:left="${360 + 432 * d}" w:hanging="${360 + 72 * d}"/>` : `<w:ind w:left="${720 * (d + 1)}" w:hanging="360"/>`;
        abs += `<w:lvl w:ilvl="${d}"><w:start w:val="${lv && lv.start >= 0 ? lv.start : 1}"/><w:numFmt w:val="${f.fmt}"/>${n.heading ? '<w:suff w:val="space"/>' : ''}<w:lvlText w:val="${esc(f.text)}"/><w:lvlJc w:val="left"/><w:pPr>${ind}</w:pPr>` +
          (f.font ? `<w:rPr><w:rFonts w:ascii="${f.font}" w:hAnsi="${f.font}" w:hint="default"/></w:rPr>` : '') + '</w:lvl>';
      }
      abs += '</w:abstractNum>';
      inst += `<w:num w:numId="${n.id}"><w:abstractNumId w:val="${i}"/></w:num>`;
    });
    return XML + `<w:numbering ${NS}>${abs}${inst}</w:numbering>`;
  }

  /** Table Style Options as Word's tblLook: the bits of w:val (Word 2007) and the attributes (Word 2010 and later). */
  function lookXml(L) {
    const v = (L.header ? 0x20 : 0) | (L.total ? 0x40 : 0) | (L.firstCol ? 0x80 : 0) | (L.lastCol ? 0x100 : 0) | (L.bandRows ? 0 : 0x200) | (L.bandCols ? 0 : 0x400);
    const b = (x) => (x ? '1' : '0');
    return `<w:tblLook w:val="${v.toString(16).toUpperCase().padStart(4, '0')}" w:firstRow="${b(L.header)}" w:lastRow="${b(L.total)}" w:firstColumn="${b(L.firstCol)}" w:lastColumn="${b(L.lastCol)}" w:noHBand="${b(!L.bandRows)}" w:noVBand="${b(!L.bandCols)}"/>`;
  }

  /** A table style's definition (editor/table-styles.ts) for styles.xml. The whole table's formatting is the style's own;
   *  each conditional part is a tblStylePr, whose tcBorders are those of its area: top/left/bottom/right on its edges
   *  (left and right are start and end, which Word mirrors in right-to-left tables), insideH/insideV inside it. */
  function tableStyleXml(st) {
    const bd = (tag, b) => (!b ? '' : b[0] === 'n' ? `<w:${tag} w:val="nil"/>` : `<w:${tag} w:val="${b[0] === 'd' ? 'double' : 'single'}" w:sz="${Math.max(2, Math.round(b[1] * 8))}" w:space="0" w:color="${b[2]}"/>`);
    const borders = (tag, set, whole) => {
      const x = [['t', 'top'], ['s', 'left'], ['b', 'bottom'], ['e', 'right'], ['h', 'insideH'], ['v', 'insideV']].map(([k, n]) => bd(n, (set && set[k]) || (whole ? ['n', 0, ''] : null))).join('');
      return x ? `<w:${tag}>${x}</w:${tag}>` : '';
    };
    const rPr = (p) => { const x = (p.b ? '<w:b/><w:bCs/>' : '') + (p.i ? '<w:i/><w:iCs/>' : '') + (p.caps ? '<w:caps/>' : '') + (p.color ? `<w:color w:val="${p.color}"/>` : ''); return x ? `<w:rPr>${x}</w:rPr>` : ''; };
    const shd = (p) => (p.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${p.fill}"/>` : '');
    const whole = st.parts.whole || {};
    let x = `<w:style w:type="table" w:styleId="${st.id}"><w:name w:val="${esc(st.name)}"/><w:basedOn w:val="TableNormal"/><w:uiPriority w:val="${st.prio}"/>` +
      `<w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>${rPr(whole)}` +
      `<w:tblPr><w:tblStyleRowBandSize w:val="1"/><w:tblStyleColBandSize w:val="1"/>${borders('tblBorders', whole.bd, true)}</w:tblPr>` +
      (whole.fill ? `<w:tcPr>${shd(whole)}</w:tcPr>` : '');
    ['firstRow', 'lastRow', 'firstCol', 'lastCol', 'band1Vert', 'band2Vert', 'band1Horz', 'band2Horz', 'neCell', 'nwCell', 'seCell', 'swCell'].forEach((k) => {
      const p = st.parts[k];
      if (!p) return;
      const tc = borders('tcBorders', p.bd, false) + shd(p);
      x += `<w:tblStylePr w:type="${k}">${rPr(p)}${tc ? `<w:tcPr>${tc}</w:tcPr>` : ''}</w:tblStylePr>`;
    });
    return x + '</w:style>';
  }

  function stylesXml(s, tstyles?: Set<string>) {
    const font = esc(s.font || 'Arial');
    const base = s.fontSize || 14;
    const hp = (em) => Math.round(base * em * 2);
    const rtl = s.dir !== 'ltr';
    const pst = (id, name, ppr, rpr, extra?) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>${extra || ''}<w:qFormat/>${ppr ? '<w:pPr>' + ppr + '</w:pPr>' : ''}${rpr ? '<w:rPr>' + rpr + '</w:rPr>' : ''}</w:style>`;
    const sz = (em) => `<w:sz w:val="${hp(em)}"/><w:szCs w:val="${hp(em)}"/>`;
    const fnHp = Math.round((App.notes ? App.notes.fontSize(base) : base * 5 / 6) * 2); // Footnote Text, as notes are drawn
    const heading = (n, em, before, after, color, extraR?) => pst('Heading' + n, 'heading ' + n, `<w:keepNext/><w:keepLines/><w:spacing w:before="${before}" w:after="${after}"/><w:outlineLvl w:val="${n - 1}"/>`, `<w:b/><w:bCs/>${extraR || ''}<w:color w:val="${color}"/>${sz(em)}`, '<w:uiPriority w:val="9"/>');
    return XML + `<w:styles ${NS}>` +
      `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/><w:sz w:val="${hp(1)}"/><w:szCs w:val="${hp(1)}"/><w:lang w:val="${rtl ? 'ar-SA' : App.i18n.textLang('ltr') === 'de' ? 'de-DE' : 'en-US'}" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>` +
      `<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
      `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/>${rtl ? '<w:pPr><w:bidi/></w:pPr>' : ''}</w:style>` +
      heading(1, 1.45, 240, 80, '2F5496') + heading(2, 1.2, 160, 60, '2F5496') + heading(3, 1.08, 120, 40, '1F3763') + heading(4, 1, 120, 40, '2F5496', '<w:i/><w:iCs/>') +
      pst('Title', 'Title', '<w:spacing w:after="80" w:line="240" w:lineRule="auto"/><w:contextualSpacing/>', `<w:kern w:val="28"/>${sz(2.4)}`) +
      pst('Subtitle', 'Subtitle', '<w:spacing w:after="200"/>', `<w:color w:val="5A5A5A"/>${sz(1.1)}`) +
      pst('Quote', 'Quote', '<w:spacing w:before="200" w:after="160"/><w:ind w:left="864" w:right="864"/><w:jc w:val="center"/>', '<w:i/><w:iCs/><w:color w:val="404040"/>') +
      pst('IntenseQuote', 'Intense Quote', '<w:pBdr><w:top w:val="single" w:sz="4" w:space="10" w:color="2F5496"/><w:bottom w:val="single" w:sz="4" w:space="10" w:color="2F5496"/></w:pBdr><w:spacing w:before="360" w:after="360"/><w:ind w:left="864" w:right="864"/><w:jc w:val="center"/>', '<w:i/><w:iCs/><w:color w:val="2F5496"/>') +
      pst('NoSpacing', 'No Spacing', '<w:spacing w:after="0" w:line="240" w:lineRule="auto"/>', '') +
      pst('Code', 'Code', '<w:spacing w:after="0"/><w:shd w:val="clear" w:color="auto" w:fill="F4F4F4"/>', `<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Consolas"/>${sz(0.85)}`) +
      pst('ListParagraph', 'List Paragraph', '<w:ind w:left="720"/><w:contextualSpacing/>', '') +
      // a caption (Word's Caption style: italic, a size smaller, Text 2 blue-grey) and a table of figures' entries
      pst('Caption', 'caption', '<w:spacing w:after="200" w:line="240" w:lineRule="auto"/>', `<w:i/><w:iCs/><w:color w:val="44546A"/>${sz(0.82)}`, '<w:uiPriority w:val="35"/><w:unhideWhenUsed/>') +
      `<w:style w:type="paragraph" w:styleId="TableofFigures"><w:name w:val="table of figures"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="0"/></w:pPr></w:style>` +
      `<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/><w:unhideWhenUsed/></w:style>` +
      `<w:style w:type="paragraph" w:styleId="CommentText"><w:name w:val="annotation text"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:style>` +
      `<w:style w:type="character" w:styleId="CommentReference"><w:name w:val="annotation reference"/><w:basedOn w:val="DefaultParagraphFont"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:rPr><w:sz w:val="16"/><w:szCs w:val="16"/></w:rPr></w:style>` +
      // a table of contents: its title (TOC Heading: Heading 1's look, no outline level) and entries (TOC 1–6)
      `<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Heading1"/><w:next w:val="Normal"/><w:uiPriority w:val="39"/><w:unhideWhenUsed/><w:qFormat/><w:pPr><w:outlineLvl w:val="9"/></w:pPr></w:style>` +
      [1, 2, 3, 4, 5, 6].map((n) => `<w:style w:type="paragraph" w:styleId="TOC${n}"><w:name w:val="toc ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:autoRedefine/><w:uiPriority w:val="39"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="100"/>${n > 1 ? `<w:ind w:left="${(n - 1) * 220}"/>` : ''}</w:pPr></w:style>`).join('') +
      // footnotes and endnotes: their text a size smaller than the body (Word: 10 pt beside 12 pt), their marks raised
      ['Footnote', 'Endnote'].map((k) => `<w:style w:type="paragraph" w:styleId="${k}Text"><w:name w:val="${k.toLowerCase()} text"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:rPr><w:sz w:val="${fnHp}"/><w:szCs w:val="${fnHp}"/></w:rPr></w:style>` +
        `<w:style w:type="character" w:styleId="${k}Reference"><w:name w:val="${k.toLowerCase()} reference"/><w:basedOn w:val="DefaultParagraphFont"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style>`).join('') +
      `<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:basedOn w:val="DefaultParagraphFont"/><w:uiPriority w:val="99"/><w:unhideWhenUsed/><w:rPr><w:color w:val="0563C1"/><w:u w:val="single"/></w:rPr></w:style>` +
      `<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>` +
      `<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:uiPriority w:val="39"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:tblPr><w:tblBorders>` +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="auto"/>`).join('') + `</w:tblBorders></w:tblPr></w:style>` +
      Array.from(tstyles || []).filter((id) => id !== 'TableGrid').map((id) => tableStyleXml(App.tableStyles.byId(id))).join('') + // table styles in use
      '</w:styles>';
  }

  /* ---- comments ---- */
  const W14 = 'http://schemas.microsoft.com/office/word/2010/wordml';
  const W15 = 'http://schemas.microsoft.com/office/word/2012/wordml';
  const MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
  function paraIds() {
    const used = new Set();
    return () => { let v; do { v = (1 + Math.floor(Math.random() * 0x7ffffffe)).toString(16).toUpperCase().padStart(8, '0'); } while (used.has(v)); used.add(v); return v; };
  }
  function commentsXml(list, dir, pid) {
    const body = list.map((x) => {
      const lines = String(x.c.text || '').split('\n');
      const paras = lines.map((line, i) => {
        const d = U.strongDir(line) || dir;
        const ref = i === 0 ? '<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r>' : '';
        const runs = scriptRuns(line).map((sg) => textRun(sg, {}, false)).join('');
        return `<w:p w14:paraId="${i === lines.length - 1 ? x.paraId : pid()}" w14:textId="77777777"><w:pPr><w:pStyle w:val="CommentText"/>${d === 'rtl' ? '<w:bidi/>' : ''}</w:pPr>${ref}${runs}</w:p>`;
      }).join('');
      const date = /^\d{4}-\d\d-\d\dT/.test(x.c.date || '') ? ` w:date="${esc(x.c.date)}"` : '';
      return `<w:comment w:id="${x.id}" w:author="${esc(x.c.author || 'Qalam')}"${date} w:initials="${esc(x.c.initials || '')}">${paras}</w:comment>`;
    }).join('');
    return XML + `<w:comments ${NS} xmlns:w14="${W14}" mc:Ignorable="w14">${body}</w:comments>`;
  }
  function commentsExXml(list) {
    return XML + `<w15:commentsEx xmlns:w15="${W15}" xmlns:mc="${MC}" mc:Ignorable="w15">` +
      list.map((x) => `<w15:commentEx w15:paraId="${x.paraId}"${x.parent ? ` w15:paraIdParent="${x.parent}"` : ''} w15:done="${x.done ? 1 : 0}"/>`).join('') + '</w15:commentsEx>';
  }

  async function exportDocx(doc) {
    const ed = App.editor.el;
    // headers and footers (sections.ts): each section's own ones (the first page's and even pages' too), drawn in a hidden
    // host to be written like the body; a later section's empty one is written too (it stops Link to Previous)
    const SX = App.sections;
    const secs: Section[] = SX ? SX.list() : [{ i: 0, el: null, props: { hf: { header: doc.header || '', footer: doc.footer || '' } }, start: 'next' }];
    const g0 = App.layout.g, s0 = doc.settings;
    const hfHost = U.el('div', { style: { position: 'absolute', left: '-99999px', top: '0' } });
    document.body.appendChild(hfHost);
    const hfDefs: { sec: number; kind: string; el: HTMLElement }[] = [];
    secs.forEach((sec, k) => (SX ? SX.KINDS : ['header', 'footer']).forEach((kind) => {
      const html = sec.props.hf[kind];
      if (html == null) return;
      const d = U.el('div', { class: 'doc', dir: s0.dir || 'rtl', html, style: { width: (g0 ? g0.CW : 600) + 'px', fontFamily: App.layout.fontStack(s0.font || 'Arial'), fontSize: (s0.fontSize || 14) + 'pt' } });
      if (k === 0 && !d.textContent.trim() && !d.querySelector('img,table,.fld-page,.fld-pages,.shape,.eq')) return;
      hfHost.appendChild(d);
      if (App.tableStyles) App.tableStyles.decorateAll(d);
      hfDefs.push({ sec: k, kind, el: d });
    }));
    const shared: { media: any[]; images: Map<any, any>; nums: any[]; docPr: number; cmts?: Map<any, any>; tstyles: Set<string>; notes?: Map<Element, number>; tocNames?: Map<Element, string>; bm?: number; capParts?: Map<Element, { ln?: string; tx?: string }> } = { media: [], images: new Map(), nums: [], docPr: 0, tstyles: new Set(), bm: 900000 };
    // tables of contents: the headings they list get bookmarks (_Toc…) for their entries' links and page numbers
    const tocNames = new Map<Element, string>();
    if (App.toc) App.toc.all().forEach((tc) => tc.querySelectorAll('.toc-e').forEach((e) => {
      const h = App.toc.headingOf(e);
      if (h && !tocNames.has(h)) tocNames.set(h, h.id && BM_RE.test(h.id) ? h.id : '_Toc' + (100000001 + tocNames.size));
    }));
    shared.tocNames = tocNames;
    // cross-references to a caption's label and number or to its text: those parts get bookmarks of their own
    if (App.captions) {
      const capParts = new Map<Element, { ln?: string; tx?: string }>();
      let pn = 0;
      const partName = () => { let nm; do nm = '_Ref' + (800000001 + pn++); while (document.getElementById(nm)); return nm; };
      App.captions.refs().forEach((r) => {
        const show = r.getAttribute('data-show'), tg = App.captions.target(r);
        if ((show !== 'labnum' && show !== 'text') || !tg || /^H[1-6]$/.test(tg.tagName) || !tg.querySelector('span.fld-seq')) return;
        const e = capParts.get(tg) || {};
        if (show === 'labnum' && !e.ln) e.ln = partName();
        if (show === 'text' && !e.tx) e.tx = partName();
        capParts.set(tg, e);
      });
      shared.capParts = capParts;
    }
    // comments: ids for each thread (replies get their own w:comment anchored to the same text)
    const comments = doc.comments || {}, cmts = new Map(), clist = [], pid = paraIds();
    let cn = 0;
    ed.querySelectorAll('span.cmt[data-cid]').forEach((sp) => {
      const c = comments[sp.getAttribute('data-cid')];
      if (!c) return;
      let info = cmts.get(c.id);
      if (info) { info.last = sp; return; }
      info = { first: sp, last: sp, ids: [] };
      cmts.set(c.id, info);
      const main = { id: cn++, c, paraId: pid(), done: !!c.done };
      info.ids.push(main.id);
      clist.push(main);
      (c.replies || []).forEach((rp) => { const x = { id: cn++, c: rp, paraId: pid(), parent: main.paraId, done: !!c.done }; info.ids.push(x.id); clist.push(x); });
    });
    shared.cmts = cmts;
    REV.id = Math.max(1000, cn + 10);
    // footnotes and endnotes: ids in the order of their marks (Word keeps -1 and 0 for the separator lines); their notes
    // drawn in a hidden host, each with its number, to be written like the body
    const noteIds = new Map<Element, number>(), noteEls = { foot: [] as HTMLElement[], end: [] as HTMLElement[] };
    let noteHost: HTMLElement = null;
    if (App.notes && App.notes.any()) {
      const s0 = doc.settings;
      noteHost = U.el('div', { class: 'doc', dir: s0.dir, style: { position: 'absolute', left: '-99999px', top: '0', width: (App.layout.g ? App.layout.g.CW : 600) + 'px', fontFamily: App.layout.fontStack(s0.font || 'Arial'), fontSize: App.notes.fontSize() + 'pt' } });
      document.body.appendChild(noteHost);
      App.notes.refs().forEach((r) => {
        const k = App.notes.kindOf(r);
        const c = App.notes.el(r).cloneNode(true) as HTMLElement;
        c.removeAttribute('contenteditable');
        const num = c.querySelector('.note-num');
        if (num && r.getAttribute('data-mark')) num.setAttribute('data-custom', '1');
        noteHost.appendChild(c);
        noteEls[k].push(c);
        noteIds.set(r, noteEls[k].length);
      });
      shared.notes = noteIds;
    }
    await prepImages([ed, hfHost, noteHost], shared);
    const dctx = makeCtx(shared);
    addRel(dctx, 'styles', 'styles.xml');
    addRel(dctx, 'settings', 'settings.xml');
    // columns: each column section in one piece while it is written, as a Word section of its own (continuous breaks)
    if (App.columns) App.columns.mergeLive();
    const segs = segmentsOf(ed);
    let body = segs.map((sg, i) => blocksXml(sg.el, dctx, i < segs.length - 1 ? { sectPrLast: `{{SECT:${i}}}` } : {}, sg.nodes)).join('');
    if (App.columns && ed.querySelector('.cols')) App.layout.paginate(); // back to a box per page
    const parts = [];
    const hfRefs: string[] = secs.map(() => ''); // each section's header and footer references
    const hfCount = { header: 0, footer: 0 };
    hfDefs.forEach((d) => {
      const base = d.kind.startsWith('header') ? 'header' : 'footer', n = ++hfCount[base];
      const hctx = makeCtx(shared);
      let inner = blocksXml(d.el, hctx, {});
      if (!inner) inner = '<w:p/>';
      const tag = base === 'header' ? 'hdr' : 'ftr';
      parts.push({ name: `word/${base}${n}.xml`, data: XML + `<w:${tag} ${NS}>${inner}</w:${tag}>` });
      if (hctx.rels.length) parts.push({ name: `word/_rels/${base}${n}.xml.rels`, data: relsXml(hctx.rels) });
      const type = /First$/.test(d.kind) ? 'first' : /Even$/.test(d.kind) ? 'even' : 'default';
      hfRefs[d.sec] += `<w:${base}Reference w:type="${type}" r:id="${addRel(dctx, base, base + n + '.xml')}"/>`;
    });
    hfHost.remove();
    (['foot', 'end'] as NoteKind[]).forEach((k) => {
      if (!noteEls[k].length) return;
      const tag = k === 'foot' ? 'footnote' : 'endnote';
      const nctx = Object.assign(makeCtx(shared), { noteKind: k });
      const sepP = (el) => `<w:p><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:${el}/></w:r></w:p>`;
      let xml = `<w:${tag} w:type="separator" w:id="-1">${sepP('separator')}</w:${tag}><w:${tag} w:type="continuationSeparator" w:id="0">${sepP('continuationSeparator')}</w:${tag}>`;
      noteEls[k].forEach((c, i) => { xml += `<w:${tag} w:id="${i + 1}">${blocksXml(c, nctx, { noteStyle: k === 'foot' ? 'FootnoteText' : 'EndnoteText' }) || '<w:p/>'}</w:${tag}>`; });
      parts.push({ name: `word/${tag}s.xml`, data: XML + `<w:${tag}s ${NS}>${xml}</w:${tag}s>` });
      if (nctx.rels.length) parts.push({ name: `word/_rels/${tag}s.xml.rels`, data: relsXml(nctx.rels) });
      addRel(dctx, tag + 's', tag + 's.xml');
    });
    if (noteHost) noteHost.remove();
    if (shared.nums.length) addRel(dctx, 'numbering', 'numbering.xml');
    if (clist.length) {
      addRel(dctx, 'comments', 'comments.xml');
      addRel(dctx, 'http://schemas.microsoft.com/office/2011/relationships/commentsExtended', 'commentsExtended.xml');
    }

    const s = doc.settings;
    const [pwPt, phPt] = App.layout.paperPt();
    const pw = tw(pwPt), ph = tw(phPt);
    const m = s.margins;
    // the notes' numbering (Footnote and Endnote dialog), when it is not Word's default
    const NOTE_FMT = { decimal: 'decimal', 'lower-alpha': 'lowerLetter', 'upper-alpha': 'upperLetter', 'lower-roman': 'lowerRoman', 'upper-roman': 'upperRoman', symbols: 'chicago', 'arabic-indic': 'hindiNumbers', 'arabic-alpha': 'arabicAlpha', 'arabic-abjad': 'arabicAbjad' };
    let notePr = '';
    if (App.notes) {
      const fo = App.notes.opts('foot'), eo = App.notes.opts('end');
      const fp = (fo.fmt !== 'decimal' ? `<w:numFmt w:val="${NOTE_FMT[fo.fmt]}"/>` : '') + (fo.start !== 1 ? `<w:numStart w:val="${fo.start}"/>` : '') + (fo.restart === 'page' ? '<w:numRestart w:val="eachPage"/>' : '');
      const ep = (eo.fmt !== 'lower-roman' ? `<w:numFmt w:val="${NOTE_FMT[eo.fmt]}"/>` : '') + (eo.start !== 1 ? `<w:numStart w:val="${eo.start}"/>` : '');
      notePr = (fp ? `<w:footnotePr>${fp}</w:footnotePr>` : '') + (ep ? `<w:endnotePr>${ep}</w:endnotePr>` : '');
    }
    const colsXml = (c) => (c && c.n > 1 ? `<w:cols w:num="${c.n}" w:space="${tw(c.gap)}"${c.rule ? ' w:sep="1"' : ''}/>` : '<w:cols w:space="720"/>');
    const START_X = { next: 'nextPage', cont: 'continuous', even: 'evenPage', odd: 'oddPage' };
    // each Word section's sectPr (in its last paragraph; the body's own for the last): the first one of a Qalam section has
    // its headers, footers, Different First Page and first page number, and starts as the section does; the others go on
    // from it (continuous, Link to Previous); every one has its columns and its page number format
    const sectXml = (k: number) => {
      const sg = segs[k], sec = secs[Math.min(sg.sec, secs.length - 1)], sp = sec.props;
      const type = k === 0 ? '' : `<w:type w:val="${sg.first ? START_X[sec.start] || 'nextPage' : 'continuous'}"/>`;
      const pgNum = sp.pgFmt || (sg.first && sp.pgStart != null) ? `<w:pgNumType${sp.pgFmt ? ` w:fmt="${PG_FMT_OUT[sp.pgFmt] || 'decimal'}"` : ''}${sg.first && sp.pgStart != null ? ` w:start="${sp.pgStart}"` : ''}/>` : '';
      return `<w:sectPr>${sg.first ? hfRefs[sg.sec] || '' : ''}${notePr}${type}<w:pgSz w:w="${pw}" w:h="${ph}"${s.orientation === 'landscape' ? ' w:orient="landscape"' : ''}/>` +
        `<w:pgMar w:top="${tw(m.top)}" w:right="${tw(m.right)}" w:bottom="${tw(m.bottom)}" w:left="${tw(m.left)}" w:header="${tw(s.headerDist || 36)}" w:footer="${tw(s.footerDist || 36)}" w:gutter="0"/>` +
        `${pgNum}${colsXml(sg.cols)}${sg.first && sp.titlePg ? '<w:titlePg/>' : ''}${s.dir !== 'ltr' ? '<w:bidi/>' : ''}<w:docGrid w:linePitch="360"/></w:sectPr>`;
    };
    body = body.replace(/\{\{SECT:(\d+)\}\}/g, (m0, k) => sectXml(+k));
    const sect = sectXml(segs.length - 1);
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const created = doc.created ? new Date(doc.created).toISOString().replace(/\.\d+Z$/, 'Z') : now;
    const author = esc(App.prefs.get('author', '') || 'Qalam');
    const mediaTypes = new Set(shared.media.map((x) => x.name.split('.').pop()));
    const files = [
      { name: '[Content_Types].xml', data: XML + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        Array.from(mediaTypes).map((e) => `<Default Extension="${e}" ContentType="image/${e}"/>`).join('') +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>' +
        (shared.nums.length ? '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' : '') +
        parts.filter((x) => /^word\/(header|footer)\d+\.xml$/.test(x.name)).map((x) => `<Override PartName="/${x.name}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${/header/.test(x.name) ? 'header' : 'footer'}+xml"/>`).join('') +
        (noteEls.foot.length ? '<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/>' : '') +
        (noteEls.end.length ? '<Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/>' : '') +
        (clist.length ? '<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/><Override PartName="/word/commentsExtended.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml"/>' : '') +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: XML + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(doc.docTitle || doc.title || '')}</dc:title><dc:creator>${author}</dc:creator><cp:lastModifiedBy>${author}</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>` },
      { name: 'docProps/app.xml', data: XML + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Qalam ${App.version}</Application></Properties>` },
      { name: 'word/document.xml', data: XML + `<w:document ${NS}><w:body>${body}${sect}</w:body></w:document>` },
      { name: 'word/styles.xml', data: stylesXml(s, shared.tstyles) },
      { name: 'word/settings.xml', data: XML + `<w:settings ${NS}>${doc.track ? '<w:trackRevisions/>' : ''}<w:defaultTabStop w:val="${s.tabStop > 0 ? tw(s.tabStop) : 720}"/>${s.evenOdd ? '<w:evenAndOddHeaders/>' : ''}<w:characterSpacingControl w:val="doNotCompress"/>${noteEls.foot.length ? '<w:footnotePr><w:footnote w:id="-1"/><w:footnote w:id="0"/></w:footnotePr>' : ''}${noteEls.end.length ? '<w:endnotePr><w:endnote w:id="-1"/><w:endnote w:id="0"/></w:endnotePr>' : ''}<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>` },
      { name: 'word/_rels/document.xml.rels', data: relsXml(dctx.rels) },
    ].concat(parts);
    if (shared.nums.length) files.push({ name: 'word/numbering.xml', data: numberingXml(shared.nums) });
    if (clist.length) {
      files.push({ name: 'word/comments.xml', data: commentsXml(clist, s.dir === 'ltr' ? 'ltr' : 'rtl', pid) });
      files.push({ name: 'word/commentsExtended.xml', data: commentsExXml(clist) });
    }
    shared.media.forEach((md) => files.push({ name: 'word/media/' + md.name, data: md.bytes }));
    return App.zip.write(files, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  }

  /* =============================== IMPORT =============================== */
  const kids = (el, name) => (el ? Array.from(el.children).filter((c) => c.localName === name) : []);
  const kid = (el, name) => (el ? Array.from(el.children).find((c) => c.localName === name) || null : null);
  const at = (el, name) => (el ? el.getAttributeNS(W, name) ?? el.getAttribute('w:' + name) : null);
  const on = (el) => !!el && !/^(0|false|off|none)$/i.test(at(el, 'val') || '');
  const parseXML = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf' };

  /** A part's relationships (word/_rels/…): id → target and type. */
  type Rels = Record<string, { target: string; type: string; [key: string]: any }>;
  async function loadRels(z, path) {
    const txt = await z.text(path);
    const map: Rels = {};
    if (!txt) return map;
    parseXML(txt).querySelectorAll('Relationship').forEach((r) => { map[r.getAttribute('Id')] = { target: r.getAttribute('Target'), type: r.getAttribute('Type') || '', external: r.getAttribute('TargetMode') === 'External' }; });
    return map;
  }
  const resolvePath = (base, target) => {
    if (target.startsWith('/')) return target.slice(1);
    const parts = (base + target).split('/');
    const out = [];
    parts.forEach((p) => { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p); });
    return out.join('/');
  };

  /* ---- theme colours (for shapes that use scheme colours) and theme fonts (Word's +Body / +Headings fonts) ---- */
  async function loadTheme(z, rels) {
    const map: Record<string, any> = { dk1: '000000', lt1: 'FFFFFF', dk2: '44546A', lt2: 'E7E6E6', accent1: '4472C4', accent2: 'ED7D31', accent3: 'A5A5A5', accent4: 'FFC000', accent5: '5B9BD5', accent6: '70AD47', hlink: '0563C1', folHlink: '954F72' };
    const fonts = { majorLatin: null, minorLatin: null, majorCs: null, minorCs: null };
    const r = Object.values(rels as Rels).find((x) => /\/theme$/.test(x.type));
    const txt = r && (await z.text(resolvePath('word/', r.target)));
    if (txt) {
      const td = parseXML(txt);
      const cs = td.getElementsByTagNameNS(A_NS, 'clrScheme')[0];
      if (cs) Array.from(cs.children).forEach((c) => { const v = c.firstElementChild; const hx = v && (v.localName === 'srgbClr' ? v.getAttribute('val') : v.getAttribute('lastClr')); if (hx) map[c.localName] = hx.toUpperCase(); });
      ['major', 'minor'].forEach((k) => {
        const f = td.getElementsByTagNameNS(A_NS, k + 'Font')[0];
        if (!f) return;
        const face = (el2) => (el2 && el2.getAttribute('typeface')) || null;
        fonts[k + 'Latin'] = face(Array.from(f.children).find((c) => c.localName === 'latin'));
        // the Arabic font: the theme's font for the Arab script, else its complex-script font
        fonts[k + 'Cs'] = face(Array.from(f.children).find((c) => c.localName === 'font' && c.getAttribute('script') === 'Arab')) || face(Array.from(f.children).find((c) => c.localName === 'cs'));
      });
    }
    Object.assign(map, { tx1: map.dk1, bg1: map.lt1, tx2: map.dk2, bg2: map.lt2, phClr: map.accent1 });
    map.fonts = fonts;
    return map;
  }
  /** #RRGGBB of a DrawingML colour element's parent (srgbClr/schemeClr/sysClr + lumMod/lumOff/shade/tint). */
  function colorOf(parent, ctx) {
    const c = parent && Array.from(parent.children).find((x) => /^(srgbClr|schemeClr|sysClr|prstClr|scrgbClr)$/.test(x.localName));
    if (!c) return null;
    let hx = c.localName === 'srgbClr' ? c.getAttribute('val') : c.localName === 'schemeClr' ? (ctx.theme || {})[c.getAttribute('val')] : c.localName === 'sysClr' ? c.getAttribute('lastClr') : c.localName === 'prstClr' ? ({ black: '000000', white: 'FFFFFF', red: 'FF0000', blue: '0000FF', green: '008000', yellow: 'FFFF00' }[c.getAttribute('val')] || null) : null;
    if (!hx || !/^[0-9a-f]{6}$/i.test(hx)) return null;
    let [r, g, b] = [0, 2, 4].map((i) => parseInt(hx.substr(i, 2), 16) / 255);
    for (const m of Array.from(c.children)) {
      const v = +(m.getAttribute('val') || 0) / 100000;
      if (m.localName === 'shade') { r *= v; g *= v; b *= v; }
      else if (m.localName === 'tint') { r = r * v + (1 - v); g = g * v + (1 - v); b = b * v + (1 - v); }
      else if (m.localName === 'lumMod' || m.localName === 'lumOff') {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        let hh = 0, ss2 = 0, ll = (mx + mn) / 2;
        if (mx !== mn) { const d = mx - mn; ss2 = ll > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; }
        ll = m.localName === 'lumMod' ? ll * v : ll + v;
        ll = Math.min(1, Math.max(0, ll));
        const hue = (p, q, x) => { if (x < 0) x += 1; if (x > 1) x -= 1; return x < 1 / 6 ? p + (q - p) * 6 * x : x < 1 / 2 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p; };
        if (!ss2) r = g = b = ll; else { const q = ll < 0.5 ? ll * (1 + ss2) : ll + ss2 - ll * ss2, p = 2 * ll - q; r = hue(p, q, hh + 1 / 3); g = hue(p, q, hh); b = hue(p, q, hh - 1 / 3); }
      }
    }
    return '#' + [r, g, b].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  /** A Qalam shape from a <w:drawing> holding a wordprocessing shape (wps:wsp). */
  async function shapeFromDrawing(drawing, wsp, ctx) {
    const anchor = kid(drawing, 'anchor') || kid(drawing, 'inline');
    if (!anchor || !App.shapes) return null;
    const inline = anchor.localName === 'inline';
    const spPr = kid(wsp, 'spPr'), xfrm = kid(spPr, 'xfrm'), style = kid(wsp, 'style');
    const ext = kid(anchor, 'extent'), x2 = xfrm && kid(xfrm, 'ext');
    const cx = (ext && +ext.getAttribute('cx')) || (x2 && +x2.getAttribute('cx')) || 0, cy = (ext && +ext.getAttribute('cy')) || (x2 && +x2.getAttribute('cy')) || 0;
    const w = cx / 9525, h = cy / 9525;
    // a freeform made only of lines (Qalam's ink, Word's scribbles): an ink drawing
    const strokes = App.ink && kid(spPr, 'custGeom') ? inkFromGeom(kid(spPr, 'custGeom'), spPr, w, h, ctx) : null;
    if (strokes) {
      const ink = App.shapes.build('ink', { w, h, wrap: inline ? 'inline' : 'front' });
      App.ink.store(ink, strokes, w, h);
      if (xfrm) {
        const r = +(xfrm.getAttribute('rot') || 0) / 60000;
        if (r) ink.dataset.rot = String(U.round(((r % 360) + 360) % 360, 2));
        const f = (xfrm.getAttribute('flipH') === '1' ? 'h' : '') + (xfrm.getAttribute('flipV') === '1' ? 'v' : '');
        if (f) ink.dataset.flip = f;
      }
      applyAnchor(ink, anchor, ctx, w, h);
      App.shapes.render(ink);
      return ink;
    }
    const pg = kid(spPr, 'prstGeom');
    let type = (pg && App.shapeDefs.fromPrst(pg.getAttribute('prst'))) || 'rect';
    const nv = kid(wsp, 'cNvSpPr');
    if (type === 'rect' && nv && nv.getAttribute('txBox') === '1') type = 'textbox';
    const def = App.shapeDefs.get(type);
    const sh = App.shapes.build(type, { w, h, wrap: inline ? 'inline' : 'front' });
    const av = pg && kid(pg, 'avLst');
    if (av && def.adj) {
      const names = App.shapeDefs.adjNames(type), vals = def.adj.slice();
      kids(av, 'gd').forEach((g) => { const i = names.indexOf(g.getAttribute('name')), m = /val\s+(-?\d+)/.exec(g.getAttribute('fmla') || ''); if (i >= 0 && m) vals[i] = +m[1]; });
      sh.dataset.adj = vals.join(',');
    }
    if (xfrm) {
      const r = +(xfrm.getAttribute('rot') || 0) / 60000;
      if (r) sh.dataset.rot = String(U.round(((r % 360) + 360) % 360, 2));
      const f = (xfrm.getAttribute('flipH') === '1' ? 'h' : '') + (xfrm.getAttribute('flipV') === '1' ? 'v' : '');
      if (f) sh.dataset.flip = f;
    }
    // fill
    const line = def.kind === 'line';
    let fill = null;
    if (kid(spPr, 'noFill')) fill = 'none';
    else if (kid(spPr, 'solidFill')) fill = colorOf(kid(spPr, 'solidFill'), ctx);
    else if (kid(spPr, 'gradFill')) { const gs = kid(spPr, 'gradFill').getElementsByTagNameNS(A_NS, 'gs')[0]; fill = gs ? colorOf(gs, ctx) : null; }
    else if (kid(spPr, 'pattFill')) fill = colorOf(kid(kid(spPr, 'pattFill'), 'fgClr'), ctx);
    else if (style && kid(style, 'fillRef')) fill = kid(style, 'fillRef').getAttribute('idx') === '0' ? 'none' : colorOf(kid(style, 'fillRef'), ctx);
    if (fill && !line) sh.dataset.fill = fill;
    // outline
    const ln = kid(spPr, 'ln');
    let lc = null, lw = null;
    if (ln) {
      if (kid(ln, 'noFill')) lc = 'none';
      else if (kid(ln, 'solidFill')) lc = colorOf(kid(ln, 'solidFill'), ctx);
      if (ln.getAttribute('w')) lw = +ln.getAttribute('w') / 9525;
      const pd = kid(ln, 'prstDash'), dv = pd && pd.getAttribute('val');
      if (dv && dv !== 'solid') sh.dataset.dash = /sysDot|^dot$/.test(dv) ? (ln.getAttribute('cap') === 'rnd' ? 'dot' : 'sqdot') : /dashDot/i.test(dv) ? 'dashdot' : /lgDash/.test(dv) ? 'longdash' : 'dash';
      const he = kid(ln, 'headEnd'), te = kid(ln, 'tailEnd');
      const hasH = he && he.getAttribute('type') && he.getAttribute('type') !== 'none', hasT = te && te.getAttribute('type') && te.getAttribute('type') !== 'none';
      if (line) sh.dataset.arrows = hasH && hasT ? 'both' : hasT ? 'end' : hasH ? 'start' : 'none';
    }
    if (!lc && style && kid(style, 'lnRef')) {
      const lr = kid(style, 'lnRef');
      lc = lr.getAttribute('idx') === '0' ? 'none' : colorOf(lr, ctx);
      if (!lw) lw = { 1: 0.67, 2: 1.33, 3: 2 }[lr.getAttribute('idx')] || null;
    }
    if (lc) sh.dataset.line = lc;
    if (lw) sh.dataset.lw = String(U.round(lw, 2));
    const eff = kid(spPr, 'effectLst');
    if (eff && kid(eff, 'outerShdw')) sh.dataset.shadow = '1';
    // text
    const txbx = kid(wsp, 'txbx'), content = txbx && kid(txbx, 'txbxContent');
    if (content) {
      const host = document.createElement('div');
      host.innerHTML = await convertBlocks(content, ctx);
      const blocks = Array.from(host.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li')).filter((b) => !b.querySelector('p,li'));
      const tx = App.shapes.ensureText(sh);
      const fr = style && kid(style, 'fontRef');
      tx.style.color = colorOf(fr, ctx) || '#000000';
      tx.innerHTML = blocks.map((b) => b.innerHTML.replace(/<br\s*\/?>$/i, '')).join('<br>') || '<br>';
      if (blocks[0]) {
        const ta = blocks[0].style.textAlign;
        tx.style.textAlign = ta || 'start';
        const d = blocks[0].getAttribute('dir') || ctx.docDir;
        if (d) tx.setAttribute('dir', d);
      }
      if (!blocks.length || !tx.textContent.trim()) tx.innerHTML = '<br>';
    }
    const bodyPr = kid(wsp, 'bodyPr'), anc = bodyPr && bodyPr.getAttribute('anchor');
    if (anc && sh.querySelector('.shape-text')) sh.dataset.valign = anc === 't' ? 'top' : anc === 'b' ? 'bottom' : 'middle';
    applyAnchor(sh, anchor, ctx, w, h); // wrapping, position, stacking
    // vertical text (top to bottom, or bottom to top): Qalam turns the box a quarter, around the same centre
    const vert = bodyPr && bodyPr.getAttribute('vert');
    if ((vert === 'vert' || vert === 'vert270' || vert === 'eaVert') && sh.querySelector('.shape-text') && def.kind !== 'line') {
      sh.style.width = U.round(h, 2) + 'px';
      sh.style.height = U.round(w, 2) + 'px';
      sh.style.left = U.round((parseFloat(sh.style.left) || 0) + (w - h) / 2, 2) + 'px';
      if (sh.hasAttribute('data-py')) sh.setAttribute('data-py', String(U.round(+sh.getAttribute('data-py') + (h - w) / 2, 2)));
      else sh.style.top = U.round((parseFloat(sh.style.top) || 0) + (h - w) / 2, 2) + 'px';
      sh.dataset.rot = String(U.round((((+sh.dataset.rot || 0) + (vert === 'vert270' ? 270 : 90)) % 360 + 360) % 360, 2));
    }
    App.shapes.render(sh);
    return sh;
  }

  /** The strokes of a freeform whose paths are all unfilled lines (else null): curves are followed with a few points
   *  each; a see-through outline is a highlighter, a slightly see-through one a pencil. */
  function inkFromGeom(cg, spPr, w, h, ctx) {
    const paths = kids(kid(cg, 'pathLst'), 'path');
    const ln = kid(spPr, 'ln');
    if (!paths.length || paths.some((p) => p.getAttribute('fill') !== 'none') || !ln || kid(ln, 'noFill')) return null;
    const sf = kid(ln, 'solidFill'), color = (sf && colorOf(sf, ctx)) || '#000000';
    const al = sf && sf.getElementsByTagNameNS(A_NS, 'alpha')[0], alpha = al ? +al.getAttribute('val') / 100000 : 1;
    const tool = alpha < 0.65 ? 'h' : alpha < 0.95 ? 'c' : 'p';
    const lw = ln.getAttribute('w') ? Math.max(0.3, +ln.getAttribute('w') / 9525) : 1.33;
    const out = [];
    for (const path of paths) {
      const pw = +path.getAttribute('w') || 0, ph = +path.getAttribute('h') || 0;
      const kx = pw ? w / pw : 1 / 9525, ky = ph ? h / ph : 1 / 9525;
      let cur = null;
      const flush = () => { if (cur && cur.length) out.push({ tool, color, w: lw, pts: cur }); cur = null; };
      for (const c of Array.from(path.children) as Element[]) {
        const q = Array.from(c.getElementsByTagNameNS(A_NS, 'pt')).map((pt) => [+pt.getAttribute('x') * kx, +pt.getAttribute('y') * ky]);
        if (c.localName === 'moveTo') { flush(); cur = q.slice(0, 1); continue; }
        if (!cur) cur = [[0, 0]];
        const p0 = cur[cur.length - 1];
        if (c.localName === 'lnTo' && q[0]) cur.push(q[0]);
        else if (c.localName === 'quadBezTo' && q.length === 2) [0.5, 1].forEach((k) => cur.push([0, 1].map((i) => (1 - k) * (1 - k) * p0[i] + 2 * (1 - k) * k * q[0][i] + k * k * q[1][i])));
        else if (c.localName === 'cubicBezTo' && q.length === 3) [1 / 3, 2 / 3, 1].forEach((k) => cur.push([0, 1].map((i) => (1 - k) ** 3 * p0[i] + 3 * (1 - k) ** 2 * k * q[0][i] + 3 * (1 - k) * k * k * q[1][i] + k ** 3 * q[2][i])));
        else if (c.localName === 'close' && cur.length) cur.push(cur[0].slice());
      }
      flush();
    }
    return out.length ? out : null;
  }

  /** Wrapping, distances, position and stacking of a floating drawing (<wp:anchor>). */
  function applyAnchor(sh, anchor, ctx, w, h) {
    if (anchor.localName === 'inline') { sh.dataset.wrap = 'inline'; return; }
    const wrapEl = Array.from(anchor.children).find((c) => /^wrap/.test(c.localName));
    const kind = wrapEl ? wrapEl.localName : 'wrapNone';
    sh.dataset.wrap = { wrapSquare: 'square', wrapTight: 'tight', wrapThrough: 'through', wrapTopAndBottom: 'topBottom' }[kind] || (anchor.getAttribute('behindDoc') === '1' ? 'behind' : 'front');
    ['T', 'B', 'L', 'R'].forEach((k) => { const v = anchor.getAttribute('dist' + k); if (v != null && v !== '') sh.dataset['dist' + k.toLowerCase()] = String(U.round(+v / 9525, 2)); });
    const G = ctx.geo, ph = kid(anchor, 'positionH'), pv = kid(anchor, 'positionV');
    let x = 0;
    if (ph) {
      const rel = ph.getAttribute('relativeFrom') || 'column', off = kid(ph, 'posOffset'), al = kid(ph, 'align');
      const base = rel === 'page' || rel === 'leftMargin' ? -G.ML : rel === 'rightMargin' ? G.CW : 0;
      const span = rel === 'page' ? G.PW : rel === 'leftMargin' ? G.ML : rel === 'rightMargin' ? G.PW - G.ML - G.CW : G.CW;
      if (off) {
        x = base + +off.textContent / 9525;
        if (ctx.paraRTL && rel !== 'leftMargin' && rel !== 'rightMargin') x = base + span - (x - base) - w; // measured from the right
      } else if (al) x = base + (al.textContent === 'center' ? (span - w) / 2 : /right|outside/.test(al.textContent) ? span - w : 0);
    }
    sh.style.left = U.round(x, 2) + 'px';
    sh.style.top = '0px';
    if (pv) {
      const rel = pv.getAttribute('relativeFrom') || 'paragraph', off = kid(pv, 'posOffset'), al = kid(pv, 'align');
      const y = off ? +off.textContent / 9525 : 0;
      const alignIn = (span) => (al ? (al.textContent === 'center' ? (span - h) / 2 : al.textContent === 'bottom' ? span - h : 0) : y);
      if (rel === 'paragraph' || rel === 'line') sh.style.top = U.round(y, 2) + 'px';
      else {
        const py = rel === 'page' ? alignIn(G.PH) : rel === 'margin' ? G.MT + alignIn(G.CH) : rel === 'bottomMargin' ? G.PH - G.MB + y : y;
        sh.setAttribute('data-vrel', 'page'); // resolved against the anchor's page after loading
        sh.setAttribute('data-py', String(U.round(py, 2)));
      }
    }
    // raw value here; normalizeZ keeps only the order once the whole part is converted
    if (anchor.hasAttribute('relativeHeight')) sh.dataset.z = String(+anchor.getAttribute('relativeHeight') || 0);
  }

  /** A Qalam picture object from a <w:drawing> holding a DrawingML picture (pic:pic). */
  async function pictureFromDrawing(c, ctx) {
    const anchor = kid(c, 'anchor') || kid(c, 'inline');
    const blip = c.getElementsByTagNameNS(A_NS, 'blip')[0];
    const rid = blip && (blip.getAttributeNS(R, 'embed') || blip.getAttributeNS(R, 'link'));
    const ext = anchor && kid(anchor, 'extent');
    const cx = ext ? +ext.getAttribute('cx') : 0, cy = ext ? +ext.getAttribute('cy') : 0;
    const img = rid ? await imageFromRid(rid, ctx, cx, cy) : null;
    if (!img || !anchor || !App.pictures) return img;
    const docPr = kid(anchor, 'docPr');
    if (docPr && docPr.getAttribute('descr')) img.setAttribute('alt', docPr.getAttribute('descr'));
    const w = cx / 9525, h = cy / 9525;
    const sh = App.pictures.fromImg(img);
    if (w > 0 && h > 0) { sh.style.width = U.round(w, 2) + 'px'; sh.style.height = U.round(h, 2) + 'px'; delete sh.dataset.autosize; }
    sh.querySelector('.pic-box').appendChild(img);
    const sr = c.getElementsByTagNameNS(A_NS, 'srcRect')[0];
    if (sr) { const v = ['l', 't', 'r', 'b'].map((k) => Math.max(0, Math.min(0.98, (+(sr.getAttribute(k) || 0)) / 100000))); if (v.some((x) => x)) sh.dataset.crop = v.map((x) => U.round(x, 4)).join(','); }
    if (blip) {
      for (const e of Array.from(blip.children)) {
        if (e.localName === 'lum') { const b = +(e.getAttribute('bright') || 0) / 1000, k = +(e.getAttribute('contrast') || 0) / 1000; if (b >= 60 && k <= -60) sh.dataset.recolor = 'wash'; else { if (b) sh.dataset.bright = String(Math.round(b)); if (k) sh.dataset.contrast = String(Math.round(k)); } }
        else if (e.localName === 'grayscl') sh.dataset.recolor = 'gray';
        else if (e.localName === 'biLevel') sh.dataset.recolor = 'bw';
        else if (e.localName === 'duotone') sh.dataset.recolor = 'sepia';
        else if (e.localName === 'alphaModFix') { const a = +(e.getAttribute('amt') || 100000) / 1000; if (a < 100) sh.dataset.transp = String(Math.round(100 - a)); }
      }
    }
    const pic = c.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic')[0];
    const spPr = pic && kid(pic, 'spPr');
    if (spPr) {
      const xfrm = kid(spPr, 'xfrm');
      if (xfrm) {
        const r = +(xfrm.getAttribute('rot') || 0) / 60000;
        if (r) sh.dataset.rot = String(U.round(((r % 360) + 360) % 360, 2));
        const f = (xfrm.getAttribute('flipH') === '1' ? 'h' : '') + (xfrm.getAttribute('flipV') === '1' ? 'v' : '');
        if (f) sh.dataset.flip = f;
      }
      const pg = kid(spPr, 'prstGeom'), pr = pg && pg.getAttribute('prst');
      if (pr === 'ellipse') sh.dataset.pgeo = 'oval'; else if (pr === 'roundRect') sh.dataset.pgeo = 'round'; else if (pr === 'round2DiagRect') sh.dataset.pgeo = 'diag';
      const ln = kid(spPr, 'ln');
      if (ln && !kid(ln, 'noFill')) {
        const col = colorOf(kid(ln, 'solidFill'), ctx);
        if (col) { sh.dataset.line = col; sh.dataset.lw = String(U.round((+(ln.getAttribute('w') || 9525)) / 9525, 2)); }
        const pd = kid(ln, 'prstDash'), dv = pd && pd.getAttribute('val');
        if (dv && dv !== 'solid') sh.dataset.dash = /sysDot|^dot$/.test(dv) ? 'sqdot' : /dashDot/i.test(dv) ? 'dashdot' : /lgDash/.test(dv) ? 'longdash' : 'dash';
      }
      const eff = kid(spPr, 'effectLst');
      if (eff) {
        const sd = kid(eff, 'outerShdw');
        if (sd) sh.dataset.shadow = sd.getAttribute('algn') === 'ctr' || !+(sd.getAttribute('dist') || 0) ? 'c' : '1';
        if (kid(eff, 'reflection')) sh.dataset.reflect = '1';
        const se = kid(eff, 'softEdge');
        if (se) sh.dataset.soft = String(U.round(+(se.getAttribute('rad') || 0) / 9525, 2));
      }
    }
    applyAnchor(sh, anchor, ctx, w, h);
    App.shapes.render(sh);
    return sh;
  }

  /** Read comments.xml (+ commentsExtended.xml: replies and resolved threads). */
  async function loadComments(z, rels) {
    const cm = { byId: {}, parentOf: {}, done: {} };
    const rc = Object.values(rels as Rels).find((r) => /\/comments$/.test(r.type));
    const txt = rc && (await z.text(resolvePath('word/', rc.target)));
    if (!txt) return cm;
    const byPara = {};
    const textOf = (p) => {
      let out = '';
      for (const n of Array.from(p.getElementsByTagNameNS(W, '*'))) {
        const ln = n.localName, inRun = n.parentNode && n.parentNode.localName === 'r';
        if (ln === 't' || ln === 'delText') out += n.textContent;
        else if (inRun && ln === 'tab') out += '\t';
        else if (inRun && (ln === 'br' || ln === 'cr')) out += '\n';
      }
      return out;
    };
    Array.from(parseXML(txt).getElementsByTagNameNS(W, 'comment')).forEach((c) => {
      const id = at(c, 'id');
      if (id == null) return;
      const paras = Array.from(c.getElementsByTagNameNS(W, 'p'));
      cm.byId[id] = { author: at(c, 'author') || '', initials: at(c, 'initials') || '', date: at(c, 'date') || '', text: paras.map(textOf).join('\n').replace(/\s+$/, '') };
      const last = paras[paras.length - 1];
      const pid = last && (last.getAttributeNS(W14, 'paraId') || last.getAttribute('w14:paraId'));
      if (pid) byPara[pid] = id;
    });
    const rx = Object.values(rels as Rels).find((r) => /\/commentsExtended$/.test(r.type));
    const xt = rx && (await z.text(resolvePath('word/', rx.target)));
    if (xt) {
      Array.from(parseXML(xt).getElementsByTagNameNS(W15, 'commentEx')).forEach((e) => {
        const id = byPara[e.getAttributeNS(W15, 'paraId')];
        if (id == null) return;
        const par = byPara[e.getAttributeNS(W15, 'paraIdParent')];
        if (par != null && par !== id) cm.parentOf[id] = par;
        if (e.getAttributeNS(W15, 'done') === '1') cm.done[id] = true;
      });
    }
    return cm;
  }

  const MARK_RE = /<span data-qc[ser]="[^"]*"><\/span>/g;
  /** Turn the comment range markers left by the converter into anchor spans + App.doc.comments data. */
  function anchorComments(html, cm) {
    const out = {};
    const ids = Object.keys(cm.byId);
    if (!ids.length) return { html: html.replace(MARK_RE, ''), comments: out };
    const host = document.createElement('div');
    host.innerHTML = html;
    const q = (attr, id) => host.querySelector(`[${attr}="${CSS.escape(id)}"]`);
    const cidOf = {};
    for (const wid of ids) {
      if (cm.parentOf[wid] != null) continue; // replies are attached to their thread below
      const s = q('data-qcs', wid), e = q('data-qce', wid) || q('data-qcr', wid);
      if (!s && !e) continue;
      const r = document.createRange();
      if (s && e && s.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) { r.setStartAfter(s); r.setEndBefore(e); }
      else { r.setStartAfter(s || e); r.collapse(true); }
      if (!r.toString().trim() && !r.cloneContents().querySelector('img')) {
        const b = (s || e).closest('p,h1,h2,h3,h4,h5,h6,li,td,th'); // a comment on a point: anchor it to its paragraph
        if (!b) continue;
        r.selectNodeContents(b);
      }
      const cid = App.comments.newId();
      if (!App.comments.wrapRange(r, cid, host)) continue;
      const c = cm.byId[wid];
      cidOf[wid] = cid;
      out[cid] = { id: cid, author: c.author, initials: c.initials, date: c.date, text: c.text, done: !!cm.done[wid], replies: [] };
    }
    ids.forEach((wid) => {
      if (cm.parentOf[wid] == null) return;
      let top = cm.parentOf[wid];
      for (let i = 0; i < 50 && cm.parentOf[top] != null; i++) top = cm.parentOf[top];
      const cid = cidOf[top];
      if (!cid) return;
      const c = cm.byId[wid];
      out[cid].replies.push({ id: App.comments.newId(), author: c.author, initials: c.initials, date: c.date, text: c.text });
    });
    host.querySelectorAll('[data-qcs],[data-qce],[data-qcr]').forEach((m) => m.remove());
    return { html: host.innerHTML, comments: out };
  }
  const qmark = (kind, id) => { const m = document.createElement('span'); m.setAttribute('data-qc' + kind, id == null ? '' : id); return m; };
  const setTC = (el, tc) => { el.setAttribute('data-tc', tc.type); el.setAttribute('data-tca', tc.a || ''); if (tc.d) el.setAttribute('data-tcd', tc.d); };

  async function importDocx(buf) {
    const z = await App.zip.read(buf);
    const docTxt = await z.text('word/document.xml');
    if (!docTxt) throw new Error('word/document.xml missing');
    const doc = parseXML(docTxt);
    const rels = await loadRels(z, 'word/_rels/document.xml.rels');
    const theme = await loadTheme(z, rels);
    // styles: what Word's style inheritance needs (basedOn, the style's own paragraph and character properties)
    const styles = {};
    let defPPr = null, defRPr = null;
    const stTxt = await z.text('word/styles.xml');
    if (stTxt) {
      const sd = parseXML(stTxt);
      const pd = sd.getElementsByTagNameNS(W, 'pPrDefault')[0], rd = sd.getElementsByTagNameNS(W, 'rPrDefault')[0];
      defPPr = pd && kid(pd, 'pPr');
      defRPr = rd && kid(rd, 'rPr');
      Array.from(sd.getElementsByTagNameNS(W, 'style')).forEach((s) => {
        const id = at(s, 'styleId');
        const name = (at(kid(s, 'name'), 'val') || id || '').toLowerCase();
        const ppr = kid(s, 'pPr');
        const numPr = ppr && kid(ppr, 'numPr');
        const ol = ppr && kid(ppr, 'outlineLvl');
        styles[id] = { name, basedOn: at(kid(s, 'basedOn'), 'val'), numId: numPr ? at(kid(numPr, 'numId'), 'val') : null, ilvl: numPr ? +(at(kid(numPr, 'ilvl'), 'val') || 0) : 0, def: at(s, 'default') === '1', type: at(s, 'type'),
          pPr: ppr, rPr: kid(s, 'rPr'), outline: ol && at(ol, 'val') != null ? +at(ol, 'val') : null };
      });
    }
    const normalId = Object.keys(styles).find((k) => styles[k].def && styles[k].type === 'paragraph') || null;
    // numbering: each list level's format, text, first number and (for bullets) font
    const numbering = {};
    const nTxt = await z.text('word/numbering.xml');
    if (nTxt) {
      const nd = parseXML(nTxt);
      const lvlOf = (l) => {
        const rp = kid(l, 'rPr'), f = rp && kid(rp, 'rFonts'), lt = kid(l, 'lvlText');
        return { fmt: at(kid(l, 'numFmt'), 'val') || 'decimal', text: lt ? at(lt, 'val') || '' : null, start: kid(l, 'start') ? +at(kid(l, 'start'), 'val') : 1, font: f ? at(f, 'ascii') || at(f, 'hAnsi') || at(f, 'cs') : null };
      };
      const abs = {};
      Array.from(nd.getElementsByTagNameNS(W, 'abstractNum')).forEach((a) => {
        const levels = [];
        kids(a, 'lvl').forEach((l, i) => { levels[at(l, 'ilvl') != null ? +at(l, 'ilvl') : i] = lvlOf(l); });
        abs[at(a, 'abstractNumId')] = levels;
      });
      Array.from(nd.getElementsByTagNameNS(W, 'num')).forEach((n) => {
        const levels = (abs[at(kid(n, 'abstractNumId'), 'val')] || []).slice();
        kids(n, 'lvlOverride').forEach((o) => { // Restart Numbering / Set Numbering Value, or a level of its own
          const i = +(at(o, 'ilvl') || 0), l = kid(o, 'lvl'), so = kid(o, 'startOverride');
          if (l) levels[i] = lvlOf(l);
          if (so) levels[i] = Object.assign({ fmt: 'decimal', text: '%' + (i + 1) + '.', font: null }, levels[i] || {}, { start: +at(so, 'val') || 0 });
        });
        numbering[at(n, 'numId')] = levels;
      });
    }
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    // the sections: each paragraph's sectPr ends one, the body's own is the last (older versions kept by Track Changes left out)
    const inChange = (e) => { for (let x = e.parentElement; x && x !== body; x = x.parentElement) if (/Change$/.test(x.localName)) return true; return false; };
    const sects = Array.from(body.getElementsByTagNameNS(W, 'sectPr')).filter((x) => !inChange(x));
    const sect = kid(body, 'sectPr') || sects[sects.length - 1] || null;
    // document direction: section bidi or majority of paragraphs (right-to-left set on them or by their style)
    const sctx = { styles, defPPr };
    const paras = Array.from(body.getElementsByTagNameNS(W, 'p'));
    const rtlCount = paras.filter((p) => { const pp = kid(p, 'pPr'); return on(kid(pp, 'bidi') || stylePPr(sctx, at(kid(pp, 'pStyle'), 'val') || normalId, 'bidi')); }).length;
    const docDir = (sect && on(kid(sect, 'bidi'))) || rtlCount * 2 >= paras.length ? 'rtl' : 'ltr';
    // the document's font and size (Normal's, else the defaults): the Latin ones, the complex-script ones in right-to-left documents
    const rtlDoc = docDir === 'rtl';
    let defFont = null, defSize = null;
    const pickDefaults = (rpr) => {
      if (!rpr) return;
      const f = kid(rpr, 'rFonts'), name = fontOf(f, rtlDoc, theme) || fontOf(f, !rtlDoc, theme);
      if (name) defFont = name;
      const sz = rtlDoc ? kid(rpr, 'szCs') || kid(rpr, 'sz') : kid(rpr, 'sz') || kid(rpr, 'szCs');
      if (sz && +at(sz, 'val')) defSize = +at(sz, 'val') / 2;
    };
    pickDefaults(defRPr);
    if (normalId) pickDefaults(styles[normalId].rPr);
    const geo = (() => {
      const sz = sect && kid(sect, 'pgSz'), mg = sect && kid(sect, 'pgMar'), v = (el2, n, d) => (el2 && at(el2, n) != null ? Math.abs(+at(el2, n)) / 20 : d);
      let pw = v(sz, 'w', 595.28), ph = v(sz, 'h', 841.89);
      const m = { t: v(mg, 'top', 72), b: v(mg, 'bottom', 72), l: v(mg, 'left', 72), r: v(mg, 'right', 72) };
      // the page exactly as Qalam will lay it out (known paper sizes snap to their size, lengths round to whole pixels, as in
      // App.layout.geom), so positions measured from the right in right-to-left paragraphs come back to the same spot
      const land = pw > ph;
      if (land) [pw, ph] = [ph, pw];
      const key = Object.keys(App.layout.PAPERS).find((k) => { const [a, b] = App.layout.PAPERS[k]; return Math.abs(a - pw) < 3 && Math.abs(b - ph) < 3; });
      if (key) [pw, ph] = App.layout.PAPERS[key];
      if (land) [pw, ph] = [ph, pw];
      const px = (n) => Math.round(U.ptToPx(n));
      const PW = px(pw), PH = px(ph), ML = px(m.l), MR = px(m.r), MT = px(m.t), MB = px(m.b);
      return { PW, PH, ML, MT, MB, CW: Math.max(48, PW - ML - MR), CH: Math.max(48, PH - MT - MB) };
    })();
    const ctx = { z, rels, styles, numbering, base: 'word/', docDir, defFont, defSize, geo, theme, normalId, defPPr, defRPr, srun: {}, numDone: {}, notes: null as any, inNote: false, sects };
    ctx.notes = await loadNotes(z, rels, ctx); // footnotes and endnotes, by id: their text goes into their marks
    const cm = await loadComments(z, rels);
    // sections (sections.ts): each one's headers and footers (one it has not got is Word's Link to Previous), Different
    // First Page and page numbers, ready for the section breaks the body's conversion makes (endSection)
    const hfCache = new Map<string, string>();
    const hfHTML = async (ref: Element) => {
      const rid = ref.getAttributeNS(R, 'id');
      if (hfCache.has(rid)) return hfCache.get(rid);
      let out = '';
      const rel = rels[rid];
      const path = rel ? resolvePath('word/', rel.target) : null;
      const txt = path ? await z.text(path) : null;
      if (txt) {
        const hd = parseXML(txt).documentElement;
        const hrels = await loadRels(z, path.replace(/([^/]+)$/, '_rels/$1.rels'));
        out = normalizeZ(await convertBlocks(hd, Object.assign({}, ctx, { rels: hrels, base: path.replace(/[^/]+$/, ''), bmk: null, sectProps: null, numDone: {} }))).replace(MARK_RE, '');
      }
      hfCache.set(rid, out);
      return out;
    };
    const sectProps = new Map<Element, SectProps>();
    for (const sp of sects) {
      const sp0: SectProps = { hf: {} };
      for (const kind of ['header', 'footer']) for (const ref of kids(sp, kind + 'Reference')) {
        const type = at(ref, 'type') || 'default';
        sp0.hf[(kind + (type === 'first' ? 'First' : type === 'even' ? 'Even' : '')) as HFKind] = await hfHTML(ref);
      }
      if (on(kid(sp, 'titlePg'))) sp0.titlePg = true;
      const pn = kid(sp, 'pgNumType');
      if (pn) {
        const f = PG_FMT_IN[at(pn, 'fmt')];
        if (f && f !== 'decimal') sp0.pgFmt = f;
        const st = at(pn, 'start');
        if (st != null && st !== '' && +st >= 0) sp0.pgStart = Math.floor(+st);
      }
      sectProps.set(sp, sp0);
    }
    Object.assign(ctx, { sectProps, sectAcc: null, sectBreaks: 0 });
    (ctx as any).bmk = { names: refNames(doc), ids: new Map<string, string>() }; // bookmarks cross-references point to
    const anchored = anchorComments(normalizeZ(await convertBlocks(body, ctx)), cm);
    const html = anchored.html;
    const setTxt = await z.text('word/settings.xml');
    const track = !!setTxt && /<w:trackRevisions(?![^>]*w:val="(?:0|false|off)")[^>]*\/?>/.test(setTxt);
    // settings
    const s = App.files.defaultSettings();
    s.dir = docDir;
    if (defFont && !/^\+|theme/i.test(defFont)) s.font = defFont;
    if (defSize) s.fontSize = defSize;
    // the notes' numbering: the section's, else the document's (settings.xml)
    const setDoc = setTxt ? parseXML(setTxt) : null;
    const NOTE_FMT = { decimal: 'decimal', lowerLetter: 'lower-alpha', upperLetter: 'upper-alpha', lowerRoman: 'lower-roman', upperRoman: 'upper-roman', chicago: 'symbols', hindiNumbers: 'arabic-indic', arabicIndic: 'arabic-indic', arabicAlpha: 'arabic-alpha', arabicAbjad: 'arabic-abjad' };
    const notePr = (name) => {
      const el = (sect && kid(sect, name)) || (setDoc && setDoc.getElementsByTagNameNS(W, name)[0]) || null;
      if (!el) return null;
      const st = +at(kid(el, 'numStart'), 'val');
      return { fmt: NOTE_FMT[at(kid(el, 'numFmt'), 'val')] || null, start: st >= 1 ? st : null, restart: at(kid(el, 'numRestart'), 'val') === 'eachPage' ? 'page' : null };
    };
    const fpr = notePr('footnotePr'), epr = notePr('endnotePr');
    if ((fpr && (fpr.fmt || fpr.start || fpr.restart)) || (epr && (epr.fmt || epr.start))) {
      s.notes = { foot: { fmt: (fpr && fpr.fmt) || 'decimal', start: (fpr && fpr.start) || 1, restart: (fpr && fpr.restart) || 'continuous' }, end: { fmt: (epr && epr.fmt) || 'lower-roman', start: (epr && epr.start) || 1 } };
    }
    const dts = setTxt && /<w:defaultTabStop w:val="(\d+)"/.exec(setTxt); // the document's default tab stops (Word: every 0.5 inch)
    if (dts && +dts[1] > 0 && +dts[1] !== 720) s.tabStop = U.round(+dts[1] / 20, 2);
    let header = '', footer = '';
    if (sect) {
      const sz = kid(sect, 'pgSz');
      if (sz) {
        let w = +at(sz, 'w') / 20, h = +at(sz, 'h') / 20;
        s.orientation = at(sz, 'orient') === 'landscape' || w > h ? 'landscape' : 'portrait';
        if (w > h) [w, h] = [h, w];
        const key = Object.keys(App.layout.PAPERS).find((k) => { const [pw, ph] = App.layout.PAPERS[k]; return Math.abs(pw - w) < 3 && Math.abs(ph - h) < 3; });
        if (key) s.size = key; else { s.size = 'custom'; s.width = w; s.height = h; }
      }
      const mg = kid(sect, 'pgMar');
      if (mg) {
        const v = (n, d) => (at(mg, n) != null ? Math.abs(+at(mg, n)) / 20 : d);
        s.margins = { top: v('top', 72), bottom: v('bottom', 72), left: v('left', 72), right: v('right', 72) };
        s.headerDist = v('header', 36);
        s.footerDist = v('footer', 36);
      }
    }
    // the last section's headers, footers and page numbers are the document's (after a section break, one it has not got
    // shows the section before's: Link to Previous)
    const lastP: SectProps = (ctx as any).sectAcc || { hf: {} };
    header = lastP.hf.header != null ? lastP.hf.header : '';
    footer = lastP.hf.footer != null ? lastP.hf.footer : '';
    const sx: any = {}, shf: any = {};
    ['headerFirst', 'footerFirst', 'headerEven', 'footerEven'].forEach((k) => { if (lastP.hf[k] != null) shf[k] = lastP.hf[k]; });
    if (Object.keys(shf).length) sx.hf = shf;
    const link = (ctx as any).sectBreaks ? ['header', 'footer'].filter((k) => lastP.hf[k] == null) : [];
    if (link.length) sx.link = link;
    if (lastP.titlePg) sx.titlePg = true;
    if (lastP.pgFmt) sx.pgFmt = lastP.pgFmt;
    if (lastP.pgStart != null) sx.pgStart = lastP.pgStart;
    if (Object.keys(sx).length) s.sect = sx;
    if (setTxt && /<w:evenAndOddHeaders(?![^>]*w:val="(?:0|false|off)")[^>]*\/?>/.test(setTxt)) s.evenOdd = true; // Different Odd & Even Pages
    let title = '';
    const core = await z.text('docProps/core.xml');
    if (core) { const m = /<dc:title>([^<]*)<\/dc:title>/.exec(core); if (m) title = m[1]; }
    return { html, header, footer, settings: s, title, docTitle: title, comments: anchored.comments, track };
  }

  /** A font from <w:rFonts>: the Latin one (ascii/hAnsi) or the complex-script (Arabic) one, theme fonts resolved. */
  function fontOf(f, cs, theme) {
    if (!f) return null;
    const fonts = (theme && theme.fonts) || {};
    const th = (k) => { const v = at(f, k); return v ? (/major/i.test(v) ? (/bidi/i.test(v) ? fonts.majorCs : fonts.majorLatin) : /bidi/i.test(v) ? fonts.minorCs : fonts.minorLatin) || null : null; };
    return cs ? at(f, 'cs') || th('cstheme') : at(f, 'ascii') || at(f, 'hAnsi') || th('asciiTheme') || th('hAnsiTheme');
  }
  /** A paragraph property from Word's style inheritance: the nearest of the style, its basedOn styles and the document
   *  defaults that has the element (with attr: that has the attribute, or alt; spacing and ind merge attribute by attribute). */
  function stylePPr(ctx, sid, name, attr?, alt?) {
    const has = (e) => !!e && (!attr || at(e, attr) != null || (!!alt && at(e, alt) != null));
    for (let id = sid, i = 0; id && i < 12; i++) {
      const st = ctx.styles[id];
      if (!st) break;
      const e = kid(st.pPr, name);
      if (has(e)) return e;
      id = st.basedOn;
    }
    const d = kid(ctx.defPPr, name);
    return has(d) ? d : null;
  }
  /** A paragraph's tab stops: the document defaults', its style's (basedOn styles first), then its own; a "clear" stop
   *  takes away an inherited one at its position. Start/end are left/right (logical, as Qalam keeps them). */
  function tabsOf(ctx, sid, pPr): TabStop[] {
    const stops = new Map<number, TabStop>();
    const apply = (tabsEl) => kids(tabsEl, 'tab').forEach((tb) => {
      const pos = +at(tb, 'pos');
      if (isNaN(pos)) return;
      const v = at(tb, 'val');
      if (v === 'clear') { stops.delete(pos); return; }
      const type = v === 'start' ? 'left' : v === 'end' ? 'right' : v;
      if (!App.tabStops.TYPES.includes(type)) return; // "num" (a list's tab) and unknown kinds
      const ld = at(tb, 'leader');
      stops.set(pos, { type, pos: U.round(pos / 20, 2), leader: App.tabStops.LEADERS.includes(ld) ? ld : '' });
    });
    apply(kid(ctx.defPPr, 'tabs'));
    const chain = [];
    for (let id = sid, i = 0; id && i < 12 && ctx.styles[id]; i++) { chain.unshift(ctx.styles[id]); id = ctx.styles[id].basedOn; }
    chain.forEach((st) => apply(kid(st.pPr, 'tabs')));
    apply(kid(pPr, 'tabs'));
    return Array.from(stops.values()).sort((a, b) => a.pos - b.pos);
  }
  /** The character properties a style gives (its basedOn styles' first, a paragraph style on the document defaults). */
  function styleRun(ctx, sid, withDefaults) {
    const key = (withDefaults ? 'p:' : 'c:') + sid;
    if (ctx.srun[key]) return ctx.srun[key];
    const chain = [];
    for (let id = sid, i = 0; id && i < 12 && ctx.styles[id]; i++) { chain.unshift(ctx.styles[id]); id = ctx.styles[id].basedOn; }
    const raw: RawRun = withDefaults ? rawRun(ctx.defRPr, ctx) : {};
    chain.forEach((st) => mergeRaw(raw, rawRun(st.rPr, ctx)));
    return (ctx.srun[key] = raw);
  }

  /** Stacking order of the floating objects in one converted part. relativeHeight values differ wildly between
   *  producers (Word counts up from 251658240 in steps of 1024, LibreOffice from 0), so keep only their order, as 1…n. */
  function normalizeZ(html) {
    if (!/\sdata-z="/.test(html)) return html;
    const t = document.createElement('template');
    t.innerHTML = html;
    Array.from(t.content.querySelectorAll('.shape[data-z]')).map((s, i) => ({ s, i, z: +s.getAttribute('data-z') || 0 }))
      .sort((a, b) => a.z - b.z || a.i - b.i).forEach((o, k) => o.s.setAttribute('data-z', String(k + 1)));
    return t.innerHTML;
  }

  async function convertBlocks(container, ctx) {
    const frag = document.createElement('div');
    let lists = [];
    const close = () => { lists = []; };
    let drop = null; // a drop cap waiting for the paragraph it starts
    let tocDepth = 0; // inside a table of contents' field: how many fields are open (its entries are left out)
    // the body's sections: one with columns becomes a column section (columns.ts); one that starts on a new page (Word's
    // Next Page break, the default) gets a page break before it
    const isBody = container.localName === 'body' && ctx.sects;
    let secStart = 0;
    const endSection = (sp) => {
      if (!isBody || !sp) return;
      close(); flushDrop();
      const cols = kid(sp, 'cols');
      const n = Math.min(6, +at(cols, 'num') || (cols ? kids(cols, 'col').length : 0) || 1);
      if (n >= 2 && frag.childNodes.length > secStart) {
        const sec = document.createElement('div');
        sec.className = 'cols';
        sec.setAttribute('data-cols', String(n));
        const space = at(cols, 'space');
        sec.setAttribute('data-gap', String(U.round((space != null && !isNaN(+space) ? +space : 720) / 20, 2)));
        if (on(cols) && /^(1|true|on)$/i.test(at(cols, 'sep') || '')) sec.setAttribute('data-rule', '1');
        const nodes = Array.from(frag.childNodes).slice(secStart);
        frag.insertBefore(sec, nodes[0]);
        nodes.forEach((x) => sec.appendChild(x));
      }
      const next = ctx.sects[ctx.sects.indexOf(sp) + 1];
      if (ctx.sectProps && App.sections) {
        // Word's sections as Qalam's: a section break where the next one starts on a new page (or an even or odd one), or
        // has headers, page numbers or Different First Page of its own; else (only its columns differ) the two are one
        const SX = App.sections, mine: SectProps = ctx.sectProps.get(sp) || { hf: {} };
        ctx.sectAcc = ctx.sectAcc ? accMerge(ctx.sectAcc, mine) : SX.copy(mine);
        if (next) {
          const tp = at(kid(next, 'type'), 'val') || 'nextPage';
          const start = { continuous: 'cont', evenPage: 'even', oddPage: 'odd', nextColumn: 'cont' }[tp] || 'next';
          const theirs: SectProps = ctx.sectProps.get(next) || { hf: {} };
          if (start !== 'cont' || sectDiffers(mine, theirs)) {
            if (start !== 'cont' && frag.lastElementChild && frag.lastElementChild.classList.contains('page-break')) frag.lastElementChild.remove(); // the break is the new page
            const b = document.createElement('div');
            b.className = 'sect-break';
            b.setAttribute('contenteditable', 'false');
            b.setAttribute('data-type', start);
            b.setAttribute('data-sect', SX.serialize(ctx.sectAcc));
            frag.appendChild(b);
            ctx.sectAcc = null;
            ctx.sectBreaks++;
          }
        }
      } else if (next && /^(nextPage|oddPage|evenPage)$/.test(at(kid(next, 'type'), 'val') || 'nextPage') && frag.childNodes.length && !(frag.lastElementChild && frag.lastElementChild.classList.contains('page-break'))) frag.appendChild(pageBreakEl());
      secStart = frag.childNodes.length;
    };
    const flushDrop = () => { if (!drop) return; const p0 = document.createElement('p'); p0.appendChild(drop); frag.appendChild(p0); drop = null; };
    const walk = async (parent) => {
      for (const node of Array.from(parent.children)) {
        const name = node.localName;
        if (name === 'p') {
          if (tocDepth > 0) { tocDepth = Math.max(0, tocDepth + fieldDelta(node)); continue; } // an entry of a table of contents
          // a paragraph that only holds a section break (as Qalam writes one: empty, a hairline high): the break, no line
          const ownSect = isBody && kid(kid(node, 'pPr'), 'sectPr');
          if (ownSect && !node.getElementsByTagNameNS(W, 'r').length) {
            const sp0 = kid(kid(node, 'pPr'), 'spacing');
            if (at(sp0, 'lineRule') === 'exact' && +at(sp0, 'line') <= 40) { if (ctx.sects.includes(ownSect)) endSection(ownSect); continue; }
          }
          const tocInstr = Array.from(node.getElementsByTagNameNS(W, 'instrText')).map((x: Element) => x.textContent).join('');
          if (/^\s*TOC\b/i.test(tocInstr) && !/\\f\b/i.test(tocInstr)) { // a table of contents, or of figures (\c, \a; not \f: TC entries)
            close(); flushDrop();
            frag.appendChild(tocBlock(node, ctx));
            tocDepth = Math.max(0, fieldDelta(node));
            continue;
          }
          const info = paraInfo(node, ctx);
          if (info.pageBreakBefore && container.localName === 'body' && !frag.firstChild) info.pageBreakBefore = false; // no blank first page
          if (info.pageBreakBefore && frag.lastElementChild && (frag.lastElementChild.classList.contains('page-break') || (frag.lastElementChild.classList.contains('sect-break') && frag.lastElementChild.getAttribute('data-type') !== 'cont'))) info.pageBreakBefore = false; // already on a new page (a section break)
          const els = await convertParagraph(node, info, ctx);
          if (info.dropCap && els.length && /^(P|H[1-6])$/.test(els[els.length - 1].tagName)) {
            flushDrop();
            const b = els.pop();
            drop = document.createElement('span');
            drop.setAttribute('data-dropcap', info.dropCap.kind);
            drop.setAttribute('data-lines', String(info.dropCap.lines));
            drop.style.lineHeight = U.round(info.dropCap.lineH || info.dropCap.lines * (ctx.defSize || 11) * 1.25, 1) + 'pt';
            while (b.firstChild) drop.appendChild(b.firstChild);
            if (drop.lastChild && drop.lastChild.nodeName === 'BR') drop.lastChild.remove();
            els.forEach((e) => { close(); frag.appendChild(e); });
            continue;
          }
          if (drop) {
            const first = els.find((e) => /^(P|H[1-6])$/.test(e.tagName));
            if (first) { if (first.firstChild && first.firstChild.nodeName === 'BR' && first.childNodes.length === 1) first.firstChild.remove(); first.insertBefore(drop, first.firstChild); drop = null; } else flushDrop();
          }
          if (info.num && els[0]) {
            const lvl = Math.min(info.num.ilvl, 8);
            while (lists.length > lvl + 1) lists.pop();
            if (lists.length === lvl + 1 && (lists[lvl].numId !== info.num.numId || lists[lvl].tag !== info.num.tag)) lists.pop();
            while (lists.length < lvl + 1) {
              const L = document.createElement(info.num.tag);
              if (info.num.style) L.style.listStyleType = info.num.style;
              if (info.dir) L.setAttribute('dir', info.dir);
              // its first number: the level's start value, plus the items an earlier part of the same list already
              // numbered (Word numbers a list on across the paragraphs that interrupt it)
              if (info.num.tag === 'OL' && lists.length === lvl) {
                const first = (info.num.start ?? 1) + (lvl === 0 ? ctx.numDone[info.num.numId] || 0 : 0);
                if (first !== 1) L.setAttribute('start', String(first));
              }
              if (!lists.length) frag.appendChild(L);
              else {
                const parentList = lists[lists.length - 1].el;
                let li = parentList.lastElementChild;
                if (!li) { li = document.createElement('li'); parentList.appendChild(li); }
                li.appendChild(L);
              }
              lists.push({ el: L, numId: info.num.numId, tag: info.num.tag });
            }
            const li = document.createElement('li');
            const p = els[0];
            while (p.firstChild) li.appendChild(p.firstChild);
            if (!li.firstChild) li.appendChild(document.createElement('br'));
            if (p.style.textAlign) li.style.textAlign = p.style.textAlign;
            ['data-tc', 'data-tca', 'data-tcd', 'data-kashida', 'data-tabs'].forEach((a) => { if (p.getAttribute(a)) li.setAttribute(a, p.getAttribute(a)); });
            lists[lvl].el.appendChild(li);
            if (lvl === 0 && info.num.tag === 'OL') ctx.numDone[info.num.numId] = (ctx.numDone[info.num.numId] || 0) + 1;
            els.slice(1).forEach((e) => { close(); frag.appendChild(e); });
          } else {
            close();
            els.forEach((e) => frag.appendChild(e));
          }
          const sp = kid(kid(node, 'pPr'), 'sectPr');
          if (sp && isBody && ctx.sects.includes(sp)) endSection(sp);
        } else if (name === 'tbl') { close(); flushDrop(); frag.appendChild(await convertTable(node, ctx)); }
        else if (name === 'sdt') { const c = kid(node, 'sdtContent'); if (c) await walk(c); }
        else if (name === 'customXml' || name === 'ins' || name === 'smartTag' || name === 'txbxContent') await walk(node);
        else if (name === 'commentRangeStart') frag.appendChild(qmark('s', at(node, 'id')));
        else if (name === 'commentRangeEnd') frag.appendChild(qmark('e', at(node, 'id')));
      }
    };
    await walk(container);
    flushDrop();
    if (isBody) endSection(kid(container, 'sectPr') || ctx.sects[ctx.sects.length - 1]); // the last section
    if (isBody && ctx.bmk) resolveRefs(frag); // cross-references: to the elements their bookmarks are on
    return frag.innerHTML;
  }

  /* ---- sections (sections.ts) ---- */
  const PG_FMT_IN = { decimal: 'decimal', numberInDash: 'dash', lowerLetter: 'lower-alpha', upperLetter: 'upper-alpha', lowerRoman: 'lower-roman', upperRoman: 'upper-roman', hindiNumbers: 'arabic-indic', arabicAlpha: 'arabic-alpha', arabicAbjad: 'arabic-abjad' };
  const PG_FMT_OUT = { dash: 'numberInDash', 'lower-alpha': 'lowerLetter', 'upper-alpha': 'upperLetter', 'lower-roman': 'lowerRoman', 'upper-roman': 'upperRoman', 'arabic-indic': 'hindiNumbers', 'arabic-alpha': 'arabicAlpha', 'arabic-abjad': 'arabicAbjad' };
  /** Whether a Word section needs a section break before it in Qalam, beyond its columns: headers or footers of its own,
   *  another Different First Page or page number format, or its own first page number. */
  function sectDiffers(a: SectProps, b: SectProps) {
    return Object.keys(b.hf).length > 0 || !!a.titlePg !== !!b.titlePg || (a.pgFmt || '') !== (b.pgFmt || '') || b.pgStart != null;
  }
  /** Two Word sections that are one section in Qalam: the first one's settings, with headers the later one adds. */
  function accMerge(acc: SectProps, p: SectProps): SectProps {
    const out = App.sections.copy(acc);
    Object.keys(p.hf).forEach((k) => { if (out.hf[k] == null) out.hf[k] = p.hf[k]; });
    return out;
  }

  /** Fields opened minus fields closed in a paragraph. */
  const fieldDelta = (p) => Array.from(p.getElementsByTagNameNS(W, 'fldChar')).reduce((d: number, f: Element) => d + (at(f, 'fldCharType') === 'begin' ? 1 : at(f, 'fldCharType') === 'end' ? -1 : 0), 0);
  /** A Word TOC field as a Qalam table of contents: its levels (\o "1-3"), page numbers (\n: none) and the right tab stop
   *  and leader of its first entry. */
  function tocBlock(p, ctx) {
    const instr = Array.from(p.getElementsByTagNameNS(W, 'instrText')).map((x: Element) => x.textContent).join('');
    const o = Object.assign({}, App.toc.DEF);
    const lv = /\\o\s+"?\s*(\d)\s*-\s*(\d)/.exec(instr);
    if (lv) o.levels = Math.max(1, Math.min(6, +lv[2]));
    if (/\\n(?!\s*"?\s*\d)/.test(instr)) o.pages = false;
    const cap = /\\([ac])\s+(?:"([^"]+)"|([^\s\\]+))/i.exec(instr); // a table of figures: its caption label
    if (cap) { o.cap = (cap[2] || cap[3]).replace(/_/g, ' ').trim().slice(0, 40); o.lab = cap[1].toLowerCase() === 'c'; }
    const pPr = kid(p, 'pPr');
    const right = tabsOf(ctx, at(kid(pPr, 'pStyle'), 'val'), pPr).filter((st) => st.type === 'right').pop();
    if (o.pages) { o.right = !!right; o.leader = right && ['dot', 'hyphen', 'underscore'].includes(right.leader) ? right.leader as any : right ? '' : 'dot'; }
    const d = document.createElement('div');
    d.className = 'toc';
    d.setAttribute('contenteditable', 'false');
    d.setAttribute('data-toc', App.toc.serialize(o));
    return d;
  }

  function styleTag(styleId, ctx) {
    let id = styleId;
    for (let i = 0; i < 8 && id; i++) {
      const st = ctx.styles[id];
      const name = st ? st.name : String(id).toLowerCase();
      if (name === 'toc heading') return { tag: 'P', cls: 'st-tocheading' }; // a table of contents' title
      if (name === 'caption') return { tag: 'P', cls: 'st-caption' }; // a caption (captions.ts)
      if (st && st.outline != null && st.outline >= 9) return { tag: 'P' }; // body-text level: not a heading
      let m = /^heading\s*([1-6])$/.exec(name) || /^heading([1-6])$/.exec(String(id).toLowerCase());
      if (m) return { tag: 'H' + m[1] };
      if (name === 'title') return { tag: 'P', cls: 'st-title' };
      if (name === 'subtitle') return { tag: 'P', cls: 'st-subtitle' };
      if (name === 'quote') return { tag: 'P', cls: 'st-quote' };
      if (name === 'intense quote') return { tag: 'P', cls: 'st-intense' };
      if (name === 'no spacing') return { tag: 'P', cls: 'st-nospace' };
      if (st && st.outline != null && st.outline >= 0 && st.outline < 6) return { tag: 'H' + (st.outline + 1) }; // a style at an outline level
      id = st && st.basedOn;
    }
    return { tag: 'P' };
  }

  /** How a list level shows in Qalam (null: a level that shows no number). Bullets in symbol fonts become their Unicode
   *  characters; a list whose levels repeat the numbers above them (1.1, 1.1.1) is a "legal" list (doc-styles.ts). */
  function listStyleOf(numId, ilvl, ctx): { tag: string; style: string | null; start?: number; ch?: string } | null {
    const levels = ctx.numbering[numId] || [];
    const lv = levels[ilvl] || { fmt: 'decimal', text: null, start: 1, font: null };
    if (lv.fmt === 'none' || (lv.text === '' && lv.fmt !== 'bullet')) return null;
    if (lv.fmt === 'bullet') {
      let ch = lv.text || '•';
      const sym = U.symbolText(ch, lv.font);
      if (sym.mapped) ch = sym.text; else if (/^[-]/.test(ch)) ch = '•'; // a symbol-font bullet with no known character
      ch = Array.from(ch.trim())[0] || '•';
      const style = ch === 'o' ? 'circle' : /[▪■§]/.test(ch) ? 'square' : /[•●·]/.test(ch) ? null : `"${ch}  "`;
      return { tag: 'UL', style, ch };
    }
    const map = { decimal: null, lowerLetter: 'lower-alpha', upperLetter: 'upper-alpha', lowerRoman: 'lower-roman', upperRoman: 'upper-roman', hindiNumbers: 'arabic-indic', arabicAlpha: 'arabic-alpha', arabicAbjad: 'arabic-abjad' };
    let style = map[lv.fmt] !== undefined ? map[lv.fmt] : null;
    if (lv.fmt === 'decimal' && /\)$/.test(lv.text || '')) style = 'paren-decimal';
    if (levels.some((x, i) => i > 0 && x && x.fmt !== 'bullet' && x.fmt !== 'none' && /%[1-9][^%]*%[1-9]/.test(x.text || ''))) style = 'legal';
    return { tag: 'OL', style, start: lv.start >= 0 ? lv.start : 1 };
  }

  interface ParaInfo {
    tag: string; cls: string | null; css: Record<string, string>; dir: string | null; num: any; pageBreakBefore: boolean; tc?: { type: string; a: any; d: any };
    sid?: string | null; hnum?: string; hchar?: string; kashida?: string; dropCap?: { kind: string; lines: number; lineH: number | null }; look?: Record<string, string>; tabs?: string;
  }
  /** Blocks Qalam's own styles give a look of their own (heading colours, sizes, centring): a Word file's style replaces it. */
  const ownLook = (info) => /^H[1-6]$/.test(info.tag) || /\bst-(title|subtitle|quote|intense)\b/.test(info.cls || '');

  function paraInfo(p, ctx): ParaInfo {
    const pPr = kid(p, 'pPr');
    const info: ParaInfo = { tag: 'P', cls: null, css: {}, dir: null, num: null, pageBreakBefore: false };
    const sid = at(kid(pPr, 'pStyle'), 'val') || ctx.normalId || null;
    info.sid = sid;
    if (sid) Object.assign(info, styleTag(sid, ctx));
    // a property set on the paragraph, else by its style (Word's style inheritance)
    const pv = (name, attr?, alt?) => { const d = kid(pPr, name); return d && (!attr || at(d, attr) != null || (!!alt && at(d, alt) != null)) ? d : stylePPr(ctx, sid, name, attr, alt); };
    const numPr = kid(pPr, 'numPr');
    let numId = numPr ? at(kid(numPr, 'numId'), 'val') : null;
    let ilvl = numPr ? +(at(kid(numPr, 'ilvl'), 'val') || 0) : 0;
    if (!numId && sid && ctx.styles[sid] && ctx.styles[sid].numId) { numId = ctx.styles[sid].numId; ilvl = ctx.styles[sid].ilvl; }
    if (numId && numId !== '0' && ctx.numbering[numId]) { const ls = listStyleOf(numId, ilvl, ctx); if (ls) info.num = Object.assign({ numId, ilvl }, ls); }
    // a numbered heading stays a heading: its number style goes to data-hnum (format.ts)
    if (info.num && /^H[1-6]$/.test(info.tag)) {
      info.hnum = info.num.tag === 'UL' ? 'bullet' : !info.num.style || info.num.style === 'legal' ? 'decimal' : info.num.style;
      if (info.num.tag === 'UL') info.hchar = info.num.ch || '•';
      info.num = null;
    }
    const own = ownLook(info);
    const rtl = on(pv('bidi'));
    const dir = rtl ? 'rtl' : 'ltr';
    if (dir !== ctx.docDir) info.dir = dir;
    const jc = at(pv('jc'), 'val');
    if (jc) {
      const logical = /^(left|start)$/.test(jc) ? 'start' : /^(right|end)$/.test(jc) ? 'end' : jc === 'center' ? 'center' : /both|distribute|kashida/i.test(jc) ? 'justify' : null;
      if (logical === 'center' || logical === 'justify') info.css.textAlign = logical;
      else if (logical === 'end') info.css.textAlign = rtl ? 'left' : 'right';
      const k = /^(low|medium|high)Kashida$/i.exec(jc); // Arabic justified with kashida: kept for Word (browsers widen the spaces)
      if (k) info.kashida = k[1].toLowerCase();
    }
    if (!info.css.textAlign && /\bst-(quote|intense)\b/.test(info.cls || '')) info.css.textAlign = 'start'; // Qalam's centres them
    if (!info.num && !info.hnum) {
      const se = pv('ind', 'start', 'left'), ee = pv('ind', 'end', 'right'), fe = pv('ind', 'firstLine', 'hanging');
      const st = +(at(se, 'start') ?? at(se, 'left') ?? 0), en = +(at(ee, 'end') ?? at(ee, 'right') ?? 0);
      const fl = +(at(fe, 'firstLine') || 0), hg = +(at(fe, 'hanging') || 0);
      if (st) info.css.marginInlineStart = U.round(st / 20, 1) + 'pt';
      if (en) info.css.marginInlineEnd = U.round(en / 20, 1) + 'pt';
      if (fl) info.css.textIndent = U.round(fl / 20, 1) + 'pt';
      else if (hg) info.css.textIndent = -U.round(hg / 20, 1) + 'pt';
    }
    // spacing: what Word shows (0 before and after, single lines, where nothing sets them); written where it differs from
    // Qalam's paragraph (8 pt after, Word's 1.08 lines), always for blocks with a look of their own; table cells keep
    // Qalam's (the table style's) spacing unless the paragraph sets its own
    const be = pv('spacing', 'before'), ae = pv('spacing', 'after'), le = pv('spacing', 'line');
    const direct = (e) => !!e && e.parentElement === pPr;
    const before = be ? +at(be, 'before') : 0, after = ae ? +at(ae, 'after') : 0;
    const line = le ? +at(le, 'line') : 240, rule = le ? at(le, 'lineRule') : 'auto';
    if (!info.num && (!ctx.inCell || direct(be))) { const v = U.round(before / 20, 1); if (own || v || direct(be)) info.css.marginTop = v + 'pt'; }
    if (!info.num && (!ctx.inCell || direct(ae))) { const v = U.round(after / 20, 1); if (own || v !== 8 || direct(ae)) info.css.marginBottom = v + 'pt'; }
    if (line && (!ctx.inCell || direct(le))) {
      if (!rule || rule === 'auto') { const mult = line / 240; if (own || Math.abs(mult - 1.08) > 0.02) info.css.lineHeight = String(+(mult * App.format.LH_BASE).toFixed(3)); }
      else if (rule === 'exact') info.css.lineHeight = U.round(line / 20, 1) + 'pt';
      else info.css.lineHeight = `max(${App.format.LH_BASE}em, ${U.round(line / 20, 1)}pt)`; // "At least": never smaller than single spacing
    }
    const shd = kid(pPr, 'shd');
    const fill = shd && at(shd, 'fill');
    if (fill && fill !== 'auto' && /^[0-9A-F]{6}$/i.test(fill) && fill.toUpperCase() !== 'FFFFFF') info.css.backgroundColor = '#' + fill;
    const bdr = kid(pPr, 'pBdr');
    if (bdr) ['top', 'bottom', 'left', 'right'].forEach((k) => {
      const b = kid(bdr, k), val = b && at(b, 'val');
      if (!b || !val || /none|nil/.test(val)) return;
      const K = k.charAt(0).toUpperCase() + k.slice(1), col = at(b, 'color');
      const kind = /double/.test(val) ? 'double' : /dot/.test(val) ? 'dotted' : /dash/.test(val) ? 'dashed' : 'solid';
      const w = U.round(Math.max(0.25, (+at(b, 'sz') || 6) / 8) * (kind === 'double' ? 3 : 1), 2);
      info.css['border' + K] = `${w}pt ${kind} ${col && /^[0-9A-F]{6}$/i.test(col) ? '#' + col : '#000'}`;
      const sp = +at(b, 'space');
      if (sp > 1 && (k === 'top' || k === 'bottom')) info.css['padding' + K] = sp + 'pt';
    });
    const tabs = tabsOf(ctx, sid, pPr);
    if (tabs.length) info.tabs = App.tabStops.serialize(tabs);
    info.pageBreakBefore = on(pv('pageBreakBefore'));
    const fp = kid(pPr, 'framePr'), dc = at(fp, 'dropCap'); // Insert › Drop Cap: the letter's paragraph, merged into the next one
    if (dc === 'drop' || dc === 'margin') info.dropCap = { kind: dc, lines: Math.max(1, Math.min(10, +at(fp, 'lines') || 3)), lineH: rule === 'exact' && line ? line / 20 : null };
    const prPr = kid(pPr, 'rPr');
    const pdel = prPr && (kid(prPr, 'del') || kid(prPr, 'moveFrom')), pins = prPr && (kid(prPr, 'ins') || kid(prPr, 'moveTo'));
    if (pdel || pins) info.tc = { type: pdel ? 'del' : 'ins', a: at(pdel || pins, 'author') || '', d: at(pdel || pins, 'date') || '' };
    return info;
  }

  function makeBlock(info) {
    const b = document.createElement(info.tag);
    if (info.cls) b.className = info.cls;
    if (info.dir) b.setAttribute('dir', info.dir);
    if (info.hnum) { b.setAttribute('data-hnum', info.hnum); if (info.hchar) b.setAttribute('data-hchar', info.hchar); }
    if (info.kashida) b.setAttribute('data-kashida', info.kashida);
    if (info.tabs) b.setAttribute('data-tabs', info.tabs);
    Object.assign(b.style, info.css);
    if (info.look) Object.keys(info.look).forEach((k) => { if (info.look[k]) b.style[k] = info.look[k]; });
    return b;
  }
  const pageBreakEl = () => { const d = document.createElement('div'); d.className = 'page-break'; d.setAttribute('contenteditable', 'false'); return d; };

  async function imageFromRid(rid, ctx, cx, cy) {
    const rel = ctx.rels[rid];
    if (!rel || rel.external) return null;
    const path = resolvePath(ctx.base, rel.target);
    const bytes = await ctx.z.bytes(path);
    if (!bytes) return null;
    const ext = path.split('.').pop().toLowerCase();
    if (/emf|wmf/.test(ext)) return null; // not displayable in browsers
    const img = document.createElement('img');
    img.src = 'data:' + (MIME[ext] || 'image/png') + ';base64,' + U.bytesToBase64(bytes);
    if (cx) img.style.width = Math.round(cx / 9525) + 'px';
    return img;
  }

  async function convertParagraph(p, info, ctx) {
    const blocks = [];
    const outerRTL = ctx.paraRTL, outerOwn = ctx.ownLook, outerRun = ctx.pRun;
    ctx.paraRTL = info.dir ? info.dir === 'rtl' : ctx.docDir === 'rtl'; // shapes in this paragraph position from its start side
    ctx.ownLook = ownLook(info); // Word's look for the paragraph style replaces Qalam's (runFmt)
    ctx.pRun = info.sid ? styleRun(ctx, info.sid, true) : null; // the character formatting the paragraph style gives
    // …on the block too, so what Qalam draws itself in it (a heading's number) and text typed later look the same
    // (the complex-script size and font in right-to-left blocks)
    if (ctx.ownLook) { const lk = runFmt(null, ctx, ctx.paraRTL); info.look = { fontWeight: lk.b ? 'bold' : lk.b === false ? 'normal' : '', fontStyle: lk.i ? 'italic' : lk.i === false ? 'normal' : '', color: lk.color || '', fontSize: lk.size ? lk.size + 'pt' : '', fontFamily: lk.font ? App.layout.fontStack(lk.font) : '' }; }
    let cur = makeBlock(info);
    if (info.pageBreakBefore) blocks.push(pageBreakEl());
    const field = { phase: 0, instr: '', custom: null as HTMLElement, span: null as HTMLElement }; // 0 none, 1 instruction, 2 result (3: left out, 4: into span); custom: a note mark whose own text follows
    const breakPage = () => { if (cur.firstChild) blocks.push(cur); blocks.push(pageBreakEl()); cur = makeBlock(info); };
    const breakColumn = () => { if (cur.firstChild) blocks.push(cur); const cb = document.createElement('div'); cb.className = 'col-break'; cb.setAttribute('contenteditable', 'false'); blocks.push(cb); cur = makeBlock(info); };

    const runNode = async (r, target) => {
      const rPr = kid(r, 'rPr');
      const fmt = runFmt(rPr, ctx);
      if (fmt.hidden) { // hidden text: kept, in a span that isn't shown (Show/Hide ¶ shows it), so saving keeps it
        const hs = document.createElement('span');
        hs.setAttribute('data-hidden', '1');
        target.appendChild(hs);
        target = hs;
      }
      // mc:AlternateContent: use the wordprocessing-shape choice (or the fallback)
      const alt = (ac) => { const ch = kids(ac, 'Choice').find((x) => /\bwps\b/.test(x.getAttribute('Requires') || '')); const src = ch || kid(ac, 'Fallback'); return src ? Array.from(src.children) : []; };
      const children = [];
      for (const c0 of Array.from(r.children)) (c0.localName === 'AlternateContent' ? alt(c0) : [c0]).forEach((x) => children.push(x));
      for (const c of children) {
        const n = c.localName;
        if (n === 'fldChar') {
          const tp = at(c, 'fldCharType');
          if (tp === 'begin') { field.phase = 1; field.instr = ''; }
          else if (tp === 'separate') {
            field.phase = 2;
            const ins = field.instr.trim().toUpperCase();
            if (/^PAGE\b/.test(ins)) { target.appendChild(fieldSpan('fld-page')); field.phase = 3; }
            else if (/^NUMPAGES\b/.test(ins)) { target.appendChild(fieldSpan('fld-pages')); field.phase = 3; }
            else if (!ctx.inNote && ctx.bmk && /^(SEQ|STYLEREF|REF|PAGEREF|NOTEREF)\s/.test(ins)) { // captions' numbers, cross-references (in the body)
              const sp = captionField(field.instr);
              if (sp === 'skip') field.phase = 3;
              else if (sp) { target.appendChild(sp); field.span = sp; field.phase = sp.classList.contains('fld-seq') ? 3 : 4; }
            }
          } else if (tp === 'end') { field.phase = 0; field.span = null; }
          continue;
        }
        if (n === 'instrText') { if (field.phase === 1) field.instr += c.textContent; continue; }
        if (field.phase === 1 || field.phase === 3) continue;
        if (field.phase === 4) { if (field.span) field.span.textContent += n === 't' ? c.textContent : n === 'noBreakHyphen' ? '‑' : n === 'tab' ? '\t' : ''; continue; } // a cross-reference's result: its text
        if (n === 't' && field.custom) { // a footnote's custom mark (customMarkFollows): this text is the mark
          const mk = c.textContent.trim().slice(0, 8);
          if (mk) {
            field.custom.setAttribute('data-mark', mk);
            field.custom.textContent = mk;
            // Word writes the mark into the note too, as its first text: Qalam draws it there itself
            const d = document.createElement('div');
            d.innerHTML = field.custom.getAttribute('data-note') || '';
            const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
            let first = tw.nextNode() as Text;
            if (first && first.data.startsWith(mk)) {
              first.data = first.data.slice(mk.length);
              while (first && !first.data.length) first = tw.nextNode() as Text;
              if (first && /^[ \u00a0]/.test(first.data)) first.data = first.data.slice(1);
              d.querySelectorAll('sup, sub, span, b, i, u, s').forEach((e) => { if (!e.textContent && !e.querySelector('img,br')) e.remove(); }); // the mark's emptied run
              field.custom.setAttribute('data-note', d.innerHTML);
            }
          }
          field.custom = null;
          continue;
        }
        if (n === 't' || n === 'delText') {
          // text in a symbol font (Wingdings, Symbol): the characters it draws, in an ordinary font when they are all known
          if (fmt.font && U.isSymbolFont(fmt.font)) { const sm = U.symbolText(c.textContent, fmt.font); appendText(target, sm.text, sm.mapped ? Object.assign({}, fmt, { font: undefined }) : fmt); }
          else appendText(target, c.textContent, fmt);
        }
        else if (n === 'commentReference') target.appendChild(qmark('r', at(c, 'id')));
        else if ((n === 'footnoteReference' || n === 'endnoteReference') && ctx.notes && !ctx.inNote) {
          const kind = n === 'footnoteReference' ? 'foot' : 'end';
          const html = ctx.notes[kind][at(c, 'id')];
          if (html != null) {
            const ref = noteRef(kind, html);
            target.appendChild(ref);
            if (/^(1|true|on)$/i.test(at(c, 'customMarkFollows') || '')) field.custom = ref;
          }
        }
        else if (n === 'tab' || n === 'ptab') appendText(target, '\t', fmt);
        else if (n === 'br' || n === 'cr') { if (at(c, 'type') === 'page') { breakPage(); target = cur; } else if (at(c, 'type') === 'column') { breakColumn(); target = cur; } else target.appendChild(document.createElement('br')); }
        else if (n === 'noBreakHyphen') appendText(target, '‑', fmt);
        else if (n === 'sym') { // Insert › Symbol in a symbol font: its Unicode character (else the code, in that font)
          const ch = at(c, 'char'), font = at(c, 'font');
          if (ch) { const sm = U.symbolText(String.fromCodePoint(parseInt(ch, 16) || 0x20), font); appendText(target, sm.text, sm.mapped || !font ? fmt : Object.assign({}, fmt, { font })); }
        }
        else if (n === 'drawing' && c.getElementsByTagNameNS(WPS, 'wsp')[0] && !c.getElementsByTagNameNS('http://schemas.microsoft.com/office/word/2010/wordprocessingGroup', 'wgp')[0]) {
          const shp = await shapeFromDrawing(c, c.getElementsByTagNameNS(WPS, 'wsp')[0], ctx);
          if (shp) target.appendChild(shp);
        }
        else if (n === 'drawing' && c.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/picture', 'pic')[0]) {
          const pc = await pictureFromDrawing(c, ctx);
          if (pc) target.appendChild(pc);
        }
        else if (n === 'drawing' || n === 'pict' || n === 'object') {
          const blip = c.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')[0];
          let rid = blip && (blip.getAttributeNS(R, 'embed') || blip.getAttributeNS(R, 'link'));
          let cx = 0, cy = 0;
          const ext = c.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', 'extent')[0];
          if (ext) { cx = +ext.getAttribute('cx'); cy = +ext.getAttribute('cy'); }
          if (!rid) { const im = c.getElementsByTagNameNS('urn:schemas-microsoft-com:vml', 'imagedata')[0]; rid = im && im.getAttributeNS(R, 'id'); }
          if (rid) { const img = await imageFromRid(rid, ctx, cx, cy); if (img) target.appendChild(img); }
        }
      }
    };
    /** A Word equation as an equation object, with the size and colour Word gives its runs. */
    const mathSpan = (om: Element, display: boolean, jc: string | null) => {
      const sp = App.equations.make(App.eqOmml.read(om), display);
      if (jc && display) sp.setAttribute('data-jc', jc);
      const rpr = App.eqOmml.firstRunPr(om);
      if (rpr) {
        const f = runFmt(rpr, ctx, false); // maths runs left to right, in Arabic paragraphs too
        if (f.size) sp.style.fontSize = f.size + 'pt';
        if (f.color && f.color !== '#000000') sp.style.color = f.color;
        if (f.bg) sp.style.backgroundColor = f.bg;
      }
      return sp;
    };
    const walk = async (parent, target) => {
      for (const n of Array.from(parent.children)) {
        const name = n.localName;
        if (name === 'r') await runNode(n, target === null ? cur : target);
        else if (name === 'oMath' && App.eqOmml) (target || cur).appendChild(mathSpan(n, false, null)); // an equation in the text
        else if (name === 'oMathPara' && App.eqOmml) { // display equations: each on a line (a paragraph) of its own
          const jc = App.eqOmml.paraJc(n);
          Array.from(n.children).filter((c) => c.localName === 'oMath').forEach((om, i) => {
            if (i && !target) { blocks.push(cur); cur = makeBlock(info); }
            (target || cur).appendChild(mathSpan(om, !target, jc));
          });
        }
        else if (name === 'hyperlink') {
          const a = document.createElement('a');
          const rid = n.getAttributeNS(R, 'id');
          const anchor = at(n, 'anchor');
          const href = rid && ctx.rels[rid] ? ctx.rels[rid].target : anchor ? '#' + anchor : null;
          if (href) a.setAttribute('href', href);
          await walk(n, a);
          (target || cur).appendChild(a);
        } else if (name === 'fldSimple') {
          const ins = (at(n, 'instr') || '').trim().toUpperCase();
          const sp = !ctx.inNote && ctx.bmk && /^(SEQ|STYLEREF|REF|PAGEREF|NOTEREF)\s/.test(ins) ? captionField(at(n, 'instr') || '') : null;
          if (/^PAGE\b/.test(ins)) (target || cur).appendChild(fieldSpan('fld-page'));
          else if (/^NUMPAGES\b/.test(ins)) (target || cur).appendChild(fieldSpan('fld-pages'));
          else if (sp === 'skip') { /* a hidden number */ }
          else if (sp) { if (!sp.classList.contains('fld-seq')) sp.textContent = Array.from(n.getElementsByTagNameNS(W, 't')).map((x: Element) => x.textContent).join(''); (target || cur).appendChild(sp); }
          else await walk(n, target);
        } else if (name === 'ins' || name === 'moveTo' || name === 'del' || name === 'moveFrom') {
          // tracked change: keep it as <ins>/<del> with author and date
          const w = document.createElement(name === 'ins' || name === 'moveTo' ? 'ins' : 'del');
          w.setAttribute('data-a', at(n, 'author') || '');
          if (at(n, 'date')) w.setAttribute('data-d', at(n, 'date'));
          await walk(n, w);
          if (w.firstChild) (target || cur).appendChild(w);
        } else if (name === 'commentRangeStart') (target || cur).appendChild(qmark('s', at(n, 'id')));
        else if (name === 'commentRangeEnd') (target || cur).appendChild(qmark('e', at(n, 'id')));
        else if (name === 'smartTag' || name === 'customXml' || name === 'bdo' || name === 'dir') await walk(n, target);
        else if (name === 'sdt') { const c = kid(n, 'sdtContent'); if (c) await walk(c, target); }
        else if (name === 'bookmarkStart') {
          const nm = at(n, 'name');
          if (nm && !nm.startsWith('_GoBack') && !cur.id) cur.id = nm;
          if (nm && ctx.bmk && ctx.bmk.names.has(nm)) { ctx.bmk.ids.set(at(n, 'id'), nm); (target || cur).appendChild(bmMark(nm, 's')); } // what a cross-reference points to
        } else if (name === 'bookmarkEnd') { const nm = ctx.bmk && ctx.bmk.ids.get(at(n, 'id')); if (nm) (target || cur).appendChild(bmMark(nm, 'e')); }
      }
    };
    await walk(p, null);
    if (cur.querySelector('span.q-styleref, span.fld-seq[data-schap]')) mergeChapters(cur);
    blocks.forEach((b) => { if (b.querySelector && b.querySelector('span.q-styleref, span.fld-seq[data-schap]')) mergeChapters(b); });
    ctx.paraRTL = outerRTL;
    ctx.ownLook = outerOwn;
    ctx.pRun = outerRun;
    // nothing after a page or column break: the paragraph mark sits on the break's line in Word, not on a line of its own
    const lastBlock = blocks[blocks.length - 1];
    if (!cur.firstChild && lastBlock && lastBlock.classList && (lastBlock.classList.contains('page-break') || lastBlock.classList.contains('col-break')) && !info.tc) return blocks;
    if (!cur.firstChild) cur.appendChild(document.createElement('br'));
    if (info.tc) setTC(cur, info.tc);
    blocks.push(cur);
    return blocks;
  }

  function fieldSpan(cls) { const s = document.createElement('span'); s.className = cls; s.setAttribute('contenteditable', 'false'); s.textContent = '1'; return s; }

  /* ---- captions and cross-references (captions.ts) ---- */
  const SEQ_FMT_IN = { arabic: 'decimal', arabicalpha: 'arabic-alpha', arabicabjad: 'arabic-abjad', hindiarabic: 'arabic-indic' };
  /** A Word field as Qalam keeps it: SEQ → a caption's number (its label, format, chapter level for now in data-schap);
   *  STYLEREF → a chapter number, joined to the number after it (mergeChapters); REF, PAGEREF, NOTEREF → a
   *  cross-reference to a bookmark ('?': what it shows comes from what the bookmark is on, resolveRefs). 'skip': a
   *  number that shows nothing (\h). */
  function captionField(instr: string): HTMLElement | 'skip' | null {
    const s = document.createElement('span');
    s.setAttribute('contenteditable', 'false');
    let m = /^\s*SEQ\s+(?:"([^"]+)"|([^\s\\]+))(.*)$/i.exec(instr);
    if (m) {
      const label = (m[1] || m[2] || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40), sw = m[3] || '';
      if (!label) return null;
      if (/\\h\b/i.test(sw)) return 'skip';
      let fmt = 'decimal';
      for (const f of Array.from(sw.matchAll(/\\\*\s*(\w+)/g))) {
        const k = f[1], low = k.toLowerCase(), up = k.charAt(0) !== k.charAt(0).toLowerCase();
        if (low === 'mergeformat' || low === 'charformat') continue;
        if (low === 'alphabetic') fmt = up ? 'upper-alpha' : 'lower-alpha';
        else if (low === 'roman') fmt = up ? 'upper-roman' : 'lower-roman';
        else fmt = SEQ_FMT_IN[low] || 'decimal';
        break;
      }
      s.className = 'fld-seq';
      s.setAttribute('data-seq', label);
      if (fmt !== 'decimal') s.setAttribute('data-fmt', fmt);
      const ch = /\\s\s*(\d)/.exec(sw);
      if (ch && +ch[1] >= 1 && +ch[1] <= 6) s.setAttribute('data-schap', ch[1]);
      s.textContent = '1';
      return s;
    }
    m = /^\s*STYLEREF\s+"?(\d)"?/i.exec(instr);
    if (m) { s.className = 'q-styleref'; s.setAttribute('data-level', m[1]); return s; }
    m = /^\s*(REF|PAGEREF|NOTEREF)\s+([A-Za-z_][A-Za-z0-9_]*)(.*)$/i.exec(instr);
    if (!m || !BM_RE.test(m[2])) return null;
    const kind = m[1].toUpperCase(), sw = m[3] || '';
    let show = '?';
    if (kind === 'PAGEREF') show = 'page';
    else if (kind === 'NOTEREF') show = /\\f\b/i.test(sw) ? 'numf' : 'num';
    else if (/\\r\b/i.test(sw)) show = 'num';
    else if (/\\n\b/i.test(sw)) show = 'numn';
    else if (/\\w\b/i.test(sw)) show = 'numw';
    else if (/\\p\b/i.test(sw)) show = 'pos';
    s.className = 'fld-ref';
    s.setAttribute('data-ref', m[2]);
    s.setAttribute('data-show', show);
    if (/\\h\b/i.test(sw)) s.setAttribute('data-link', '1');
    return s;
  }
  /** Word's chapter numbers: STYLEREF n \s, a separator, SEQ … \s n → one number with data-chap and data-sep. A
   *  STYLEREF that is not one keeps its text. */
  function mergeChapters(root: Element) {
    const SEPS = App.captions ? App.captions.SEPS : {};
    root.querySelectorAll('span.q-styleref').forEach((sr) => {
      const seq = Array.from(root.querySelectorAll('span.fld-seq')).find((x) => !!(sr.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (seq && seq.getAttribute('data-schap') === sr.getAttribute('data-level')) {
        const r = document.createRange();
        r.setStartAfter(sr);
        r.setEndBefore(seq);
        const key = Object.keys(SEPS).find((k) => SEPS[k] === r.toString().replace(/\u2011/g, '-')); // Word's hyphen is a non-breaking one
        if (key) {
          r.deleteContents();
          seq.setAttribute('data-chap', seq.getAttribute('data-schap'));
          if (key !== 'hyphen') seq.setAttribute('data-sep', key);
          sr.remove();
          return;
        }
      }
      sr.replaceWith(document.createTextNode(sr.textContent));
    });
    root.querySelectorAll('span.fld-seq[data-schap]').forEach((x) => x.removeAttribute('data-schap'));
  }
  /** Where a bookmark a cross-reference points to starts and ends (resolveRefs takes these out again). */
  function bmMark(name: string, edge: 's' | 'e') { const m = document.createElement('span'); m.className = 'q-bm'; m.setAttribute('data-bm', name); m.setAttribute('data-e', edge); return m; }
  /** The bookmarks cross-references point to (REF, PAGEREF, NOTEREF), not a table of contents' (_Toc…). */
  function refNames(doc: Document) {
    const out = new Set<string>();
    const instr = Array.from(doc.getElementsByTagNameNS(W, 'instrText')).map((x) => x.textContent).join(' ') + ' ' +
      Array.from(doc.getElementsByTagNameNS(W, 'fldSimple')).map((x) => at(x, 'instr') || '').join(' ');
    const re = /\b(?:REF|PAGEREF|NOTEREF)\s+([A-Za-z_][A-Za-z0-9_]{0,39})/gi;
    let m: RegExpExecArray;
    while ((m = re.exec(instr))) if (!/^_Toc/.test(m[1])) out.add(m[1]);
    return out;
  }
  /** After the body is converted: each cross-reference points to the element its bookmark is on (a caption, a heading,
   *  a note's mark: it takes the bookmark's name as its id, unless it has one), and shows what Word showed there (a
   *  caption's label and number, its text, or all of it); one to anything else keeps its text. */
  function resolveRefs(root: HTMLElement) {
    const starts = new Map<string, Element>(), ends = new Map<string, Element>();
    root.querySelectorAll('span.q-bm').forEach((m) => { const nm = m.getAttribute('data-bm'), mp = m.getAttribute('data-e') === 's' ? starts : ends; if (!mp.has(nm)) mp.set(nm, m); });
    const between = (a: Node, b: Node) => { const r = document.createRange(); r.setStartAfter(a); r.setEndBefore(b); return r.toString(); };
    root.querySelectorAll('span.fld-ref').forEach((ref) => {
      const nm = ref.getAttribute('data-ref'), st = starts.get(nm);
      const keepText = () => ref.replaceWith(document.createTextNode(ref.textContent));
      if (!st) { keepText(); return; }
      let nx = st.nextSibling;
      while (nx && ((nx.nodeType === 3 && !nx.textContent.trim()) || (nx.nodeType === 1 && (nx as Element).classList.contains('q-bm')))) nx = nx.nextSibling;
      const tg = (nx && nx.nodeType === 1 && (nx as Element).matches('sup.note-ref') ? nx : st.closest('p,h1,h2,h3,h4,h5,h6,li')) as HTMLElement;
      if (!tg) { keepText(); return; }
      const note = tg.matches('sup.note-ref'), heading = /^H[1-6]$/.test(tg.tagName), seq = note ? null : tg.querySelector('span.fld-seq');
      let show = ref.getAttribute('data-show');
      if (show === '?') {
        const en = ends.get(nm);
        if (note) show = 'num';
        else if (heading) show = 'text';
        else if (seq && !(st.compareDocumentPosition(seq) & Node.DOCUMENT_POSITION_FOLLOWING)) show = 'text'; // starts after the number
        else if (seq) show = en && !between(seq, en).trim() ? 'labnum' : 'caption';
        else { keepText(); return; }
      }
      if ((/^num[nw]?$/.test(show) && !heading && !note) || (show === 'numf' && !note)) { keepText(); return; }
      if (note) { const holder = tg.closest('p,h1,h2,h3,h4,h5,h6,li'); if (holder && holder.id === nm) holder.removeAttribute('id'); } // the mark's bookmark, not its paragraph's
      if (!tg.id) tg.id = nm;
      ref.setAttribute('data-ref', tg.id);
      ref.setAttribute('data-show', show);
    });
    root.querySelectorAll('span.q-bm').forEach((m) => { const b = m.parentElement; m.remove(); if (b && !b.firstChild) b.appendChild(document.createElement('br')); });
  }

  /** A footnote's or endnote's mark, its note's text inside (App.notes). */
  function noteRef(kind: string, html: string) {
    const s = document.createElement('sup');
    s.className = 'note-ref';
    s.setAttribute('data-kind', kind);
    s.setAttribute('contenteditable', 'false');
    s.setAttribute('data-note', html || '<p><br></p>');
    s.textContent = '1';
    return s;
  }
  /** The footnotes and endnotes of a Word file (footnotes.xml, endnotes.xml) by id, as HTML: the separators left out,
   *  and the space Word puts after a note's own mark. */
  async function loadNotes(z, rels: Rels, ctx) {
    const out = { foot: {}, end: {} };
    for (const kind of ['foot', 'end']) {
      const part = kind + 'notes';
      const rel = Object.values(rels).find((r) => r.type.endsWith('/' + part));
      if (!rel) continue;
      const path = resolvePath('word/', rel.target);
      const txt = await z.text(path);
      if (!txt) continue;
      const root = parseXML(txt).documentElement;
      const nctx = Object.assign({}, ctx, { rels: await loadRels(z, path.replace(/([^/]+)$/, '_rels/$1.rels')), base: path.replace(/[^/]+$/, ''), inNote: true });
      for (const fn of Array.from(root.children)) {
        if (fn.localName !== kind + 'note') continue;
        const type = at(fn, 'type');
        if (type && type !== 'normal') continue; // the separator lines
        const d = document.createElement('div');
        d.innerHTML = normalizeZ(await convertBlocks(fn, nctx)).replace(MARK_RE, '');
        const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
        const first = tw.nextNode() as Text;
        if (first && /^[ \u00a0]/.test(first.data)) first.data = first.data.slice(1);
        d.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li').forEach((b) => { if (!b.firstChild) b.appendChild(document.createElement('br')); });
        out[kind][at(fn, 'id')] = d.innerHTML.trim() || '<p><br></p>';
      }
    }
    return out;
  }

  /** Character formatting read from a Word run (<w:rPr>), as Qalam shows it. */
  interface RunFormat { hidden?: boolean; b?: boolean; i?: boolean; u?: boolean; s?: boolean; caps?: boolean; sup?: boolean; sub?: boolean; color?: string; rtl?: boolean; size?: number; font?: string; bg?: string; ls?: number }
  /** The character properties set in one <w:rPr> (a property switched off counts too: it turns off a style's). Sizes and
   *  fonts come twice: for Latin text and for complex-script (Arabic) text. */
  interface RawRun { b?: boolean; i?: boolean; u?: boolean; s?: boolean; caps?: boolean; hidden?: boolean; color?: string; sizeL?: number; sizeC?: number; fontL?: string; fontC?: string; hl?: string; shd?: string; ls?: number; va?: string; rtl?: boolean }
  function rawRun(rPr, ctx): RawRun {
    const f: RawRun = {};
    if (!rPr) return f;
    const flag = (...names) => { for (const n of names) { const e = kid(rPr, n); if (e) return on(e); } return undefined; };
    f.b = flag('b', 'bCs'); f.i = flag('i', 'iCs'); f.caps = flag('caps'); f.hidden = flag('vanish');
    const strike = flag('strike', 'dstrike'); if (strike !== undefined) f.s = strike;
    const u = kid(rPr, 'u'); if (u) f.u = at(u, 'val') !== 'none';
    const ls = kid(rPr, 'spacing'); if (ls && at(ls, 'val') != null) f.ls = U.round(+at(ls, 'val') / 20, 2);
    const va = at(kid(rPr, 'vertAlign'), 'val'); if (va) f.va = va;
    const col = at(kid(rPr, 'color'), 'val'); if (col) f.color = col;
    const sz = kid(rPr, 'sz'), szc = kid(rPr, 'szCs');
    if (sz && +at(sz, 'val')) f.sizeL = +at(sz, 'val') / 2;
    if (szc && +at(szc, 'val')) f.sizeC = +at(szc, 'val') / 2;
    const fonts = kid(rPr, 'rFonts');
    if (fonts) { const l = fontOf(fonts, false, ctx.theme), c = fontOf(fonts, true, ctx.theme); if (l) f.fontL = l; if (c) f.fontC = c; }
    const hl = at(kid(rPr, 'highlight'), 'val'); if (hl) f.hl = hl;
    const shd = kid(rPr, 'shd'); if (shd && at(shd, 'fill')) f.shd = at(shd, 'fill');
    const rtl = flag('rtl'); if (rtl !== undefined) f.rtl = rtl;
    Object.keys(f).forEach((k) => { if (f[k] === undefined) delete f[k]; });
    return f;
  }
  const mergeRaw = (into: RawRun, from: RawRun) => { for (const k in from) if (from[k] !== undefined) into[k] = from[k]; return into; };
  /** Whether a fill (RRGGBB) is light, so automatic text on it is black (Word's rule of thumb). */
  const lightFill = (hex) => { const n = parseInt(hex, 16); return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) >= 128; };
  /** A run's formatting: its paragraph style's, then its character style's, then its own (Word's order). In blocks with a
   *  look of their own in Qalam (headings, Title, Quote…) bold, italic, colour and size are always written, so the
   *  document's style shows rather than Qalam's. */
  function runFmt(rPr, ctx, rtlDefault?: boolean) {
    const raw: RawRun = Object.assign({}, ctx.pRun || {});
    const rs = at(kid(rPr, 'rStyle'), 'val') || '';
    if (rs && ctx.styles[rs]) mergeRaw(raw, styleRun(ctx, rs, false));
    mergeRaw(raw, rawRun(rPr, ctx));
    const f: RunFormat = {};
    const own = !!ctx.ownLook;
    if (/strong/i.test(rs) && raw.b === undefined) f.b = true;
    if (/emphasis/i.test(rs) && raw.i === undefined) f.i = true;
    if (raw.b === true) f.b = true; else if (raw.b === false ? ctx.tstyled || own : own && !f.b) f.b = false; // off over a table style's or a heading's bold
    if (raw.i === true) f.i = true; else if (raw.i === false ? ctx.tstyled || own : own && !f.i) f.i = false;
    if (raw.u) f.u = true;
    if (raw.s) f.s = true;
    if (raw.hidden) f.hidden = true;
    if (raw.caps) f.caps = true;
    if (raw.ls) f.ls = raw.ls;
    if (raw.va === 'superscript') f.sup = true;
    if (raw.va === 'subscript') f.sub = true;
    const col = raw.color;
    if (col && col !== 'auto' && /^[0-9A-F]{6}$/i.test(col) && (col !== '000000' || ctx.tstyled || own)) f.color = '#' + col;
    else if (col === 'auto' && ctx.tstyled && ctx.cellFill) f.color = lightFill(ctx.cellFill) ? '#000000' : '#FFFFFF'; // Automatic over the cell's shading
    else if (own && (!col || col === 'auto')) f.color = '#000000'; // Word's automatic colour, not Qalam's heading blue
    f.rtl = raw.rtl !== undefined ? !!raw.rtl : !!rtlDefault;
    const size = f.rtl ? raw.sizeC ?? raw.sizeL : raw.sizeL ?? raw.sizeC;
    if (size && (size !== ctx.defSize || own)) f.size = size;
    else if (!size && own && ctx.defSize) f.size = ctx.defSize;
    const font = f.rtl ? raw.fontC || raw.fontL : raw.fontL || raw.fontC;
    if (font && font !== ctx.defFont) f.font = font;
    if (raw.hl && HL_REV[raw.hl]) f.bg = '#' + HL_REV[raw.hl];
    const fill = raw.shd;
    if (!f.bg && fill && /^[0-9A-F]{6}$/i.test(fill) && fill.toUpperCase() !== 'FFFFFF') f.bg = '#' + fill;
    return f;
  }

  function appendText(target, text, f) {
    if (!text) return;
    let node: Node = document.createTextNode(text);
    const wrap = (tag) => { const e = document.createElement(tag); e.appendChild(node); node = e; };
    if (f.sub) wrap('sub');
    if (f.sup) wrap('sup');
    if (f.s) wrap('s');
    if (f.u) wrap('u');
    if (f.i) wrap('i');
    if (f.b) wrap('b');
    if (f.color || f.size || f.font || f.bg || f.caps || f.ls || f.b === false || f.i === false) {
      const s = document.createElement('span');
      if (f.b === false) s.style.fontWeight = 'normal';
      if (f.i === false) s.style.fontStyle = 'normal';
      if (f.color) s.style.color = f.color;
      if (f.size) s.style.fontSize = f.size + 'pt';
      if (f.font) s.style.fontFamily = App.layout.fontStack(f.font); // with fallbacks, for fonts this computer lacks
      if (f.bg) s.style.backgroundColor = f.bg;
      if (f.caps) s.style.textTransform = 'uppercase';
      if (f.ls) s.style.letterSpacing = f.ls + 'pt';
      s.appendChild(node);
      node = s;
    }
    target.appendChild(node);
  }

  /** Word's tblLook as Table Style Options: the attributes (Word 2010 and later) or else the bits of w:val (Word 2007);
   *  without either, Word's defaults (Header Row, First Column, Banded Rows). */
  function lookOfXml(el) {
    const L = Object.assign({}, App.tableStyles.DEFAULT_LOOK);
    if (!el) return L;
    const v = parseInt(at(el, 'val') || '', 16);
    const flag = (name, bit, def) => { const a = at(el, name); return a != null ? /^(1|true|on)$/i.test(a) : !isNaN(v) ? !!(v & bit) : def; };
    L.header = flag('firstRow', 0x20, L.header);
    L.total = flag('lastRow', 0x40, L.total);
    L.firstCol = flag('firstColumn', 0x80, L.firstCol);
    L.lastCol = flag('lastColumn', 0x100, L.lastCol);
    L.bandRows = !flag('noHBand', 0x200, !L.bandRows);
    L.bandCols = !flag('noVBand', 0x400, !L.bandCols);
    return L;
  }
  const nilBorder = (b) => !!b && /none|nil/.test(at(b, 'val') || '');
  /** A line of Borders › All Borders: single and black (automatic). */
  const gridLine = (b) => !!b && /^single$/i.test(at(b, 'val') || '') && /^(auto|000000)$/i.test(at(b, 'color') || 'auto');
  /** Every cell of the table has borders on all four sides that pass test (Qalam writes No Border and All Borders over
   *  a table style this way, as Word does). */
  function everyCellBorder(tbl, test) {
    const tcs = kids(tbl, 'tr').flatMap((tr) => kids(tr, 'tc'));
    return tcs.length > 0 && tcs.every((tc) => {
      const b = kid(kid(tc, 'tcPr'), 'tcBorders');
      return !!b && test(kid(b, 'top')) && test(kid(b, 'bottom')) && test(kid(b, 'left') || kid(b, 'start')) && test(kid(b, 'right') || kid(b, 'end'));
    });
  }
  /** A styled table set to No Border: nil table borders, or nil borders on every cell. */
  const noBorders = (tbl, borders) => (!!borders && nilBorder(kid(borders, 'top')) && nilBorder(kid(borders, 'insideH'))) || everyCellBorder(tbl, nilBorder);

  async function convertTable(tbl, ctx) {
    const table = document.createElement('table');
    table.className = 'tbl-grid';
    const tblPr = kid(tbl, 'tblPr');
    if (tblPr && on(kid(tblPr, 'bidiVisual'))) table.setAttribute('dir', 'rtl');
    else if (ctx.docDir === 'rtl' && tblPr) table.setAttribute('dir', 'ltr');
    const borders = tblPr && kid(tblPr, 'tblBorders');
    const style = tblPr && at(kid(tblPr, 'tblStyle'), 'val');
    // one of Word's built-in table styles (known by its English name, as Word writes it; Table Grid is Qalam's default)
    const known = style && App.tableStyles ? App.tableStyles.fromWord(style, ctx.styles[style] && ctx.styles[style].name) : null;
    const tstyle = known && known.id !== 'TableGrid' ? known : null;
    if (tstyle) {
      table.setAttribute('data-tstyle', tstyle.id);
      App.tableStyles.classesOf(lookOfXml(kid(tblPr, 'tblLook'))).forEach((c) => table.classList.add(c));
      if (noBorders(tbl, borders)) table.classList.replace('tbl-grid', 'tbl-plain');
      else if (everyCellBorder(tbl, gridLine) || (!!borders && [['top'], ['bottom'], ['left', 'start'], ['right', 'end'], ['insideH'], ['insideV']].every(([a, z]) => gridLine(kid(borders, a) || (z && kid(borders, z)))))) {
        table.classList.add('tbl-allb'); // All Borders over the style: on every cell (as Qalam writes it) or the whole table (Word)
      }
    } else if (known && noBorders(tbl, borders)) table.className = 'tbl-plain'; // Table Grid set to No Border
    else if (borders && kids(borders, 'top').concat(kids(borders, 'insideH')).every((b) => /none|nil/.test(at(b, 'val') || ''))) table.className = 'tbl-plain';
    else if (!borders && (!style || /normal/i.test(style))) table.className = 'tbl-plain';
    const grid = kids(kid(tbl, 'tblGrid'), 'gridCol').map((g) => +at(g, 'w') || 0);
    const total = grid.reduce((a, b) => a + b, 0) || 1;
    // a table narrower than the text keeps its width (wider ones take the full width, as Qalam lays them out)
    const tblW = tblPr && kid(tblPr, 'tblW'), wType = tblW && at(tblW, 'type'), wVal = tblW ? +at(tblW, 'w') || 0 : 0;
    const widthPx = wType === 'pct' && wVal ? (wVal / 5000) * ctx.geo.CW : wType === 'dxa' && wVal ? wVal / 15 : grid.length ? total / 15 : 0;
    if (widthPx > 0 && widthPx < ctx.geo.CW - 4) table.style.width = U.round(widthPx, 1) + 'px';
    if (tblPr && at(kid(tblPr, 'jc'), 'val') === 'center') table.style.marginInline = 'auto';
    const tbody = document.createElement('tbody');
    table.appendChild(tbody);
    const vOrigin = {};
    let first = true;
    const trs = kids(tbl, 'tr');
    const rowRev = trs.map((tr) => { const pr = kid(tr, 'trPr'); const x = pr && (kid(pr, 'ins') || kid(pr, 'del')); return x ? { type: x.localName, a: at(x, 'author') || '', d: at(x, 'date') || '' } : null; });
    if (trs.length && rowRev.every((x) => x && x.type === rowRev[0].type)) setTC(table, rowRev[0]);
    for (const tr of trs) {
      const row = document.createElement('tr');
      const trH = kid(kid(tr, 'trPr'), 'trHeight'), hv = trH ? +at(trH, 'val') || 0 : 0;
      if (hv > 0 && at(trH, 'hRule') !== 'auto') row.style.height = U.round(hv / 15, 1) + 'px'; // twips → px, as a minimum
      let col = 0;
      for (const tc of kids(tr, 'tc')) {
        const tcPr = kid(tc, 'tcPr');
        const span = +(at(kid(tcPr, 'gridSpan'), 'val') || 1);
        const vm = kid(tcPr, 'vMerge');
        if (vm && at(vm, 'val') !== 'restart' && vOrigin[col]) { // covered by the merged cell above
          vOrigin[col].rowSpan = (vOrigin[col].rowSpan || 1) + 1;
          col += span;
          continue;
        }
        const td = document.createElement('td');
        if (span > 1) td.colSpan = span;
        if (vm) vOrigin[col] = td; else delete vOrigin[col];
        // in a styled table white shading, black text and bold or italic turned off override the style: keep them
        const fill = at(kid(tcPr, 'shd'), 'fill');
        if (fill && /^[0-9A-F]{6}$/i.test(fill) && (tstyle || fill.toUpperCase() !== 'FFFFFF')) td.style.backgroundColor = '#' + fill;
        const vAlign = at(kid(tcPr, 'vAlign'), 'val');
        if (vAlign === 'center' || vAlign === 'bottom') td.style.verticalAlign = vAlign === 'center' ? 'middle' : 'bottom';
        if (first && grid.length) td.style.width = U.round((grid.slice(col, col + span).reduce((a, b) => a + b, 0) / total) * 100, 2) + '%';
        const styled = ctx.tstyled, cellFill = ctx.cellFill, inCell = ctx.inCell;
        ctx.tstyled = !!tstyle;
        ctx.cellFill = tstyle && fill && /^[0-9A-F]{6}$/i.test(fill) ? fill : '';
        ctx.inCell = true; // the table's paragraphs keep Qalam's cell spacing unless they set their own (paraInfo)
        td.innerHTML = await convertBlocks(tc, ctx);
        ctx.tstyled = styled;
        ctx.cellFill = cellFill;
        ctx.inCell = inCell;
        if (!td.firstChild) td.innerHTML = '<p><br></p>';
        row.appendChild(td);
        col += span;
      }
      first = false;
      tbody.appendChild(row); // a row holding only continuations of merged cells is dropped by tidy() below
    }
    App.tables.tidy(table);
    // column widths go into a <colgroup> when the grid matches the cells (see tables.ts): the first row's cells
    // can't hold them when some of them are merged
    const G = App.tables.grid(table);
    if (grid.length && grid.every((w) => w > 0) && G.cols === grid.length) {
      App.tables.setCols(table, grid);
      G.pos.forEach((_, td) => { td.style.removeProperty('width'); if (!td.getAttribute('style')) td.removeAttribute('style'); });
    }
    return table;
  }

  export const docx = { export: exportDocx, import: importDocx };
}

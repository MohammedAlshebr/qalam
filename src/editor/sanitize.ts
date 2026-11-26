/* Qalam — HTML sanitizer used for paste, drag & drop and HTML import.
 * Keeps document structure and common formatting, drops scripts, classes and office-specific junk.
 * With { review: true } (Qalam's own .html files) tracked changes (<ins>/<del> with data-a/data-d),
 * flagged paragraph marks (data-tc…) and comment anchors (<span class="cmt" data-cid>) are kept. */
namespace App {
  const KEEP = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH',
    'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'INS', 'SUB', 'SUP', 'A', 'IMG', 'BR', 'SPAN', 'BLOCKQUOTE', 'PRE', 'CODE', 'HR', 'MARK', 'SMALL', 'BIG']);
  const DROP = new Set(['SCRIPT', 'STYLE', 'HEAD', 'META', 'TITLE', 'LINK', 'XML', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'NOSCRIPT', 'SVG', 'MATH', 'CANVAS', 'VIDEO', 'AUDIO', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'FORM']);
  const BLOCKY = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'TABLE', 'BLOCKQUOTE', 'PRE', 'HR', 'DIV', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'NAV', 'FIGURE', 'FIGCAPTION', 'DL', 'DT', 'DD', 'ADDRESS', 'CENTER']);
  const STYLE_KEEP = ['color', 'background-color', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line', 'font-size',
    'font-family', 'text-align', 'vertical-align', 'margin-left', 'margin-right', 'margin-inline-start', 'margin-inline-end',
    'text-indent', 'line-height', 'width', 'height', 'list-style-type', 'border', 'border-top', 'border-bottom', 'letter-spacing', 'text-transform',
    'padding-top', 'padding-bottom'];

  const KEEP_CLASS = /^(st-(title|subtitle|quote|intense|nospace|code)|tbl-(grid|plain|allb|header|total|firstcol|lastcol|bandrows|bandcols)|page-break|fld-pages?)$/;
  const TC_ATTRS = ['data-tc', 'data-tca', 'data-tcd'];
  const copyTC = (src, dst) => TC_ATTRS.forEach((a) => { const v = src.getAttribute(a); if (v) dst.setAttribute(a, v.slice(0, 200)); });

  /** own: Qalam's own HTML (its files, its clipboard), whose not-bold / not-italic spans are formatting, not noise:
   *  they turn off the bold or italic of a heading or a table style part. */
  function cleanStyle(src, tag, own?) {
    const out = [];
    const tmp = document.createElement('span');
    tmp.style.cssText = src;
    for (const prop of STYLE_KEEP) {
      let v = tmp.style.getPropertyValue(prop);
      if (!v) continue;
      if ((prop === 'width' || prop === 'height') && !/^(IMG|TABLE|TD|TH)$/.test(tag)) continue;
      if (/^(border|padding)/.test(prop) && !/^(P|H\d|TD|TH|TABLE)$/.test(tag)) continue;
      if (prop === 'letter-spacing' && v === 'normal') continue;
      if (prop === 'text-transform' && v === 'none') continue;
      if (prop === 'background-color' && /^(transparent|rgba\(0, 0, 0, 0\)|initial|inherit)$/.test(v)) continue;
      if (prop === 'color' && /^(windowtext|initial|inherit)$/i.test(v)) continue;
      if (prop === 'font-weight' && (v === 'normal' || v === '400') && tag !== 'B' && tag !== 'STRONG' && !(own && tag === 'SPAN')) continue;
      if (prop === 'font-style' && v === 'normal' && !(own && tag === 'SPAN')) continue;
      if (prop === 'font-family') v = v.replace(/mso-[^,]*,?/gi, '').trim();
      if (prop === 'line-height' && /normal/.test(v)) continue;
      if (prop === 'text-align' && /^(start|initial|inherit)$/.test(v)) continue;
      if (/margin/.test(prop) && /^0(px|pt|in|cm)?$/.test(v)) continue;
      if (v) out.push(prop + ': ' + v);
    }
    return out.join('; ');
  }

  function safeURL(u, img) {
    u = (u || '').trim();
    if (/^(https?:|mailto:|tel:|#)/i.test(u)) return u;
    if (img && /^(data:image\/|blob:)/i.test(u)) return u;
    if (!img && /^[\w./?=&%-]+$/.test(u) && !/^javascript/i.test(u)) return u;
    return null;
  }

  function walk(src, dst, ctx) {
    for (let n = src.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        let text = n.data;
        if (!ctx.pre) {
          text = text.replace(/[\r\n\t ]+/g, ' ');
          // drop pure formatting whitespace between blocks
          if (text === ' ') {
            const prev = n.previousSibling, next = n.nextSibling;
            if (!prev || !next || (prev.nodeType === 1 && BLOCKY.has(prev.tagName)) || (next.nodeType === 1 && BLOCKY.has(next.tagName))) continue;
          }
        }
        if (text) dst.appendChild(document.createTextNode(text));
        continue;
      }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName.toUpperCase();
      if (DROP.has(tag) || tag.includes(':')) {
        if (tag === 'O:P') continue;
        if (tag.includes(':') && !DROP.has(tag)) walk(n, dst, ctx); // unknown namespaced inline: keep children
        continue;
      }
      const style = n.getAttribute('style') || '';
      if (/mso-list:\s*Ignore/i.test(style) || /display:\s*none/i.test(style)) continue; // Word bullet glyphs, hidden text

      let out = null;
      const cls = (n.getAttribute('class') || '').split(/\s+/).filter((c) => KEEP_CLASS.test(c));
      if (tag === 'DIV' && cls.includes('page-break')) {
        const pb = document.createElement('div');
        pb.className = 'page-break';
        pb.setAttribute('contenteditable', 'false');
        if (ctx.review) copyTC(n, pb);
        dst.appendChild(pb);
        continue;
      }
      if (tag === 'SPAN' && /(^|\s)shape(\s|$)/.test(n.getAttribute('class') || '') && n.getAttribute('data-shape') && App.shapes) {
        const sh = App.shapes.rebuild(n); // Qalam shape: rebuilt from its (checked) settings, never trusted as markup
        if (sh) dst.appendChild(sh);
        continue;
      }
      if (ctx.review && (tag === 'INS' || tag === 'DEL') && n.hasAttribute('data-a')) {
        const rv = document.createElement(tag.toLowerCase());
        rv.setAttribute('data-a', n.getAttribute('data-a').slice(0, 200));
        if (n.getAttribute('data-d')) rv.setAttribute('data-d', n.getAttribute('data-d').slice(0, 40));
        walk(n, rv, ctx);
        dst.appendChild(rv);
        continue;
      }
      if (ctx.review && tag === 'SPAN' && /(^|\s)cmt(\s|$)/.test(n.getAttribute('class') || '') && n.getAttribute('data-cid')) {
        const cs = document.createElement('span');
        cs.className = 'cmt';
        cs.setAttribute('data-cid', n.getAttribute('data-cid').slice(0, 64));
        walk(n, cs, ctx);
        dst.appendChild(cs);
        continue;
      }
      if (tag === 'COLGROUP') { // column widths (Qalam keeps a table's set widths in a <colgroup>, see tables.ts)
        if (dst.nodeName !== 'TABLE') continue;
        const cg = document.createElement('colgroup');
        Array.from(n.children).forEach((c: Element) => {
          if (c.tagName.toUpperCase() !== 'COL') return;
          const col = document.createElement('col');
          const span = parseInt(c.getAttribute('span'), 10);
          if (span > 1) col.setAttribute('span', String(Math.min(span, 1000)));
          const tmp = document.createElement('span');
          tmp.style.cssText = c.getAttribute('style') || '';
          let w = tmp.style.width || (c.getAttribute('width') || '').trim();
          if (/^\d+(\.\d+)?$/.test(w)) w += 'px';
          if (/^\d+(\.\d+)?(px|pt|%|in|cm|mm)$/.test(w)) col.style.width = w;
          cg.appendChild(col);
        });
        if (cg.children.length) dst.appendChild(cg);
        continue;
      }
      if (tag === 'COL') continue; // outside a <colgroup> (the HTML parser always adds one)
      if (tag === 'SPAN' && (cls.includes('fld-page') || cls.includes('fld-pages'))) {
        const f = document.createElement('span');
        f.className = cls.includes('fld-page') ? 'fld-page' : 'fld-pages';
        f.setAttribute('contenteditable', 'false');
        f.textContent = '1';
        dst.appendChild(f);
        continue;
      }
      if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'MAIN' || tag === 'HEADER' || tag === 'FOOTER' || tag === 'ASIDE' || tag === 'NAV' || tag === 'FIGURE' || tag === 'ADDRESS' || tag === 'CENTER' || tag === 'DD' || tag === 'DT' || tag === 'FIGCAPTION') {
        const hasBlock = Array.from(n.children).some((c) => BLOCKY.has(c.tagName));
        if (hasBlock) { walk(n, dst, ctx); continue; }
        out = document.createElement('p');
        if (tag === 'CENTER') out.style.textAlign = 'center';
      } else if (tag === 'FONT') {
        out = document.createElement('span');
        if (n.getAttribute('color')) out.style.color = n.getAttribute('color');
        if (n.getAttribute('face')) out.style.fontFamily = n.getAttribute('face');
      } else if (tag === 'DL') {
        walk(n, dst, ctx); continue;
      } else if (KEEP.has(tag)) {
        out = document.createElement(tag === 'STRIKE' || tag === 'DEL' ? 's' : tag === 'INS' ? 'u' : tag === 'MARK' ? 'span' : tag.toLowerCase());
        if (tag === 'MARK') out.style.backgroundColor = '#ffff00';
      } else {
        walk(n, dst, ctx); // unknown inline (e.g. <o:p>, <label>): unwrap
        continue;
      }

      // Google Docs wraps everything in <b style="font-weight:normal">
      if ((tag === 'B' || tag === 'STRONG') && /font-weight:\s*(normal|400)/i.test(style)) out = document.createElement('span');

      if (cls.length && out.tagName !== 'SPAN') out.className = cls.join(' ');
      if (tag === 'TABLE' && App.tableStyles) { // a table style (Table Design › Table Styles) by its id
        const st = App.tableStyles.byId(n.getAttribute('data-tstyle'));
        if (st) out.setAttribute('data-tstyle', st.id);
      }
      const cs = cleanStyle(style, out.tagName, ctx.own);
      if (cs) out.setAttribute('style', (out.getAttribute('style') ? out.getAttribute('style') + '; ' : '') + cs);
      const dir = n.getAttribute('dir');
      if (dir === 'rtl' || dir === 'ltr') out.setAttribute('dir', dir);
      const align = n.getAttribute('align');
      if (align && /^(P|H\d|TD|TH|DIV)$/.test(tag)) out.style.textAlign = align.toLowerCase();

      if (out.tagName === 'A') {
        const href = safeURL(n.getAttribute('href'), false);
        if (href) out.setAttribute('href', href); else out = document.createElement('span');
      } else if (out.tagName === 'IMG') {
        const src0 = safeURL(n.getAttribute('src'), true);
        if (!src0) continue;
        out.setAttribute('src', src0);
        const w = n.getAttribute('width'), h = n.getAttribute('height');
        if (w && !out.style.width) out.style.width = /^\d+$/.test(w) ? w + 'px' : w;
        if (h && !out.style.height && w) out.style.height = /^\d+$/.test(h) ? h + 'px' : h;
        if (n.getAttribute('alt')) out.setAttribute('alt', n.getAttribute('alt'));
      } else if (out.tagName === 'TD' || out.tagName === 'TH') {
        ['colspan', 'rowspan'].forEach((a) => { const v = n.getAttribute(a); if (v && +v > 1) out.setAttribute(a, v); });
        const bg = n.getAttribute('bgcolor');
        if (bg) out.style.backgroundColor = bg;
      } else if (out.tagName === 'OL') {
        const st = n.getAttribute('start'); if (st && st !== '1') out.setAttribute('start', st);
        const ty = n.getAttribute('type');
        const map = { a: 'lower-alpha', A: 'upper-alpha', i: 'lower-roman', I: 'upper-roman' };
        if (ty && map[ty]) out.style.listStyleType = map[ty];
      }

      if (ctx.review) copyTC(n, out);
      walk(n, out, { pre: ctx.pre || tag === 'PRE', review: ctx.review, own: ctx.own });

      if (out.tagName === 'SPAN' && !out.attributes.length) { while (out.firstChild) dst.appendChild(out.firstChild); continue; }
      dst.appendChild(out);
    }
  }

  /** Make sure block-level content isn't mixed with loose inline nodes, and empty blocks are editable. */
  function structure(frag) {
    const BLK = App.sel.isBlockLevel;
    const nodes = Array.from(frag.childNodes);
    if (nodes.some((n) => BLK(n))) {
      let run = null;
      for (const n of nodes) {
        if (BLK(n)) { run = null; continue; }
        if (n.nodeType === 3 && !n.data.trim()) { n.remove(); continue; }
        if (!run) { run = document.createElement('p'); frag.insertBefore(run, n); }
        run.appendChild(n);
      }
    }
    frag.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th').forEach((b) => {
      if (!b.firstChild) b.appendChild(document.createElement('br'));
    });
    frag.querySelectorAll('table').forEach((t) => App.tables.tidy(t)); // rows holding only cells merged down from above
    frag.querySelectorAll('tr').forEach((tr) => { if (!tr.children.length) tr.remove(); });
    frag.querySelectorAll('table').forEach((t) => {
      if (!t.querySelector('td,th')) t.remove();
      else if (!t.style.width) t.style.removeProperty('width');
    });
    return frag;
  }

  export const sanitize = {
    /** Marks HTML that Qalam put on the clipboard; isOwn(html) knows it again (paste with { own: true }). */
    OWN: '<meta name="generator" content="Qalam">',
    isOwn: (html: string) => /<meta name="generator" content="Qalam">/.test(html || ''),
    /** Parse an HTML string and return a clean DocumentFragment. */
    html(html, opts?) {
      html = String(html || '');
      const m = /<!--StartFragment-->([\s\S]*)<!--EndFragment-->/i.exec(html);
      if (m) html = m[1];
      html = html.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '').replace(/<!--[\s\S]*?-->/g, '');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const frag = document.createDocumentFragment();
      walk(doc.body, frag, { pre: false, review: !!(opts && opts.review), own: !!(opts && (opts.own || opts.review)) });
      return structure(frag);
    },
    fragmentToHTML(frag) {
      const d = document.createElement('div');
      d.appendChild(frag);
      return d.innerHTML;
    },
  };
}

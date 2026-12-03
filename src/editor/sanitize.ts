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

  const KEEP_CLASS = /^(st-(title|subtitle|quote|intense|nospace|code|tocheading|caption)|tbl-(grid|plain|allb|header|total|firstcol|lastcol|bandrows|bandcols)|page-break|fld-pages?)$/;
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

  /** An id something in the document may point to (a cross-reference, a link): kept in Qalam's own HTML (its files,
   *  its clipboard) when it is one Word takes as a bookmark name. */
  function keepId(src, out, ctx) {
    const id = src.getAttribute('id');
    if (ctx.own && id && /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(id)) out.id = id;
  }

  /** Qalam's own markers, with their values checked: numbered headings (format.ts), hidden text, drop caps and kashida
   *  justification (io/docx.ts). */
  const HNUM_RE = /^(decimal|paren-decimal|arabic-indic|arabic-alpha|arabic-abjad|upper-roman|lower-roman|upper-alpha|lower-alpha|bullet)$/;
  function keepMarks(src, out) {
    if (/^H[1-6]$/.test(out.tagName)) {
      const hn = src.getAttribute('data-hnum');
      if (hn && HNUM_RE.test(hn)) {
        out.setAttribute('data-hnum', hn);
        const hc = src.getAttribute('data-hchar');
        if (hn === 'bullet') out.setAttribute('data-hchar', (hc && Array.from(hc)[0]) || '•');
      }
    }
    if (out.tagName === 'SPAN') {
      if (src.hasAttribute('data-hidden')) out.setAttribute('data-hidden', '1');
      const dc = src.getAttribute('data-dropcap');
      if (dc === 'drop' || dc === 'margin') {
        out.setAttribute('data-dropcap', dc);
        const ln = parseInt(src.getAttribute('data-lines'), 10);
        if (ln >= 1 && ln <= 10) out.setAttribute('data-lines', String(ln));
      }
    }
    if (/^(P|H[1-6]|LI)$/.test(out.tagName) && /^(low|medium|high)$/.test(src.getAttribute('data-kashida') || '')) out.setAttribute('data-kashida', src.getAttribute('data-kashida'));
    if (/^H[1-6]$/.test(out.tagName) && src.hasAttribute('data-notoc')) out.setAttribute('data-notoc', '1'); // left out of tables of contents
    if (/^(P|H[1-6]|LI)$/.test(out.tagName) && App.tabStops && App.tabStops.valid(src.getAttribute('data-tabs'))) out.setAttribute('data-tabs', src.getAttribute('data-tabs')); // tab stops
  }

  /** Word's HTML (its clipboard, Save as Web Page) has no real lists: each item is a paragraph with an mso-list style (list
   *  and level) whose bullet or number is typed in a span marked mso-list:Ignore (or between [if !supportLists] comments).
   *  Rebuild the lists, nested by level, with their bullet, number style and first number; a numbered heading keeps its
   *  heading and gets heading numbering (data-hnum). */
  function wordLists(body) {
    const items = Array.from(body.querySelectorAll('p,h1,h2,h3,h4,h5,h6')).filter((p) => /mso-list:\s*l\d+\s+level\d+/i.test(p.getAttribute('style') || ''));
    if (!items.length) return;
    const fontOf = (e, stop) => { for (let x = e; x && x !== stop; x = x.parentElement) { const f = x.style && x.style.fontFamily; if (f) return f.split(',')[0].replace(/["']/g, '').trim(); } return ''; };
    const marker = (p) => {
      let text = '', font = '';
      const ign = Array.from(p.querySelectorAll('span')).find((s) => /mso-list:\s*Ignore/i.test(s.getAttribute('style') || ''));
      if (ign) {
        text = ign.textContent;
        font = fontOf(ign, p);
        let top = ign;
        while (top.parentElement && top.parentElement !== p && top.parentElement.tagName === 'SPAN' && top.parentElement.textContent === top.textContent) top = top.parentElement;
        top.remove();
      } else {
        let inside = false;
        const taken = [];
        for (const c of Array.from(p.childNodes)) {
          if (c.nodeType === 8 && /if\s*!supportLists/i.test((c as Comment).data)) { inside = true; c.remove(); continue; }
          if (c.nodeType === 8 && inside && /endif/i.test((c as Comment).data)) { c.remove(); break; }
          if (inside) taken.push(c);
        }
        if (taken.length) {
          text = taken.map((c) => c.textContent).join('');
          const e = taken.find((c) => c.nodeType === 1);
          font = e ? fontOf(e, p) : '';
          taken.forEach((c) => (c as ChildNode).remove());
        } else { // the marker left as plain text at the start
          const first = p.firstChild;
          const m = first && first.nodeType === 3 ? /^\s*(\(?[0-9a-zA-Z٠-٩ء-ي]{1,5}[.)\-]|[·•o§•])[ \s]+/.exec((first as Text).data) : null;
          if (m) { text = m[1]; (first as Text).data = (first as Text).data.slice(m[0].length); }
        }
      }
      return { text: text.replace(/[ \s]+/g, ' ').trim(), font };
    };
    const kindOf = (mk) => {
      const sym = App.util.symbolText(mk.text, mk.font);
      const ch = sym.mapped ? sym.text : mk.text;
      let m;
      if ((m = /^\(?(\d+)([.)\-]?)\)?$/.exec(ch))) return { tag: 'OL', style: m[2] === ')' && !/^\(/.test(ch) ? 'paren-decimal' : null, start: +m[1] };
      if ((m = /^([٠-٩]+)[.)\-]?$/.exec(ch))) return { tag: 'OL', style: 'arabic-indic', start: +m[1].replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)) };
      if ((m = /^(i{1,3}|iv|vi{0,3}|ix|xi{0,3})[.)]$/.exec(ch))) return { tag: 'OL', style: 'lower-roman', start: 1 };
      if ((m = /^(I{1,3}|IV|VI{0,3}|IX|XI{0,3})[.)]$/.exec(ch))) return { tag: 'OL', style: 'upper-roman', start: 1 };
      if ((m = /^([a-z])[.)]$/.exec(ch))) return { tag: 'OL', style: 'lower-alpha', start: m[1].charCodeAt(0) - 96 };
      if ((m = /^([A-Z])[.)]$/.exec(ch))) return { tag: 'OL', style: 'upper-alpha', start: m[1].charCodeAt(0) - 64 };
      if (/^[ء-ي][.)\-]$/.test(ch)) return { tag: 'OL', style: 'arabic-alpha', start: 1 };
      const c0 = Array.from(ch)[0] || '•';
      return { tag: 'UL', style: c0 === 'o' ? 'circle' : /[▪■§]/.test(c0) ? 'square' : /[•●·]/.test(c0) ? null : `"${c0}  "`, start: 1 };
    };
    const nextOf = (el) => { let x = el.nextSibling; while (x && (x.nodeType === 8 || (x.nodeType === 3 && !(x as Text).data.trim()))) x = x.nextSibling; return x; };
    for (let i = 0; i < items.length;) {
      const run = [items[i]];
      let k = i + 1;
      while (k < items.length && nextOf(run[run.length - 1]) === items[k]) run.push(items[k++]);
      i = k;
      const stack: { el: HTMLElement; level: number; id: string }[] = [];
      for (const p of run) {
        const ms = /mso-list:\s*l(\d+)\s+level(\d+)/i.exec(p.getAttribute('style'));
        const level = Math.max(1, +ms[2]), id = ms[1];
        const mk = marker(p);
        if (/^H[1-6]$/.test(p.tagName)) { // a numbered heading stays a heading
          const kd = kindOf(mk);
          p.setAttribute('data-hnum', kd.tag === 'UL' ? 'bullet' : kd.style && kd.style !== 'paren-decimal' ? kd.style : 'decimal');
          if (kd.tag === 'UL') p.setAttribute('data-hchar', Array.from(App.util.symbolText(mk.text, mk.font).text)[0] || '•');
          stack.length = 0;
          continue;
        }
        while (stack.length && stack[stack.length - 1].level > level) stack.pop();
        if (stack.length && stack[stack.length - 1].level === level && stack[stack.length - 1].id !== id) stack.pop();
        let top = stack[stack.length - 1];
        const dir = (p.getAttribute('dir') || '').toLowerCase(); // Word writes dir=RTL
        if (!top || top.level < level) {
          const kd = kindOf(mk);
          const L = document.createElement(kd.tag === 'OL' ? 'ol' : 'ul');
          if (dir === 'rtl' || dir === 'ltr') L.setAttribute('dir', dir);
          if (kd.style) L.style.listStyleType = kd.style;
          if (kd.tag === 'OL' && kd.start > 1) L.setAttribute('start', String(kd.start));
          if (top) { let li = top.el.lastElementChild; if (!li) { li = document.createElement('li'); top.el.appendChild(li); } li.appendChild(L); } else p.before(L);
          stack.push({ el: L, level, id });
          top = stack[stack.length - 1];
        }
        const li = document.createElement('li');
        if (p.style.textAlign) li.style.textAlign = p.style.textAlign;
        while (p.firstChild) li.appendChild(p.firstChild);
        top.el.appendChild(li);
        p.remove();
      }
    }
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
      if (tag === 'MATH' && App.eqModel) { // maths from a web page: an equation
        const eq = pastedEq(App.eqModel.fromMathML(n), n.getAttribute('display') === 'block');
        if (eq) dst.appendChild(eq);
        continue;
      }
      if (DROP.has(tag) || tag.includes(':')) {
        if (tag === 'O:P') continue;
        if (tag.includes(':') && !DROP.has(tag)) walk(n, dst, ctx); // unknown namespaced inline: keep children
        continue;
      }
      const style = n.getAttribute('style') || '';
      const klass = n.getAttribute('class') || '';
      if (/display:\s*none/i.test(style) && n.querySelector('math') && App.eqModel) { // Wikipedia keeps its MathML hidden (beside a picture of it)
        n.querySelectorAll('math').forEach((m) => { const eq = pastedEq(App.eqModel.fromMathML(m), m.getAttribute('display') === 'block'); if (eq) dst.appendChild(eq); });
        continue;
      }
      if (/mso-list:\s*Ignore/i.test(style) || /display:\s*none/i.test(style)) continue; // Word bullet glyphs, hidden text
      if (/(^|\s)(mwe-math-fallback|katex-html)/.test(klass)) continue; // the pictures and drawings beside pasted maths (Wikipedia, KaTeX)
      if (tag === 'SPAN' && n.hasAttribute('data-qomml') && App.eqOmml) { // an equation from Word's clipboard
        const x = wordMaths[+n.getAttribute('data-qomml')];
        (x ? App.eqOmml.fromWordHTML(x) : []).forEach((q) => { const eq = pastedEq(q.atoms, q.display); if (eq) dst.appendChild(eq); });
        continue;
      }
      if (/(^|\s)(q-notes|q-endnotes)(\s|$)/.test(klass)) continue; // notes as drawn or listed (they live in their marks)
      if (tag === 'DIV' && /(^|\s)cols(\s|$)/.test(klass) && App.columns && !ctx.inNote) { // a section in columns (its settings checked)
        const o = App.columns.parse(n);
        if (o.n < 2) { walk(n, dst, ctx); continue; }
        const sec = document.createElement('div');
        sec.className = 'cols';
        Object.entries(App.columns.attrs(o)).forEach(([k, v]) => sec.setAttribute(k, v as string));
        walk(n, sec, ctx);
        dst.appendChild(sec);
        continue;
      }
      if (tag === 'DIV' && /(^|\s)sect-break(\s|$)/.test(klass) && App.sections) { // a section break: how the next section starts, this one's settings
        if (ctx.inNote) continue;
        const S = App.sections, sb = document.createElement('div');
        sb.className = 'sect-break';
        sb.setAttribute('contenteditable', 'false');
        const tp = n.getAttribute('data-type');
        sb.setAttribute('data-type', S.STARTS.includes(tp) ? tp : 'next');
        const sp = ctx.own ? S.parse(n.getAttribute('data-sect')) : { hf: {} }; // its headers and footers cleaned like the rest
        S.KINDS.forEach((k) => { if (sp.hf[k] != null) sp.hf[k] = sanitize.fragmentToHTML(sanitize.html(sp.hf[k], { own: true })).trim(); });
        sb.setAttribute('data-sect', S.serialize(sp));
        dst.appendChild(sb);
        continue;
      }
      if (tag === 'DIV' && /(^|\s)col-break(\s|$)/.test(klass)) {
        const cb = document.createElement('div');
        cb.className = 'col-break';
        cb.setAttribute('contenteditable', 'false');
        dst.appendChild(cb);
        continue;
      }
      if (tag === 'DIV' && /(^|\s)toc(\s|$)/.test(klass) && App.toc) { // a table of contents: its settings (the entries are built again)
        if (ctx.inNote) continue;
        const tc = document.createElement('div');
        tc.className = 'toc';
        tc.setAttribute('contenteditable', 'false');
        tc.setAttribute('data-toc', App.toc.serialize(App.toc.parse(n.getAttribute('data-toc'))));
        dst.appendChild(tc);
        continue;
      }
      if (tag === 'SUP' && /(^|\s)note-ref(\s|$)/.test(klass) && n.hasAttribute('data-note')) {
        // a footnote or endnote mark: its note's text, cleaned the same way (no notes inside notes)
        if (ctx.inNote) continue;
        const ref = document.createElement('sup');
        ref.className = 'note-ref';
        ref.setAttribute('data-kind', n.getAttribute('data-kind') === 'end' ? 'end' : 'foot');
        ref.setAttribute('contenteditable', 'false');
        const inner = sanitize.fragmentToHTML(sanitize.html(n.getAttribute('data-note'), { own: true, review: ctx.review, inNote: true }));
        ref.setAttribute('data-note', inner.trim() || '<p><br></p>');
        const mk = (n.getAttribute('data-mark') || '').trim().slice(0, 8);
        if (mk) ref.setAttribute('data-mark', mk);
        ref.textContent = mk || n.textContent.trim().slice(0, 8) || '1';
        keepId(n, ref, ctx);
        dst.appendChild(ref);
        continue;
      }
      if (tag === 'SPAN' && /(^|\s)fld-(seq|ref)(\s|$)/.test(klass) && App.captions) { // a caption's number, a cross-reference
        const C = App.captions, f = document.createElement('span');
        f.setAttribute('contenteditable', 'false');
        if (/(^|\s)fld-seq(\s|$)/.test(klass)) {
          const label = (n.getAttribute('data-seq') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
          if (!label) { dst.appendChild(document.createTextNode(n.textContent)); continue; }
          f.className = 'fld-seq';
          f.setAttribute('data-seq', label);
          C.setNum(f, C.numOf(n));
        } else {
          const id = n.getAttribute('data-ref') || '', show = n.getAttribute('data-show') || '';
          if (!C.ID_RE.test(id) || !C.SHOWS.includes(show) || !ctx.own) { dst.appendChild(document.createTextNode(n.textContent)); continue; } // pasted from elsewhere: its text
          f.className = 'fld-ref';
          f.setAttribute('data-ref', id);
          f.setAttribute('data-show', show);
          if (n.hasAttribute('data-link')) f.setAttribute('data-link', '1');
        }
        f.textContent = (n.textContent || '').slice(0, 300) || '1';
        dst.appendChild(f);
        continue;
      }

      if (tag === 'SPAN' && /(^|\s)eq(\s|$)/.test(klass) && n.hasAttribute('data-eq') && App.equations) { // an equation: made again from its checked data
        const eq = App.equations.rebuild(n);
        dst.appendChild(eq || document.createTextNode(n.textContent));
        continue;
      }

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
      keepMarks(n, out);
      if (/^(P|H[1-6])$/.test(out.tagName)) keepId(n, out, ctx);
      walk(n, out, { pre: ctx.pre || tag === 'PRE', review: ctx.review, own: ctx.own, inNote: ctx.inNote });

      if (out.tagName === 'SPAN' && !out.attributes.length) { while (out.firstChild) dst.appendChild(out.firstChild); continue; }
      dst.appendChild(out);
    }
  }

  /** Word's clipboard equations of the HTML being pasted (their OMML, taken out of its conditional comments). */
  let wordMaths: string[] = [];
  /** An equation object from pasted maths (a <math> element, or Word's OMML), or null. */
  const pastedEq = (atoms: EqArg, display: boolean) => (App.equations && atoms.length ? App.equations.make(atoms, display) : null);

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
      wordMaths = []; // Word's equations: their OMML is kept (its picture for older programs goes)
      html = html.replace(/<!--\[if gte msEquation 12\]>([\s\S]*?)<!\[endif\]-->/gi, (m, x) => `<span data-qomml="${wordMaths.push(x) - 1}"></span>`)
        .replace(/<!\[if !msEquation\]>[\s\S]*?<!\[endif\]>/gi, '');
      html = html.replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '').replace(/<!--[\s\S]*?-->/g, '');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (/mso-list/i.test(html)) wordLists(doc.body); // lists from Word's HTML
      const frag = document.createDocumentFragment();
      walk(doc.body, frag, { pre: false, review: !!(opts && opts.review), own: !!(opts && (opts.own || opts.review)), inNote: !!(opts && opts.inNote) });
      return structure(frag);
    },
    fragmentToHTML(frag) {
      const d = document.createElement('div');
      d.appendChild(frag);
      return d.innerHTML;
    },
  };
}

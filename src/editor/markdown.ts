/* Qalam — Markdown, the format the Claude assistant reads and writes (ui/assistant.ts).
 *   App.markdown.toHTML(md)      Claude's reply → HTML. Every piece of text is escaped and only a fixed set of tags is
 *                                made (p, h1–h4, ul/ol/li, table, blockquote, pre/code, hr, b, i, s, br, and a with an
 *                                http(s) or mailto link), so it is safe to show; the document gets it through
 *                                App.sanitize, like pasted HTML.
 *   App.markdown.fromNode(node)  the document, or a selected part of it (a DocumentFragment) → Markdown, so Claude sees
 *                                its headings, lists, tables and emphasis. Deleted tracked text, pictures, shapes and
 *                                page-number fields are left out.
 * Plain line breaks inside a paragraph are kept as line breaks (letters, addresses, poems). */
namespace App {
  const esc = (s: string) => App.util.escapeHTML(s);
  const CODE = '\uE000'; // brackets a placeholder while a line is formatted (a private-use character)

  /* ---------------- Markdown → HTML ---------------- */
  const safeHref = (url: string) => (/^(https?:\/\/|mailto:)/i.test(url.trim()) ? url.trim() : null);

  /** Bold, italic and strikethrough in text that is already escaped. Stars may touch letters (Arabic writes و, "and",
   *  joined to the next word: و*كلمة*); underscores only work at word edges, so snake_case stays as it is. */
  const emphasis = (s: string) => s
    .replace(/\*\*\*(?=\S)(.*?\S)\*\*\*/g, '<b><i>$1</i></b>')
    .replace(/\*\*(?=\S)(.*?\S)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^\p{L}\p{N}_])__(?=\S)(.*?\S)__(?![\p{L}\p{N}_])/gu, '$1<b>$2</b>')
    .replace(/~~(?=\S)(.*?\S)~~/g, '<s>$1</s>')
    .replace(/(^|[^*])\*(?=[^\s*])(.*?[^\s*])\*(?!\*)/g, '$1<i>$2</i>')
    .replace(/(^|[^\p{L}\p{N}_])_(?=[^\s_])(.*?[^\s_])_(?![\p{L}\p{N}_])/gu, '$1<i>$2</i>');

  /** Inline formatting of a line: `code`, **bold**, *italic*, ~~strike~~, [link](https://…), \-escapes.
   *  Code spans, escaped characters and links are set aside first, so no emphasis is made inside them. */
  function inline(src: string): string {
    const kept: string[] = [];
    const keep = (html: string) => { kept.push(html); return CODE + (kept.length - 1) + CODE; };
    let s = src.replace(/(`+)(.+?)\1(?!`)/g, (m, ticks, code) => keep('<code>' + esc(code.replace(/^ (.+) $/, '$1')) + '</code>'))
      .replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, (m, ch) => keep(esc(ch)))
      .replace(/\[([^\]]+)\]\(([^()\s]+)(?:\s+".*?")?\)/g, (m, text, url) => {
        const href = safeHref(url);
        return href ? keep(`<a href="${esc(href)}">${emphasis(esc(text))}</a>`) : text;
      });
    s = emphasis(esc(s));
    for (let k = 0; k < 2; k++) s = s.replace(new RegExp(CODE + '(\\d+)' + CODE, 'g'), (m, i) => kept[+i]); // a link's text can hold kept code
    return s;
  }

  const LIST = /^( *)([-*+•]|[0-9٠-٩]{1,9}[.)])\s+(.*)$/;
  const FENCE = /^ {0,3}(```|~~~)/;
  const HEADING = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
  const RULE = /^ {0,3}([-*_])( *\1){2,} *$/;
  const QUOTE = /^ {0,3}>/;
  const TABLE_SEP = /^ *\|? *:?-+:? *(\| *:?-+:? *)*\|? *$/;
  const blank = (l: string) => !l.trim();
  const indentOf = (l: string) => l.length - l.replace(/^ +/, '').length;
  const western = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
  const isTable = (lines: string[], i: number) => lines[i].includes('|') && i + 1 < lines.length && lines[i + 1].includes('-') && TABLE_SEP.test(lines[i + 1]);
  const startsBlock = (lines: string[], i: number) => FENCE.test(lines[i]) || HEADING.test(lines[i]) || RULE.test(lines[i]) || QUOTE.test(lines[i]) || LIST.test(lines[i]) || isTable(lines, i);

  /** The cells of a table row: | a | b | → ['a', 'b'] (a \| stays in its cell). */
  function cells(line: string): string[] {
    let s = line.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    const out = [''];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '\\' && s[i + 1] === '|') { out[out.length - 1] += '|'; i++; }
      else if (s[i] === '|') out.push('');
      else out[out.length - 1] += s[i];
    }
    return out.map((c) => c.trim());
  }

  function list(lines: string[], start: number): { html: string; next: number } {
    const first = LIST.exec(lines[start]);
    const indent = first[1].length, ordered = /\d|[٠-٩]/.test(first[2]);
    const items: { head: string[]; sub: string[] }[] = [];
    let i = start;
    while (i < lines.length) {
      const line = lines[i];
      if (blank(line)) {
        // a blank line: the list goes on if what follows is another item of it, or belongs to the last item
        let j = i + 1;
        while (j < lines.length && blank(lines[j])) j++;
        const m = j < lines.length ? LIST.exec(lines[j]) : null;
        if (j < lines.length && (indentOf(lines[j]) > indent || (m && m[1].length === indent && /\d|[٠-٩]/.test(m[2]) === ordered))) { i = j; continue; }
        break;
      }
      const m = LIST.exec(line);
      if (m && m[1].length <= indent) {
        if (m[1].length < indent || /\d|[٠-٩]/.test(m[2]) !== ordered) break; // the parent list goes on, or another kind of list starts
        items.push({ head: [m[3]], sub: [] });
      } else if (indentOf(line) > indent) {
        const it = items[items.length - 1];
        if (!it.sub.length && !LIST.test(line)) it.head.push(line.trim()); // more text of the item
        else it.sub.push(line);                                           // a list inside the item
      } else if (!startsBlock(lines, i)) items[items.length - 1].head.push(line.trim()); // a lazy continuation line
      else break;
      i++;
    }
    const n = ordered ? parseInt(western(first[2]), 10) : 1;
    const tag = ordered ? 'ol' : 'ul';
    const lis = items.map((it) => {
      const sub = it.sub.length ? blocks(it.sub.map((l) => l.slice(Math.min(...it.sub.filter((x) => !blank(x)).map(indentOf))))) : '';
      return '<li>' + it.head.map(inline).join('<br>') + sub + '</li>';
    });
    return { html: `<${tag}${ordered && n !== 1 ? ` start="${n}"` : ''}>${lis.join('')}</${tag}>`, next: i };
  }

  function blocks(lines: string[]): string {
    const out: string[] = [];
    let i = 0, m: RegExpExecArray | null;
    while (i < lines.length) {
      const line = lines[i];
      if (blank(line)) { i++; continue; }
      if ((m = FENCE.exec(line))) {
        const body: string[] = [];
        for (i++; i < lines.length && !lines[i].trim().startsWith(m[1]); i++) body.push(lines[i]);
        i++;
        out.push('<pre><code>' + esc(body.join('\n')) + '</code></pre>');
      } else if ((m = HEADING.exec(line))) {
        const lvl = Math.min(m[1].length, 4); // the document has four heading levels
        out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
        i++;
      } else if (RULE.test(line)) {
        out.push('<hr>');
        i++;
      } else if (isTable(lines, i)) {
        const head = cells(line), rows = [head];
        for (i += 2; i < lines.length && !blank(lines[i]) && lines[i].includes('|'); i++) rows.push(cells(lines[i]));
        const tr = (r: string[]) => '<tr>' + head.map((x, k) => `<td><p>${inline(r[k] || '').replace(/&lt;br\s*\/?&gt;/gi, '<br>') || '<br>'}</p></td>`).join('') + '</tr>';
        out.push('<table class="tbl-grid tbl-header"><tbody>' + rows.map(tr).join('') + '</tbody></table>');
      } else if (QUOTE.test(line)) {
        const inner: string[] = [];
        while (i < lines.length && QUOTE.test(lines[i])) inner.push(lines[i++].replace(/^ {0,3}> ?/, ''));
        out.push('<blockquote>' + blocks(inner) + '</blockquote>');
      } else if (LIST.test(line)) {
        const r = list(lines, i);
        out.push(r.html);
        i = r.next;
      } else {
        const para = [line.trim()];
        for (i++; i < lines.length && !blank(lines[i]) && !startsBlock(lines, i); i++) para.push(lines[i].trim());
        out.push('<p>' + para.map(inline).join('<br>') + '</p>');
      }
    }
    return out.join('');
  }

  /* ---------------- document → Markdown ---------------- */
  const SKIP = 'del, .shape, .fld-page, .fld-pages, .pg-spacer, .pg-ex, .pg-exr, img, svg, script, style';
  const isBold = (e: HTMLElement) => /^(B|STRONG)$/.test(e.tagName) || /^(bold|[6-9]00)$/.test(e.style.fontWeight);
  const isItalic = (e: HTMLElement) => /^(I|EM)$/.test(e.tagName) || e.style.fontStyle === 'italic';

  /** Wrap text in a Markdown mark (** or *), keeping spaces at its ends outside it: "**word** " not "**word **". */
  function mark(s: string, m: string) {
    const r = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    return r[2] ? r[1] + m + r[2] + m + r[3] : s;
  }

  /** The inline content of a node as Markdown. inCell: inside a table cell or list item, where a line break can't be. */
  function inlineOf(n: Node, inCell: boolean): string {
    if (n.nodeType === 3) return (n as Text).data.replace(/[\r\n\t]+/g, ' ');
    if (n.nodeType !== 1 && n.nodeType !== 11) return '';
    const e = n as HTMLElement;
    if (n.nodeType === 1) {
      if (e.matches(SKIP)) return '';
      if (e.tagName === 'BR') return inCell ? ' ' : '\n';
      if (/^(UL|OL|TABLE)$/.test(e.tagName)) return '';
    }
    let s = '';
    for (let c = n.firstChild; c; c = c.nextSibling) s += inlineOf(c, inCell);
    if (n.nodeType !== 1) return s;
    if (e.tagName === 'CODE') return s.trim() ? '`' + s + '`' : s;
    if (e.tagName === 'A' && e.getAttribute('href') && s.trim()) return `[${s.trim()}](${e.getAttribute('href')})`;
    if (isBold(e)) s = mark(s, '**');
    if (isItalic(e)) s = mark(s, '*');
    if (/^(S|STRIKE)$/.test(e.tagName)) s = mark(s, '~~');
    return s;
  }

  function listOf(e: HTMLElement, depth: number, out: string[]) {
    let n = parseInt(e.getAttribute('start') || '1', 10) || 1;
    Array.from(e.children).forEach((li) => {
      if (li.tagName !== 'LI') return;
      const pad = '   '.repeat(depth), marker = e.tagName === 'OL' ? n++ + '.' : '-';
      out.push(pad + marker + ' ' + inlineOf(li, true).trim());
      li.querySelectorAll(':scope > ul, :scope > ol').forEach((sub) => listOf(sub as HTMLElement, depth + 1, out));
    });
  }

  function tableOf(rows: HTMLElement[]): string {
    const grid = rows.map((tr) => Array.from(tr.children).filter((c) => /^T[DH]$/.test(c.tagName)).map((c) => inlineOf(c, true).trim().replace(/\|/g, '\\|')));
    const w = Math.max(1, ...grid.map((r) => r.length));
    const line = (r: string[]) => '| ' + Array.from({ length: w }, (x, k) => r[k] || '').join(' | ') + ' |';
    return [line(grid[0] || []), '|' + ' --- |'.repeat(w), ...grid.slice(1).map(line)].join('\n');
  }

  function blocksOf(root: Node, out: string[]) {
    let run = '';                                    // inline content not inside a block (a selection within a paragraph)
    const flush = () => { if (run.trim()) out.push(run.trim()); run = ''; };
    const kids = Array.from(root.childNodes);
    for (let i = 0; i < kids.length; i++) {
      const n = kids[i];
      if (n.nodeType !== 1) { run += inlineOf(n, false); continue; }
      const e = n as HTMLElement, tag = e.tagName;
      if (e.matches(SKIP)) continue;
      if (!App.sel.isBlockLevel(e) && !e.classList.contains('page-break')) { run += inlineOf(e, false); continue; }
      flush();
      const text = () => inlineOf(e, false).trim();
      if (/^H[1-6]$/.test(tag)) out.push('#'.repeat(Math.min(+tag[1], 4)) + ' ' + text());
      else if (e.classList.contains('st-title')) out.push('# ' + text());
      else if (tag === 'UL' || tag === 'OL') { const l: string[] = []; listOf(e, 0, l); out.push(l.join('\n')); }
      else if (tag === 'LI') { const l: string[] = []; const ul = document.createElement('ul'); ul.appendChild(e.cloneNode(true)); listOf(ul, 0, l); out.push(l.join('\n')); }
      else if (tag === 'TABLE') out.push(tableOf(Array.from(e.querySelectorAll('tr')).filter((tr) => tr.closest('table') === e)));
      else if (tag === 'TR') { const rows = [e]; while (i + 1 < kids.length && (kids[i + 1] as HTMLElement).tagName === 'TR') rows.push(kids[++i] as HTMLElement); out.push(tableOf(rows)); }
      else if (/^(TBODY|THEAD|TFOOT)$/.test(tag)) blocksOf(e, out);
      else if (tag === 'HR' || e.classList.contains('page-break')) out.push('---');
      else if (tag === 'PRE' || e.classList.contains('st-code')) out.push('```\n' + e.textContent.replace(/\n$/, '') + '\n```');
      else if (tag === 'BLOCKQUOTE' || e.classList.contains('st-quote') || e.classList.contains('st-intense')) {
        const inner: string[] = [];
        if (tag === 'BLOCKQUOTE') blocksOf(e, inner); else inner.push(text());
        if (inner.join('').trim()) out.push(inner.join('\n\n').split('\n').map((l) => '> ' + l).join('\n'));
      } else if (Array.from(e.children).some((c) => App.sel.isBlockLevel(c))) blocksOf(e, out); // a cell or box holding blocks
      else { const s = text(); if (s) out.push(s); }
    }
    flush();
  }

  export const markdown = {
    toHTML(md: string): string { return blocks(String(md || '').replace(/\r\n?/g, '\n').split('\n')); },
    fromNode(node: Node): string {
      const out: string[] = [];
      blocksOf(node, out);
      return out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
    },
  };
}

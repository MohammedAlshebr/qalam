/* Qalam — dialogs: Find & Replace, Insert Table, Hyperlink, Page Setup, Paragraph, Tabs, Font, Word Count,
 * Symbol, Date & Time, About, Keyboard Shortcuts. Also simple toggles (spelling, dark mode, language, read aloud). */
namespace App {
  const U = App.util, t = App.t, el = U.el, Sel = App.sel;
  const E = () => App.editor;
  const UI = () => App.ui;
  const cmUnits = () => App.prefs.get('units', 'cm') === 'cm';
  const lenToUI = (pt) => U.round(cmUnits() ? U.ptToCm(pt) : pt / 72, 2);
  const uiToLen = (v) => (cmUnits() ? U.cmToPt(+v || 0) : (+v || 0) * 72);
  const unitLabel = () => t(cmUnits() ? 'unit.cm' : 'unit.in');

  /* ---------------- Find & Replace ---------------- */
  const BLOCK_TAGS = App.sel.BLOCKS;
  const Find = {
    regex(q, o) {
      let src = '';
      for (const ch of q) {
        let part = ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (!o.alef) {
          if (/[اأإآ]/.test(ch)) part = '[اأإآ]';
          else if (/[يى]/.test(ch)) part = '[يى]';
          else if (/[هة]/.test(ch)) part = '[هة]';
        }
        src += part;
        if (!o.diacritics && /[؀-ۿ]/.test(ch)) src += '[\\u064B-\\u0652\\u0670\\u0640]*';
      }
      if (o.whole) src = '(?<![\\p{L}\\p{N}_])' + src + '(?![\\p{L}\\p{N}_])';
      return new RegExp(src, 'gu' + (o.matchCase ? '' : 'i'));
    },
    ranges(q, o) {
      if (!q) return [];
      const re = Find.regex(q, o);
      const out = [];
      const root = E().el;
      const blocks = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => ((n as Element).classList.contains('q-endnotes') || (n as Element).classList.contains('toc') ? 2 : Sel.isLeafBlock(n) ? 1 : 3) }); // drawn endnotes and table of contents entries are not text
      let b;
      while ((b = w.nextNode())) blocks.push(b);
      for (const blk of blocks) {
        const map = [];
        let text = '';
        const tw = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT, {
          acceptNode: (n) => { for (let p = n.parentNode; p && p !== blk; p = p.parentNode) if ((BLOCK_TAGS.has((p as HTMLElement).tagName) && Sel.isLeafBlock(p)) || ((p as Element).classList && (p as Element).classList.contains('eq'))) return 2; return 1; }, // equations' drawing isn't text
        });
        let n;
        while ((n = tw.nextNode())) { map.push({ node: n, start: text.length }); text += n.data; }
        if (!text) continue;
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(text))) {
          if (!m[0].length) { re.lastIndex++; continue; }
          const s = Find.locate(map, m.index, false), e = Find.locate(map, m.index + m[0].length, true);
          const r = document.createRange();
          r.setStart(s.node, s.offset);
          r.setEnd(e.node, e.offset);
          out.push(r);
        }
      }
      return out;
    },
    locate(map, idx, isEnd) {
      for (let i = map.length - 1; i >= 0; i--) {
        const m = map[i];
        if (isEnd ? m.start < idx : m.start <= idx) return { node: m.node, offset: Math.min(idx - m.start, m.node.length) };
      }
      return { node: map[0].node, offset: 0 };
    },
    highlight(ranges, current?) {
      if (!window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
      CSS.highlights.set('qalam-find', new Highlight(...ranges));
      if (current) CSS.highlights.set('qalam-find-current', new Highlight(current)); else CSS.highlights.delete('qalam-find-current');
    },
    clear() { if (window.CSS && CSS.highlights) { CSS.highlights.delete('qalam-find'); CSS.highlights.delete('qalam-find-current'); } },
  };
  export const find = Find;

  function findDialog(tab, initial?) {
    const st = App.prefs.get('findOpts', { matchCase: false, whole: false, diacritics: false, alef: false });
    const what = el('input', { class: 'inp wide', type: 'text', value: initial || (App.state && Sel.range() && !Sel.range().collapsed ? Sel.range().toString().slice(0, 100) : '') });
    const withI = el('input', { class: 'inp wide', type: 'text' });
    const page = el('input', { class: 'inp', type: 'number', min: '1', value: String(App.layout.currentPage()) });
    const status = el('div', { class: 'find-status' });
    const chk = (k, label) => { const c = el('input', { type: 'checkbox' }); c.checked = !!st[k]; c.addEventListener('change', () => { st[k] = c.checked; App.prefs.set('findOpts', st); refresh(); }); return el('label', { class: 'chk' }, c, el('span', { text: t(label) })); };
    const tabs = el('div', { class: 'dlg-tabs' });
    const panes: Record<string, HTMLElement> = {};
    let mode = tab || 'find';
    const rowWith = U.el('div', {}, UI().field(t('find.with'), withI));
    panes.find = el('div', { class: 'pane' },
      UI().field(t('find.what'), what), rowWith,
      el('div', { class: 'opts' }, chk('matchCase', 'find.matchCase'), chk('whole', 'find.wholeWord'), chk('diacritics', 'find.diacritics'), chk('alef', 'find.alef')),
      status);
    panes.goto = el('div', { class: 'pane' }, UI().field(t('goto.page'), page));
    ['find', 'replace', 'goto'].forEach((m) => {
      const b = el('button', { class: 'dlg-tab', text: t(m === 'find' ? 'find.tabFind' : m === 'replace' ? 'find.tabReplace' : 'find.tabGoto'), onclick: () => setMode(m) });
      b.dataset.m = m;
      tabs.appendChild(b);
    });
    const body = el('div', { class: 'find-dlg' }, tabs, panes.find, panes.goto);
    let ranges = [], idx = -1;
    const refresh = () => {
      ranges = Find.ranges(what.value, st);
      idx = -1;
      Find.highlight(ranges);
      status.textContent = what.value ? (ranges.length ? t('find.count', { n: ranges.length }) : t('find.notFound')) : '';
    };
    const go = (dir) => {
      if (!ranges.length) refresh();
      if (!ranges.length) return;
      const cur = Sel.range();
      if (idx < 0 && cur) {
        idx = dir > 0 ? ranges.findIndex((r) => r.compareBoundaryPoints(Range.START_TO_END, cur) >= 0 && !(r.compareBoundaryPoints(Range.START_TO_START, cur) === 0 && r.compareBoundaryPoints(Range.END_TO_END, cur) === 0)) : -1;
        if (idx < 0) idx = dir > 0 ? 0 : ranges.length - 1;
      } else idx = (idx + dir + ranges.length) % ranges.length;
      const r = ranges[idx];
      Sel.select(r);
      Find.highlight(ranges, r);
      App.layout.reveal(r);
      status.textContent = t('find.count', { n: (idx + 1) + ' / ' + ranges.length });
    };
    // with Match case off the replacement takes the found text's capitals, as in Word: "Cat" → "Dog", "CAT" → "DOG"
    const caseOf = (found: string) => {
      const rep = withI.value;
      if (st.matchCase || !rep) return rep;
      const letters = found.replace(/[^\p{L}]/gu, '');
      if (!letters || letters.toLowerCase() === letters.toUpperCase()) return rep; // no capitals (Arabic…)
      if (letters.length > 1 && letters === letters.toUpperCase()) return rep.toUpperCase();
      return letters.charAt(0) === letters.charAt(0).toUpperCase() ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep;
    };
    const replaceOne = () => {
      if (idx < 0 || !ranges[idx]) { go(1); return; }
      const r = ranges[idx];
      E().change(() => { const txt = caseOf(r.toString()); Sel.select(r); E().typeText(txt); }); // tracked when Track Changes is on
      refresh();
      go(1);
      setTimeout(() => what.focus(), 0);
    };
    const replaceAll = () => {
      const rs = Find.ranges(what.value, st);
      if (!rs.length) { status.textContent = t('find.notFound'); return; }
      E().change(() => {
        if (App.track.active()) { // keep each replacement as a tracked deletion + insertion
          for (let i = rs.length - 1; i >= 0; i--) { const txt = caseOf(rs[i].toString()); Sel.select(rs[i]); App.track.insertText(txt); }
          return;
        }
        for (let i = rs.length - 1; i >= 0; i--) {
          const r = rs[i];
          const txt = caseOf(r.toString());
          const sc = r.startContainer, so = r.startOffset;
          r.deleteContents();
          if (sc.nodeType === 3 && sc.isConnected) sc.insertData(so, txt);
          else r.insertNode(document.createTextNode(txt));
        }
        E().el.normalize();
      });
      refresh();
      status.textContent = t('find.replacedN', { n: rs.length });
    };
    function setMode(m) {
      mode = m;
      tabs.querySelectorAll('.dlg-tab').forEach((b) => b.classList.toggle('active', b.dataset.m === m));
      panes.find.hidden = m === 'goto';
      panes.goto.hidden = m !== 'goto';
      rowWith.hidden = m !== 'replace';
      foot.querySelectorAll('[data-for]').forEach((b) => { b.hidden = !b.dataset.for.split(' ').includes(m); });
      setTimeout(() => (m === 'goto' ? page : what).focus(), 0);
    }
    const d = UI().dialog({
      title: t('find.title'), body, width: 470, cls: 'modeless', buttons: [],
      onClose: () => Find.clear(),
    });
    const foot = d.foot;
    const mk = (label, fn, modes, primary?) => { const b = el('button', { class: 'btn' + (primary ? ' primary' : ''), text: label, onclick: fn }); b.dataset.for = modes; foot.appendChild(b); };
    mk(t('find.replace'), replaceOne, 'replace');
    mk(t('find.replaceAll'), replaceAll, 'replace');
    mk(t('find.prev'), () => go(-1), 'find');
    mk(t('find.next'), () => go(1), 'find replace', true);
    mk(t('goto.go'), () => { App.layout.scrollToPage(+page.value || 1); }, 'goto', true);
    mk(t('dlg.close'), () => d.close(), 'find replace goto');
    what.addEventListener('input', U.debounce(refresh, 200));
    d.el.closest('.dlg-back').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target === what && mode !== 'goto') { e.preventDefault(); e.stopPropagation(); go(e.shiftKey ? -1 : 1); }
    }, true);
    setMode(mode);
    if (what.value) refresh();
  }

  /* ---------------- Insert table ---------------- */
  function insertTable() {
    const cols = UI().num(App.prefs.get('tblCols', 3), { min: 1, max: 40, step: 1 });
    const rows = UI().num(App.prefs.get('tblRows', 3), { min: 1, max: 200, step: 1 });
    UI().dialog({
      title: t('table.title'), width: 320,
      body: el('div', { class: 'form' }, UI().field(t('table.cols'), cols), UI().field(t('table.rows'), rows)),
      buttons: [{ label: t('dlg.ok'), primary: true, action: () => { App.prefs.set('tblCols', +cols.value); App.prefs.set('tblRows', +rows.value); setTimeout(() => App.tables.insert(+rows.value, +cols.value), 0); } }, { label: t('dlg.cancel'), cancel: true }],
    });
  }

  /* ---------------- Split cells ---------------- */
  function splitCells() {
    const s = App.tables.selection();
    if (!s) return;
    // a merged cell splits back into the columns and rows it covers by default, other cells into two columns
    const p = s.cells.length === 1 ? s.g.pos.get(s.cells[0]) : null;
    const merged = p && (p.cs > 1 || p.rs > 1);
    const cols = UI().num(merged ? p.cs : 2, { min: 1, max: 40, step: 1 });
    const rows = UI().num(merged ? p.rs : 1, { min: 1, max: 200, step: 1 });
    UI().dialog({
      title: t('cmd.splitCells'), width: 320,
      body: el('div', { class: 'form' }, UI().field(t('table.cols'), cols), UI().field(t('table.rows'), rows)),
      buttons: [{ label: t('dlg.ok'), primary: true, action: () => { setTimeout(() => App.tables.split(+cols.value, +rows.value), 0); } }, { label: t('dlg.cancel'), cancel: true }],
    });
  }

  /* ---------------- Delete cells (Backspace over some cells of a table, Table › Delete › Delete Cells) ---------------- */
  function deleteCells() {
    const s = App.tables.selection();
    if (!s) return;
    // like Word; in a right-to-left table the cells after the deleted ones move right, toward the start of their rows
    const rtl = getComputedStyle(s.table).direction === 'rtl', up = App.tables.canShiftUp(s);
    const opts: [string, string, boolean][] = [['left', rtl ? 'delCells.right' : 'delCells.left', true], ['up', 'delCells.up', up], ['row', 'delCells.row', true], ['col', 'delCells.col', true]];
    const radios = opts.map(([value, label, on], i) => {
      const r = el('input', { type: 'radio', name: 'q-delcells', value });
      r.checked = i === 0;
      r.disabled = !on;
      return r;
    });
    UI().dialog({
      title: t('delCells.title'), width: 300,
      body: el('div', { class: 'form' }, ...opts.map(([, label], i) => el('label', { class: 'chk' }, radios[i], el('span', { text: t(label) })))),
      buttons: [{ label: t('dlg.ok'), primary: true, action: () => { const how = radios.find((r) => r.checked).value as any; setTimeout(() => App.tables.deleteCells(how), 0); } }, { label: t('dlg.cancel'), cancel: true }],
    });
  }

  /* ---------------- Hyperlink ---------------- */
  function linkDialog() {
    const r = Sel.range();
    if (!r) return;
    const a = Sel.closest(r.startContainer, 'a');
    const text = el('input', { class: 'inp wide', type: 'text', value: a ? a.textContent : r.toString() });
    const url = el('input', { class: 'inp wide ltr', type: 'text', value: a ? a.getAttribute('href') : '', placeholder: 'https://' });
    const saved = r.cloneRange();
    const buttons: DialogButton[] = [{
      label: t('dlg.ok'), primary: true, action: () => {
        let href = url.value.trim();
        if (!href) return false;
        if (!/^(https?:|mailto:|tel:|#|file:)/i.test(href)) href = (/^[^\s@]+@[^\s@]+$/.test(href) ? 'mailto:' : 'https://') + href;
        const label = text.value || href;
        setTimeout(() => E().change(() => {
          Sel.select(saved);
          if (a) { a.setAttribute('href', href); if (a.textContent !== label) a.textContent = label; return; }
          if (!saved.collapsed && saved.toString() === text.value) { E().exec('createLink', href); return; }
          const link = el('a', { href, text: label });
          E().insertFragment((() => { const f = document.createDocumentFragment(); f.appendChild(link); return f; })());
        }), 0);
      },
    }];
    if (a) buttons.push({ label: t('link.remove'), action: () => { setTimeout(() => App.commands.exec('unlink'), 0); } });
    buttons.push({ label: t('dlg.cancel'), cancel: true });
    UI().dialog({ title: t('link.title'), width: 460, body: el('div', { class: 'form' }, UI().field(t('link.text'), text), UI().field(t('link.url'), url)), buttons, onOpen: () => setTimeout(() => (a || !r.collapsed ? url : text).focus(), 0) });
  }

  /* ---------------- Page setup ---------------- */
  function pageSetup() {
    const s = App.doc.settings;
    const m = s.margins;
    const inp = (pt) => UI().num(lenToUI(pt), { min: 0, step: cmUnits() ? 0.1 : 0.05 });
    const top = inp(m.top), bottom = inp(m.bottom), left = inp(m.left), right = inp(m.right);
    const hd = inp(s.headerDist || 36), fd = inp(s.footerDist || 36);
    const orient = UI().select([{ value: 'portrait', label: t('orient.portrait') }, { value: 'landscape', label: t('orient.landscape') }], s.orientation);
    const sizes = Object.keys(App.layout.PAPERS).map((k) => ({ value: k, label: k })).concat([{ value: 'custom', label: t('paper.custom') }]);
    const size = UI().select(sizes, s.size);
    const dims = App.layout.PAPERS[s.size] || [s.width || 595, s.height || 842];
    const w = inp(s.size === 'custom' ? s.width : dims[0]), h = inp(s.size === 'custom' ? s.height : dims[1]);
    const dir = UI().select([{ value: 'rtl', label: t('ps.dirRtl') }, { value: 'ltr', label: t('ps.dirLtr') }], s.dir);
    const syncDims = () => { const d = App.layout.PAPERS[size.value]; if (d) { w.value = String(lenToUI(d[0])); h.value = String(lenToUI(d[1])); } w.disabled = h.disabled = size.value !== 'custom'; };
    size.addEventListener('change', syncDims);
    syncDims();
    const u = ' (' + unitLabel() + ')';
    const body = el('div', { class: 'form ps' },
      el('div', { class: 'fs-title', text: t('ps.margins') + u }),
      el('div', { class: 'grid2' }, UI().field(t('ps.top'), top), UI().field(t('ps.bottom'), bottom), UI().field(t('ps.right'), right), UI().field(t('ps.left'), left)),
      el('div', { class: 'fs-title', text: t('ps.orientation') }), orient,
      el('div', { class: 'fs-title', text: t('ps.paper') + u }),
      UI().field(t('ps.size'), size),
      el('div', { class: 'grid2' }, UI().field(t('ps.width'), w), UI().field(t('ps.height'), h)),
      el('div', { class: 'fs-title', text: t('ps.fromEdge') + u }),
      el('div', { class: 'grid2' }, UI().field(t('ps.headerDist'), hd), UI().field(t('ps.footerDist'), fd)),
      el('div', { class: 'fs-title', text: t('ps.docDir') }), dir);
    UI().dialog({
      title: t('ps.title'), width: 440, body,
      buttons: [{
        label: t('dlg.ok'), primary: true, action: () => {
          const obj: Partial<DocSettings> = {
            margins: { top: uiToLen(top.value), bottom: uiToLen(bottom.value), left: uiToLen(left.value), right: uiToLen(right.value) },
            orientation: orient.value, size: size.value, headerDist: uiToLen(hd.value), footerDist: uiToLen(fd.value), dir: dir.value,
          };
          if (size.value === 'custom') { obj.width = Math.max(72, uiToLen(w.value)); obj.height = Math.max(72, uiToLen(h.value)); }
          setTimeout(() => App.commands.exec('setPageSettings', obj), 0);
        },
      }, { label: t('dlg.cancel'), cancel: true }],
    });
  }

  /* ---------------- Paragraph ---------------- */
  function paragraphDialog() {
    const st = App.state || ({} as EditorState);
    const b = st.block;
    if (!b) return;
    const cs = getComputedStyle(b);
    const rtl = cs.direction === 'rtl';
    const px = (v) => U.pxToPt(parseFloat(v) || 0);
    const align = UI().select((document.documentElement.dir === 'rtl' ? ['right', 'center', 'left', 'justify'] : ['left', 'center', 'right', 'justify']).map((a) => ({ value: a, label: t({ right: 'cmd.alignRight', center: 'cmd.alignCenter', left: 'cmd.alignLeft', justify: 'cmd.justify' }[a]) })), st.align);
    const dir = UI().select([{ value: 'rtl', label: t('ps.dirRtl') }, { value: 'ltr', label: t('ps.dirLtr') }], cs.direction);
    const before = UI().num(lenToUI(px(rtl ? cs.marginRight : cs.marginLeft)), { min: 0, step: 0.1 });
    const after = UI().num(lenToUI(px(rtl ? cs.marginLeft : cs.marginRight)), { min: 0, step: 0.1 });
    const ti = px(cs.textIndent);
    const special = UI().select([{ value: 'none', label: t('para.none') }, { value: 'first', label: t('para.firstLine') }, { value: 'hanging', label: t('para.hanging') }], ti > 0 ? 'first' : ti < 0 ? 'hanging' : 'none');
    const by = UI().num(lenToUI(Math.abs(ti)), { min: 0, step: 0.1 });
    const spB = UI().num(Math.round(px(cs.marginTop)), { min: 0, step: 6 });
    const spA = UI().num(Math.round(px(cs.marginBottom)), { min: 0, step: 6 });
    const curLS = App.format.currentLineSpacing();
    // Word's line spacing kinds: single, 1.5, double, multiple (times single), at least and exactly (points; a line height of
    // max(single, n pt) is "at least", a fixed one "exactly", as io/docx.ts reads and writes them)
    const lhStyle = b.style.lineHeight || ''; // browsers may give the points back in px (max(1.15em, 40px))
    const least = /^max\(.*?([\d.]+)(pt|px)\s*\)$/.exec(lhStyle), exact = /^([\d.]+)(pt|px)$/.exec(lhStyle);
    const ptAt = (m) => (m[2] === 'px' ? U.round(+m[1] * 0.75, 2) : +m[1]);
    const lsKind = UI().select([{ value: '1', label: t('ls.single') }, { value: '1.5', label: t('ls.onehalf') }, { value: '2', label: t('ls.double') }, { value: 'multiple', label: t('ls.multiple') },
      { value: 'atLeast', label: t('ls.atLeast') }, { value: 'exact', label: t('ls.exactly') }],
    least ? 'atLeast' : exact ? 'exact' : [1, 1.5, 2].includes(curLS) ? String(curLS) : 'multiple');
    const lsAt = UI().num(least ? ptAt(least) : exact ? ptAt(exact) : curLS, { min: 0.5, step: 0.05 });
    const ptKind = () => lsKind.value === 'atLeast' || lsKind.value === 'exact';
    let wasPt = ptKind();
    lsKind.addEventListener('change', () => {
      if (ptKind()) { if (!wasPt) lsAt.value = '12'; lsAt.step = '1'; }
      else { lsAt.step = '0.05'; lsAt.value = lsKind.value !== 'multiple' ? lsKind.value : wasPt ? '1' : lsAt.value; }
      wasPt = ptKind();
    });
    if (ptKind()) lsAt.step = '1';
    const u = ' (' + unitLabel() + ')';
    const body = el('div', { class: 'form' },
      el('div', { class: 'fs-title', text: t('para.general') }),
      el('div', { class: 'grid2' }, UI().field(t('para.alignment'), align), UI().field(t('para.direction'), dir)),
      el('div', { class: 'fs-title', text: t('para.indent') + u }),
      el('div', { class: 'grid2' }, UI().field(t('para.before'), before), UI().field(t('para.after'), after), UI().field(t('para.special'), special), UI().field(t('para.by'), by)),
      el('div', { class: 'fs-title', text: t('para.spacing') + ' (' + t('unit.pt') + ')' }),
      el('div', { class: 'grid2' }, UI().field(t('para.spBefore'), spB), UI().field(t('para.spAfter'), spA), UI().field(t('para.lineSpacing'), lsKind), UI().field(t('para.at'), lsAt)));
    UI().dialog({
      title: t('para.title'), width: 470, body,
      buttons: [{ label: t('para.tabs'), action: () => { setTimeout(() => tabsDialog(), 0); } }, {
        label: t('dlg.ok'), primary: true, action: () => {
          setTimeout(() => E().change(() => App.tables.eachCell(() => Sel.blocks().forEach((blk) => { // a block of cells: each cell
              const s = blk.style;
              blk.removeAttribute('dir');
              if (getComputedStyle(blk.parentElement).direction !== dir.value) blk.setAttribute('dir', dir.value);
              s.removeProperty('text-align');
              const c2 = getComputedStyle(blk);
              if (E().resolveAlign(c2.textAlign, c2.direction) !== align.value) s.textAlign = align.value;
              const bi = uiToLen(before.value), ai = uiToLen(after.value);
              s.removeProperty('margin-left'); s.removeProperty('margin-right');
              if (bi) s.marginInlineStart = U.round(bi, 2) + 'pt'; else s.removeProperty('margin-inline-start');
              if (ai) s.marginInlineEnd = U.round(ai, 2) + 'pt'; else s.removeProperty('margin-inline-end');
              const byPt = uiToLen(by.value);
              if (special.value === 'first' && byPt) s.textIndent = U.round(byPt, 2) + 'pt';
              else if (special.value === 'hanging' && byPt) { s.textIndent = -U.round(byPt, 2) + 'pt'; if (bi < byPt) s.marginInlineStart = U.round(byPt, 2) + 'pt'; }
              else s.removeProperty('text-indent');
              s.marginTop = (+spB.value || 0) + 'pt';
              s.marginBottom = (+spA.value || 0) + 'pt';
              const at = Math.max(1, Math.min(1584, +lsAt.value || 12));
              if (lsKind.value === 'atLeast') s.lineHeight = `max(${App.format.LH_BASE}em, ${at}pt)`;
              else if (lsKind.value === 'exact') s.lineHeight = at + 'pt';
              else s.lineHeight = String(+((+lsAt.value || 1) * App.format.LH_BASE).toFixed(3));
              if (!blk.getAttribute('style')) blk.removeAttribute('style');
            }))), 0);
        },
      }, { label: t('dlg.cancel'), cancel: true }],
    });
  }

  /* ---------------- Tabs (Word's Format › Tabs; also from Paragraph and a double-click on the ruler) ---------------- */
  function tabsDialog() {
    const st = App.state || ({} as EditorState);
    const b = st.block;
    if (!b || /^(TD|TH)$/.test(b.tagName)) return;
    const TS = App.tabStops;
    const blocks = (Sel.blocks() || []).filter((x) => /^(P|H[1-6]|LI|PRE|BLOCKQUOTE|DIV)$/.test(x.tagName) && !x.matches('.page-break, .sect-break'));
    if (!blocks.includes(b)) blocks.unshift(b);
    let stops: TabStop[] = TS.of(b);
    const fmtPos = (pt) => `${U.round(cmUnits() ? U.ptToCm(pt) : pt / 72, 2)} ${unitLabel()}`;
    const parsePos = (v: string) => {
      const m = /^\s*(-?\d+(?:[.,]\d+)?)\s*(cm|mm|in|"|pt|سم|بوصة)?\s*$/i.exec(v || '');
      if (!m) return null;
      const n = parseFloat(m[1].replace(',', '.')), u = (m[2] || '').toLowerCase();
      return u === 'cm' || u === 'سم' ? U.cmToPt(n) : u === 'mm' ? U.cmToPt(n / 10) : u === 'in' || u === '"' || u === 'بوصة' ? n * 72 : u === 'pt' ? n : uiToLen(n);
    };
    const pos = el('input', { class: 'inp wide', type: 'text' });
    const list = el('select', { class: 'inp list tabs-list', size: '5' });
    const def = UI().num(lenToUI(TS.step()), { min: 0.1, step: 0.1 });
    const radios = (name: string, values: string[], labels: string[]) => {
      const box = el('div', { class: 'opts' });
      const rs = values.map((v, i) => { const r = el('input', { type: 'radio', name, value: v }); r.checked = !i; box.appendChild(el('label', { class: 'chk' }, r, el('span', { text: labels[i] }))); return r; });
      return { box, get: () => (rs.find((r) => r.checked) || rs[0]).value, set: (v: string) => rs.forEach((r) => { r.checked = r.value === v; }) };
    };
    const rtl = getComputedStyle(b).direction === 'rtl'; // left and right as they are on the page
    const align = radios('q-tab-align', ['left', 'center', 'right', 'decimal', 'bar'], [t(rtl ? 'tabs.aRight' : 'tabs.aLeft'), t('tabs.aCenter'), t(rtl ? 'tabs.aLeft' : 'tabs.aRight'), t('tabs.aDecimal'), t('tabs.aBar')]);
    const leader = radios('q-tab-leader', ['', 'dot', 'hyphen', 'underscore'], ['1 ' + t('tabs.none'), '2 ........', '3 --------', '4 ______']);
    const refresh = (keep?: number) => {
      list.innerHTML = '';
      stops.forEach((s, i) => list.appendChild(el('option', { value: String(i), text: fmtPos(s.pos) })));
      if (keep != null && keep >= 0) list.value = String(keep);
    };
    list.addEventListener('change', () => { const s = stops[+list.value]; if (!s) return; pos.value = fmtPos(s.pos); align.set(s.type); leader.set(s.leader || ''); });
    const setStop = () => {
      const p = parsePos(pos.value);
      if (p == null) return;
      stops = stops.filter((s) => Math.abs(s.pos - p) > 0.5).concat([{ type: align.get() as TabType, pos: U.round(p, 2), leader: leader.get() as TabLeader }]).sort((a, c) => a.pos - c.pos);
      refresh(stops.findIndex((s) => Math.abs(s.pos - p) <= 0.5));
    };
    const clearStop = () => {
      const p = parsePos(pos.value);
      const i = list.value !== '' ? +list.value : stops.findIndex((s) => p != null && Math.abs(s.pos - p) <= 0.5);
      if (i >= 0) stops.splice(i, 1);
      pos.value = '';
      refresh();
    };
    const btn = (label: string, fn: () => void) => el('button', { class: 'btn', type: 'button', text: label, onclick: fn });
    refresh();
    if (stops.length) { list.value = '0'; list.dispatchEvent(new Event('change')); }
    const body = el('div', { class: 'form tabs-dlg' },
      el('div', { class: 'grid2' }, UI().field(t('tabs.position'), pos), UI().field(t('tabs.default') + ' (' + unitLabel() + ')', def)),
      list,
      el('div', { class: 'fs-title', text: t('tabs.alignment') }), align.box,
      el('div', { class: 'fs-title', text: t('tabs.leader') }), leader.box,
      el('div', { class: 'opts' }, btn(t('tabs.set'), setStop), btn(t('tabs.clear'), clearStop), btn(t('tabs.clearAll'), () => { stops = []; pos.value = ''; refresh(); })));
    UI().dialog({
      title: t('tabs.title'), width: 440, body,
      buttons: [{
        label: t('dlg.ok'), primary: true, action: () => {
          const p = parsePos(pos.value);
          if (p != null && !stops.some((s) => Math.abs(s.pos - p) <= 0.5)) setStop(); // a typed position is set on OK, as in Word
          const dpt = uiToLen(def.value);
          setTimeout(() => {
            E().change(() => blocks.forEach((x) => x.isConnected && TS.write(x, stops)));
            if (dpt > 0 && Math.abs(dpt - TS.step()) > 0.05) App.commands.exec('setPageSettings', { tabStop: U.round(dpt, 2) });
          }, 0);
        },
      }, { label: t('dlg.cancel'), cancel: true }],
      onOpen: () => setTimeout(() => pos.focus(), 0),
    });
  }

  /* ---------------- Font ---------------- */
  function fontDialog() {
    const st = App.state || ({} as EditorState);
    const fonts = App.format.getFonts().map((f) => ({ value: f.name, label: f.name }));
    if (st.fontName && !fonts.find((f) => f.value === st.fontName)) fonts.unshift({ value: st.fontName, label: st.fontName });
    const family = UI().select(fonts, st.fontName);
    const style = UI().select([{ value: 'r', label: t('fs.regular') }, { value: 'i', label: t('fs.italic') }, { value: 'b', label: t('fs.bold') }, { value: 'bi', label: t('fs.boldItalic') }], (st.bold ? 'b' : '') + (st.italic ? 'i' : '') || 'r');
    const size = el('input', { class: 'inp', type: 'number', min: '1', max: '400', step: '0.5', value: String(st.fontSize || 11), list: 'qalam-sizes' });
    const sizes = el('datalist', { id: 'qalam-sizes' }, App.format.SIZES.map((s) => el('option', { value: s })));
    const color = el('input', { type: 'color', class: 'inp color', value: App.prefs.get('lastColor', '#000000') });
    const fx: Record<string, HTMLInputElement> = {};
    const chk = (k, label, on) => { const c = el('input', { type: 'checkbox' }); c.checked = !!on; fx[k] = c; c.addEventListener('change', upd); return el('label', { class: 'chk' }, c, el('span', { text: t(label) })); };
    const preview = el('div', { class: 'font-preview', text: t('font.sample') });
    function upd() {
      const p = preview.style;
      p.fontFamily = `"${family.value}"`;
      p.fontWeight = style.value.includes('b') ? '700' : '400';
      p.fontStyle = style.value.includes('i') ? 'italic' : 'normal';
      p.fontSize = Math.min(40, +size.value || 11) + 'pt';
      p.color = color.value;
      p.textDecoration = [fx.u.checked ? 'underline' : '', fx.s.checked ? 'line-through' : ''].join(' ').trim() || 'none';
    }
    const body = el('div', { class: 'form' },
      el('div', { class: 'grid3' }, UI().field(t('font.font'), family), UI().field(t('font.style'), style), UI().field(t('font.size'), size)),
      sizes,
      UI().field(t('font.color'), color),
      el('div', { class: 'fs-title', text: t('font.effects') }),
      el('div', { class: 'opts' }, chk('u', 'cmd.underline', st.underline), chk('s', 'cmd.strike', st.strike), chk('sup', 'cmd.superscript', st.sup), chk('sub', 'cmd.subscript', st.sub)),
      el('div', { class: 'fs-title', text: t('font.preview') }), preview);
    [family, style, size, color].forEach((x) => x.addEventListener('input', upd));
    upd();
    UI().dialog({
      title: t('font.title'), width: 520, body,
      buttons: [{
        label: t('dlg.ok'), primary: true, action: () => {
          const want = { bold: style.value.includes('b'), italic: style.value.includes('i'), underline: fx.u.checked, strike: fx.s.checked, sup: fx.sup.checked, sub: fx.sub.checked };
          setTimeout(() => E().change(() => App.tables.eachCell(() => { // a selected block of table cells: each cell
            const F = App.format;
            if (family.value !== st.fontName) F.fontName(family.value);
            if (+size.value && +size.value !== st.fontSize) F.fontSize(+size.value);
            // the state now, with what waits at a caret (with only a caret these go to its word or the text typed there)
            [['bold', 'bold'], ['italic', 'italic'], ['underline', 'underline'], ['strike', 'strikeThrough'], ['sup', 'superscript'], ['sub', 'subscript']].forEach(([k, c]) => { if (want[k] !== !!E().formatState()[k]) F.charFormat(c); });
            if (color.value.toUpperCase() !== App.prefs.get('lastColor', '#000000').toUpperCase() || color.dataset.touched) F.color(color.value.toUpperCase());
          })), 0);
        },
      }, { label: t('dlg.cancel'), cancel: true }],
    });
    color.addEventListener('input', () => { color.dataset.touched = '1'; });
  }

  /* ---------------- Word count ---------------- */
  export function stats(text, root) {
    const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’\-_]*/gu) || []).length;
    const charsSp = text.replace(/\n/g, '').length;
    const chars = text.replace(/\s/g, '').length;
    let paras = 0, lines = 0;
    if (root) {
      const blocks = Array.from(root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th,pre,blockquote')).filter((b) => Sel.isLeafBlock(b));
      blocks.forEach((b) => {
        if (b.textContent.trim()) paras++;
        const lh = parseFloat(getComputedStyle(b).lineHeight) || 16;
        lines += Math.max(1, Math.round(b.getBoundingClientRect().height / (App.layout.view === 'web' ? 1 : App.layout.zoom) / lh));
      });
    }
    return { words, chars, charsSp, paras, lines };
  }
  function wordCount() {
    const r = Sel.range();
    const sel = r && !r.collapsed ? window.getSelection().toString() : null;
    const s = stats(sel != null ? sel : E().text(), sel != null ? null : E().el);
    const row = (k, v) => el('tr', {}, el('td', { text: t(k) }), el('td', { class: 'num', text: v.toLocaleString(App.i18n.lang === 'ar' ? 'ar-EG' : App.i18n.lang) }));
    const body = el('table', { class: 'stats' }, el('tbody', {},
      sel == null ? row('wc.pages', App.layout.pages) : null, row('wc.words', s.words), row('wc.chars', s.chars), row('wc.charsSp', s.charsSp),
      sel == null ? row('wc.paras', s.paras) : null, sel == null ? row('wc.lines', s.lines) : null));
    UI().dialog({ title: t('wc.title'), width: 360, body, buttons: [{ label: t('dlg.close'), primary: true }] });
  }

  /* ---------------- Symbols ---------------- */
  const SYMBOLS = {
    common: '© ® ™ € £ ¥ $ ¢ § ¶ † ‡ • … ‰ ° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ ∑ µ Ω ½ ¼ ¾ ‘ ’ “ ” « » ‹ › — – ← → ↑ ↓ ↔ ✓ ✗ ★ ☆ ♥ ☎ ✉ ☺ ☼ ♪',
    arabic: '، ؛ ؟ ٪ ٫ ٬ ـ ﷺ ﷻ ﷲ ﴾ ﴿ ٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ﷼ ء آ أ ؤ إ ئ ة ى پ چ ژ گ ڤ ۝ ۞ ۩ ؏ ؎ ؍',
    math: '+ − × ÷ = ≠ ≈ ≡ < > ≤ ≥ ± ∓ ∞ ∝ ∑ ∏ √ ∛ ∫ ∬ ∮ ∂ ∇ ∆ ∈ ∉ ⊂ ⊃ ⊆ ⊇ ∪ ∩ ∅ ∀ ∃ ¬ ∧ ∨ ⊕ ⊗ ⊥ ∠ ′ ″ ½ ⅓ ⅔ ¼ ¾ ⅛ ² ³ ⁿ π',
    arrows: '← → ↑ ↓ ↔ ↕ ↖ ↗ ↘ ↙ ⇐ ⇒ ⇑ ⇓ ⇔ ⟵ ⟶ ➔ ➜ ➝ ➞ ➟ ➠ ➡ ⬅ ⬆ ⬇ ↩ ↪ ↻ ↺',
    currency: '$ € £ ¥ ¢ ₹ ₽ ₩ ₪ ₺ ₦ ₱ ₫ ₴ ₸ ₿ ﷼ ¤ ₣ ₤ ₧ ₨',
    shapes: '■ □ ▪ ▫ ▲ △ ▼ ▽ ◆ ◇ ○ ● ◎ ◐ ◑ ★ ☆ ♥ ♡ ♦ ♢ ♣ ♧ ♠ ♤ ✦ ✧ ❖ ✱ ✲ ✳ ❋ ✿ ❀',
    greek: 'Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω',
    emoji: '😀 😂 😊 😍 🤔 👍 👎 👏 🙏 💪 🎉 ❤️ ⭐ 🔥 ✅ ❌ ⚠️ 📌 📎 📅 📞 📧 💡 🕌 🌙 ☀️ 🌍 ✈️ 🚗 🏠 📚 ✏️',
  };
  function symbolDialog() {
    const cats = Object.keys(SYMBOLS);
    const sel = UI().select(cats.map((c) => ({ value: c, label: t('sym.' + c) })), App.prefs.get('symCat', App.i18n.lang === 'ar' ? 'arabic' : 'common'));
    const grid = el('div', { class: 'sym-grid big' });
    const fill = () => {
      App.prefs.set('symCat', sel.value);
      grid.innerHTML = '';
      SYMBOLS[sel.value].split(' ').forEach((ch) => grid.appendChild(el('button', { class: 'sym', text: ch, title: 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'), onclick: () => App.commands.exec('insertSymbol', ch) })));
    };
    sel.addEventListener('change', fill);
    fill();
    UI().dialog({ title: t('sym.title'), width: 520, cls: 'modeless', body: el('div', {}, sel, grid), buttons: [{ label: t('dlg.close'), primary: true }] });
  }

  /* ---------------- Date & time ---------------- */
  function dateDialog() {
    const lang = UI().select([{ value: 'ar', label: t('dt.arabic') }, { value: 'en', label: t('dt.english') }, { value: 'de', label: t('dt.german') }],
      App.prefs.get('dtLang', App.i18n.textLang(App.doc.settings.dir)));
    const cal = UI().select([{ value: 'gregory', label: t('dt.gregorian') }, { value: 'islamic-umalqura', label: t('dt.hijri') }], App.prefs.get('dtCal', 'gregory'));
    const list = el('select', { class: 'inp list', size: '9' });
    const fill = () => {
      App.prefs.set('dtLang', lang.value);
      App.prefs.set('dtCal', cal.value);
      const now = new Date();
      const L = { ar: 'ar', de: 'de-DE' }[lang.value] || 'en-GB';
      const ext = '-u-ca-' + cal.value;
      const fmts: [string, Intl.DateTimeFormatOptions][] = [
        [L + ext, { dateStyle: 'full' }], [L + ext + '-nu-latn', { dateStyle: 'full' }], [L + ext + '-nu-latn', { dateStyle: 'long' }],
        [L + ext + '-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }], [L + ext, { day: 'numeric', month: 'numeric', year: 'numeric' }],
        [L + ext + '-nu-latn', { month: 'long', year: 'numeric' }], [L + ext + '-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }],
        [L + '-u-nu-latn', { timeStyle: 'short' }], [L + '-u-nu-latn', { timeStyle: 'medium' }],
      ];
      list.innerHTML = '';
      const seen = new Set();
      fmts.forEach(([loc, o]) => {
        let s;
        try { s = new Intl.DateTimeFormat(loc, o).format(now); } catch (e) { return; }
        if (seen.has(s)) return;
        seen.add(s);
        list.appendChild(el('option', { value: s, text: s }));
      });
      list.selectedIndex = 0;
    };
    lang.addEventListener('change', fill);
    cal.addEventListener('change', fill);
    fill();
    const insert = () => { const v = list.value; if (v) setTimeout(() => App.editor.insertText(v), 0); };
    list.addEventListener('dblclick', () => { insert(); d.close(); });
    const d = UI().dialog({
      title: t('dt.title'), width: 420,
      body: el('div', { class: 'form' }, el('div', { class: 'grid2' }, UI().field(t('dt.lang'), lang), UI().field(t('dt.calendar'), cal)), el('div', { class: 'fs-title', text: t('dt.formats') }), list),
      buttons: [{ label: t('dlg.insert'), primary: true, action: insert }, { label: t('dlg.cancel'), cancel: true }],
    });
  }

  /* ---------------- About & shortcuts ---------------- */
  function about() {
    UI().dialog({
      title: t('about.title'), width: 380,
      body: el('div', { class: 'about' }, el('div', { class: 'about-logo' }), el('h2', { text: t('app.name') }), el('div', { class: 'muted', text: t('about.version', { v: App.version }) }), el('p', { text: t('about.text') })),
      buttons: [{ label: t('dlg.ok'), primary: true }],
    });
  }
  function shortcuts() {
    const rows = App.commands.all().filter((c) => c.shortcut && c.label).map((c) => el('tr', {}, el('td', { text: t(c.label) }), el('td', { class: 'kbd', text: [].concat(c.shortcut).map(App.commands.shortcutLabel).join('   ') })));
    rows.push(el('tr', {}, el('td', { text: t('cmd.rtl') + ' / ' + t('cmd.ltr') }), el('td', { class: 'kbd', text: t('keys.dirShift') })));
    UI().dialog({ title: t('keys.title'), width: 520, body: el('div', { class: 'keys-wrap' }, el('table', { class: 'stats keys' }, el('tbody', {}, rows))), buttons: [{ label: t('dlg.close'), primary: true }] });
  }

  /* ---------------- Read aloud ---------------- */
  let speaking = false;
  function readAloud() {
    const synth = window.speechSynthesis;
    if (!synth) { UI().toast(t('msg.noSpeech')); return; }
    if (speaking) { synth.cancel(); speaking = false; App.emit('selection', App.state); return; }
    const r = Sel.range();
    const text = r && !r.collapsed ? r.toString() : E().text();
    if (!text.trim()) return;
    const u = new SpeechSynthesisUtterance(text.slice(0, 30000));
    const lang = App.i18n.textLang(U.hasRTL(text) ? 'rtl' : 'ltr');   // Arabic text, else the interface's language (German or English)
    u.lang = { ar: 'ar-SA', de: 'de-DE' }[lang] || 'en-US';
    const v = synth.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(lang));
    if (v) u.voice = v;
    u.onend = u.onerror = () => { speaking = false; App.emit('selection', App.state); };
    speaking = true;
    synth.speak(u);
    App.emit('selection', App.state);
  }

  /* ---------------- theme (light / dark) and look (original / Liquid Glass) ---------------- */
  /** 'glass' (Liquid Glass, only in the Mac app: see App.native.glass) or 'classic' (the original Word-like look, the default). */
  export const look = () => (App.native.glass && App.prefs.get('look', 'classic') === 'glass' ? 'glass' : 'classic');
  function applyTheme() {
    document.documentElement.dataset.theme = App.prefs.get('theme', 'light');
    document.documentElement.dataset.look = look();
    // the Mac app puts real macOS glass (the desktop, frosted) behind a transparent page
    if (App.native.available) App.native.post({ cmd: 'look', look: look(), dark: App.prefs.get('theme', 'light') === 'dark' });
  }
  applyTheme();
  App.on('pref:theme', applyTheme);
  App.on('pref:look', () => { applyTheme(); App.layout.drawRuler(); });

  export const dialogs = { find: findDialog, insertTable, splitCells, deleteCells, link: linkDialog, pageSetup, paragraph: paragraphDialog, tabs: tabsDialog, font: fontDialog, wordCount, symbol: symbolDialog, date: dateDialog, about, shortcuts };

  App.commands.registerAll({
    find: { label: 'cmd.find', tip: 'tip.find', icon: 'find', shortcut: 'Mod+F', run: () => findDialog('find') },
    replace: { label: 'cmd.replace', tip: 'tip.replace', icon: 'replace', shortcut: ['Mod+H', 'Mod+Shift+H'], run: () => findDialog('replace') },
    goTo: { label: 'cmd.goTo', icon: 'find', shortcut: 'Mod+G', run: () => findDialog('goto') },
    select: { label: 'cmd.select', icon: 'select', run: () => App.commands.exec('selectAll') },
    link: { label: 'cmd.link', tip: 'tip.link', icon: 'link', shortcut: 'Mod+K', run: () => linkDialog() },
    unlink: {
      label: 'link.remove', icon: 'link', run: () => E().change(() => {
        const r = Sel.range();
        const a = r && Sel.closest(r.startContainer, 'a');
        if (a) { const rr = document.createRange(); rr.selectNodeContents(a); Sel.select(rr); }
        E().exec('unlink');
      }),
    },
    openLink: { label: 'link.open', icon: 'webLayout', run: () => { const a = App.state && App.state.link; if (a) App.files.openURL(a.getAttribute('href')); } },
    pageSetup: { label: 'cmd.pageSetup', icon: 'margins', run: () => pageSetup() },
    breaks: { label: 'cmd.breaks', icon: 'pageBreak', run: () => App.commands.exec('pageBreak') },
    paragraphDialog: { label: 'para.title', icon: 'lineSpacing', run: () => paragraphDialog() },
    tabsDialog: { label: 'cmd.tabs', icon: 'ruler', run: () => tabsDialog() },
    fontDialog: { label: 'font.title', icon: 'fontColor', shortcut: 'Mod+D', run: () => fontDialog() },
    wordCount: { label: 'cmd.wordCount', tip: 'tip.wordCount', icon: 'wordCount', shortcut: 'Mod+Shift+G', run: () => wordCount() },
    symbol: { label: 'cmd.symbol', icon: 'symbol', run: () => symbolDialog() },
    dateTime: { label: 'cmd.dateTime', icon: 'date', run: () => dateDialog() },
    header: { label: 'cmd.header', tip: 'tip.header', icon: 'header', run: () => App.commands.exec('editHeader') },
    footer: { label: 'cmd.footer', tip: 'tip.footer', icon: 'footer', run: () => App.commands.exec('editFooter') },
    tableDelete: { label: 'cmd.tableDelete', icon: 'delTable', run: () => App.commands.exec('delRow'), enabled: (s) => !!s.inTable },
    zoom: { label: 'cmd.zoom', icon: 'zoom', run: () => App.commands.exec('zoom100') },
    about: { label: 'cmd.about', icon: 'info', run: () => about() },
    shortcuts: { label: 'cmd.shortcuts', icon: 'keyboard', shortcut: 'Mod+/', run: () => shortcuts() },
    readAloud: { label: 'cmd.readAloud', tip: 'tip.readAloud', icon: 'readAloud', shortcut: 'Mod+Alt+Space', run: () => readAloud(), active: () => speaking },
    spellcheck: {
      label: 'cmd.spellcheck', tip: 'tip.spellcheck', icon: 'spell',
      run: () => {
        const on = !App.prefs.get('spellcheck', true);
        App.prefs.set('spellcheck', on);
        E().el.spellcheck = on;
        document.querySelectorAll('.hf').forEach((h) => { h.spellcheck = on; });
        E().focus();
        UI().toast(t(on ? 'msg.spellOn' : 'msg.spellOff'));
        App.emit('selection', App.state);
      },
      active: () => App.prefs.get('spellcheck', true),
    },
    ...(App.native.glass ? {
      liquidGlass: { label: 'cmd.liquidGlass', tip: 'tip.liquidGlass', icon: 'glass', active: () => look() === 'glass', run: () => { App.prefs.set('look', look() === 'glass' ? 'classic' : 'glass'); App.emit('selection', App.state); } },
    } : {}),
    darkMode: { label: 'cmd.darkMode', tip: 'tip.darkMode', icon: 'moon', run: () => { App.prefs.set('theme', App.prefs.get('theme', 'light') === 'dark' ? 'light' : 'dark'); App.emit('selection', App.state); App.layout.drawRuler(); }, active: () => App.prefs.get('theme', 'light') === 'dark' },
    // View › Language: the arg is a language id (the menu and the Mac's View › Language); without one, the next language
    uiLanguage: {
      label: 'cmd.uiLanguage', tip: 'tip.uiLanguage', icon: 'globe',
      run: (lang) => { const ids = App.i18n.languages.map((l) => l.id); App.i18n.setLang(ids.includes(lang) ? lang : ids[(ids.indexOf(App.i18n.lang) + 1) % ids.length]); },
    },
  });
}

/* Qalam — ribbon definition. THIS IS THE MAIN PLACE TO ADD BUTTONS.
 *
 * Tabs contain groups, groups contain controls. A control refers to a command id (see App.commands).
 * Control types:
 *   { cmd }                         small icon button          { cmd, label: true }  icon + text
 *   { cmd, size: 'big' }            large button (icon above text)
 *   { cmd, menu: fn }               dropdown (fn returns menu items); add split: true for a split button
 *   { type: 'col', items: [...] }   vertical stack of small buttons
 *   { type: 'rows', rows: [[...], [...]] }   rows of small buttons
 *   { type: 'combo', cmd, width, options: fn, renderOption?: fn }
 *   { type: 'color', cmd, palette: 'theme' | 'highlight' }
 *   { type: 'gallery', cmd }        style gallery
 *   { type: 'spin', cmd, label, step, unit }   numeric field
 *   { type: 'check', cmd }          checkbox
 *   { type: 'sep' }                 separator inside rows
 * A group may have `launcher: 'commandId'` (the small corner button that opens a dialog).
 * A tab may have `contextual: (state) => boolean` to only show it in some situations. */
namespace App {
  const t = App.t;
  const it = (id, arg?, extra?) => App.ui.item(id, arg, extra);
  const ar = () => App.i18n.lang === 'ar';

  const bulletMenu = () => {
    const s = App.state || ({} as EditorState);
    const lib = [['disc', '●'], ['circle', '○'], ['square', '■'], ['"❖  "', '❖'], ['"➢  "', '➢'], ['"✓  "', '✓'], ['"–  "', '–']];
    const box = App.util.el('div', { class: 'list-lib' });
    lib.forEach(([v, ch]) => box.appendChild(App.util.el('button', { class: 'lib-item' + (s.list === 'ul' && (s.listStyle || 'disc') === v ? ' on' : ''), text: ch, onclick: () => { App.ui.closeAll(); App.commands.exec('bullets', v); } })));
    return [{ type: 'head', label: t('list.bullets') }, { type: 'custom', el: box }];
  };
  const numberMenu = () => {
    const s = App.state || ({} as EditorState);
    const lib = [['decimal', '1.', '2.', '3.'], ['paren-decimal', '1)', '2)', '3)'], ['legal', '1.', '1.1.', '1.1.1.'], ['arabic-indic', '١.', '٢.', '٣.'], ['arabic-alpha', 'أ.', 'ب.', 'ت.'],
      ['arabic-abjad', 'أ.', 'ب.', 'ج.'], ['upper-roman', 'I.', 'II.', 'III.'], ['lower-alpha', 'a.', 'b.', 'c.'], ['upper-alpha', 'A.', 'B.', 'C.'], ['lower-roman', 'i.', 'ii.', 'iii.']];
    const box = App.util.el('div', { class: 'list-lib num' });
    lib.forEach(([v, a, b, c]) => {
      const on = s.list === 'ol' && (s.listStyle || 'decimal') === v;
      box.appendChild(App.util.el('button', { class: 'lib-item' + (on ? ' on' : ''), onclick: () => { App.ui.closeAll(); App.commands.exec('numbering', v === 'decimal' ? null : v); } },
        App.util.el('span', { text: a }), App.util.el('span', { text: b }), App.util.el('span', { text: c })));
    });
    return [{ type: 'head', label: t('list.numbers') }, { type: 'custom', el: box }];
  };
  const lineSpacingMenu = () => {
    const cur = App.format.currentLineSpacing();
    const s = App.state || ({} as EditorState);
    return [1, 1.15, 1.5, 2, 2.5, 3].map((v) => ({ label: String(v), checked: Math.abs(cur - v) < 0.04, action: () => App.commands.exec('lineSpacing', v) }))
      .concat([{ type: 'sep' }, it('paragraphDialog', null, { label: t('ls.options'), icon: null }), { type: 'sep' },
        { label: t(s.marginTop > 0.5 ? 'ls.removeBefore' : 'ls.addBefore'), action: () => App.commands.exec('spaceBefore') },
        { label: t(s.marginBottom > 0.5 ? 'ls.removeAfter' : 'ls.addAfter'), action: () => App.commands.exec('spaceAfter') }]);
  };
  const caseMenu = () => ['sentence', 'lower', 'upper', 'title', 'toggle'].map((m) => ({ label: t('case.' + m), action: () => App.commands.exec('changeCase', m) }));
  const bordersMenu = () => [
    { label: t('border.bottom'), icon: 'borders', action: () => App.commands.exec('borders', 'bottom') },
    { label: t('border.top'), icon: 'borders', action: () => App.commands.exec('borders', 'top') },
    { label: t('border.box'), icon: 'borderAll', action: () => App.commands.exec('borders', 'box') },
    { label: t('border.none'), icon: 'borderNone', action: () => App.commands.exec('borders', 'none') },
    { type: 'sep' }, it('hr'),
  ];
  const columnsMenu = () => {
    const cur = App.columns.current().n;
    return [1, 2, 3].map((n) => ({ label: t(['', 'cols.one', 'cols.two', 'cols.three'][n]), icon: 'cols' + n, checked: cur === n, action: () => App.commands.exec('columns', n) }))
      .concat([{ type: 'sep' } as any, it('columnsDialog')]);
  };
  const tocMenu = () => [
    { label: t('toc.auto1'), icon: 'toc', action: () => App.commands.exec('insertToc', 1) },
    { label: t('toc.auto2'), icon: 'toc', action: () => App.commands.exec('insertToc', 2) },
    { type: 'sep' }, it('tocDialog'), it('removeToc'),
  ];
  const addTextMenu = () => { const cur = App.toc.level(); return [0, 1, 2, 3].map((n) => ({ label: n ? t('toc.level', { n }) : t('toc.notShown'), checked: cur === n, action: () => App.commands.exec('tocAddText', n) })); };
  const headerMenu = (kind) => () => [it(kind === 'header' ? 'editHeader' : 'editFooter'), it(kind === 'header' ? 'removeHeader' : 'removeFooter')];
  const pageNumberMenu = () => {
    const side = (where) => ['right', 'center', 'left'].map((a) => ({ label: t('pn.' + a), action: () => App.commands.exec('pageNumber', where + '-' + a) }));
    return [
      { label: t('pn.top'), icon: 'header', submenu: side('top') },
      { label: t('pn.bottom'), icon: 'footer', submenu: side('bottom') },
      { label: t('pn.withTotal'), icon: 'pageNumber', action: () => App.commands.exec('pageNumber', 'bottom-total') },
      { type: 'sep' }, it('pageNumFormat'),
      { label: t('pn.remove'), icon: 'trash', action: () => App.commands.exec('pageNumber', 'remove') },
    ];
  };
  const fmtLen = (pt) => {
    const cm = App.prefs.get('units', 'cm') === 'cm';
    return cm ? App.util.round(App.util.ptToCm(pt), 2) + ' ' + t('unit.cm') : App.util.round(pt / 72, 2) + '"';
  };
  const marginsMenu = () => {
    const m = App.doc.settings.margins;
    return Object.keys(App.layout.MARGINS).map((k) => {
      const v = App.layout.MARGINS[k];
      const on = m.top === v[0] && m.bottom === v[1] && m.left === v[2] && m.right === v[3];
      return { label: t('margins.' + k), checked: on, icon: 'margins', cls: 'two-line', action: () => App.commands.exec('margins', k), style: null,
        sub: `${t('ps.top')} ${fmtLen(v[0])}  ${t('ps.left')} ${fmtLen(v[2])}` };
    }).map((x) => Object.assign(x, { label: x.label + '   —   ' + x.sub })).concat([{ type: 'sep' }, it('pageSetup', null, { label: t('margins.custom'), icon: null })]);
  };
  const orientMenu = () => ['portrait', 'landscape'].map((o) => ({ label: t('orient.' + o), checked: App.doc.settings.orientation === o, action: () => App.commands.exec('orientation', o) }));
  const sizeMenu = () => Object.keys(App.layout.PAPERS).map((k) => {
    const [w, h] = App.layout.PAPERS[k];
    return { label: `${k}   —   ${fmtLen(w)} × ${fmtLen(h)}`, checked: App.doc.settings.size === k, action: () => App.commands.exec('pageSize', k) };
  }).concat([{ type: 'sep' }, it('pageSetup', null, { label: t('size.more'), icon: null })]);
  const symbolMenu = () => {
    const recent = App.prefs.get('recentSymbols', []);
    const base = ['©', '®', '™', '€', '£', '$', '¥', '§', '±', '≠', '≤', '≥', '÷', '×', '∞', '√', '°', '…', '—', '•', '←', '→', '✓', '★', '﷼', '٪', '؟', '«', '»', 'ﷺ'];
    const list = Array.from(new Set(recent.concat(base))).slice(0, 30);
    const box = App.util.el('div', { class: 'sym-grid' });
    list.forEach((ch) => box.appendChild(App.util.el('button', { class: 'sym', text: ch, onclick: () => { App.ui.closeAll(); App.commands.exec('insertSymbol', ch); } })));
    return [{ type: 'custom', el: box }, { type: 'sep' }, it('symbol', null, { label: t('cmd.moreSymbols') })];
  };
  // Tashkeel: the harakat palette (each puts its mark on the letter before the caret) and the remove-diacritics commands
  /** Insert › Equation's arrow: Word's built-in equations and Insert New Equation. */
  const equationMenu = () => [{ type: 'head', label: t('eq.builtIn') }, { type: 'custom', el: App.equations.builtInGallery() }, { type: 'sep' }, it('insertEquation')];
  const tashkeelMenu = () => {
    const box = App.util.el('div', { class: 'sym-grid tash-grid' });
    App.HARAKAT.forEach(([m, name]) => box.appendChild(App.util.el('button', {
      class: 'sym tash', text: '\u0640' + m, title: t('tash.' + name), 'aria-label': t('tash.' + name), 'data-mark': name,
      onmousedown: (e) => e.preventDefault(), onclick: () => { App.ui.closeAll(); App.commands.exec('haraka', m); },
    })));
    return [{ type: 'head', label: t('tash.harakat') }, { type: 'custom', el: box }, { type: 'sep' }, it('removeTashkeel'), it('removeTashkeelDoc')];
  };
  const zoomMenu = () => [50, 75, 100, 125, 150, 200].map((z) => ({ label: z + '%', checked: Math.round(App.layout.zoom * 100) === z, action: () => App.commands.exec('zoomTo', z / 100) }))
    .concat([{ type: 'sep' }, it('pageWidth'), it('onePage')]);
  // shapes
  const curShape = () => App.shapes.current();
  const shapesMenu = (mode) => () => [{ type: 'custom', el: App.shapes.gallery((id) => (mode === 'change' ? App.commands.exec('changeShape', id) : App.shapes.startDraw(id))) }];
  const shapeStylesMenu = () => [{ type: 'custom', el: App.shapes.stylesPanel() }];
  const weightMenu = () => { const s = curShape(), lw = s ? App.util.pxToPt(parseFloat(s.dataset.lw) || 0) : 0; return [0.25, 0.5, 0.75, 1, 1.5, 2.25, 3, 4.5, 6].map((pt) => ({ label: pt + ' ' + t('unit.pt'), checked: Math.abs(lw - pt) < 0.05, action: () => App.commands.exec('shapeWeight', pt) })); };
  const dashMenu = () => { const s = curShape(), d = (s && s.dataset.dash) || 'solid'; return ['solid', 'dot', 'sqdot', 'dash', 'dashdot', 'longdash'].map((k) => ({ label: t('dash.' + k), checked: d === k, action: () => App.commands.exec('shapeDash', k) })); };
  const arrowsMenu = () => { const s = curShape(), a = s ? s.dataset.arrows || App.shapes.defOf(s).arrows || 'none' : 'none'; return ['none', 'end', 'start', 'both'].map((k) => ({ label: t('arrows.' + k), checked: a === k, action: () => App.commands.exec('shapeArrows', k) })); };
  const valignMenu = () => { const s = curShape(), v = (s && s.dataset.valign) || 'middle'; return ['top', 'middle', 'bottom'].map((k) => ({ label: t('valign.' + k), checked: v === k, action: () => App.commands.exec('shapeVAlign', k) })); };
  const wrapMenu = () => { const s = curShape(), w = s ? App.shapes.wrap(s) : ''; return App.shapes.WRAPS.map((k) => ({ label: t('wrap.' + k), icon: 'wrap' + k[0].toUpperCase() + k.slice(1), checked: w === k, action: () => App.commands.exec('shapeWrap', k) })); };
  // pictures
  const panel = (fn) => () => [{ type: 'custom', el: fn() }];
  // ink: a pen's colours and thicknesses
  const penMenu = (k) => () => [{ type: 'custom', el: App.ink.penPanel(k) }];
  const picEffectsMenu = () => {
    const s = curShape() || {}, ds = s.dataset || {};
    return [
      { label: t('pic.shadow'), icon: 'effects', submenu: () => [['', 'pic.none'], ['1', 'pic.shadowOuter'], ['c', 'pic.shadowCenter']].map(([v, k]) => ({ label: t(k), checked: (ds.shadow || '') === v, action: () => App.commands.exec('picShadow', v) })) },
      { label: t('pic.reflection'), icon: 'effects', submenu: () => [['', 'pic.none'], ['1', 'pic.reflectionOn']].map(([v, k]) => ({ label: t(k), checked: (ds.reflect || '') === v, action: () => App.commands.exec('picReflect', v) })) },
      { label: t('pic.softEdges'), icon: 'effects', submenu: () => [0, 2.5, 5, 10, 25, 50].map((pt) => ({ label: pt ? pt + ' ' + t('unit.pt') : t('pic.none'), checked: Math.abs((+ds.soft || 0) - App.util.ptToPx(pt)) < 0.5, action: () => App.commands.exec('picSoft', pt ? App.util.round(App.util.ptToPx(pt), 2) : 0) })) },
    ];
  };
  const alignObjMenu = () => [['left', 'right', 'center'], ['top', 'middle', 'bottom']].flatMap((grp, gi) => ((gi ? [{ type: 'sep' }] : []) as MenuItem[]).concat(grp.map((k) => ({ label: t('salign.' + k), action: () => App.commands.exec('shapeAlign', k) }))));
  const markupOptions = () => App.track.MODES.map((m) => ({ value: m, label: t('markup.' + m) }));
  const acceptMenu = () => [it('acceptChange', null, { label: t('cmd.acceptNext') }), it('acceptThis'), { type: 'sep' }, it('acceptAll'), it('acceptAllStop')];
  const rejectMenu = () => [it('rejectChange', null, { label: t('cmd.rejectNext') }), it('rejectThis'), { type: 'sep' }, it('rejectAll'), it('rejectAllStop')];
  const languageMenu = () => App.i18n.languages.map((l) => ({ label: l.name, checked: App.i18n.lang === l.id, action: () => App.commands.exec('uiLanguage', l.id) }));
  const sortMenu = () => [{ label: t('sort.asc'), action: () => App.commands.exec('sort', false) }, { label: t('sort.desc'), action: () => App.commands.exec('sort', true) }];

  const fontOptions = () => {
    const recent = App.format.recentFonts();
    const fonts = App.format.getFonts();
    const opts = [];
    if (recent.length) {
      opts.push({ head: t('font.recent') });
      recent.forEach((f) => opts.push({ value: f, arabic: (fonts.find((x) => x.name === f) || {}).arabic }));
    }
    opts.push({ head: t('font.all') });
    fonts.forEach((f) => opts.push({ value: f.name, arabic: f.arabic }));
    return opts;
  };

  /** The mini toolbar's Styles button: the style gallery as a drop-down. */
  const styleMenu = () => {
    const el = App.util.el, cur = App.commands.get('style').value(App.state || ({} as EditorState));
    const box = el('div', { class: 'mini-styles' });
    App.format.STYLES.filter((s) => s.gallery !== false).forEach((s) => {
      const name = t('style.' + s.id);
      const item = el('button', { class: 'gal-item' + (s.id === cur ? ' on' : ''), 'data-style': s.id, title: name },
        el('div', { class: 'gal-prev doc' }, el(s.tag.toLowerCase(), { class: s.cls || null, text: ar() ? 'أبجد هـ' : 'AaBbCc' })), el('div', { class: 'gal-name', text: name }));
      item.addEventListener('mousedown', (e) => e.preventDefault());
      item.addEventListener('click', () => { App.ui.closeAll(); App.commands.exec('style', s.id); });
      box.appendChild(item);
    });
    return [{ type: 'custom', el: box }];
  };

  export const ribbonSpec = [
    { id: 'home', label: 'tab.home', groups: [
      { id: 'clipboard', label: 'grp.clipboard', items: [
        { cmd: 'paste', size: 'big', split: true, menu: () => [it('paste'), it('pasteText')] },
        { type: 'col', items: [{ cmd: 'cut', label: true }, { cmd: 'copy', label: true }, { cmd: 'formatPainter', label: true, desc: 'tip.formatPainterSticky' }] },
      ] },
      { id: 'font', label: 'grp.font', launcher: 'fontDialog', items: [
        { type: 'rows', rows: [
          [{ type: 'combo', cmd: 'fontName', width: 150, options: fontOptions }, { type: 'combo', cmd: 'fontSize', width: 54, options: () => App.format.SIZES.map((v) => ({ value: v })) },
            { cmd: 'growFont' }, { cmd: 'shrinkFont' }, { type: 'sep' }, { cmd: 'changeCase', menu: caseMenu }, { cmd: 'clearFormat' }],
          [{ cmd: 'bold' }, { cmd: 'italic' }, { cmd: 'underline' }, { cmd: 'strike' }, { cmd: 'subscript' }, { cmd: 'superscript' }, { type: 'sep' },
            { type: 'color', cmd: 'highlight', palette: 'highlight' }, { type: 'color', cmd: 'fontColor', palette: 'theme' }],
        ] },
      ] },
      { id: 'paragraph', label: 'grp.paragraph', launcher: 'paragraphDialog', items: [
        { type: 'rows', rows: [
          [{ cmd: 'bullets', split: true, menu: bulletMenu }, { cmd: 'numbering', split: true, menu: numberMenu }, { cmd: 'indentDec' }, { cmd: 'indentInc' },
            { type: 'sep' }, { cmd: 'sort', menu: sortMenu }, { cmd: 'showMarks' }],
          () => ((ar() ? [{ cmd: 'alignRight' }, { cmd: 'alignCenter' }, { cmd: 'alignLeft' }, { cmd: 'justify' }] : [{ cmd: 'alignLeft' }, { cmd: 'alignCenter' }, { cmd: 'alignRight' }, { cmd: 'justify' }]) as Record<string, any>[])
            .concat([{ type: 'sep' }, { cmd: 'rtl' }, { cmd: 'ltr' }, { type: 'sep' }, { cmd: 'lineSpacing', menu: lineSpacingMenu }, { type: 'color', cmd: 'shading', palette: 'theme', noAuto: true }, { cmd: 'borders', split: true, menu: bordersMenu }]),
        ] },
      ] },
      { id: 'styles', label: 'grp.styles', items: [{ type: 'gallery', cmd: 'style' }] },
      { id: 'editing', label: 'grp.editing', items: [
        { type: 'col', items: [{ cmd: 'find', label: true }, { cmd: 'replace', label: true }, { cmd: 'select', label: true, menu: () => [it('selectAll')] }] },
      ] },
    ] },

    { id: 'insert', label: 'tab.insert', groups: [
      { id: 'pages', label: 'grp.pages', items: [{ type: 'col', items: [{ cmd: 'blankPage', label: true }, { cmd: 'pageBreak', label: true }] }] },
      { id: 'tables', label: 'grp.tables', items: [{ cmd: 'table', size: 'big', menu: () => [{ type: 'custom', el: App.ui.tableGrid() }, { type: 'sep' }, it('insertTable')] }] },
      { id: 'illustrations', label: 'grp.illustrations', items: [{ cmd: 'picture', size: 'big' }, { cmd: 'shapes', size: 'big', menu: shapesMenu('draw') }] },
      { id: 'links', label: 'grp.links', items: [{ cmd: 'link', size: 'big' }, { cmd: 'crossRef', size: 'big' }] },
      { id: 'hf', label: 'grp.headerFooter', items: [
        { cmd: 'header', size: 'big', menu: headerMenu('header') }, { cmd: 'footer', size: 'big', menu: headerMenu('footer') },
        { cmd: 'pageNumber', size: 'big', menu: pageNumberMenu },
      ] },
      { id: 'text', label: 'grp.text', items: [{ cmd: 'textBox', size: 'big' }, { type: 'col', items: [{ cmd: 'dateTime', label: true }, { cmd: 'hr', label: true }] }] },
      { id: 'symbols', label: 'grp.symbols', items: [{ cmd: 'equation', size: 'big', split: true, menu: equationMenu }, { cmd: 'symbol', size: 'big', menu: symbolMenu }, { cmd: 'tashkeel', size: 'big', menu: tashkeelMenu }] },
    ] },

    { id: 'draw', label: 'tab.draw', groups: [
      { id: 'drawTools', label: 'grp.drawTools', items: [
        { cmd: 'drawSelect', size: 'big' }, { cmd: 'drawLasso', size: 'big' }, { cmd: 'drawEraser', size: 'big' },
        { cmd: 'drawPen', size: 'big', split: true, menu: penMenu('p') },
        { cmd: 'drawPencil', size: 'big', split: true, menu: penMenu('c') },
        { cmd: 'drawHighlighter', size: 'big', split: true, menu: penMenu('h') },
      ] },
      { id: 'convert', label: 'grp.convert', items: [{ cmd: 'inkToShape', size: 'big' }] },
      { id: 'replay', label: 'grp.replay', items: [{ cmd: 'inkReplay', size: 'big' }] },
    ] },

    { id: 'layout', label: 'tab.layout', groups: [
      { id: 'pageSetup', label: 'grp.pageSetup', launcher: 'pageSetup', items: [
        { cmd: 'margins', size: 'big', menu: marginsMenu }, { cmd: 'orientation', size: 'big', menu: orientMenu },
        { cmd: 'pageSize', size: 'big', menu: sizeMenu }, { cmd: 'columns', size: 'big', menu: columnsMenu },
        { cmd: 'breaks', size: 'big', menu: () => [{ type: 'head', label: t('brk.page') }, it('pageBreak'), it('colBreak'), it('blankPage'), { type: 'head', label: t('brk.section') }, it('sectNext'), it('sectCont'), it('sectEven'), it('sectOdd')] },
      ] },
      { id: 'indent', label: 'grp.indent', items: [{ type: 'col', items: [{ type: 'spin', cmd: 'indentStart', step: 'len' }, { type: 'spin', cmd: 'indentEnd', step: 'len' }] }] },
      { id: 'spacing', label: 'grp.spacing', items: [{ type: 'col', items: [{ type: 'spin', cmd: 'spaceBeforeValue', step: 6, unit: 'pt' }, { type: 'spin', cmd: 'spaceAfterValue', step: 6, unit: 'pt' }] }] },
      { id: 'direction', label: 'para.direction', items: [{ cmd: 'rtl', size: 'big' }, { cmd: 'ltr', size: 'big' }] },
    ] },

    { id: 'references', label: 'tab.references', groups: [
      { id: 'toc', label: 'grp.toc', items: [
        { cmd: 'tableOfContents', size: 'big', menu: tocMenu },
        { type: 'col', items: [{ cmd: 'tocAddText', label: true, menu: addTextMenu }, { cmd: 'updateToc', label: true }] },
      ] },
      { id: 'footnotes', label: 'grp.footnotes', launcher: 'notesDialog', items: [
        { cmd: 'insertFootnote', size: 'big' },
        { type: 'col', items: [
          { cmd: 'insertEndnote', label: true },
          { cmd: 'nextFootnote', label: true, split: true, menu: () => [it('nextFootnote'), it('prevFootnote'), { type: 'sep' }, it('nextEndnote'), it('prevEndnote')] },
          { cmd: 'showNotes', label: true },
        ] },
      ] },
      { id: 'captions', label: 'grp.captions', items: [
        { cmd: 'insertCaption', size: 'big' },
        { type: 'col', items: [{ cmd: 'tableOfFigures', label: true }, { cmd: 'updateTof', label: true }, { cmd: 'crossRef', label: true }] },
      ] },
    ] },

    { id: 'review', label: 'tab.review', groups: [
      { id: 'proofing', label: 'grp.proofing', items: [{ cmd: 'spellcheck', size: 'big' }, { cmd: 'wordCount', size: 'big' }] },
      { id: 'speech', label: 'grp.speech', items: [{ cmd: 'readAloud', size: 'big' }] },
      { id: 'comments', label: 'grp.comments', items: [
        { cmd: 'newComment', size: 'big' },
        { cmd: 'deleteComment', size: 'big', split: true, menu: () => [it('deleteComment'), it('deleteAllComments'), it('deleteResolved')] },
        { type: 'col', items: [{ cmd: 'prevComment', label: true }, { cmd: 'nextComment', label: true }, { cmd: 'showComments', label: true }] },
      ] },
      { id: 'tracking', label: 'grp.tracking', items: [
        { cmd: 'trackChanges', size: 'big' },
        { type: 'col', items: [{ type: 'combo', cmd: 'markupMode', width: 132, readonly: true, options: markupOptions }, { cmd: 'userName', label: true }] },
      ] },
      { id: 'changes', label: 'grp.changes', items: [
        { cmd: 'acceptChange', size: 'big', split: true, menu: acceptMenu },
        { cmd: 'rejectChange', size: 'big', split: true, menu: rejectMenu },
        { type: 'col', items: [{ cmd: 'prevChange', label: true }, { cmd: 'nextChange', label: true }] },
      ] },
    ] },

    { id: 'view', label: 'tab.view', groups: [
      { id: 'views', label: 'grp.views', items: [{ cmd: 'printLayout', size: 'big' }, { cmd: 'webLayout', size: 'big' }, { cmd: 'focusMode', size: 'big' }] },
      { id: 'show', label: 'grp.show', items: [{ type: 'col', items: [{ type: 'check', cmd: 'ruler' }, { type: 'check', cmd: 'navPane' }, { type: 'check', cmd: 'showMarks' }] }] },
      { id: 'zoom', label: 'grp.zoom', items: [{ cmd: 'zoom', size: 'big', menu: zoomMenu }, { cmd: 'zoom100', size: 'big' }, { type: 'col', items: [{ cmd: 'onePage', label: true }, { cmd: 'pageWidth', label: true }] }] },
      { id: 'appearance', label: 'grp.appearance', items: [{ cmd: 'darkMode', size: 'big' }, ...(App.native.glass ? [{ cmd: 'liquidGlass', size: 'big' }] : []), { cmd: 'uiLanguage', size: 'big', menu: languageMenu }] },
    ] },

    { id: 'help', label: 'tab.help', groups: [
      { id: 'help', label: 'grp.help', items: [{ cmd: 'shortcuts', size: 'big' }, { cmd: 'feedback', size: 'big' }, { cmd: 'about', size: 'big' }] },
    ] },

    /* ---------- contextual tabs ---------- */
    { id: 'hfTab', label: 'tab.headerFooter', contextual: (s) => !!s.hf, autoSelect: true, groups: [
      { id: 'hf', label: 'grp.headerFooter', items: [{ cmd: 'header', size: 'big', menu: headerMenu('header') }, { cmd: 'footer', size: 'big', menu: headerMenu('footer') }, { cmd: 'pageNumber', size: 'big', menu: pageNumberMenu }] },
      { id: 'insert', label: 'grp.insert', items: [{ cmd: 'dateTime', size: 'big' }, { cmd: 'picture', size: 'big' }] },
      // as in Word: to the header or footer, to the section before or after, Link to Previous; Different First Page, Different
      // Odd & Even Pages; the header's and footer's distance from the page's edge
      { id: 'nav', label: 'grp.navigation', items: [{ cmd: 'hfGoHeader', size: 'big' }, { cmd: 'hfGoFooter', size: 'big' }, { type: 'col', items: [{ cmd: 'hfPrev', label: true }, { cmd: 'hfNext', label: true }, { cmd: 'hfLink', label: true }] }] },
      { id: 'options', label: 'grp.options', items: [{ type: 'col', items: [{ type: 'check', cmd: 'hfFirst' }, { type: 'check', cmd: 'hfOddEven' }] }] },
      { id: 'position', label: 'grp.position', items: [{ type: 'col', items: [{ type: 'spin', cmd: 'headerDist', step: 'len' }, { type: 'spin', cmd: 'footerDist', step: 'len' }] }] },
      { id: 'close', label: 'grp.close', items: [{ cmd: 'closeHF', size: 'big' }] },
    ] },
    // Word's two table tabs: Table Design (styles, shading, borders) and Table Layout (rows, columns, cells)
    { id: 'tableDesign', label: 'tab.tableDesign', contextual: (s) => !!s.inTable && !s.hf, groups: [
      { id: 'tableStyleOptions', label: 'grp.tableStyleOptions', items: [
        { type: 'col', items: [{ type: 'check', cmd: 'headerRow' }, { type: 'check', cmd: 'tsTotalRow' }, { type: 'check', cmd: 'tsBandedRows' }] },
        { type: 'col', items: [{ type: 'check', cmd: 'tsFirstCol' }, { type: 'check', cmd: 'tsLastCol' }, { type: 'check', cmd: 'tsBandedCols' }] },
      ] },
      { id: 'tableStyles', label: 'grp.tableStyles', items: [
        { type: 'gallery', cmd: 'tableStyle', cls: 'tgal', items: (s) => App.tableStyles.galleryItems(s), key: (s) => App.tableStyles.galleryKey(s),
          more: () => App.tableStyles.galleryMenu(), moreTip: 'ts.more', onClose: () => App.tableStyles.preview(null) },
        { type: 'color', cmd: 'cellShading', palette: 'theme', size: 'big', noAuto: true },
      ] },
      { id: 'borders', label: 'grp.borders', items: [
        { cmd: 'tableBorders', size: 'big', menu: () => [{ label: t('tb.all'), icon: 'borderAll', action: () => App.commands.exec('tableBorders', true) }, { label: t('tb.none'), icon: 'borderNone', action: () => App.commands.exec('tableBorders', false) }] },
      ] },
    ] },
    // Word's Equation tab while an equation is edited: Tools, Symbols (Word's sets, Basic Math first) and Structures
    { id: 'eqTab', label: 'tab.equation', contextual: (s) => !!s.eq, autoSelect: true, groups: [
      { id: 'eqTools', label: 'grp.tools', items: [
        { cmd: 'equation', size: 'big', split: true, menu: equationMenu },
        { type: 'col', items: [{ cmd: 'eqProfessional', label: true }, { cmd: 'eqLinear', label: true }, { cmd: 'eqNormalText', label: true }] },
      ] },
      { id: 'eqSymbols', label: 'grp.symbols', items: [
        { type: 'gallery', cmd: 'eqSymbol', cls: 'eqsym', items: () => App.equations.symbolItems(), key: () => App.prefs.get('eqSymCat', 'basic'),
          more: () => [{ type: 'custom', el: App.equations.symbolPanel() }], moreTip: 'eq.moreSymbols' },
      ] },
      { id: 'eqStructures', label: 'grp.structures', items: ['fraction', 'script', 'radical', 'integral', 'largeOp', 'bracket', 'function', 'accent', 'limitLog', 'operator', 'matrix']
        .map((id) => ({ cmd: 'eq' + id[0].toUpperCase() + id.slice(1), size: 'big', menu: () => [{ type: 'custom', el: App.equations.structGallery(id) }] })) },
    ] },
    { id: 'tableTab', label: 'tab.tableLayout', contextual: (s) => !!s.inTable && !s.hf, groups: [
      { id: 'tableSel', label: 'grp.table', items: [{ cmd: 'tableSelect', size: 'big', menu: () => [it('selectCell'), it('selectCol'), it('selectRow'), it('selectTable')] }] },
      { id: 'rowsCols', label: 'grp.rowsCols', items: [
        { cmd: 'tableDelete', size: 'big', menu: () => [it('delCells'), it('delCol'), it('delRow'), it('delTable')] },
        { cmd: 'rowAbove', size: 'big' }, { type: 'col', items: [{ cmd: 'rowBelow', label: true }, { cmd: 'colLeft', label: true }, { cmd: 'colRight', label: true }] },
      ] },
      { id: 'merge', label: 'grp.merge', items: [{ cmd: 'mergeCells', size: 'big' }, { cmd: 'splitCells', size: 'big' }] },
    ] },
    { id: 'shapeTab', label: 'tab.shape', contextual: (s) => !!s.shape && !s.picture, autoSelect: true, groups: [
      { id: 'insertShapes', label: 'grp.insertShapes', items: [
        { cmd: 'shapes', size: 'big', menu: shapesMenu('draw') },
        { type: 'col', items: [{ cmd: 'changeShape', label: true, menu: shapesMenu('change') }, { cmd: 'textBox', label: true }, { cmd: 'shapeText', label: true }] },
      ] },
      { id: 'shapeStyles', label: 'grp.shapeStyles', items: [
        { cmd: 'shapeStyle', size: 'big', menu: shapeStylesMenu },
        { type: 'col', items: [{ type: 'color', cmd: 'shapeFill', palette: 'theme', noAuto: true, label: true }, { type: 'color', cmd: 'shapeOutline', palette: 'theme', noAuto: true, label: true }, { cmd: 'shapeShadow', label: true }] },
        { type: 'col', items: [{ cmd: 'shapeWeight', label: true, menu: weightMenu }, { cmd: 'shapeDash', label: true, menu: dashMenu }, { cmd: 'shapeArrows', label: true, menu: arrowsMenu }] },
      ] },
      { id: 'shapeText', label: 'grp.text', items: [{ cmd: 'shapeVAlign', size: 'big', menu: valignMenu }] },
      { id: 'arrange', label: 'grp.arrange', items: [
        { cmd: 'shapeWrap', size: 'big', menu: wrapMenu },
        { cmd: 'bringForward', size: 'big', split: true, menu: () => [it('bringForward'), it('bringFront'), it('bringFrontText')] },
        { cmd: 'sendBackward', size: 'big', split: true, menu: () => [it('sendBackward'), it('sendBack'), it('sendBehindText')] },
        { type: 'col', items: [{ cmd: 'shapeAlign', label: true, menu: alignObjMenu }, { cmd: 'shapeRotate', label: true, menu: () => [it('rotateRight'), it('rotateLeft'), { type: 'sep' }, it('flipV'), it('flipH')] }, { cmd: 'deleteShape', label: true }] },
      ] },
      { id: 'size', label: 'grp.size', items: [{ type: 'col', items: [{ type: 'spin', cmd: 'shapeHeight', step: 'len' }, { type: 'spin', cmd: 'shapeWidth', step: 'len' }] }] },
    ] },
    { id: 'pictureTab', label: 'tab.picture', contextual: (s) => !!s.picture || !!s.image, autoSelect: true, groups: [
      { id: 'adjust', label: 'grp.adjust', items: [
        { cmd: 'picCorrections', size: 'big', menu: panel(() => App.pictures.correctionsPanel()) },
        { cmd: 'picColor', size: 'big', menu: panel(() => App.pictures.colorPanel()) },
        { cmd: 'picTransparency', size: 'big', menu: panel(() => App.pictures.transparencyPanel()) },
        { type: 'col', items: [{ cmd: 'picChange', label: true }, { cmd: 'imgReset', label: true }] },
      ] },
      { id: 'picStyles', label: 'grp.picStyles', items: [
        { cmd: 'picStyle', size: 'big', menu: panel(() => App.pictures.stylesPanel()) },
        { type: 'col', items: [{ type: 'color', cmd: 'picBorder', palette: 'theme', noAuto: true, label: true }, { cmd: 'picEffects', label: true, menu: picEffectsMenu }, { cmd: 'shapeWeight', label: true, menu: weightMenu }] },
      ] },
      { id: 'access', label: 'grp.accessibility', items: [{ cmd: 'picAltText', size: 'big' }] },
      { id: 'arrange', label: 'grp.arrange', items: [
        { cmd: 'objPosition', size: 'big', menu: panel(() => App.pictures.positionPanel()) },
        { cmd: 'shapeWrap', size: 'big', menu: wrapMenu },
        { cmd: 'bringForward', size: 'big', split: true, menu: () => [it('bringForward'), it('bringFront'), it('bringFrontText')] },
        { cmd: 'sendBackward', size: 'big', split: true, menu: () => [it('sendBackward'), it('sendBack'), it('sendBehindText')] },
        { type: 'col', items: [{ cmd: 'shapeAlign', label: true, menu: alignObjMenu }, { cmd: 'shapeRotate', label: true, menu: () => [it('rotateRight'), it('rotateLeft'), { type: 'sep' }, it('flipV'), it('flipH')] }, { cmd: 'imgDelete', label: true }] },
      ] },
      { id: 'size', label: 'grp.size', items: [{ cmd: 'picCrop', size: 'big' }, { type: 'col', items: [{ type: 'spin', cmd: 'shapeHeight', step: 'len' }, { type: 'spin', cmd: 'shapeWidth', step: 'len' }] }] },
    ] },
  ];

  /** Word's mini toolbar over the right-click menu on text (ui/mini-toolbar.ts), with Word's buttons in Word's order. */
  export const miniToolbarSpec = [
    { type: 'combo', cmd: 'fontName', width: 92, options: fontOptions },
    { type: 'combo', cmd: 'fontSize', width: 30, options: () => App.format.SIZES.map((v) => ({ value: v })) },
    { cmd: 'bold' }, { cmd: 'italic' }, { cmd: 'underline' },
    { type: 'color', cmd: 'fontColor', palette: 'theme' }, { type: 'color', cmd: 'highlight', palette: 'highlight' },
    { cmd: 'formatPainter', desc: 'tip.formatPainterSticky' }, { type: 'sep' },
    { cmd: 'bullets', split: true, menu: bulletMenu }, { type: 'sep' },
    { cmd: 'style', menu: styleMenu }, { type: 'sep' },
    { cmd: 'newComment' },
  ];
}

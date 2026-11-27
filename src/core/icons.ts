/* Qalam — SVG icon set (20x20 grid, stroke based, uses currentColor).
 * Classes inside icons: f = filled, a = accent stroke, af = accent fill, w = background fill,
 * at = accent text, rd = red stroke, rt = red text, pf = pink fill.
 * Add an icon: App.icons.myIcon = '<path d="..."/>'  then use icon: 'myIcon'. */
namespace App {
  const serif = 'font-family="Georgia, \'Times New Roman\', serif"';
  const sans = 'font-family="Arial, Helvetica, sans-serif"';
  const T = (x, y, size, txt, extra) => `<text x="${x}" y="${y}" font-size="${size}" ${extra || sans}>${txt}</text>`;
  const page = '<path d="M5 2.5h7l3.5 3.5v11.5H5z"/><path d="M12 2.5V6h3.5"/>';
  const PAGE2 = '<path class="w" d="M6 1.5h7l3.5 3.5v11.5H6z"/><path d="M13 1.5V5h3.5"/>';
  const GRID3 = '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><path d="M2.5 7.8h15M2.5 12.2h15M7.5 3.5v13M12.5 3.5v13"/>';
  const BUBBLE = '<path d="M5 3.5h10a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9.5L6 16.5v-3H5A1.5 1.5 0 0 1 3.5 12V5A1.5 1.5 0 0 1 5 3.5z"/>';

  const I = {
    paste: '<rect x="3.5" y="3.5" width="11" height="14" rx="1.5"/><path d="M6.5 3.5v-1h5v1"/><rect class="w a" x="8.5" y="7.5" width="8" height="10" rx="1"/><path class="a" d="M10.5 10.5h4M10.5 12.5h4M10.5 14.5h2.5"/>',
    cut: '<circle cx="6" cy="15" r="2.3"/><circle cx="14" cy="15" r="2.3"/><path d="M7.6 13.3L14.5 3M12.4 13.3L5.5 3"/>',
    copy: '<rect x="7" y="6.5" width="9.5" height="11" rx="1.5"/><path d="M4 13.5v-9A1.5 1.5 0 0 1 5.5 3H12"/>',
    brush: '<rect x="3" y="2.5" width="11" height="5" rx="1"/><path d="M14 5h2v4.5H9.5V12"/><rect class="a" x="8" y="12" width="3" height="5.5" rx="1"/>',
    undo: '<path d="M7.5 4.5L4 8l3.5 3.5"/><path d="M4 8h8a4 4 0 0 1 0 8H8.5"/>',
    redo: '<path d="M12.5 4.5L16 8l-3.5 3.5"/><path d="M16 8H8a4 4 0 0 0 0 8h3.5"/>',
    save: '<path d="M4 3.5h9.5l2.5 2.5v10.5H4z"/><path d="M7 3.5v4h5.5v-4"/><rect x="6.5" y="11" width="7" height="5.5"/>',
    growFont: '<path d="M2.5 16.5L7 4h1l4.5 12.5M4.5 12h6"/><path class="f" d="M13.5 8.5L16 5l2.5 3.5z"/>',
    shrinkFont: '<path d="M2.5 16.5L7 4h1l4.5 12.5M4.5 12h6"/><path class="f" d="M13.5 5h5L16 8.5z"/>',
    changeCase: T(1.5, 15, 11.5, 'Aa', sans + ' font-weight="600"'),
    clearFormat: '<path d="M3 16L7 4.5h1L11 12M4.6 12h4.8"/><path class="pf" d="M12 13.5l3.2-3.2 3 3-3.2 3.2H13.5z"/>',
    highlight: '<path d="M11.5 3.5l5 5-6.5 6.5H5.5v-4.5z"/><path d="M9 6l5 5"/>',
    fontColor: '<path d="M5 14.5L9.5 3h1L15 14.5M6.8 10.5h6.4"/>',
    bullets: '<circle class="f" cx="4" cy="5" r="1.4"/><circle class="f" cx="4" cy="10" r="1.4"/><circle class="f" cx="4" cy="15" r="1.4"/><path d="M8 5h9M8 10h9M8 15h9"/>',
    numbering: T(1.6, 7, 5.5, '1', sans + ' font-weight="700"') + T(1.6, 12, 5.5, '2', sans + ' font-weight="700"') + T(1.6, 17, 5.5, '3', sans + ' font-weight="700"') + '<path d="M8 5h9M8 10h9M8 15h9"/>',
    indentDec: '<path d="M3 3.5h14M9 7.5h8M9 11.5h8M3 15.5h14"/><path class="a" d="M6 7L3.5 9.5 6 12"/>',
    indentInc: '<path d="M3 3.5h14M9 7.5h8M9 11.5h8M3 15.5h14"/><path class="a" d="M3.5 7L6 9.5 3.5 12"/>',
    sort: T(1, 8.5, 7, 'A', sans + ' font-weight="700"') + T(1, 17.5, 7, 'Z', sans + ' font-weight="700"') + '<path d="M14 3.5v12M11 12.5l3 3 3-3"/>',
    pilcrow: '<path d="M15.5 3.5H8a3.5 3.5 0 0 0 0 7h1M9 3.5v13M12.5 3.5v13"/>',
    alignLeft: '<path d="M3 4h14M3 8h9M3 12h14M3 16h9"/>',
    alignCenter: '<path d="M3 4h14M5.5 8h9M3 12h14M5.5 16h9"/>',
    alignRight: '<path d="M3 4h14M8 8h9M3 12h14M8 16h9"/>',
    justify: '<path d="M3 4h14M3 8h14M3 12h14M3 16h14"/>',
    rtl: '<path d="M13.5 2.5H9a2.5 2.5 0 0 0 0 5h1M10 2.5v8M12 2.5v8"/><path class="a" d="M16.5 14.5h-12M7 12l-2.5 2.5L7 17"/>',
    ltr: '<path d="M13.5 2.5H9a2.5 2.5 0 0 0 0 5h1M10 2.5v8M12 2.5v8"/><path class="a" d="M3.5 14.5h12M13 12l2.5 2.5L13 17"/>',
    lineSpacing: '<path d="M9 4h8M9 8h8M9 12h8M9 16h8"/><path class="a" d="M4.5 3v14M2.5 5l2-2 2 2M2.5 15l2 2 2-2"/>',
    shading: '<path d="M8.5 3l6.5 6.5-5.5 5.5L4 8.5z"/><path d="M4 8.5h11"/><path class="af" d="M16.5 12s-1.5 1.8-1.5 2.8a1.5 1.5 0 0 0 3 0c0-1-1.5-2.8-1.5-2.8z"/>',
    palette: '<path d="M10 2.5a7.5 7.5 0 0 0 0 15c.7 0 1.25-.55 1.25-1.25 0-.33-.13-.62-.33-.84-.2-.22-.32-.51-.32-.83 0-.69.56-1.25 1.25-1.25h1.48c2.3 0 4.17-1.87 4.17-4.17C17.5 5.48 14.14 2.5 10 2.5z"/>'
      + '<circle cx="5.9" cy="9.6" r="1.15" fill="#e5484d" stroke="none"/><circle cx="8.1" cy="6.2" r="1.15" fill="#f5a623" stroke="none"/><circle cx="12" cy="6.2" r="1.15" fill="#3b82f6" stroke="none"/><circle cx="14.3" cy="9.4" r="1.15" fill="#30a46c" stroke="none"/>',
    borders: '<rect x="3" y="3" width="14" height="14" stroke-dasharray="1.6 1.8"/><path stroke-width="2.2" d="M2.5 17h15"/>',
    find: '<circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3L17 17"/>',
    replace: T(1, 8, 7.5, 'ab', sans + ' font-weight="600"') + T(9, 17.5, 7.5, 'ac', sans + ' font-weight="600"') + '<path class="a" d="M4 10.5V14h3.5M6 12.5L7.5 14 6 15.5"/>',
    select: '<path d="M5 2.5v13l3.3-3.2 2.4 5 2.2-1-2.4-5H15z"/>',
    pageBreak: '<path d="M5 2v5.5h10V2M5 18v-5.5h10V18"/><path class="a" stroke-dasharray="2 2" d="M2 10h16"/>',
    blankPage: page,
    table: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><rect class="af" x="3" y="4" width="14" height="3.5" opacity=".35"/><path d="M2.5 7.5h15M2.5 12h15M7.5 3.5v13M12.5 3.5v13"/>',
    picture: '<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M2.5 14l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/><circle class="a" cx="13" cy="7.5" r="1.5"/>',
    link: '<path d="M8.5 11.5a3 3 0 0 0 4.24 0l2.6-2.6a3 3 0 0 0-4.24-4.24l-1.1 1.1"/><path d="M11.5 8.5a3 3 0 0 0-4.24 0l-2.6 2.6a3 3 0 0 0 4.24 4.24l1.1-1.1"/>',
    header: '<rect x="4" y="2.5" width="12" height="15" rx="1"/><rect class="af" x="5.5" y="4" width="9" height="3" rx=".5"/><path d="M6.5 10h7M6.5 12.5h7M6.5 15h4"/>',
    footer: '<rect x="4" y="2.5" width="12" height="15" rx="1"/><path d="M6.5 5h7M6.5 7.5h7M6.5 10h4"/><rect class="af" x="5.5" y="13" width="9" height="3" rx=".5"/>',
    pageNumber: '<rect x="4" y="2.5" width="12" height="15" rx="1"/><path d="M6.5 5h7M6.5 7.5h7"/>' + T(7.3, 16, 6.5, '#', 'class="at" ' + sans + ' font-weight="700"'),
    date: '<rect x="3" y="4.5" width="14" height="12.5" rx="1.5"/><path d="M3 8.5h14M7 3v3M13 3v3"/><path class="af" d="M6 11h2v2H6zM9 11h2v2H9zM12 11h2v2h-2zM6 14h2v2H6zM9 14h2v2H9z"/>',
    symbol: T(3.6, 16, 14, 'Ω', serif),
    // a letter with a fatha above it (accent) / the same with the fatha struck out
    tashkeel: T(4.5, 17, 13, '\u0628', 'font-family="Geeza Pro, Arial, sans-serif"') + '<path class="a" d="M7 5.5l6-2"/>',
    removeTashkeel: T(4.5, 17, 13, '\u0628', 'font-family="Geeza Pro, Arial, sans-serif"') + '<path class="a" d="M7 5.5l6-2"/><path class="rd" d="M5.5 2l9 7"/>',
    hr: '<path d="M3 5h14M3 15h14" opacity=".35"/><path class="a" stroke-width="2.2" d="M2.5 10h15"/>',
    margins: '<rect x="3.5" y="2" width="13" height="16" rx="1"/><rect class="a" x="6" y="4.5" width="8" height="11" stroke-dasharray="1.5 1.5"/>',
    orientation: '<rect x="3" y="2" width="9" height="12.5" rx="1"/><rect class="w a" x="7.5" y="9" width="10" height="7.5" rx="1"/>',
    pageSize: '<rect x="2.5" y="5.5" width="8" height="11" rx=".8"/><rect class="w a" x="7.5" y="2.5" width="10" height="14" rx=".8"/>',
    spell: T(1.5, 9, 7, 'ABC', sans + ' font-weight="700"') + '<path class="a" stroke-width="1.8" d="M6 13.5l2.5 2.5 5.5-5.5"/>',
    wordCount: T(2, 8.5, 6.5, 'ABC', sans + ' font-weight="700"') + T(3, 17, 6.5, '123', sans + ' font-weight="700"'),
    readAloud: '<path d="M3 7.5h3l4-3.5v12l-4-3.5H3z"/><path class="a" d="M13 7a4 4 0 0 1 0 6M15.3 4.7a7.3 7.3 0 0 1 0 10.6"/>',
    printLayout: '<rect x="4.5" y="2.5" width="11" height="15" rx="1"/><path d="M7 6h6M7 8.5h6M7 11h6M7 13.5h4"/>',
    webLayout: '<circle cx="10" cy="10" r="7"/><ellipse cx="10" cy="10" rx="3" ry="7"/><path d="M3 10h14"/>',
    focus: '<path d="M3 7.5V3h4.5M12.5 3H17v4.5M17 12.5V17h-4.5M7.5 17H3v-4.5"/>',
    // columns (Layout tab)
    cols1: '<rect x="4" y="2.5" width="12" height="15" rx="1"/><path d="M6.5 5.5h7M6.5 8h7M6.5 10.5h7M6.5 13h7M6.5 15.5h4"/>',
    cols2: '<rect x="2.5" y="2.5" width="15" height="15" rx="1"/><path d="M4.8 5.5h4.4M4.8 8h4.4M4.8 10.5h4.4M4.8 13h4.4M10.8 5.5h4.4M10.8 8h4.4M10.8 10.5h4.4M10.8 13h2.5"/><path class="a" d="M10 4v12"/>',
    cols3: '<rect x="2" y="2.5" width="16" height="15" rx="1"/><path d="M3.8 5.5h3M3.8 8h3M3.8 10.5h3M3.8 13h3M8.5 5.5h3M8.5 8h3M8.5 10.5h3M8.5 13h3M13.2 5.5h3M13.2 8h3M13.2 10.5h2"/><path class="a" d="M7.6 4v12M12.3 4v12"/>',
    colBreak: '<path d="M3 3.5h5.5M3 6.5h5.5M3 9.5h5.5M11.5 10.5h5.5M11.5 13.5h5.5M11.5 16.5h5.5"/><path class="a" d="M7 12.5h3.5v-7.5M9 7l1.5-2 1.5 2"/>',
    // table of contents (References tab)
    toc: '<path d="M2.5 4.5h7M2.5 9h6M4.5 13.5h5M4.5 17.5h4"/><path class="a" stroke-dasharray="1 1.8" d="M10.5 4.5h4M9.5 9h5M10.5 13.5h4M9.5 17.5h5"/><path d="M16 4.5h1.5M16 9h1.5M16 13.5h1.5M16 17.5h1.5"/>',
    tocAddText: '<path d="M3 5h8.5M3 9h8.5M3 13h5"/><path class="a" stroke-width="1.7" d="M14.5 11v7M11 14.5h7"/>',
    tocUpdate: '<path d="M3 4.5h9M3 8.5h6M3 12.5h4.5"/><path class="a" d="M17.4 13.4a3.6 3.6 0 1 1-1.1-2.7"/><path class="a" d="M16.6 8.6v2.3h-2.3"/>',
    // section breaks (Layout › Breaks) and the Header & Footer tab
    sectNext: '<rect x="4" y="2" width="12" height="5.5" rx=".8"/><rect x="4" y="12.5" width="12" height="5.5" rx=".8"/><path class="a" stroke-dasharray="1.6 1.2" d="M1.5 9.3h17M1.5 10.7h17"/>',
    sectCont: '<path d="M4 3.5h12M4 6h12"/><path class="a" stroke-dasharray="1.6 1.2" d="M1.5 9.3h17M1.5 10.7h17"/><path d="M4 14h12M4 16.5h8"/>',
    sectEven: '<path d="M4 3h12M4 5.5h8"/><path class="a" stroke-dasharray="1.6 1.2" d="M1.5 8.3h17M1.5 9.7h17"/><rect x="5.5" y="12" width="9" height="7" rx=".8"/>' + T(8.3, 17.6, 5.5, '2', 'class="at" ' + sans),
    sectOdd: '<path d="M4 3h12M4 5.5h8"/><path class="a" stroke-dasharray="1.6 1.2" d="M1.5 8.3h17M1.5 9.7h17"/><rect x="5.5" y="12" width="9" height="7" rx=".8"/>' + T(8.4, 17.6, 5.5, '1', 'class="at" ' + sans),
    hfLink: '<path d="M8.4 11.6l3.2-3.2"/><path class="a" d="M7 9.6l-1.7 1.7a2.5 2.5 0 0 0 3.5 3.5l1.7-1.7M13 10.4l1.7-1.7a2.5 2.5 0 0 0-3.5-3.5L9.5 6.9"/>',
    hfPrev: '<rect x="3" y="11.5" width="14" height="5.5" rx=".8"/><path class="a" d="M10 9.2V3M7.4 5.6L10 3l2.6 2.6"/>',
    hfNext: '<rect x="3" y="3" width="14" height="5.5" rx=".8"/><path class="a" d="M10 10.8V17M7.4 14.4L10 17l2.6-2.6"/>',
    // captions (References tab)
    caption: '<rect x="3" y="2.5" width="14" height="9.5" rx="1"/><path d="M5 10l2.8-3 2.3 2.3 1.6-1.5 2.6 2.2"/><circle cx="13.2" cy="5.4" r="1"/><path class="a" d="M4 15h12M6 17.8h8"/>',
    tableOfFigures: '<rect x="2.5" y="2.5" width="5" height="4" rx=".6"/><rect x="2.5" y="11.5" width="5" height="4" rx=".6"/><path d="M9.5 4h8M9.5 13h8"/><path class="a" stroke-dasharray="1 1.8" d="M9.5 6.6h6M9.5 15.6h6"/>',
    crossRef: '<path d="M2.5 3.5h8M2.5 6.5h5.5M9.5 13.5h8M9.5 16.5h5.5"/><path class="a" d="M4.5 9.5v3.2c0 .9.7 1.6 1.6 1.6H7.6M6.2 12.7l1.6 1.6-1.6 1.6"/>',
    // footnotes and endnotes (References tab)
    footnote: T(2, 9.5, 9, 'ab', sans) + T(12.4, 6.5, 6.5, '1', 'class="at" ' + sans) + '<path d="M3 13h5"/><path class="a" d="M3 15.8h14M3 18.3h9"/>',
    endnote: T(2, 9.5, 9, 'ab', sans) + T(13, 6.5, 6.5, 'i', 'class="at" ' + sans) + '<path d="M3 12.8h14"/><path class="a" d="M3 15.6h5"/><path d="M3 18.3h11"/>',
    nextFootnote: T(1.5, 9, 8.5, 'ab', sans) + T(11.2, 6, 6, '1', 'class="at" ' + sans) + '<path class="a" stroke-width="1.6" d="M15.5 9v7.5M12.6 13.8l2.9 2.9 2.9-2.9"/><path d="M2.5 13.5h6.5M2.5 16.5h6.5"/>',
    showNotes: '<path d="M3 4h14M3 7h14M3 10h9"/><path class="a" d="M3 13.6h5"/>' + T(3, 18.8, 6.5, '1', 'class="at" ' + sans) + '<path d="M7.5 17h9.5"/>',
    ruler: '<rect x="1.5" y="6.5" width="17" height="7" rx="1"/><path d="M4.5 6.5V9M7.5 6.5V10M10.5 6.5V9M13.5 6.5V10M16.5 6.5V9"/>',
    navPane: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><path d="M8 3.5v13"/><path class="a" d="M4.5 6.5H6M4.5 9H6M4.5 11.5H6"/>',
    zoom: '<circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3L17 17M6.5 8.5h4M8.5 6.5v4"/>',
    zoomOut: '<circle cx="8.5" cy="8.5" r="5"/><path d="M12.3 12.3L17 17M6.5 8.5h4"/>',
    zoom100: '<rect x="2.5" y="3" width="15" height="14" rx="2"/>' + T(4, 12.6, 6.2, '100', sans + ' font-weight="700"'),
    onePage: '<rect x="2" y="2" width="16" height="16" rx="1.5" opacity=".4"/><rect x="6.5" y="4" width="7" height="12" rx=".8"/>',
    pageWidth: '<rect x="4" y="2.5" width="12" height="15" rx="1"/><path class="a" d="M2 10h16M4 8l-2 2 2 2M16 8l2 2-2 2"/>',
    moon: '<path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z"/>',
    glass: '<path d="M10 2.5c3.1 3.7 5 6.5 5 9.1a5 5 0 0 1-10 0c0-2.6 1.9-5.4 5-9.1z"/><path class="a" d="M7.4 11.9a2.7 2.7 0 0 0 2.3 2.6"/>',
    sun: '<circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/>',
    globe: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2 3.2 4.3 3.2 7s-1 5-3.2 7c-2.2-2-3.2-4.3-3.2-7s1-5 3.2-7z"/>',
    keyboard: '<rect x="1.5" y="5" width="17" height="10" rx="1.5"/><path d="M4.5 8h1M7.5 8h1M10.5 8h1M13.5 8h1M4.5 11h1M14.5 11h1M7.5 11.5h5"/>',
    feedback: '<path d="M4 4h12a1.5 1.5 0 0 1 1.5 1.5V13a1.5 1.5 0 0 1-1.5 1.5H9.5L6 17.5v-3H4A1.5 1.5 0 0 1 2.5 13V5.5A1.5 1.5 0 0 1 4 4z"/><path class="a" d="M7.2 10.2a3.2 3.2 0 0 0 5.6 0M7.7 7.3v.5M12.3 7.3v.5"/>', // Help › Feedback
    info: '<circle cx="10" cy="10" r="7.5"/><path d="M10 9v5"/><circle class="f" cx="10" cy="6.3" r="1"/>',
    help: '<circle cx="10" cy="10" r="7.5"/><path d="M7.8 7.8a2.3 2.3 0 1 1 3.2 2.1c-.7.3-1 .8-1 1.5v.4"/><circle class="f" cx="10" cy="14.3" r="1"/>',
    newDoc: page + '<path class="a" d="M10 9v6M7 12h6"/>',
    open: '<path d="M2.5 5.5a1 1 0 0 1 1-1h4l1.5 2h7.5a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z"/>',
    print: '<rect x="5" y="2.5" width="10" height="4.5"/><rect x="2.5" y="7" width="15" height="7" rx="1.2"/><rect class="w" x="5.5" y="11" width="9" height="6.5"/><path d="M7.5 13.5h5M7.5 15.5H11"/>',
    export: '<path d="M5 2.5h7l3.5 3.5v4M5 2.5v15h6"/><path d="M12 2.5V6h3.5"/><path class="a" d="M13 14.5h5M16 12.5l2 2-2 2"/>',
    pdf: page + T(5.6, 14.5, 5, 'PDF', 'class="rt" ' + sans + ' font-weight="800"'),
    docx: page + T(5.2, 14.5, 4.4, 'DOCX', 'class="at" ' + sans + ' font-weight="800"'),
    html: page + T(5.4, 14.6, 5.5, '&lt;/&gt;', 'class="at" ' + sans + ' font-weight="800"'),
    txt: page + '<path d="M7.5 9.5h5M7.5 11.5h5M7.5 13.5h3.5"/>',
    gear: '<circle cx="10" cy="10" r="2.6"/><circle cx="10" cy="10" r="5.3"/><path d="M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6"/>',
    back: '<circle cx="10" cy="10" r="7.5"/><path d="M11.5 6.5L8 10l3.5 3.5"/>',
    close: '<path d="M5 5l10 10M15 5L5 15"/>',
    check: '<path d="M4 10.5l4 4 8-9"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    minus: '<path d="M4 10h12"/>',
    chevDown: '<path d="M6 8l4 4 4-4"/>',
    chevUp: '<path d="M6 12l4-4 4 4"/>',
    chevRight: '<path d="M8 6l4 4-4 4"/>',
    chevLeft: '<path d="M12 6l-4 4 4 4"/>',
    launcher: '<path d="M3 3h5M3 3v5M5.5 5.5L12 12M12 7.5V12H7.5"/>',
    pin: '<g transform="rotate(45 10 10)"><path d="M7 2.5h6M8 2.5v5.5l-2.5 3h9L12 8V2.5M10 11v6.5"/></g>',   // Word's pushpin (Pin the Ribbon)
    rowAbove: '<rect x="3" y="9.5" width="14" height="8" rx="1"/><path d="M3 13.5h14M10 9.5v8"/><path class="a" d="M10 2.5v5M7.5 5h5"/>',
    rowBelow: '<rect x="3" y="2.5" width="14" height="8" rx="1"/><path d="M3 6.5h14M10 2.5v8"/><path class="a" d="M10 12.5v5M7.5 15h5"/>',
    colLeft: '<rect x="9.5" y="3" width="8" height="14" rx="1"/><path d="M13.5 3v14M9.5 10h8"/><path class="a" d="M2.5 10h5M5 7.5v5"/>',
    colRight: '<rect x="2.5" y="3" width="8" height="14" rx="1"/><path d="M6.5 3v14M2.5 10h8"/><path class="a" d="M12.5 10h5M15 7.5v5"/>',
    delTable: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><path opacity=".45" d="M2.5 8h15M2.5 12.5h15M7.5 3.5v13M12.5 3.5v13"/><path class="rd" stroke-width="2" d="M7 7l6 6M13 7l-6 6"/>',
    mergeCells: '<rect x="2.5" y="4.5" width="15" height="11" rx="1"/><path class="a" d="M5 10h4M7.5 8l1.5 2-1.5 2M15 10h-4M12.5 8L11 10l1.5 2"/>',
    splitCells: '<rect x="2.5" y="4.5" width="15" height="11" rx="1"/><path d="M10 4.5v11"/><path class="a" d="M8 10H4.5M6 8l-1.5 2L6 12M12 10h3.5M14 8l1.5 2-1.5 2"/>',
    borderAll: '<rect x="3" y="3" width="14" height="14"/><path d="M3 10h14M10 3v14"/>',
    borderNone: '<g opacity=".6" stroke-dasharray="1.5 1.8"><rect x="3" y="3" width="14" height="14"/><path d="M3 10h14M10 3v14"/></g>',
    headerRow: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><rect class="af" x="3" y="4" width="14" height="4"/><path d="M2.5 8h15M2.5 12.5h15M7.5 8v8.5M12.5 8v8.5"/>',
    tableStyles: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><rect class="af" x="3" y="4" width="14" height="3.6"/><rect class="af" x="3" y="10.8" width="14" height="2.9" opacity=".4"/><path d="M2.5 7.6h15M2.5 10.8h15M2.5 13.7h15"/>',
    galMore: '<path d="M6 6.5h8"/><path d="M6.5 10l3.5 3.5 3.5-3.5"/>', // a gallery's More button
    // Table › Select (the part that gets selected is tinted) and Delete Cells
    selCell: '<rect class="af" x="7.5" y="7.8" width="5" height="4.4" opacity=".6"/>' + GRID3,
    selCol: '<rect class="af" x="7.5" y="3.5" width="5" height="13" opacity=".6"/>' + GRID3,
    selRow: '<rect class="af" x="2.5" y="7.8" width="15" height="4.4" opacity=".6"/>' + GRID3,
    selTable: '<rect class="af" x="2.5" y="3.5" width="15" height="13" rx="1" opacity=".45"/>' + GRID3,
    tableSelect: '<rect x="2.5" y="2.5" width="11" height="10" rx="1"/><path d="M2.5 5.8h11M2.5 9.2h11M6.2 2.5v10M9.8 2.5v10"/><path class="w" transform="translate(7.5 7.5) scale(.6)" stroke-width="2.2" d="M5 2.5v13l3.3-3.2 2.4 5 2.2-1-2.4-5H15z"/>',
    delCells: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><path d="M2.5 10h15M10 3.5v13"/><path class="rd" stroke-width="1.8" d="M12 11.6l3.5 3.3M15.5 11.6L12 14.9"/>',
    imgReset: '<path d="M4 10a6 6 0 1 0 2-4.5"/><path d="M4 3.5V6h2.5"/>',
    imgBorder: '<rect x="3" y="3" width="14" height="14" rx="1" stroke-width="2"/><path opacity=".6" d="M3 13l4-4 3 3 2-2 5 5"/>',
    trash: '<path d="M3.5 5.5h13M8 5.5v-2h4v2M5.5 5.5l.8 11h7.4l.8-11"/>',
    pen: '<path d="M13.5 3.5l3 3L7 16H4v-3z"/>',
    install: '<rect x="2.5" y="4" width="15" height="10" rx="1.5"/><path d="M7.5 17h5M10 14v3"/><path class="a" d="M10 6v5M7.8 9l2.2 2.2L12.2 9"/>',
    // Draw tab (the bar under a pen is drawn in that pen's colour: --ink-p / --ink-c / --ink-h)
    lasso: '<path d="M10 3.2c4.3 0 7.3 1.9 7.3 4.4s-3 4.4-7.3 4.4-7.3-1.9-7.3-4.4S5.7 3.2 10 3.2z" stroke-dasharray="2.2 1.7"/><path d="M6.2 11.3c-.9 1.1-.8 2.6.5 3.1 1.3.5 1.5 1.8.6 3.1"/>',
    eraser: '<path class="pf" d="M7.4 7.6l5 5-2.6 2.8H6.2l-2.7-2.7a1.5 1.5 0 0 1 0-2.1z"/><path d="M11.4 3.6a1.5 1.5 0 0 1 2.1 0l3 3a1.5 1.5 0 0 1 0 2.1L9.8 15.4H6.2l-2.7-2.7a1.5 1.5 0 0 1 0-2.1zM7.4 7.6l5 5M9.8 15.4H17"/>',
    inkPen: '<path d="M13.6 2.9l3.5 3.5-8.2 8.2-4.6 1.1 1.1-4.6z"/><path d="M11.9 4.6l3.5 3.5M5.4 11.1l3.5 3.5"/><rect class="ikp" x="2.5" y="17" width="15" height="2.2" rx=".6"/>',
    inkPencil: '<path d="M13.8 2.8l3.4 3.4-8.4 8.4-4.4 1 1-4.4z"/><path d="M12.1 4.5l3.4 3.4M5.4 11.2c.9.1 1.6.6 2 1.4.4.8 1 1.2 1.4 1.4"/><path class="f" d="M4.4 15.6l.4-1.9 1.5 1.5z"/><rect class="ikc" x="2.5" y="17" width="15" height="2.2" rx=".6"/>',
    inkHighlighter: '<path d="M13 2.5l4.5 4.5-6.3 6.3-4.5-4.5z"/><path d="M6.7 8.8L5 13.2l1.8 1.8 4.4-1.7M5 13.2l-1.5 1.5 1.8 1.8L6.8 15"/><rect class="ikh" x="2.5" y="17" width="15" height="2.2" rx=".6"/>',
    inkToShape: '<path d="M3.2 7.7c-.4-2.6 2.2-4.6 4.4-3.6 2.1 1 1.6 4.3-.8 5-1.7.5-3.4.2-3.6-1.4z"/><path class="a" d="M9.3 9.3l2.1 2.1M11.4 9.6v1.8H9.6"/><rect x="11.8" y="11.8" width="5.7" height="5.7" rx=".5"/>',
    inkReplay: '<circle cx="10" cy="10" r="7.5"/><path class="af" d="M8.3 6.6v6.8l5.3-3.4z"/>',
    closeBox: '<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path class="rd" d="M7 7l6 6M13 7l-6 6"/>',
    home: '<path d="M3 9.5L10 3l7 6.5M5 8v8.5h4v-5h2v5h4V8"/>',
    stop: '<rect class="f" x="5" y="5" width="10" height="10" rx="1.5"/>',
    expand: '<path d="M3 8V3h5M17 12v5h-5M3 3l6 6M17 17l-6-6"/>',
    style: T(2, 15, 13, 'Aa', serif + ' font-weight="600"'),
    // review: comments & track changes
    commentAdd: BUBBLE + '<path class="a" stroke-width="1.6" d="M10 5.9v5.2M7.4 8.5h5.2"/>',
    commentDel: BUBBLE + '<path class="rd" stroke-width="1.6" d="M8 6.5l4 4M12 6.5l-4 4"/>',
    commentPrev: BUBBLE + '<path class="a" stroke-width="1.8" d="M11.2 6L8.7 8.5l2.5 2.5"/>',
    commentNext: BUBBLE + '<path class="a" stroke-width="1.8" d="M8.8 6l2.5 2.5L8.8 11"/>',
    commentShow: BUBBLE + '<path class="a" d="M6.5 7h7M6.5 10h4.5"/>',
    track: page + '<path d="M7.5 9.5h5M7.5 12h3"/><path class="w a" d="M11.2 17.6l.7-2.7 5.1-5.1 2 2-5.1 5.1z"/>',
    markup: page + '<path class="rd" d="M7.5 9.5h5"/><path class="a" d="M7.5 12.5h5"/><path d="M7.5 15h3"/>',
    accept: page + '<path class="gr" stroke-width="2" d="M7.5 12.2l2 2 4-4.6"/>',
    acceptAll: '<path d="M3 5.5v12.5h9.5"/>' + PAGE2 + '<path class="gr" stroke-width="2" d="M8.5 11.2l2 2 4-4.6"/>',
    reject: page + '<path class="rd" stroke-width="2" d="M8 9.5l4.5 4.5M12.5 9.5L8 14"/>',
    rejectAll: '<path d="M3 5.5v12.5h9.5"/>' + PAGE2 + '<path class="rd" stroke-width="2" d="M9 8.5l4.5 4.5M13.5 8.5L9 13"/>',
    changePrev: page + '<path class="a" stroke-width="1.8" d="M11.5 8.7L9 11.2l2.5 2.5"/>',
    changeNext: page + '<path class="a" stroke-width="1.8" d="M9 8.7l2.5 2.5L9 13.7"/>',
    user: '<circle cx="10" cy="7" r="3.2"/><path d="M4 17c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2"/>',
    more: '<circle class="f" cx="4.5" cy="10" r="1.4"/><circle class="f" cx="10" cy="10" r="1.4"/><circle class="f" cx="15.5" cy="10" r="1.4"/>',
    send: '<path d="M3 9.6L17 3.5l-4.2 13.2-3.1-5.4z"/><path d="M9.7 11.3L17 3.5"/>',
    reopen: '<path d="M4 10a6 6 0 1 0 2-4.5"/><path d="M4 3.5V6h2.5"/>',
    // shapes
    shapes: '<rect x="2.5" y="9.5" width="7.5" height="7.5"/><circle class="a" cx="12.8" cy="6.6" r="4"/><path d="M14 11.2l3.6 6.1h-7.2z"/>',
    textBox: '<rect x="2.5" y="3" width="15" height="14" rx="0.5"/>' + T(10, 14.3, 10, 'A', sans + ' font-weight="700" text-anchor="middle"'),
    changeShape: '<rect x="2.5" y="2.5" width="9" height="9"/><circle cx="12.5" cy="12.5" r="4.5" opacity=".55"/><path class="a" d="M8 17.5l.4-2 5.4-5.4 1.6 1.6-5.4 5.4z"/>',
    editText: T(8, 15, 13, 'A', sans + ' font-weight="600" text-anchor="middle"') + '<path class="a" d="M15.5 3.5v13M14 3.5h3M14 16.5h3"/>',
    quickStyles: '<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path class="af" d="M2.5 11h15v4.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2z"/>',
    lineWeight: '<path d="M3 4.5h14" stroke-width="1"/><path d="M3 9.5h14" stroke-width="2"/><path d="M3 15h14" stroke-width="3.4"/>',
    effects: '<path class="af" opacity=".45" d="M6.5 6.5h11v11h-11z"/><rect class="w" x="2.5" y="2.5" width="11" height="11"/>',
    valign: '<path d="M3 3.5h14M3 16.5h14"/><path class="a" d="M10 6.5v7M7.8 8.7L10 6.5l2.2 2.2M7.8 11.3L10 13.5l2.2-2.2"/>',
    wrapText: '<rect class="af" x="7" y="7" width="6" height="6"/><path d="M2.5 3.8h15M2.5 7.5h2.8M2.5 10h2.8M2.5 12.5h2.8M14.7 7.5h2.8M14.7 10h2.8M14.7 12.5h2.8M2.5 16.2h15"/>',
    bringForward: '<rect x="7.5" y="7.5" width="10" height="10"/><rect class="af" x="2.5" y="2.5" width="10" height="10"/>',
    sendBackward: '<rect class="af" x="2.5" y="2.5" width="10" height="10"/><rect class="w" x="7.5" y="7.5" width="10" height="10"/>',
    alignObj: '<path d="M3 2.5v15"/><rect class="af" x="5" y="4.5" width="11" height="4"/><rect x="5" y="11.5" width="7" height="4"/>',
    rotate: '<path d="M15.6 10.5a5.6 5.6 0 1 1-1.8-4.4"/><path d="M14.6 2.8v3.6H11"/>',
    // text wrapping (Layout Options) and pictures
    wrapInline: '<path d="M2.5 4h15M2.5 8h15M2.5 16.5h4.5M13 16.5h4.5"/><rect class="af" x="7.5" y="11" width="5" height="6"/>',
    wrapSquare: '<rect class="af" x="3" y="6" width="6.5" height="7.5"/><path d="M2.5 3.5h15M11.5 7h6M11.5 10h6M11.5 13h6M2.5 16.5h15"/>',
    wrapTight: '<circle class="af" cx="6.5" cy="10" r="3.6"/><path d="M2.5 3.5h15M10.6 7h6.9M11.6 10h5.9M10.6 13h6.9M2.5 16.5h15"/>',
    wrapThrough: '<path class="af" d="M3 13.8l3.6-7.6 3.6 7.6z"/><path d="M2.5 3.5h15M8.2 9h9.3M10 12.2h7.5M2.5 16.5h15"/>',
    wrapTopBottom: '<path d="M2.5 3.5h15M2.5 6h15M2.5 14h15M2.5 16.5h15"/><rect class="af" x="6.5" y="8" width="7" height="4.4"/>',
    wrapBehind: '<rect class="af" opacity=".5" x="5" y="5" width="10" height="10"/><path d="M2.5 4h15M2.5 8h15M2.5 12h15M2.5 16h15"/>',
    wrapFront: '<path d="M2.5 4h15M2.5 8h15M2.5 12h15M2.5 16h15"/><rect class="af" x="5" y="5" width="10" height="10"/>',
    picCorrections: '<circle cx="10" cy="10" r="3.6"/><path class="a" d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/>',
    picColor: '<path d="M10 2.8c3.1 4 5 6.6 5 9.1a5 5 0 0 1-10 0c0-2.5 1.9-5.1 5-9.1z"/><path class="af" d="M5.3 12.6a4.8 4.8 0 0 0 9.4 0z"/>',
    picTransparency: '<rect x="3" y="3" width="14" height="14"/><path class="f" opacity=".42" d="M3 3h3.5v3.5H3zM10 3h3.5v3.5H10zM6.5 6.5H10V10H6.5zM13.5 6.5H17V10h-3.5zM3 10h3.5v3.5H3zM10 10h3.5v3.5H10zM6.5 13.5H10V17H6.5zM13.5 13.5H17V17h-3.5z"/>',
    picChange: '<rect x="2.5" y="4" width="12" height="10" rx="1"/><path d="M2.5 11l3-3 3 3 2-2 4 4"/><path class="a" d="M17.5 11.5a4 4 0 0 1-6.6 3M17.5 11.5v-2.6M17.5 11.5h-2.6"/>',
    picStyle: '<rect x="2.5" y="3.5" width="15" height="13" rx="1"/><rect class="w a" x="5" y="6" width="10" height="8"/><path class="a" d="M5 12.6l3-3 2 2 1.5-1.5 3.5 3"/>',
    altText: T(10, 13.6, 7.6, 'Alt', sans + ' font-weight="700" text-anchor="middle"') + '<rect x="2.5" y="4.5" width="15" height="11" rx="2"/>',
    crop: '<path d="M5.5 2.5v12h12"/><path d="M2.5 5.5h12v12"/>',
    objPosition: '<rect x="3.5" y="2.5" width="13" height="15"/><rect class="af" x="5.6" y="4.6" width="5" height="4.6"/><path d="M12.4 5.6h2M12.4 8.2h2M5.6 12h8.8M5.6 14.6h8.8"/>',
  };
  export const icons = I;

  /* Letter glyph icons. Arabic UI uses Arabic letters like Arabic MS Word: غ (bold), م (italic), ت (underline);
   * German UI uses German Word's F (fett), K (kursiv), U (unterstrichen); otherwise B, I, U. */
  function glyphIcon(name) {
    const lang = App.i18n && App.i18n.lang, ar = lang === 'ar', de = lang === 'de';
    const arFont = 'font-family="\'Geeza Pro\', \'SF Arabic\', Tahoma, Arial, sans-serif"';
    switch (name) {
      case 'bold': return ar ? T(10, 15.5, 14, 'غ', arFont + ' font-weight="800" text-anchor="middle"') : T(10, 15.5, 14, de ? 'F' : 'B', serif + ' font-weight="800" text-anchor="middle"');
      case 'italic': return ar ? T(10, 15.5, 14, 'م', arFont + ' font-style="italic" text-anchor="middle" transform="skewX(-12) translate(3 0)"') : T(10, 15.5, 14, de ? 'K' : 'I', serif + ' font-style="italic" text-anchor="middle"');
      case 'underline': return (ar ? T(10, 13.5, 13, 'ت', arFont + ' text-anchor="middle"') : T(10, 13.5, 12.5, 'U', serif + ' text-anchor="middle"')) + '<path d="M4.5 17.3h11"/>';
      case 'strike': return T(10, 14.5, 11.5, 'ab', sans + ' text-anchor="middle"') + '<path d="M3 10.6h14"/>';
      case 'subscript': return T(2.5, 13, 12, 'x', sans) + T(10.8, 17, 7.5, '2', 'class="at" ' + sans);
      case 'superscript': return T(2.5, 15.5, 12, 'x', sans) + T(10.8, 8, 7.5, '2', 'class="at" ' + sans);
    }
    return null;
  }

  /** Returns an SVG string. Icons listed in FLIP are mirrored for right-to-left interfaces. */
  const FLIP = new Set(['bullets', 'numbering', 'indentDec', 'indentInc', 'back', 'launcher', 'chevRight', 'chevLeft', 'undo', 'redo',
    'commentPrev', 'commentNext', 'changePrev', 'changeNext', 'send', 'commentAdd', 'commentDel', 'commentShow']);
  export const icon = function (name, cls?) {
    const body = glyphIcon(name) || I[name] || I.blankPage;
    const flip = FLIP.has(name) ? ' flip' : '';
    return `<svg class="ic${flip}${cls ? ' ' + cls : ''}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  };
}

/* Qalam — the mini toolbar: Word's small formatting bar with font, size, bold, italic, underline, font colour, highlight,
 * Format Painter, bullets, styles and a new comment (App.miniToolbarSpec in ribbon-spec.ts). Its buttons are the
 * ribbon's own controls (App.ribbon.build), so they work the same and show the selection's formatting. Like Word:
 *   • right-click on text: it opens above the menu (Word for Mac and Windows) and stays while you use it;
 *   • select text with the mouse: it appears faded above the pointer, comes clear as the pointer nears it and goes away
 *     when the pointer moves off (Word for Windows; File › Options › "Show Mini Toolbar on selection" turns it off).
 * Both close when you click elsewhere, type, press Escape, scroll or pick a command from the right-click menu. */
namespace App {
  const el = App.util.el;
  const GAP = 6;    // px between the toolbar and the menu or line
  const FADE = 120; // px: a faded toolbar is gone once the pointer is this far from it
  let bar: HTMLElement = null, menu: HTMLElement = null, controls = [];
  let faded = false; // shown for a selection and not used yet: fades with the pointer's distance
  let downInDoc = false, painting = false;

  /** The line of text at (x, y): the selection's line there, or the line under the point. */
  function lineAt(x: number, y: number) {
    const near = (rc: DOMRect) => rc && rc.height && y >= rc.top - 2 && y <= rc.bottom + 2;
    const r = App.sel.get();
    if (r) for (const rc of Array.from(r.getClientRects())) if (near(rc)) return { top: rc.top, bottom: rc.bottom };
    const c = App.sel.caretRangeFromPoint(x, y), rc = c && c.getClientRects()[0];
    return near(rc) ? { top: rc.top, bottom: rc.bottom } : { top: y, bottom: y };
  }

  /** At the menu: above it and the clicked line (so the selection stays in view), lined up with the menu's start edge,
   *  or below the menu when there is no room above. At a selection: above the pointer's line, starting by the pointer. */
  function place(at: { x: number; y: number }) {
    const b = bar.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    const rtl = document.documentElement.dir === 'rtl', line = lineAt(at.x, at.y);
    let x: number, y: number;
    if (menu) {
      const m = menu.getBoundingClientRect();
      x = rtl ? m.right - b.width : m.left;
      y = Math.min(m.top, line.top) - GAP - b.height;
      if (y < 4 && m.bottom + GAP + b.height <= vh - 4) y = m.bottom + GAP;
    } else {
      x = rtl ? at.x + 16 - b.width : at.x - 16;
      y = line.top - GAP - b.height;
      if (y < 4) y = line.bottom + GAP;
    }
    bar.style.left = Math.round(Math.max(4, Math.min(x, vw - b.width - 4))) + 'px';
    bar.style.top = Math.round(Math.max(4, Math.min(y, vh - b.height - 4))) + 'px';
  }

  function onDown(e: MouseEvent) {
    const t = e.target as Element;
    if (!bar) return;
    if (bar.contains(t)) { faded = false; bar.style.opacity = ''; return; } // used: it stays, like the right-click one
    if (!(t.closest && t.closest('.menu'))) MT.close();
  }
  function onKey(e: KeyboardEvent) {
    if (!bar || ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
    if (e.key === 'Escape' || !bar.contains(document.activeElement)) MT.close(); // typing in the document, not in the font boxes
  }
  /** A command picked from the right-click menu (or one of its submenus) closes the toolbar too. While the menu is open,
   *  any menu clicked is part of it: the toolbar's own lists close it before they open. */
  function onClick(e: MouseEvent) {
    const t = e.target as Element;
    if (bar && menu && menu.isConnected && t.closest && t.closest('.menu .mi:not(.disabled)')) setTimeout(() => MT.close(), 0);
  }
  /** A faded toolbar comes clear as the pointer nears it and goes once the pointer is far enough away. */
  function onMove(e: MouseEvent) {
    if (!bar || !faded) return;
    if (App.ui.isOpen()) { bar.style.opacity = ''; return; } // one of its lists is open
    const r = bar.getBoundingClientRect();
    const d = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom));
    if (d >= FADE) MT.close();
    else bar.style.opacity = d ? (0.85 * (1 - d / FADE)).toFixed(2) : '';
  }

  const MT = {
    /** Show it for the right-click menu that has just opened (its popup element) at the point clicked. */
    open(menuEl: HTMLElement, at: { x: number; y: number }) { MT.show(at, menuEl); },
    /** Show it at the point (above the right-click menu menuEl, or faded for a selection made with the mouse). */
    show(at: { x: number; y: number }, menuEl?: HTMLElement) {
      MT.close();
      const built = App.ribbon.build(App.miniToolbarSpec);
      controls = built.list;
      menu = menuEl || null;
      faded = !menuEl;
      bar = el('div', { class: 'mini-tb', role: 'toolbar', 'aria-label': App.t('ui.miniToolbar') }, ...built.nodes);
      bar.addEventListener('mousedown', (e) => { if (!(e.target as Element).closest('input')) e.preventDefault(); });
      document.getElementById('layer').appendChild(bar);
      App.ribbon.sync(controls, true);
      place(at);
      if (faded) onMove(new MouseEvent('mousemove', { clientX: at.x, clientY: at.y }));
      document.addEventListener('mousedown', onDown, true);
      document.addEventListener('keydown', onKey, true);
      document.addEventListener('click', onClick, true);
      document.addEventListener('mousemove', onMove, true);
    },
    close() {
      if (!bar) return;
      bar.remove();
      bar = menu = null;
      controls = [];
      faded = false;
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('mousemove', onMove, true);
    },
    isOpen: () => !!bar,
  };
  export const miniToolbar = MT;

  // a selection made with the mouse in the document (dragging, double- or triple-click, Shift+click, or a table's row,
  // column or cell picked from its edges): the faded toolbar
  document.addEventListener('mousedown', (e) => {
    const page = document.getElementById('docroot'), t = e.target as Element;
    downInDoc = e.button === 0 && !(App.isMac && e.ctrlKey) && !!page && page.contains(t) && !document.body.classList.contains('ink-mode') && !(t.closest && t.closest('.shape:not(.editing), .shape-ui, .img-overlay'));
    painting = !!(App.format && App.format.painter); // Format Painter applies on this mouse-up
  }, true);
  document.addEventListener('mouseup', (e) => {
    if (!downInDoc || e.button !== 0) return;
    downInDoc = false;
    if (painting || !App.prefs.get('miniToolbar', true) || (App.mobile && App.mobile.on)) return; // a phone has its formatting bar
    setTimeout(() => {
      const r = App.sel.get();
      if (!r || r.collapsed || bar || App.ui.isOpen() || (App.images && App.images.selected) || !r.toString().trim() && !App.tables.block()) return;
      MT.show({ x: e.clientX, y: e.clientY });
    }, 0);
  }, true);

  App.on('selection', () => { if (bar) App.ribbon.sync(controls); });
  App.on('lang', () => MT.close());
  App.on('scroll', () => MT.close());
  window.addEventListener('resize', () => MT.close());
  window.addEventListener('blur', () => MT.close());
}

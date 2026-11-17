/* Qalam — the mini toolbar: Word's small formatting bar that opens above the right-click menu on text, with font, size,
 * bold, italic, underline, font colour, highlight, Format Painter, bullets, styles and a new comment
 * (App.miniToolbarSpec in ribbon-spec.ts). Its buttons are the ribbon's own controls (App.ribbon.build), so they work
 * the same and show the selection's formatting. Like Word's, it stays open while you use it, so you can apply several
 * formats, and closes when you click elsewhere, type, press Escape, scroll or pick a command from the right-click menu. */
namespace App {
  const el = App.util.el;
  const GAP = 6; // px between the toolbar and the menu
  let bar: HTMLElement = null, menu: HTMLElement = null, controls = [];

  /** Top of the line of text at (x, y): of the selection there, or of the line under the point. */
  function lineTop(x: number, y: number) {
    const r = App.sel.get();
    if (r) for (const rc of Array.from(r.getClientRects())) if (rc.height && y >= rc.top - 2 && y <= rc.bottom + 2) return rc.top;
    const c = App.sel.caretRangeFromPoint(x, y), rc = c && c.getClientRects()[0];
    return rc && rc.height && y >= rc.top - 2 && y <= rc.bottom + 2 ? rc.top : y;
  }

  /** Above the menu and the line that was clicked (so the selection stays in view), lined up with the menu's start
   *  edge; below the menu when there is no room above. */
  function place(at?: { x: number; y: number }) {
    const m = menu.getBoundingClientRect(), b = bar.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    let x = document.documentElement.dir === 'rtl' ? m.right - b.width : m.left;
    let y = Math.min(m.top, at ? lineTop(at.x, at.y) : m.top) - GAP - b.height;
    if (y < 4 && m.bottom + GAP + b.height <= vh - 4) y = m.bottom + GAP;
    x = Math.max(4, Math.min(x, vw - b.width - 4));
    bar.style.left = Math.round(x) + 'px';
    bar.style.top = Math.round(Math.max(4, y)) + 'px';
  }

  function onDown(e: MouseEvent) {
    const t = e.target as Element;
    if (bar && !bar.contains(t) && !(t.closest && t.closest('.menu'))) MT.close();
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

  const MT = {
    /** Show the toolbar for the right-click menu that has just opened (its popup element) at the point clicked. */
    open(menuEl: HTMLElement, at?: { x: number; y: number }) {
      MT.close();
      const built = App.ribbon.build(App.miniToolbarSpec);
      controls = built.list;
      menu = menuEl;
      bar = el('div', { class: 'mini-tb', role: 'toolbar', 'aria-label': App.t('ui.miniToolbar') }, ...built.nodes);
      bar.addEventListener('mousedown', (e) => { if (!(e.target as Element).closest('input')) e.preventDefault(); });
      document.getElementById('layer').appendChild(bar);
      App.ribbon.sync(controls, true);
      place(at);
      document.addEventListener('mousedown', onDown, true);
      document.addEventListener('keydown', onKey, true);
      document.addEventListener('click', onClick, true);
    },
    close() {
      if (!bar) return;
      bar.remove();
      bar = menu = null;
      controls = [];
      document.removeEventListener('mousedown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('click', onClick, true);
    },
    isOpen: () => !!bar,
  };
  export const miniToolbar = MT;

  App.on('selection', () => { if (bar) App.ribbon.sync(controls); });
  App.on('lang', () => MT.close());
  App.on('scroll', () => MT.close());
  window.addEventListener('resize', () => MT.close());
  window.addEventListener('blur', () => MT.close());
}

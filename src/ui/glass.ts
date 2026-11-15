/* Qalam — real Liquid Glass in the Mac app (macOS 26 and later).
 * In the Liquid Glass look the Mac app draws Apple's own glass material (NSGlassEffectView) behind the tab row, the
 * ribbon groups, the status bar and the side panes, under the transparent page. This module tells it where those are
 * and keeps it up to date as the layout changes. Elsewhere (browsers, older macOS) the look is CSS only (glass.css). */
namespace App {
  /** A rectangle in page points from the top left, with its corner radius. */
  interface GlassRect { x: number; y: number; w: number; h: number; r: number }

  let supported = false;        // the Mac app can draw real glass
  let lastSent = '';
  let queued = false;

  const isActive = () => supported && App.native.available && document.documentElement.dataset.look === 'glass';

  function rectOf(el: Element | null, radius?: number, clip?: DOMRect): GlassRect | null {
    if (!el || !el.getClientRects().length) return null;
    let b = el.getBoundingClientRect();
    if (clip) {
      const l = Math.max(b.left, clip.left), r = Math.min(b.right, clip.right);
      if (r - l < 4) return null;
      b = new DOMRect(l, b.top, r - l, b.height);
    }
    if (b.width < 2 || b.height < 2) return null;
    const r = radius != null ? radius : parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const round = (v: number) => Math.round(v * 2) / 2;
    return { x: round(b.left), y: round(b.top), w: round(b.width), h: round(b.height), r: Math.min(r, b.height / 2, b.width / 2) };
  }

  /** Where the glass goes now. */
  function glassRects(): GlassRect[] {
    const out: GlassRect[] = [];
    const add = (r: GlassRect | null) => { if (r) out.push(r); };
    const backstage = document.getElementById('backstage');
    if (backstage && !backstage.hidden) { add(rectOf(backstage.querySelector('.bs-nav'))); return out; }   // the editor is hidden behind it
    if (document.body.classList.contains('focus-mode')) return out;
    // the tabs share one capsule, like a segmented control
    const tabs = Array.from(document.querySelectorAll('#tabbar .tab')).filter((t) => !(t as HTMLElement).hidden && t.getClientRects().length);
    if (tabs.length) {
      const bs = tabs.map((t) => t.getBoundingClientRect());
      const l = Math.min(...bs.map((b) => b.left)) - 3, r = Math.max(...bs.map((b) => b.right)) + 3;
      const t = Math.min(...bs.map((b) => b.top)) - 3, btm = Math.max(...bs.map((b) => b.bottom)) + 3;
      out.push({ x: l, y: t, w: r - l, h: btm - t, r: (btm - t) / 2 });
    }
    add(rectOf(document.querySelector('#tabbar .qat.in-tabbar')));
    add(rectOf(document.querySelector('#tabbar > #cmd-search')));
    // ribbon groups (while the collapsed ribbon only "peeks" over the page, the page would hide the glass: CSS draws it then)
    if (!document.body.classList.contains('ribbon-peek')) {
      const panel = document.querySelector('.rpanel.active');
      if (panel) {
        const clip = panel.getBoundingClientRect();
        panel.querySelectorAll('.rgroup').forEach((g) => add(rectOf(g, undefined, clip)));
      }
    }
    add(rectOf(document.getElementById('statusbar')));
    const nav = document.getElementById('navpane');
    if (nav && !nav.hidden) add(rectOf(nav));
    return out;
  }

  function send() {
    queued = false;
    const list = isActive() ? glassRects() : [];
    const key = JSON.stringify(list);
    if (key === lastSent) return;
    lastSent = key;
    App.native.post({ cmd: 'glass', rects: list });
  }

  export const nativeGlass = {
    /** How many panels the Mac app last drew (for checks). */
    applied: 0,
    get active() { return isActive(); },
    /** Update the glass on the next frame (cheap: only sent when something moved). */
    schedule() {
      if (queued || !App.native.available) return;
      queued = true;
      requestAnimationFrame(send);
    },
    apply() {
      document.documentElement.toggleAttribute('data-native-glass', isActive());
      nativeGlass.schedule();
    },
    rects: glassRects,
  };

  App.on('native:init', (m) => { supported = !!m.nativeGlass; nativeGlass.apply(); });
  App.on('native:glassApplied', (m) => { nativeGlass.applied = m.count || 0; });
  App.on('pref:look', () => nativeGlass.apply());
  App.on('pref:theme', () => nativeGlass.schedule());

  // follow every layout change of the chrome
  if (App.native.available) {
    const later = () => nativeGlass.schedule();
    const ro = new ResizeObserver(later);
    ['tabbar', 'ribbon', 'statusbar', 'navpane', 'main', 'backstage'].forEach((id) => { const e = document.getElementById(id); if (e) ro.observe(e); });
    const mo = new MutationObserver(later);
    const watch = (id: string, o: MutationObserverInit) => { const e = document.getElementById(id); if (e) mo.observe(e, o); };
    watch('tabbar', { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    watch('ribbon', { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    watch('backstage', { attributes: true, attributeFilter: ['hidden'] });
    watch('navpane', { attributes: true, attributeFilter: ['hidden'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', later);
    document.getElementById('ribbon').addEventListener('scroll', later, true);   // a ribbon panel scrolled sideways
  }
}

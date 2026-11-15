/* Qalam — the living parts of the Liquid Glass look.
 * - In the Mac app (macOS 26 and later) Apple's own glass material (NSGlassEffectView) is drawn behind the tab row, the
 *   ribbon groups, the status bar and the side panes, under the transparent page. This module tells the app where
 *   those are (each with a stable name, so the glass can flow from its old shape to its new one when you switch tabs).
 * - The selected tab's pill flows to the next tab like a drop of water, and light follows the pointer across glass.
 * Elsewhere (browsers, older macOS) the glass itself is CSS (glass.css); the motion works everywhere. */
namespace App {
  /** A rectangle in page points from the top left, with its corner radius and a stable name. */
  interface GlassRect { id: string; x: number; y: number; w: number; h: number; r: number }

  let supported = false;        // the Mac app can draw real glass
  let lastSent = '';
  let queued = false;
  let animateNext = false;

  const isGlass = () => document.documentElement.dataset.look === 'glass';
  const isActive = () => supported && App.native.available && isGlass();
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  function rectOf(id: string, el: Element | null, radius?: number, clip?: DOMRect): GlassRect | null {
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
    return { id, x: round(b.left), y: round(b.top), w: round(b.width), h: round(b.height), r: Math.min(r, b.height / 2, b.width / 2) };
  }

  /** Where the glass goes now. */
  function glassRects(): GlassRect[] {
    const out: GlassRect[] = [];
    const add = (r: GlassRect | null) => { if (r) out.push(r); };
    const backstage = document.getElementById('backstage');
    if (backstage && !backstage.hidden) { add(rectOf('bsnav', backstage.querySelector('.bs-nav'))); return out; }   // the editor is hidden behind it
    if (document.body.classList.contains('focus-mode')) return out;
    // the tabs share one capsule, like a segmented control
    const tabs = Array.from(document.querySelectorAll('#tabbar .tab')).filter((t) => !(t as HTMLElement).hidden && t.getClientRects().length);
    if (tabs.length) {
      const bs = tabs.map((t) => t.getBoundingClientRect());
      const l = Math.min(...bs.map((b) => b.left)) - 3, r = Math.max(...bs.map((b) => b.right)) + 3;
      const t = Math.min(...bs.map((b) => b.top)) - 3, btm = Math.max(...bs.map((b) => b.bottom)) + 3;
      out.push({ id: 'tabs', x: l, y: t, w: r - l, h: btm - t, r: (btm - t) / 2 });
    }
    add(rectOf('qat', document.querySelector('#tabbar .qat.in-tabbar')));
    add(rectOf('search', document.querySelector('#tabbar > #cmd-search')));
    // ribbon groups (while the collapsed ribbon only "peeks" over the page, the page would hide the glass: CSS draws it then)
    if (!document.body.classList.contains('ribbon-peek')) {
      const panel = document.querySelector('.rpanel.active');
      if (panel) {
        const clip = panel.getBoundingClientRect();
        panel.querySelectorAll('.rgroup').forEach((g, i) => add(rectOf('g' + i, g, undefined, clip)));
      }
    }
    add(rectOf('status', document.getElementById('statusbar')));
    const nav = document.getElementById('navpane');
    if (nav && !nav.hidden) add(rectOf('nav', nav));
    return out;
  }

  function send() {
    queued = false;
    const animate = animateNext;
    animateNext = false;
    const list = isActive() ? glassRects() : [];
    const key = JSON.stringify(list);
    if (key === lastSent) return;
    lastSent = key;
    App.native.post({ cmd: 'glass', rects: list, animate });
  }

  /* ---------------- the selected tab: a pill that flows between tabs like a drop of water ---------------- */
  let gliderTab: Element | null = null;
  function placeGlider(animate: boolean) {
    const bar = document.getElementById('tabbar');
    if (!bar) return;
    let g = bar.querySelector(':scope > .tab-glider') as HTMLElement | null;
    if (!g) {
      g = document.createElement('div');
      g.className = 'tab-glider';
      g.setAttribute('aria-hidden', 'true');
      bar.insertBefore(g, bar.firstChild);
    }
    const tab = bar.querySelector('.tab.active') as HTMLElement | null;
    if (!isGlass() || !tab || tab.hidden || !tab.getClientRects().length) { g.style.opacity = '0'; gliderTab = null; return; }
    const br = bar.getBoundingClientRect(), tr = tab.getBoundingClientRect();
    const to = { x: tr.left - br.left, y: tr.top - br.top, w: tr.width, h: tr.height };
    const from = g.dataset.x != null && g.style.opacity === '1' ? { x: +g.dataset.x, w: +g.dataset.w } : null;
    Object.assign(g.style, { left: to.x + 'px', top: to.y + 'px', width: to.w + 'px', height: to.h + 'px', opacity: '1' });
    g.dataset.x = String(to.x);
    g.dataset.w = String(to.w);
    if (animate && from && gliderTab !== tab && Math.abs(from.x - to.x) > 1 && !reduceMotion()) {
      const l = Math.min(from.x, to.x), r = Math.max(from.x + from.w, to.x + to.w);
      g.animate([
        { left: from.x + 'px', width: from.w + 'px', transform: 'none' },
        { left: l + 'px', width: r - l + 'px', transform: 'scaleY(.84)', offset: 0.4 },   // stretched between the two tabs, like a drop
        { left: to.x + 'px', width: to.w + 'px', transform: 'none' },
      ], { duration: 540, easing: 'cubic-bezier(.3, .9, .25, 1)' });
    }
    gliderTab = tab;
  }

  /* ---------------- light that follows the pointer across the glass ---------------- */
  const LIT = '.rgroup, #statusbar, .qat.in-tabbar, #navpane, .bs-nav';
  let litEl: HTMLElement | null = null, litQueued = false, lx = 0, ly = 0;
  document.addEventListener('pointermove', (e) => {
    if (!isGlass()) return;
    const t = e.target instanceof Element ? (e.target.closest(LIT) as HTMLElement | null) : null;
    if (litEl && litEl !== t) litEl.classList.remove('lit');
    litEl = t;
    if (!t) return;
    lx = e.clientX; ly = e.clientY;
    if (litQueued) return;
    litQueued = true;
    requestAnimationFrame(() => {
      litQueued = false;
      if (!litEl) return;
      const b = litEl.getBoundingClientRect();
      litEl.style.setProperty('--mx', lx - b.left + 'px');
      litEl.style.setProperty('--my', ly - b.top + 'px');
      litEl.classList.add('lit');
    });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (litEl) litEl.classList.remove('lit'); litEl = null; });

  export const nativeGlass = {
    /** How many panels the Mac app last drew (for checks). */
    applied: 0,
    get active() { return isActive(); },
    /** Update the glass on the next frame (cheap: only sent when something moved). */
    schedule(animate?: boolean) {
      if (animate) animateNext = true;
      if (queued || !App.native.available) return;
      queued = true;
      requestAnimationFrame(send);
    },
    apply() {
      document.documentElement.toggleAttribute('data-native-glass', isActive());
      placeGlider(false);
      nativeGlass.schedule(true);
    },
    rects: glassRects,
    placeGlider,
  };

  App.on('native:init', (m) => { supported = !!m.nativeGlass; nativeGlass.apply(); });
  App.on('native:glassApplied', (m) => { nativeGlass.applied = m.count || 0; });
  App.on('pref:look', () => nativeGlass.apply());
  App.on('pref:theme', () => nativeGlass.schedule());

  // follow every layout change of the chrome (switching tabs and panes animates; resizing the window doesn't)
  const tabbar = document.getElementById('tabbar');
  if (tabbar) new MutationObserver((records) => {
    const switched = records.some((r) => r.type === 'attributes' && (r.target as Element).classList.contains('tab'));
    placeGlider(switched);
  }).observe(tabbar, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  window.addEventListener('resize', () => placeGlider(false));
  if (App.native.available) {
    const moved = () => nativeGlass.schedule(true);
    const resized = () => nativeGlass.schedule(false);
    const ro = new ResizeObserver(resized);
    ['tabbar', 'ribbon', 'statusbar', 'navpane', 'main', 'backstage'].forEach((id) => { const e = document.getElementById(id); if (e) ro.observe(e); });
    const mo = new MutationObserver(moved);
    const watch = (id: string, o: MutationObserverInit) => { const e = document.getElementById(id); if (e) mo.observe(e, o); };
    watch('tabbar', { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    watch('ribbon', { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    watch('backstage', { attributes: true, attributeFilter: ['hidden'] });
    watch('navpane', { attributes: true, attributeFilter: ['hidden'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', resized);
    document.getElementById('ribbon').addEventListener('scroll', resized, true);   // a ribbon panel scrolled sideways
  }
}

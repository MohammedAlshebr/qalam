/* Qalam — the living parts of the Liquid Glass look.
 * - In the Mac app (macOS 26 and later) Apple's own glass material (NSGlassEffectView) is drawn behind the tab row, the
 *   ribbon groups, the status bar and the side panes, under the transparent page. This module tells the app where
 *   those are (each with a stable name, so the glass can flow from its old shape to its new one when you switch tabs),
 *   which edge each one hangs from (so it stays put while the window is resized) and which kind of glass it is.
 * - The selection pill flows like a drop of water: sideways between tabs, up and down in the File tab and the
 *   Navigation pane. Light follows the pointer across glass.
 * Elsewhere (browsers, older macOS) the glass itself is CSS (glass.css); the motion works everywhere. */
namespace App {
  /** A rectangle in page points from the top left: corner radius, stable name, the edges it hangs from and its glass. */
  interface GlassRect { id: string; x: number; y: number; w: number; h: number; r: number; v?: 't' | 'b' | 'f'; hz?: 'l' | 'r' | 'w'; s?: 'clear' | 'regular' }

  let supported = false;        // the Mac app can draw real glass
  let lastSent = '';
  let queued = false;
  let animateNext = false;

  const isGlass = () => document.documentElement.dataset.look === 'glass';
  const isActive = () => supported && App.native.available && isGlass();
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startSide = () => (document.documentElement.dir === 'rtl' ? 'r' : 'l');
  const endSide = () => (document.documentElement.dir === 'rtl' ? 'l' : 'r');
  const round = (v: number) => Math.round(v * 2) / 2;

  /** An element's box where it rests: measured from its layout, so an animation that moves or scales it doesn't count. */
  function restingBox(el: HTMLElement): DOMRect {
    const b = el.getBoundingClientRect();
    if (!el.getAnimations().length && getComputedStyle(el).transform === 'none') return b;
    const w = el.offsetWidth, h = el.offsetHeight;
    return new DOMRect(b.left + (b.width - w) / 2, b.top + (b.height - h) / 2, w, h);   // undo the transform around the centre
  }

  function rectOf(id: string, el: Element | null, extra?: Partial<GlassRect>, clip?: DOMRect): GlassRect | null {
    if (!(el instanceof HTMLElement) || !el.getClientRects().length) return null;
    let b = restingBox(el);
    if (clip) {
      const l = Math.max(b.left, clip.left), r = Math.min(b.right, clip.right);
      if (r - l < 4) return null;
      b = new DOMRect(l, b.top, r - l, b.height);
    }
    if (b.width < 2 || b.height < 2) return null;
    const radius = extra && extra.r != null ? extra.r : parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    return Object.assign({ id, x: round(b.left), y: round(b.top), w: round(b.width), h: round(b.height) }, extra, { r: Math.min(radius, b.height / 2, b.width / 2) });
  }

  /** Where the glass goes now. */
  function glassRects(): GlassRect[] {
    const out: GlassRect[] = [];
    const add = (r: GlassRect | null) => { if (r) out.push(r); };
    const backstage = document.getElementById('backstage');
    if (backstage && !backstage.hidden) {   // the editor is hidden behind the File tab
      add(rectOf('bsnav', backstage.querySelector('.bs-nav'), { v: 'f', hz: startSide() }));
      add(rectOf('bsmain', backstage.querySelector('.bs-main'), { v: 'f', hz: 'w', s: 'regular' }));
      return out;
    }
    if (document.body.classList.contains('focus-mode')) return out;
    // the tabs share one capsule, like a segmented control (laid-out positions, so a pressed tab's spring doesn't count)
    const bar = document.getElementById('tabbar');
    const tabs = Array.from(document.querySelectorAll('#tabbar .tab')).filter((t) => !(t as HTMLElement).hidden && t.getClientRects().length) as HTMLElement[];
    if (bar && tabs.length) {
      const o = bar.getBoundingClientRect();
      const l = Math.min(...tabs.map((t) => t.offsetLeft)) - 3, r = Math.max(...tabs.map((t) => t.offsetLeft + t.offsetWidth)) + 3;
      const t = Math.min(...tabs.map((t) => t.offsetTop)) - 3, btm = Math.max(...tabs.map((t) => t.offsetTop + t.offsetHeight)) + 3;
      out.push({ id: 'tabs', x: round(o.left + l), y: round(o.top + t), w: r - l, h: btm - t, r: (btm - t) / 2, hz: startSide() });
    }
    add(rectOf('qat', document.querySelector('#tabbar .qat.in-tabbar'), { hz: startSide() }));
    add(rectOf('search', document.querySelector('#tabbar > #cmd-search'), { hz: endSide() }));
    // ribbon groups (while the collapsed ribbon only "peeks" over the page, the page would hide the glass: CSS draws it then)
    if (!document.body.classList.contains('ribbon-peek')) {
      const panel = document.querySelector('.rpanel.active');
      if (panel) {
        const clip = panel.getBoundingClientRect();
        panel.querySelectorAll('.rgroup').forEach((g, i) => add(rectOf('g' + i, g, { hz: startSide() }, clip)));
      }
    }
    add(rectOf('status', document.getElementById('statusbar'), { v: 'b', hz: 'w' }));
    const nav = document.getElementById('navpane');
    if (nav && !nav.hidden) add(rectOf('nav', nav, { v: 'f', hz: startSide() }));
    const ai = document.getElementById('aipane');
    if (ai && !ai.hidden) add(rectOf('ai', ai, { v: 'f', hz: endSide() }));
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

  /* ---------------- the selection pill: flows between items like a drop of water ---------------- */
  const pillMemory: Record<string, { x: number; y: number; w: number; h: number }> = {};
  /** Put the pill of `box` under its selected item; with `animate` it flows there from where it last was. */
  function glide(key: string, box: HTMLElement | null, itemSel: string, axis: 'x' | 'y', animate: boolean) {
    if (!box) return;
    let g = box.querySelector(':scope > .glass-glider') as HTMLElement | null;
    if (!g) {
      g = document.createElement('div');
      g.className = 'glass-glider';
      g.setAttribute('aria-hidden', 'true');
      box.insertBefore(g, box.firstChild);
    }
    const item = box.querySelector(itemSel) as HTMLElement | null;
    if (!isGlass() || !item || item.hidden || item.offsetParent !== box) { g.style.opacity = '0'; delete pillMemory[key]; return; }
    const to = { x: item.offsetLeft, y: item.offsetTop, w: item.offsetWidth, h: item.offsetHeight };   // laid-out position: springs don't count
    const from = pillMemory[key];
    Object.assign(g.style, { left: to.x + 'px', top: to.y + 'px', width: to.w + 'px', height: to.h + 'px', opacity: '1' });
    pillMemory[key] = to;
    if (!animate || !from || reduceMotion()) return;
    if (Math.abs(from.x - to.x) < 1 && Math.abs(from.y - to.y) < 1) return;
    const box3 = (r: typeof to) => ({ left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', transform: 'none' });
    let mid: Keyframe;
    if (axis === 'x') {
      const l = Math.min(from.x, to.x), r = Math.max(from.x + from.w, to.x + to.w);
      mid = { left: l + 'px', width: r - l + 'px', top: to.y + 'px', height: to.h + 'px', transform: 'scaleY(.84)' };   // stretched across, like a drop
    } else {
      const t = Math.min(from.y, to.y), b = Math.max(from.y + from.h, to.y + to.h);
      mid = { top: t + 'px', height: b - t + 'px', left: to.x + 'px', width: to.w + 'px', transform: 'scaleX(.92)' };
    }
    g.animate([box3(from), Object.assign(mid, { offset: 0.4 }), box3(to)], { duration: 540, easing: 'cubic-bezier(.3, .9, .25, 1)' });
  }

  const tabPill = (animate: boolean) => glide('tabs', document.getElementById('tabbar'), '.tab.active', 'x', animate);
  const filePill = (animate: boolean) => glide('file', document.querySelector('#backstage .bs-nav'), '.bs-item.active', 'y', animate);
  const navPill = (animate: boolean) => glide('nav', document.querySelector('#navpane .np-list'), '.np-item.on', 'y', animate);

  /* ---------------- light that follows the pointer across the glass ---------------- */
  const LIT = '.rgroup, #statusbar, .qat.in-tabbar, #navpane, #aipane, .bs-nav';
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
    /** How many panels the Mac app last drew, and how many are on screen right after (for checks). */
    applied: 0,
    visible: 0,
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
      tabPill(false); filePill(false); navPill(false);
      nativeGlass.schedule(true);
    },
    rects: glassRects,
    pills: { tabs: tabPill, file: filePill, nav: navPill },
  };

  App.on('native:init', (m) => { supported = !!m.nativeGlass; nativeGlass.apply(); });
  App.on('native:glassApplied', (m) => { nativeGlass.applied = m.count || 0; nativeGlass.visible = m.visible || 0; });
  App.on('pref:look', () => nativeGlass.apply());
  App.on('pref:theme', () => nativeGlass.schedule());

  /* ---------------- follow the layout (switching tabs and pages animates; resizing the window doesn't) ---------------- */
  const tabbar = document.getElementById('tabbar');
  if (tabbar) new MutationObserver((records) => {
    tabPill(records.some((r) => r.type === 'attributes' && (r.target as Element).classList.contains('tab')));
  }).observe(tabbar, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });

  // the File tab: its sidebar slides in once when it opens; switching pages rebuilds it, and the pill flows from where it was
  const backstage = document.getElementById('backstage');
  if (backstage) new MutationObserver((records) => {
    if (backstage.hidden) { delete pillMemory.file; return; }
    const opened = records.some((r) => r.type === 'attributes' && r.attributeName === 'hidden');
    if (opened) {
      backstage.classList.add('bs-opening');
      setTimeout(() => backstage.classList.remove('bs-opening'), 700);
    }
    filePill(!opened);
  }).observe(backstage, { childList: true, attributes: true, attributeFilter: ['hidden'] });

  const navpane = document.getElementById('navpane');
  if (navpane) new MutationObserver((records) => {
    navPill(records.some((r) => r.type === 'attributes' && (r.target as Element).classList.contains('np-item')));
  }).observe(navpane, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });

  window.addEventListener('resize', () => { tabPill(false); navPill(false); filePill(false); });

  if (App.native.available) {
    const moved = () => nativeGlass.schedule(true);
    const resized = () => nativeGlass.schedule(false);
    const ro = new ResizeObserver(resized);
    ['tabbar', 'ribbon', 'statusbar', 'navpane', 'aipane', 'main', 'backstage'].forEach((id) => { const e = document.getElementById(id); if (e) ro.observe(e); });
    const mo = new MutationObserver(moved);
    const watch = (id: string, o: MutationObserverInit) => { const e = document.getElementById(id); if (e) mo.observe(e, o); };
    watch('tabbar', { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    watch('ribbon', { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    watch('backstage', { childList: true, attributes: true, attributeFilter: ['hidden'] });
    watch('navpane', { attributes: true, attributeFilter: ['hidden'] });
    watch('aipane', { attributes: true, attributeFilter: ['hidden'] });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', resized);
    document.getElementById('ribbon').addEventListener('scroll', resized, true);   // a ribbon panel scrolled sideways
    // once an animation that moved some chrome has finished, make sure the glass is exactly where it settled
    document.addEventListener('animationend', resized, true);
  }
}

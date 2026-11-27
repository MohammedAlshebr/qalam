/* Installing the website as an app. The same file in Qalam, Jadwal and Bayan (their strings name the app).
 *  • Computers (Edge, Chrome): the browser's own install offer (beforeinstallprompt) waits for File › Install, and the
 *    installed app opens the files that manifest.webmanifest's file_handlers name when they are double-clicked.
 *  • Android (Chrome, Edge, Samsung Internet): the same offer, also on a bar at the bottom of the screen. The app then has
 *    an icon on the home screen and opens full screen. Browsers that don't offer it (Firefox) get the steps for their menu.
 *  • iPhone and iPad: no browser there can offer to install (iOS has no beforeinstallprompt), but Safari, Chrome, Edge and
 *    Firefox all add a site to the Home Screen from their Share menu (iOS 16.4 and later), and it then opens as an app
 *    (display: standalone in the manifest; iOS 26 does that for every site). So the bar and File › Install show the steps
 *    for the browser in use.
 * The bar comes at most once a visit, never in the installed app or in the Mac and Windows apps, and its × keeps it away
 * for 90 days (File › Install is still there). */
namespace App {
  const el = App.util.el;
  const t = (key: string) => App.t(key);

  const ua = navigator.userAgent;
  /** iPhone, iPod touch or iPad (iPadOS's Safari calls itself a Mac, but Macs have no touch screen). */
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = !ios && /Android/.test(ua);
  /** The browser on iOS. All of them use Safari's engine but keep Share in different places. In-app browsers (Instagram,
   *  Facebook, the Google app) are 'other': most of them can't add to the Home Screen at all. */
  const iosBrowser = /CriOS\//.test(ua) ? 'chrome' : /EdgiOS\/|FxiOS\//.test(ua) ? 'browser'
    : /Version\/[\d.]+.*Safari\//.test(ua) && !/GSA\//.test(ua) ? 'safari' : 'other';
  /** Started as the installed app (from the home screen, the Dock, the Start menu), not in a browser tab. */
  const installed = () => (navigator as any).standalone === true
    || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((m) => matchMedia('(display-mode: ' + m + ')').matches);

  /* the buttons the steps name (Share, Safari's ⋯, Add to Home Screen, Android's ⋮ menu) and File › Install on a phone */
  Object.assign(App.icons, {
    instShare: '<path d="M7.5 7.5H6.2A1.2 1.2 0 0 0 5 8.7v7.6a1.2 1.2 0 0 0 1.2 1.2h7.6a1.2 1.2 0 0 0 1.2-1.2V8.7a1.2 1.2 0 0 0-1.2-1.2h-1.3"/><path d="M10 2.5v9M7.3 5.2L10 2.5l2.7 2.7"/>',
    instMore: '<circle class="f" cx="4.5" cy="10" r="1.5"/><circle class="f" cx="10" cy="10" r="1.5"/><circle class="f" cx="15.5" cy="10" r="1.5"/>',
    instAdd: '<rect x="3" y="3" width="14" height="14" rx="3.5"/><path d="M10 6.5v7M6.5 10h7"/>',
    instMenu: '<circle class="f" cx="10" cy="4.5" r="1.5"/><circle class="f" cx="10" cy="10" r="1.5"/><circle class="f" cx="10" cy="15.5" r="1.5"/>',
    installPhone: '<rect x="5.5" y="2" width="9" height="16" rx="2"/><path d="M8.8 15.5h2.4"/><path class="a" d="M10 5v6M7.8 8.8L10 11l2.2-2.2"/>',
  });
  const STEP_ICONS = { share: 'instShare', more: 'instMore', add: 'instAdd', menu: 'instMenu' };
  /** A step's text, with {share} and the like drawn as the button they name. */
  const rich = (key: string) => App.util.escapeHTML(t(key)).replace(/\{(\w+)\}/g, (m, k) => (STEP_ICONS[k] ? '<span class="inst-ic">' + App.icon(STEP_ICONS[k]) + '</span>' : m));

  let offer = null;              // the browser's install offer (beforeinstallprompt), kept until it is used
  let done = false;              // installed during this visit
  let ready = false;             // the app has started: the bar waits for that
  let shown = false;             // the bar came already on this visit
  let bar: HTMLElement = null;
  const AWAY = 90 * 864e5;       // how long the bar's × keeps it away (ms)

  export const install = {
    /** A phone or tablet: File › Install and its tip speak of the home screen there, not of Word files on a computer. */
    mobile: ios || android,
    /** Is File › Install offered? When the browser offers to install, and on a phone or tablet with the steps. */
    canInstall: () => !App.native.available && !done && !installed() && (!!offer || ios || android),
    /** File › Install and the bar's button: the browser's own install dialog when it offers one, otherwise the steps. */
    start() {
      hideBar();
      if (install.mobile && document.activeElement instanceof HTMLElement) document.activeElement.blur(); // keeps the keyboard down
      if (offer) install.prompt();
      else install.steps();
    },
    async prompt() {
      const p = offer;
      if (!p) return;
      offer = null;
      p.prompt();
      const r = await p.userChoice;
      if (r && r.outcome === 'accepted') { done = true; App.ui.toast(t(install.mobile ? 'msg.installedMobile' : 'msg.installed'), 9000); }
    },
    /** How to add the app to the home screen by hand: on iOS from the browser's Share menu, on Android from its menu. */
    steps() {
      const first = !ios ? 'inst.android1' : iosBrowser === 'safari' ? 'inst.safari1' : iosBrowser === 'chrome' ? 'inst.chrome1'
        : iosBrowser === 'browser' ? 'inst.browser1' : 'inst.other1';
      const keys = ios ? [first, 'inst.ios2', 'inst.ios3'] : [first, 'inst.android2', 'inst.android3'];
      const body = el('div', { class: 'inst-guide' },
        el('ol', { class: 'inst-steps' }, keys.map((k, i) => el('li', null, el('span', { class: 'inst-n', text: String(i + 1) }), el('span', { html: rich(k) })))),
        // the Home Screen app keeps its own storage on iOS, apart from the browser's
        ios ? el('p', { class: 'inst-note', text: t('inst.note') }) : null);
      App.ui.dialog({ title: t('bs.install'), body, width: 400, restoreFocus: false, buttons: [{ label: t('dlg.ok'), primary: true }] });
    },
    /** Once the app has started: the bar on a phone or tablet, on iOS a moment later, on Android once the browser offers. */
    suggest() {
      ready = true;
      if (ios) setTimeout(showBar, 2500);
      else showBar();
    },
    /** A double-click on one of the files in manifest.webmanifest's file_handlers (or Open with) starts the installed app
     *  with that file: open it, keeping its handle so Save writes back into the same file. Every file gets its own window
     *  (manifest: multiple-clients). */
    listen() {
      // a window opened for a file (manifest: file_handlers action "/?file") never restores the last session
      if (new URLSearchParams(location.search).has('file')) { App.files.launched = true; window.history.replaceState(null, '', location.pathname); }
      if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) navigator.serviceWorker.register('sw.js').catch(() => {});
      const lq = (window as any).launchQueue;
      if (!lq) return;
      lq.setConsumer(async (params) => {
        const h = params && params.files && params.files[0];
        if (!h) return;
        App.files.launched = true;
        try { const f = await h.getFile(); await App.files.openData(f.name, await f.arrayBuffer(), { handle: h }); }
        catch (e) { console.error(e); App.ui.toast(t('msg.openFailed')); }
      });
    },
  };

  /** The bar at the bottom of a phone's or tablet's screen: Install (Android), or Show me how (iOS). */
  function showBar() {
    if (!ready || shown || !install.mobile || !install.canInstall()) return;
    if (android && !offer) return; // without the browser's offer the menu's steps are in File › Install
    if (Date.now() - (+App.prefs.get('installBarClosed', 0) || 0) < AWAY) return;
    shown = true;
    bar = el('div', { class: 'inst-bar', role: 'region', 'aria-label': t('bs.install') },
      el('span', { class: 'inst-logo', 'aria-hidden': 'true' }),
      el('div', { class: 'inst-text' }, el('b', { text: t('bs.install') }), el('span', { text: t('inst.barSub') })),
      el('button', { class: 'btn primary', text: t(offer ? 'inst.go' : 'inst.how'), onclick: () => install.start() }),
      el('button', { class: 'dlg-x inst-x', title: t('inst.later'), 'aria-label': t('inst.later'), html: App.icon('close'),
        onclick: () => { App.prefs.set('installBarClosed', Date.now()); hideBar(); } }));
    document.body.appendChild(bar);
    watchKeyboard();
  }
  function hideBar() {
    if (bar) bar.remove();
    bar = null;
  }
  /** The on-screen keyboard shrinks the visible part of the page: the bar steps aside while it is up. */
  function watchKeyboard() {
    const vv = window.visualViewport;
    if (!vv) return;
    let width = 0, full = 0;
    const fit = () => {
      if (!bar) { vv.removeEventListener('resize', fit); return; }
      const w = Math.round(vv.width * vv.scale), h = vv.height * vv.scale; // the same while zoomed in
      if (w !== width) { width = w; full = 0; }                               // turned: measure again
      full = Math.max(full, h);
      bar.classList.toggle('kb', h < full - 120);
    };
    vv.addEventListener('resize', fit);
    fit();
  }

  if (!App.native.available) {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; showBar(); }); // Android: instead of Chrome's own bar
    window.addEventListener('appinstalled', () => { offer = null; done = true; hideBar(); });
  }
}

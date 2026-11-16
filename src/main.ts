/* Qalam — application start-up. */
namespace App {
  /* ---- the website as an installed app (Edge, Chrome): Windows and macOS then offer it for Word files ---- */
  let installPrompt = null;   // the browser's install offer, kept for File › Install Qalam
  export const install = {
    canInstall: () => !!installPrompt,
    async prompt() {
      const p = installPrompt;
      if (!p) return;
      installPrompt = null;
      p.prompt();
      const r = await p.userChoice;
      if (r && r.outcome === 'accepted') App.ui.toast(App.t('msg.installed'), 9000);
    },
    /** A double-click on a Word file (or Open with › Qalam) starts the installed app with that file: open it, keeping
     *  its handle so Save writes back into the same file. Every file gets its own window (manifest: multiple-clients). */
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
        catch (e) { console.error(e); App.ui.toast(App.t('msg.openFailed')); }
      });
    },
  };
  if (!App.native.available) {
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
    window.addEventListener('appinstalled', () => { installPrompt = null; });
  }

  function boot() {
    document.body.classList.toggle('native', App.native.available);
    document.body.classList.toggle('mac', App.isMac);
    if (App.prefs.get('ribbonCollapsed', false)) document.body.classList.add('ribbon-collapsed');

    App.doc.settings = App.files.defaultSettings();
    App.layout.init();
    App.editor.init();
    App.track.init();
    App.comments.init();
    App.shapes.init();
    App.ink.init();
    App.layout.applySettings();
    App.images.init();
    App.ui.initTooltips();
    App.ribbon.render();
    App.statusbar.render();
    if (App.prefs.get('navPane', false)) App.navpane.toggle(true);
    if (App.prefs.get('aiPane', false)) App.assistant.toggle(true, false);
    App.files.load({ html: '<p><br></p>' });

    if (App.native.available) App.native.post({ cmd: 'ready', lang: App.i18n.lang });
    else { App.install.listen(); App.files.recover(); }

    // fonts may finish loading after first layout
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { App.layout.paginate(); App.ribbon.fit(); });
    document.documentElement.classList.add('ready');
  }

  /* ---- macOS app integration ---- */
  App.on('native:init', (m) => {
    App.native.windowIndex = m.windowIndex || 0;
    if (m.userName) { App.native.userName = m.userName; App.emit('user'); }
    if (m.file) App.files.openData(m.file.name, App.util.base64ToBytes(m.file.data).buffer, { path: m.file.path, here: true, skipConfirm: true });
    else if (m.template) { const tpl = App.templates.find((x) => x.id === m.template); if (tpl) App.files.newDoc({ id: tpl.id, html: tpl.html[App.i18n.lang] || tpl.html.en, footer: tpl.footer }); }
    else if (!App.native.windowIndex) App.files.recover();
  });
  App.native.requestClose = async (quitting) => {
    const ok = await App.files.confirmDiscard();
    if (ok) { App.files.autosave(true); App.native.post({ cmd: 'closeNow', quitting: !!quitting }); }
    else App.native.post({ cmd: 'closeCancelled' });
    return ok;
  };
  App.native.isDirty = () => App.history.isDirty();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}

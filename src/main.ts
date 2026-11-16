/* Qalam — application start-up. */
namespace App {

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
    App.files.load({ html: '<p><br></p>' });

    if (App.native.available) App.native.post({ cmd: 'ready', lang: App.i18n.lang });
    else App.files.recover();

    // fonts may finish loading after first layout
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { App.layout.paginate(); App.ribbon.fit(); });
    document.documentElement.classList.add('ready');
  }

  /* ---- macOS app integration ---- */
  App.on('native:init', (m) => {
    App.native.windowIndex = m.windowIndex || 0;
    if (m.userName) { App.native.userName = m.userName; App.emit('user'); }
    if (m.file) App.files.openData(m.file.name, App.util.base64ToBytes(m.file.data).buffer, { path: m.file.path, here: true, skipConfirm: true });
    else if (m.template) { const tpl = App.templates.find((x) => x.id === m.template); if (tpl) App.files.newDoc({ id: tpl.id, html: tpl.html[App.i18n.lang === 'ar' ? 'ar' : 'en'], footer: tpl.footer }); }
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

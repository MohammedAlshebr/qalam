/* Qalam — Help › Feedback: a short form that sends a problem, an idea or anything else to the Diwan team. It goes to
 * https://diwanoffice.com/api/feedback (the Diwan-Site repo: functions/api/feedback.js) and is read in the private inbox
 * at diwanoffice.com/inbox. The technical details (version, Mac / Windows / web, browser) go along unless unticked;
 * documents never do. The same file in Jadwal and Bayan, but for APP. */
namespace App {
  const APP = 'qalam';
  const t = App.t, el = App.util.el;
  const KINDS = ['problem', 'idea', 'other'];

  export const feedback = {
    /** Where feedback goes (a test can point it at a local server). */
    url: 'https://diwanoffice.com/api/feedback',

    open() {
      let kind = 'problem', sending = false;
      const message = el('textarea', { class: 'fb-message', rows: '6', maxlength: '5000', dir: 'auto' }) as HTMLTextAreaElement;
      const hint = () => { message.placeholder = t('fb.ph.' + kind, { app: t('app.name') }); };
      const kinds = el('div', { class: 'fb-kinds', role: 'radiogroup', 'aria-label': t('fb.title') }, KINDS.map((k) => {
        const r = el('input', { type: 'radio', name: 'fb-kind', value: k }) as HTMLInputElement;
        r.checked = k === kind;
        r.addEventListener('change', () => { if (r.checked) { kind = k; hint(); } });
        return el('label', { class: 'fb-kind' }, r, el('span', { text: t('fb.' + k) }));
      }));
      hint();
      const email = el('input', { type: 'email', class: 'fb-email', maxlength: '254', autocomplete: 'email', dir: 'ltr' }) as HTMLInputElement;
      const details = el('input', { type: 'checkbox' }) as HTMLInputElement;
      details.checked = true;
      const status = el('div', { class: 'fb-status', role: 'status', 'aria-live': 'polite' });
      const body = el('div', { class: 'form fb' }, kinds, App.ui.field(t('fb.message'), message), App.ui.field(t('fb.email'), email),
        el('label', { class: 'fb-details' }, details, el('span', { text: t('fb.details') })),
        el('p', { class: 'fb-privacy muted', text: t('fb.privacy') }), status);
      const dlg = App.ui.dialog({
        title: t('fb.title'), width: 460, body,
        buttons: [{ label: t('fb.send'), primary: true, action: () => { send(); return false; } }, { label: t('dlg.cancel'), cancel: true }],
      });
      setTimeout(() => message.focus(), 0);

      async function send() {
        if (sending) return;
        const text = message.value.trim(), mail = email.value.trim();
        if (text.length < 2) { status.textContent = t('fb.empty'); message.focus(); return; }
        if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) { status.textContent = t('fb.badEmail'); email.focus(); return; }
        sending = true;
        status.textContent = t('fb.sending');
        const data: Record<string, string> = { app: APP, kind, message: text, email: mail, lang: App.i18n.lang };
        if (details.checked) {
          data.version = App.version;
          data.platform = !App.native.available ? 'web' : /Windows/i.test(navigator.userAgent) ? 'windows' : 'mac';
          data.browser = navigator.userAgent;
        }
        try {
          const r = await fetch(App.feedback.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
          if (!r.ok) { status.textContent = t(r.status === 429 ? 'fb.tooMany' : 'fb.failed'); return; }
          dlg.close(true);
          App.ui.toast(t('fb.thanks'), 4000);
        } catch (e) {
          status.textContent = t('fb.failed');
        } finally {
          sending = false;
        }
      }
    },
  };

  App.commands.register('feedback', { label: 'cmd.feedback', tip: 'tip.feedback', icon: 'feedback', run: () => App.feedback.open() });
}

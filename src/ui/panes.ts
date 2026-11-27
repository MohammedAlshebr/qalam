/* Qalam — status bar (page, words, view buttons, zoom slider) and the Navigation pane (headings). */
namespace App {
  const U = App.util, t = App.t, el = U.el;
  const prevent = (e) => e.preventDefault();

  /* zoom slider: left half 10%..100%, right half 100%..500% (like Word) */
  const zoomToSlider = (z) => (z <= 1 ? ((z - 0.1) / 0.9) * 50 : 50 + ((z - 1) / 4) * 50);
  const sliderToZoom = (v) => (v <= 50 ? 0.1 + (v / 50) * 0.9 : 1 + ((v - 50) / 50) * 4);

  const SB = {
    page: undefined as HTMLButtonElement, words: undefined as HTMLButtonElement, lang: undefined as HTMLButtonElement,
    track: undefined as HTMLButtonElement, slider: undefined as HTMLInputElement, zoomLabel: undefined as HTMLButtonElement,
    render() {
      const bar = document.getElementById('statusbar');
      bar.innerHTML = '';
      this.page = el('button', { class: 'sb-item', onmousedown: prevent, onclick: () => App.commands.exec('goTo') });
      this.words = el('button', { class: 'sb-item', onmousedown: prevent, onclick: () => App.commands.exec('wordCount') });
      this.lang = el('button', { class: 'sb-item', onmousedown: prevent, onclick: () => App.commands.exec((App.state || ({} as EditorState)).dir === 'rtl' ? 'ltr' : 'rtl') });
      this.lang.dataset.tip = t('para.direction');
      this.track = el('button', { class: 'sb-item sb-track', onmousedown: prevent, onclick: () => App.commands.exec('trackChanges') });
      this.track.dataset.tip = t('cmd.trackChanges');
      const views = el('div', { class: 'sb-views' });
      [['focusMode', 'focus'], ['printLayout', 'printLayout'], ['webLayout', 'webLayout']].forEach(([cmd, icon]) => {
        const c = App.commands.get(cmd);
        const b = el('button', { class: 'sb-icon', 'data-cmd': cmd, html: App.icon(icon), onmousedown: prevent, onclick: () => App.commands.exec(cmd) });
        b.dataset.tip = t(c.label);
        views.appendChild(b);
      });
      this.slider = el('input', { type: 'range', class: 'zoom-slider', min: '0', max: '100', step: '1', 'aria-label': t('cmd.zoom') });
      // how far the track is filled (the Liquid Glass look draws it) and a "dragging" state for its glass knob
      const fill = () => this.slider.style.setProperty('--fill', this.slider.value + '%');
      this.slider.addEventListener('pointerdown', () => this.slider.classList.add('dragging'));
      document.addEventListener('pointerup', () => this.slider.classList.remove('dragging'));
      document.addEventListener('pointercancel', () => this.slider.classList.remove('dragging'));
      this.slider.addEventListener('input', () => {
        fill();
        let z = sliderToZoom(+this.slider.value);
        if (Math.abs(z - 1) < 0.04) z = 1;
        App.layout.setZoom(z);
      });
      this.zoomLabel = el('button', { class: 'sb-item zoom-pct', onmousedown: prevent, onclick: (e) => App.ui.menu([50, 75, 100, 125, 150, 200, 300].map((z) => ({ label: z + '%', action: () => App.layout.setZoom(z / 100) })).concat([{ type: 'sep' }, App.ui.item('pageWidth'), App.ui.item('onePage')]), e.currentTarget) });
      const zoomBox = el('div', { class: 'sb-zoom' },
        el('button', { class: 'sb-icon', html: App.icon('minus'), onmousedown: prevent, onclick: () => App.layout.setZoom(App.layout.zoom - 0.1), 'data-tip': t('cmd.zoomOut') }),
        this.slider,
        el('button', { class: 'sb-icon', html: App.icon('plus'), onmousedown: prevent, onclick: () => App.layout.setZoom(App.layout.zoom + 0.1), 'data-tip': t('cmd.zoomIn') }),
        this.zoomLabel);
      bar.append(this.page, this.words, this.lang, this.track, el('div', { class: 'sb-spacer' }), views, zoomBox);
      this.updateAll();
    },
    updatePage() {
      if (!this.page) return;
      this.page.textContent = t('sb.page', { n: App.layout.currentPage(), total: App.layout.pages });
    },
    updateWords() {
      if (!this.words) return;
      const total = (App.editor.text().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’\-_]*/gu) || []).length;
      const r = App.sel.get();
      const W = App.i18n.words;
      if (r && !r.collapsed) {
        const sel = (r.toString().match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’\-_]*/gu) || []).length;
        const w = W(total);
        this.words.textContent = t('sb.wordsOf', { sel, total, unit: w.unit });
      } else this.words.textContent = W(total).text;
    },
    updateMisc() {
      const s = App.state || ({} as EditorState);
      if (this.lang) this.lang.textContent = t(s.dir === 'ltr' ? 'sb.lang.ltr' : 'sb.lang.rtl');
      if (this.track) { this.track.hidden = !App.doc.track; this.track.textContent = t('tc.status'); }
      document.querySelectorAll('#statusbar [data-cmd]').forEach((b) => { const c = App.commands.get(b.dataset.cmd); b.classList.toggle('on', !!(c.active && c.active(s))); });
    },
    updateZoom() {
      if (!this.slider) return;
      const z = App.layout.zoom;
      if (document.activeElement !== this.slider) this.slider.value = String(zoomToSlider(z));
      this.slider.style.setProperty('--fill', this.slider.value + '%');
      this.zoomLabel.textContent = Math.round(z * 100) + '%';
    },
    updateAll() { this.updatePage(); this.updateWords(); this.updateMisc(); this.updateZoom(); },
  };
  export const statusbar = SB;

  /* ---------------- Navigation pane ---------------- */
  const NAV = {
    list: undefined as HTMLDivElement,
    visible: false,
    render() {
      const pane = document.getElementById('navpane');
      pane.innerHTML = '';
      pane.append(
        el('div', { class: 'np-head' }, el('span', { text: t('nav.title') }), el('button', { class: 'np-x', html: App.icon('close'), onmousedown: prevent, onclick: () => NAV.toggle(false) })),
        el('div', { class: 'np-search' }, el('input', { type: 'search', class: 'inp', placeholder: t('cmd.find') + '…', onkeydown: (e) => { if (e.key === 'Enter') App.dialogs.find('find', e.target.value); } })),
        el('div', { class: 'np-tab', text: t('nav.headings') }),
        (this.list = el('div', { class: 'np-list' })));
      this.refresh();
    },
    toggle(on?) {
      this.visible = on === undefined ? !this.visible : on;
      document.getElementById('navpane').hidden = !this.visible;
      App.prefs.set('navPane', this.visible);
      if (this.visible) this.render();
      App.layout.drawRuler();
      App.emit('selection', App.state);
    },
    refresh() {
      if (!this.visible || !this.list) return;
      const hs = Array.from(App.editor.el.querySelectorAll('h1,h2,h3,h4,.st-title')).filter((h: Element) => !h.hasAttribute('data-notoc') && !h.closest('.toc, .q-endnotes'));
      this.list.innerHTML = '';
      if (!hs.length) { this.list.appendChild(el('div', { class: 'np-empty', text: t('nav.empty') })); return; }
      const nums = App.format.headingNumbers(App.editor.el); // numbered headings show their numbers, as in Word
      hs.forEach((h) => {
        const lvl = h.classList.contains('st-title') ? 0 : +h.tagName[1] - 1;
        const text = (h.textContent.trim() || '…'), num = nums.get(h);
        const item = el('button', { class: 'np-item lvl' + lvl, text: num ? num + ' ' + text : text, onmousedown: prevent, onclick: () => App.layout.scrollToElement(h) });
        (item as any)._h = h;
        this.list.appendChild(item);
      });
      this.highlight();
    },
    highlight() {
      if (!this.visible || !this.list) return;
      const r = App.sel.get();
      if (!r) return;
      let cur = null;
      this.list.querySelectorAll('.np-item').forEach((i) => {
        i.classList.remove('on');
        const pos = (i as any)._h.compareDocumentPosition(r.startContainer);
        if ((i as any)._h.contains(r.startContainer) || pos & Node.DOCUMENT_POSITION_FOLLOWING) cur = i;
      });
      if (cur) cur.classList.add('on');
    },
  };
  export const navpane = NAV;

  App.commands.register('navPane', { label: 'cmd.navPane', tip: 'tip.navPane', icon: 'navPane', run: () => NAV.toggle(), active: () => NAV.visible });

  const words = U.debounce(() => SB.updateWords(), 400);
  const nav = U.debounce(() => NAV.refresh(), 500);
  App.on('layout', () => SB.updatePage());
  App.on('selection', U.rafThrottle(() => { SB.updatePage(); SB.updateMisc(); words(); NAV.highlight(); }));
  App.on('change', () => { words(); nav(); });
  App.on('scroll', U.rafThrottle(() => SB.updatePage()));
  App.on('zoom', () => SB.updateZoom());
  App.on('track', () => SB.updateMisc());
  App.on('lang', () => { SB.render(); if (NAV.visible) NAV.render(); });
}

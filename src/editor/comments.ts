/* Qalam — Comments (Review › New Comment), like Microsoft Word.
 *
 * A comment is anchored to text with <span class="cmt" data-cid="…"> (one or more spans per comment);
 * its content lives in App.doc.comments[cid] = { id, author, initials, date, text, done, replies: [] }
 * (replies: { id, author, initials, date, text }). The comment cards are shown in a column beside the
 * page — on the left of right-to-left documents, on the right of left-to-right ones — each next to its
 * anchor. Comments are saved in .docx (comments.xml, plus commentsExtended.xml for replies and resolved
 * threads) and .html files, and are part of undo/redo. */
namespace App {
  const U = App.util, Sel = App.sel, t = App.t, el = U.el;
  const E = () => App.editor;
  const R = () => App.review;
  const MW = 272, GAP = 24; // column width and gap to the page, in document px
  let col = null, draftEl = null;
  const cards = new Map(); // cid -> { el, key }
  const isMod = (e) => (App.isMac ? e.metaKey : e.ctrlKey);

  const autosize = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(220, ta.scrollHeight + 2) + 'px'; };
  const avatar = (name, initials?) => el('span', { class: 'cc-av', style: { background: App.user.color(name) }, text: Array.from(initials || App.user.initials(name)).join('‌'), 'aria-hidden': 'true' });
  const iconBtn = (icon, label, onclick, cls?) => {
    const b = el('button', { class: 'cc-btn' + (cls ? ' ' + cls : ''), html: App.icon(icon), 'aria-label': label, onclick });
    b.dataset.tip = label;
    return b;
  };

  const C = {
    MW, GAP,
    active: null,
    draft: null,
    editing: null, // { cid, rid }
    visible: App.prefs.get('showComments', true),
    _mw: 0,
    _bottom: 0,

    newId: () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    data() { return App.doc.comments || (App.doc.comments = {}); },
    get(id) { return C.data()[id] || null; },
    count() { return Object.keys(C.data()).length; },
    spans(id) { return E().el ? Array.from(E().el.querySelectorAll(`span.cmt[data-cid="${CSS.escape(id)}"]`)) : []; },
    /** Comments in the order of their anchors in the document. */
    list() {
      const d = C.data(), seen = new Set(), out = [];
      E().el.querySelectorAll('span.cmt[data-cid]').forEach((s) => {
        const id = s.getAttribute('data-cid');
        if (!seen.has(id) && d[id]) { seen.add(id); out.push(d[id]); }
      });
      return out;
    },
    shown() { return C.visible && (App.track.mode === 'all' || App.track.mode === 'simple'); },
    side() { return App.doc.settings && App.doc.settings.dir === 'ltr' ? 'right' : 'left'; },
    /** Are there comment cards to show (comments shown, and some there or one being written)? */
    hasCards() { return C.shown() && !!(C.count() || C.draft); },
    /** Extra width the comment column needs beside the page (0 when hidden or empty, and on a phone, where the cards
     *  show in a panel instead: ui/mobile.ts, ui.css). */
    marginWidth() { return C.hasCards() && !(App.mobile && App.mobile.on) ? MW + GAP : 0; },
    bottom() { return C.marginWidth() ? C._bottom + 24 : 0; },

    init() {
      col = el('div', { id: 'markup', class: 'cmt-col', hidden: true });
      document.getElementById('zoomer').appendChild(col);
      col.addEventListener('mousedown', (e) => { if (e.target === col) { e.preventDefault(); C.setActive(null); } });
      App.on('change', () => C.refresh());
      App.on('layout', U.rafThrottle(() => C.position()));
      App.on('selection', () => C.onSelection());
      App.on('markup', () => C.refresh(true));
      App.on('lang', () => C.refresh(true));
      App.on('user', () => C.refresh(true));
      setInterval(() => { if (col && !col.hidden) col.querySelectorAll('.cc-time[data-date]').forEach((x) => { x.textContent = R().ago(x.dataset.date); }); }, 60000);
    },

    /* ---------- anchors ---------- */
    /** Wrap the content of a range in comment anchor spans. Works on any element tree (also detached). */
    wrapRange(range, cid, root) {
      const atoms = R().atoms(range, root);
      for (const a of atoms) {
        const s = document.createElement('span');
        s.className = 'cmt';
        s.setAttribute('data-cid', cid);
        R().wrap(a, s);
      }
      return atoms.length;
    },
    /** Remove anchors of deleted comments and comments whose anchors are gone (called by normalize). */
    gc() {
      const root = E().el, d = C.data();
      if (!root) return;
      const alive = new Set();
      root.querySelectorAll('span.cmt').forEach((s) => {
        const id = s.getAttribute('data-cid');
        if (id && d[id]) alive.add(id); else R().unwrap(s);
      });
      Object.keys(d).forEach((id) => { if (!alive.has(id)) delete d[id]; });
    },
    /** The word around a collapsed caret (or its paragraph), used when commenting without a selection. */
    anchorRange(r) {
      if (!r.collapsed) return r.cloneRange();
      const WORD = /[\p{L}\p{N}\p{M}_'’\-]/u;
      const n = r.startContainer;
      if (n.nodeType === 3) {
        let s = r.startOffset, e = r.startOffset;
        while (s > 0 && WORD.test(n.data[s - 1])) s--;
        while (e < n.data.length && WORD.test(n.data[e])) e++;
        if (e > s) { const w = document.createRange(); w.setStart(n, s); w.setEnd(n, e); return w; }
      }
      const b = Sel.blockOf(r.startContainer, r.startOffset);
      if (b && b.textContent.trim()) { const w = document.createRange(); w.selectNodeContents(b); return w; }
      return null;
    },

    /* ---------- actions ---------- */
    add() {
      if (E().hfActive) return;
      E().focus();
      const r0 = Sel.range();
      const r = r0 && C.anchorRange(r0);
      if (!r || !r.toString().trim() && !r.cloneContents().querySelector('img')) { App.ui.toast(t('cmt.noAnchor')); return; }
      if (!C.visible) { C.visible = true; App.prefs.set('showComments', true); }
      if (!C.shown()) App.track.setMode('all');
      C.cancelDraft(true);
      C.draft = { range: r, text: '' };
      C.highlightDraft();
      C.setActive(null);
      C.refresh(true);
      const card = draftEl, ta = card && card.querySelector('textarea');
      if (card) setTimeout(() => { if (!card.isConnected) return; ta.focus({ preventScroll: true }); C.reveal(card); }, 0);
    },
    postDraft(text) {
      const d = C.draft;
      C.draft = null;
      C.highlightDraft();
      text = String(text || '').trim();
      if (!d || !text || d.range.collapsed) { C.refresh(true); return; }
      const id = C.newId();
      if (document.activeElement && col.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      E().change(() => {
        if (!C.wrapRange(d.range, id, E().el)) return;
        C.data()[id] = { id, author: App.user.name(), initials: App.user.initials(), date: R().now(), text, done: false, replies: [] };
      }, { focus: false });
      if (C.get(id)) C.setActive(id);
      C.refresh(true);
    },
    cancelDraft(silent?) {
      if (!C.draft) return;
      C.draft = null;
      C.highlightDraft();
      if (!silent) { C.refresh(true); E().focus(); }
    },
    highlightDraft() {
      if (!(window.CSS && CSS.highlights && window.Highlight)) return;
      if (C.draft && !C.draft.range.collapsed) CSS.highlights.set('qalam-cmt-draft', new Highlight(C.draft.range));
      else CSS.highlights.delete('qalam-cmt-draft');
    },
    update(id, fn) {
      const c = C.get(id);
      if (!c) return;
      if (document.activeElement && col && col.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      E().change(() => fn(c), { focus: false });
      C.refresh(true);
    },
    reply(id, text) {
      C.update(id, (c) => { c.replies = (c.replies || []).concat([{ id: C.newId(), author: App.user.name(), initials: App.user.initials(), date: R().now(), text }]); });
    },
    edit(id, rid, text) { C.update(id, (c) => { const x = rid ? (c.replies || []).find((r) => r.id === rid) : c; if (x) x.text = text; }); },
    resolve(id, done) { C.update(id, (c) => { c.done = !!done; }); },
    removeReply(id, rid) { C.update(id, (c) => { c.replies = (c.replies || []).filter((r) => r.id !== rid); }); },
    remove(id) {
      if (!C.get(id)) return;
      if (document.activeElement && col && col.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
      E().change(() => { C.spans(id).forEach((s) => R().unwrap(s)); delete C.data()[id]; }, { focus: false });
      if (C.active === id) C.active = null;
      C.refresh(true);
    },
    /** Delete the active comment, or the one at the caret. */
    removeCurrent() {
      const id = C.active || C.atCaret();
      if (id) C.remove(id); else App.ui.toast(t('cmt.pick'));
    },
    removeAll(resolvedOnly) {
      const ids = Object.keys(C.data()).filter((id) => !resolvedOnly || C.get(id).done);
      if (!ids.length) { App.ui.toast(t('cmt.none')); return; }
      E().change(() => ids.forEach((id) => { C.spans(id).forEach((s) => R().unwrap(s)); delete C.data()[id]; }), { focus: false });
      C.active = null;
      C.refresh(true);
    },
    atCaret() {
      const r = Sel.range();
      const s = r && Sel.closest(r.startContainer, 'span.cmt');
      return s ? s.getAttribute('data-cid') : null;
    },
    toggle(on?) {
      C.visible = on === undefined ? !C.visible : !!on;
      App.prefs.set('showComments', C.visible);
      if (C.visible && !C.shown()) App.track.setMode('all');
      C.refresh(true);
      App.emit('selection', App.state);
    },
    /** Select the next/previous comment (moves the caret to its anchor). */
    go(dir) {
      const list = C.list();
      if (!list.length) { App.ui.toast(t('cmt.none')); return; }
      if (!C.shown()) C.toggle(true);
      let i = list.findIndex((c) => c.id === C.active);
      if (i < 0) {
        const r = Sel.range();
        i = dir > 0 ? -1 : list.length;
        if (r) {
          const pos = r.cloneRange();
          pos.collapse(true);
          list.forEach((c, k) => {
            const s = C.spans(c.id)[0];
            if (!s) return;
            const sr = document.createRange();
            sr.selectNode(s);
            const before = sr.compareBoundaryPoints(Range.START_TO_START, pos) < 0;
            if (dir > 0 && before) i = k;
            if (dir < 0 && !before && k < i) i = k;
          });
        }
      }
      const c = list[(i + dir + list.length) % list.length];
      C.focusAnchor(c.id);
    },
    focusAnchor(id) {
      const s = C.spans(id)[0];
      if (!s) return;
      E().el.focus({ preventScroll: true });
      const tw = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
      const tn = tw.nextNode();
      if (tn) Sel.caret(tn, 0); else Sel.caretStart(s);
      C.setActive(id);
      App.layout.scrollToElement(s, false);
    },
    focusReply(id) {
      id = id || C.active || C.atCaret();
      if (!id) return;
      C.setActive(id);
      const rec = cards.get(id);
      const ta = rec && rec.el.querySelector('.cc-box textarea');
      if (ta) { C.reveal(rec.el); setTimeout(() => ta.focus({ preventScroll: true }), 0); }
    },
    startEdit(id, rid) {
      C.setActive(id);
      C.editing = { cid: id, rid: rid || null };
      C.refresh(true);
      const rec = cards.get(id);
      const ta = rec && rec.el.querySelector('.cc-edit textarea');
      if (ta) setTimeout(() => { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); autosize(ta); }, 0);
    },

    /* ---------- selection & activation ---------- */
    onSelection() {
      const r = Sel.get();
      if (!r) return;
      const id = C.atCaret();
      if (id && id !== C.active) C.setActive(id);
      else if (!id && C.active && !(col && col.contains(document.activeElement))) C.setActive(null);
    },
    setActive(id) {
      if (C.active === id) return;
      C.active = id;
      if (E().el) {
        E().el.querySelectorAll('span.cmt-on').forEach((s) => s.classList.remove('cmt-on'));
        if (id) C.spans(id).forEach((s) => s.classList.add('cmt-on'));
      }
      cards.forEach((rec, cid) => rec.el.classList.toggle('on', cid === id));
      C.position();
    },

    /* ---------- cards ---------- */
    /** Rebuild cards whose content changed (force: all of them) and lay the column out again. */
    refresh(force?) {
      if (!col || !E().el) return;
      const mw = C.marginWidth();
      if (mw !== C._mw) { C._mw = mw; App.layout.applySettings(); }
      const show = C.hasCards();
      col.hidden = !show;
      col.setAttribute('dir', App.i18n.dir());
      E().el.classList.toggle('no-cmts', !C.shown());
      if (!show) { cards.forEach((rec) => rec.el.remove()); cards.clear(); if (draftEl) { draftEl.remove(); draftEl = null; } return; }
      const keep = new Set();
      for (const c of C.list()) {
        keep.add(c.id);
        const ed = C.editing && C.editing.cid === c.id ? 'e:' + C.editing.rid : '';
        const key = JSON.stringify(c) + ed;
        const rec = cards.get(c.id);
        if (rec && rec.key === key && !force) continue;
        if (rec && rec.el.contains(document.activeElement) && rec.key === key) continue; // don't destroy text being typed
        const card = C.card(c);
        if (rec) { card.style.top = rec.el.style.top; rec.el.replaceWith(card); } else col.appendChild(card);
        cards.set(c.id, { el: card, key });
      }
      cards.forEach((rec, id) => { if (!keep.has(id)) { rec.el.remove(); cards.delete(id); } });
      if (C.active && !keep.has(C.active)) C.active = null;
      if (C.draft && !draftEl) { draftEl = C.draftCard(); col.appendChild(draftEl); }
      if (!C.draft && draftEl) { draftEl.remove(); draftEl = null; }
      C.position();
    },

    card(c) {
      const card = el('div', { class: 'cmt-card' + (c.done ? ' done' : '') + (C.active === c.id ? ' on' : ''), 'data-cid': c.id, role: 'group' });
      const editing = (rid) => C.editing && C.editing.cid === c.id && C.editing.rid === (rid || null);
      card.appendChild(el('div', { class: 'cc-head' },
        avatar(c.author, c.initials),
        el('div', { class: 'cc-who' }, el('b', { text: c.author || t('user.default') }), el('span', { class: 'cc-time', 'data-date': c.date, title: R().fullDate(c.date), text: R().ago(c.date) })),
        c.done ? el('span', { class: 'cc-badge', text: t('cmt.resolved') }) : null,
        iconBtn(c.done ? 'reopen' : 'check', t(c.done ? 'cmt.reopen' : 'cmt.resolve'), () => C.resolve(c.id, !c.done), 'cc-resolve'),
        iconBtn('more', t('cmt.more'), (e) => C.menu(c, null, e.currentTarget))));
      card.appendChild(editing(null) ? C.editBox(c, null) : el('div', { class: 'cc-text', text: c.text }));
      (c.replies || []).forEach((rp) => {
        card.appendChild(el('div', { class: 'cc-reply' },
          el('div', { class: 'cc-head' }, avatar(rp.author, rp.initials),
            el('div', { class: 'cc-who' }, el('b', { text: rp.author || t('user.default') }), el('span', { class: 'cc-time', 'data-date': rp.date, title: R().fullDate(rp.date), text: R().ago(rp.date) })),
            iconBtn('more', t('cmt.more'), (e) => C.menu(c, rp, e.currentTarget))),
          editing(rp.id) ? C.editBox(c, rp) : el('div', { class: 'cc-text', text: rp.text })));
      });
      if (!c.done) card.appendChild(C.replyBox(c));
      card.addEventListener('mousedown', (e) => {
        if (!(e.target as HTMLElement).closest('textarea, button, input, a')) e.preventDefault();
        C.setActive(c.id);
      });
      return card;
    },

    menu(c, rp, anchor) {
      App.ui.menu([
        { label: t(rp ? 'cmt.editReply' : 'cmt.edit'), icon: 'pen', action: () => C.startEdit(c.id, rp ? rp.id : null) },
        !rp ? { label: t('ctx.replyComment'), icon: 'commentAdd', disabled: c.done, action: () => C.focusReply(c.id) } : null,
        !rp ? { label: t(c.done ? 'cmt.reopen' : 'cmt.resolve'), icon: c.done ? 'reopen' : 'check', action: () => C.resolve(c.id, !c.done) } : null,
        { type: 'sep' },
        { label: t(rp ? 'cmt.deleteReply' : 'cmt.delete'), icon: 'trash', action: () => (rp ? C.removeReply(c.id, rp.id) : C.remove(c.id)) },
      ], anchor);
    },

    textBox(placeholder, value, onPost, onCancel, buttons) {
      const ta = el('textarea', { class: 'cc-input', rows: '1', placeholder, spellcheck: String(App.prefs.get('spellcheck', true)) });
      ta.value = value || '';
      ta.setAttribute('dir', 'auto');
      const post = () => { const v = ta.value.trim(); if (v) onPost(v); };
      ta.addEventListener('input', () => { autosize(ta); if (buttons.post) buttons.post.disabled = !ta.value.trim(); });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && isMod(e)) { e.preventDefault(); post(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(ta); }
      });
      if (buttons.post) { buttons.post.disabled = !ta.value.trim(); buttons.post.addEventListener('click', post); }
      return ta;
    },
    replyBox(c) {
      const send = el('button', { class: 'cc-send', html: App.icon('send'), 'aria-label': t('cmt.post') });
      send.dataset.tip = t('cmt.post');
      send.dataset.sc = App.isMac ? '⌘↩' : 'Ctrl+Enter';
      const ta = C.textBox(t('cmt.replyPh'), '', (v) => C.reply(c.id, v), (x) => { x.value = ''; autosize(x); x.blur(); E().focus(); }, { post: send });
      return el('div', { class: 'cc-box' }, ta, send);
    },
    editBox(c, rp) {
      const save = el('button', { class: 'btn small primary', text: t('cmt.save') });
      const cancel = el('button', { class: 'btn small', text: t('cmt.cancel') });
      const done = () => { C.editing = null; };
      const ta = C.textBox('', (rp || c).text, (v) => { done(); if (v !== (rp || c).text) C.edit(c.id, rp && rp.id, v); else C.refresh(true); }, () => { done(); C.refresh(true); }, { post: save });
      cancel.addEventListener('click', () => { done(); C.refresh(true); });
      setTimeout(() => autosize(ta), 0);
      return el('div', { class: 'cc-edit' }, ta, el('div', { class: 'cc-actions' }, cancel, save));
    },
    draftCard() {
      const card = el('div', { class: 'cmt-card on draft', role: 'group' });
      const post = el('button', { class: 'btn small primary', text: t('cmt.post') });
      const cancel = el('button', { class: 'btn small', text: t('cmt.cancel') });
      const ta = C.textBox(t('cmt.placeholder'), C.draft ? C.draft.text : '', (v) => C.postDraft(v), () => C.cancelDraft(), { post });
      ta.addEventListener('input', () => { if (C.draft) C.draft.text = ta.value; });
      ta.addEventListener('blur', () => setTimeout(() => {
        if (C.draft && !card.contains(document.activeElement) && !ta.value.trim()) C.cancelDraft(true), C.refresh(true);
      }, 200));
      cancel.addEventListener('click', () => C.cancelDraft());
      card.append(el('div', { class: 'cc-head' }, avatar(App.user.name()), el('div', { class: 'cc-who' }, el('b', { text: App.user.name() }))),
        ta, el('div', { class: 'cc-actions' }, el('span', { class: 'cc-hint', text: App.isMac ? '⌘↩' : 'Ctrl+Enter' }), cancel, post));
      return card;
    },

    /** Lay the cards out next to their anchors without overlapping (the active card sits exactly at its anchor). */
    position() {
      if (!col || col.hidden) return;
      const L = App.layout;
      const z = L.view === 'web' ? 1 : L.zoom;
      const dr = document.getElementById('docroot').getBoundingClientRect();
      const yOf = (rect) => (rect ? (rect.top - dr.top) / z - 6 : 0);
      const items = [];
      for (const c of C.list()) {
        const rec = cards.get(c.id);
        const s = C.spans(c.id)[0];
        if (!rec || !s) continue;
        const rs = s.getClientRects();
        items.push({ el: rec.el, y: yOf(rs.length ? rs[0] : App.track.visibleRect(s)), id: c.id });
      }
      if (C.draft && draftEl && !C.draft.range.collapsed) {
        const rs = C.draft.range.getClientRects();
        items.push({ el: draftEl, y: yOf(rs.length ? rs[0] : Sel.rectOf(C.draft.range)), id: '#draft' });
      }
      items.sort((a, b) => a.y - b.y);
      const hs = items.map((it) => it.el.offsetHeight);
      const tops = [];
      const G = 10;
      const act = items.findIndex((it) => it.id === (C.draft ? '#draft' : C.active));
      if (act >= 0) {
        tops[act] = Math.max(0, items[act].y);
        for (let i = act - 1; i >= 0; i--) tops[i] = Math.max(0, Math.min(items[i].y, tops[i + 1] - G - hs[i]));
        for (let i = 1; i < items.length; i++) {
          if (i > act) tops[i] = Math.max(items[i].y, tops[i - 1] + hs[i - 1] + G);
          else if (tops[i] < tops[i - 1] + hs[i - 1] + G) tops[i] = tops[i - 1] + hs[i - 1] + G;
        }
      } else {
        let bottom = -Infinity;
        items.forEach((it, i) => { tops[i] = Math.max(0, it.y, bottom + G); bottom = tops[i] + hs[i]; });
      }
      items.forEach((it, i) => {
        const top = Math.round(tops[i]) + 'px';
        if (it.el.style.top) { it.el.style.top = top; return; }
        it.el.style.transition = 'none'; // a new card appears in place; existing ones glide
        it.el.style.top = top;
        void it.el.offsetHeight;
        it.el.style.transition = '';
      });
      const b = items.length ? tops[items.length - 1] + hs[items.length - 1] : 0;
      if (Math.abs(b - C._bottom) > 1) {
        C._bottom = b;
        const root = document.getElementById('docroot');
        if (b + 24 > root.offsetHeight) L.applyZoom();
      }
    },
    /** Put the column beside the page (called by App.layout.applyZoom). */
    place(left, z) {
      if (!col) return;
      col.style.left = left + 'px';
      col.style.width = MW + 'px';
      col.style.transform = z === 1 ? '' : `scale(${z})`;
      col.style.setProperty('--cc-shift', C.side() === 'left' ? '8px' : '-8px'); // the active card leans towards the page
    },
    reveal(card) {
      const ws = document.getElementById('workspace');
      const r = card.getBoundingClientRect(), w = ws.getBoundingClientRect();
      if (r.top < w.top + 20 || r.bottom > w.bottom - 20) ws.scrollTop += r.top - w.top - w.height / 3;
    },
  };
  export const comments = C;

  App.commands.registerAll({
    newComment: { label: 'cmd.newComment', tip: 'tip.newComment', icon: 'commentAdd', shortcut: App.isMac ? 'Mod+Alt+A' : 'Mod+Alt+M', run: () => C.add(), enabled: (s) => !s.hf },
    deleteComment: { label: 'cmd.deleteComment', tip: 'tip.deleteComment', icon: 'commentDel', run: () => C.removeCurrent(), enabled: () => C.count() > 0 },
    deleteAllComments: { label: 'cmd.deleteAllComments', icon: 'commentDel', run: () => C.removeAll(false), enabled: () => C.count() > 0 },
    deleteResolved: { label: 'cmd.deleteResolved', icon: 'commentDel', run: () => C.removeAll(true), enabled: () => Object.values(C.data()).some((c) => c.done) },
    prevComment: { label: 'cmd.prevComment', tip: 'tip.prevComment', icon: 'commentPrev', run: () => C.go(-1), enabled: () => C.count() > 0 },
    nextComment: { label: 'cmd.nextComment', tip: 'tip.nextComment', icon: 'commentNext', run: () => C.go(1), enabled: () => C.count() > 0 },
    showComments: { label: 'cmd.showComments', tip: 'tip.showComments', icon: 'commentShow', run: () => C.toggle(), active: () => C.visible },
    replyComment: { label: 'ctx.replyComment', icon: 'commentAdd', run: (id) => C.focusReply(id) },
  });
}

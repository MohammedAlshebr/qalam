/* Qalam (قلم) — core namespace, event bus, utilities, preferences.
 * Every other module attaches itself to the global `App` object.
 * Load order is defined in index.html. */
(function () {
  'use strict';

  window.addEventListener('error', (e) => { (window.__errs = window.__errs || []).push(String(e.message) + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', (e) => { (window.__errs = window.__errs || []).push('promise: ' + ((e.reason && e.reason.stack) || e.reason)); });

  const App = (window.App = {
    name: 'Qalam',
    version: '1.0.0',
    isMac: /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    modules: {},
  });

  /* ---------------- Event bus ---------------- */
  const handlers = {};
  App.on = function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return fn; };
  App.off = function (ev, fn) { handlers[ev] = (handlers[ev] || []).filter((f) => f !== fn); };
  App.emit = function (ev, ...args) {
    (handlers[ev] || []).slice().forEach((fn) => {
      try { fn(...args); } catch (e) { console.error('[App.emit ' + ev + ']', e); }
    });
  };

  /* ---------------- Utilities ---------------- */
  const U = (App.util = {
    $: (sel, root) => (root || document).querySelector(sel),
    $$: (sel, root) => Array.from((root || document).querySelectorAll(sel)),

    /** Tiny DOM builder: el('div', {class:'x', onclick: fn}, child1, 'text') */
    el(tag, attrs, ...children) {
      const e = document.createElement(tag);
      if (attrs) {
        for (const k in attrs) {
          const v = attrs[k];
          if (v == null || v === false) continue;
          if (k === 'class') e.className = v;
          else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
          else if (k === 'html') e.innerHTML = v;
          else if (k === 'text') e.textContent = v;
          else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
          else if (k === 'dataset') Object.assign(e.dataset, v);
          else e.setAttribute(k, v === true ? '' : v);
        }
      }
      for (const c of children.flat()) {
        if (c == null || c === false) continue;
        e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
      }
      return e;
    },

    debounce(fn, ms) {
      let t;
      const d = function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
      d.cancel = () => clearTimeout(t);
      d.flush = (...a) => { clearTimeout(t); fn(...a); };
      return d;
    },

    /** Run at most once per animation frame. */
    rafThrottle(fn) {
      let queued = false;
      return function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; fn(); });
      };
    },

    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    uid: (p) => (p || 'id') + Math.random().toString(36).slice(2, 9),
    escapeHTML: (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),

    /* Units. Internally the document geometry is stored in points (pt). */
    ptToPx: (pt) => (pt * 96) / 72,
    pxToPt: (px) => (px * 72) / 96,
    ptToCm: (pt) => (pt / 72) * 2.54,
    cmToPt: (cm) => (cm / 2.54) * 72,
    ptToIn: (pt) => pt / 72,
    inToPt: (inch) => inch * 72,
    round: (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d,

    /** Does the string contain right-to-left script characters (Arabic, Hebrew, ...)? */
    hasRTL: (s) => /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s),
    /** Direction of the first strong character, or null. */
    strongDir(s) {
      const m = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]|[֐-ࣿיִ-﷿ﹰ-﻿]/.exec(s || '');
      if (!m) return null;
      return U.hasRTL(m[0]) ? 'rtl' : 'ltr';
    },

    downloadBlob(blob, name) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    },

    readFile(file, as) {
      return new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = () => rej(r.error);
        if (as === 'dataURL') r.readAsDataURL(file);
        else if (as === 'text') r.readAsText(file);
        else r.readAsArrayBuffer(file);
      });
    },

    bytesToBase64(bytes) {
      let s = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      return btoa(s);
    },
    base64ToBytes(b64) {
      const s = atob(b64);
      const out = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
      return out;
    },

    /** Promise wrapper around a tiny IndexedDB key/value store (used for autosave & recent files). */
    idb: (function () {
      let dbp = null;
      function db() {
        if (!dbp) {
          dbp = new Promise((res, rej) => {
            try {
              const r = indexedDB.open('qalam', 1);
              r.onupgradeneeded = () => r.result.createObjectStore('kv');
              r.onsuccess = () => res(r.result);
              r.onerror = () => rej(r.error);
            } catch (e) { rej(e); }
          });
        }
        return dbp;
      }
      function tx(mode, fn) {
        return db().then((d) => new Promise((res, rej) => {
          const t = d.transaction('kv', mode);
          const req = fn(t.objectStore('kv'));
          t.oncomplete = () => res(req && req.result);
          t.onerror = () => rej(t.error);
        }));
      }
      return {
        get: (k) => tx('readonly', (s) => s.get(k)).catch(() => undefined),
        set: (k, v) => tx('readwrite', (s) => s.put(v, k)).catch((e) => console.warn('idb', e)),
        del: (k) => tx('readwrite', (s) => s.delete(k)).catch(() => {}),
      };
    })(),
  });

  /* ---------------- Preferences (per user, localStorage) ---------------- */
  const PREF_KEY = 'qalam.prefs';
  let prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (e) { prefs = {}; }
  App.prefs = {
    get(k, def) { return k in prefs ? prefs[k] : def; },
    set(k, v) {
      prefs[k] = v;
      try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
      App.emit('pref:' + k, v);
    },
  };

  /* ---------------- Native (macOS app) bridge ----------------
   * When running inside the Qalam macOS app, window.webkit.messageHandlers.qalam exists.
   * JS -> native: App.native.call(cmd, payload) returns a Promise.
   * native -> JS: the app calls App.native.receive({...}). */
  const pending = {};
  let seq = 0;
  App.native = {
    available: !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.qalam),
    post(msg) {
      if (this.available) window.webkit.messageHandlers.qalam.postMessage(msg);
    },
    call(cmd, payload) {
      return new Promise((resolve) => {
        const id = ++seq;
        pending[id] = resolve;
        this.post(Object.assign({ cmd, id }, payload || {}));
      });
    },
    reply(id, result) {
      const fn = pending[id];
      delete pending[id];
      if (fn) fn(result);
    },
    receive(msg) {
      App.emit('native:' + msg.type, msg);
    },
  };
})();

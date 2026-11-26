/* Qalam (قلم) — core namespace, event bus, utilities, preferences.
 * Every other module adds itself to the `App` namespace (one `namespace App { … }` block per file; its exports are
 * the module, everything else in the block is private to that file). Load order is defined in index.html. */
namespace App {
  window.addEventListener('error', (e) => { (window.__errs = window.__errs || []).push(String(e.message) + ' @' + String(e.filename || '').split('/').pop() + ':' + e.lineno); });
  window.addEventListener('unhandledrejection', (e) => { (window.__errs = window.__errs || []).push('promise: ' + ((e.reason && e.reason.stack) || e.reason)); });

  export const name = 'Qalam';
  export const version = '1.0.0';
  export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  export const modules: Record<string, unknown> = {};

  /* ---------------- Event bus ---------------- */
  export type Handler = (...args: any[]) => void;
  const handlers: Record<string, Handler[]> = {};
  export function on<F extends Handler>(ev: string, fn: F): F { (handlers[ev] = handlers[ev] || []).push(fn); return fn; }
  export function off(ev: string, fn: Handler) { handlers[ev] = (handlers[ev] || []).filter((f) => f !== fn); }
  export function emit(ev: string, ...args: any[]) {
    (handlers[ev] || []).slice().forEach((fn) => {
      try { fn(...args); } catch (e) { console.error('[App.emit ' + ev + ']', e); }
    });
  }

  /* ---------------- Symbol fonts (util.symbolText) ---------------- */
  /** Character codes of Word's symbol fonts → the Unicode characters they draw. Symbol is Adobe's Symbol encoding (Greek
   *  letters and maths; its digits and most punctuation are plain ASCII); Wingdings and Wingdings 2 hold the symbols
   *  Word uses for bullets, arrows, check marks and form boxes. Codes missing here have no reliable equivalent. */
  const SYMBOL_FONTS: Record<string, Record<number, string>> = (() => {
    const rows = (start: number, ...lines: string[]) => { const m: Record<number, string> = {}; lines.forEach((s, i) => Array.from(s).forEach((ch, k) => { if (ch !== ' ') m[start + i * 16 + k] = ch; })); return m; };
    const symbol: Record<number, string> = {};
    for (let c = 0x20; c < 0x7f; c++) symbol[c] = String.fromCharCode(c); // digits and punctuation are ASCII
    Object.assign(symbol, { 0x22: '∀', 0x24: '∃', 0x27: '∋', 0x2a: '∗', 0x2d: '−', 0x40: '≅', 0x5c: '∴', 0x5e: '⊥', 0x60: '‾', 0x7e: '∼' });
    Array.from('ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ').forEach((ch, i) => { symbol[0x41 + i] = ch; });
    Array.from('αβχδεφγηιϕκλμνοπθρστυϖωξψζ').forEach((ch, i) => { symbol[0x61 + i] = ch; });
    Object.assign(symbol, rows(0xa0, '€ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓', '°±″≥×∝∂•÷≠≡≈…⏐⎯↵', 'ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉', '∠∇®©™∏√⋅¬∧∨⇔⇐⇑⇒⇓', '◊⟨®©™∑⎛⎜⎝⎡⎢⎣⎧⎨⎩⎪', ' ⟩∫⌠⎮⌡⎞⎟⎠⎤⎥⎦⎫⎬⎭'));
    const wingdings: Record<number, string> = {
      0x22: '✂', 0x23: '✁', 0x28: '☎', 0x29: '✆', 0x2a: '✉', 0x36: '⌛', 0x3e: '✇', 0x3f: '✍', 0x41: '✌', 0x42: '👌', 0x43: '👍', 0x44: '👎',
      0x45: '☜', 0x46: '☞', 0x47: '☝', 0x48: '☟', 0x4a: '☺', 0x4b: '😐', 0x4c: '☹', 0x4d: '💣', 0x4e: '☠', 0x51: '✈', 0x52: '☼', 0x53: '💧',
      0x54: '❄', 0x56: '✞', 0x58: '✠', 0x59: '✡', 0x5a: '☪', 0x5b: '☯', 0x5c: 'ॐ', 0x5d: '☸', 0x6c: '●', 0x6e: '■', 0x6f: '□', 0x71: '❑',
      0x72: '❒', 0x73: '⬧', 0x74: '⧫', 0x75: '◆', 0x76: '❖', 0x77: '⬥', 0x78: '⌧', 0x7a: '⌘', 0x7b: '❀', 0x7c: '✿', 0x7d: '❝', 0x7e: '❞',
      0x9f: '•', 0xa1: '○', 0xa4: '◉', 0xa5: '◎', 0xa7: '▪', 0xa8: '◻', 0xaa: '✦', 0xab: '★', 0xac: '✶', 0xad: '✴', 0xae: '✹', 0xaf: '✵',
      0xb1: '⌖', 0xb5: '✪', 0xb6: '✰', 0xd5: '⌫', 0xd6: '⌦', 0xd8: '➢', 0xe8: '➔', 0xef: '⇦', 0xf0: '⇨', 0xf1: '⇧', 0xf2: '⇩', 0xf3: '⬄',
      0xf4: '⇳', 0xfb: '✗', 0xfc: '✓', 0xfd: '☒', 0xfe: '☑',
    };
    Array.from('♈♉♊♋♌♍♎♏♐♑♒♓').forEach((ch, i) => { wingdings[0x5e + i] = ch; });
    Array.from('①②③④⑤⑥⑦⑧⑨⑩').forEach((ch, i) => { wingdings[0x81 + i] = ch; });
    Array.from('❶❷❸❹❺❻❼❽❾❿').forEach((ch, i) => { wingdings[0x8c + i] = ch; });
    const wingdings2: Record<number, string> = { 0x4f: '✗', 0x50: '✓', 0x52: '☑', 0x54: '☒', 0xa3: '☐' }; // form check marks and boxes
    return { symbol, wingdings, 'wingdings 2': wingdings2 };
  })();

  /* ---------------- Utilities ---------------- */
  /** Tiny DOM builder: el('div', {class:'x', onclick: fn}, child1, 'text') — typed by tag: el('input') is an HTMLInputElement. */
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Record<string, any> | null, ...children: any[]): HTMLElementTagNameMap[K];
  function el(tag: string, attrs?: Record<string, any> | null, ...children: any[]): HTMLElement;
  function el(tag: string, attrs?: Record<string, any> | null, ...children: any[]): HTMLElement {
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
  }

  export const util = {
    $: <E extends Element = HTMLElement>(sel: string, root?: ParentNode | null) => (root || document).querySelector<E>(sel),
    $$: <E extends Element = HTMLElement>(sel: string, root?: ParentNode | null) => Array.from((root || document).querySelectorAll<E>(sel)),

    el,

    debounce<A extends any[]>(fn: (...a: A) => void, ms: number) {
      let t: ReturnType<typeof setTimeout>;
      const d = function (this: unknown, ...a: A) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); } as ((...a: A) => void) & { cancel(): void; flush(...a: A): void };
      d.cancel = () => clearTimeout(t);
      d.flush = (...a: A) => { clearTimeout(t); fn(...a); };
      return d;
    },

    /** Run at most once per animation frame. */
    rafThrottle(fn: () => void) {
      let queued = false;
      return function () {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; fn(); });
      };
    },

    clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)),
    uid: (p?: string) => (p || 'id') + Math.random().toString(36).slice(2, 9),
    escapeHTML: (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),

    /* Units. Internally the document geometry is stored in points (pt). */
    ptToPx: (pt: number) => (pt * 96) / 72,
    pxToPt: (px: number) => (px * 72) / 96,
    ptToCm: (pt: number) => (pt / 72) * 2.54,
    cmToPt: (cm: number) => (cm / 2.54) * 72,
    ptToIn: (pt: number) => pt / 72,
    inToPt: (inch: number) => inch * 72,
    round: (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d,

    /** Does the string contain right-to-left script characters (Arabic, Hebrew, ...)? */
    hasRTL: (s: string) => /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s),
    /** Direction of the first strong character, or null. */
    strongDir(s: string | null | undefined): 'rtl' | 'ltr' | null {
      const m = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]|[֐-ࣿיִ-﷿ﹰ-﻿]/.exec(s || '');
      if (!m) return null;
      return U.hasRTL(m[0]) ? 'rtl' : 'ltr';
    },

    /** Text written in a symbol font (Symbol, Wingdings, Wingdings 2), as Word stores it: character codes the font draws
     *  as symbols, often moved to U+F020–U+F0FF. Returns the Unicode characters those codes show; mapped is false when
     *  some code has no known character (it comes back as the plain code, which the font itself draws where installed). */
    symbolText(text: string, font: string | null | undefined): { text: string; mapped: boolean } {
      const table = SYMBOL_FONTS[(font || '').toLowerCase().replace(/\s+/g, ' ').trim()];
      if (!table || !text) return { text, mapped: false };
      let out = '', mapped = true;
      for (const ch of text) {
        let c = ch.codePointAt(0);
        if (c >= 0xf020 && c <= 0xf0ff) c -= 0xf000;
        const m = c < 0x100 ? table[c] : undefined;
        if (m) out += m;
        else { out += c < 0x100 ? String.fromCharCode(c) : ch; if (!/\s/.test(ch)) mapped = false; }
      }
      return { text: out, mapped };
    },
    isSymbolFont: (font: string | null | undefined) => !!SYMBOL_FONTS[(font || '').toLowerCase().replace(/\s+/g, ' ').trim()],

    downloadBlob(blob: Blob, name: string) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    },

    readFile(file: Blob, as?: 'dataURL' | 'text' | 'arrayBuffer'): Promise<any> {
      return new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = () => rej(r.error);
        if (as === 'dataURL') r.readAsDataURL(file);
        else if (as === 'text') r.readAsText(file);
        else r.readAsArrayBuffer(file);
      });
    },

    bytesToBase64(bytes: Uint8Array) {
      let s = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
      return btoa(s);
    },
    base64ToBytes(b64: string) {
      const s = atob(b64);
      const out = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
      return out;
    },

    /** Promise wrapper around a tiny IndexedDB key/value store (used for autosave & recent files). */
    idb: (function () {
      let dbp: Promise<IDBDatabase> | null = null;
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
      function tx(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<any> {
        return db().then((d) => new Promise((res, rej) => {
          const t = d.transaction('kv', mode);
          const req = fn(t.objectStore('kv'));
          t.oncomplete = () => res(req && req.result);
          t.onerror = () => rej(t.error);
        }));
      }
      return {
        get: (k: string): Promise<any> => tx('readonly', (s) => s.get(k)).catch(() => undefined),
        set: (k: string, v: unknown) => tx('readwrite', (s) => s.put(v, k)).catch((e) => console.warn('idb', e)),
        del: (k: string) => tx('readwrite', (s) => s.delete(k)).catch(() => {}),
      };
    })(),
  };
  const U = util;

  /* ---------------- Preferences (per user, localStorage) ---------------- */
  const PREF_KEY = 'qalam.prefs';
  let prefStore: Record<string, any> = {};
  try { prefStore = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (e) { prefStore = {}; }
  export const prefs = {
    get(k: string, def?: any): any { return k in prefStore ? prefStore[k] : def; },   // stored as JSON: any value
    set(k: string, v: unknown) {
      prefStore[k] = v;
      try { localStorage.setItem(PREF_KEY, JSON.stringify(prefStore)); } catch (e) { /* ignore */ }
      App.emit('pref:' + k, v);
    },
  };

  /* ---------------- Native (macOS app) bridge ----------------
   * When running inside the Qalam macOS app, window.webkit.messageHandlers.qalam exists.
   * JS -> native: App.native.call(cmd, payload) returns a Promise.
   * native -> JS: the app calls App.native.receive({...}). */
  export interface NativeMessage { type: string; [key: string]: any }
  const pending: Record<number, (result: any) => void> = {};
  let seq = 0;
  const nativeHandler = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.qalam;
  export const native = {
    available: !!nativeHandler,
    /** In the Mac app, which draws real macOS glass behind the page: only there is the Liquid Glass look offered.
     *  A browser, or the Windows app (its bridge says shell: 'windows'), could only imitate it with CSS blur,
     *  which looks different and moves less smoothly. */
    glass: !!nativeHandler && nativeHandler.shell !== 'windows',
    /** Which window of the Mac app this is (0 = the first one); set by the native "init" message. */
    windowIndex: 0,
    /** The Mac account's full name, used as the default author name. */
    userName: '',
    /** Set by main.ts; the native app asks before closing a window (resolves true to close). */
    requestClose: null as null | ((quitting?: boolean) => Promise<boolean>),
    isDirty: null as null | (() => boolean),
    post(msg: Record<string, unknown>) {
      if (this.available) window.webkit.messageHandlers.qalam.postMessage(msg);
    },
    call(cmd: string, payload?: Record<string, unknown>): Promise<any> {
      return new Promise((resolve) => {
        const id = ++seq;
        pending[id] = resolve;
        this.post(Object.assign({ cmd, id }, payload || {}));
      });
    },
    reply(id: number, result: unknown) {
      const fn = pending[id];
      delete pending[id];
      if (fn) fn(result);
    },
    receive(msg: NativeMessage) {
      App.emit('native:' + msg.type, msg);
    },
  };
}

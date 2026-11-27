/* Qalam — documents & files: formats registry, new/open/save/save as, autosave & recovery, recent files,
 * window title and the bridge to the macOS app (native open/save panels).
 *
 * Add a file format:
 *   App.formats.register({ id: 'md', ext: ['md'], label: 'fmt.md', icon: 'txt', mime: 'text/markdown',
 *     open: async (arrayBuffer, name) => ({ html, header, footer, settings, title }),
 *     save: async (doc) => Blob });                         */
namespace App {
  const U = App.util, t = App.t;
  const E = () => App.editor;

  /* ---------------- formats ---------------- */
  const Formats = {
    list: [],
    register(f) { this.list.push(f); return f; },
    get(id) { return this.list.find((f) => f.id === id); },
    byExt(ext) { ext = (ext || '').toLowerCase(); return this.list.find((f) => f.open && f.ext.includes(ext)); },
    byName(name) { return this.byExt((name || '').split('.').pop()); },
    byFile(file) { return this.byName(file && file.name); },
    accept() { return this.list.filter((f) => f.open).map((f) => f.ext.map((e) => '.' + e).join(',')).join(','); },
  };
  export const formats = Formats;

  function decodeText(buf) {
    const bytes = new Uint8Array(buf);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^﻿/, ''); }
    catch (e) {
      try { return new TextDecoder('windows-1256').decode(bytes); } catch (e2) { return new TextDecoder().decode(bytes); }
    }
  }

  Formats.register({
    id: 'docx', ext: ['docx'], label: 'fmt.docx', desc: 'fmt.docx.desc', icon: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    open: (buf) => App.docx.import(buf),
    save: (doc) => App.docx.export(doc),
  });

  Formats.register({
    id: 'html', ext: ['html', 'htm'], label: 'fmt.html', desc: 'fmt.html.desc', icon: 'html', mime: 'text/html',
    async open(buf) {
      let text = decodeText(buf);
      const cs = /<meta[^>]+charset=["']?([\w-]+)/i.exec(text.slice(0, 2048));
      if (cs && !/utf-?8/i.test(cs[1])) { try { text = new TextDecoder(cs[1]).decode(new Uint8Array(buf)); } catch (e) { /* keep */ } }
      const d = new DOMParser().parseFromString(text, 'text/html');
      const settings = Files.defaultSettings();
      let header = '', footer = '', comments = {}, track = false;
      const meta = d.getElementById('qalam-doc');
      if (meta) {
        try { const j = JSON.parse(meta.textContent); Object.assign(settings, j.settings || {}); header = j.header || ''; footer = j.footer || ''; comments = j.comments || {}; track = !!j.track; } catch (e) { /* ignore */ }
      } else {
        const dir = (d.documentElement.getAttribute('dir') || d.body.getAttribute('dir') || '').toLowerCase();
        settings.dir = dir === 'ltr' || dir === 'rtl' ? dir : U.strongDir(d.body.textContent) || settings.dir;
      }
      const page = d.querySelector('.page.doc') || d.body;
      const review = { review: !!meta }; // our own files keep tracked changes and comment anchors
      const html = App.sanitize.fragmentToHTML(App.sanitize.html(page.innerHTML, review));
      const clean = (h) => (h ? App.sanitize.fragmentToHTML(App.sanitize.html(h)) : '');
      return { html, header: clean(header), footer: clean(footer), settings, comments, track, title: (d.title || '').trim() };
    },
    async save(doc) {
      const g = App.layout.geom(), s = doc.settings;
      const json = JSON.stringify({ app: 'Qalam', version: App.version, settings: s, header: doc.header || '', footer: doc.footer || '', comments: doc.comments || {}, track: !!doc.track }).replace(/</g, '\\u003c');
      const page = `@page { size: ${g.PW / 96}in ${g.PH / 96}in; margin: ${s.margins.top}pt ${s.margins.right}pt ${s.margins.bottom}pt ${s.margins.left}pt; }`;
      // tables with a table style get the classes and CSS that show it in any browser (Qalam works them out again)
      let body = App.tableStyles ? App.tableStyles.decorateHTML(doc.html) : doc.html;
      if (App.toc) body = App.toc.fillHTML(body); // tables of contents with their entries, for other programs
      if (App.columns) body = App.columns.styleHTML(body); // sections in columns
      const tableCSS = App.tableStyles ? App.tableStyles.cssFor(body) : '';
      const html = `<!DOCTYPE html>
<html lang="${App.i18n.textLang(s.dir)}" dir="${s.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="Qalam ${App.version}">
<title>${U.escapeHTML(doc.title || '')}</title>
<script type="application/json" id="qalam-doc">${json}</script>
<style>
html { background: #e8e8e8; }
body { margin: 0; padding: 24px 0; }
.page { background: #fff; box-sizing: border-box; width: ${g.PW}px; min-height: ${g.PH}px; margin: 0 auto; padding: ${g.MT}px ${g.MR}px ${g.MB}px ${g.ML}px; box-shadow: 0 1px 4px rgba(0,0,0,.2); }
.page .page-break { break-after: page; border-top: 1px dashed #bbb; margin: 12pt 0; }
.page .toc .toc-e[data-tabs] { display: flex; align-items: baseline; } /* a table of contents: page numbers at the end, after their leader */
.page .toc .toc-e[data-tabs] .toc-t { flex: 1; display: flex; align-items: baseline; }
.page .toc .toc-e[data-tabs$=":dot"] .toc-t::after, .page .toc .toc-e[data-tabs$=":hyphen"] .toc-t::after, .page .toc .toc-e[data-tabs$=":underscore"] .toc-t::after { content: ""; flex: 1; min-width: 1em; margin: 0 .25em; border-bottom: 1.5px dotted currentColor; }
.page .toc .toc-e[data-tabs$=":hyphen"] .toc-t::after { border-bottom-style: dashed; } .page .toc .toc-e[data-tabs$=":underscore"] .toc-t::after { border-bottom-style: solid; }
${App.docCSS}
${tableCSS}${page}
@media print { html { background: none; } body { padding: 0; } .page { width: auto; min-height: 0; padding: 0; margin: 0; box-shadow: none; } .page .page-break { border: none; margin: 0; } .doc table.tbl-plain td { border-color: transparent; } }
</style>
</head>
<body>
<div class="page doc" dir="${s.dir}" style="font-family: ${App.layout.fontStack(s.font).replace(/"/g, "'")}; font-size: ${s.fontSize}pt;">
${body}
${App.notes ? App.notes.htmlList(doc.html) : ''}
</div>
</body>
</html>`;
      return new Blob([html], { type: 'text/html;charset=utf-8' });
    },
  });

  Formats.register({
    id: 'txt', ext: ['txt', 'text', 'md', 'markdown', 'csv'], label: 'fmt.txt', desc: 'fmt.txt.desc', icon: 'txt', mime: 'text/plain',
    async open(buf, name) {
      const text = decodeText(buf).replace(/\r\n?/g, '\n');
      const settings = Files.defaultSettings();
      settings.dir = U.strongDir(text) || settings.dir;
      const md = /\.(md|markdown)$/i.test(name || '');
      let html = '';
      let list = null;
      const closeList = () => { if (list) { html += `</${list}>`; list = null; } };
      text.split('\n').forEach((line) => {
        const d = U.strongDir(line);
        const dirAttr = d && d !== settings.dir ? ` dir="${d}"` : '';
        if (md) {
          let m;
          if ((m = /^(#{1,4})\s+(.*)$/.exec(line))) { closeList(); html += `<h${m[1].length}${dirAttr}>${inlineMd(m[2])}</h${m[1].length}>`; return; }
          if ((m = /^\s*[-*+]\s+(.*)$/.exec(line))) { if (list !== 'ul') { closeList(); html += '<ul>'; list = 'ul'; } html += `<li${dirAttr}>${inlineMd(m[1])}</li>`; return; }
          if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) { if (list !== 'ol') { closeList(); html += '<ol>'; list = 'ol'; } html += `<li${dirAttr}>${inlineMd(m[1])}</li>`; return; }
          if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { closeList(); html += '<hr>'; return; }
          closeList();
          html += line.trim() ? `<p${dirAttr}>${inlineMd(line)}</p>` : '';
          return;
        }
        html += line ? `<p${dirAttr}>${U.escapeHTML(line)}</p>` : '<p><br></p>';
      });
      closeList();
      return { html: html || '<p><br></p>', header: '', footer: '', settings, title: '' };
    },
    async save() {
      const c = E().el.cloneNode(true);
      c.querySelectorAll('.shape, .q-endnotes').forEach((s) => s.remove()); // shapes have no place in plain text
      let text = App.review.finalText(c).replace(/\n{3,}/g, '\n\n');
      const notes = App.notes ? App.notes.text() : ''; // footnotes and endnotes after the text
      if (notes) text = text.replace(/\s+$/, '') + '\n\n' + notes + '\n';
      return new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' });
    },
  });
  function inlineMd(s) {
    return U.escapeHTML(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<span style="font-family: Menlo, monospace">$1</span>')
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');
  }

  Formats.register({ id: 'pdf', ext: ['pdf'], label: 'fmt.pdf', desc: 'fmt.pdf.desc', icon: 'pdf', exportOnly: true, save: null });

  /* ---------------- document state ---------------- */
  /** Page setup and defaults of a document (saved with it). */
  export interface DocSettings {
    size: string; orientation: string; margins: { top: number; bottom: number; left: number; right: number };
    headerDist: number; footerDist: number; dir: string; font?: string; fontSize?: number; width?: number; height?: number;
    [key: string]: any;
  }
  /** The open document. */
  export interface DocInfo {
    title: string; fileName: string | null; format: string | null; handle: any; path: string | null; created: number;
    settings: DocSettings | null; header: string; footer: string; comments: Record<string, any>; track: boolean; untitledN?: number;
    /** The Title property of a Word file (File › Info), which is not its file name. */
    docTitle?: string;
  }
  export const doc: DocInfo = { title: '', fileName: null, format: null, handle: null, path: null, created: Date.now(), settings: null, header: '', footer: '', comments: {}, track: false };
  let untitled = 0;

  const Files = {
    launched: false,   // the installed web app was started with a file (see App.install)
    defaultSettings(): DocSettings {
      const ar = App.i18n.lang === 'ar';
      return {
        size: App.prefs.get('defPaper', 'A4'), orientation: 'portrait', margins: { top: 72, bottom: 72, left: 72, right: 72 },
        headerDist: 36, footerDist: 36, dir: App.prefs.get('defDir', ar ? 'rtl' : 'ltr'),
        font: App.prefs.get('defFont', 'Arial'), fontSize: App.prefs.get('defSize', ar ? 14 : 11),
      };
    },
    baseName() { return (App.doc.fileName || App.doc.title || 'document').replace(/\.[^.]+$/, ''); },
    displayName() { return App.doc.fileName ? App.doc.fileName.replace(/\.[^.]+$/, '') : App.doc.title; },

    /** Replace the current document with new content. */
    load(data, meta?) {
      meta = meta || {};
      if (E().hfActive) App.layout.exitHF(true);
      App.doc.settings = Object.assign(Files.defaultSettings(), data.settings || {});
      App.doc.settings.margins = Object.assign({ top: 72, bottom: 72, left: 72, right: 72 }, App.doc.settings.margins || {});
      App.doc.header = data.header || '';
      App.doc.footer = data.footer || '';
      App.doc.comments = JSON.parse(JSON.stringify(data.comments || {}));
      App.doc.track = !!data.track;
      App.doc.fileName = meta.fileName || null;
      App.doc.format = meta.format || null;
      App.doc.handle = meta.handle || null;
      App.doc.path = meta.path || null;
      App.doc.created = meta.created || Date.now();
      App.doc.untitledN = meta.title || meta.fileName ? null : ++untitled;
      App.doc.title = meta.title || (meta.fileName ? meta.fileName.replace(/\.[^.]+$/, '') : t('app.untitled', { n: App.doc.untitledN }));
      App.doc.docTitle = data.docTitle || '';
      E().setHTML(data.html);
      App.layout.applySettings();
      if (App.shapes) { App.shapes.exitText(true); App.shapes.deselect(); App.shapes.fixImported(); }
      App.history.reset();
      E().el.focus({ preventScroll: true });
      App.sel.caretStart(E().el.firstElementChild || E().el);
      document.getElementById('workspace').scrollTop = 0;
      E().updateState();
      App.emit('change', { load: true });
      App.emit('track', App.doc.track);
      Files.updateTitle();
    },

    async confirmDiscard() {
      if (!App.history.isDirty()) return true;
      const choice = await App.ui.confirm({
        message: t('msg.saveChanges', { name: Files.displayName() }), sub: t('msg.saveChangesSub'),
        buttons: [{ id: 'save', label: t('msg.save'), primary: true }, { id: 'discard', label: t('msg.dontSave') }, { id: 'cancel', label: t('msg.cancel') }],
      });
      if (choice === 'save') return Files.save();
      return choice === 'discard';
    },

    async newDoc(template) {
      if (App.native.available && !Files.isPristine()) { App.native.post({ cmd: 'newWindow', template: template ? template.id : null }); return; }
      if (!(await Files.confirmDiscard())) return;
      const tpl = template || { html: '<p><br></p>' };
      Files.load({ html: tpl.html, header: tpl.header || '', footer: tpl.footer || '', settings: Object.assign(Files.defaultSettings(), tpl.settings || {}) });
    },

    /** An empty, unmodified, never-saved document (Open can reuse this window). */
    isPristine() { return !App.history.isDirty() && !App.doc.fileName && E().isBlank() && !App.doc.header && !App.doc.footer; },

    pickLocal(accept, multiple?) {
      return new Promise<File[]>((resolve) => {
        const input = document.getElementById('file-input') as HTMLInputElement;
        input.value = '';
        input.accept = accept || '';
        input.multiple = !!multiple;
        input.onchange = () => resolve(Array.from(input.files || []));
        input.click();
      });
    },

    async open() {
      if (App.native.available) {
        const r = await App.native.call('open', { exts: Formats.list.filter((f) => f.open).flatMap((f) => f.ext) });
        if (r && r.ok) await Files.openData(r.name, U.base64ToBytes(r.data).buffer, { path: r.path });
        return;
      }
      if (window.showOpenFilePicker) {
        try {
          const [h] = await window.showOpenFilePicker({ types: [{ description: t('bs.open'), accept: { 'application/octet-stream': Formats.accept().split(',') } }] });
          const file = await h.getFile();
          await Files.openData(file.name, await file.arrayBuffer(), { handle: h });
          return;
        } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      const files = await Files.pickLocal(Formats.accept());
      if (files[0]) await Files.openFile(files[0]);
    },

    async openFile(file, meta?) { return Files.openData(file.name, await file.arrayBuffer(), meta || {}); },

    async openData(name, buf, meta) {
      meta = meta || {};
      const fmt = Formats.byName(name);
      if (!fmt) { App.ui.toast(t('msg.unsupported')); return false; }
      if (App.native.available && !Files.isPristine() && !meta.here) {
        App.native.post({ cmd: 'openInNewWindow', path: meta.path || null, name, data: meta.path ? null : U.bytesToBase64(new Uint8Array(buf)) });
        return true;
      }
      if (!meta.skipConfirm && !(await Files.confirmDiscard())) return false;
      try {
        const data = await fmt.open(buf, name);
        Files.load(data, { fileName: name, format: fmt.id, handle: meta.handle, path: meta.path });
        Files.addRecent();
        return true;
      } catch (e) {
        console.error(e);
        App.ui.toast(t('msg.openFailed') + ' ' + (e.message || ''));
        return false;
      }
    },

    payload() {
      return { html: E().getHTML(), header: App.doc.header || '', footer: App.doc.footer || '', settings: JSON.parse(JSON.stringify(App.doc.settings)), title: Files.displayName(), docTitle: App.doc.docTitle || '', created: App.doc.created,
        comments: JSON.parse(JSON.stringify(App.doc.comments || {})), track: !!App.doc.track };
    },

    /** Save (to the same file when possible). Returns true on success. */
    async save() {
      if (E().hfActive) App.layout.exitHF(true);
      const fmt = App.doc.format && Formats.get(App.doc.format);
      if (fmt && fmt.save && (App.doc.handle || App.doc.path)) return Files.write(fmt, false);
      return Files.saveAs('docx');
    },

    async saveAs(fmtId) {
      if (E().hfActive) App.layout.exitHF(true);
      if (fmtId === 'pdf') { App.commands.exec('exportPDF'); return false; }
      const fmt = Formats.get(fmtId || 'docx');
      return Files.write(fmt, true);
    },

    async write(fmt, saveAs) {
      let blob;
      try { blob = await fmt.save(Files.payload()); } catch (e) { console.error(e); App.ui.toast(t('msg.openFailed')); return false; }
      const name = Files.baseName() + '.' + fmt.ext[0];
      let savedName = name, ok = false;
      if (App.native.available) {
        const data = U.bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
        const r = await App.native.call('save', { name, ext: fmt.ext[0], data, path: !saveAs && App.doc.format === fmt.id ? App.doc.path : null });
        if (!r || !r.ok) return false;
        App.doc.path = r.path;
        savedName = r.name;
        ok = true;
      } else if (!saveAs && App.doc.handle && App.doc.format === fmt.id) {
        try { const w = await App.doc.handle.createWritable(); await w.write(blob); await w.close(); ok = true; } catch (e) { console.warn(e); }
      }
      if (!ok && !App.native.available) {
        if (window.showSaveFilePicker) {
          try {
            const h = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: t(fmt.label), accept: { [fmt.mime]: ['.' + fmt.ext[0]] } }] });
            const w = await h.createWritable(); await w.write(blob); await w.close();
            App.doc.handle = h;
            savedName = h.name;
            ok = true;
          } catch (e) { if (e && e.name === 'AbortError') return false; }
        }
        if (!ok) { U.downloadBlob(blob, name); ok = true; App.doc.handle = null; }
      }
      if (ok && fmt.id !== 'txt') {
        App.doc.fileName = savedName;
        App.doc.format = fmt.id;
        App.doc.title = savedName.replace(/\.[^.]+$/, '');
        App.history.markSaved();
        Files.autosave(true);
        Files.addRecent();
      }
      if (ok) App.ui.toast(t('msg.saved', { name: savedName }));
      Files.updateTitle();
      return ok;
    },

    async close() {
      if (App.native.available) { App.native.post({ cmd: 'close' }); return; }
      if (!(await Files.confirmDiscard())) return;
      Files.load({ html: '<p><br></p>' });
      U.idb.del('autosave');
    },

    openURL(url) {
      if (!url) return;
      if (App.native.available) App.native.post({ cmd: 'openURL', url });
      else window.open(url, '_blank', 'noopener');
    },

    updateTitle() {
      const dirty = App.history.isDirty();
      const name = Files.displayName();
      const title = name + ' - ' + t('app.name');
      // on the website a new, untouched document shows what Qalam is ("Qalam – free Arabic word processor…"), not
      // "Document1": search engines take the title of the page as it shows
      document.title = !App.native.available && Files.isPristine() ? t('app.pageTitle') : (dirty ? '• ' : '') + title;
      const el = document.getElementById('doc-title');
      if (el) { el.textContent = name; el.classList.toggle('dirty', dirty); el.title = App.doc.path || App.doc.fileName || ''; }
      if (App.native.available) App.native.post({ cmd: 'title', title: name, dirty, path: App.doc.path || null, pristine: Files.isPristine() });
    },

    /* ---------------- autosave / recovery ---------------- */
    autosave(clean?) {
      if (!App.prefs.get('autosave', true)) return;
      if (App.native.available && App.native.windowIndex) return;
      const p = Files.payload();
      U.idb.set('autosave', { data: p, dirty: !clean && App.history.isDirty(), fileName: App.doc.fileName, format: App.doc.format, path: App.doc.path, time: Date.now() });
    },
    async recover() {
      const a = await U.idb.get('autosave');
      if (!a || !a.dirty || !a.data || Files.launched) return false; // started with a file (installed web app): open that instead
      Files.load(a.data, { fileName: a.fileName, format: a.format, path: a.path, created: a.data.created, title: a.data.title });
      App.history.savedIndex = -1; // mark as modified
      Files.updateTitle();
      App.ui.toast(t('msg.recovered'), 4000);
      return true;
    },

    /* ---------------- recent documents ---------------- */
    async recent() { return (await U.idb.get('recent')) || []; },
    async addRecent() {
      const list = await Files.recent();
      const key = App.doc.path || App.doc.fileName;
      if (!key) return;
      const item: { key: string; title: string; fileName: string | null; format: string | null; path: string | null; time: number; data?: unknown } = { key, title: Files.displayName(), fileName: App.doc.fileName, format: App.doc.format, path: App.doc.path, time: Date.now() };
      if (!App.native.available) item.data = Files.payload();
      const next = [item].concat(list.filter((x) => x.key !== key)).slice(0, 8);
      U.idb.set('recent', next);
      if (App.native.available && App.doc.path) App.native.post({ cmd: 'noteRecent', path: App.doc.path });
    },
    async openRecent(item) {
      if (App.native.available && item.path) {
        const r = await App.native.call('read', { path: item.path });
        if (r && r.ok) return Files.openData(r.name, U.base64ToBytes(r.data).buffer, { path: item.path });
      }
      if (item.data) {
        if (!(await Files.confirmDiscard())) return false;
        Files.load(item.data, { fileName: item.fileName, format: item.format, title: item.title });
        return true;
      }
      App.ui.toast(t('msg.openFailed'));
      return false;
    },
  };
  export const files = Files;

  /* ---------------- events ---------------- */
  App.on('dirty', U.rafThrottle(() => Files.updateTitle()));
  App.on('lang', () => { if (App.doc.untitledN && !App.doc.fileName) App.doc.title = t('app.untitled', { n: App.doc.untitledN }); Files.updateTitle(); });
  App.on('change', U.debounce(() => Files.autosave(), 2500));
  setInterval(() => { if (App.history.isDirty()) Files.autosave(); }, 30000);
  window.addEventListener('beforeunload', (e) => {
    if (App.native.available) return;
    Files.autosave();
    if (App.history.isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });
  // open documents dropped anywhere on the window
  document.addEventListener('dragover', (e) => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    const doc = files.find((f) => Formats.byFile(f));
    if (doc && !/^image\//.test(doc.type)) { e.preventDefault(); Files.openFile(doc); }
    else if (files.length) e.preventDefault();
  });
  // messages from the macOS app
  App.on('native:openFile', (m) => Files.openData(m.name, U.base64ToBytes(m.data).buffer, { path: m.path, here: true, skipConfirm: m.skipConfirm }));
  App.on('native:menu', (m) => App.commands.exec(m.command, m.arg));
  App.on('native:saveForClose', async (m) => { const ok = await Files.save(); App.native.post({ cmd: 'closeAfterSave', ok, id: m.id }); });

  App.commands.registerAll({
    new: { label: 'cmd.new', icon: 'newDoc', shortcut: 'Mod+N', run: (tpl) => Files.newDoc(tpl) },
    open: { label: 'cmd.open', icon: 'open', shortcut: 'Mod+O', run: () => Files.open() },
    save: { label: 'cmd.save', icon: 'save', shortcut: 'Mod+S', run: () => Files.save() },
    saveAs: { label: 'cmd.saveAs', icon: 'save', shortcut: 'Mod+Shift+S', run: (fmt) => (typeof fmt === 'string' ? Files.saveAs(fmt) : App.backstage.open('saveAs')) },
    close: { label: 'cmd.close', icon: 'close', shortcut: App.native.available ? 'Mod+W' : null, run: () => Files.close() },
  });
}

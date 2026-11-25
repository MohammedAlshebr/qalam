// Qalam for Windows: an Electron shell around the web app in ../app, the Windows twin of mac/main.swift.
// The page talks to it exactly as it talks to the Mac app: preload.js provides window.webkit.messageHandlers.qalam,
// and replies go back through App.native.reply / App.native.receive.
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, protocol, net, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');

const APP_ROOT = app.isPackaged ? path.join(process.resourcesPath, 'app-web') : path.join(__dirname, '..', 'app');
/** What Qalam opens from a command line (the page opens more: src/io/files.ts). The installer registers .docx, and .html /
 *  .htm / .txt / .md under "Open with" only. */
const OPENABLE = ['.docx', '.html', '.htm', '.txt', '.md'];
const BLUE = '#2b579a';
/** Developer test runs (QALAM_TEST_JS, see runTestHookIfRequested) leave no trace, as on the Mac: private in-memory
 *  web storage, nothing added to the recent files. */
const isTestRun = !!process.env.QALAM_TEST_JS;

// Serve the web app from qalam://app/… so it has a real, stable origin (localStorage, fetch) like on the Mac.
protocol.registerSchemesAsPrivileged([
  { scheme: 'qalam', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

app.setAppUserModelId('com.qalam.app');   // the same as build.appId in package.json (taskbar, Start menu, recent files)
// One Qalam at a time: starting it again (a double-clicked document) hands the file to the running one ('second-instance').
// A test run is a separate process, like the Mac app's, so it never sends its files to a Qalam that is open.
if (!isTestRun && !app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

/** @type {Set<Doc>} */
const docs = new Set();
let nextIndex = 0;
let quitting = false;
let quitConfirmed = false;

function fileDict(p) {
  try { return { name: path.basename(p), path: p, data: fs.readFileSync(p).toString('base64') }; } catch (e) { return null; }
}
function isFile(p) { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }
/** The documents named on a command line ("Qalam.exe" "C:\…\Letter.docx", as Explorer starts it for a double-clicked
 *  file). cwd: the folder that command ran in, for relative paths. */
function filesFromArgv(argv, cwd) {
  return argv.slice(app.isPackaged ? 1 : 2)
    .filter((a) => !a.startsWith('-') && OPENABLE.includes(path.extname(a).toLowerCase()))
    .map((a) => path.resolve(cwd || process.cwd(), a))
    .filter(isFile);
}
function noteRecent(p) { if (!isTestRun) try { app.addRecentDocument(p); } catch (e) { /* ignore */ } }
// The few words the Windows app shows itself, in the page's interface language (the page says which: 'ready', 'lang').
const STRINGS = {
  ar: { documents: 'المستندات', allFiles: 'كل الملفات' },
  en: { documents: 'Documents', allFiles: 'All Files' },
  de: { documents: 'Dokumente', allFiles: 'Alle Dateien' },
};
/** The system's preferred languages, most preferred first (e.g. ['de-DE', 'en-US']), for the page's automatic language. */
function systemLanguages() {
  try { return app.getPreferredSystemLanguages(); } catch (e) { return [app.getLocale()]; }
}
/** Until the page says which language it shows: the first of the system's that Qalam has, else English (as on the Mac). */
let uiLang = 'en';
const T = (key) => (STRINGS[uiLang] || STRINGS.en)[key];
function extFilters(exts) {
  return exts && exts.length ? [{ name: T('documents'), extensions: exts }, { name: T('allFiles'), extensions: ['*'] }] : [];
}

class Doc {
  constructor(file, template) {
    this.index = nextIndex++;
    this.file = file;               // {name, path, data}: the document this window opens (handed over with "init")
    this.template = template;
    this.ready = false;             // the page has said "ready" and been sent "init"
    this.dirty = false;
    this.pageIsPristine = true;     // what the page said with its last "title": an untouched new document
    this.path = null;
    this.allowClose = false;
    const key = BrowserWindow.getFocusedWindow();
    const opts = {
      width: 1320, height: 880, minWidth: 820, minHeight: 560, show: false, backgroundColor: BLUE,
      title: uiLang === 'ar' ? 'قلم' : 'Qalam',
      icon: path.join(__dirname, 'build', 'icon.png'),
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true,
        session: appSession(),
        additionalArguments: ['--qalam-languages=' + systemLanguages().join(',')],
      },
    };
    if (key) { const [x, y] = key.getPosition(); opts.x = x + 28; opts.y = y + 28; opts.width = key.getSize()[0]; opts.height = key.getSize()[1]; }
    this.win = new BrowserWindow(opts);
    const wc = this.win.webContents;
    this.win.removeMenu();
    this.win.once('ready-to-show', () => { if (this.index === 0 || !key) this.win.maximize(); this.win.show(); });
    wc.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
    wc.on('will-navigate', (e, url) => { if (!url.startsWith('qalam://')) { e.preventDefault(); shell.openExternal(url); } });
    wc.on('render-process-gone', () => { this.ready = false; wc.reload(); });
    wc.on('before-input-event', (e, input) => {   // F12 / Ctrl+Shift+I: developer tools
      if (input.type === 'keyDown' && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) wc.toggleDevTools();
    });
    this.win.on('close', (e) => {
      if (this.allowClose || !this.dirty) return;
      e.preventDefault();
      this.js('App.native.requestClose(false)');
    });
    this.win.on('closed', () => { docs.delete(this); if (quitting) continueQuit(); });
    docs.add(this);
    this.win.loadURL('qalam://app/index.html');
  }

  /** Free for a file opened from Explorer: an untouched new document. Not once it has been given a file or a template,
   *  although its page reports the blank document it started with until that has loaded (as in mac/main.swift). */
  get pristine() { return this.pageIsPristine && !this.file && !this.template; }

  js(code) { if (!this.win.isDestroyed()) this.win.webContents.executeJavaScript(code).catch(() => {}); }
  send(obj) { this.js(`App.native.receive(${JSON.stringify(obj)})`); }
  reply(id, obj) { if (id != null) this.js(`App.native.reply(${JSON.stringify(id)}, ${JSON.stringify(obj)})`); }

  /** Opens a document in this window, which is taken at once: the next file gets a window of its own (openPath), even when
   *  several come together (Explorer starts Qalam once per selected file). Before the page is up the file waits for
   *  "init", which the page handles first: a document sent earlier would be replaced by the recovered or new one it brings. */
  openFile(p) {
    const f = fileDict(p);
    if (!f) return;
    noteRecent(p);
    this.file = f;
    if (this.ready) this.send(Object.assign({}, f, { type: 'openFile', skipConfirm: true }));
  }

  async handle(m) {
    const id = m.id;
    switch (m.cmd) {
      case 'ready': {
        if (STRINGS[m.lang]) uiLang = m.lang;
        const init = { type: 'init', windowIndex: this.index, userName: os.userInfo().username };
        if (this.file) init.file = this.file;
        if (this.template) init.template = this.template;
        this.send(init);
        this.ready = true;
        if (this.index === 0) this.runTestHookIfRequested();
        break;
      }
      case 'title':
        this.dirty = !!m.dirty;
        this.pageIsPristine = !!m.pristine;
        this.path = m.path || null;
        this.win.setTitle((m.dirty ? '• ' : '') + (m.title || '') + ' — قلم Qalam');
        if (process.platform === 'darwin') {   // macOS only (when the shell is tried out on a Mac)
          if (this.path) this.win.setRepresentedFilename(this.path);
          this.win.setDocumentEdited(this.dirty);
        }
        break;
      case 'open': {
        const r = await dialog.showOpenDialog(this.win, { properties: ['openFile'], filters: extFilters(m.exts) });
        const f = !r.canceled && r.filePaths[0] && fileDict(r.filePaths[0]);
        if (f) { noteRecent(f.path); this.reply(id, Object.assign(f, { ok: true })); } else this.reply(id, { ok: false });
        break;
      }
      case 'read': {
        const f = m.path && fileDict(m.path);
        this.reply(id, f ? Object.assign(f, { ok: true }) : { ok: false });
        break;
      }
      case 'save': {
        let target = m.path;
        if (!target) {
          const r = await dialog.showSaveDialog(this.win, {
            defaultPath: (m.name || 'document') + (m.ext ? '.' + m.ext : ''),
            filters: m.ext ? [{ name: m.ext.toUpperCase(), extensions: [m.ext] }] : [],
          });
          if (r.canceled || !r.filePath) { this.reply(id, { ok: false }); break; }
          target = r.filePath;
        }
        try {
          const tmp = target + '.qalam-tmp';
          fs.writeFileSync(tmp, Buffer.from(m.data || '', 'base64'));
          fs.renameSync(tmp, target);
          noteRecent(target);
          this.reply(id, { ok: true, path: target, name: path.basename(target) });
        } catch (e) {
          dialog.showMessageBox(this.win, { type: 'error', message: String(e.message || e) });
          this.reply(id, { ok: false });
        }
        break;
      }
      case 'print': await this.print(id, m); break;
      case 'openURL': if (m.url) shell.openExternal(m.url); break;
      case 'newWindow': new Doc(null, m.template || null); break;
      case 'openInNewWindow':
        if (m.path) new Doc(fileDict(m.path), null);
        else if (m.name && m.data) new Doc({ name: m.name, data: m.data }, null);
        break;
      case 'noteRecent': if (m.path) noteRecent(m.path); break;
      case 'paste': this.win.webContents.paste(); break;
      case 'close': this.win.close(); break;
      case 'closeNow': this.allowClose = true; this.win.close(); break;
      case 'closeCancelled': quitting = false; break;
      case 'lang': if (STRINGS[m.lang]) uiLang = m.lang; break;
      default: break;   // 'glass', 'look': Mac-only window effects
    }
  }

  /** Developer test hook, as in the Mac app: QALAM_TEST_JS=<script.js> [QALAM_TEST_OUT=<result.txt>]
   *  runs the script (an async function body) in the first window, saves its result, then quits. */
  runTestHookIfRequested() {
    const jsPath = process.env.QALAM_TEST_JS;
    if (!jsPath || this.testStarted) return;
    this.testStarted = true;
    const body = fs.readFileSync(jsPath, 'utf8');
    setTimeout(async () => {
      let text;
      try { text = String(await this.win.webContents.executeJavaScript(`(async () => {${body}\n})()`)); } catch (e) { text = 'JSERROR: ' + e; }
      if (process.env.QALAM_TEST_OUT) fs.writeFileSync(process.env.QALAM_TEST_OUT, text); else console.log(text);
      app.exit(0);
    }, 1500);
  }

  async print(id, m) {
    const width = m.width || 595.28, height = m.height || 841.89;   // points
    const wc = this.win.webContents;
    if (m.pdf) {
      let target = m.path;
      if (!target) {
        const r = await dialog.showSaveDialog(this.win, { defaultPath: (m.name || 'document') + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
        if (r.canceled || !r.filePath) { this.reply(id, { ok: false }); return; }
        target = r.filePath;
      }
      try {
        const data = await wc.printToPDF({
          pageSize: { width: width / 72, height: height / 72 }, margins: { top: 0, bottom: 0, left: 0, right: 0 },
          printBackground: true, preferCSSPageSize: true,
        });
        fs.writeFileSync(target, data);
        this.reply(id, { ok: true });
      } catch (e) {
        dialog.showMessageBox(this.win, { type: 'error', message: String(e.message || e) });
        this.reply(id, { ok: false });
      }
      return;
    }
    const microns = (pt) => Math.round(pt / 72 * 25400);
    wc.print({
      silent: false, printBackground: true, margins: { marginType: 'none' }, landscape: width > height,
      pageSize: { width: microns(Math.min(width, height)), height: microns(Math.max(width, height)) },
    }, (ok) => this.reply(id, { ok }));
  }
}

function docFor(sender) { for (const d of docs) if (!d.win.isDestroyed() && d.win.webContents === sender) return d; return null; }

/** The same file on disk? (Windows paths ignore case and can be written in more than one way.) */
function sameFile(a, b) {
  const norm = (f) => { try { return fs.realpathSync.native(f).toLowerCase(); } catch (e) { return path.resolve(f).toLowerCase(); } };
  return norm(a) === norm(b);
}

function openPath(p) {
  // already open (say it was just saved here and then double-clicked in Explorer): bring its window forward, like Word,
  // rather than opening a second copy that could overwrite the first
  const open = [...docs].find((d) => !d.win.isDestroyed() && (d.path || (d.file && d.file.path)) && sameFile(d.path || d.file.path, p));
  if (open) { noteRecent(p); if (open.win.isMinimized()) open.win.restore(); open.win.show(); open.win.focus(); return; }
  const blank = [...docs].find((d) => !d.win.isDestroyed() && d.pristine && !d.dirty);
  if (blank) { blank.openFile(p); blank.win.focus(); } else { noteRecent(p); new Doc(fileDict(p), null); }
}

// Quitting with unsaved documents: ask each dirty window in turn, as on the Mac.
function continueQuit() {
  if (!quitting) return;
  const d = [...docs].find((x) => x.dirty && !x.allowClose);
  if (d) { d.win.show(); d.win.focus(); d.js('App.native.requestClose(true)'); return; }
  quitting = false;
  quitConfirmed = true;
  app.quit();
}

app.on('before-quit', (e) => {
  if (quitConfirmed || ![...docs].some((d) => d.dirty)) return;
  e.preventDefault();
  quitting = true;
  continueQuit();
});

// Qalam is already running and is started again: by a double-clicked document (Explorer runs Qalam.exe "<file>" once per
// file), or from the Start menu (a new window).
app.on('second-instance', (_e, argv, workingDirectory) => {
  const files = filesFromArgv(argv, workingDirectory);
  if (files.length) files.forEach(openPath);
  else new Doc(null, null);
});

app.on('window-all-closed', () => app.quit());

ipcMain.on('qalam', (e, m) => {
  const d = docFor(e.sender);
  if (d && m && typeof m.cmd === 'string') d.handle(m).catch((err) => console.error(err));
});

/** The windows' web session: the app's own, or for a test run a private one that is never written to disk. */
let ses = null;
function appSession() {
  if (!ses) {
    ses = isTestRun ? session.fromPartition('qalam-test-run') : session.defaultSession;
    const root = path.resolve(APP_ROOT);
    ses.protocol.handle('qalam', (req) => {
      let p = decodeURIComponent(new URL(req.url).pathname);
      if (!p || p === '/') p = '/index.html';
      const file = path.resolve(root, '.' + p);
      if (!file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });
  }
  return ses;
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  uiLang = (systemLanguages().map((l) => l.toLowerCase().split(/[-_]/)[0]).find((l) => STRINGS[l])) || 'en';
  const files = filesFromArgv(process.argv);
  if (files.length) files.forEach((f) => { noteRecent(f); new Doc(fileDict(f), null); });
  else new Doc(null, null);
});

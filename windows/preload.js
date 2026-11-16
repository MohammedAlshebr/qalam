// Gives the page the same bridge the Mac app's WKWebView provides: window.webkit.messageHandlers.qalam.postMessage.
// shell: 'windows' tells the page it isn't the Mac app, so it leaves out what only macOS can draw (the Liquid Glass look).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// The system's preferred languages (main.js passes them as --qalam-languages=de-DE,en-US), there before the page's scripts
// run: the page picks its interface language from them when the user hasn't chosen one (src/core/i18n.ts).
const langArg = process.argv.find((a) => a.startsWith('--qalam-languages='));
contextBridge.exposeInMainWorld('systemLanguages', langArg ? langArg.slice('--qalam-languages='.length).split(',').filter(Boolean) : []);

contextBridge.exposeInMainWorld('webkit', {
  messageHandlers: {
    qalam: { shell: 'windows', postMessage: (msg) => ipcRenderer.send('qalam', msg) },
  },
});

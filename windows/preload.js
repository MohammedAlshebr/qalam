// Gives the page the same bridge the Mac app's WKWebView provides: window.webkit.messageHandlers.qalam.postMessage.
// shell: 'windows' tells the page it isn't the Mac app, so it leaves out what only macOS can draw (the Liquid Glass look).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('webkit', {
  messageHandlers: {
    qalam: { shell: 'windows', postMessage: (msg) => ipcRenderer.send('qalam', msg) },
  },
});

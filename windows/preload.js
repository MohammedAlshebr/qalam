// Gives the page the same bridge the Mac app's WKWebView provides: window.webkit.messageHandlers.qalam.postMessage.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('webkit', {
  messageHandlers: {
    qalam: { postMessage: (msg) => ipcRenderer.send('qalam', msg) },
  },
});

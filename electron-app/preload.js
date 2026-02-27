const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  scanScreen: () => ipcRenderer.invoke('scan-screen')
});

// allow renderer/overlay to receive overlay updates from main
contextBridge.exposeInMainWorld('overlayAPI', {
  onOverlay: (cb) => {
    ipcRenderer.on('overlay-data', (event, data) => {
      try { cb(data); } catch (e) { console.error('overlay callback error', e); }
    });
  }
});

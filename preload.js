const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('stivesDesktop', {
  getStore: () => ipcRenderer.invoke('store:get'),
  setStore: (store) => ipcRenderer.invoke('store:set', store),
  backup: (store) => ipcRenderer.invoke('store:backup', store),
  restore: () => ipcRenderer.invoke('store:restore'),
  exportCsv: (name, csv) => ipcRenderer.invoke('export:csv', { name, csv }),
  exportPdf: (opts) => ipcRenderer.invoke('export:pdf', opts)
});
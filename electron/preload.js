const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  getDisplays: () => ipcRenderer.invoke('get-displays'),
  captureScreen: (options) => ipcRenderer.invoke('capture-screen', options),
  startScreenshot: (callback) => ipcRenderer.on('start-screenshot', callback),
  screenshotCancelled: () => ipcRenderer.send('screenshot-cancelled'),
  screenshotCompleted: (data) => ipcRenderer.send('screenshot-completed', data),
  openEditor: (callback) => ipcRenderer.on('open-editor', callback),
  saveImage: (data) => ipcRenderer.send('save-image', data),
  onSaveImageResult: (callback) => ipcRenderer.on('save-image-result', callback),
  getConfig: (key) => ipcRenderer.invoke('get-config', key),
  setConfig: (key, value) => ipcRenderer.invoke('set-config', key, value),
  removeListener: (channel, callback) => ipcRenderer.removeListener(channel, callback),
})

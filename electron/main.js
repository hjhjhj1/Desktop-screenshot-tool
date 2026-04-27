const { app, BrowserWindow, globalShortcut, ipcMain, Tray, Menu, nativeImage, screen, dialog } = require('electron')
const path = require('path')
const Store = require('electron-store')

const store = new Store()
let mainWindow = null
let screenshotWindow = null
let tray = null
let isQuitting = false

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
  })

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:3000')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
  })
}

function createScreenshotWindow(display) {
  screenshotWindow = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    fullscreen: true,
    skipTaskbar: true,
    autoHideMenuBar: true,
    frame: false,
    transparent: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  if (process.env.NODE_ENV === 'development') {
    screenshotWindow.loadURL('http://localhost:3000/screenshot.html')
  } else {
    screenshotWindow.loadFile(path.join(__dirname, '../dist/screenshot.html'))
  }

  screenshotWindow.setAlwaysOnTop(true, 'screen-saver')
}

function createTray() {
  let iconPath
  if (process.env.NODE_ENV === 'development') {
    iconPath = path.join(__dirname, '../public/icon.png')
  } else {
    iconPath = path.join(__dirname, '../public/icon.png')
  }
  
  let icon
  try {
    icon = nativeImage.createFromPath(iconPath)
    if (icon.isEmpty()) {
      icon = nativeImage.createEmpty()
    }
  } catch (error) {
    console.error('托盘图标加载失败:', error)
    icon = nativeImage.createEmpty()
  }

  tray = new Tray(icon)

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '区域截图',
      accelerator: 'Alt+A',
      click: () => {
        startScreenshot('region')
      },
    },
    {
      label: '窗口截图',
      accelerator: 'Alt+W',
      click: () => {
        startScreenshot('window')
      },
    },
    {
      label: '全屏截图',
      accelerator: 'Alt+F',
      click: () => {
        startScreenshot('fullscreen')
      },
    },
    { type: 'separator' },
    {
      label: '设置',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
        }
      },
    },
    {
      label: '开机自启',
      type: 'checkbox',
      checked: store.get('autoStart', false),
      click: (menuItem) => {
        const autoStart = menuItem.checked
        store.set('autoStart', autoStart)
        app.setLoginItemSettings({
          openAtLogin: autoStart,
          openAsHidden: true,
        })
      },
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])

  tray.setToolTip('桌面截图工具')
  tray.setContextMenu(contextMenu)

  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.show()
    }
  })
}

function registerGlobalShortcuts() {
  globalShortcut.register('Alt+A', () => {
    startScreenshot('region')
  })

  globalShortcut.register('Alt+W', () => {
    startScreenshot('window')
  })

  globalShortcut.register('Alt+F', () => {
    startScreenshot('fullscreen')
  })
}

function startScreenshot(type) {
  if (screenshotWindow) {
    screenshotWindow.close()
  }

  const displays = screen.getAllDisplays()
  const primaryDisplay = screen.getPrimaryDisplay()
  
  createScreenshotWindow(primaryDisplay)

  screenshotWindow.webContents.once('did-finish-load', () => {
    screenshotWindow.webContents.send('start-screenshot', {
      type,
      displayId: primaryDisplay.id,
      bounds: primaryDisplay.bounds,
    })
  })
}

function setupIPC() {
  ipcMain.handle('get-displays', () => {
    return screen.getAllDisplays()
  })

  ipcMain.handle('capture-screen', async (event, { bounds }) => {
    const displays = screen.getAllDisplays()
    let targetDisplay = displays.find(d => 
      d.bounds.x === bounds.x && d.bounds.y === bounds.y
    ) || screen.getPrimaryDisplay()

    try {
      const screenshotWindow = new BrowserWindow({
        x: targetDisplay.bounds.x,
        y: targetDisplay.bounds.y,
        width: targetDisplay.bounds.width,
        height: targetDisplay.bounds.height,
        show: false,
        transparent: true,
        frame: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
        },
      })

      const nativeImage = await screenshotWindow.webContents.capturePage()
      screenshotWindow.close()

      return {
        success: true,
        image: nativeImage.toDataURL(),
      }
    } catch (error) {
      console.error('截图失败:', error)
      return {
        success: false,
        error: error.message,
      }
    }
  })

  ipcMain.on('screenshot-cancelled', () => {
    if (screenshotWindow) {
      screenshotWindow.close()
      screenshotWindow = null
    }
  })

  ipcMain.on('screenshot-completed', (event, { imageData }) => {
    if (screenshotWindow) {
      screenshotWindow.close()
      screenshotWindow = null
    }

    if (mainWindow) {
      mainWindow.show()
      mainWindow.webContents.send('open-editor', { imageData })
    }
  })

  ipcMain.on('save-image', async (event, { imageData, defaultPath }) => {
    const { filePath } = await dialog.showSaveDialog(mainWindow, {
      defaultPath: defaultPath || `screenshot_${Date.now()}.png`,
      filters: [
        { name: 'PNG图片', extensions: ['png'] },
        { name: 'JPEG图片', extensions: ['jpg', 'jpeg'] },
      ],
    })

    if (filePath) {
      const fs = require('fs')
      const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '')
      const buffer = Buffer.from(base64Data, 'base64')
      
      fs.writeFile(filePath, buffer, (err) => {
        if (err) {
          console.error('保存图片失败:', err)
          event.reply('save-image-result', { success: false, error: err.message })
        } else {
          event.reply('save-image-result', { success: true, path: filePath })
        }
      })
    }
  })

  ipcMain.handle('get-config', (event, key) => {
    return store.get(key)
  })

  ipcMain.handle('set-config', (event, key, value) => {
    store.set(key, value)
    return true
  })
}

app.whenReady().then(() => {
  createMainWindow()
  createTray()
  setupIPC()
  registerGlobalShortcuts()

  const autoStart = store.get('autoStart', false)
  app.setLoginItemSettings({
    openAtLogin: autoStart,
    openAsHidden: true,
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  isQuitting = true
  globalShortcut.unregisterAll()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

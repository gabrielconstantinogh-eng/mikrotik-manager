import { registerManagedWinboxWindow, revokeManagedWinboxAccess } from './modules/gateway/managedWinboxService.js'
import { revokeAllGatewayTunnels } from './modules/gateway/gatewayTunnelService.js'
import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { mkdirSync } from 'node:fs'
import { API_ENVIRONMENT } from './shared/http/apiClient.js'
import { registerProvisioningHandlers, registerProvisioningWindow } from './modules/provisioning/provisioningHandlers.js'

// Separate all app data before Electron is ready. No production refresh token in lab.
if (API_ENVIRONMENT.name === 'lab') {
  const profile = app.getPath('userData') + (process.env.MKM_NOTIFICATION_LAB_ENROLLMENT === '1' ? '-notifications-lab' : '-lab')
  mkdirSync(profile, { recursive: true, mode: 0o700 })
  app.setPath('userData', profile)
}
import { pathToFileURL } from 'node:url'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

import { registerEquipmentHandlers } from './modules/equipments/equipmentHandlers.js'
import { registerConnectivityHandlers } from './modules/connectivity/connectivityHandlers.js'
import { registerWinBoxHandlers } from './modules/winbox/winboxHandlers.js'
import { registerAuthHandlers } from './modules/auth/authHandlers.js'
import { registerNotificationHandlers, registerNotificationWindow } from './modules/notifications/notificationHandlers.js'
import { registerMonitoringHandlers } from './modules/monitoring/monitoringHandlers.js'
import { registerVpsHandlers } from './modules/vps/vpsHandlers.js'
import { registerTerminalHandlers, registerTerminalWindow, revokeAllTerminalAccess } from './modules/terminal/terminalHandlers.js'

function createWindow() {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  const rendererUrl = is.dev && process.env.ELECTRON_RENDERER_URL
    ? process.env.ELECTRON_RENDERER_URL
    : pathToFileURL(join(__dirname, '../renderer/index.html')).href
  registerTerminalWindow(mainWindow.webContents, rendererUrl)
  registerManagedWinboxWindow(mainWindow.webContents, rendererUrl)
  registerProvisioningWindow(mainWindow.webContents, rendererUrl)
  registerNotificationWindow(mainWindow.webContents, rendererUrl)

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.electron')

  //handlers
  try {
    registerEquipmentHandlers() // Inventário, sem cadastro manual ou exclusão direta
    registerProvisioningHandlers()
    registerConnectivityHandlers() //inicializar handler de check de conectividade
    registerWinBoxHandlers() //chamada para inicializar o handler de abertura do winbox
    registerAuthHandlers()
    registerMonitoringHandlers()
    registerNotificationHandlers()
    registerVpsHandlers()
    registerTerminalHandlers()
  } catch (error) {
    console.error('Erro ao inicializar a aplicação:', error)
    app.quit()
    return
  }

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC test
  ipcMain.on('ping', () => console.log('pong'))

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('before-quit', revokeAllTerminalAccess)
app.on('before-quit', revokeManagedWinboxAccess)
app.on('before-quit', revokeAllGatewayTunnels)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

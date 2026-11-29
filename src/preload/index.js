import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  equipment: {
    list: () => ipcRenderer.invoke('equipment:list'),

    create: (data) => ipcRenderer.invoke('equipment:create', data),

    update: (id, data) => ipcRenderer.invoke('equipment:update', id, data),

    delete: (id) => ipcRenderer.invoke('equipment:delete', id)
  },

  security: {
    getStatus: () => ipcRenderer.invoke('security:status')
  },

  connectivity: {
    check: (data) => ipcRenderer.invoke('connectivity:check', data),

    checkAll: () => ipcRenderer.invoke('connectivity:check-all')
  },

  winbox: {
    open: (equipmentId) => ipcRenderer.invoke('winbox:open', equipmentId),

    onClosed: (callback) => {
      const listener = (_event, data) => callback(data)

      ipcRenderer.on('winbox:closed', listener)

      return () => {
        ipcRenderer.removeListener('winbox:closed', listener)
      }
    }
  },
  auth: {
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),

    restore: () => ipcRenderer.invoke('auth:restore'),

    logout: () => ipcRenderer.invoke('auth:logout'),

    getUser: () => ipcRenderer.invoke('auth:get-user')
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('Erro ao disponibilizar APIs:', error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}

import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api = {
  notifications: {
    enrollmentAvailable: () => ipcRenderer.invoke('notifications:enrollmentAvailable'),
    configurationAvailable: () => ipcRenderer.invoke('notifications:configurationAvailable'),
    environment: () => ipcRenderer.invoke('notifications:environment'),
    recipients: (...args) => ipcRenderer.invoke('notifications:recipients', ...args),
    preferences: (...args) => ipcRenderer.invoke('notifications:preferences', ...args),
    equipments: (...args) => ipcRenderer.invoke('notifications:equipments', ...args),
    history: (...args) => ipcRenderer.invoke('notifications:history', ...args),
    digests: (...args) => ipcRenderer.invoke('notifications:digests', ...args),
    state: (...args) => ipcRenderer.invoke('notifications:state', ...args),
    revoke: (...args) => ipcRenderer.invoke('notifications:revoke', ...args),
    grant: (...args) => ipcRenderer.invoke('notifications:grant', ...args),
    remove: (...args) => ipcRenderer.invoke('notifications:remove', ...args),
    updatePreferences: (...args) => ipcRenderer.invoke('notifications:updatePreferences', ...args),
    enroll: (...args) => ipcRenderer.invoke('notifications:enroll', ...args),
    renew: (...args) => ipcRenderer.invoke('notifications:renew', ...args),
    confirmEmail: (...args) => ipcRenderer.invoke('notifications:confirmEmail', ...args)
  },
  provisioning: {
    environment: () => ipcRenderer.invoke('provisioning:environment'),
    list: (offset) => ipcRenderer.invoke('provisioning:list', offset),
    status: (id) => ipcRenderer.invoke('provisioning:status', id),
    createExport: (data) => ipcRenderer.invoke('provisioning:create-export', data),
    activate: (id) => ipcRenderer.invoke('provisioning:activate', id),
    cancelUnused: (id) => ipcRenderer.invoke('provisioning:cancel-unused', id),
    decommission: (id,data) => ipcRenderer.invoke('provisioning:decommission', id,data),
    decommissionStatus: id => ipcRenderer.invoke('provisioning:decommission-status', id),
    maintenanceStatus: id => ipcRenderer.invoke('provisioning:maintenance-status', id),
    exportCleanup: id => ipcRenderer.invoke('provisioning:cleanup-export', id)
  },
  terminal: {
    connectionMode: () => ipcRenderer.invoke('terminal:connection-mode'),
    create: (options) => ipcRenderer.invoke('terminal:create', options),
    write: (id, data) => ipcRenderer.invoke('terminal:write', id, data),
    resize: (id, cols, rows) => ipcRenderer.invoke('terminal:resize', id, cols, rows),
    ack: (id, length) => ipcRenderer.invoke('terminal:ack', id, length),
    close: (id) => ipcRenderer.invoke('terminal:close', id),
    onData: (callback) => subscribe('terminal:data', callback),
    onExit: (callback) => subscribe('terminal:exit', callback)
  },

  vps: {
    getStatus: () => ipcRenderer.invoke('vps:status')
  },

  monitoring: {
    getSettings: (id) => ipcRenderer.invoke('monitoring:settings', id),
    updateSettings: (id, data) => ipcRenderer.invoke('monitoring:update-settings', id, data),
    updateInterface: (id, data) => ipcRenderer.invoke('monitoring:update-interface', id, data),

    getEvents: (options) => ipcRenderer.invoke('monitoring:events', options),

    getHistory: (id, options) => ipcRenderer.invoke('monitoring:history', id, options),

    getOverview: (options) =>
      ipcRenderer.invoke('monitoring:overview', options),
  
    getEquipment: (id) =>
      ipcRenderer.invoke('monitoring:equipment', id),
  
    getInterfaces: (id, options) =>
      ipcRenderer.invoke('monitoring:interfaces', id, options),

    getLinks: (id, options) =>
      ipcRenderer.invoke('monitoring:links', id, options),

    getWireGuard: (id, options) =>
      ipcRenderer.invoke('monitoring:wireguard', id, options),
  },

  equipment: {
    list: () => ipcRenderer.invoke('equipment:list'),

    update: (id, data) => ipcRenderer.invoke('equipment:update', id, data)
  },

  connectivity: {
    check: (data) => ipcRenderer.invoke('connectivity:check', data),

    checkAll: () => ipcRenderer.invoke('connectivity:check-all')
  },

  winbox: {
    connectionMode: () => ipcRenderer.invoke('winbox:connection-mode'),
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

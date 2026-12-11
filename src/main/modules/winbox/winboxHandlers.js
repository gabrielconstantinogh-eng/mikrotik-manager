import { openManagedWinbox, managedWinboxAvailable, requireWinboxAuthorization } from '../gateway/managedWinboxService.js'
import { ipcMain } from 'electron'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { openWinBox } from './winboxService.js'

export function registerWinBoxHandlers() {
  ipcMain.handle('winbox:connection-mode', event => {
    const enabled = managedWinboxAvailable(event)
    return API_ENVIRONMENT.name === 'lab' ? (enabled ? 'managed-lab' : 'disabled') : enabled ? 'managed-primary' : 'legacy'
  })
  ipcMain.handle('winbox:open', (event, equipmentId) => {
    if (API_ENVIRONMENT.name === 'lab' || managedWinboxAvailable(event)) return openManagedWinbox(event, equipmentId)
    const sender = event.sender
    const ensureAuthorized = requireWinboxAuthorization(event)

    return openWinBox(equipmentId, (sessionId) => {
      if (!sender.isDestroyed()) {
        sender.send('winbox:closed', { sessionId })
      }
    }, ensureAuthorized)
  })
}

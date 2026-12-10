import { openManagedWinbox } from '../gateway/managedWinboxService.js'
import { ipcMain } from 'electron'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { openWinBox } from './winboxService.js'

export function registerWinBoxHandlers() {
  ipcMain.handle('winbox:open', (event, equipmentId) => {
    if (API_ENVIRONMENT.name === 'lab') return openManagedWinbox(event, equipmentId)
    const sender = event.sender

    return openWinBox(equipmentId, (sessionId) => {
      if (!sender.isDestroyed()) {
        sender.send('winbox:closed', { sessionId })
      }
    })
  })
}

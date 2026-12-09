import { ipcMain } from 'electron'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { openWinBox } from './winboxService.js'

export function registerWinBoxHandlers() {
  ipcMain.handle('winbox:open', (event, equipmentId) => {
    if (API_ENVIRONMENT.name === 'lab') throw new Error('WinBox gerenciado depende do gateway administrativo.')
    const sender = event.sender

    return openWinBox(equipmentId, (sessionId) => {
      if (!sender.isDestroyed()) {
        sender.send('winbox:closed', { sessionId })
      }
    })
  })
}

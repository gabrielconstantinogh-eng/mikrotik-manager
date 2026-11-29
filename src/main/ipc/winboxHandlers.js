import { ipcMain } from 'electron'
import { openWinBox } from '../services/winboxService'

export function registerWinBoxHandlers() {
  ipcMain.handle('winbox:open', (event, equipmentId) => {
    const sender = event.sender

    return openWinBox(equipmentId, (sessionId) => {
      if (!sender.isDestroyed()) {
        sender.send('winbox:closed', { sessionId })
      }
    })
  })
}

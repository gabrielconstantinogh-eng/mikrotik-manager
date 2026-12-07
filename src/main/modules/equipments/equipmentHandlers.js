import { ipcMain } from 'electron'
import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'

export function registerEquipmentHandlers() {
  ipcMain.handle('equipment:list', async () => {
    return authenticatedApiRequest('/equipments')
  })

  ipcMain.handle('equipment:create', async (_event, data) => {
    return authenticatedApiRequest('/equipments', {
      method: 'POST',
      body: data
    })
  })

  ipcMain.handle('equipment:update', async (_event, id, data) => {
    return authenticatedApiRequest(`/equipments/${id}`, {
      method: 'PUT',
      body: data
    })
  })

  ipcMain.handle('equipment:delete', async (_event, id) => {
    return authenticatedApiRequest(`/equipments/${id}`, {
      method: 'DELETE'
    })
  })
}
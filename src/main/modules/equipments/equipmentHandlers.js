import { ipcMain } from 'electron'
import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'

export function registerEquipmentHandlers() {
  ipcMain.handle('equipment:list', async () => {
    return authenticatedApiRequest('/equipments')
  })

  ipcMain.handle('equipment:update', async (_event, id, data) => {
    const key = String(id)
    if (!/^[1-9]\d{0,18}$/.test(key) || BigInt(key) > 9223372036854775807n || !data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).length === 0 || Object.keys(data).some(k => !['name','description','favorite'].includes(k))) throw new Error('Alteração cadastral inválida.')
    return authenticatedApiRequest(`/equipments/${key}`, {
      method: 'PUT',
      body: data
    })
  })

}
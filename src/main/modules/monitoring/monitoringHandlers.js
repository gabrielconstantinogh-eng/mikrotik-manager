import { ipcMain } from 'electron'
import { monitoringApiService } from './monitoringApiService.js'

export function registerMonitoringHandlers() {
  // IPC não preserva todas as propriedades de Error. Transportamos apenas
  // o código HTTP conhecido, sem corpo da requisição ou detalhes internos.
  async function configResult(operation) {
    try {
      return { ok: true, data: await operation() }
    } catch (error) {
      const code = error?.statusCode
      return { ok: false, statusCode: [400, 401, 403, 404, 409].includes(code) ? code : null }
    }
  }
  ipcMain.handle('monitoring:settings', (_event, id) => configResult(() => monitoringApiService.getSettings(id)))
  ipcMain.handle('monitoring:update-settings', (_event, id, data) => configResult(() => monitoringApiService.updateSettings(id, data)))
  ipcMain.handle('monitoring:update-interface', (_event, id, data) => configResult(() => monitoringApiService.updateInterface(id, data)))

  ipcMain.handle('monitoring:events', async (_event, options) => {
    return monitoringApiService.getEvents(options)
  })

  ipcMain.handle('monitoring:history', async (_event, id, options) => {
    return monitoringApiService.getHistory(id, options)
  })

  ipcMain.handle('monitoring:overview', async (_event, options) => {
    return monitoringApiService.getOverview(options)
  })

  ipcMain.handle('monitoring:equipment', async (_event, id) => {
    return monitoringApiService.getEquipment(id)
  })

  ipcMain.handle('monitoring:interfaces', async (_event, id, options) => {
    return monitoringApiService.getInterfaces(id, options)
  })
  
  ipcMain.handle('monitoring:links', async (_event, id, options) => {
    return monitoringApiService.getLinks(id, options)
  })

  ipcMain.handle('monitoring:wireguard', async (_event, id, options) => {
    return monitoringApiService.getWireGuard(id, options)
  })
}


import { ipcMain } from 'electron'
import { getAccessToken } from '../auth/authSessionService.js'
import { vpsApiService } from './vpsApiService.js'

export function registerVpsHandlers() {
  ipcMain.handle('vps:status', async () => {
    try {
      return { ok: true, data: await vpsApiService.getStatus() }
    } catch (error) {
      const code = error?.statusCode
      if ([401, 403, 429].includes(code)) return { ok: false, statusCode: code }
      // O cliente autenticado existente pode lançar um Error sem código
      // ao detectar a ausência ou invalidação da sessão.
      try {
        if (!(await getAccessToken())) return { ok: false, statusCode: 401 }
      } catch {
        // Falha de armazenamento seguro: não expor detalhes internos.
      }
      return { ok: false, statusCode: null }
    }
  })
}

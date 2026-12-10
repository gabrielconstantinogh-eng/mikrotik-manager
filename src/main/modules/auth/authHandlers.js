import { managedWinboxAuthorization, revokeManagedWinboxAccess } from '../gateway/managedWinboxService.js'
import { revokeAllGatewayTunnels } from '../gateway/gatewayTunnelService.js'
import { ipcMain } from 'electron'
import { terminalAuthorization, revokeAllTerminalAccess } from '../terminal/terminalHandlers.js'
import { login, restoreSession, logout, getCurrentUser } from './authSessionService.js'

export function registerAuthHandlers() {
  ipcMain.handle('auth:login', async (event, credentials) => {
    const { username, password } = credentials || {}

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      !password
    ) {
      throw new Error('Informe usuário e senha.')
    }

    const authorize = terminalAuthorization(event)
    const authorizeWinbox = managedWinboxAuthorization(event)
    const result = await login(username.trim(), password)
    authorize(result?.user)
    authorizeWinbox(result?.user)
    return result
  })

  ipcMain.handle('auth:restore', async (event) => {
    const authorize = terminalAuthorization(event)
    const authorizeWinbox = managedWinboxAuthorization(event)
    const result = await restoreSession()
    authorize(result?.user)
    authorizeWinbox(result?.user)
    return result
  })

  ipcMain.handle('auth:logout', async () => {
    revokeAllTerminalAccess()
    revokeManagedWinboxAccess()
    revokeAllGatewayTunnels()
    await logout()
    return { success: true }
  })

  ipcMain.handle('auth:get-user', async () => {
    return getCurrentUser()
  })
}

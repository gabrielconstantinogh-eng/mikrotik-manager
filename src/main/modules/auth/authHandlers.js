import { managedWinboxAuthorization, revokeManagedWinboxAccess } from '../gateway/managedWinboxService.js'
import { revokeAllGatewayTunnels } from '../gateway/gatewayTunnelService.js'
import { ipcMain } from 'electron'
import { terminalAuthorization, revokeAllTerminalAccess } from '../terminal/terminalHandlers.js'
import { login, restoreSession, logout, getCurrentUser } from './authSessionService.js'

let changingIdentity = false

function revokeAccess() {
  revokeAllTerminalAccess()
  revokeManagedWinboxAccess()
  revokeAllGatewayTunnels()
}

function trustedOrigin(event) {
  terminalAuthorization(event)
  managedWinboxAuthorization(event)
}

export function registerAuthHandlers() {
  ipcMain.handle('auth:login', async (event, credentials) => {
    trustedOrigin(event)
    const { username, password } = credentials || {}
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      throw new Error('Informe usuário e senha.')
    }
    if (changingIdentity) throw new Error('Autenticação em andamento.')
    changingIdentity = true
    try {
      revokeAccess()
      const authorize = terminalAuthorization(event)
      const authorizeWinbox = managedWinboxAuthorization(event)
      const result = await login(username.trim(), password)
      authorize(result?.user)
      authorizeWinbox(result?.user)
      return result
    } finally { changingIdentity = false }
  })

  ipcMain.handle('auth:restore', async (event) => {
    trustedOrigin(event)
    if (changingIdentity) throw new Error('Autenticação em andamento.')
    // Restoration is an explicit window authorization boundary.
    revokeAccess()
    const authorize = terminalAuthorization(event)
    const authorizeWinbox = managedWinboxAuthorization(event)
    const result = await restoreSession()
    authorize(result?.user)
    authorizeWinbox(result?.user)
    return result
  })

  ipcMain.handle('auth:logout', async (event) => {
    trustedOrigin(event)
    if (changingIdentity) throw new Error('Autenticação em andamento.')
    changingIdentity = true
    try {
      revokeAccess()
      await logout()
      return { success: true }
    } finally { changingIdentity = false }
  })

  ipcMain.handle('auth:get-user', async (event) => {
    trustedOrigin(event)
    return getCurrentUser()
  })
}

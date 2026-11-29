import { ipcMain } from 'electron'
import { login, restoreSession, logout, getCurrentUser } from '../security/authSessionService'

export function registerAuthHandlers() {
  ipcMain.handle('auth:login', async (_event, credentials) => {
    const { username, password } = credentials || {}

    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      !username.trim() ||
      !password
    ) {
      throw new Error('Informe usuário e senha.')
    }

    return login(username.trim(), password)
  })

  ipcMain.handle('auth:restore', async () => {
    return restoreSession()
  })

  ipcMain.handle('auth:logout', async () => {
    await logout()
    return { success: true }
  })

  ipcMain.handle('auth:get-user', async () => {
    return getCurrentUser()
  })
}

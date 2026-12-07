import { app, safeStorage } from 'electron'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { apiRequest } from '../../shared/http/apiClient.js'

const SESSION_FILE = () => path.join(app.getPath('userData'), 'auth-session.dat')

function ensureSecureStorage() {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('O armazenamento seguro não está disponível neste sistema.')
  }
}

async function readSession() {
  try {
    ensureSecureStorage()

    const encrypted = await fs.readFile(SESSION_FILE())
    const decrypted = safeStorage.decryptString(encrypted)

    return JSON.parse(decrypted)
  } catch (error) {
    if (error.code === 'ENOENT') {
      return null
    }

    throw error
  }
}

async function saveSession(session) {
  ensureSecureStorage()

  const encrypted = safeStorage.encryptString(JSON.stringify(session))

  const file = SESSION_FILE()
  const temporaryFile = `${file}.tmp`

  await fs.writeFile(temporaryFile, encrypted, { mode: 0o600 })
  await fs.rename(temporaryFile, file)
}

async function clearSession() {
  try {
    await fs.unlink(SESSION_FILE())
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error
    }
  }
}

export async function login(username, password) {
  const result = await apiRequest('/auth/login', {
    method: 'POST',
    body: { username, password }
  })

  await saveSession({
    user: result.user,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresIn: result.expiresIn,
    refreshTokenExpiresAt: result.refreshTokenExpiresAt
  })

  return {
    user: result.user
  }
}

export async function refreshSession() {
  const session = await readSession()

  if (!session?.refreshToken) {
    await clearSession()
    return null
  }

  try {
    const result = await apiRequest('/auth/refresh', {
      method: 'POST',
      body: {
        refreshToken: session.refreshToken
      }
    })

    await saveSession({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
      refreshTokenExpiresAt: result.refreshTokenExpiresAt
    })

    return {
      user: result.user
    }
  } catch (error) {
    if (error.statusCode === 401) {
      await clearSession()
      return null
    }

    throw error
  }
}

export async function getAccessToken() {
  const session = await readSession()
  return session?.accessToken || null
}

export async function getCurrentUser() {
  const session = await readSession()
  return session?.user || null
}

let restorePromise = null

export function restoreSession() {
  if (!restorePromise) {
    restorePromise = refreshSession().finally(() => {
      restorePromise = null
    })
  }
  return restorePromise
}

export async function logout() {
  const session = await readSession()

  if (!session) {
    return
  }

  try {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        accessToken: session.accessToken
      })
    } catch (error) {
      if (error.statusCode !== 401) {
        throw error
      }

      const restored = await refreshSession()

      if (!restored) {
        return
      }

      const refreshedSession = await readSession()

      await apiRequest('/auth/logout', {
        method: 'POST',
        accessToken: refreshedSession.accessToken
      })
    }
  } finally {
    await clearSession()
  }
}

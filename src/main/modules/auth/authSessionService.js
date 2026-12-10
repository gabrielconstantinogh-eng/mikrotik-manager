import { app, safeStorage } from 'electron'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { createSessionGate } from './sessionGate.mjs'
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

const gate = createSessionGate()
export const sessionEpoch = gate.current
export const assertSessionEpoch = gate.check

function sessionFrom(result) {
  if (!result?.user || typeof result.accessToken !== 'string' || !result.accessToken ||
      typeof result.refreshToken !== 'string' || !result.refreshToken) {
    throw new Error('Resposta de autenticação inválida.')
  }
  return {user:result.user,accessToken:result.accessToken,refreshToken:result.refreshToken,
    expiresIn:result.expiresIn,refreshTokenExpiresAt:result.refreshTokenExpiresAt}
}

async function refreshStored(session, check) {
  if (!session?.refreshToken) {
    check()
    await clearSession()
    return null
  }
  try {
    const result = await apiRequest('/auth/refresh', {method:'POST',body:{refreshToken:session.refreshToken}})
    // Rotation may already have committed remotely. Preserve the rotated
    // token for the queued logout/replacement to revoke; the gate rejects
    // the obsolete caller and blocks reads until the replacement completes.
    const next = sessionFrom(result)
    await saveSession(next)
    return next
  } catch (error) {
    if (error.statusCode !== 401) throw error
    check()
    await clearSession()
    return null
  }
}

async function revokeStored(session, check) {
  if (!session) return
  try {
    await apiRequest('/auth/logout', {method:'POST',accessToken:session.accessToken})
  } catch (error) {
    if (error.statusCode !== 401) throw error
    const refreshed = await refreshStored(session, check)
    if (refreshed) await apiRequest('/auth/logout', {method:'POST',accessToken:refreshed.accessToken})
  }
}

export function login(username, password) {
  return gate.replace(async check => {
    // Explicit login is an identity boundary. Never retain an old login
    // if the new credentials fail, or let requests retry as another actor.
    const previous = await readSession()
    try { await revokeStored(previous, check) } finally { await clearSession() }
    check()
    const result = await apiRequest('/auth/login', {method:'POST',body:{username,password}})
    check()
    const next = sessionFrom(result)
    await saveSession(next)
    return {user:next.user}
  })
}

export function refreshSession(expected = gate.current(), failedAccessToken) {
  return gate.run(expected, async check => {
    const session = await readSession()
    check()
    // Concurrent 401s share a successful rotation through the serialized store.
    if (failedAccessToken && session?.accessToken && session.accessToken !== failedAccessToken) {
      return {user:session.user}
    }
    const next = await refreshStored(session, check)
    return next ? {user:next.user} : null
  })
}

export function getAccessToken(expected = gate.current()) {
  return gate.run(expected, async () => (await readSession())?.accessToken || null)
}

export function getCurrentUser() {
  return gate.run(gate.current(), async () => (await readSession())?.user || null)
}

let restorePromise = null
export function restoreSession() {
  const epoch = gate.current()
  if (restorePromise?.epoch === epoch) return restorePromise.promise
  const promise = refreshSession(epoch).finally(() => {
    if (restorePromise?.promise === promise) restorePromise = null
  })
  restorePromise = {epoch,promise}
  return promise
}

export function logout() {
  return gate.replace(async check => {
    try { await revokeStored(await readSession(), check) }
    finally { await clearSession() }
  })
}

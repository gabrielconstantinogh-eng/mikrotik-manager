import { app, ipcMain } from 'electron'
import { openManagedSshLaunch } from '../gateway/gatewayTunnelService.js'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { MAX_TERMINAL_TABS } from '../../../shared/terminalLimits.mjs'
import { resolveDiagnostic } from './diagnosticResolver.mjs'
import { prepareSshLaunch } from './sshResolver.mjs'
import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'
import { createTerminalSessionManager, validateId, validateSize } from './terminalSessionManager.mjs'

const manager = createTerminalSessionManager()
const windows = new Map()

function withoutHash(url) {
  try { const parsed = new URL(url); parsed.hash = ''; return parsed.href } catch { return null }
}

function trusted(event) {
  const owner = event.sender
  const state = windows.get(owner.id)
  const frame = event.senderFrame
  if (!state || state.owner !== owner || owner.isDestroyed() || !frame || frame.parent !== null ||
      withoutHash(frame.url) !== state.url) {
    throw new Error('Origem do terminal não autorizada.')
  }
  return state
}

function authorized(event) {
  const state = trusted(event)
  if (!state.allowed) throw new Error('Entre na aplicação antes de abrir um terminal.')
  return state
}

function revoke(owner, state) {
  state.allowed = false
  state.epoch++
  for (const pending of state.pending.values()) pending.controller.abort()
  state.pending.clear()
  manager.closeOwner(owner)
}

export function registerTerminalWindow(owner, url) {
  const state = { url: withoutHash(url), owner, allowed: false, epoch: 0, pending: new Map() }
  const ownerId = owner.id
  windows.set(ownerId, state)
  owner.on('did-start-navigation', (event, _url, isInPlace, isMainFrame) => {
    // Electron atual envia detalhes no evento; aceita a assinatura legada.
    if ((event.isMainFrame ?? isMainFrame) && !(event.isSameDocument ?? isInPlace)) revoke(owner, state)
  })
  owner.on('render-process-gone', () => revoke(owner, state))
  owner.once('destroyed', () => {
    revoke(owner, state)
    windows.delete(ownerId)
  })
}

export function terminalAuthorization(event) {
  const state = trusted(event)
  const epoch = state.epoch
  return user => {
    if (state.epoch !== epoch || state.owner.isDestroyed()) return
    if (!user) revoke(state.owner, state)
    else state.allowed = true
  }
}

export function revokeAllTerminalAccess() {
  for (const state of windows.values()) revoke(state.owner, state)
  manager.closeAll()
}

function managedSshEnabled() {
  return !app.isPackaged && process.platform === 'linux' &&
    (API_ENVIRONMENT.name === 'lab' && process.env.MKM_GATEWAY_SSH_LAB === '1' ||
     API_ENVIRONMENT.name === 'production' && process.env.MKM_GATEWAY_SSH_PRIMARY === '1')
}

export function registerTerminalHandlers() {
  ipcMain.handle('terminal:connection-mode', event => {
    authorized(event)
    return API_ENVIRONMENT.name === 'lab' ? (managedSshEnabled() ? 'managed-lab' : 'disabled') : managedSshEnabled() ? 'managed-primary' : 'legacy'
  })
  ipcMain.handle('terminal:create', async (event, options) => {
    const state = authorized(event)
    const { id, cols, rows, diagnostic, ssh, managedSsh } = options || {}
    validateId(id)
    validateSize(cols, rows)
    const epoch = state.epoch
    if (state.pending.has(id) || state.pending.size >= MAX_TERMINAL_TABS) {
      throw new Error('Limite de inicializações de terminal atingido.')
    }
    const ticket = { controller: new AbortController() }
    state.pending.set(id, ticket)
    const ensurePending = () => {
      if (authorized(event) !== state || state.epoch !== epoch || state.pending.get(id) !== ticket) {
        throw new Error('Sessão encerrada.')
      }
    }
    let launch, transferred = false
    try {
      if ([diagnostic, ssh, managedSsh].filter(value => value != null).length > 1) {
        throw new Error('Selecione apenas um tipo de terminal.')
      }
      if (ssh != null && (API_ENVIRONMENT.name === 'lab' || managedSshEnabled())) throw new Error('SSH por cadastro depende do gateway administrativo.')
      if (managedSsh != null && !managedSshEnabled()) {
        throw new Error('SSH gerenciado não autorizado.')
      }
      // Load the native PTY before obtaining a 60-second SSH ticket.
      ensurePending()
      let spawn
      try {
        const module = await import('node-pty')
        spawn = module.spawn ?? module.default?.spawn
        if (typeof spawn !== 'function') throw new Error('Módulo incompatível.')
      } catch {
        throw new Error('Node-PTY indisponível. Verifique a instalação e a recompilação para Electron.')
      }
      ensurePending()
      launch = managedSsh != null
        ? await openManagedSshLaunch(managedSsh, ticket.controller.signal)
        : ssh != null ? await prepareSshLaunch(ssh, authenticatedApiRequest)
        : diagnostic != null ? resolveDiagnostic(diagnostic) : undefined
      ensurePending()
      const result = manager.create(event.sender, { id, cols, rows }, spawn, launch)
      transferred = true
      return result
    } finally {
      if (!transferred) {
        ticket.controller.abort()
        try { launch?.close?.() } catch {}
      }
      if (state.pending.get(id) === ticket) state.pending.delete(id)
    }
  })
  for (const method of ['write', 'resize', 'ack', 'close']) {
    ipcMain.handle('terminal:' + method, (event, ...args) => {
      const state = trusted(event)
      // React unmount can request cleanup after logout already revoked
      // the owner and closed every PTY/tunnel. A late close is a no-op.
      // Never allow a foreign frame or a revoked window to affect a session.
      if (!state.allowed) {
        if (method === 'close') {
          validateId(args[0])
          return
        }
        throw new Error('Entre na aplicação antes de abrir um terminal.')
      }
      if (method === 'close') {
        validateId(args[0])
        state.pending.get(args[0])?.controller.abort()
        state.pending.delete(args[0])
      }
      manager[method](event.sender, ...args)
    })
  }
}

import { resolveShell } from './shellResolver.mjs'
import { MAX_TERMINAL_TABS, MAX_TERMINAL_SESSIONS } from '../../../shared/terminalLimits.mjs'

const HIGH = 256 * 1024
const LOW = 64 * 1024
const MAX = 1024 * 1024

export function validateSize(cols, rows) {
  if (!Number.isInteger(cols) || cols < 2 || cols > 500 ||
      !Number.isInteger(rows) || rows < 2 || rows > 300) {
    throw new Error('Dimensões inválidas do terminal.')
  }
}

export function validateId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)) {
    throw new Error('Identificador de terminal inválido.')
  }
}

export function createTerminalSessionManager({ resolve = resolveShell } = {}) {
  const sessions = new Map()
  const key = (owner, id) => owner.id + ':' + id

  function notify(owner, channel, payload) {
    if (!owner.isDestroyed()) {
      try { owner.send(channel, payload) } catch { /* janela encerrada */ }
    }
  }

  function finish(session, kill, reason) {
    if (sessions.get(session.key) !== session) return
    sessions.delete(session.key)
    for (const sub of session.subscriptions) {
      try { sub.dispose() } catch {}
    }
    try { session.closeTransport?.() } catch {}
    if (kill) {
      try { session.pty.kill() } catch { /* processo já encerrado */ }
    }
    if (reason) notify(session.owner, 'terminal:exit', { id: session.id, ...reason })
  }

  function find(owner, id) {
    validateId(id)
    return sessions.get(key(owner, id))
  }

  return {
    create(owner, { id, cols, rows }, spawn, launch) {
      try {
        validateId(id)
        validateSize(cols, rows)
        if (sessions.has(key(owner, id))) {
          throw new Error('Já existe uma sessão com este identificador.')
        }
        const ownerCount = [...sessions.values()].filter(s => s.owner === owner).length
        if (ownerCount >= MAX_TERMINAL_TABS || sessions.size >= MAX_TERMINAL_SESSIONS) {
          throw new Error('Limite de sessões atingido. Encerre um terminal antes de abrir outro.')
        }
        const shell = launch ?? resolve()
        const pty = spawn(shell.file, [...shell.args], {
          name: 'xterm-256color', cols, rows, cwd: shell.cwd, env: shell.env
        })
        const session = { key: key(owner, id), id, owner, pty, mode: shell.mode ?? 'local', pending: 0, paused: false, subscriptions: [], closeTransport: shell.close }
        sessions.set(session.key, session)
        try {
          session.subscriptions.push(pty.onData(data => {
            if (sessions.get(session.key) !== session) return
            session.pending += data.length
            if (session.pending > MAX) {
              finish(session, true, { reason: 'Limite de saída excedido.' })
              return
            }
            if (!session.paused && session.pending >= HIGH) {
              session.paused = true
              pty.pause()
            }
            notify(owner, 'terminal:data', { id, data })
          }))
          session.subscriptions.push(pty.onExit(({ exitCode }) => finish(session, false, { exitCode })))
          if (shell.closed) {
            const remoteEnded = () => finish(session, true, { reason: 'Conexão administrativa encerrada.' })
            void shell.closed.then(remoteEnded, remoteEnded)
          }
          return { id, shell: shell.label, mode: session.mode, command: shell.command }
        } catch (error) {
          finish(session, true)
          throw error
        }
      } catch (error) {
        // Caller transfers ownership only when create succeeds. An
        // idempotent managed launch also tolerates the inner cleanup.
        try { launch?.close?.() } catch {}
        throw error
      }
    },
    write(owner, id, data) {
      if (typeof data !== 'string' || data.length > 65536) throw new Error('Entrada inválida.')
      const session = find(owner, id)
      if (session && (session.mode !== 'diagnostic' || data === '\u0003')) session.pty.write(data)
    },
    resize(owner, id, cols, rows) {
      validateSize(cols, rows)
      const session = find(owner, id)
      if (session) session.pty.resize(cols, rows)
    },
    ack(owner, id, length) {
      if (!Number.isSafeInteger(length) || length < 1 || length > MAX) throw new Error('Confirmação inválida.')
      const session = find(owner, id)
      if (!session) return
      if (length > session.pending) throw new Error('Confirmação excede a saída pendente.')
      session.pending -= length
      if (session.paused && session.pending <= LOW) {
        session.paused = false
        session.pty.resume()
      }
    },
    close(owner, id) {
      const session = find(owner, id)
      if (session) finish(session, true)
    },
    closeOwner(owner) {
      for (const session of sessions.values()) {
        if (session.owner === owner) finish(session, true)
      }
    },
    closeAll() {
      for (const session of sessions.values()) finish(session, true)
    }
  }
}

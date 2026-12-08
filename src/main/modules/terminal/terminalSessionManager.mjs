import { resolveShell } from './shellResolver.mjs'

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
    for (const sub of session.subscriptions) sub.dispose()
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
    create(owner, { id, cols, rows }, spawn) {
      validateId(id)
      validateSize(cols, rows)
      if ([...sessions.values()].some(s => s.owner.id === owner.id)) {
        throw new Error('Já existe uma sessão local nesta janela.')
      }
      const shell = resolve()
      const pty = spawn(shell.file, shell.args, {
        name: 'xterm-256color', cols, rows, cwd: shell.cwd, env: shell.env
      })
      const session = { key: key(owner, id), id, owner, pty, pending: 0, paused: false, subscriptions: [] }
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
        return { id, shell: shell.label }
      } catch (error) {
        finish(session, true)
        throw error
      }
    },
    write(owner, id, data) {
      if (typeof data !== 'string' || data.length > 65536) throw new Error('Entrada inválida.')
      const session = find(owner, id)
      if (session) session.pty.write(data)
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
        if (session.owner.id === owner.id) finish(session, true)
      }
    },
    closeAll() {
      for (const session of sessions.values()) finish(session, true)
    }
  }
}

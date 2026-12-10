import net from 'node:net'
import WebSocket from 'ws'

const MAX_FRAME = 64 * 1024
const MAX_BUFFER = 256 * 1024
const SUBPROTOCOL = 'mkm-gateway-v1'

export function gatewayStreamUrl(environment) {
  const base = new URL(environment?.baseUrl)
  if (base.username || base.password || base.search || base.hash || base.pathname !== '/') {
    throw new Error('GATEWAY_INVALID_ENVIRONMENT')
  }
  if (environment.name === 'lab' && base.origin === 'http://127.0.0.1:13001') {
    return 'ws://127.0.0.1:13001/gateway/stream'
  }
  if (environment.name === 'production' && base.protocol === 'https:') {
    base.protocol = 'wss:'
    base.pathname = '/gateway/stream'
    return base.href
  }
  throw new Error('GATEWAY_INVALID_ENVIRONMENT')
}

function validateCredentials(value) {
  if (!value || typeof value.accessToken !== 'string' ||
    value.accessToken.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value.accessToken) ||
    typeof value.ticket !== 'string' ||
    !/^[A-Za-z0-9_-]{43}$/.test(value.ticket) ||
    Buffer.from(value.ticket, 'base64url').toString('base64url') !== value.ticket ||
    typeof value.expiresAt !== 'string' ||
    !Number.isFinite(Date.parse(value.expiresAt)) ||
    Date.parse(value.expiresAt) <= Date.now()) {
    throw new Error('GATEWAY_INVALID_TICKET')
  }
}

// Main-process primitive only. No IPC, renderer or RouterOS credentials.
// Acquire a fresh ticket only once, after the first local TCP connection.
export async function createLoopbackTunnel({
  environment, acquire, signal, onClose = () => {},
  connectWebSocket = (url, protocols, options) => new WebSocket(url, protocols, options),
  acceptMs = 30000, setupMs = 60000, lifetimeMs = 8 * 60 * 60 * 1000
} = {}) {
  const url = gatewayStreamUrl(environment)
  if (typeof acquire !== 'function' || typeof onClose !== 'function' ||
    ![[acceptMs,60000],[setupMs,60000],[lifetimeMs,28800000]].every(([n,max]) =>
      Number.isSafeInteger(n) && n>0 && n<=max)) {
    throw new Error('GATEWAY_INVALID_TUNNEL')
  }
  if (signal?.aborted) throw new Error('GATEWAY_CANCELLED')
  const controller = new AbortController()
  let local, ws, claimed = false, ended = false, ready = false
  let timer, pingTimer
  let sendBusy = false, receivedPong = true
  const server = net.createServer({ pauseOnConnect: true }, accept)
  let resolveClosed
  const closed = new Promise(resolve => { resolveClosed = resolve })
  function finish(reason = 'closed') {
    if (ended) return
    ended = true
    clearTimeout(timer)
    clearInterval(pingTimer)
    signal?.removeEventListener('abort', abort)
    controller.abort()
    local?.destroy()
    ws?.terminate()
    if (server.listening) server.close()
    resolveClosed(reason)
    try { onClose(reason) } catch {}
  }
  function abort() { finish('cancelled') }
  signal?.addEventListener('abort', abort, { once: true })
  server.on('error', () => finish('transport_error'))
  function arm(ms, reason) {
    clearTimeout(timer)
    timer = setTimeout(() => finish(reason), ms)
  }
  function accept(socket) {
    socket.on('error', () => {})
    if (ended || claimed || socket.remoteAddress !== '127.0.0.1') {
      socket.destroy()
      return
    }
    claimed = true
    local = socket
    // Close listening endpoint immediately; no additional local client can
    // share this ticket. Existing accepted socket remains alive.
    server.close()
    socket.once('close', () => finish())
    socket.once('end', () => finish())
    socket.on('error', () => finish('transport_error'))
    arm(setupMs, 'setup_timeout')
    void establish()
  }
  async function establish() {
    try {
      const credentials = await acquire({ signal: controller.signal })
      if (ended) return
      validateCredentials(credentials)
      ws = connectWebSocket(url, SUBPROTOCOL, {
        headers: {
          Authorization: 'Bearer ' + credentials.accessToken,
          'X-MKM-Gateway-Ticket': credentials.ticket
        },
        followRedirects: false,
        rejectUnauthorized: true,
        perMessageDeflate: false,
        maxPayload: MAX_FRAME,
        handshakeTimeout: 15000
      })
      ws.on('error', () => finish('transport_error'))
      ws.once('close', () => finish())
      ws.on('open', () => {
        if (ws.protocol !== SUBPROTOCOL) return finish('transport_error')
      })
      ws.on('pong', () => { receivedPong = true })
      ws.on('message', (data, binary) => {
        if (ended) return
        if (!ready) {
          if (binary || !Buffer.isBuffer(data) || data.toString('utf8') !== 'READY' ||
            ws.protocol !== SUBPROTOCOL) return finish('transport_error')
          ready = true
          arm(lifetimeMs, 'expired')
          pingTimer = setInterval(() => {
            if (!receivedPong || ws.readyState !== WebSocket.OPEN) return finish('transport_error')
            receivedPong = false
            try { ws.ping() } catch { finish('transport_error') }
          }, 30000)
          local.on('data', send)
          local.on('drain', () => { if (!ended) ws.resume() })
          local.resume()
          return
        }
        if (!binary || !Buffer.isBuffer(data) || data.length > MAX_FRAME ||
          local.destroyed || local.writableLength + data.length > MAX_BUFFER) {
          return finish('transport_error')
        }
        if (!local.write(data)) ws.pause()
      })
    } catch { finish('transport_error') }
  }
  function send(chunk) {
    if (ended) return
    local.pause()
    if (!ready || sendBusy || chunk.length > MAX_BUFFER ||
      ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > MAX_BUFFER) {
      return finish('transport_error')
    }
    sendBusy = true
    let offset = 0
    function next(error) {
      if (error || ended) return finish('transport_error')
      if (offset === chunk.length) {
        sendBusy = false
        local.resume()
        return
      }
      const part = chunk.subarray(offset, offset + MAX_FRAME)
      offset += part.length
      try { ws.send(part, { binary: true }, next) } catch { finish('transport_error') }
    }
    next()
  }
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen({ host: '127.0.0.1', port: 0, exclusive: true }, resolve)
    })
    if (ended || signal?.aborted) throw new Error('GATEWAY_CANCELLED')
    const address = server.address()
    if (!address || address.address !== '127.0.0.1') throw new Error('GATEWAY_INVALID_BIND')
    arm(acceptMs, 'accept_timeout')
    return Object.freeze({ host: '127.0.0.1', port: address.port, closed, close: abort })
  } catch {
    finish('transport_error')
    if (server.listening) server.close()
    throw new Error('GATEWAY_LISTEN_REFUSED')
  }
}

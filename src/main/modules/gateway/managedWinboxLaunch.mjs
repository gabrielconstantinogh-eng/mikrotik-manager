import { spawn as nodeSpawn } from 'node:child_process'
import { accessSync, constants } from 'node:fs'
import { randomUUID } from 'node:crypto'

const WINBOX_PATH = '/home/gabriel/Área de trabalho/WinBox'

// Native login over the selected administrative gateway. No credential arguments, maintenance
// account, IPC registration, or fallback to direct equipment addresses.
export async function launchManagedWinbox({
  environment, equipmentId, openTunnel, signal, onClose = () => {},
  spawn = nodeSpawn, checkExecutable = path => accessSync(path, constants.X_OK)
} = {}) {
  if (!(environment?.name === 'lab' && environment.baseUrl === 'http://127.0.0.1:13001' ||
        environment?.name === 'production' && environment.baseUrl === 'https://162.35.42.197') ||
      typeof equipmentId !== 'string' || !/^[1-9][0-9]{0,18}$/.test(equipmentId) ||
      BigInt(equipmentId)>9223372036854775807n ||
      typeof openTunnel !== 'function' || typeof onClose !== 'function' || signal?.aborted) {
    throw new Error('GATEWAY_NATIVE_REFUSED')
  }
  checkExecutable(WINBOX_PATH)
  let tunnel, child, ended = false
  const sessionId = randomUUID()
  function finish(reason) {
    if (ended) return
    ended = true
    signal?.removeEventListener('abort', abort)
    try { tunnel?.close() } catch {}
    if (child && child.exitCode === null && child.signalCode === null) {
      try { child.kill('SIGTERM') } catch {}
    }
    try { onClose({ sessionId, reason }) } catch {}
  }
  function abort() { finish('cancelled') }
  signal?.addEventListener('abort', abort, { once: true })
  try {
    tunnel = await openTunnel(equipmentId)
    if (ended || signal?.aborted) {
      try { tunnel?.close() } catch {}
      throw new Error('GATEWAY_NATIVE_CANCELLED')
    }
    if (tunnel?.host !== '127.0.0.1' || !Number.isInteger(tunnel.port) ||
        tunnel.port < 1 || tunnel.port > 65535 ||
        typeof tunnel.close !== 'function' || typeof tunnel.closed?.then !== 'function') {
      throw new Error('GATEWAY_NATIVE_ENDPOINT')
    }
    tunnel.closed.then(reason => finish(reason), () => finish('transport_error'))
    // Only the temporary address is passed. WinBox must present its own
    // native authentication UI; do not supply username/password placeholders.
    child = spawn(WINBOX_PATH, ['127.0.0.1:'+tunnel.port], {
      shell: false, detached: false, stdio: 'ignore', windowsHide: true
    })
    await new Promise((resolve, reject) => {
      child.once('spawn', resolve)
      child.once('error', () => {
        finish('spawn_error')
        reject(new Error('GATEWAY_NATIVE_SPAWN'))
      })
      child.once('close', () => finish('native_closed'))
    })
    if (ended || signal?.aborted) throw new Error('GATEWAY_NATIVE_CANCELLED')
    return Object.freeze({ sessionId, close: abort })
  } catch {
    finish('launch_error')
    throw new Error('Não foi possível iniciar o WinBox gerenciado.')
  }
}

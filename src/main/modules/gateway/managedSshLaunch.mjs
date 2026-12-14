import { createLoopbackTunnel } from './gatewayTunnel.mjs'
import { preparePinnedSsh } from './pinnedSshLaunch.mjs'
import { validateSshUsername, validateEquipmentId } from '../terminal/sshResolver.mjs'

const PIN = /^SHA256:[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]$/

export function validateManagedSshRequest(request, environment = {name:'lab',baseUrl:'http://127.0.0.1:13001'}) {
  if (!request || typeof request !== 'object' || Array.isArray(request) ||
      Object.keys(request).sort().join(',') !== 'equipmentId,username' ||
      typeof request.equipmentId !== 'string' ||
      !(environment?.name === 'lab' && environment.baseUrl === 'http://127.0.0.1:13001' && request.equipmentId === '3' ||
        environment?.name === 'production' && environment.baseUrl === 'https://162.35.42.197')) {
    throw new Error('GATEWAY_SSH_REFUSED')
  }
  const username = validateSshUsername(request.username)
  if (['mkm-maintenance', 'mkm-monitor'].includes(username.toLowerCase())) {
    throw new Error('GATEWAY_SSH_TECHNICAL_IDENTITY')
  }
  return { equipmentId: validateEquipmentId(request.equipmentId), username }
}

// The authenticated ticket and pin must be obtained before OpenSSH starts.
// The same receipt/token pair is used once; do not retry a claim or expose
// secrets in the terminal descriptor. Unlike WinBox, no wait for human input
// is needed before connecting the native SSH client.
export async function prepareManagedSshLaunch(request, {
  environment, signal, acquire, openTunnel = createLoopbackTunnel,
  prepare = preparePinnedSsh
} = {}) {
  const { equipmentId, username } = validateManagedSshRequest(request, environment)
  if (
      signal?.aborted || typeof acquire !== 'function') {
    throw new Error('GATEWAY_SSH_REFUSED')
  }
  let tunnel, launch
  const controller = new AbortController()
  function abort() {
    controller.abort()
    try { launch?.close() } catch {}
  }
  signal?.addEventListener('abort', abort, { once: true })
  try {
    const receipt = await acquire({ equipmentId, signal: controller.signal })
    if (controller.signal.aborted) throw new Error('GATEWAY_SSH_CANCELLED')
    if (!receipt || typeof receipt.sshFingerprint !== 'string' || !PIN.test(receipt.sshFingerprint) ||
        typeof receipt.accessToken !== 'string' || receipt.accessToken.length > 8192 ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(receipt.accessToken) ||
        typeof receipt.ticket !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(receipt.ticket) ||
        Buffer.from(receipt.ticket,'base64url').toString('base64url') !== receipt.ticket ||
        typeof receipt.expiresAt !== 'string' || !Number.isFinite(Date.parse(receipt.expiresAt)) ||
        Date.parse(receipt.expiresAt) <= Date.now()) {
      throw new Error('GATEWAY_SSH_INVALID_RECEIPT')
    }
    let credentials = { accessToken: receipt.accessToken, ticket: receipt.ticket, expiresAt: receipt.expiresAt }
    tunnel = await openTunnel({
      environment, signal: controller.signal,
      async acquire({signal: innerSignal}) {
        const value = credentials
        credentials = null
        if (!value || innerSignal.aborted || controller.signal.aborted ||
            Date.parse(value.expiresAt) <= Date.now()) throw new Error('GATEWAY_SSH_CANCELLED')
        return value
      },
      onClose() { credentials = null }
    })
    if (controller.signal.aborted) throw new Error('GATEWAY_SSH_CANCELLED')
    launch = prepare({environment, equipmentId, username, sshFingerprint:receipt.sshFingerprint, tunnel})
    const close = () => {
      signal?.removeEventListener('abort', abort)
      abort()
    }
    void tunnel.closed.then(close, close)
    if (controller.signal.aborted) throw new Error('GATEWAY_SSH_CANCELLED')
    return Object.freeze({...launch, closed:tunnel.closed, close})
  } catch (error) {
    signal?.removeEventListener('abort', abort)
    abort()
    try { tunnel?.close() } catch {}
    throw error
  }
}

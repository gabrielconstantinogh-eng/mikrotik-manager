import { API_ENVIRONMENT, apiRequest } from '../../shared/http/apiClient.js'
import { getAccessToken, sessionEpoch, assertSessionEpoch } from '../auth/authSessionService.js'
import { createLoopbackTunnel } from './gatewayTunnel.mjs'
import { prepareManagedSshLaunch, validateManagedSshRequest } from './managedSshLaunch.mjs'

const active = new Set()
const MAX_TUNNELS = 16

function equipmentIdentifier(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,18}$/.test(value) ||
      BigInt(value)>9223372036854775807n) {
    throw new Error('Equipamento inválido.')
  }
  return value
}

// Main-process only. No IPC registration until managed WinBox credentials
// and trusted renderer authorization are integrated. Never fall back to legacy.
export async function openManagedWinboxTunnel(equipmentId, signal, onClose = () => {}) {
  const id = equipmentIdentifier(equipmentId)
  if (signal?.aborted || typeof onClose !== 'function' || active.size >= MAX_TUNNELS) {
    throw new Error('Limite de conexões administrativas atingido ou sessão encerrada.')
  }
  const epoch = sessionEpoch()
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort',abort,{once:true})
  active.add(controller)
  const release = () => {
    active.delete(controller)
    signal?.removeEventListener('abort',abort)
  }
  try {
    return await createLoopbackTunnel({
      environment: API_ENVIRONMENT,
      signal: controller.signal,
      onClose(reason) {
        release()
        onClose(reason)
      },
      async acquire({ signal }) {
        if (signal.aborted) throw new Error('GATEWAY_CANCELLED')
        const accessToken = await getAccessToken(epoch)
        assertSessionEpoch(epoch)
        if (signal.aborted || !accessToken) throw new Error('GATEWAY_CANCELLED')
        const receipt = await apiRequest('/gateway/tickets', {
          method: 'POST',
          body: { equipmentId: id, protocol: 'winbox' },
          accessToken
        })
        assertSessionEpoch(epoch)
        if (signal.aborted) throw new Error('GATEWAY_CANCELLED')
        return { accessToken, ticket: receipt?.ticket, expiresAt: receipt?.expiresAt }
      }
    })
  } catch {
    controller.abort()
    release()
    throw new Error('Não foi possível preparar a conexão administrativa.')
  }
}

// Share the global cap with native WinBox. The same access token is used
// for issuance and redemption; an expired token is not retried here.
export async function openManagedSshLaunch(request, signal) {
  validateManagedSshRequest(request, API_ENVIRONMENT)
  if (signal?.aborted || active.size >= MAX_TUNNELS) {
    throw new Error('Limite de conexões administrativas atingido ou sessão encerrada.')
  }
  const epoch = sessionEpoch()
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  active.add(controller)
  const release = () => {
    active.delete(controller)
    signal?.removeEventListener('abort', abort)
  }
  try {
    const launch = await prepareManagedSshLaunch(request, {
      environment: API_ENVIRONMENT, signal: controller.signal,
      async acquire({ equipmentId, signal }) {
        const accessToken = await getAccessToken(epoch)
        assertSessionEpoch(epoch)
        if (signal.aborted || !accessToken) throw new Error('GATEWAY_SSH_CANCELLED')
        const receipt = await apiRequest('/gateway/tickets', {
          method:'POST', body:{equipmentId,protocol:'ssh'}, accessToken
        })
        assertSessionEpoch(epoch)
        if (signal.aborted) throw new Error('GATEWAY_SSH_CANCELLED')
        return {accessToken, ticket:receipt?.ticket, expiresAt:receipt?.expiresAt,
          sshFingerprint:receipt?.sshFingerprint}
      }
    })
    if (controller.signal.aborted) {
      launch.close()
      throw new Error('GATEWAY_SSH_CANCELLED')
    }
    void launch.closed.then(release, release)
    return launch
  } catch {
    controller.abort()
    release()
    throw new Error('Não foi possível preparar a conexão SSH administrativa.')
  }
}

export function revokeAllGatewayTunnels() {
  for (const controller of [...active]) controller.abort()
}

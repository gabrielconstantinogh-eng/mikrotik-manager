import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { getAccessToken } from '../auth/authSessionService.js'
import { createLoopbackTunnel } from './gatewayTunnel.mjs'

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
export async function openManagedWinboxTunnel(equipmentId, onClose = () => {}) {
  const id = equipmentIdentifier(equipmentId)
  if (typeof onClose !== 'function' || active.size >= MAX_TUNNELS) {
    throw new Error('Limite de conexões administrativas atingido.')
  }
  const controller = new AbortController()
  active.add(controller)
  try {
    return await createLoopbackTunnel({
      environment: API_ENVIRONMENT,
      signal: controller.signal,
      onClose(reason) {
        active.delete(controller)
        onClose(reason)
      },
      async acquire({ signal }) {
        if (signal.aborted) throw new Error('GATEWAY_CANCELLED')
        const receipt = await authenticatedApiRequest('/gateway/tickets', {
          method: 'POST',
          body: { equipmentId: id, protocol: 'winbox' }
        })
        if (signal.aborted) throw new Error('GATEWAY_CANCELLED')
        const accessToken = await getAccessToken()
        if (signal.aborted) throw new Error('GATEWAY_CANCELLED')
        return { accessToken, ticket: receipt?.ticket, expiresAt: receipt?.expiresAt }
      }
    })
  } catch {
    active.delete(controller)
    throw new Error('Não foi possível preparar a conexão administrativa.')
  }
}

export function revokeAllGatewayTunnels() {
  for (const controller of [...active]) controller.abort()
}

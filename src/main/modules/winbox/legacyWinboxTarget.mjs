import { isIP } from 'node:net'
import { validateEquipmentId } from '../terminal/sshResolver.mjs'
import { validateTarget, validatePort } from '../terminal/diagnosticResolver.mjs'

// Direct legacy path only. No credentials endpoint, even when a legacy
// equipment still has a stored password for other historical workflows.
export async function prepareLegacyWinboxArgs(equipmentId, apiRequest) {
  const id = validateEquipmentId(equipmentId)
  const row = await apiRequest('/equipments/' + id)
  if (!row || String(row.id) !== id) throw new Error('Equipamento não encontrado.')
  if (row.transport === 'isolated' || row.administrativeAccess === false ||
      row.reservationId != null || (row.lifecycleStatus != null && row.lifecycleStatus !== 'legacy')) {
    throw new Error('Equipamento gerenciado exige gateway administrativo.')
  }
  const host = validateTarget(row.host)
  const port = validatePort(row.port)
  return [ (isIP(host) === 6 ? '[' + host + ']' : host) + ':' + port ]
}

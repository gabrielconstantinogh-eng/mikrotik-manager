// Presentation-only policy. Actual access is authorized again by main
// and the API at launch. Monitoring observations are not port probes.
const MODES = new Set(['managed-lab', 'managed-primary', 'legacy', 'disabled'])
const MAX_OBSERVATION_AGE = 120000
const validId = value => typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value) &&
  BigInt(value) <= 9223372036854775807n
export function humanSshUsername(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,149}$/.test(value) &&
    !['mkm-maintenance', 'mkm-monitor'].includes(value.toLowerCase())
}

function observation(row, asOf) {
  const checked = Date.parse(row?.last_check_at)
  const reference = Date.parse(asOf)
  if (!Number.isFinite(checked) || !Number.isFinite(reference) ||
      checked > reference || reference - checked > MAX_OBSERVATION_AGE ||
      row?.enabled !== true || !['online','offline'].includes(row.status)) {
    return { status: 'unknown', checkedAt: null }
  }
  return { status: row.status, checkedAt: row.last_check_at }
}

export function buildConnectionCards(inventory, {winboxMode, sshMode, monitoring, directChecks} = {}) {
  if (!Array.isArray(inventory)) throw new Error('Inventário inválido.')
  const wb = MODES.has(winboxMode) ? winboxMode : 'disabled'
  const ssh = MODES.has(sshMode) ? sshMode : 'disabled'
  const monitor = new Map((Array.isArray(monitoring?.items) ? monitoring.items : []).map(r => [String(r?.equipment_id),r]))
  const checks = new Map((Array.isArray(directChecks) ? directChecks : []).map(r => [String(r?.id),r]))
  const seen = new Set()
  const cards = []
  for (const item of inventory) {
    const id = typeof item?.id === 'number' && Number.isSafeInteger(item.id) ? String(item.id) : item?.id
    if (!validId(id) || seen.has(id) || typeof item.name !== 'string' ||
        typeof item.host !== 'string') continue
    seen.add(id)
    const managed = item.transport === 'isolated' || item.reservationId != null ||
      (item.lifecycleStatus != null && item.lifecycleStatus !== 'legacy')
    const eligible = mode => item.transport === 'isolated' && item.lifecycleStatus === 'managed' &&
      validId(item.reservationId) && (mode === 'managed-primary' || mode === 'managed-lab' && id === '3' && item.reservationId === '4')
    const legacy = !managed && item.administrativeAccess !== false
    const row = monitor.get(id)
    const current = observation(row?.host === item.host ? row : null, monitoring?.as_of)
    const probe = checks.get(id)
    const direct = legacy && wb === 'legacy' && probe?.host === item.host &&
      Number(probe?.winbox?.port) === Number(item.port) &&
      typeof probe?.ping?.online === 'boolean' && typeof probe?.winbox?.open === 'boolean' ? probe : null
    const status = managed ? current.status : direct ?
      (direct.ping.online || direct.winbox.open ? 'online' : 'offline') : 'unknown'
    cards.push({
      id, name:item.name, host:item.host, managed, status,
      checkedAt: managed ? current.checkedAt : direct?.checkedAt ?? null,
      source: managed ? 'monitoring' : direct ? 'direct' : 'unknown',
      ping: direct?.ping ?? null, winbox: direct?.winbox ?? null,
      canWinbox: managed ? eligible(wb) : legacy && wb === 'legacy' && direct?.winbox?.open === true,
      canSsh: managed && eligible(ssh),
      lifecycleStatus:item.lifecycleStatus ?? (managed ? 'unknown' : 'legacy')
    })
  }
  return cards
}

export function managedSshTabRequest(card, username) {
  if (!card?.managed || card.canSsh !== true || !validId(card.id) || !humanSshUsername(username)) {
    throw new Error('Conexão SSH não disponível ou usuário inválido.')
  }
  return {managedSsh:{equipmentId:card.id,username},name:'SSH · '+card.name}
}

import { describeProvisioning } from './provisioningState.mjs'

const pending = new Set(['pending', 'isolating'])
const history = new Set(['retired', 'expired', 'aborted', 'cancelled', 'csr_rejected'])
export const LIFECYCLE_FRESH_MS = 90000
export function needsLifecycle(row) {
  return ['active', 'isolating', 'retired'].includes(describeProvisioning(row, row.detail).state)
}
// One bounded queue for the entire page, never a timer per card.
export function chooseLifecycleBatch(rows, cache, preferred, max = 2) {
  return rows.filter(needsLifecycle).sort((a, b) => {
    if (a.id === b.id) return 0
    if (a.id === preferred) return -1
    if (b.id === preferred) return 1
    return (cache.get(a.id)?.checkedAt ?? -Infinity) - (cache.get(b.id)?.checkedAt ?? -Infinity)
  }).slice(0, max)
}
export function lifecyclePresentation(row, now = Date.now()) {
  const base = describeProvisioning(row, row.detail)
  const entry = row.lifecycle
  const fresh = Boolean(entry?.job && entry.checkedAt <= now && now - entry.checkedAt <= LIFECYCLE_FRESH_MS)
  const job = fresh ? entry.job : null
  const status = job?.status
  const purged = status === 'purged'
  const archived = status === 'archived'
  const inFlight = !purged && !archived && (pending.has(status) || base.state === 'isolating' || (!fresh && pending.has(entry?.job?.status)))
  const closed = purged || archived || (base.state === 'retired' && !inFlight)
  const label = purged ? 'Excluído permanentemente' : archived ? 'Arquivado' : inFlight ? 'Desprovisionamento em andamento' : base.state === 'retired' ? 'Reserva encerrada' : base.label
  const group = closed || (!inFlight && history.has(base.state)) ? 'history' : !inFlight && base.state === 'active' ? 'active' : 'pending'
  const canDecommission = fresh && !inFlight && !purged && !archived && status === 'not_requested' && base.state === 'active'
  const canPurge = fresh && !inFlight && (archived || (base.state === 'retired' && status === 'not_requested' && Boolean(row.detail?.equipment_id)))
  const canCleanup = fresh && !inFlight && (purged || archived || (base.state === 'retired' && status === 'not_requested'))
  return {base, job, fresh, inFlight, label, group, canDecommission, canPurge, canCleanup,
    enrollment: fresh && group === 'active' && status === 'not_requested' ? entry.enrollment : null}
}
export function filterReservations(rows, filter = 'all', query = '') {
  const q = query.trim().toLocaleLowerCase('pt-BR')
  return rows.filter(row => {
    const group = lifecyclePresentation(row).group
    return (filter === 'all' || filter === group) && (!q || [row.id,row.name,row.address,row.description].some(value => String(value ?? '').toLocaleLowerCase('pt-BR').includes(q)))
  })
}

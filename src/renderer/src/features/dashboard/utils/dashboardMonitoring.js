
export const STATES = Object.freeze([
  { key: 'online', label: 'Online', color: '#10b981' },
  { key: 'offline', label: 'Offline', color: '#f87171' },
  { key: 'auth_error', label: 'Erro de autenticação', color: '#f59e0b' },
  { key: 'tls_error', label: 'Erro TLS', color: '#fb923c' },
  { key: 'api_error', label: 'Erro na API RouterOS', color: '#eab308' },
  { key: 'unknown', label: 'Desconhecido', color: '#a78bfa' },
  { key: 'disabled', label: 'Desabilitado', color: '#64748b' },
  { key: 'not_configured', label: 'Não configurado', color: '#60a5fa' }
])
const ATTENTION = ['offline', 'auth_error', 'tls_error', 'api_error', 'unknown']
const count = (v) => Number.isSafeInteger(v) && v >= 0

export function validOverview(data) {
  const s = data?.summary
  return Boolean(s && count(s.total) && STATES.every(({ key }) => count(s[key])) &&
    STATES.reduce((sum, { key }) => sum + s[key], 0) === s.total &&
    Array.isArray(data.items) && typeof data.pagination?.has_more === 'boolean')
}

export function validEvents(data) {
  const s = data?.summary
  return Boolean(s && ['total', 'open', 'resolved', 'critical_open'].every((key) => count(s[key])) &&
    s.total === s.open + s.resolved && s.critical_open <= s.open && Array.isArray(data.items))
}

export function attentionCount(summary) {
  return summary ? ATTENTION.reduce((sum, key) => sum + summary[key], 0) : null
}

export function attentionItems(items) {
  return items.filter((item) => ATTENTION.includes(item.status)).sort((a, b) =>
    ATTENTION.indexOf(a.status) - ATTENTION.indexOf(b.status))
}

export function onlinePercentage(summary) {
  return summary?.total > 0 ? summary.online * 100 / summary.total : null
}

export function stateGradient(summary) {
  if (!summary?.total) return '#334155'
  let position = 0
  const stops = STATES.filter(({ key }) => summary[key] > 0).map(({ key, color }) => {
    const start = position
    position += summary[key] / summary.total * 100
    return `${color} ${start}% ${Math.min(position, 100)}%`
  })
  return `conic-gradient(${stops.join(', ')})`
}

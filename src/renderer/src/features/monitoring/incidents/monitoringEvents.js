export const EVENT_TYPES = Object.freeze({
  equipment_unreachable: 'Equipamento inacessível',
  equipment_auth_error: 'Erro de autenticação',
  equipment_tls_error: 'Erro TLS',
  equipment_api_error: 'Erro na API RouterOS',
  link_interface_down: 'Interface WAN inoperante',
  link_internet_down: 'Internet indisponível',
  link_packet_loss: 'Perda de pacotes',
  link_high_latency: 'Latência elevada'
})

export const EVENT_PERIODS = [
  { id: 'all', label: 'Todo o histórico', days: null },
  { id: '24h', label: 'Últimas 24 horas', days: 1 },
  { id: '7d', label: 'Últimos 7 dias', days: 7 },
  { id: '30d', label: 'Últimos 30 dias', days: 30 },
  { id: '90d', label: 'Últimos 90 dias', days: 90 },
  { id: '365d', label: 'Últimos 365 dias', days: 365 }
]

export function validEventId(id) {
  return typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n
}

export function buildEventQuery(filters, offset, now = Date.now()) {
  const query = { limit: 25, offset, status: filters.status }
  if (filters.equipmentId) query.equipment_id = filters.equipmentId
  if (filters.severity) query.severity = filters.severity
  if (filters.eventType) query.event_type = filters.eventType
  const period = EVENT_PERIODS.find((item) => item.id === filters.period)
  if (!period) throw new Error('Período inválido.')
  if (period.days !== null) {
    query.from = new Date(now - period.days * 86400000).toISOString()
    query.to = new Date(now).toISOString()
  }
  return query
}

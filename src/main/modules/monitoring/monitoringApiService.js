import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'

import { monitoringConfigApiService } from './monitoringConfigApiService.js'

export const monitoringApiService = {
  ...monitoringConfigApiService,

  async getEvents(options = {}) {
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
      throw new Error('Filtros de incidentes inválidos.')
    }
    const allowed = ['limit', 'offset', 'equipment_id', 'interface_id', 'status', 'severity', 'event_type', 'from', 'to']
    if (Object.keys(options).some((key) => !allowed.includes(key))) {
      throw new Error('Filtro de incidentes não permitido.')
    }
    const { limit = 25, offset = 0, status = 'all', equipment_id, interface_id, severity, event_type, from, to } = options
    const validId = (id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n
    const types = ['equipment_unreachable', 'equipment_auth_error', 'equipment_tls_error', 'equipment_api_error', 'link_interface_down', 'link_internet_down', 'link_packet_loss', 'link_high_latency']
    const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === (value.includes('.') ? value : value.replace('Z', '.000Z'))
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 10000 || !['all', 'open', 'resolved'].includes(status) || (equipment_id !== undefined && !validId(equipment_id)) || (interface_id !== undefined && (!validId(interface_id) || !validId(equipment_id))) || (severity !== undefined && !['info', 'warning', 'critical'].includes(severity)) || (event_type !== undefined && !types.includes(event_type))) {
      throw new Error('Filtros de incidentes inválidos.')
    }
    if (from !== undefined || to !== undefined) {
      if (!validDate(from) || !validDate(to) || Date.parse(to) <= Date.parse(from) || Date.parse(to) - Date.parse(from) > 365 * 86400000) {
        throw new Error('Período de incidentes inválido.')
      }
    }
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset), status })
    for (const [key, value] of Object.entries({ equipment_id, interface_id, severity, event_type, from, to })) {
      if (value !== undefined) params.set(key, value)
    }
    return authenticatedApiRequest(`/monitoring/events?${params.toString()}`)
  },

  async getHistory(id, options = {}) {
    const validId = (value) => typeof value === 'string' &&
      /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n
    if (!validId(id)) throw new Error('Identificador inválido.')
    const { metric, resolution, from, to, interface_id, peer_id } = options
    const resourceMetrics = ['cpu_load', 'memory_usage', 'disk_usage', 'uptime']
    const wanMetrics = ['rx_rate', 'tx_rate', 'probe_latency_avg', 'probe_packet_loss']
    const peerMetrics = ['wireguard_rx_rate', 'wireguard_tx_rate', 'wireguard_handshake_age']
    const resource = resourceMetrics.includes(metric)
    const wan = wanMetrics.includes(metric)
    const peer = peerMetrics.includes(metric)
    if (!(resource || wan || peer) || !['raw', '5m', '1h'].includes(resolution)) {
      throw new Error('Métrica ou resolução inválida.')
    }
    const canonical = (value) => typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value
    if (!canonical(from) || !canonical(to) || Date.parse(from) >= Date.parse(to)) {
      throw new Error('Período inválido.')
    }
    const duration = Date.parse(to) - Date.parse(from)
    const bucket = { raw: 0, '5m': 300000, '1h': 3600000 }[resolution]
    const maxDays = { raw: 1, '5m': 7, '1h': 365 }[resolution]
    if (duration > maxDays * 86400000 ||
      (bucket && (Date.parse(from) % bucket || Date.parse(to) % bucket))) {
      throw new Error('Período incompatível com a resolução.')
    }
    if ((resource && (interface_id != null || peer_id != null)) ||
      (wan && (!validId(interface_id) || peer_id != null)) ||
      (peer && (!validId(interface_id) || !validId(peer_id)))) {
      throw new Error('Escopo da métrica inválido.')
    }
    const params = new URLSearchParams({ metric, resolution, from, to })
    if (interface_id != null) params.set('interface_id', interface_id)
    if (peer_id != null) params.set('peer_id', peer_id)
    return authenticatedApiRequest(`/monitoring/equipments/${id}/metrics?${params}`)
  },


  async getEquipment(id) {
    if (
      typeof id !== 'string' ||
      !/^[1-9]\d{0,18}$/.test(id) ||
      BigInt(id) > 9223372036854775807n
    ) {
      throw new Error('Identificador de equipamento inválido.')
    }
  
    return authenticatedApiRequest(
      `/monitoring/equipments/${id}`
    )
  },

  async getInterfaces(id, options = {}) {
    if (
      typeof id !== 'string' ||
      !/^[1-9]\d{0,18}$/.test(id) ||
      BigInt(id) > 9223372036854775807n
    ) {
      throw new Error('Identificador de equipamento inválido.')
    }
  
    const { limit = 50, offset = 0 } = options
  
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset > 10000
    ) {
      throw new Error('Parâmetros de paginação inválidos.')
    }
  
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset)
    })
  
    return authenticatedApiRequest(
      `/monitoring/equipments/${id}/interfaces?${params}`
    )
  },

  async getLinks(id, options = {}) {
    if (
      typeof id !== 'string' ||
      !/^[1-9]\d{0,18}$/.test(id) ||
      BigInt(id) > 9223372036854775807n
    ) {
      throw new Error('Identificador de equipamento inválido.')
    }
  
    const { limit = 10, offset = 0 } = options
  
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset > 10000
    ) {
      throw new Error('Parâmetros de paginação inválidos.')
    }
  
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset)
    })
  
    return authenticatedApiRequest(
      `/monitoring/equipments/${id}/links?${params}`
    )
  },


async getWireGuard(id, options = {}) {
  if (
    typeof id !== 'string' ||
    !/^[1-9]\d{0,18}$/.test(id) ||
    BigInt(id) > 9223372036854775807n
  ) {
    throw new Error('Identificador de equipamento inválido.')
  }

  const { limit = 10, offset = 0 } = options

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 10000
  ) {
    throw new Error('Parâmetros de paginação inválidos.')
  }

  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset)
  })

  return authenticatedApiRequest(
    `/monitoring/equipments/${id}/wireguard?${params}`
  )
},

  
  async getOverview(options = {}) {
    const { limit = 50, offset = 0 } = options

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset > 10000
    ) {
      throw new Error('Parâmetros de paginação inválidos.')
    }

    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset)
    })

    return authenticatedApiRequest(
      `/monitoring/overview?${params.toString()}`
    )
  }
}
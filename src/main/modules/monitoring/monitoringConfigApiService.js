import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'

const classifications = ['unclassified', 'wan_primary', 'wan_secondary', 'lan', 'vlan', 'wireguard', 'other']

function validId(id) {
  return typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n
}

function validateId(id) {
  if (!validId(id)) throw invalid('Identificador inválido.')
}

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 })
}

function validateFields(data, allowed) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length || Object.keys(data).some((key) => !allowed.includes(key))) {
    throw invalid('Campos de configuração inválidos.')
  }
}

export function validateSettingsPayload(data) {
  validateFields(data, ['enabled', 'restPort', 'username', 'password'])
  if (typeof data.enabled !== 'boolean' || !Number.isInteger(data.restPort) || data.restPort < 1 || data.restPort > 65535 || typeof data.username !== 'string' || !data.username.trim() || data.username.length > 150 || data.username.includes(':')) {
    throw invalid('Usuário, porta ou estado de monitoramento inválido.')
  }
  const result = { enabled: data.enabled, restPort: data.restPort, username: data.username.trim() }
  if (Object.hasOwn(data, 'password')) {
    if (typeof data.password !== 'string' || data.password.length < 1 || data.password.length > 256) throw invalid('Senha inválida.')
    result.password = data.password
  }
  return result
}

export function validateInterfacePayload(data) {
  validateFields(data, ['classification', 'alerts_enabled'])
  const result = {}
  if (Object.hasOwn(data, 'classification')) {
    if (!classifications.includes(data.classification)) throw invalid('Classificação inválida.')
    result.classification = data.classification
  }
  if (Object.hasOwn(data, 'alerts_enabled')) {
    if (typeof data.alerts_enabled !== 'boolean') throw invalid('Estado de alertas inválido.')
    result.alerts_enabled = data.alerts_enabled
  }
  return result
}

export const monitoringConfigApiService = {
  async getSettings(id) {
    validateId(id)
    return authenticatedApiRequest(`/monitoring/equipments/${id}/settings`)
  },
  async updateSettings(id, data) {
    validateId(id)
    return authenticatedApiRequest(`/monitoring/equipments/${id}/settings`, { method: 'PUT', body: validateSettingsPayload(data) })
  },
  async updateInterface(id, data) {
    validateId(id)
    return authenticatedApiRequest(`/monitoring/interfaces/${id}`, { method: 'PATCH', body: validateInterfacePayload(data) })
  }
}

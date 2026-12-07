async function unwrapConfig(promise) {
  const result = await promise
  if (result?.ok !== true) {
    throw Object.assign(new Error('Operação de configuração não concluída.'), { statusCode: result?.statusCode ?? null })
  }
  return result.data
}

export const monitoringService = {
  async getSettings(id) {
    return unwrapConfig(window.api.monitoring.getSettings(id))
  },
  async updateSettings(id, data) {
    return unwrapConfig(window.api.monitoring.updateSettings(id, data))
  },
  async updateInterface(id, data) {
    return unwrapConfig(window.api.monitoring.updateInterface(id, data))
  },

  async getEvents(options = {}) {
    return window.api.monitoring.getEvents(options)
  },

  async getHistory(id, options) {
    return window.api.monitoring.getHistory(id, options)
  },

  async getOverview(options = {}) {
    return window.api.monitoring.getOverview(options)
  },

  async getEquipment(id) {
    return window.api.monitoring.getEquipment(id)
  },

  async getInterfaces(id, options = {}) {
    return window.api.monitoring.getInterfaces(id, options)
  },

  async getLinks(id, options = {}) {
    return window.api.monitoring.getLinks(id, options)
  },

  async getWireGuard(id, options = {}) {
    return window.api.monitoring.getWireGuard(id, options)
  },
}

const api = window.api.equipment

export const equipmentService = {
  async list() {
    return api.list()
  },

  async update(id, data) {
    return api.update(id, data)
  }
}

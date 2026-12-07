export const vpsService = {
  async getStatus() {
    const result = await window.api.vps.getStatus()
    if (result?.ok !== true) {
      throw Object.assign(new Error('Consulta da VPS não concluída.'), {
        statusCode: result?.statusCode ?? null
      })
    }
    return result.data
  }
}

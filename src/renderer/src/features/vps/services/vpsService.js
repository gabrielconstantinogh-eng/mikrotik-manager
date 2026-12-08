import { unwrapVpsStatus } from './vpsStatusResponse.mjs'

export const vpsService = {
  async getStatus() {
    return unwrapVpsStatus(await window.api.vps.getStatus())
  }
}

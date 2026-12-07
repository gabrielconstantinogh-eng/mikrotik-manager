import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'

export const vpsApiService = {
  getStatus: () => authenticatedApiRequest('/vps/status')
}

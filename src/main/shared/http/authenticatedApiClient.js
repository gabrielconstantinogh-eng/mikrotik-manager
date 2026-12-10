import { apiRequest } from './apiClient.js'
import { getAccessToken, refreshSession, sessionEpoch, assertSessionEpoch } from '../../modules/auth/authSessionService.js'

export async function authenticatedApiRequest(path, options = {}) {
  const epoch = sessionEpoch()
  const accessToken = await getAccessToken(epoch)
  if (!accessToken) throw new Error('Você não está autenticado. Faça login novamente.')
  const request = async token => {
    assertSessionEpoch(epoch)
    const result = await apiRequest(path, {method:options.method || 'GET',body:options.body,accessToken:token})
    assertSessionEpoch(epoch)
    return result
  }
  try {
    return await request(accessToken)
  } catch (error) {
    assertSessionEpoch(epoch)
    if (error.statusCode !== 401) throw error
    const restored = await refreshSession(epoch, accessToken)
    if (!restored) throw new Error('Sua sessão expirou. Faça login novamente.')
    const next = await getAccessToken(epoch)
    if (!next) throw new Error('Não foi possível recuperar sua sessão.')
    return request(next)
  }
}

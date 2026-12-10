import { apiRequest } from './apiClient.js'
import {
  getAccessToken,
  refreshSession
} from '../../modules/auth/authSessionService.js'

// Compartilha a renovação quando várias requisições recebem 401
// usando o mesmo access token.
let lastRefreshAttempt = null

async function renewAccessToken(failedAccessToken) {
  if (lastRefreshAttempt?.failedAccessToken === failedAccessToken) {
    return lastRefreshAttempt.promise
  }

  const promise = (async () => {
    const restored = await refreshSession()

    if (!restored) {
      throw new Error('Sua sessão expirou. Faça login novamente.')
    }

    const newAccessToken = await getAccessToken()

    if (!newAccessToken) {
      throw new Error('Não foi possível recuperar sua sessão. Faça login novamente.')
    }

    return newAccessToken
  })()

  lastRefreshAttempt = {
    failedAccessToken,
    promise
  }

  try {
    return await promise
  } catch (error) {
    // Se foi uma falha de comunicação, permite tentar renovar novamente.
    // Se a sessão foi invalidada (401), mantém a tentativa compartilhada.
    if (
      lastRefreshAttempt?.promise === promise &&
      error.statusCode !== 401
    ) {
      lastRefreshAttempt = null
    }

    throw error
  }
}

export async function authenticatedApiRequest(path, options = {}) {
  const accessToken = await getAccessToken()

  if (!accessToken) {
    throw new Error('Você não está autenticado. Faça login novamente.')
  }

  try {
    return await apiRequest(path, {
      method: options.method || 'GET',
      body: options.body,
      accessToken
    })
  } catch (error) {
    if (error.statusCode !== 401) {
      throw error
    }

    const newAccessToken = await renewAccessToken(accessToken)

    // Repete a requisição uma única vez com o token renovado.
    return apiRequest(path, {
      method: options.method || 'GET',
      body: options.body,
      accessToken: newAccessToken
    })
  }
}
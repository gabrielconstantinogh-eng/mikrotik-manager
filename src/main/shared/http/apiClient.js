import { app } from 'electron'
import { selectApiEnvironment } from './apiEnvironment.mjs'

export const API_ENVIRONMENT = selectApiEnvironment(process.env.MKM_API_ENV, app.isPackaged)
const API_BASE_URL = API_ENVIRONMENT.baseUrl

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, accessToken } = options

  const headers = {
    Accept: 'application/json'
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
      body: body !== undefined ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new Error('Não foi possível conectar à API. Verifique sua conexão.')
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(data.error || `Erro na comunicação com a API (${response.status}).`)

    error.statusCode = response.status
    throw error
  }

  return data
}

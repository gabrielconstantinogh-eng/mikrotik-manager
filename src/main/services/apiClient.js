const API_BASE_URL = 'https://162.35.42.197'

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

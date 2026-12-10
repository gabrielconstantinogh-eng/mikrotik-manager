// Shared IPC response contract for the VPS page and MKM CLI.
export function unwrapVpsStatus(result) {
  if (result?.ok === true && result.data && typeof result.data === 'object' && !Array.isArray(result.data)) {
    return result.data
  }
  const code = result?.ok === false && [401, 403, 429].includes(result.statusCode) ? result.statusCode : null
  const messages = {
    401: 'Sessão expirada. Entre novamente na aplicação.',
    403: 'Seu usuário não possui permissão para consultar a VPS.',
    429: 'Limite de consultas da VPS atingido. Aguarde 60 segundos antes de tentar novamente.'
  }
  throw Object.assign(new Error(messages[code] || 'Consulta da VPS não concluída.'), { statusCode: code })
}

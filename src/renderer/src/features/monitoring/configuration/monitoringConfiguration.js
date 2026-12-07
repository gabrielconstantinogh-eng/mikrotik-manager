export function buildSettingsPayload(draft, original) {
  const username = draft.username.trim()
  const restPort = Number(draft.restPort)
  if (!username || draft.username.length > 150 || username.includes(':')) throw new Error('Informe um usuário REST válido, sem dois-pontos.')
  if (!/^\d+$/.test(draft.restPort) || !Number.isInteger(restPort) || restPort < 1 || restPort > 65535) throw new Error('Informe uma porta entre 1 e 65535.')
  if (draft.password.length > 256) throw new Error('A senha deve ter até 256 caracteres.')
  if (draft.enabled && !original.has_password && !draft.password) throw new Error('Informe a senha REST para habilitar o monitoramento.')
  if (username !== original.username && original.has_password && !draft.password) throw new Error('Ao alterar o usuário REST, informe também a senha correspondente.')
  const payload = { enabled: draft.enabled, restPort, username }
  if (draft.password !== '') payload.password = draft.password
  return payload
}

export function settingsDraft(settings) {
  return { enabled: settings.enabled, restPort: String(settings.rest_port), username: settings.username, password: '' }
}

export function settingsChanged(draft, original) {
  return draft.enabled !== original.enabled || draft.restPort !== String(original.rest_port) || draft.username !== original.username || draft.password !== ''
}

// Comparação defensiva, não um bloqueio otimista atômico. updated_at pode
// ser alterado pelas coletas; a API não oferece uma versão de configuração.
export function sameEditableSettings(a, b) {
  return ['configured', 'enabled', 'rest_port', 'username', 'has_password'].every((key) => a[key] === b[key])
}

export function interfacePatch(draft, original) {
  const patch = {}
  if (draft.classification !== original.classification) patch.classification = draft.classification
  if (draft.alerts_enabled !== original.alerts_enabled) patch.alerts_enabled = draft.alerts_enabled
  return patch
}

export function configError(error, writing = false) {
  switch (error?.statusCode) {
    case 400: return 'Configuração rejeitada. Confira os campos, a credencial e a rede de monitoramento permitida.'
    case 401:
    case 403: return 'Sessão ou permissão inválida. Entre novamente no aplicativo.'
    case 404: return 'Registro não encontrado. Recarregue os dados.'
    case 409: return 'Equipamento ocupado com outra operação ou coleta. Aguarde a coleta terminar e tente salvar manualmente.'
    default: return writing ? 'Não foi possível confirmar a gravação. Recarregue a configuração antes de tentar novamente.' : 'Não foi possível consultar a configuração. Tente recarregar.'
  }
}

export function isUncertainWrite(error) {
  return ![400, 401, 403, 409].includes(error?.statusCode)
}

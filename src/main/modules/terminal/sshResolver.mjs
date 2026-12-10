import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { shellEnvironment } from './shellResolver.mjs'
import { validateTarget, validatePort } from './diagnosticResolver.mjs'

export function validateEquipmentId(value) {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value
  if (typeof id !== 'string' || !/^[1-9]\d{0,18}$/.test(id) || BigInt(id) > 9223372036854775807n) {
    throw new Error('Equipamento inválido.')
  }
  return id
}

export function validateSshUsername(value) {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,149}$/.test(value)) {
    throw new Error('Usuário SSH inválido. Use letras, números, ponto, hífen ou sublinhado.')
  }
  return value
}

function executable(file) {
  try {
    accessSync(file, constants.X_OK)
    return statSync(file).isFile()
  } catch {
    return false
  }
}

export function resolveSsh(equipment, portValue, {
  platform = process.platform, env = process.env, home = homedir(), canExecute = executable
} = {}) {
  if (!equipment) throw new Error('Equipamento não encontrado.')
  if (equipment.transport === 'isolated' || equipment.administrativeAccess === false) throw new Error('Equipamento gerenciado exige gateway administrativo.')
  const host = validateTarget(equipment.host)
  const username = validateSshUsername(equipment.username)
  const port = validatePort(portValue)
  const windows = platform === 'win32'
  if (!windows && platform !== 'linux' && platform !== 'darwin') throw new Error('Sistema operacional não suportado.')
  const root = env.SystemRoot || env.SYSTEMROOT || env.WINDIR || 'C:\\Windows'
  const candidates = windows
    ? [path.win32.join(root, 'System32', 'OpenSSH', 'ssh.exe')]
    : ['/usr/bin/ssh', '/bin/ssh', '/usr/local/bin/ssh', '/opt/homebrew/bin/ssh']
  const p = windows ? path.win32 : path.posix
  const file = candidates.find(candidate => p.isAbsolute(candidate) && canExecute(candidate))
  if (!file) throw new Error('Cliente OpenSSH não encontrado. Instale-o no sistema e tente novamente.')
  const args = [
    '-F', 'none', '-tt',
    '-o', 'StrictHostKeyChecking=ask',
    '-o', 'UpdateHostKeys=no',
    '-o', 'VerifyHostKeyDNS=no',
    '-o', 'ClearAllForwardings=yes',
    '-o', 'ForwardAgent=no',
    '-o', 'ForwardX11=no',
    '-o', 'ControlMaster=no',
    '-o', 'ControlPath=none',
    '-o', 'PermitLocalCommand=no',
    '-o', 'ConnectTimeout=10',
    '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=3',
    '-e', 'none', '-p', String(port), '-l', username, '--', host
  ]
  return {
    file, args, cwd: home, env: { ...shellEnvironment(env), SSH_ASKPASS_REQUIRE: 'never' },
    label: 'SSH', mode: 'ssh',
    command: 'ssh -p ' + port + ' -l ' + username + ' ' + host
  }
}

// Consult public metadata at launch, never the credentials endpoint.
// Reject stale UI destination rather than silently connecting somewhere else.
export async function prepareSshLaunch(request, apiRequest, options) {
  const id = validateEquipmentId(request?.equipmentId)
  const port = validatePort(request?.port)
  const expectedHost = validateTarget(request?.expectedHost)
  const expectedUsername = validateSshUsername(request?.expectedUsername)
  const equipment = await apiRequest('/equipments/' + id)
  if (!equipment || String(equipment.id) !== id) throw new Error('Equipamento não encontrado.')
  if (validateTarget(equipment.host) !== expectedHost || validateSshUsername(equipment.username) !== expectedUsername) {
    throw new Error('Cadastro alterado. Atualize a lista de equipamentos e tente novamente.')
  }
  return resolveSsh(equipment, port, options)
}

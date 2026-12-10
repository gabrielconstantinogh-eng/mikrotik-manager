import { accessSync, constants, statSync } from 'node:fs'
import { isIP } from 'node:net'
import { homedir } from 'node:os'
import path from 'node:path'
import { DIAGNOSTICS } from '../../../shared/terminalDiagnostics.mjs'
import { shellEnvironment } from './shellResolver.mjs'

function executable(file) {
  try {
    accessSync(file, constants.X_OK)
    return statSync(file).isFile()
  } catch {
    return false
  }
}

export function validateTarget(value) {
  if (typeof value !== 'string') throw new Error('Informe um IP ou nome DNS válido.')
  const host = value.trim()
  if (host.includes('%') || host.length > 254) throw new Error('Informe um IP ou nome DNS válido.')
  if (isIP(host)) return host
  // ASCII DNS, including a final root dot. No options, URLs, shell metacharacters or zone IDs.
  const bare = host.endsWith('.') ? host.slice(0, -1) : host
  if (!bare || bare.length > 253 || !bare.split('.').every(label =>
    /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label)
  )) throw new Error('Informe um IP ou nome DNS válido.')
  return host
}

export function validatePort(value) {
  if (!(typeof value === 'number' || (typeof value === 'string' && /^\d{1,5}$/.test(value)))) {
    throw new Error('Informe uma porta TCP entre 1 e 65535.')
  }
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Informe uma porta TCP entre 1 e 65535.')
  }
  return port
}

export function resolveDiagnostic(request, {
  platform = process.platform, env = process.env, home = homedir(), canExecute = executable
} = {}) {
  const spec = DIAGNOSTICS.find(item => item.id === request?.kind)
  if (!spec) throw new Error('Diagnóstico não reconhecido.')
  const host = spec.target ? validateTarget(request.host) : null
  const port = spec.port ? validatePort(request.port) : null
  const windows = platform === 'win32'
  const mac = platform === 'darwin'
  if (!windows && !mac && platform !== 'linux') throw new Error('Sistema operacional não suportado.')
  const root = env.SystemRoot || env.SYSTEMROOT || env.WINDIR || 'C:\\Windows'
  const system = path.win32.join(root, 'System32')
  const unixDirs = ['/usr/bin', '/bin', '/usr/sbin', '/sbin', '/usr/local/bin', '/opt/homebrew/bin']
  const find = (name, candidates) => {
    const paths = candidates || (windows ? [path.win32.join(system, name + '.exe')] : unixDirs.map(dir => path.posix.join(dir, name)))
    const p = windows ? path.win32 : path.posix
    const file = paths.find(candidate => p.isAbsolute(candidate) && canExecute(candidate))
    if (!file) throw new Error('Ferramenta ' + name + ' não encontrada. Instale-a no sistema e tente novamente.')
    return file
  }
  let file, args
  const use = (name, values, candidates) => { file = find(name, candidates); args = values }

  switch (spec.id) {
    case 'ping':
      use(windows ? 'ping' : mac && isIP(host) === 6 ? 'ping6' : 'ping', windows ? ['-t', host] : [host])
      break
    case 'trace':
      use(windows ? 'tracert' : mac && isIP(host) === 6 ? 'traceroute6' : 'traceroute', [windows ? '-d' : '-n', host])
      break
    case 'dns':
      use('nslookup', [host])
      break
    case 'tcp':
      if (windows) {
        // The only interpolated values are validated IP/DNS and a bounded integer.
        const command = "$ProgressPreference='SilentlyContinue'; $result=Test-NetConnection -ComputerName '" + host + "' -Port " + port + "; $result | Format-List; if ($result.TcpTestSucceeded) { exit 0 } else { exit 1 }"
        use('PowerShell', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', command],
          [path.win32.join(system, 'WindowsPowerShell', 'v1.0', 'powershell.exe')])
      } else {
        use('nc', [...(mac ? ['-G', '5'] : []), '-v', '-z', '-w', '5', host, String(port)])
      }
      break
    case 'interfaces':
      if (windows) use('ipconfig', ['/all'])
      else if (mac) use('ifconfig', ['-a'])
      else use('ip', ['addr'])
      break
    case 'routes':
      if (windows) use('route', ['print'])
      else if (mac) use('netstat', ['-rn'])
      else use('ip', ['route'])
      break
    case 'wireguard':
      // Interface/peer status only. Never use "showconf", "dump", or sudo.
      use('wg', ['show'], windows ? [
        path.win32.join(env.ProgramFiles || env.PROGRAMFILES || 'C:\\Program Files', 'WireGuard', 'wg.exe')
      ] : undefined)
      break
  }
  const executableName = (windows ? path.win32 : path.posix).basename(file)
  return {
    file, args, cwd: home, env: shellEnvironment(env),
    label: spec.label, mode: 'diagnostic',
    command: windows && spec.id === 'tcp'
      ? 'Test-NetConnection -ComputerName ' + host + ' -Port ' + port
      : [executableName, ...args].join(' ')
  }
}

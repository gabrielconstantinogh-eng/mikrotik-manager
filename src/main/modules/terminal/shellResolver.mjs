import { accessSync, constants } from 'node:fs'
import { homedir, userInfo } from 'node:os'
import path from 'node:path'

const ENV_KEYS = new Set([
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'LANG', 'LANGUAGE',
  'DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'XDG_RUNTIME_DIR',
  'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME',
  'SSH_AUTH_SOCK', 'TMPDIR', 'TMP', 'TEMP', 'SYSTEMROOT', 'WINDIR',
  'COMSPEC', 'PATHEXT', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH',
  'APPDATA', 'LOCALAPPDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)',
  'PROGRAMDATA', 'SYSTEMDRIVE', 'USERNAME', 'USERDOMAIN', 'OS'
])

export function shellEnvironment(source = process.env) {
  const env = {}
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === 'string' && (ENV_KEYS.has(key.toUpperCase()) || /^LC_[A-Z_]+$/.test(key))) {
      env[key] = value
    }
  }
  env.TERM = 'xterm-256color'
  env.COLORTERM = 'truecolor'
  return env
}

function executable(file) {
  try {
    accessSync(file, constants.X_OK)
    return true
  } catch {
    return false
  }
}

export function resolveShell({
  platform = process.platform,
  env = process.env,
  home = homedir(),
  loginShell = (() => { try { return userInfo().shell } catch { return null } })(),
  canExecute = executable
} = {}) {
  const windows = platform === 'win32'
  const p = windows ? path.win32 : path.posix
  const root = env.SystemRoot || env.SYSTEMROOT || env.WINDIR || 'C:\\Windows'
  const candidates = windows
    ? [p.join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), p.join(root, 'System32', 'cmd.exe')]
    : [loginShell, env.SHELL, '/bin/bash', '/bin/zsh', '/bin/sh']
  const file = candidates.find(candidate => typeof candidate === 'string' && p.isAbsolute(candidate) && canExecute(candidate))
  if (!file) throw new Error('Nenhum shell compatível foi encontrado.')
  return { file, args: [], cwd: home, label: p.basename(file), env: shellEnvironment(env) }
}

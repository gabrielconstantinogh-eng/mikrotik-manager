import { accessSync, constants, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { validateEquipmentId, validateSshUsername } from '../terminal/sshResolver.mjs'
import { shellEnvironment } from '../terminal/shellResolver.mjs'

const PIN = /^SHA256:[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]$/
const SSH = '/usr/bin/ssh'
const KEYGEN = '/usr/bin/ssh-keygen'

// The existing enrollment pins an RSA host key. Verify the actual
// public key again, not just a caller-provided fingerprint. ORDER is
// an algorithm-order lookup with no key; return no entries in that case.
// The other inputs are OpenSSH tokens, never renderer-supplied commands.
export function knownHostsVerifier(equipmentId, fingerprint) {
  const id = validateEquipmentId(equipmentId)
  if (typeof fingerprint !== 'string' || !PIN.test(fingerprint)) {
    throw new Error('GATEWAY_SSH_INVALID_PIN')
  }
  const alias = 'mkm-equipment-' + id
  return [
    '#!/bin/sh',
    'set -eu',
    'export LC_ALL=C',
    'test "$#" -eq 4 || exit 1',
    'case "$1" in ORDER) exit 0 ;; HOSTNAME) ;; *) exit 1 ;; esac',
    'test "$2" = "' + alias + '" || exit 1',
    'test "$3" = ssh-rsa || exit 1',
    'case "$4" in ""|*[!A-Za-z0-9+/=]*) exit 1 ;; esac',
    'test "${#4}" -le 8192 || exit 1',
    'result=$(printf "%s %s\\n" "$3" "$4" | /usr/bin/ssh-keygen -E sha256 -lf - 2>/dev/null) || exit 1',
    'read -r bits actual rest <<EOF',
    '$result',
    'EOF',
    'test "$actual" = "' + fingerprint + '" || exit 1',
    'printf "%s %s %s\\n" "$2" "$3" "$4"'
  ].join('\n') + '\n'
}

// Lab-only preparation. No process is launched here. The caller must
// own the tunnel and call close on every termination path, including
// spawn failure, cancellation or renderer loss. No secrets on argv.
export function preparePinnedSsh({
  environment, equipmentId, username, sshFingerprint, tunnel,
  platform = process.platform, env = process.env, home = homedir(),
  checkExecutable = file => accessSync(file, constants.X_OK)
} = {}) {
  let directory, closed = false
  function close() {
    if (closed) return
    closed = true
    try { tunnel?.close?.() } catch {}
    // Cleanup must not create an unhandled rejection in the closed hook.
    // The file contains only a public fingerprint, never credentials.
    if (directory) {
      try { rmSync(directory, { recursive: true, force: true }) } catch {}
    }
  }
  try {
    if (platform !== 'linux' || !(environment?.name === 'lab' && environment.baseUrl === 'http://127.0.0.1:13001' && equipmentId === '3' ||
        environment?.name === 'production' && environment.baseUrl === 'https://162.35.42.197') ||
        typeof equipmentId !== 'string' || validateEquipmentId(equipmentId) !== equipmentId || !tunnel || tunnel.host !== '127.0.0.1' ||
        !Number.isInteger(tunnel.port) || tunnel.port < 1 || tunnel.port > 65535 ||
        typeof tunnel.close !== 'function' || typeof tunnel.closed?.then !== 'function') {
      throw new Error('GATEWAY_SSH_REFUSED')
    }
    const user = validateSshUsername(username)
    if (['mkm-maintenance', 'mkm-monitor'].includes(user.toLowerCase())) {
      throw new Error('GATEWAY_SSH_TECHNICAL_IDENTITY')
    }
    const verifier = knownHostsVerifier(equipmentId, sshFingerprint)
    for (const executable of [SSH, KEYGEN, '/bin/sh']) checkExecutable(executable)
    // Use a private directory with a generated, shell-safe path. No
    // credentials or private keys are written, only public pin policy.
    directory = mkdtempSync('/tmp/mkm-ssh-')
    const helper = join(directory, 'verify-host.sh')
    if (!/^\/tmp\/mkm-ssh-[A-Za-z0-9]+\/verify-host\.sh$/.test(helper)) {
      throw new Error('GATEWAY_SSH_INVALID_HELPER')
    }
    writeFileSync(helper, verifier, { mode: 0o600, flag: 'wx' })
    const args = [
      '-F', '/dev/null', '-tt',
      '-o', 'HostKeyAlias=mkm-equipment-' + equipmentId,
      '-o', 'HostKeyAlgorithms=rsa-sha2-512,rsa-sha2-256',
      '-o', 'KnownHostsCommand=/bin/sh ' + helper + ' %I %H %t %K',
      '-o', 'StrictHostKeyChecking=yes',
      '-o', 'UserKnownHostsFile=/dev/null',
      '-o', 'GlobalKnownHostsFile=/dev/null',
      '-o', 'CheckHostIP=no',
      '-o', 'UpdateHostKeys=no',
      '-o', 'VerifyHostKeyDNS=no',
      '-o', 'FingerprintHash=sha256',
      '-o', 'PubkeyAuthentication=yes',
      '-o', 'PreferredAuthentications=password,publickey',
      '-o', 'PasswordAuthentication=yes',
      '-o', 'KbdInteractiveAuthentication=no',
      '-o', 'GSSAPIAuthentication=no',
      '-o', 'HostbasedAuthentication=no',
      '-o', 'BatchMode=no',
      '-o', 'NumberOfPasswordPrompts=1',
      '-o', 'ClearAllForwardings=yes',
      '-o', 'ForwardAgent=no',
      '-o', 'ForwardX11=no',
      '-o', 'PermitLocalCommand=no',
      '-o', 'ProxyCommand=none',
      '-o', 'ProxyJump=none',
      '-o', 'ControlMaster=no',
      '-o', 'ControlPath=none',
      '-o', 'ConnectTimeout=15',
      '-o', 'ConnectionAttempts=1',
      '-o', 'ServerAliveInterval=15',
      '-o', 'ServerAliveCountMax=3',
      '-e', 'none', '-p', String(tunnel.port), '-l', user, '--', '127.0.0.1'
    ]
    tunnel.closed.then(close, close)
    return Object.freeze({
      file: SSH, args: Object.freeze(args), cwd: home,
      env: { ...shellEnvironment(env), SSH_ASKPASS_REQUIRE: 'never' },
      label: 'SSH via gateway', mode: 'ssh',
      command: 'SSH via gateway · equipamento ' + equipmentId,
      close
    })
  } catch (error) {
    close()
    throw error
  }
}

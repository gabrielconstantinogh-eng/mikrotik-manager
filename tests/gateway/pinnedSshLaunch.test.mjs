import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { knownHostsVerifier, preparePinnedSsh } from '../../src/main/modules/gateway/pinnedSshLaunch.mjs'

const environment = { name: 'lab', baseUrl: 'http://127.0.0.1:13001' }
const alias = 'mkm-equipment-3'
const pin = 'SHA256:' + 'A'.repeat(43)

function fixture(t) {
  let resolveClosed, closes = 0
  const closed = new Promise(resolve => { resolveClosed = resolve })
  const tunnel = { host: '127.0.0.1', port: 43210, closed, close() { closes++; resolveClosed('closed') } }
  const options = { environment, equipmentId: '3', username: 'operator', sshFingerprint: pin, tunnel }
  t.after(() => resolveClosed('closed'))
  return { options, tunnel, resolveClosed, closes: () => closes }
}

function makeKey(directory, name) {
  const file = join(directory, name)
  execFileSync('/usr/bin/ssh-keygen', ['-q', '-t', 'rsa', '-b', '2048', '-N', '', '-f', file])
  const [type, blob] = readFileSync(file + '.pub', 'utf8').trim().split(/\s+/)
  const fingerprint = execFileSync('/usr/bin/ssh-keygen', ['-E', 'sha256', '-lf', file + '.pub'], { encoding: 'utf8' }).split(/\s+/)[1]
  return { type, blob, fingerprint }
}

test('public pin helper verifies real RSA key material and denies other keys or aliases', t => {
  const directory = mkdtempSync('/tmp/mkm-ssh-fixture-')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const a = makeKey(directory, 'a')
  const b = makeKey(directory, 'b')
  const helper = join(directory, 'verify.sh')
  writeFileSync(helper, knownHostsVerifier('3', a.fingerprint), { mode: 0o600 })
  const run = (...args) => spawnSync('/bin/sh', [helper, ...args], { encoding: 'utf8', timeout: 5000 })
  const correct = run('HOSTNAME', alias, a.type, a.blob)
  assert.equal(correct.status, 0)
  assert.equal(correct.stdout, [alias, a.type, a.blob].join(' ') + '\n')
  for (const args of [
    ['HOSTNAME', alias, b.type, b.blob],
    ['HOSTNAME', 'mkm-equipment-4', a.type, a.blob],
    ['HOSTNAME', alias, 'ssh-ed25519', a.blob],
    ['HOSTNAME', alias, a.type, 'bad;echo'],
    ['ADDRESS', alias, a.type, a.blob],
    ['HOSTNAME', alias, a.type, '']
  ]) {
    const rejected = run(...args)
    assert.notEqual(rejected.status, 0)
    assert.equal(rejected.stdout, '')
  }
  const order = run('ORDER', alias, 'NONE', 'NONE')
  assert.equal(order.status, 0)
  assert.equal(order.stdout, '')
})

test('OpenSSH effective configuration requires a pinned host and allows native password or public-key authentication', t => {
  const f = fixture(t)
  const launch = preparePinnedSsh(f.options)
  t.after(launch.close)
  assert.equal(launch.file, '/usr/bin/ssh')
  assert.deepEqual(launch.args.slice(-6), ['-p', '43210', '-l', 'operator', '--', '127.0.0.1'])
  const command = launch.args.find(arg => arg.startsWith('KnownHostsCommand='))
  const helper = command.split(' ')[1]
  assert.equal(statSync(dirname(helper)).mode & 0o777, 0o700)
  assert.equal(statSync(helper).mode & 0o777, 0o600)
  assert.equal(readFileSync(helper, 'utf8'), knownHostsVerifier('3', pin))
  const output = execFileSync(launch.file, ['-G', ...launch.args], { encoding: 'utf8', timeout: 5000 })
  for (const line of [
    'hostkeyalias ' + alias, 'hostname 127.0.0.1', 'port 43210', 'user operator',
    'stricthostkeychecking true', 'hostkeyalgorithms rsa-sha2-512,rsa-sha2-256',
    'userknownhostsfile /dev/null', 'globalknownhostsfile /dev/null',
    'checkhostip no', 'updatehostkeys false', 'verifyhostkeydns false',
    'passwordauthentication yes', 'kbdinteractiveauthentication no',
    'preferredauthentications password,publickey', 'numberofpasswordprompts 1', 'pubkeyauthentication yes',
    'batchmode no', 'forwardagent no', 'forwardx11 no',
    'clearallforwardings yes', 'permitlocalcommand no'
  ]) {
    // OpenSSH releases print equivalent bools as yes/no or true/false.
    const canonical = s => s.replace(/ (true|yes)$/, ' yes').replace(/ (false|no)$/, ' no')
    assert.ok(output.split('\n').some(x => canonical(x) === canonical(line)), line)
  }
  assert.ok(output.includes('knownhostscommand /bin/sh ' + helper + ' %I %H %t %K'))
  launch.close()
  launch.close()
  assert.equal(f.closes(), 1)
  assert.equal(existsSync(dirname(helper)), false)
})

test('rejects production, incorrect equipment, technical users, non-loopback tunnel and bad pins', t => {
  for (const overrides of [
    { environment: { name:'production',baseUrl:'https://example.org' } },
    { equipmentId:'4' }, { equipmentId:3 }, { username:'mkm-maintenance' },
    { username:'MKM-MONITOR' }, { username:'operator;echo' },
    { sshFingerprint: undefined }, { sshFingerprint: 'SHA256:' + 'A'.repeat(42) + 'B' },
    { platform:'win32' },
    { checkExecutable() { throw new Error('unavailable') } }
  ]) {
    const f = fixture(t)
    assert.throws(() => preparePinnedSsh({ ...f.options, ...overrides }))
    assert.equal(f.closes(), 1)
  }
  const f = fixture(t)
  assert.throws(() => preparePinnedSsh({ ...f.options, tunnel:{ ...f.tunnel,host:'10.10.0.4' } }))
  assert.equal(f.closes(), 1)
})

test('remote tunnel closure releases temporary public pin policy', async t => {
  const f = fixture(t)
  const launch = preparePinnedSsh(f.options)
  t.after(launch.close)
  const helper = launch.args.find(arg => arg.startsWith('KnownHostsCommand=')).split(' ')[1]
  f.resolveClosed('revoked')
  await f.tunnel.closed
  assert.equal(existsSync(dirname(helper)), false)
  assert.equal(f.closes(), 1)
})

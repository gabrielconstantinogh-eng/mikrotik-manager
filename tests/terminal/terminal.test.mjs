import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveShell, shellEnvironment } from '../../src/main/modules/terminal/shellResolver.mjs'
import { createTerminalSessionManager } from '../../src/main/modules/terminal/terminalSessionManager.mjs'

const id = '12345678-1234-1234-1234-123456789abc'
function fixture() {
  const events = []
  const owner = { id: 1, isDestroyed: () => false, send: (...args) => events.push(args) }
  const other = { ...owner, id: 2 }
  let data, exit
  const calls = []
  const pty = {
    onData(fn) { data = fn; return { dispose() {} } },
    onExit(fn) { exit = fn; return { dispose() {} } },
    write: value => calls.push(['write', value]),
    resize: (...size) => calls.push(['resize', ...size]),
    kill: () => calls.push(['kill']),
    pause: () => calls.push(['pause']),
    resume: () => calls.push(['resume'])
  }
  const manager = createTerminalSessionManager({ resolve: () => ({ file: '/bin/bash', args: [], cwd: '/home/test', label: 'bash', env: {} }) })
  const spawn = () => pty
  const open = () => manager.create(owner, { id, cols: 80, rows: 24 }, spawn)
  return { manager, owner, other, calls, events, open, data: value => data(value), exit: () => exit({ exitCode: 0 }) }
}
test('Shell local e ambiente restrito', () => {
  const shell = resolveShell({ platform: 'linux', env: { PATH: '/bin', ACCESS_TOKEN: 'secret' }, home: '/home/test', loginShell: '/bin/zsh', canExecute: () => true })
  assert.equal(shell.file, '/bin/zsh')
  assert.equal(shell.cwd, '/home/test')
  assert.equal(shell.env.ACCESS_TOKEN, undefined)
  assert.equal(shellEnvironment({ BASH_ENV: 'file', LANG: 'pt_BR.UTF-8' }).BASH_ENV, undefined)
})
test('Shell Windows usa caminho absoluto', () => {
  const result = resolveShell({ platform: 'win32', env: { SystemRoot: 'C:\\Windows' }, home: 'C:\\Users\\test', canExecute: () => true })
  assert.equal(result.label, 'powershell.exe')
})
test('Sessão pertence à janela e aceita entrada e resize', () => {
  const f = fixture()
  f.open()
  assert.throws(f.open, /Já existe/)
  f.manager.write(f.other, id, 'x')
  f.manager.write(f.owner, id, 'pwd\r')
  f.manager.resize(f.owner, id, 100, 30)
  assert.throws(() => f.manager.resize(f.owner, id, 0, 30))
  assert.deepEqual(f.calls, [['write','pwd\r'], ['resize',100,30]])
  f.manager.closeOwner(f.owner)
  assert.deepEqual(f.calls.at(-1), ['kill'])
  f.manager.closeOwner(f.owner)
  assert.equal(f.calls.filter(c => c[0] === 'kill').length, 1)
})
test('Controle de fluxo limita saída pendente', () => {
  const f = fixture()
  f.open()
  const output = 'x'.repeat(256 * 1024)
  f.data(output)
  assert.deepEqual(f.calls, [['pause']])
  assert.throws(() => f.manager.ack(f.owner, id, output.length + 1))
  f.manager.ack(f.owner, id, output.length)
  assert.deepEqual(f.calls, [['pause'], ['resume']])
  f.data('x'.repeat(1024 * 1024 + 1))
  assert.deepEqual(f.calls.at(-1), ['kill'])
  assert.equal(f.events.at(-1)[0], 'terminal:exit')
})
test('Saída natural remove sessão e permite reabrir', () => {
  const f = fixture()
  f.open()
  f.exit()
  assert.equal(f.events.at(-1)[1].exitCode, 0)
  assert.equal(f.calls.length, 0)
  f.open()
  f.manager.closeAll()
})

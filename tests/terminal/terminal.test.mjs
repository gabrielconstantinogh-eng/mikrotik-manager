import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveShell, shellEnvironment } from '../../src/main/modules/terminal/shellResolver.mjs'
import { createTerminalSessionManager } from '../../src/main/modules/terminal/terminalSessionManager.mjs'
import { MAX_TERMINAL_TABS, MAX_TERMINAL_SESSIONS } from '../../src/shared/terminalLimits.mjs'
import { initialTerminalState, terminalReducer, tabLabel } from '../../src/renderer/src/features/terminal/utils/terminalState.mjs'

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

function multiFixture() {
  const manager = createTerminalSessionManager({ resolve: () => ({ file: '/bin/bash', args: [], cwd: '/home/test', label: 'bash', env: {} }) })
  const events = []
  const owner = n => ({ id: n, isDestroyed: () => false, send: (...args) => events.push([n, ...args]) })
  const uuid = n => '12345678-1234-1234-1234-' + String(n).padStart(12, '0')
  const open = (window, n) => {
    const calls = []
    let data, exit
    manager.create(window, { id: uuid(n), cols: 80, rows: 24 }, () => ({
      onData(fn) { data = fn; return { dispose() {} } },
      onExit(fn) { exit = fn; return { dispose() {} } },
      write(value) { calls.push(['write', value]) },
      resize(...size) { calls.push(['resize', ...size]) },
      kill() { calls.push(['kill']) },
      pause() { calls.push(['pause']) },
      resume() { calls.push(['resume']) }
    }))
    return { id: uuid(n), calls, data: value => data(value), exit: () => exit({ exitCode: 0 }) }
  }
  return { manager, events, owner, open, uuid }
}

test('Múltiplos PTYs são independentes e fechamento de uma aba não afeta outra', () => {
  const f = multiFixture(), owner = f.owner(1), other = f.owner(2)
  const a = f.open(owner, 1), b = f.open(owner, 2), c = f.open(other, 1)
  f.manager.write(owner, a.id, 'pwd')
  f.manager.resize(owner, b.id, 100, 30)
  a.data('alpha')
  b.data('beta')
  assert.deepEqual(f.events.map(e => e[2]), [{ id: a.id, data: 'alpha' }, { id: b.id, data: 'beta' }])
  f.manager.ack(owner, a.id, 5)
  assert.throws(() => f.manager.ack(owner, b.id, 5))
  f.manager.close(owner, a.id)
  f.manager.write(owner, b.id, 'ping')
  assert.deepEqual(a.calls, [['write', 'pwd'], ['kill']])
  assert.deepEqual(b.calls, [['resize', 100, 30], ['write', 'ping']])
  f.manager.closeOwner(owner)
  assert.deepEqual(b.calls.at(-1), ['kill'])
  assert.deepEqual(c.calls, [])
  f.manager.closeAll()
  assert.deepEqual(c.calls, [['kill']])
})

test('Limites por janela e globais são aplicados no Main e vagas são recuperadas', () => {
  const f = multiFixture(), a = f.owner(1), b = f.owner(2), c = f.owner(3)
  const first = []
  for (let n = 0; n < MAX_TERMINAL_TABS; n++) first.push(f.open(a, n))
  assert.throws(() => f.open(a, 99), /Limite/)
  for (let n = 0; n < MAX_TERMINAL_SESSIONS - MAX_TERMINAL_TABS; n++) f.open(b, n)
  assert.throws(() => f.open(c, 99), /Limite/)
  first[0].exit()
  f.open(c, 99)
  f.manager.closeAll()
})

test('Estado das abas mantém seleção, nomes e sessão ao trocar de aba', () => {
  let state = initialTerminalState()
  const act = action => { state = terminalReducer(state, action) }
  act({ type: 'add', id: 'a' })
  act({ type: 'add', id: 'b' })
  act({ type: 'status', id: 'a', status: { state: 'active', shell: 'bash' } })
  assert.equal(tabLabel(state.tabs[0]), 'bash 1')
  act({ type: 'rename', id: 'a', name: ' Diagnóstico ' })
  act({ type: 'activate', id: 'a' })
  act({ type: 'clear', id: 'a' })
  assert.equal(tabLabel(state.tabs[0]), 'Diagnóstico')
  assert.equal(state.tabs[0].clearVersion, 1)
  assert.equal(state.tabs[1].clearVersion, 0)
  act({ type: 'close', id: 'a' })
  assert.equal(state.activeId, 'b')
  act({ type: 'status', id: 'a', status: { state: 'closed' } })
  assert.equal(state.tabs.length, 1)
  act({ type: 'closeAll' })
  assert.equal(state.activeId, null)
  assert.equal(state.tabs.length, 0)
})

test('Limite de abas no Renderer inclui abas encerradas e IDs duplicados são ignorados', () => {
  let state = initialTerminalState()
  for (let i = 0; i < MAX_TERMINAL_TABS; i++) state = terminalReducer(state, { type: 'add', id: String(i) })
  assert.equal(terminalReducer(state, { type: 'add', id: 'extra' }), state)
  state = terminalReducer(state, { type: 'close', id: '0' })
  assert.equal(terminalReducer(state, { type: 'add', id: '1' }), state)
  state = terminalReducer(state, { type: 'add', id: 'extra' })
  assert.equal(state.tabs.length, MAX_TERMINAL_TABS)
})

test('PTY diagnóstico usa lançamento validado e só aceita Ctrl+C como entrada', () => {
  const f = fixture()
  const launch = { file: '/usr/bin/ping', args: ['10.10.0.2'], cwd: '/home/test', label: 'Ping', env: {}, mode: 'diagnostic', command: 'ping 10.10.0.2' }
  const owner = f.owner
  const calls = []
  const result = f.manager.create(owner, { id, cols: 80, rows: 24 }, (file,args) => {
    assert.equal(file,launch.file); assert.deepEqual(args,launch.args)
    return { onData:()=>({dispose(){}}),onExit:()=>({dispose(){}}),write:data=>calls.push(data),kill:()=>{} }
  }, launch)
  assert.equal(result.mode,'diagnostic')
  f.manager.write(owner,id,'ls')
  f.manager.write(owner,id,'\u0003')
  assert.deepEqual(calls,['\u0003'])
  f.manager.closeAll()
})

test('PTY SSH aceita entrada interativa e fecha sem afetar outras sessões', () => {
  const f = fixture(), calls = []
  const launch = { file: '/usr/bin/ssh', args: ['--','10.10.0.2'], cwd: '/home/test', env: {}, mode: 'ssh', label: 'SSH' }
  const result = f.manager.create(f.owner,{id,cols:80,rows:24},()=>({
    onData:()=>({dispose(){}}),onExit:()=>({dispose(){}}),write:data=>calls.push(data),kill:()=>calls.push('kill')
  }),launch)
  assert.equal(result.mode,'ssh')
  f.manager.write(f.owner,id,'/system resource print\r')
  f.manager.closeOwner(f.other)
  assert.deepEqual(calls,['/system resource print\r'])
  f.manager.closeOwner(f.owner)
  assert.equal(calls.at(-1),'kill')
})

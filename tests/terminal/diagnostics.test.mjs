import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveDiagnostic, validateTarget, validatePort } from '../../src/main/modules/terminal/diagnosticResolver.mjs'
import { DIAGNOSTICS } from '../../src/shared/terminalDiagnostics.mjs'
import { initialTerminalState, terminalReducer } from '../../src/renderer/src/features/terminal/utils/terminalState.mjs'

const linux = { platform: 'linux', env: { PATH: '/bin', ACCESS_TOKEN: 'secret' }, home: '/home/test', canExecute: () => true }
const windows = { platform: 'win32', env: { SystemRoot: 'C:\\Windows' }, home: 'C:\\Users\\test', canExecute: () => true }

test('Alvos IP/DNS aceitos e metacaracteres/opções rejeitados', () => {
  for (const host of ['10.10.0.2', '2001:db8::1', 'example.com', 'router-1.local', 'example.com.']) assert.equal(validateTarget(host), host)
  for (const host of ['', '-n', 'a;id', 'a\nwhoami', 'https://example.com', 'a b', "a'b", 'a$HOME', 'a|id', 'fe80::1%wg0']) assert.throws(() => validateTarget(host))
  for (const port of [0, 65536, '22;id', '1e2', true, 1.2]) assert.throws(() => validatePort(port))
  assert.equal(validatePort('8291'), 8291)
})
test('Todos os diagnósticos Linux usam executável e argumentos separados', () => {
  const expected = { ping: ['ping','10.10.0.2'], trace: ['traceroute','-n','10.10.0.2'], dns: ['nslookup','10.10.0.2'], tcp: ['nc','-v','-z','-w','5','10.10.0.2','8291'], interfaces: ['ip','addr'], routes: ['ip','route'], wireguard: ['wg','show'] }
  for (const {id} of DIAGNOSTICS) {
    const result = resolveDiagnostic({kind:id,host:'10.10.0.2',port:8291,file:'/bin/sh',args:['-c','id']}, linux)
    const [name,...args] = expected[id]
    assert.equal(result.file,'/usr/bin/'+name)
    assert.deepEqual(result.args,args)
    assert.equal(result.env.ACCESS_TOKEN,undefined)
    assert.equal(result.mode,'diagnostic')
  }
})
test('Windows e macOS usam comandos específicos e TCP valida parâmetros', () => {
  assert.deepEqual(resolveDiagnostic({kind:'ping',host:'10.10.0.2'},windows).args,['-t','10.10.0.2'])
  assert.deepEqual(resolveDiagnostic({kind:'trace',host:'router.local'},windows).args,['-d','router.local'])
  const tcp = resolveDiagnostic({kind:'tcp',host:'router.local',port:443},windows)
  assert.match(tcp.file,/powershell\.exe$/i)
  assert.match(tcp.args.at(-1),/-ComputerName 'router\.local' -Port 443/)
  assert.throws(()=>resolveDiagnostic({kind:'tcp',host:"x';id",port:443},windows))
  const mac={...linux,platform:'darwin'}
  assert.match(resolveDiagnostic({kind:'ping',host:'2001:db8::1'},mac).file,/ping6$/)
  assert.deepEqual(resolveDiagnostic({kind:'routes'},mac).args,['-rn'])
})
test('Ferramenta ausente, tipo inválido e plataforma desconhecida falham explicitamente', () => {
  assert.throws(()=>resolveDiagnostic({kind:'ping',host:'localhost'},{...linux,canExecute:()=>false}),/não encontrada/)
  assert.throws(()=>resolveDiagnostic({kind:'shell'},linux),/não reconhecido/)
  assert.throws(()=>resolveDiagnostic({kind:'interfaces'},{...linux,platform:'other'}),/não suportado/)
})
test('Aba diagnóstica mantém parâmetros e nome independentes da aba local', () => {
  const diagnostic={kind:'ping',host:'10.10.0.2'}
  let state=terminalReducer(initialTerminalState(),{type:'add',id:'a',name:'Ping · Lab',diagnostic})
  state=terminalReducer(state,{type:'add',id:'b'})
  assert.deepEqual(state.tabs[0].diagnostic,diagnostic)
  assert.equal(state.tabs[0].name,'Ping · Lab')
  assert.equal(state.tabs[1].diagnostic,null)
})

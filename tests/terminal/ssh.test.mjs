import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveSsh, prepareSshLaunch, validateEquipmentId, validateSshUsername } from '../../src/main/modules/terminal/sshResolver.mjs'
import { initialTerminalState, terminalReducer } from '../../src/renderer/src/features/terminal/utils/terminalState.mjs'

const linux = { platform: 'linux', env: { PATH: '/bin', ACCESS_TOKEN: 'secret', SSH_AUTH_SOCK: '/tmp/agent' }, home: '/home/test', canExecute: () => true }
const equipment = { id: '12', host: '10.10.0.2', username: 'admin', port: 8291, password: 'not-to-be-used' }
const request = { equipmentId: '12', expectedHost: '10.10.0.2', expectedUsername: 'admin', port: 22 }

test('SSH usa porta própria e argumentos fixos sem senhas ou tokens', () => {
  const launch = resolveSsh(equipment, 22, linux)
  assert.equal(launch.file, '/usr/bin/ssh')
  assert.equal(launch.mode, 'ssh')
  assert.deepEqual(launch.args.slice(-6), ['-p','22','-l','admin','--','10.10.0.2'])
  for (const flag of ['StrictHostKeyChecking=ask','UpdateHostKeys=no','ClearAllForwardings=yes','ForwardAgent=no','ForwardX11=no','ControlMaster=no','ControlPath=none']) assert.ok(launch.args.includes(flag))
  assert.deepEqual(launch.args.slice(0,3), ['-F','none','-tt'])
  assert.equal(launch.env.ACCESS_TOKEN,undefined)
  assert.equal(launch.env.SSH_AUTH_SOCK,'/tmp/agent')
  assert.equal(launch.env.SSH_ASKPASS_REQUIRE,'never')
  assert.ok(!JSON.stringify(launch).includes(equipment.password))
})
test('SSH rejeita injeção, IDs inválidos e portas inválidas', () => {
  for (const value of ['-oProxyCommand=x','a@host','a b','a;id','a\nroot','a%h']) assert.throws(()=>validateSshUsername(value))
  for (const value of ['0','../credentials','9223372036854775808','1/credentials',{},null]) assert.throws(()=>validateEquipmentId(value))
  assert.throws(()=>resolveSsh({...equipment,host:'-oProxyCommand=x'},22,linux))
  assert.throws(()=>resolveSsh(equipment,65536,linux))
  assert.equal(validateEquipmentId(12),'12')
})
test('SSH consulta somente metadados atuais e recusa destino alterado', async () => {
  const calls = []
  const result = await prepareSshLaunch({...request,host:'other',username:'root',password:'secret'},async path=>{calls.push(path);return equipment},linux)
  assert.deepEqual(calls,['/equipments/12'])
  assert.match(result.command,/admin 10\.10\.0\.2$/)
  await assert.rejects(prepareSshLaunch(request,async()=>({...equipment,host:'10.10.0.3'}),linux),/Cadastro alterado/)
  await assert.rejects(prepareSshLaunch(request,async()=>({...equipment,id:'13'}),linux),/não encontrado/)
  await assert.rejects(prepareSshLaunch({...request,equipmentId:'12/credentials'},async()=>{throw Error('não deve consultar')},linux),/inválido/)
})
test('SSH detecta cliente ausente e seleciona executável Windows e macOS', () => {
  assert.throws(()=>resolveSsh(equipment,22,{...linux,canExecute:()=>false}),/não encontrado/)
  assert.match(resolveSsh(equipment,2222,{...linux,platform:'win32',env:{SystemRoot:'C:\\Windows'}}).file,/System32\\OpenSSH\\ssh\.exe$/)
  assert.equal(resolveSsh({...equipment,host:'2001:db8::1'},22,{...linux,platform:'darwin'}).args.at(-1),'2001:db8::1')
})
test('Aba SSH preserva parâmetros independentes das outras abas', () => {
  let state = terminalReducer(initialTerminalState(),{type:'add',id:'ssh',ssh:request,name:'SSH · Lab'})
  state = terminalReducer(state,{type:'add',id:'local'})
  state = terminalReducer(state,{type:'activate',id:'ssh'})
  assert.deepEqual(state.tabs[0].ssh,request)
  assert.equal(state.tabs[1].ssh,null)
  assert.equal(state.activeId,'ssh')
})

test('Aba SSH gerenciada mantém identidade humana separada do SSH legado', () => {
  const managedSsh = { equipmentId:'3', username:'mkm-ssh-lab' }
  let state = terminalReducer(initialTerminalState(),{type:'add',id:'managed',managedSsh,name:'SSH · LAB-FINAL'})
  state = terminalReducer(state,{type:'add',id:'legacy',ssh:request})
  assert.deepEqual(state.tabs[0].managedSsh,managedSsh)
  assert.equal(state.tabs[0].ssh,null)
  assert.equal(state.tabs[1].managedSsh,null)
  assert.deepEqual(state.tabs[1].ssh,request)
})

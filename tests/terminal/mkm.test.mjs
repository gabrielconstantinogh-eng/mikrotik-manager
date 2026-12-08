import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseCommand,executeMkm,cell} from '../../src/renderer/src/features/terminal/utils/mkmCommands.mjs'
import {initialTerminalState,terminalReducer} from '../../src/renderer/src/features/terminal/utils/terminalState.mjs'

const equipment={id:'12',name:'Lab',host:'10.10.0.2',username:'admin',port:8291,password:'secret'}
const api={equipment:{list:async()=>[equipment]}}
const listing={as_of:'2026-12-08T00:00:00Z',pagination:{has_more:false},items:[]}

test('MKM aceita vocabulário fechado e prefixo opcional',()=>{
  assert.deepEqual(parseCommand('mkm INFO 12'),{name:'info',args:['12']})
  assert.equal(parseCommand(' '),null)
  for(const input of ['bash','help extra','ssh','mkm help\nexit','eval 1','devices;id'])assert.throws(()=>parseCommand(input))
})
test('IDs, portas e paginação inválidos são recusados antes de consultar',async()=>{
  for(const input of ['info 12;id','ssh 12 0','tcp 12 65536','winbox ../credentials','devices 202','links 12 -1','incidents invalid','ping 9223372036854775808'])await assert.rejects(executeMkm(input,{}))
})
test('Diagnósticos e SSH reutilizam cadastro sem retornar senha',async()=>{
  const ping=await executeMkm('ping 12',api)
  assert.deepEqual(ping.request.diagnostic,{kind:'ping',host:'10.10.0.2'})
  assert.equal((await executeMkm('trace 12',api)).request.diagnostic.kind,'trace')
  assert.equal((await executeMkm('tcp 12 8291',api)).request.diagnostic.port,8291)
  const ssh=await executeMkm('ssh 12',api)
  assert.deepEqual(ssh.request.ssh,{equipmentId:'12',expectedHost:'10.10.0.2',expectedUsername:'admin',port:22})
  assert.ok(!JSON.stringify(ssh).includes('secret'))
  await assert.rejects(executeMkm('ping 13',api),/não encontrado/)
})
test('Resumo e paginação usam os contratos existentes',async()=>{
  const calls=[]
  const mock={monitoring:{getOverview:async opts=>{calls.push(opts);return {...listing,summary:{total:1,online:1},items:[{equipment_id:'12',name:'Lab',host:'10.10.0.2',status:'online'}]}}}}
  assert.match((await executeMkm('devices 2',mock)).text,/Lab/)
  assert.match((await executeMkm('status',mock)).text,/online: 1/)
  assert.deepEqual(calls,[{limit:50,offset:50},{limit:1,offset:0}])
})
test('Informações respeitam dados obsoletos e caminho WAN não verificado',async()=>{
  const mock={monitoring:{getEquipment:async()=>({name:'Lab',resources:[{metric_type:'cpu_load',value:99,fresh:false}]}),getLinks:async()=>({...listing,items:[{name:'wan1',fresh:true,operational_status:'up',internet_status:'online',path_verified:false}]})}}
  const info=(await executeMkm('info 12',mock)).text
  assert.match(info,/indisponível/);assert.doesNotMatch(info,/99/)
  const links=(await executeMkm('links 12',mock)).text
  assert.match(links,/unknown/);assert.match(links,/não verificado/)
})
test('Peers, incidentes, VPS e WinBox usam interfaces explícitas',async()=>{
  const calls=[]
  const mock={monitoring:{getWireGuard:async(id,opts)=>{calls.push([id,opts]);return listing},getEvents:async opts=>{calls.push(opts);return listing}},vps:{getStatus:async()=>({ok:true,data:{sampledAt:'2026-12-08T00:00:00Z',cpu:{usagePercent:12},database:{sizeBytes:1048576}}})},winbox:{open:async id=>{calls.push(id);return {success:true}}}}
  await executeMkm('wireguard 12 2',mock)
  await executeMkm('incidents resolved 2',mock)
  assert.match((await executeMkm('vps',mock)).text,/1 MiB/)
  assert.match((await executeMkm('winbox 12',mock)).text,/WinBox iniciado/)
  assert.deepEqual(calls,[['12',{limit:50,offset:50}],{limit:50,offset:50,status:'resolved'},'12'])
})
test('Fechar console durante consulta impede solicitar nova sessão',async()=>{
  let alive=true
  const result=await executeMkm('ssh 12',{equipment:{list:async()=>{alive=false;return [equipment]}}},{isAlive:()=>alive})
  assert.equal(result.action,undefined)
  assert.deepEqual(await executeMkm('exit',{}),{action:'exit'})
  assert.deepEqual(await executeMkm('clear',{}),{action:'clear'})
  assert.equal(cell('x\u001b[31m\u202ey'),'x [31m y')
})
test('Uma única aba MKM ativa ocupa vaga e não cria PTY',()=>{
  const first=terminalReducer(initialTerminalState(),{type:'add',id:'a',mkm:true,name:'MKM CLI'})
  assert.equal(first.tabs[0].status.state,'active')
  assert.equal(first.tabs[0].mkm,true)
  assert.equal(terminalReducer(first,{type:'add',id:'b',mkm:true}),first)
})

test('VPS interpreta envelope IPC real e preserva erros de autorização e limite',async()=>{
  for(const [statusCode,message] of [[401,/Sessão expirada/],[403,/não possui permissão/],[429,/60 segundos/],[null,/não concluída/]]){
    await assert.rejects(executeMkm('vps',{vps:{getStatus:async()=>({ok:false,statusCode})}}),error=>error.statusCode===statusCode&&message.test(error.message))
  }
  await assert.rejects(executeMkm('vps',{vps:{getStatus:async()=>({ok:true,data:null})}}),/não concluída/)
  await assert.rejects(executeMkm('vps',{vps:{getStatus:async()=>({ok:true,data:{}})}}),/indisponível/)
})
test('Incidentes permitem filtro por equipamento e preservam sintaxe global',async()=>{
  const calls=[]
  const mock={monitoring:{getEvents:async opts=>{calls.push(opts);return listing}}}
  await executeMkm('incidents 12',mock)
  await executeMkm('incidents 12 all 2',mock)
  await executeMkm('incidents resolved 3',mock)
  await executeMkm('incidents',mock)
  for(const input of ['incidents 0','incidents 9223372036854775808','incidents 12 invalid','incidents all 1 2'])await assert.rejects(executeMkm(input,mock))
  assert.deepEqual(calls,[
    {limit:50,offset:0,status:'open',equipment_id:'12'},
    {limit:50,offset:50,status:'all',equipment_id:'12'},
    {limit:50,offset:100,status:'resolved'},
    {limit:50,offset:0,status:'open'}
  ])
})
test('MKM não executa vários comandos concatenados por espaços',async()=>{
  await assert.rejects(executeMkm('info 1 links 1 wireguard 1',{}),/um comando por vez/)
})

test('WireGuard preserva a idade BIGINT textual e oculta observações indisponíveis', async () => {
  const items = [
    {peer_id:'1',name:'zero',fresh:true,status:'active',handshake_age_seconds:'0'},
    {peer_id:'2',name:'recent',fresh:true,status:'active',handshake_age_seconds:'65'},
    {peer_id:'3',name:'old',fresh:true,status:'stale',handshake_age_seconds:181},
    {peer_id:'4',name:'obsolete',fresh:false,status:'active',handshake_age_seconds:'999'},
    {peer_id:'5',name:'disabled',fresh:true,status:'disabled',handshake_age_seconds:'999'},
    {peer_id:'6',name:'never',fresh:true,status:'never_connected',handshake_age_seconds:'999'},
    {peer_id:'7',name:'missing',fresh:true,status:'active',handshake_age_seconds:null},
    {peer_id:'8',name:'invalid',fresh:true,status:'active',handshake_age_seconds:'-1'}
  ]
  const mock = {monitoring:{getWireGuard:async()=>({...listing,items})}}
  const lines = (await executeMkm('wireguard 12',mock)).text.split('\n')
  for (const [name,age] of [['zero','0s'],['recent','1min 5s'],['old','3min 1s'],['obsolete','—'],['disabled','—'],['never','—'],['missing','—'],['invalid','—']]) {
    const row = lines.find(line => line.split(/\s+/)[1] === name)
    assert.ok(row, name)
    assert.ok(row.trimEnd().endsWith(age), row)
  }
  assert.doesNotMatch(lines.find(line=>line.includes('obsolete')),/active/)
})

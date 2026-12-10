import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildConnectionCards, managedSshTabRequest, humanSshUsername } from '../../src/renderer/src/features/connectivity/utils/connectionCards.mjs'
import { prepareLegacyWinboxArgs } from '../../src/main/modules/winbox/legacyWinboxTarget.mjs'
import { initialTerminalState, terminalReducer } from '../../src/renderer/src/features/terminal/utils/terminalState.mjs'

const managed={id:'3',name:'LAB-FINAL',host:'10.10.0.4',port:8291,transport:'isolated',reservationId:'4',lifecycleStatus:'managed',administrativeAccess:false,username:'mkm-monitor',password:'must-not-be-copied'}
const legacy={id:'12',name:'Legado',host:'192.0.2.10',port:8291,lifecycleStatus:'legacy'}
const modes={winboxMode:'managed-lab',sshMode:'managed-lab'}
const as_of='2026-12-10T18:00:00Z'
const row={equipment_id:'3',host:managed.host,status:'online',enabled:true,last_check_at:'2026-12-10T17:59:30Z'}
const monitoring={as_of,items:[row]}
const direct={id:'12',host:legacy.host,checkedAt:as_of,ping:{online:false},winbox:{open:true,port:8291}}

test('managed inventory keeps its gateway eligibility separate from monitoring and never copies credentials',()=>{
  const [card,old]=buildConnectionCards([managed,legacy],{...modes,monitoring,directChecks:[direct]})
  assert.equal(card.status,'online')
  assert.equal(card.source,'monitoring')
  assert.equal(card.canWinbox,true)
  assert.equal(card.canSsh,true)
  assert.equal(card.ping,null)
  assert.equal(card.winbox,null)
  assert.ok(!JSON.stringify(card).includes('must-not-be-copied'))
  assert.ok(!JSON.stringify(card).includes('mkm-monitor'))
  assert.equal(old.status,'unknown')
  assert.equal(old.canWinbox,false)
  assert.equal(old.canSsh,false)
})

test('managed stale, missing, disabled and mismatched observations are unknown, not offline',()=>{
  for(const m of [null,{as_of,items:[]},{as_of,items:[{...row,host:'10.10.0.5'}]},
    {as_of,items:[{...row,enabled:false}]},{as_of,items:[{...row,status:'auth_error'}]},
    {as_of,items:[{...row,last_check_at:'2026-12-10T17:57:59Z'}]},
    {as_of,items:[{...row,last_check_at:'2026-12-10T18:00:01Z'}]}]){
    const [card]=buildConnectionCards([managed],{...modes,monitoring:m})
    assert.equal(card.status,'unknown')
    assert.equal(card.checkedAt,null)
    assert.equal(card.canSsh,true)
  }
  assert.equal(buildConnectionCards([managed],{...modes,monitoring:{as_of,items:[{...row,status:'offline'}]}})[0].status,'offline')
})

test('only the exact managed lab equipment is eligible and disabled modes never fall back to direct access',()=>{
  for(const item of [{...managed,id:'5'},{...managed,reservationId:'5'},
    {...managed,lifecycleStatus:'isolating'},{...managed,lifecycleStatus:'archived'},
    {...managed,lifecycleStatus:'unknown'},{...managed,transport:undefined}]){
    const [card]=buildConnectionCards([item],{...modes,monitoring})
    assert.equal(card.canWinbox,false)
    assert.equal(card.canSsh,false)
  }
  for(const mode of ['legacy','disabled',null,'unexpected']){
    const [card]=buildConnectionCards([managed],{winboxMode:mode,sshMode:mode,monitoring,
      directChecks:[{...direct,id:'3',host:managed.host}]})
    assert.equal(card.canWinbox,false)
    assert.equal(card.canSsh,false)
    assert.equal(card.winbox,null)
  }
})

test('legacy direct status uses matching current inventory and unknown is never counted as offline',()=>{
  const options={winboxMode:'legacy',sshMode:'legacy',directChecks:[direct]}
  const [ok]=buildConnectionCards([legacy],options)
  assert.equal(ok.status,'online')
  assert.equal(ok.canWinbox,true)
  assert.equal(ok.canSsh,false)
  for(const item of [{...legacy,host:'192.0.2.11'},{...legacy,port:8292},{...legacy,administrativeAccess:false}]){
    const [card]=buildConnectionCards([item],options)
    assert.equal(card.status,'unknown')
    assert.equal(card.canWinbox,false)
  }
})

test('SSH card creates a managed tab without password or arbitrary destination and preserves other tabs',()=>{
  const [card]=buildConnectionCards([managed],{...modes,monitoring})
  const request=managedSshTabRequest(card,'operator')
  assert.deepEqual(request,{managedSsh:{equipmentId:'3',username:'operator'},name:'SSH · LAB-FINAL'})
  for(const username of ['', 'mkm-maintenance','MKM-MONITOR','operator;echo','user@host']) {
    assert.equal(humanSshUsername(username),false)
    assert.throws(()=>managedSshTabRequest(card,username))
  }
  assert.throws(()=>managedSshTabRequest({...card,canSsh:false},'operator'))
  let state=terminalReducer(initialTerminalState(),{type:'add',id:'existing'})
  state=terminalReducer(state,{type:'add',id:'managed',...request})
  assert.equal(state.tabs.length,2)
  assert.equal(state.activeId,'managed')
  assert.equal(state.tabs[0].id,'existing')
  assert.deepEqual(state.tabs[1].managedSsh,request.managedSsh)
})

test('legacy WinBox reads only metadata and passes only a validated endpoint to the native client',async()=>{
  const calls=[]
  const api=async path=>{calls.push(path);return {...legacy,username:'ignored',password:'ignored'}}
  assert.deepEqual(await prepareLegacyWinboxArgs('12',api),['192.0.2.10:8291'])
  assert.deepEqual(calls,['/equipments/12'])
  assert.deepEqual(await prepareLegacyWinboxArgs('12',async()=>({...legacy,host:'2001:db8::1'})),['[2001:db8::1]:8291'])
  for(const item of [managed,{...legacy,transport:'isolated'},{...legacy,reservationId:'4'},
    {...legacy,administrativeAccess:false},{...legacy,host:'-bad'},{...legacy,port:0},{...legacy,id:'13'}]){
    await assert.rejects(prepareLegacyWinboxArgs('12',async()=>item))
  }
  await assert.rejects(prepareLegacyWinboxArgs('12/credentials',()=>assert.fail('must not query')))
})

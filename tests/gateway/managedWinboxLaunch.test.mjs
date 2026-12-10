import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { launchManagedWinbox } from '../../src/main/modules/gateway/managedWinboxLaunch.mjs'

const environment = { name:'lab', baseUrl:'http://127.0.0.1:13001' }
function fixture(overrides = {}) {
  const calls = [], events = [], kills = []
  let resolveClosed, count = 0
  const closed = new Promise(resolve => { resolveClosed=resolve })
  const tunnel = {host:'127.0.0.1',port:34567,closed,close(){
    count++
    resolveClosed('cancelled')
  }}
  const child = new EventEmitter()
  child.exitCode = null
  child.signalCode = null
  child.kill = signal => {kills.push(signal);child.signalCode=signal;return true}
  const options = {
    environment, equipmentId:'3',
    checkExecutable:path=>calls.push(['check',path]),
    openTunnel:async id=>{calls.push(['open',id]);return tunnel},
    spawn:(...args)=>{calls.push(['spawn',...args]);queueMicrotask(()=>child.emit('spawn'));return child},
    onClose:event=>events.push(event),...overrides
  }
  return {options,calls,events,kills,child,tunnel,resolveClosed,closeCount:()=>count}
}
const turn = () => new Promise(resolve=>setImmediate(resolve))

test('managed native launch passes only a temporary loopback endpoint, no credentials',async()=>{
  const f=fixture()
  const launch=await launchManagedWinbox(f.options)
  assert.equal(f.calls[0][0],'check')
  assert.deepEqual(f.calls[1],['open','3'])
  const [,path,args,opts]=f.calls[2]
  assert.match(path,/\/WinBox$/)
  assert.deepEqual(args,['127.0.0.1:34567'])
  assert.deepEqual(opts,{shell:false,detached:false,stdio:'ignore',windowsHide:true})
  assert.match(launch.sessionId,/^[0-9a-f-]{36}$/)
  launch.close()
  await turn()
  assert.equal(f.closeCount(),1)
  assert.deepEqual(f.kills,['SIGTERM'])
  assert.deepEqual(f.events,[{sessionId:launch.sessionId,reason:'cancelled'}])
})

test('native exit closes tunnel, gateway revocation terminates native process',async()=>{
  const first=fixture()
  const one=await launchManagedWinbox(first.options)
  first.child.exitCode=0
  first.child.emit('close',0)
  await turn()
  assert.equal(first.closeCount(),1)
  assert.deepEqual(first.kills,[])
  assert.deepEqual(first.events,[{sessionId:one.sessionId,reason:'native_closed'}])
  const second=fixture()
  const two=await launchManagedWinbox(second.options)
  second.resolveClosed('closed')
  await turn()
  assert.deepEqual(second.kills,['SIGTERM'])
  assert.deepEqual(second.events,[{sessionId:two.sessionId,reason:'closed'}])
})

test('native launch is lab-only and rejects invalid identifiers and non-loopback tunnels',async()=>{
  for(const bad of [
    {environment:{name:'production',baseUrl:'https://example.test'}},
    {environment:{name:'lab',baseUrl:'http://localhost:13001'}},
    {equipmentId:3},{equipmentId:'03'},{equipmentId:'9223372036854775808'}
  ]){
    const f=fixture(bad)
    await assert.rejects(launchManagedWinbox(f.options))
    assert.deepEqual(f.calls,[])
  }
  const f=fixture()
  f.tunnel.host='10.10.0.4'
  await assert.rejects(launchManagedWinbox(f.options))
  assert.equal(f.closeCount(),1)
  assert.equal(f.calls.some(c=>c[0]==='spawn'),false)
})

test('cancellation during tunnel preparation closes late result without spawning',async()=>{
  const controller=new AbortController()
  const f=fixture({signal:controller.signal})
  let resolve
  f.options.openTunnel=()=>new Promise(r=>{resolve=r})
  const pending=launchManagedWinbox(f.options)
  controller.abort()
  resolve(f.tunnel)
  await assert.rejects(pending)
  assert.equal(f.closeCount(),1)
  assert.equal(f.calls.some(c=>c[0]==='spawn'),false)
  assert.equal(f.events.length,1)
})

test('spawn failure closes tunnel and reports exactly one termination',async()=>{
  const f=fixture()
  f.options.spawn=()=>{
    queueMicrotask(()=>f.child.emit('error',Error('fixture')))
    return f.child
  }
  await assert.rejects(launchManagedWinbox(f.options))
  await turn()
  assert.equal(f.closeCount(),1)
  assert.equal(f.events.length,1)
  assert.equal(f.events[0].reason,'spawn_error')
})

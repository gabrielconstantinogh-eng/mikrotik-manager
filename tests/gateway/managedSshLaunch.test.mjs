import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { prepareManagedSshLaunch } from '../../src/main/modules/gateway/managedSshLaunch.mjs'
import { createTerminalSessionManager } from '../../src/main/modules/terminal/terminalSessionManager.mjs'

const environment = {name:'lab',baseUrl:'http://127.0.0.1:13001'}
const request = {equipmentId:'3',username:'operator'}
const id = '12345678-1234-1234-1234-123456789abc'
const dimensions = {id,cols:80,rows:24}

function fixture() {
  let resolveClosed, configuration, ended = false
  const closed = new Promise(resolve=>{resolveClosed=resolve})
  const calls = []
  const receipt = {accessToken:'test.only.token',ticket:randomBytes(32).toString('base64url'),
    expiresAt:new Date(Date.now()+60000).toISOString(),sshFingerprint:'SHA256:'+'A'.repeat(43)}
  const tunnel = {host:'127.0.0.1',port:43210,closed,close(){
    if (ended) return
    ended=true
    calls.push('tunnel-close')
    configuration?.onClose()
    resolveClosed('closed')
  }}
  const controller = new AbortController()
  const options = {
    environment,signal:controller.signal,
    async acquire({equipmentId,signal}) {
      assert.equal(equipmentId,'3')
      assert.equal(signal.aborted,false)
      calls.push('issue')
      return receipt
    },
    async openTunnel(config) {
      configuration=config
      calls.push('listen')
      config.signal.addEventListener('abort',()=>tunnel.close(),{once:true})
      return tunnel
    },
    prepare({equipmentId,username,sshFingerprint,tunnel:actual}) {
      calls.push('prepare')
      assert.equal(equipmentId,'3')
      assert.equal(username,'operator')
      assert.equal(sshFingerprint,receipt.sshFingerprint)
      assert.equal(actual,tunnel)
      return {file:'/usr/bin/ssh',args:['--','127.0.0.1'],cwd:'/tmp',env:{},mode:'ssh',
        label:'SSH via gateway',command:'SSH via gateway',close:()=>tunnel.close()}
    }
  }
  return {options,receipt,tunnel,controller,calls,configuration:()=>configuration}
}

test('SSH obtains the trusted pin before launch and redeems the same ticket/token only once', async () => {
  const f=fixture()
  const launch=await prepareManagedSshLaunch(request,f.options)
  try {
    assert.deepEqual(f.calls,['issue','listen','prepare'])
    const config=f.configuration(), signal=new AbortController().signal
    assert.deepEqual(await config.acquire({signal}),{
      accessToken:f.receipt.accessToken,ticket:f.receipt.ticket,expiresAt:f.receipt.expiresAt})
    await assert.rejects(config.acquire({signal}),/CANCELLED/)
    assert.ok(!JSON.stringify(launch).includes(f.receipt.ticket))
    assert.ok(!JSON.stringify(launch).includes(f.receipt.accessToken))
  } finally { launch.close() }
  assert.equal(await launch.closed,'closed')
  assert.deepEqual(f.calls,['issue','listen','prepare','tunnel-close'])
})

test('SSH rejects unsafe requests or invalid receipts before opening a listener', async () => {
  for (const bad of [
    {...request,host:'10.10.0.4'}, {...request,port:22}, {...request,password:'x'},
    {...request,equipmentId:'4'}, {...request,username:'mkm-maintenance'},
    {...request,username:'MKM-MONITOR'}
  ]) {
    const f=fixture()
    await assert.rejects(prepareManagedSshLaunch(bad,f.options))
    assert.deepEqual(f.calls,[])
  }
  for (const override of [
    {sshFingerprint:null}, {sshFingerprint:'SHA256:'+'A'.repeat(42)+'B'},
    {accessToken:'invalid'}, {ticket:'invalid'}, {expiresAt:'2000-01-01T00:00:00Z'}
  ]) {
    const f=fixture()
    Object.assign(f.receipt,override)
    await assert.rejects(prepareManagedSshLaunch(request,f.options),/INVALID_RECEIPT/)
    assert.deepEqual(f.calls,['issue'])
  }
})

test('cancel during ticket issuance cannot open a late SSH listener', async () => {
  const f=fixture()
  let complete
  f.options.acquire=()=>new Promise(resolve=>{complete=resolve})
  const pending=prepareManagedSshLaunch(request,f.options)
  f.controller.abort()
  complete(f.receipt)
  await assert.rejects(pending,/CANCELLED/)
  assert.deepEqual(f.calls,[])
})

test('failed OpenSSH preparation closes the allocated tunnel', async () => {
  const f=fixture()
  f.options.prepare=()=>{throw new Error('prepare failed')}
  await assert.rejects(prepareManagedSshLaunch(request,f.options),/prepare failed/)
  assert.equal(await f.tunnel.closed,'closed')
  assert.deepEqual(f.calls,['issue','listen','tunnel-close'])
})

function terminalFixture() {
  const manager=createTerminalSessionManager()
  const events=[]
  const owner={id:1,isDestroyed:()=>false,send:(...args)=>events.push(args)}
  let exit, kills=0
  const spawn=()=>({
    onData(){return {dispose(){}}},
    onExit(fn){exit=fn;return {dispose(){}}},
    kill(){kills++}
  })
  return {manager,events,owner,spawn,kills:()=>kills,exit:()=>exit({exitCode:0})}
}

test('PTY exit and window close release their own administrative tunnels', async () => {
  for (const action of ['exit','closeOwner','closeAll']) {
    const f=fixture(),t=terminalFixture()
    const launch=await prepareManagedSshLaunch(request,f.options)
    const result=t.manager.create(t.owner,dimensions,t.spawn,launch)
    assert.deepEqual(Object.keys(result).sort(),['command','id','mode','shell'])
    if (action==='exit') t.exit()
    else t.manager[action](t.owner)
    assert.equal(await launch.closed,'closed')
    await Promise.resolve()
    assert.equal(f.calls.filter(x=>x==='tunnel-close').length,1)
    assert.equal(t.kills(),action==='exit'?0:1)
  }
})

test('remote close kills only the associated PTY and stale callbacks cannot kill a replacement', async () => {
  const f=fixture(), t=terminalFixture()
  const launch=await prepareManagedSshLaunch(request,f.options)
  t.manager.create(t.owner,dimensions,t.spawn,launch)
  f.tunnel.close()
  await launch.closed
  assert.equal(t.kills(),1)
  assert.equal(t.events.at(-1)[0],'terminal:exit')
  const next=fixture(), nextLaunch=await prepareManagedSshLaunch(request,next.options)
  t.manager.create(t.owner,dimensions,t.spawn,nextLaunch)
  t.manager.close(t.owner,id)
  const newer=fixture(), newerLaunch=await prepareManagedSshLaunch(request,newer.options)
  t.manager.create(t.owner,dimensions,t.spawn,newerLaunch)
  await nextLaunch.closed
  assert.equal(t.kills(),2)
  t.manager.closeAll()
  assert.equal(t.kills(),3)
  await newerLaunch.closed
})

test('spawn failure or duplicate terminal ID releases only the rejected launch', async () => {
  const f=fixture(), t=terminalFixture()
  const launch=await prepareManagedSshLaunch(request,f.options)
  assert.throws(()=>t.manager.create(t.owner,dimensions,()=>{throw new Error('spawn failed')},launch))
  await launch.closed
  const existing=fixture(), first=await prepareManagedSshLaunch(request,existing.options)
  t.manager.create(t.owner,dimensions,t.spawn,first)
  const rejected=fixture(), second=await prepareManagedSshLaunch(request,rejected.options)
  assert.throws(()=>t.manager.create(t.owner,dimensions,t.spawn,second),/Já existe/)
  await second.closed
  assert.equal(t.kills(),0)
  assert.ok(!existing.calls.includes('tunnel-close'))
  t.manager.closeAll()
  await first.closed
})

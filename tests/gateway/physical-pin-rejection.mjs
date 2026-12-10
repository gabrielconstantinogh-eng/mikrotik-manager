// Explicit lab-only physical test, never imported by Electron.
// Read two lines (SaaS user/password) from stdin, not argv or env.
import {readFileSync} from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import assert from 'node:assert/strict'
import {prepareManagedSshLaunch} from '../../src/main/modules/gateway/managedSshLaunch.mjs'

const environment={name:'lab',baseUrl:'http://127.0.0.1:13001'}
const exec=promisify(execFile)
const validPin=/^SHA256:[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]$/
async function request(path,body,accessToken) {
  const response=await fetch(environment.baseUrl+path,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json',...(accessToken?{Authorization:'Bearer '+accessToken}:{})},
    body:JSON.stringify(body)
  })
  if(!response.ok)throw Error('LAB_HTTP_'+response.status)
  return response.json()
}
async function main() {
  assert.equal(process.platform,'linux')
  assert.deepEqual(process.argv.slice(2),['LAB-FINAL-3-4-NEGATIVE-PIN'])
  assert.equal(process.env.MKM_API_ENV,'lab')
  assert.equal(process.stdin.isTTY,false)
  let input=readFileSync(0,'utf8').split('\n')
  assert.equal(input.length,3)
  assert.equal(input[2],'')
  let auth
  try {auth=await request('/auth/login',{username:input[0],password:input[1]})}
  finally {input.fill('');input=null}
  let launch,receipt
  try {
    assert.equal(String(auth.user?.id),'1')
    assert.equal(typeof auth.accessToken,'string')
    receipt=await request('/gateway/tickets',{equipmentId:'3',protocol:'ssh'},auth.accessToken)
    assert.match(receipt.sshFingerprint,validPin)
    assert.match(receipt.id,/^[1-9][0-9]*$/)
    const wrong='SHA256:'+(receipt.sshFingerprint==='SHA256:'+'A'.repeat(43)?'B'.repeat(42)+'A':'A'.repeat(43))
    assert.match(wrong,validPin)
    assert.notEqual(wrong,receipt.sshFingerprint)
    launch=await prepareManagedSshLaunch({equipmentId:'3',username:'mkm-pin-probe'},{
      environment,
      async acquire(){return {...receipt,accessToken:auth.accessToken,sshFingerprint:wrong}}
    })
    // No RouterOS authentication attempt is permitted in this negative probe.
    // First occurrence wins for these OpenSSH options.
    let rejected
    try {
      await exec(launch.file,['-v','-o','BatchMode=yes','-o','PubkeyAuthentication=no',
        '-o','PasswordAuthentication=no',...launch.args],{
        cwd:launch.cwd,env:{...launch.env,LC_ALL:'C'},timeout:25000,maxBuffer:65536
      })
    }catch(error){rejected=error}
    assert.equal(rejected?.code,255)
    const stderr=String(rejected.stderr||'')
    assert.ok(stderr.includes('Server host key: ssh-rsa '+receipt.sshFingerprint),'actual enrolled host key was not observed')
    assert.match(stderr,/KnownHostsCommand.*(?:failed|exited)|Host key verification failed/i)
    assert.doesNotMatch(stderr,/Authentications that can continue|Next authentication method|password:/i)
    console.log('LAB_NEGATIVE_PIN_SESSION_ID='+receipt.id)
    console.log('GATEWAY_SSH_PHYSICAL_PIN_REJECTED_BEFORE_AUTH_OK')
  }finally {
    launch?.close()
    if(auth?.accessToken){
      await request('/auth/logout',{},auth.accessToken)
      console.log('GATEWAY_SSH_PROBE_AUTH_SESSION_REVOKED_OK')
    }
  }
}
main().catch(()=>{console.error('GATEWAY_SSH_PHYSICAL_PIN_TEST_FAILED');process.exitCode=1})

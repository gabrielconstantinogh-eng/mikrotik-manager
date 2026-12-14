import test from 'node:test'
import assert from 'node:assert/strict'
import { validateManagedSshRequest } from '../../src/main/modules/gateway/managedSshLaunch.mjs'
import { preparePinnedSsh } from '../../src/main/modules/gateway/pinnedSshLaunch.mjs'
import { buildConnectionCards, managedSshTabRequest } from '../../src/renderer/src/features/connectivity/utils/connectionCards.mjs'
const environment={name:'production',baseUrl:'https://162.35.42.197'}
test('primary SSH permits canonical IDs but never foreign origins or arbitrary destinations',()=>{
 const request={equipmentId:'42',username:'operator'}
 assert.deepEqual(validateManagedSshRequest(request,environment),request)
 for(const bad of [{...request,equipmentId:'042'},{...request,equipmentId:42},{...request,host:'10.11.0.4'},{...request,username:'mkm-monitor'}])assert.throws(()=>validateManagedSshRequest(bad,environment))
 assert.throws(()=>validateManagedSshRequest(request))
 assert.throws(()=>validateManagedSshRequest(request,{...environment,baseUrl:'https://example.org'}))
})
test('primary pin preparation uses the selected ID and strict host checking',()=>{
 const tunnel={host:'127.0.0.1',port:43210,closed:new Promise(()=>{}),close(){}}
 const launch=preparePinnedSsh({environment,equipmentId:'42',username:'operator',sshFingerprint:'SHA256:'+'A'.repeat(43),tunnel,platform:'linux',checkExecutable(){}})
 try{assert.ok(launch.args.includes('HostKeyAlias=mkm-equipment-42'));assert.ok(launch.args.includes('StrictHostKeyChecking=yes'));assert.equal(launch.args.at(-1),'127.0.0.1')}finally{launch.close()}
})
test('primary cards support new reservations without enabling archived or unmanaged devices',()=>{
 const item={id:'42',name:'Primary',host:'10.11.0.4',transport:'isolated',reservationId:'17',lifecycleStatus:'managed',administrativeAccess:false}
 const modes={winboxMode:'managed-primary',sshMode:'managed-primary'}
 const [card]=buildConnectionCards([item],modes)
 assert.equal(card.canWinbox,true);assert.equal(card.canSsh,true)
 assert.deepEqual(managedSshTabRequest(card,'operator').managedSsh,{equipmentId:'42',username:'operator'})
 for(const bad of [{...item,lifecycleStatus:'archived'},{...item,reservationId:null},{...item,transport:'legacy'}]){
 const [c]=buildConnectionCards([bad],modes);assert.equal(c.canWinbox,false);assert.equal(c.canSsh,false)
 }
 const [lab]=buildConnectionCards([item],{winboxMode:'managed-lab',sshMode:'managed-lab'})
 assert.equal(lab.canWinbox,false);assert.equal(lab.canSsh,false)
})

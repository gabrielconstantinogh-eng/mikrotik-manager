import {test} from 'node:test'
import assert from 'node:assert/strict'
import {notificationRelease,notificationOperationAllowed} from '../../src/main/modules/notifications/notificationRelease.mjs'
import {operations} from '../../src/main/modules/notifications/notificationContract.mjs'
const primary={name:'production',baseUrl:'https://162.35.42.197'}
const lab={name:'lab',baseUrl:'http://127.0.0.1:13001'}
const env={MKM_NOTIFICATION_PRIMARY_READ:'1',MKM_NOTIFICATION_LAB_CONFIG:'1',MKM_NOTIFICATION_LAB_ENROLLMENT:'1'}
test('primary preview requires explicit opt-in, fixed origin and development',()=>{
 for(const args of [{packaged:true,environment:primary,env},{packaged:false,environment:primary,env:{}},{packaged:false,environment:{...primary,baseUrl:'https://example.org'},env}])
  assert.equal(notificationRelease(args).mode,'disabled')
 assert.equal(notificationRelease({packaged:false,environment:primary,env}).mode,'primary-read')
})
test('primary preview allows only five reads even with lab flags',()=>{
 const release=notificationRelease({packaged:false,environment:primary,env})
 assert.equal(release.configuration,false);assert.equal(release.enrollment,false)
 for(const name of Object.keys(operations)){
  const read=['recipients','preferences','equipments','history','digests'].includes(name)
  assert.equal(notificationOperationAllowed(release,name,read?'GET':'POST'),read)
 }
 assert.equal(notificationOperationAllowed(release,'enroll','GET'),false)
})
test('lab flags remain independent; packaged remains disabled',()=>{
 const a=notificationRelease({packaged:false,environment:lab,env:{MKM_NOTIFICATION_LAB_ENROLLMENT:'1'}})
 assert.equal(a.enrollment,false)
 const b=notificationRelease({packaged:false,environment:lab,env})
 assert.equal(b.configuration,true);assert.equal(b.enrollment,true)
 assert.equal(notificationOperationAllowed(b,'enroll','POST'),true)
 assert.equal(notificationRelease({packaged:true,environment:lab,env}).mode,'disabled')
})

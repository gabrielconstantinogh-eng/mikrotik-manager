// Local rollout policy; server authorization remains mandatory.
export function notificationRelease({packaged,environment,env={}}){
 const disabled=Object.freeze({mode:'disabled',configuration:false,enrollment:false})
 if(packaged!==false)return disabled
 if(environment?.name==='lab'&&environment.baseUrl==='http://127.0.0.1:13001'){
  const configuration=env.MKM_NOTIFICATION_LAB_CONFIG==='1'
  return Object.freeze({mode:'lab',configuration,enrollment:configuration&&env.MKM_NOTIFICATION_LAB_ENROLLMENT==='1'})
 }
 if(environment?.name==='production'&&environment.baseUrl==='https://162.35.42.197'&&env.MKM_NOTIFICATION_PRIMARY_READ==='1')
  return Object.freeze({mode:'primary-read',configuration:false,enrollment:false})
 return disabled
}
export function notificationOperationAllowed(release,name,method){
 if(!['lab','primary-read'].includes(release.mode))return false
 if(method==='GET')return ['recipients','preferences','equipments','history','digests'].includes(name)
 if(release.mode!=='lab')return false
 return (release.configuration&&['state','revoke','grant','remove','updatePreferences'].includes(name))||
 (release.enrollment&&['enroll','renew','confirmEmail'].includes(name))
}

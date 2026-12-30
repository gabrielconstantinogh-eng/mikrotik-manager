import { ipcMain, app } from 'electron'
import { API_ENVIRONMENT } from '../../shared/http/apiClient.js'
import { authenticatedApiRequest } from '../../shared/http/authenticatedApiClient.js'
import { sessionEpoch, assertSessionEpoch } from '../auth/authSessionService.js'
import { operations, publicResult } from './notificationContract.mjs'

const windows=new Map()
const withoutHash=value=>{try{const url=new URL(value);url.hash='';return url.href}catch{return null}}
export function registerNotificationWindow(owner,url){
 windows.set(owner.id,withoutHash(url))
 owner.once('destroyed',()=>windows.delete(owner.id))
}
function guard(event){
 const frame=event.senderFrame
 if(!windows.has(event.sender.id)||!frame||frame.parent!==null||withoutHash(frame.url)!==windows.get(event.sender.id))throw Error('Origem não autorizada.')
}
function mode(){
 return !app.isPackaged&&API_ENVIRONMENT.name==='lab'?'lab':'disabled'
}
let inFlight=0
const times=[]
export function registerNotificationHandlers(){
 ipcMain.handle('notifications:environment',event=>{guard(event);return mode()})
 for(const [name,build] of Object.entries(operations)){
  ipcMain.handle('notifications:'+name,async(event,...args)=>{
   try{guard(event)}catch{return {ok:false,code:'forbidden'}}
   if(mode()!=='lab')return {ok:false,code:'disabled'}
   let spec
   try{spec=build(...args)}catch{return {ok:false,code:'invalid'}}
   // Foundation exposes all fixed contracts, but mutation is deliberately
   // blocked until explicit UI controls and integrated broker are reviewed.
   if(spec.method!=='GET')return {ok:false,code:'disabled'}
   const now=Date.now()
   while(times.length&&times[0]<=now-60000)times.shift()
   if(inFlight>=3||times.length>=40)return {ok:false,code:'busy'}
   times.push(now);inFlight++
   const epoch=sessionEpoch()
   try{
    const result=await authenticatedApiRequest(spec.path,{method:spec.method,body:spec.body})
    assertSessionEpoch(epoch);guard(event)
    return {ok:true,data:publicResult(spec.kind,result)}
   }catch(e){
    const statusCode=[400,401,403,404,409,429,503].includes(e?.statusCode)?e.statusCode:null
    return {ok:false,code:statusCode===404?'unavailable':statusCode===429?'busy':'request_failed',statusCode}
   }finally{inFlight--}
  })
 }
}

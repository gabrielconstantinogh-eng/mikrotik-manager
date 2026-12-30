// Fixed HTTP paths and projections. No renderer-supplied URL, actor or token.
export function identifier(value){
 if(typeof value!=='string'||!/^[1-9][0-9]{0,18}$/.test(value)||BigInt(value)>9223372036854775807n)throw Error('Identificador inválido.')
 return value
}
function exact(value,keys){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)))throw Error('Dados inválidos.')
 return value
}
function bool(v){if(typeof v!=='boolean')throw Error('Valor inválido.');return v}
function channel(v){if(!['email','telegram'].includes(v))throw Error('Canal inválido.');return v}
function destination(c,v){
 if(typeof v!=='string'||v.length>320||/[\x00-\x20\x7f]/.test(v))throw Error('Destino inválido.')
 if(c==='telegram')return identifier(v)
 if(!/^[^@]+@[^@]+\.[^@]+$/.test(v))throw Error('E-mail inválido.')
 return v
}
function preferences(v){
 exact(v,['urgentEnabled','digestEnabled','sendEmpty','localTime','timezone'])
 if(v.sendEmpty!==false||typeof v.localTime!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.localTime)||typeof v.timezone!=='string'||v.timezone.length>100)throw Error('Preferências inválidas.')
 try{new Intl.DateTimeFormat('pt-BR',{timeZone:v.timezone})}catch{throw Error('Fuso horário inválido.')}
 return {urgentEnabled:bool(v.urgentEnabled),digestEnabled:bool(v.digestEnabled),sendEmpty:false,localTime:v.localTime,timezone:v.timezone}
}
function page(v={},cursor='after'){
 exact(v,['limit',cursor])
 const limit=v.limit??50
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Paginação inválida.')
 const q=new URLSearchParams({limit:String(limit)})
 if(v[cursor]!==undefined&&v[cursor]!==null)q.set(cursor,identifier(v[cursor]))
 return '?'+q.toString()
}
const root=id=>'/notifications/recipients/'+identifier(id)
const read=(path,kind)=>({path,method:'GET',kind})
const write=(path,method,body,kind='mutation')=>({path,method,body,kind})
export const operations=Object.freeze({
 recipients:v=>read('/notifications/recipients'+page(v),'recipients'),
 preferences:id=>read(root(id)+'/preferences','preferences'),
 equipments:(id,v)=>read(root(id)+'/equipments'+page(v),'equipments'),
 history:(id,v)=>read(root(id)+'/history'+page(v,'before'),'history'),
 digests:(id,v)=>read(root(id)+'/digests'+page(v,'before'),'digests'),
 state:(id,enabled)=>write(root(id)+'/state','PATCH',{enabled:bool(enabled)}),
 revoke:id=>write(root(id),'DELETE'),
 grant:(id,equipmentId)=>write(root(id)+'/equipments/'+identifier(equipmentId),'PUT'),
 remove:(id,equipmentId)=>write(root(id)+'/equipments/'+identifier(equipmentId),'DELETE'),
 updatePreferences:(id,v)=>write(root(id)+'/preferences','PUT',preferences(v)),
 enroll:v=>{exact(v,['channel','destination']);const c=channel(v.channel);return write('/notifications/enrollment','POST',{channel:c,destination:destination(c,v.destination)},'enrollment')},
 renew:(id,c)=>write(root(id)+'/renew','POST',{channel:channel(c)},'enrollment'),
 confirmEmail:(id,challenge)=>{
  if(typeof challenge!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(challenge)||Buffer.from(challenge,'base64url').toString('base64url')!==challenge)throw Error('Código inválido.')
  return write(root(id)+'/confirm-email','POST',{challenge},'confirmation')
 }
})
const fields=Object.freeze({
 recipients:['id','channel','status','enabled','created_at','verified_at','revoked_at','proof_expires_at'],
 preferences:['urgent_enabled','digest_enabled','send_empty','local_time','timezone','next_due_at'],
 equipments:['equipment_id','name','granted','monitoring_enabled'],
 history:['id','event_type','event_action','severity','equipment_id','status','attempt_count','created_at','delivered_at','last_error_code'],
 digests:['id','status','window_start','window_end','created_at','delivered_at','last_error_code']
})
function project(row,kind){
 if(!row||typeof row!=='object'||Array.isArray(row))throw Error('Resposta inválida.')
 const out={}
 for(const k of fields[kind]){
  const v=row[k]
  if(v!==undefined&&(v===null||typeof v==='boolean'||typeof v==='string'&&v.length<=512||typeof v==='number'&&Number.isFinite(v)))out[k]=v
  else if(v!==undefined)throw Error('Resposta inválida.')
 }
 if(kind!=='preferences')identifier(out[kind==='equipments'?'equipment_id':'id'])
 if(kind==='recipients'){
  channel(out.channel);bool(out.enabled)
  if(!['pending','verified','revoked'].includes(out.status))throw Error('Estado inválido.')
 }
 if(kind==='equipments'){bool(out.granted);bool(out.monitoring_enabled);if(typeof out.name!=='string')throw Error('Equipamento inválido.')}
 if(kind==='preferences')preferences({urgentEnabled:out.urgent_enabled,digestEnabled:out.digest_enabled,sendEmpty:out.send_empty,localTime:out.local_time,timezone:out.timezone})
 return out
}
export function publicResult(kind,row){
 if(kind==='mutation'||kind==='confirmation'){
  if(!(kind==='mutation'?['updated','unchanged']:['verified']).includes(row?.status))throw Error('Operação não confirmada.')
  return {status:row.status}
 }
 if(kind==='enrollment'){
  if(!['challenge_sent','challenge_delivery_unconfirmed'].includes(row?.status))throw Error('Vinculação não confirmada.')
  return {status:row.status,recipientId:identifier(row.recipientId)}
 }
 if(kind==='preferences')return project(row,kind)
 if(!Object.hasOwn(fields,kind)||!Array.isArray(row?.items)||row.items.length>100)throw Error('Lista inválida.')
 return {items:row.items.map(v=>project(v,kind)),nextCursor:row.nextCursor===null?null:identifier(row.nextCursor)}
}

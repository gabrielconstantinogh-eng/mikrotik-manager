/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Send, Mail, Clock3, ShieldCheck } from 'lucide-react'
import { expiryState, remainingLabel, notificationError, isDefiniteRejection } from '../shared/notificationPresentation.mjs'
const button='rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-40 disabled:cursor-not-allowed'
const input='w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100'
export default function EnrollmentPanel({channel,recipient=null,available,onChanged,onClose,onBusy}){
 const [destination,setDestination]=useState('')
 const [challenge,setChallenge]=useState('')
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const [uncertain,setUncertain]=useState(false)
 const lock=useRef(false),alive=useRef(true)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 const email=channel==='email'
 const [now,setNow]=useState(Date.now)
 useEffect(()=>{if(!recipient)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[recipient])
 const expiry=expiryState(recipient?.proof_expires_at,now)
 const expired=expiry.expired
 async function run(operation){
  if(!available||lock.current||uncertain)return
  lock.current=true;setBusy(true);onBusy(true);setNotice('')
  try{
   const result=await operation()
   if(!alive.current)return
   if(!result.ok){
    setNotice(notificationError(result));if(!isDefiniteRejection(result))setUncertain(true);return
   }
   setDestination('');setChallenge('')
   if(result.data.status==='verified')setNotice('Confirmação aceita. Os alertas ainda precisam ser habilitados.')
   else if(result.data.status==='challenge_sent')setNotice('Solicitação aceita pelo provedor. Confira o código no canal informado.')
   else setNotice('Não foi possível confirmar a entrega. Confira se a mensagem chegou antes de solicitar outra.')
   setUncertain(true)
  }catch{if(alive.current){setUncertain(true);setNotice('Resultado não confirmado. Consulte a lista antes de repetir.')}}
  finally{lock.current=false;if(alive.current){setBusy(false);onBusy(false)}}
 }
 const Icon=email?Mail:Send
 return <section className="mt-5 rounded-xl border border-slate-800 bg-slate-900 p-5">
  <div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><Icon size={19} className="text-sky-400"/>{recipient?'Confirmar':'Vincular'} {email?'e-mail':'Telegram'}</h2><button type="button" className={button} disabled={busy} onClick={onClose}>Fechar</button></div>
  {!available&&<p role="status" className="mt-3 text-xs text-amber-300">Vinculação ainda indisponível neste ambiente.</p>}
  {!recipient&&<form className="mt-4 space-y-3" onSubmit={e=>{e.preventDefault();run(()=>window.api.notifications.enroll({channel,destination:destination.trim()}))}}>
   <label className="block text-sm">{email?'Endereço de e-mail':'Chat ID privado do Telegram'}<input className={input+' mt-2'} type={email?'email':'text'} inputMode={email?'email':'numeric'} autoComplete="off" required maxLength={email?320:19} value={destination} disabled={!available||busy||uncertain} onChange={e=>setDestination(e.target.value)}/></label>
   <p className="text-xs text-slate-400">{email?'O código será enviado ao endereço informado.':'No laboratório real, conclua primeiro o pareamento indicado no terminal da VPS. Envie /start ao bot oficial, copie o Chat ID recebido e informe-o acima. O desafio será enviado à mesma conversa. No laboratório simulado, use o identificador fictício fornecido.'}</p>
   <button className={button} type="submit" disabled={!available||busy||uncertain||!destination.trim()}>{busy?'Solicitando...':'Enviar confirmação'}</button>
  </form>}
  {recipient&&<div className="mt-4 space-y-3">
   <p className="text-xs text-slate-400">Destinatário #{recipient.id} · aguardando confirmação</p>
   <p className="flex items-center gap-2 text-xs text-slate-400"><Clock3 size={15}/>Validade: {recipient.proof_expires_at?new Date(recipient.proof_expires_at).toLocaleString('pt-BR'):'Não informada'}</p>
   {expiry.known&&<p role="status" className={'text-xs '+(expired?'text-amber-300':'text-slate-400')}>{expired?'Código expirado. Solicite a renovação.':'Tempo restante: '+remainingLabel(expiry.seconds)}</p>}
   {email?<form className="space-y-3" onSubmit={e=>{e.preventDefault();run(()=>window.api.notifications.confirmEmail(recipient.id,challenge.trim()))}}>
    <label className="block text-sm">Código recebido<input className={input+' mt-2'} type="password" autoComplete="off" spellCheck={false} required maxLength={43} value={challenge} disabled={!available||busy||uncertain||!expiry.known||expired} onChange={e=>setChallenge(e.target.value)}/></label>
    <button type="submit" className={button} disabled={!available||busy||uncertain||expired||challenge.trim().length!==43}>Confirmar e-mail</button>
   </form>:<p className="text-sm text-slate-300">Envie ao bot, na mesma conversa privada, o comando /confirm recebido. Depois atualize a lista no MKM.</p>}
   <button type="button" className={button} disabled={!available||busy||uncertain||!expired} onClick={()=>run(()=>window.api.notifications.renew(recipient.id,channel))}>Renovar código expirado</button>
  </div>}
  <p className="mt-4 flex gap-2 text-xs text-slate-400"><ShieldCheck size={16} className="shrink-0"/>A confirmação não ativa alertas automaticamente. Não compartilhe o código.</p>
  {notice&&<p role="status" className="mt-3 rounded-lg border border-slate-700 p-3 text-sm text-slate-200">{notice}</p>}
  {recipient||uncertain?<button type="button" className={button+' mt-3'} disabled={busy} onClick={onChanged}>Atualizar lista de destinatários</button>:null}
 </section>
}

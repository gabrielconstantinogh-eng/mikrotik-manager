/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Settings, Router, Clock3, RefreshCw, AlertTriangle } from 'lucide-react'
import { notificationError } from '../shared/notificationPresentation.mjs'
const button='rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-500 disabled:opacity-40 disabled:cursor-not-allowed'
const input='rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 disabled:opacity-50'
const initial={state:'loading'}
export default function RecipientConfiguration({recipient, writable, onChanged, onClose, onBusy}){
 const [tab,setTab]=useState('equipments')
 const [page,setPage]=useState(initial)
 const [prefs,setPrefs]=useState(null)
 const [cursor,setCursor]=useState(null)
 const [revision,setRevision]=useState(0)
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [revoke,setRevoke]=useState(false)
 const alive=useRef(true)
 const lock=useRef(false)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 useEffect(()=>{
  let active=true
  async function load(){
   setPage(initial);setPrefs(null)
   try{
    const api=window.api.notifications
    const r=tab==='preferences'?await api.preferences(recipient.id):await api[tab](recipient.id,{limit:30,[tab==='equipments'?'after':'before']:cursor})
    if(!active)return
    if(!r.ok){setPage({state:'error'});return}
    if(tab==='preferences'){
     const p=r.data
     setPrefs({urgentEnabled:p.urgent_enabled,digestEnabled:p.digest_enabled,sendEmpty:false,localTime:p.local_time,timezone:p.timezone})
    }
    setPage({state:'ready',data:r.data})
   }catch{if(active)setPage({state:'error'})}
  }
  load();return()=>{active=false}
 },[recipient.id,tab,cursor,revision])
 async function mutate(fn,{close=false}={}){
  if(!writable||lock.current)return
  lock.current=true;setBusy(true);onBusy(true);setMessage('')
  try{
   const r=await fn()
   if(!alive.current)return
   if(!r.ok){
    setMessage(notificationError(r))
    if(close){onChanged(notificationError(r));return}
    setRevision(v=>v+1);return
   }
   setMessage('Alteração confirmada.');setRevoke(false)
   if(close)onChanged('Alteração confirmada.')
   else setRevision(v=>v+1)
  }catch{if(alive.current){if(close)onChanged('Resultado não confirmado. Consulte os dados atualizados antes de repetir.');else{setMessage('Resultado não confirmado. Atualize antes de repetir.');setRevision(v=>v+1)}}}
  finally{lock.current=false;if(alive.current){setBusy(false);onBusy(false)}}
 }
 const verified=recipient.status==='verified'
 const canWrite=writable&&verified&&!busy&&page.state==='ready'
 const tabs=[['equipments','Equipamentos'],...(recipient.channel==='email'?[['preferences','Preferências'],['digests','Resumos']]:[]),['history','Histórico']]
 const rows=page.data?.items??[]
 return <section className="mt-5 rounded-xl border border-slate-800 bg-slate-900 p-5">
  <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><Settings size={18} className="text-sky-400"/>Configurar {recipient.channel==='email'?'e-mail':'Telegram'} #{recipient.id}</h2>
  <button className={button} disabled={busy} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={15} className="inline mr-1"/>Atualizar</button><button type="button" className={button} disabled={busy} onClick={onClose}>Fechar</button></div>
  {!writable&&<p className="mt-3 text-xs text-amber-300">Somente leitura neste ambiente. Alterações exigem laboratório habilitado.</p>}
  <div className="mt-4 flex flex-wrap gap-2">
   {verified&&<button className={button} disabled={!canWrite} onClick={()=>mutate(()=>window.api.notifications.state(recipient.id,!recipient.enabled),{close:true})}>{recipient.enabled?'Desabilitar alertas':'Habilitar alertas'}</button>}
   <button className={button+' text-rose-300'} disabled={!writable||busy||recipient.status==='revoked'} onClick={()=>setRevoke(true)}>Revogar destinatário</button>
  </div>
  {revoke&&<div className="mt-3 rounded-lg border border-rose-500/30 p-3 text-sm"><p>A revogação remove autorizações e cancela pendências. Esta ação é definitiva nesta versão: o mesmo endereço não pode ser vinculado novamente. Para uma pausa temporária, desabilite os alertas.</p><div className="mt-3 flex gap-2"><button className={button} disabled={busy} onClick={()=>setRevoke(false)}>Cancelar</button><button className={button+' text-rose-300'} disabled={busy||!writable} onClick={()=>mutate(()=>window.api.notifications.revoke(recipient.id),{close:true})}>Confirmar revogação</button></div></div>}
  {message&&<p role="status" className="mt-3 text-xs text-slate-300">{message}</p>}
  <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-800 pb-3">{tabs.map(([key,label])=><button key={key} className={button+(tab===key?' border-sky-500 text-sky-400':'')} disabled={busy} onClick={()=>{setTab(key);setCursor(null)}}>{label}</button>)}</div>
  {page.state==='loading'&&<p role="status" className="py-6 text-sm text-slate-400">Consultando...</p>}
  {page.state==='error'&&<p role="alert" className="flex gap-2 py-6 text-sm text-amber-300"><AlertTriangle size={18}/>Dados indisponíveis. Atualize para tentar novamente.</p>}
  {page.state==='ready'&&tab==='preferences'&&prefs&&<form className="mt-4 space-y-4" onSubmit={e=>{e.preventDefault();mutate(()=>window.api.notifications.updatePreferences(recipient.id,prefs))}}>
   <fieldset disabled={!canWrite||!recipient.enabled} className="space-y-4 disabled:opacity-60">
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={prefs.urgentEnabled} onChange={e=>setPrefs(v=>({...v,urgentEnabled:e.target.checked}))}/>Alertas imediatos</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={prefs.digestEnabled} onChange={e=>setPrefs(v=>({...v,digestEnabled:e.target.checked}))}/>Resumo diário</label>
    <div className="flex flex-wrap gap-4"><label className="flex flex-col gap-2 text-xs text-slate-400"><Clock3 size={16}/>Horário<input required type="time" className={input} value={prefs.localTime} onChange={e=>setPrefs(v=>({...v,localTime:e.target.value}))}/></label><label className="flex flex-col gap-2 text-xs text-slate-400">Fuso horário<input required maxLength={100} className={input} value={prefs.timezone} onChange={e=>setPrefs(v=>({...v,timezone:e.target.value}))}/></label></div>
    <p className="text-xs text-slate-500">Resumos vazios estão indisponíveis. Alterar horário ou fuso reinicia a janela de coleta.</p>
    <button className={button} type="submit">Salvar preferências</button>
   </fieldset>
  </form>}
  {page.state==='ready'&&tab!=='preferences'&&<>
   {rows.length===0&&<p className="py-6 text-sm text-slate-400">Nenhum registro nesta página.</p>}
   {rows.map(row=>tab==='equipments'?<div key={row.equipment_id} className="flex items-center justify-between gap-3 border-b border-slate-800 py-3"><div className="flex min-w-0 items-center gap-2"><Router size={17}/><div className="min-w-0"><p className="truncate text-sm">{row.name}</p><p className="text-xs text-slate-500">{row.monitoring_enabled?'Monitoramento habilitado':'Monitoramento desabilitado'}</p></div></div><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={row.granted} disabled={!canWrite||(!row.granted&&!row.monitoring_enabled)} onChange={()=>mutate(()=>window.api.notifications[row.granted?'remove':'grant'](recipient.id,row.equipment_id))}/>Autorizado</label></div>:<div key={row.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-800 py-3 text-sm"><div>{tab==='history'?row.event_type:'Resumo #'+row.id}<p className="text-xs text-slate-500">{tab==='history'?'Equipamento #'+row.equipment_id:row.window_start+' — '+row.window_end}</p></div><div className="text-xs text-slate-400">{row.status}{row.last_error_code?' · '+row.last_error_code:''}</div></div>)}
   <div className="mt-4 flex gap-2"><button className={button} disabled={busy||cursor===null} onClick={()=>setCursor(null)}>Primeira página</button><button className={button} disabled={busy||!page.data.nextCursor} onClick={()=>setCursor(page.data.nextCursor)}>Próxima página</button></div>
  </>}
 </section>
}

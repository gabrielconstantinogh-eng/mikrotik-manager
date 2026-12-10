/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Archive, Trash2, FileDown, ShieldCheck } from 'lucide-react'
import { provisioningService as service } from '../services/provisioningService.js'
import { confirmationFor, decommissionLabel } from './decommissionContract.mjs'
const btn='inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40'
function ConfirmDialog({row,archived,onClose,onSubmit}){
 const dialog=useRef(null),locked=useRef(false)
 const [mode,setMode]=useState(archived?'purge':'archive'),[text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const expected=confirmationFor(row.id,mode)
 useEffect(()=>{const d=dialog.current;d.showModal();return()=>d.close()},[])
 async function submit(e){e.preventDefault();if(locked.current||text!==expected)return;locked.current=true;setBusy(true);setError('');try{await onSubmit({mode,confirmation:text})}catch(e){setError(e.message||'Pedido não confirmado. Consulte o andamento antes de repetir.')}finally{locked.current=false;setBusy(false)}}
 return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!locked.current)onClose()}} aria-labelledby="decommission-title" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl backdrop:bg-black/70">
   <form onSubmit={submit} className="space-y-4"><h2 id="decommission-title" className="text-lg font-semibold">Desprovisionar equipamento</h2><p className="text-sm text-slate-400">{row.name} · {row.address} · Reserva #{row.id}</p>
   {!archived&&<label className="flex gap-3 rounded-lg border border-slate-700 p-3 text-sm"><input type="radio" checked={mode==='archive'} disabled={busy} onChange={()=>{setMode('archive');setText('')}}/><span><strong className="block">Arquivar equipamento</strong><span className="text-slate-400">Revoga acessos, preserva o histórico conforme a retenção e mantém o IP em quarentena.</span></span></label>}
   <label className="flex gap-3 rounded-lg border border-red-500/40 p-3 text-sm"><input type="radio" checked={mode==='purge'} disabled={busy} onChange={()=>{setMode('purge');setText('')}}/><span><strong className="block">Excluir permanentemente</strong><span className="text-slate-400">Apaga o cadastro e todos os dados de coleta. Libera o IP após isolamento confirmado, se o pool permitir.</span></span></label>
   {mode==='purge'&&<p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">A exclusão é permanente e os dados são irrecuperáveis pela aplicação. Backups seguem a política de retenção. Esta ação não pode ser desfeita.</p>}
   <label className="block space-y-2 text-sm">Digite <strong>{expected}</strong> para confirmar.<input autoComplete="off" spellCheck={false} disabled={busy} value={text} onChange={e=>setText(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3"/></label>
   {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
   <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} onClick={onClose} className={btn}>Cancelar</button><button disabled={busy||text!==expected} className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-40 ${mode==='purge'?'bg-red-700':'bg-blue-600'}`}>{busy?'Solicitando…':mode==='purge'?'Excluir permanentemente':'Desprovisionar'}</button></div></form>
 </dialog>
}
export default function DecommissionActions({row,state,disabled,onChanged}){
 const [job,setJob]=useState(null),[enrollment,setEnrollment]=useState(null),[modal,setModal]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const lock=useRef(false)
 const pending=['pending','isolating'].includes(job?.status),archived=state==='retired'||job?.status==='archived',purged=job?.status==='purged'
 async function perform(work){if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');try{await work()}catch(e){setError(e.message||'Operação não confirmada. Consulte o andamento.')}finally{lock.current=false;setBusy(false)}}
 async function refresh(){await perform(async()=>{const result=await service.decommissionStatus(row.id);setJob(result);if(state==='active'&&['not_requested','pending'].includes(result.status)){const r=await service.maintenanceStatus(row.id);setEnrollment(r.enrollment)}if(['archived','purged','isolating'].includes(result.status))await onChanged()})}
 async function submit(data){const result=await service.decommission(row.id,data);if(result.status==='cancelled'){setModal(false);return}setJob(result);setModal(false);setNotice('Pedido registrado. Aguarde o executor e consulte o andamento; ainda não é confirmação de exclusão.');await onChanged()}
 async function cleanup(){await perform(async()=>{const result=await service.exportCleanup(row.id);if(result.status==='saved')setNotice(`Script salvo. Faça backup e importe pelo acesso local do RouterOS, somente no equipamento da reserva #${row.id}. Em caso de erro, revise os objetos restantes manualmente.`)})}
 return <div className="space-y-3 border-t border-slate-800 pt-3">
   <div className="flex flex-wrap gap-2">
     {(state==='active'||archived)&&!pending&&!purged&&<button type="button" className={btn} disabled={disabled||busy} onClick={()=>setModal(true)}>{archived?<Trash2 size={15}/>:<Archive size={15}/>} {archived?'Excluir histórico e liberar IP':'Desprovisionar'}</button>}
     <button type="button" className={btn} disabled={disabled||busy} onClick={refresh}><ShieldCheck size={15}/>Consultar desprovisionamento{state==='active'?' e manutenção':''}</button>
     {(archived||purged)&&<button type="button" className={btn} disabled={disabled||busy} onClick={cleanup}><FileDown size={15}/>Baixar script de limpeza</button>}
   </div>
   {job&&<p className="text-xs text-slate-400">{decommissionLabel(job.status)}{purged?job.address_released===true?' · IP liberado':job.address_released===false?' · IP ainda em quarentena':' · consulte a liberação do IP':''}</p>}
   {state==='active'&&enrollment&&<p className={`text-xs ${enrollment==='ssh_enrolled'?'text-emerald-400':'text-amber-400'}`}>{enrollment==='ssh_enrolled'?'Matrícula SSH registrada; agendamento deve estar habilitado.':'Matrícula SSH pendente; renovação automática não garantida.'}</p>}
   {notice&&<p role="status" className="text-xs text-blue-300">{notice}</p>}{error&&<p role="alert" className="text-xs text-red-300">{error}</p>}
   {modal&&<ConfirmDialog row={row} archived={archived} onClose={()=>setModal(false)} onSubmit={submit}/>}
 </div>
}

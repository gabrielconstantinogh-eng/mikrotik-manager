import { useEffect, useState } from 'react'
import { BellRing, Mail, Send, RefreshCw, ShieldCheck, Clock3, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react'
import EnrollmentPanel from '../components/EnrollmentPanel.jsx'
import RecipientConfiguration from '../components/RecipientConfiguration.jsx'
import Header from '../../../shared/components/Header.jsx'

const panel='rounded-xl border border-slate-800 bg-slate-900 p-5'
const action='inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-sky-500 hover:text-sky-400 disabled:opacity-40'
const stateLabel=r=>r.status==='revoked'?'Revogado':r.status==='pending'?'Aguardando confirmação':r.enabled?'Habilitado':'Verificado · desabilitado'
const date=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('pt-BR'):'—'

export default function Notificacoes(){
 const [mutationBusy,setMutationBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const [enrollment,setEnrollment]=useState(null)
 const [canEnroll,setCanEnroll]=useState(false)
 const [selected,setSelected]=useState(null)
 const [writable,setWritable]=useState(false)
 const [environment,setEnvironment]=useState('disabled')
 const [cursor,setCursor]=useState(null)
 const [previous,setPrevious]=useState([])
 const [revision,setRevision]=useState(0)
 const [result,setResult]=useState({state:'loading'})
 useEffect(()=>{
  let active=true
  async function load(){
   setResult({state:'loading'})
   try{
    const mode=await window.api.notifications.environment()
    if(!active)return
    setEnvironment(mode)
    setWritable(false);setCanEnroll(false)
    if(!['lab','primary-read'].includes(mode)){setResult({state:'disabled'});return}
    const config=await window.api.notifications.configurationAvailable()
    if(!active)return
    setWritable(config===true)
    const enrollmentEnabled=await window.api.notifications.enrollmentAvailable()
    if(!active)return
    setCanEnroll(enrollmentEnabled===true)
    const response=await window.api.notifications.recipients({limit:50,after:cursor})
    if(!active)return
    if(!response.ok){setResult({state:response.code==='unavailable'?'unavailable':'error'});return}
    setResult({state:'ready',page:response.data})
   }catch{if(active)setResult({state:'error'})}
  }
  load()
  return()=>{active=false}
 },[cursor,revision])
 const rows=result.page?.items??[]
 const ready=result.state==='ready'
 const available=result.state!=='disabled'
 return <>
  <Header title="Notificações inteligentes" description="Centralize seus canais de alerta, autorizações e resumos diários."/>
  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
   <div className="flex items-center gap-2 text-xs text-slate-400"><ShieldCheck size={16} className="text-sky-400"/>Configuração por usuário · credenciais protegidas</div>
   <button type="button" className={action} disabled={mutationBusy||!available||result.state==='loading'} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={15} className={result.state==='loading'?'animate-spin':''}/>Atualizar</button>
  </div>
  {ready&&environment==='primary-read'&&<p className="mb-4 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-sky-300">Produção · somente consulta. Vinculação, alterações e envio ainda não liberados.</p>}
  {ready&&environment==='lab'&&<p className="mb-4 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-sky-300">Ambiente de laboratório · use somente seus canais de teste autorizados pelo operador. Os provedores podem ser simulados ou reais. Não cadastre equipamentos ou destinatários de produção.</p>}
  {notice&&<p role="status" className="mb-4 rounded-lg border border-slate-700 p-3 text-sm text-slate-200">{notice}</p>}
  <div className="mb-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
   {[{name:'Telegram',Icon:Send,description:'Alertas imediatos de incidentes e recuperação.'},{name:'E-mail',Icon:Mail,description:'Alertas imediatos e resumos diários de incidentes.'}].map(({name,Icon,description})=><section key={name} className={panel}>
    <div className="mb-4 flex items-center gap-3"><div className="rounded-xl bg-sky-500/10 p-3 text-sky-400"><Icon size={22}/></div><h2 className="text-base font-semibold">{name}</h2></div>
    <p className="text-sm text-slate-400">{description}</p>
    <p className="mt-3 text-xs text-slate-500">Vincule um destinatário e confirme o acesso ao canal.</p>
    <button type="button" className={action+' mt-4'} disabled={mutationBusy||!ready||!canEnroll} onClick={()=>{setSelected(null);setEnrollment({channel:name==='E-mail'?'email':'telegram'})}}>Vincular {name}</button>
   </section>)}
  </div>
  {enrollment&&<EnrollmentPanel key={enrollment.recipient?.id??enrollment.channel} channel={enrollment.channel} recipient={enrollment.recipient} available={ready&&canEnroll} onBusy={setMutationBusy} onClose={()=>setEnrollment(null)} onChanged={()=>{setMutationBusy(false);setEnrollment(null);setSelected(null);setCursor(null);setPrevious([]);setRevision(v=>v+1)}}/>}
  <section className={panel}>
   <div className="mb-4 flex items-center gap-2"><BellRing size={19} className="text-sky-400"/><h2 className="font-semibold">Destinatários vinculados</h2></div>
   {result.state==='loading'&&<p role="status" className="py-8 text-center text-sm text-slate-400">Consultando notificações...</p>}
   {result.state==='disabled'&&<div role="status" className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-4 text-sm text-slate-300"><p className="font-medium">Integração em preparação</p><p className="mt-2 text-xs text-slate-400">As notificações ainda não estão liberadas neste ambiente. Nenhuma configuração foi alterada.</p></div>}
   {['error','unavailable'].includes(result.state)&&<div role="alert" className="flex gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300"><AlertTriangle size={18}/><div>Não foi possível consultar os canais.<p className="mt-1 text-xs">Verifique a disponibilidade da API e tente novamente.</p></div></div>}
   {ready&&rows.length===0&&<p className="py-8 text-center text-sm text-slate-400">Nenhum destinatário encontrado nesta página.</p>}
   {ready&&rows.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 py-4">
    <div><p className="text-sm font-medium">{r.channel==='email'?'E-mail':'Telegram'} · #{r.id}</p><p className="mt-1 text-xs text-slate-500">Criado em {date(r.created_at)}</p></div>
    <span className={'rounded-full px-3 py-1 text-xs '+(r.status==='verified'&&r.enabled?'bg-emerald-500/10 text-emerald-400':r.status==='pending'?'bg-amber-500/10 text-amber-400':'bg-slate-800 text-slate-400')}>{stateLabel(r)}</span>
    {r.status!=='revoked'&&<button className={action} disabled={mutationBusy} onClick={()=>{setEnrollment(null);setSelected(r.id)}}>{writable?'Configurar':'Consultar'}</button>}
    {r.status==='pending'&&<button className={action} disabled={mutationBusy||!canEnroll} onClick={()=>{setSelected(null);setEnrollment({channel:r.channel,recipient:r})}}>Confirmar vínculo</button>}
   </div>)}
   {ready&&<div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-400">
    <span>Página {previous.length+1} · {rows.length} registros</span>
    <div className="flex gap-2"><button className={action} disabled={mutationBusy||!previous.length} aria-label="Página anterior" onClick={()=>{setCursor(previous.at(-1));setPrevious(v=>v.slice(0,-1))}}><ChevronLeft size={16}/></button><button className={action} disabled={mutationBusy||!result.page.nextCursor} aria-label="Próxima página" onClick={()=>{setPrevious(v=>[...v,cursor]);setCursor(result.page.nextCursor)}}><ChevronRight size={16}/></button></div>
   </div>}
  </section>
  {ready&&rows.some(r=>r.id===selected&&r.status!=='revoked')&&<RecipientConfiguration key={selected} recipient={rows.find(r=>r.id===selected)} writable={writable} onBusy={setMutationBusy} onClose={()=>setSelected(null)} onChanged={message=>{setMutationBusy(false);setNotice(message);setSelected(null);setRevision(v=>v+1)}}/>}
  <section className={panel+' mt-6'}><div className="flex items-center gap-2"><Clock3 size={19} className="text-sky-400"/><h2 className="font-semibold">Resumo diário (Digest)</h2></div><p className="mt-3 text-sm text-slate-400">Selecione um destinatário de e-mail para consultar preferências e resumos. A configuração não garante que os workers estejam ativos.</p></section>
 </>
}

import { useEffect, useRef, useState } from 'react'
import { RefreshCw, ShieldCheck, FileDown, LoaderCircle, Check, Circle, ArrowRight, X } from 'lucide-react'
import { provisioningService as service } from '../services/provisioningService.js'
import { describeProvisioning } from '../components/provisioningState.mjs'
import { useProvisioning, PAGE_SIZE } from '../hooks/useProvisioning.js'
import DecommissionActions from '../components/DecommissionActions.jsx'
import { filterReservations, lifecyclePresentation, needsLifecycle } from '../components/lifecyclePresentation.mjs'
const input = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-blue-500'
const primary = 'flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50'
const secondary = 'rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-40'
const steps = ['Reserva','Peer','Túnel','Certificado','REST','Ativação']

function CreateModal({onClose,onSaved,onUncertain}) {
  const dialog=useRef(null), locked=useRef(false)
  const [busy,setBusy]=useState(false), [name,setName]=useState(''), [description,setDescription]=useState(''), [error,setError]=useState('')
  useEffect(()=>{const element=dialog.current;element.showModal();return()=>element.close()},[])
  async function create(event){
    event.preventDefault();if(locked.current)return;locked.current=true;setBusy(true);setError('')
    try { const result=await service.create({name,description});if(result.status==='saved')onSaved(result) }
    catch(e){setError(e.message || 'Falha ao exportar. Consulte as reservas antes de repetir.');onUncertain()}
    finally{locked.current=false;setBusy(false)}
  }
  return <dialog ref={dialog} aria-labelledby="provision-title" onCancel={event=>{event.preventDefault();if(!locked.current)onClose()}} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 text-slate-100 shadow-2xl backdrop:bg-black/70">
    <form onSubmit={create} className="space-y-4"><div className="flex items-center justify-between gap-3"><h2 id="provision-title" className="text-lg font-semibold">Provisionar equipamento</h2><button type="button" disabled={busy} onClick={onClose} aria-label="Fechar" className="rounded-lg p-2 text-slate-400 hover:bg-slate-800"><X size={18}/></button></div>
      <p className="text-sm text-slate-400">A API reserva o IP e gera as credenciais. Use um arquivo .rsc novo e um MikroTik preparado para provisionamento.</p>
      <label className="block space-y-2 text-sm text-slate-300">Nome<input autoFocus required disabled={busy} maxLength={150} value={name} onChange={e=>setName(e.target.value)} className={input}/></label>
      <label className="block space-y-2 text-sm text-slate-300">Descrição<textarea disabled={busy} rows={3} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} className={input}/></label>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} onClick={onClose} className={secondary}>Cancelar</button><button disabled={busy || !name.trim()} className={primary}>{busy?<LoaderCircle size={16} className="animate-spin"/>:<FileDown size={16}/>}Gerar e salvar .rsc</button></div>
    </form>
  </dialog>
}
function Progress({state}) {
  return <ol aria-label="Etapas do provisionamento" className="grid grid-cols-3 gap-3 sm:grid-cols-6">{steps.map((label,i)=>{
    const done=i<=state.step,current=i===state.step+1
    return <li key={label} aria-current={current?'step':undefined} className="min-w-0 text-xs"><div className={`mb-2 h-1.5 rounded-full ${done?'bg-emerald-500':current?'bg-blue-500':'bg-slate-700'}`}/><div className={`flex items-center gap-1.5 ${done?'text-emerald-400':current?'text-blue-400':'text-slate-500'}`}>{done?<Check size={14}/>:current?<ArrowRight size={14}/>:<Circle size={12}/>}<span>{label}</span><span className="sr-only">{done?' concluído':current?' etapa atual':' pendente'}</span></div></li>
  })}</ol>
}
export default function Provisionamentos({ environment, createOpen, onCloseCreate, onActivated }) {
  const [offset,setOffset]=useState(0), [saved,setSaved]=useState(null), [notice,setNotice]=useState(''), [mutationError,setMutationError]=useState(''), [busy,setBusy]=useState(false)
  const [filter,setFilter]=useState('all'), [search,setSearch]=useState('')
  const activeMutation=useRef(false)
  const {items,more,loading,error,lastChecked,refresh}=useProvisioning(environment,offset)
  const visible=filterReservations(items,filter,search)
  function onSaved(result){setSaved(result.reservation);setNotice('');setMutationError('');onCloseCreate();if(offset===0)refresh();else setOffset(0)}
  async function activate(row){
    if(activeMutation.current || loading || error || !describeProvisioning(row,row.detail).canActivate || !row.checkedAt || Date.now()-row.checkedAt>30000)return
    if(!window.confirm(`Verificar e ativar a reserva #${row.id} (${row.name})?`))return
    activeMutation.current=true;setBusy(true);setMutationError('');setNotice('')
    try {await service.activate(row.id);setNotice('Equipamento ativado. Confira a aba Cadastrados.');if(saved?.id===row.id)setSaved(null);onActivated();await refresh()}
    catch(e){setMutationError(e.message || 'Ativação não confirmada. Atualize antes de repetir.');await refresh()}
    finally{activeMutation.current=false;setBusy(false)}
  }
  async function cancelUnused(row){
    if(activeMutation.current || loading || error || row.state!=='reserved')return
    if(!window.confirm(`Cancelar a reserva #${row.id} (${row.name})? O script exportado não poderá mais ser usado. Remova suas cópias.`))return
    activeMutation.current=true;setBusy(true);setMutationError('');setNotice('')
    try {await service.cancelUnused(row.id);if(saved?.id===row.id)setSaved(null);setNotice('Reserva cancelada. Descarte todas as cópias do script.');await refresh()}
    catch(e){setMutationError(e.message||'Cancelamento não confirmado. Atualize o estado.');await refresh()}
    finally{activeMutation.current=false;setBusy(false)}
  }
  if (!['lab','production'].includes(environment)) return <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400"><ShieldCheck className="mb-3 text-blue-400" size={28}/><h2 className="mb-2 font-semibold text-white">Provisionamento desabilitado</h2>Disponível quando habilitado para este ambiente.</div>
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold text-white">Reservas e ativações</h2><p className="mt-1 text-xs text-slate-400">Atualização automática · consultas em rodízio · {lastChecked?`Última consulta às ${new Date(lastChecked).toLocaleTimeString('pt-BR')}`:'Aguardando consulta'}</p></div><button disabled={loading || busy} onClick={refresh} className={secondary}><RefreshCw size={15} className={`mr-2 inline ${loading?'animate-spin':''}`}/>Atualizar</button></div>
    {(error||mutationError) && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{mutationError||error}</p>}
    {notice && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
    {saved && <aside className="space-y-3 rounded-xl border border-blue-500/30 bg-slate-900 p-5"><div className="flex justify-between gap-2"><h3 className="font-semibold text-blue-400"><Check size={16} className="mr-2 inline"/>Script salvo · Reserva #{saved.id}</h3><button onClick={()=>setSaved(null)} aria-label="Fechar instruções"><X size={18}/></button></div><p className="text-sm text-slate-300">IP reservado: {saved.address}. Use somente no MikroTik destinado a esta reserva. Prazo de claim: {saved.token_expires_at?new Date(saved.token_expires_at).toLocaleString('pt-BR'):'consulte a reserva'}.</p><ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-400"><li>Confirme acesso local ao roteador, internet, horário correto e ausência de configurações conflitantes. Não importe sobre uma instalação MKM existente.</li><li>No WinBox, envie o arquivo salvo para Files. Use o nome mkm-provisionamento.rsc na raiz (ou ajuste o caminho para o nome real).</li><li>No Terminal do RouterOS, execute <code className="break-all rounded bg-slate-950 px-1 text-slate-200">/import file-name=mkm-provisionamento.rsc</code>.</li><li>Acompanhe as etapas. Quando REST estiver informado, clique em Verificar e ativar.</li><li>Após o uso, remova o .rsc do roteador e do computador. Contém credenciais; não compartilhe nem envie o conteúdo em chats.</li></ol><p className="text-xs text-amber-400">Em caso de erro, não importe novamente nem gere outra reserva sem revisar o estado.</p></aside>}
    {createOpen && <CreateModal onClose={onCloseCreate} onSaved={onSaved} onUncertain={refresh}/>}
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 p-3">
      <label className="min-w-48 flex-1 text-xs text-slate-400">Pesquisar nesta página<input className={`${input} mt-1`} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nome, IP, descrição ou reserva..."/></label>
      <label className="text-xs text-slate-400">Situação nesta página<select className={`${input} mt-1`} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas</option><option value="active">Ativas</option><option value="pending">Em andamento / revisão</option><option value="history">Encerradas</option></select></label>
      <p className="w-full text-xs text-slate-500">{visible.length} de {items.length} reserva(s) nesta página. O filtro não pesquisa outras páginas.</p>
    </div>
    {loading && items.length===0 ? <p className="rounded-xl border border-slate-800 p-8 text-center text-sm text-slate-400">Consultando reservas...</p> : !visible.length ? <p className="rounded-xl border border-slate-800 p-8 text-center text-sm text-slate-400">Nenhuma reserva corresponde ao filtro nesta página.</p> : visible.map(row=>{
      const view=lifecyclePresentation(row), state=view.base
      return <article key={row.id} className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-semibold text-slate-100">{row.name}</h3><p className="mt-1 text-xs text-slate-400">{row.address} · Reserva #{row.id}</p></div><span className={`rounded-full px-3 py-1 text-xs font-medium ${view.group==='active'?'bg-emerald-500/10 text-emerald-400':view.group==='history'?'bg-slate-800 text-slate-300':view.inFlight?'bg-blue-500/10 text-blue-400':state.step<0?'bg-amber-500/10 text-amber-400':'bg-blue-500/10 text-blue-400'}`}>{view.label}</span></div>
        {state.step>=0 && !view.inFlight && view.group!=='history' && <Progress state={state}/>}
        {state.canActivate && <button disabled={busy || loading || Boolean(error) || !row.checkedAt || Date.now()-row.checkedAt>30000} onClick={()=>activate(row)} className={primary}><ShieldCheck size={16}/>Verificar e ativar</button>}
        {row.state==='reserved' && state.state!=='expired' && <button disabled={busy||loading||Boolean(error)} onClick={()=>cancelUnused(row)} className={secondary}>Cancelar reserva não utilizada</button>}
        {view.group==='active' && <p className="text-xs text-slate-400">Cadastro vinculado: #{row.detail?.equipment_id ?? '—'}</p>}
        {needsLifecycle(row) && <DecommissionActions row={row} disabled={busy||loading||Boolean(error)} onRefresh={refresh} onChanged={async id=>{await refresh(id);onActivated()}}/>}
        {state.state==='unknown' && <p className="text-xs text-amber-400">Aguardando confirmação do estado. Nenhuma ativação permitida.</p>}
      </article>
    })}
    <div className="flex items-center justify-end gap-3"><button disabled={offset===0 || loading || busy} onClick={()=>setOffset(x=>x-PAGE_SIZE)} className={secondary}>Anterior</button><span className="text-xs text-slate-400">Página {offset/PAGE_SIZE+1}</span><button disabled={!more || loading || busy} onClick={()=>setOffset(x=>x+PAGE_SIZE)} className={secondary}>Próxima</button></div>
  </section>
}

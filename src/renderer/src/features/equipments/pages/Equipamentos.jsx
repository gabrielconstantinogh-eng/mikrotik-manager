import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search, Pencil, Star, Router, LoaderCircle, Save, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { equipmentState, inventoryRows } from '../services/equipmentLifecycle.mjs'
import Header from '../../../shared/components/Header.jsx'
import { equipmentService } from '../services/equipmentService.js'
import Provisionamentos from '../../provisioning/pages/Provisionamentos.jsx'
import { provisioningService } from '../../provisioning/services/provisioningService.js'
const input = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-blue-500'
const primary = 'flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50'
const secondary = 'rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-40'
function EquipmentModal({ equipment,onClose,onSave }) {
  const [name,setName] = useState(equipment.name)
  const [description,setDescription] = useState(equipment.description || '')
  const [favorite,setFavorite] = useState(Boolean(equipment.favorite))
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  async function save(e) {
    e.preventDefault(); if(saving) return; setSaving(true); setError('')
    try {await onSave({name,description,favorite})} catch(e) {setError(e.message || 'Falha ao salvar.')} finally {setSaving(false)}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"><form onSubmit={save} className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
    <h2 className="text-lg font-semibold">Editar equipamento</h2><p className="text-xs text-slate-400">Endereço: {equipment.host}. A configuração de conexão não é editada por esta tela.</p>
    <label className="block space-y-2 text-sm">Nome<input className={input} required maxLength={150} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label className="block space-y-2 text-sm">Descrição<textarea rows={3} className={input} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={favorite} onChange={e=>setFavorite(e.target.checked)}/>Favorito</label>
    {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    <div className="flex justify-end gap-3"><button type="button" disabled={saving} onClick={onClose} className={secondary}>Cancelar</button><button disabled={saving || !name.trim()} className={primary}><Save size={16}/>Salvar</button></div>
  </form></div>
}
export default function Equipamentos() {
  const [tab,setTab] = useState('inventory')
  const [environment,setEnvironment] = useState(null)
  const [equipments,setEquipments] = useState([])
  const [search,setSearch] = useState('')
  const [showInactive,setShowInactive] = useState(false)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [selected,setSelected] = useState(null)
  const [createOpen,setCreateOpen] = useState(false)
  const [updating,setUpdating] = useState(false)
  const load = useCallback(async()=>{
    setLoading(true);setError('')
    try {const rows=await equipmentService.list(); if(!Array.isArray(rows))throw Error('Resposta inválida.');setEquipments(rows)} catch(e){setError(e.message || 'Falha ao consultar equipamentos.')} finally{setLoading(false)}
  },[])
  useEffect(()=>{let alive=true;provisioningService.environment().then(v=>{if(alive)setEnvironment(v)}).catch(()=>{if(alive)setEnvironment('unavailable')});return()=>{alive=false}},[])
  useEffect(()=>{if(tab==='inventory')load()},[tab,load])
  const filtered=useMemo(()=>inventoryRows(equipments,search,showInactive),[equipments,search,showInactive])
  const inactiveCount=equipments.filter(e=>equipmentState(e).inactive).length
  async function favorite(e){if(updating)return;setUpdating(true);try{await equipmentService.update(e.id,{favorite:!e.favorite});await load()}catch(e){setError(e.message||'Falha ao atualizar.')}finally{setUpdating(false)}}
  return <>
    <Header title="Equipamentos" description="Gerencie seu inventário e acompanhe o provisionamento dos MikroTiks."/>
    <div className="mb-5 flex flex-wrap items-center justify-end gap-3">{!['lab','production'].includes(environment) && <span className="mr-auto text-sm text-slate-400">{environment==='disabled'?'Provisionamento desabilitado':'Ambiente não confirmado'}</span>}<button disabled={!['lab','production'].includes(environment)} onClick={()=>{setTab('provisioning');setCreateOpen(true)}} className={primary}><Plus size={18}/>Novo equipamento</button></div>
    <div className="mb-6 flex gap-5 border-b border-slate-800" role="group" aria-label="Seções de equipamentos">{[['inventory','Cadastrados'],['provisioning','Provisionamentos']].map(([value,label])=><button key={value} aria-pressed={tab===value} onClick={()=>{setTab(value);if(value==='inventory')setCreateOpen(false)}} className={`border-b-2 px-2 pb-3 text-sm font-medium ${tab===value?'border-blue-500 text-blue-400':'border-transparent text-slate-400 hover:text-white'}`}>{label}</button>)}</div>
    <div hidden={tab!=='inventory'}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="relative w-full max-w-md"><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"/><input className={`${input} pl-10`} placeholder="Pesquisar por nome, IP ou descrição..." value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="text-sm text-slate-400">{equipments.length-inactiveCount} cadastrado(s) em operação · {inactiveCount} fora da operação</span></div>
      <label className="mb-4 flex items-center gap-2 text-sm text-slate-400"><input type="checkbox" checked={showInactive} onChange={e=>setShowInactive(e.target.checked)}/>Mostrar arquivados e isolados ({inactiveCount})</label>
      {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">{error} <button onClick={load} className="underline">Tentar novamente</button></p>}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">{loading?<div className="flex justify-center gap-3 p-12 text-sm text-slate-400"><LoaderCircle size={20} className="animate-spin"/>Carregando...</div>:!filtered.length?<div className="p-12 text-center text-sm text-slate-400"><Router className="mx-auto mb-3" size={32}/>{search?'Nenhum equipamento encontrado.':'Nenhum equipamento cadastrado.'}</div>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-800 bg-slate-950/50 text-xs uppercase text-slate-500"><tr><th className="p-4">Equipamento</th><th className="p-4">Endereço</th><th className="p-4">Tipo</th><th className="p-4 text-right">Ações</th></tr></thead><tbody className="divide-y divide-slate-800">{filtered.map(e=><tr key={e.id} className="hover:bg-slate-800/40"><td className="p-4"><div className="flex items-center gap-3"><div className="rounded-lg bg-blue-500/10 p-3 text-blue-400"><Router size={19}/></div><div><p className="font-medium text-slate-100">{e.name}</p><p className="mt-1 text-xs text-slate-500">{e.description||'Sem descrição'}</p></div></div></td><td className="p-4 text-slate-300">{e.host}</td><td className="p-4"><span className={`rounded-full px-3 py-1 text-xs ${equipmentState(e).inactive?'bg-amber-500/10 text-amber-400':e.transport==='isolated'?'bg-blue-500/10 text-blue-400':'bg-slate-800 text-slate-400'}`}>{equipmentState(e).label}</span></td><td className="p-4"><div className="flex justify-end gap-2"><Link to={`/monitoramento/${encodeURIComponent(e.id)}`} title="Consultar histórico e detalhes" aria-label="Consultar histórico e detalhes" className="rounded-lg p-2 text-slate-400 hover:bg-slate-700"><History size={17}/></Link>{!equipmentState(e).inactive && <><button disabled={updating} title="Alternar favorito" onClick={()=>favorite(e)} className={`rounded-lg p-2 hover:bg-slate-700 ${e.favorite?'text-amber-400':'text-slate-500'}`}><Star size={17} fill={e.favorite?'currentColor':'none'}/></button><button title="Editar dados cadastrais" onClick={()=>setSelected(e)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-700"><Pencil size={17}/></button></>}</div></td></tr>)}</tbody></table></div>}</div>
      <p className="mt-4 text-xs text-slate-500">Cadastros arquivados conservam o histórico conforme a política de retenção. Solicite o desprovisionamento pela aba Provisionamentos, quando o serviço estiver habilitado neste ambiente.</p>
    </div>
    {tab==='provisioning' && <Provisionamentos environment={environment} createOpen={createOpen} onCloseCreate={()=>setCreateOpen(false)} onActivated={load}/>}
    {selected && <EquipmentModal equipment={selected} onClose={()=>setSelected(null)} onSave={async data=>{await equipmentService.update(selected.id,data);setSelected(null);await load()}}/>}
  </>
}

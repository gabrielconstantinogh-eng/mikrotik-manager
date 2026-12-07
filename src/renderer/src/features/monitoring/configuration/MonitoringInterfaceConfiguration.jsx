/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from 'react'
import { Network, Pencil, Save, RefreshCw, ChevronLeft, ChevronRight, Bell, BellOff } from 'lucide-react'
import { monitoringService } from '../shared/services/monitoringService.js'
import { INTERFACE_CLASSIFICATIONS, formatMonitoringDate } from '../shared/utils/monitoringFormatters.js'
import { interfacePatch, configError, isUncertainWrite } from './monitoringConfiguration.js'
import { ConfigToggle, ConfigMessage, ConfigLoading, configButton, configPrimary, configInput, configSection } from './MonitoringConfigUI.jsx'

const PAGE_SIZE = 50

function InterfaceEditor({ item, equipmentId, onCancel, onSaved, reload }) {
  const [draft, setDraft] = useState({ classification: item.classification, alerts_enabled: item.alerts_enabled })
  const [saving, setSaving] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const patch = interfacePatch(draft, item)

  async function save(event) {
    event.preventDefault()
    if (busy.current || blocked || !Object.keys(patch).length) return
    busy.current = true
    setSaving(true)
    setError('')
    try {
      const result = await monitoringService.updateInterface(item.interface_id, patch)
      if (result?.interface_id !== item.interface_id || result.equipment_id !== equipmentId || !Object.hasOwn(INTERFACE_CLASSIFICATIONS, result.classification) || typeof result.alerts_enabled !== 'boolean') throw new Error('Resposta inválida.')
      onSaved(result)
    } catch (err) {
      setError(configError(err, true))
      if (isUncertainWrite(err)) setBlocked(true)
    } finally {
      busy.current = false
      setSaving(false)
    }
  }
  return <form onSubmit={save} className="mt-5 rounded-xl border border-blue-500/30 bg-slate-950/60 p-5"><h4 className="mb-4 flex items-center gap-2 text-sm font-semibold"><Pencil size={16} className="text-blue-400" />Editar {item.name}</h4>
    <fieldset disabled={saving || blocked} className="grid min-w-0 items-center gap-5 lg:grid-cols-2"><label className="text-xs text-slate-400">Classificação<select className={configInput} value={draft.classification} onChange={(e) => setDraft((old) => ({ ...old, classification: e.target.value }))}>{Object.entries(INTERFACE_CLASSIFICATIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><ConfigToggle checked={draft.alerts_enabled} onChange={(value) => setDraft((old) => ({ ...old, alerts_enabled: value }))} label="Alertas habilitados" description="Aplica-se às regras de incidentes suportadas pelo motor." /></fieldset>
    <ConfigMessage error={error} />
    <div className="mt-5 flex flex-wrap justify-end gap-3"><button type="button" className={configButton} disabled={saving} onClick={blocked ? reload : onCancel}>{blocked ? 'Recarregar inventário' : 'Cancelar'}</button><button type="submit" className={configPrimary} disabled={saving || blocked || !Object.keys(patch).length}>{saving ? <RefreshCw size={16} className="animate-spin" /> : <Save size={16} />}{saving ? 'Salvando...' : 'Salvar interface'}</button></div>
  </form>
}

function MonitoringInterfaceConfiguration({ equipmentId, revisionFromSettings }) {
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({ key: '', data: null, error: '' })
  const [editing, setEditing] = useState(null)
  const [success, setSuccess] = useState('')
  // Não refazer a consulta quando as configurações gerais são salvas:
  // a edição de uma interface em andamento não deve ser descartada.
  const key = `${equipmentId}:${offset}:${revision}`
  const current = state.key === key
  const data = current ? state.data : null
  const items = data?.items ?? []
  const editingItem = items.find((item) => item.interface_id === editing)
  const reload = () => { setEditing(null); setSuccess(''); setRevision((n) => n + 1) }

  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      try {
        const result = await monitoringService.getInterfaces(equipmentId, { offset, limit: PAGE_SIZE })
        if (result?.equipment_id !== equipmentId || !Array.isArray(result.items) || !result.pagination) throw new Error('Resposta inválida.')
        if (active) setState({ key, data: result, error: '' })
      } catch (err) {
        if (active) setState({ key, data: null, error: configError(err) })
      }
    }, 0)
    return () => { active = false; clearTimeout(timer) }
  }, [equipmentId, offset, key])

  function saved(result) {
    setState((old) => old.key === key && old.data ? { ...old, data: { ...old.data, items: old.data.items.map((row) => row.interface_id === result.interface_id ? { ...row, classification: result.classification, alerts_enabled: result.alerts_enabled } : row) } } : old)
    setEditing(null)
    setSuccess(`Configuração de ${result.name} salva.`)
  }

  return <section className={configSection}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="flex items-center gap-3 text-lg font-semibold"><Network size={21} className="text-blue-400" />Classificação de interfaces</h3><p className="mt-2 text-xs text-slate-500">Gerencie a função das interfaces descobertas e a configuração de alertas.</p></div><button type="button" className={configButton} onClick={reload} disabled={Boolean(editing) || !current}><RefreshCw size={15} />Recarregar inventário</button></div>
    <p className="mb-4 text-xs leading-relaxed text-slate-500">WAN principal e secundária aparecem na aba Links WAN. A classificação é interna ao MikroTik Manager; não altera o roteamento, as interfaces ou o firewall no RouterOS. Alertas não enviam notificações Telegram nesta versão.</p>
    {revisionFromSettings > 0 && <p className="mb-3 text-xs text-slate-500">Se o monitoramento foi habilitado agora, recarregue o inventário após as próximas coletas.</p>}
    <ConfigMessage error={current ? state.error : ''} success={success} />
    {!current && <ConfigLoading />}
    {data && <><p className="mb-3 text-xs text-slate-500">Inventário consultado em {formatMonitoringDate(data.as_of)}. Alterações de configuração confirmadas localmente após salvar.</p><div className="overflow-x-auto rounded-lg border border-slate-800"><table className="w-full text-left"><thead className="bg-slate-950/60 text-xs text-slate-400"><tr>{['Interface', 'Classificação', 'Alertas', 'Ação'].map((name) => <th key={name} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{name}</th>)}</tr></thead><tbody>{items.map((item) => <tr key={item.interface_id} className="border-t border-slate-800"><td className="px-4 py-3"><p className="whitespace-nowrap text-sm font-semibold text-slate-100">{item.name}</p><p className="mt-1 text-xs text-slate-500">{item.type}{item.comment ? ` · ${item.comment}` : ''}</p></td><td className="whitespace-nowrap px-4 py-3 text-xs text-slate-300">{INTERFACE_CLASSIFICATIONS[item.classification] ?? item.classification}</td><td className="whitespace-nowrap px-4 py-3"><span className={`flex items-center gap-2 text-xs ${item.alerts_enabled ? 'text-blue-400' : 'text-slate-500'}`}>{item.alerts_enabled ? <Bell size={15} /> : <BellOff size={15} />}{item.alerts_enabled ? 'Habilitados' : 'Desabilitados'}</span></td><td className="px-4 py-3"><button type="button" className={configButton} disabled={Boolean(editing)} onClick={() => { setEditing(item.interface_id); setSuccess('') }} aria-label={`Editar ${item.name}`}><Pencil size={14} />Editar</button></td></tr>)}{items.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-sm text-slate-400">Nenhuma interface nesta página. Habilite a coleta e recarregue após a descoberta.</td></tr>}</tbody></table></div></>}
    {editingItem && <InterfaceEditor key={editingItem.interface_id} item={editingItem} equipmentId={equipmentId} onCancel={() => setEditing(null)} onSaved={saved} reload={reload} />}
    {(data || offset > 0) && <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500">{items.length} interfaces nesta página</span><div className="flex items-center gap-3"><button type="button" aria-label="Página anterior" className={configButton} disabled={!offset || Boolean(editing) || !current} onClick={() => { setSuccess(''); setOffset((n) => Math.max(0, n - PAGE_SIZE)) }}><ChevronLeft size={16} /></button><span className="text-xs text-slate-400">Página {offset / PAGE_SIZE + 1}</span><button type="button" aria-label="Próxima página" className={configButton} disabled={!data?.pagination.has_more || Boolean(editing) || offset + PAGE_SIZE > 10000} onClick={() => { setSuccess(''); setOffset((n) => n + PAGE_SIZE) }}><ChevronRight size={16} /></button></div></div>}
  </section>
}
export default MonitoringInterfaceConfiguration

/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Activity, Route, Globe, Network, Monitor, Shield, ChevronDown, RefreshCw, Play } from 'lucide-react'
import { DIAGNOSTICS } from '../../../../../shared/terminalDiagnostics.mjs'

const icons = { ping: Activity, trace: Route, dns: Globe, tcp: Network, interfaces: Monitor, routes: Route, wireguard: Shield }
const fieldClass = 'min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-blue-500'

export default function QuickDiagnostics({ visible, disabled, onRun }) {
  const [open, setOpen] = useState(false)
  const [equipments, setEquipments] = useState([])
  const [selected, setSelected] = useState('')
  const [manual, setManual] = useState('')
  const [port, setPort] = useState('8291')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [kind, setKind] = useState('ping')

  useEffect(() => {
    if (!open || !visible) return
    let cancelled = false
    setLoading(true)
    setError('')
    window.api.equipment.list().then(data => {
      if (cancelled) return
      if (!Array.isArray(data)) throw new Error('Resposta de equipamentos inválida.')
      setEquipments(data.map(item => ({ id: String(item.id), name: String(item.name), host: String(item.host) })))
    }).catch(() => {
      if (!cancelled) {
        setEquipments([])
        setError('Não foi possível carregar os equipamentos. Use um endereço manual ou tente atualizar.')
      }
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [open, visible, revision])

  const equipment = equipments.find(item => item.id === selected)
  const host = selected ? equipment?.host ?? '' : manual.trim()
  const spec = DIAGNOSTICS.find(item => item.id === kind)
  const portValid = /^\d{1,5}$/.test(port) && Number(port) >= 1 && Number(port) <= 65535
  const canRun = !disabled && (!spec.target || (Boolean(host) && (!selected || !loading))) && (!spec.port || portValid)

  function run() {
    if (!canRun) return
    const diagnostic = { kind }
    if (spec.target) diagnostic.host = host
    if (spec.port) diagnostic.port = Number(port)
    const suffix = spec.target ? ' · ' + (equipment?.name || host) : ' · Local'
    onRun(diagnostic, spec.label + suffix)
    setOpen(false)
  }
  const Icon = icons[kind]
  return (
    <div className="shrink-0 border-b border-slate-800 bg-slate-900/70">
      <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}
        className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/50">
        <span className="flex items-center gap-2"><Activity size={15} className="text-blue-400" /> Diagnósticos rápidos</span>
        <ChevronDown size={15} className={open ? 'rotate-180 transition' : 'transition'} />
      </button>
      {open && (
        <div className="space-y-2 px-4 pb-3">
          <div className="flex flex-wrap gap-2">
            {DIAGNOSTICS.map(item => {
              const ItemIcon = icons[item.id]
              return <button type="button" key={item.id} aria-pressed={kind === item.id} onClick={() => setKind(item.id)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition ${kind === item.id ? 'border-blue-500/50 bg-blue-600/15 text-blue-300' : 'border-slate-700 text-slate-400 hover:bg-slate-800'}`}>
                <ItemIcon size={14} /> {item.label}
              </button>
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {spec.target && (
              <>
                <select aria-label="Equipamento de destino" value={selected} onChange={event => setSelected(event.target.value)}
                  className={fieldClass + ' max-w-full flex-1 basis-44'}>
                  <option value="">Endereço manual</option>
                  {selected && !equipment && <option value={selected} disabled>Equipamento indisponível</option>}
                  {equipments.map(item => <option key={item.id} value={item.id}>{item.name} — {item.host}</option>)}
                </select>
                <button type="button" title="Atualizar equipamentos" aria-label="Atualizar equipamentos" disabled={loading}
                  onClick={() => setRevision(value => value + 1)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:bg-slate-800 disabled:opacity-40">
                  <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                </button>
                {!selected ? <input aria-label="IP ou nome DNS" maxLength={254} value={manual} onChange={event => setManual(event.target.value)}
                  placeholder="IP ou nome DNS" className={fieldClass + ' flex-1 basis-36'} /> :
                  <span className="max-w-full truncate font-mono text-xs text-slate-400">{host || 'Sem endereço'}</span>}
                {spec.port && <input aria-label="Porta TCP" inputMode="numeric" maxLength={5} value={port} onChange={event => setPort(event.target.value)} className={fieldClass + ' w-20'} />}
              </>
            )}
            <button type="button" onClick={run} disabled={!canRun}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs text-white hover:bg-blue-500 disabled:opacity-40">
              <Play size={14} /> Executar <Icon size={14} />
            </button>
          </div>
          {error && spec.target && <p className="text-xs text-amber-400">{error}</p>}
          <p className="text-xs text-slate-500">{disabled ? 'Limite de abas atingido. Encerre uma aba antes de executar.' :
            kind === 'wireguard' ? 'Consulta local. Pode exigir permissões do sistema; nenhuma elevação automática.' :
            kind === 'ping' ? 'Ping contínuo em uma nova aba. Ctrl+C interrompe.' :
            'Executa no computador local em uma nova aba; a saída permanece após o término.'}</p>
        </div>
      )}
    </div>
  )
}

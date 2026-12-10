/* eslint-disable react/prop-types */
import { useReducer, useState } from 'react'
import { TerminalIcon, Plus, Maximize2, Minimize2, Trash2, Eraser } from 'lucide-react'
import Header from '../../../shared/components/Header.jsx'
import TerminalEmulator from '../components/TerminalEmulator.jsx'
import TerminalTabs from '../components/TerminalTabs.jsx'
import QuickDiagnostics from '../components/QuickDiagnostics.jsx'
import SshConnectionPanel from '../components/SshConnectionPanel.jsx'
import MkmConsole from '../components/MkmConsole.jsx'
import { initialTerminalState, terminalReducer, tabLabel } from '../utils/terminalState.mjs'
import { MAX_TERMINAL_TABS } from '../../../../../shared/terminalLimits.mjs'

const labels = { starting: 'Iniciando', active: 'Sessão ativa', closed: 'Sessão encerrada', error: 'Erro na sessão' }
const actionClass = 'flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40'

export default function Terminal({ visible }) {
  const [state, dispatch] = useReducer(terminalReducer, undefined, initialTerminalState)
  const [expanded, setExpanded] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const active = state.tabs.find(tab => tab.id === state.activeId)
  const live = state.tabs.filter(tab => ['starting', 'active'].includes(tab.status.state)).length
  const maximize = expanded && visible
  const add = () => dispatch({ type: 'add', id: crypto.randomUUID() })
  const runDiagnostic = (diagnostic, name) => dispatch({ type: 'add', id: crypto.randomUUID(), diagnostic, name })
  const connectSsh = (ssh, name) => dispatch({ type: 'add', id: crypto.randomUUID(), ssh, name })
  const connectManagedSsh = (managedSsh, name) => dispatch({ type: 'add', id: crypto.randomUUID(), managedSsh, name })

  function openMkm() {
    const existing = state.tabs.find(tab => tab.mkm)
    if (existing) dispatch({ type: 'activate', id: existing.id })
    else dispatch({ type: 'add', id: crypto.randomUUID(), mkm: true, name: 'MKM CLI' })
  }

  function launchFromMkm(request) {
    if (state.tabs.length >= MAX_TERMINAL_TABS) throw new Error('Limite de abas atingido. Encerre uma aba.')
    if (request.ssh) connectSsh(request.ssh, request.name)
    else runDiagnostic(request.diagnostic, request.name)
  }

  function closeAll() {
    dispatch({ type: 'closeAll' })
    setConfirmClose(false)
  }

  return (
    <>
      <Header title="Terminal" description="Central de comandos e diagnóstico de rede." />
      <section className={`flex min-w-0 flex-col overflow-hidden border border-slate-800 bg-slate-950 ${maximize ? 'fixed inset-0 z-50' : 'h-[calc(100vh-230px)] min-h-[320px] rounded-xl'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
          <TerminalTabs tabs={state.tabs} activeId={state.activeId} dispatch={dispatch} />
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button type="button" onClick={add} disabled={state.tabs.length >= MAX_TERMINAL_TABS}
              title="Nova sessão local" className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40">
              <Plus size={16} /> Nova sessão
            </button>
            <button type="button" onClick={openMkm} disabled={state.tabs.length >= MAX_TERMINAL_TABS && !state.tabs.some(tab => tab.mkm)}
              title="Abrir MKM CLI" className={actionClass}><TerminalIcon size={15} /> MKM CLI</button>
            <button type="button" title="Limpar saída do terminal" aria-label="Limpar saída do terminal" disabled={!active}
              onClick={() => dispatch({ type: 'clear', id: active.id })} className={actionClass}><Eraser size={16} /></button>
            <button type="button" title={maximize ? 'Restaurar tamanho' : 'Maximizar terminal'} aria-label={maximize ? 'Restaurar tamanho' : 'Maximizar terminal'}
              onClick={() => setExpanded(value => !value)} className={actionClass}>{maximize ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
            <button type="button" title="Encerrar todas as sessões" aria-label="Encerrar todas as sessões" disabled={!state.tabs.length}
              onClick={() => setConfirmClose(value => !value)} className={actionClass}><Trash2 size={16} /></button>
          </div>
        </div>
        <QuickDiagnostics visible={visible} disabled={state.tabs.length >= MAX_TERMINAL_TABS} onRun={runDiagnostic} />
        <SshConnectionPanel visible={visible} disabled={state.tabs.length >= MAX_TERMINAL_TABS} onConnect={connectSsh} onManagedConnect={connectManagedSsh} />
        {active?.status.command && <div className="truncate border-b border-slate-800 px-4 py-1.5 font-mono text-xs text-slate-400" title={active.status.command}>$ {active.status.command}</div>}
        {confirmClose && state.tabs.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3 text-xs text-slate-300">
            <span>Encerrar todas as sessões e descartar suas saídas?</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmClose(false)} className={actionClass}>Cancelar</button>
              <button type="button" onClick={closeAll} className="rounded-lg bg-red-600 px-3 py-2 text-white hover:bg-red-500">Encerrar todas</button>
            </div>
          </div>
        )}
        <div className="relative min-h-0 flex-1 p-3">
          {state.tabs.map(tab => (
            <div key={tab.id} hidden={tab.id !== state.activeId} className="h-full min-h-0 min-w-0">
              {tab.mkm ? <MkmConsole visible={visible && tab.id === state.activeId} clearVersion={tab.clearVersion}
                onLaunch={launchFromMkm} onClose={() => dispatch({ type: 'close', id: tab.id })} /> :
                <TerminalEmulator visible={visible && tab.id === state.activeId} clearVersion={tab.clearVersion} diagnostic={tab.diagnostic} ssh={tab.ssh} managedSsh={tab.managedSsh}
                  onStatus={status => dispatch({ type: 'status', id: tab.id, status })} />}
            </div>
          ))}
          {!active && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-slate-400">
              <TerminalIcon size={40} className="text-slate-600" />
              <p className="text-sm">Abra um terminal no seu computador.</p>
              <p className="max-w-sm text-xs text-slate-500">As sessões permanecem abertas ao navegar. Elas são encerradas no logout ou ao fechar a aplicação.</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 py-2 text-xs text-slate-400">
          <span className="flex items-center gap-2">
            <span className={live ? 'h-2 w-2 rounded-full bg-emerald-500' : 'h-2 w-2 rounded-full bg-slate-500'} />
            {live} {live === 1 ? 'sessão em execução' : 'sessões em execução'} · {state.tabs.length}/{MAX_TERMINAL_TABS} abas
          </span>
          <span>{active ? tabLabel(active) + ' · ' + ((active.ssh || active.managedSsh) && active.status.state === 'active' ? 'Cliente SSH ativo' : labels[active.status.state]) + ' · ' : ''}{active?.mkm ? 'MKM CLI' : active?.managedSsh ? 'SSH via gateway' : active?.ssh ? 'SSH remoto' : active?.diagnostic ? 'Diagnóstico local' : 'Local'} · UTF-8</span>
        </div>
      </section>
    </>
  )
}

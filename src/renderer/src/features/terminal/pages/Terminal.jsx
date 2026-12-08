import { useState } from 'react'
import { TerminalIcon, RotateCw, Square, Play } from 'lucide-react'
import Header from '../../../shared/components/Header.jsx'
import TerminalEmulator from '../components/TerminalEmulator.jsx'

const labels = { idle: 'Não iniciado', starting: 'Iniciando', active: 'Sessão ativa', closed: 'Sessão encerrada', error: 'Erro na sessão' }

export default function Terminal() {
  const [session, setSession] = useState(null)
  const [status, setStatus] = useState({ state: 'idle' })

  function start() {
    setStatus({ state: 'starting' })
    setSession(crypto.randomUUID())
  }

  function stop() {
    setSession(null)
    setStatus({ state: 'closed' })
  }

  return (
    <>
      <Header title="Terminal" description="Central de comandos e diagnóstico de rede." />
      <section className="flex h-[calc(100vh-230px)] min-h-[320px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
            <TerminalIcon size={18} className="text-blue-400" />
            Terminal local {status.shell && <span className="text-slate-500">· {status.shell}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={start} disabled={status.state === 'starting' || status.state === 'active'}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40">
              {session ? <RotateCw size={15} /> : <Play size={15} />}
              {session ? 'Nova sessão' : 'Iniciar'}
            </button>
            <button type="button" onClick={stop} disabled={!session}
              className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40">
              <Square size={14} /> Encerrar
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 p-3">
          {session ? <TerminalEmulator key={session} onStatus={setStatus} /> : (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-slate-400">
              <TerminalIcon size={40} className="text-slate-600" />
              <p className="text-sm">Abra um terminal no seu computador.</p>
              <p className="max-w-sm text-xs text-slate-500">Os comandos usam as permissões do usuário local. Ao sair desta página, a sessão é encerrada.</p>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2 text-xs text-slate-400">
          <span className="flex items-center gap-2">
            <span className={status.state === 'active' ? 'h-2 w-2 rounded-full bg-emerald-500' : 'h-2 w-2 rounded-full bg-slate-500'} />
            {labels[status.state]}
          </span>
          <span>Local · UTF-8</span>
        </div>
      </section>
    </>
  )
}

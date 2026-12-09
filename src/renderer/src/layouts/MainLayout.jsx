/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react'
import { Outlet, useMatch } from 'react-router-dom'
import Terminal from '../features/terminal/pages/Terminal.jsx'
import Sidebar from './Sidebar.jsx'

function MainLayout({ onLogout }) {
  const terminalVisible = Boolean(useMatch('/terminal'))
  const [environment, setEnvironment] = useState(null)
  useEffect(() => { let active = true; window.api.provisioning.environment().then(v => { if (active) setEnvironment(v) }).catch(() => { if(active) setEnvironment('unavailable') }); return () => { active = false } }, [])
  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar onLogout={onLogout} />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-8">
        {environment === 'lab' && <div role="status" className="mb-5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs font-medium text-amber-300">LABORATÓRIO · Banco e sessão separados da produção</div>}
        <Outlet />
        {/* Mantém os emuladores e PTYs montados enquanto a sessão da aplicação estiver ativa. */}
        <div hidden={!terminalVisible}>
          <Terminal visible={terminalVisible} />
        </div>

        <footer className="mt-8 flex items-center justify-between text-xs text-slate-600">
          <span>MikroTik Manager © 2026</span>

          <span className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Aplicação em execução
          </span>
        </footer>
      </main>
    </div>
  )
}

export default MainLayout

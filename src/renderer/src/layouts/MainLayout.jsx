/* eslint-disable react/prop-types */
import { Outlet, useMatch } from 'react-router-dom'
import Terminal from '../features/terminal/pages/Terminal.jsx'
import Sidebar from './Sidebar.jsx'

function MainLayout({ onLogout }) {
  const terminalVisible = Boolean(useMatch('/terminal'))
  return (
    <div className="flex h-screen overflow-hidden bg-slate-950 text-slate-100">
      <Sidebar onLogout={onLogout} />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto p-8">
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

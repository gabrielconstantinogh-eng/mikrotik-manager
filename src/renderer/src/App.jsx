import { useCallback, useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'

import MainLayout from './layouts/MainLayout'
import Dashboard from './features/dashboard/pages/Dashboard.jsx'
import Equipamentos from './features/equipments/pages/Equipamentos.jsx'
import PlaceholderPage from './shared/pages/PlaceholderPage.jsx'
import Conexoes from './features/connectivity/pages/Conexoes.jsx'
import Monitoramento from './features/monitoring/pages/Monitoramento.jsx'
import MonitoramentoDetalhes from './features/monitoring/pages/MonitoramentoDetalhes.jsx'
import CentralIncidentes from './features/monitoring/incidents/CentralIncidentes.jsx'
import Login from './features/auth/pages/Login.jsx'
import Notificacoes from './features/notifications/pages/Notificacoes.jsx'
import MinhaVps from './features/vps/pages/MinhaVps.jsx'

// eslint-disable-next-line react/prop-types
function LoadingScreen({ error, onRetry }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 text-slate-100">
      <div className="w-full max-w-sm text-center">
        {error ? (
          <>
            <h1 className="text-lg font-semibold">Não foi possível validar sua sessão</h1>

            <p className="mt-3 text-sm text-slate-400">
              Verifique sua conexão com a internet e tente novamente.
            </p>

            <button
              onClick={onRetry}
              className="mt-6 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold transition hover:bg-blue-500"
            >
              Tentar novamente
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-blue-500" />

            <p className="text-sm text-slate-400">Verificando autenticação...</p>
          </>
        )}
      </div>
    </main>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [notificationLab, setNotificationLab] = useState(false)
  const [authStatus, setAuthStatus] = useState('loading')

  const restoreAuthentication = useCallback(async () => {
    setAuthStatus('loading')

    try {
      const lab = await window.api.notifications.enrollmentAvailable()
      setNotificationLab(lab === true)
      const session = await window.api.auth.restore()

      setUser(session?.user || null)
      setAuthStatus(session?.user ? 'authenticated' : 'unauthenticated')
    } catch (error) {
      console.error('Erro ao restaurar sessão:', error)
      setAuthStatus('error')
    }
  }, [])

  useEffect(() => {
    restoreAuthentication()
  }, [restoreAuthentication])

  async function handleLogin(credentials) {
    const result = await window.api.auth.login(credentials)

    setUser(result.user)
    setAuthStatus('authenticated')
  }

  async function handleLogout() {
    try {
      await window.api.auth.logout()
    } catch (error) {
      console.error('Erro ao encerrar sessão:', error)
    } finally {
      setUser(null)
      setAuthStatus('unauthenticated')
    }
  }

  if (authStatus === 'loading' || authStatus === 'error') {
    return <LoadingScreen error={authStatus === 'error'} onRetry={restoreAuthentication} />
  }

  return (
    <HashRouter>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <Login onLogin={handleLogin} />}
        />

        <Route
          path="/"
          element={user ? <MainLayout onLogout={handleLogout} /> : <Navigate to="/login" replace />}
        >
          <Route index element={notificationLab ? <Navigate to="/notificacoes" replace /> : <Dashboard />} />

          <Route path="equipamentos" element={<Equipamentos />} />

          <Route path="conexoes" element={<Conexoes />} />

          <Route path="vps" element={<MinhaVps />} />

          <Route path="notificacoes" element={<Notificacoes />} />

          <Route path="terminal" element={<></>} />

          <Route path="monitoramento/incidentes" element={<CentralIncidentes />} />

          <Route path="monitoramento" element={<Monitoramento />} />

          <Route
  path="monitoramento/:id"
  element={<MonitoramentoDetalhes />}
/>

          <Route
            path="configuracoes"
            element={
              <PlaceholderPage
                title="Configurações"
                description="Personalize o MikroTik Manager."
              />
            }
          />
        </Route>

        <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
      </Routes>
    </HashRouter>
  )
}

export default App


import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Router, Wifi, WifiOff, BellRing, RefreshCw, Activity, ChevronRight } from 'lucide-react'
import Header from '../../../shared/components/Header.jsx'
import StatCard from '../../../shared/components/StatCard.jsx'
import { DashboardInfrastructure, DashboardAttention } from '../components/DashboardInfrastructure.jsx'
import DashboardIncidents from '../components/DashboardIncidents.jsx'
import { useDashboardMonitoring } from '../hooks/useDashboardMonitoring.js'

function Dashboard() {
  const [offset, setOffset] = useState(0)
  const { overview, open, recent, refresh, refreshing } = useDashboardMonitoring(offset)
  const summary = overview.data?.summary
  const events = open.data?.summary
  const shortcuts = [
    { label: 'Equipamentos', to: '/equipamentos', icon: Router },
    { label: 'Monitoramento', to: '/monitoramento', icon: Activity },
    { label: 'Central de incidentes', to: '/monitoramento/incidentes', icon: BellRing }
  ]
  return <>
    <Header title="Dashboard" description="Visão operacional da sua infraestrutura de rede." />
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-semibold text-slate-200">Infraestrutura em acompanhamento</p><p className="mt-1 text-xs text-slate-500">Dados da VPS · Consultas a cada 30 segundos após a resposta</p></div>
      <button type="button" onClick={refresh} className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-500 hover:text-blue-400"><RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />{refreshing ? 'Atualizando...' : 'Atualizar agora'}</button>
    </div>
    {(overview.error || open.error || recent.error) && <p role="alert" className="mb-5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-400">Uma ou mais consultas falharam. Os indicadores afetados foram ocultados; as demais consultas continuam independentes.</p>}
    <section className="mb-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard title="Equipamentos" value={summary?.total ?? '—'} description="Total cadastrado" icon={Router} iconColor="text-blue-400" />
      <StatCard title="Online" value={summary?.online ?? '—'} description="Monitoramento operacional" icon={Wifi} iconColor="text-emerald-400" />
      <StatCard title="Offline" value={summary?.offline ?? '—'} description="Inacessíveis pelo monitoramento" icon={WifiOff} iconColor="text-red-400" />
      <StatCard title="Incidentes ativos" value={events?.open ?? '—'} description={events ? `${events.critical_open} críticos em aberto` : 'Consulta indisponível ou pendente'} icon={BellRing} iconColor="text-amber-400" />
    </section>
    <section aria-label="Atalhos" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {shortcuts.map(({ label, to, icon: Icon }) => <Link key={to} to={to} className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-300 transition hover:border-blue-500 hover:text-blue-400"><Icon size={18} className="text-blue-400" /><span className="flex-1">{label}</span><ChevronRight size={15} className="text-slate-500" /></Link>)}
    </section>
    <div className="mb-6 grid grid-cols-1 items-start gap-5 xl:grid-cols-2"><DashboardInfrastructure overview={overview} /><DashboardAttention overview={overview} offset={offset} onOffsetChange={setOffset} /></div>
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2"><DashboardIncidents query={open} activeOnly /><DashboardIncidents query={recent} /></div>
    <p className="mt-6 text-xs leading-relaxed text-slate-500">Os painéis são consultados separadamente e podem apresentar horários distintos. Estados desabilitados e não configurados não são classificados como offline. O Dashboard não altera configurações nem realiza coletas diretamente nos MikroTiks.</p>
  </>
}
export default Dashboard

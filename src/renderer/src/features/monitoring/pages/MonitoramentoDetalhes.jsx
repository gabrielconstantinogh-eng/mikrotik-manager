import { ChartNoAxesCombined as HistoryChartIcon } from 'lucide-react'
import MonitoringHistoryPanel from '../history/MonitoringHistoryPanel.jsx'
import { Settings as MonitoringSettingsIcon } from 'lucide-react'
import MonitoringSettingsPanel from '../configuration/MonitoringSettingsPanel.jsx'
import { Link, useParams } from 'react-router-dom'
import { useState } from 'react'
import {
  ArrowLeft,
  Router,
  Star,
  Cpu,
  MemoryStick,
  HardDrive,
  Clock3,
  RefreshCw,
  AlertTriangle,
  Server,
  Activity,
  LayoutDashboard,
  Network,
  Globe,
  Shield
} from 'lucide-react'

import Header from '../../../shared/components/Header.jsx'
import { Link as IncidentCenterLink } from 'react-router-dom'
import { BellRing as IncidentCenterIcon } from 'lucide-react'
import MonitoringStatusBadge from '../shared/components/MonitoringStatusBadge.jsx'
import MonitoringResourceCard from '../resources/MonitoringResourceCard.jsx'
import { useMonitoringEquipment } from '../resources/useMonitoringEquipment.js'
import MonitoringInterfacesPanel from '../interfaces/MonitoringInterfacesPanel.jsx'
import MonitoringWanPanel from '../wan/MonitoringWanPanel.jsx'
import MonitoringWireGuardPanel from '../wireguard/MonitoringWireGuardPanel.jsx'

function formatDate(value) {
  if (!value) return 'Sem registro'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? 'Sem registro'
    : date.toLocaleString('pt-BR')
}

function formatBytes(value) {
  if (!Number.isFinite(value) || value < 0) return '—'

  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']

  let size = value
  let unit = 0

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit++
  }

  return `${size.toLocaleString('pt-BR', {
    maximumFractionDigits: 2
  })} ${units[unit]}`
}

function formatPercentage(value) {
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) return null

  return `${value.toLocaleString('pt-BR', {
    maximumFractionDigits: 2
  })}%`
}

function formatUptime(value) {
  if (!Number.isFinite(value) || value < 0) {
    return null
  }

  const seconds = Math.floor(value)

  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)

  if (seconds < 60) return `${seconds}s`

  return [
    days > 0 ? `${days}d` : '',
    hours > 0 ? `${hours}h` : '',
    `${minutes}m`
  ].filter(Boolean).join(' ')
}

function MonitoramentoDetalhes() {
  const { id } = useParams()

  const [activeTab, setActiveTab] = useState('overview')

  const tabs = [
    {
      id: 'overview',
      label: 'Visão geral',
      icon: LayoutDashboard
    },
    {
      id: 'interfaces',
      label: 'Interfaces',
      icon: Network
    },
    {
      id: 'wan',
      label: 'Links WAN',
      icon: Globe
    },
    {
      id: 'wireguard',
      label: 'WireGuard',
      icon: Shield
    },
    { id: 'history', label: 'Histórico', icon: HistoryChartIcon },
    { id: 'settings', label: 'Configurações', icon: MonitoringSettingsIcon }
  ]

  const {
    data: equipment,
    loading,
    refreshing,
    error,
    refresh
  } = useMonitoringEquipment(id)

  const lifecycleReadOnly = ['archived','isolating','unknown'].includes(equipment?.lifecycle_status)
  const resources = new Map(
    (equipment?.resources ?? []).map((metric) => [
      metric.metric_type,
      metric
    ])
  )

  function getMetric(name) {
    const metric = resources.get(name)

    if (
      equipment?.status !== 'online' ||
      metric?.fresh !== true ||
      !Number.isFinite(metric.value)
    ) {
      return null
    }

    return metric
  }

  function getCapacityDescription(usedName, totalName) {
    const used = getMetric(usedName)
    const total = getMetric(totalName)

    if (
      !used ||
      !total ||
      !used.collected_at ||
      used.collected_at !== total.collected_at
    ) {
      return 'Dados de capacidade indisponíveis'
    }

    return `${formatBytes(used.value)} de ${formatBytes(total.value)}`
  }

  const cpu = getMetric('cpu_load')
  const memory = getMetric('memory_usage')
  const disk = getMetric('disk_usage')
  const uptime = getMetric('uptime')

  const information = equipment
    ? [
        {
          label: 'Origem da coleta',
          value: 'VPS'
        },
        {
          label: 'Monitoramento',
          value: !equipment.configured
            ? 'Não configurado'
            : equipment.enabled
              ? 'Habilitado'
              : 'Desabilitado'
        },
        {
          label: 'Intervalo de recursos',
          value: equipment.resource_interval_seconds != null
            ? `${equipment.resource_interval_seconds} segundos`
            : '—'
        },
        {
          label: 'Intervalo de interfaces',
          value: equipment.interface_interval_seconds != null
            ? `${equipment.interface_interval_seconds} segundos`
            : '—'
        },
        {
          label: 'Intervalo WAN',
          value: equipment.link_interval_seconds != null
            ? `${equipment.link_interval_seconds} segundos`
            : '—'
        },
        {
          label: 'Intervalo WireGuard',
          value: equipment.wireguard_interval_seconds != null
            ? `${equipment.wireguard_interval_seconds} segundos`
            : '—'
        },
        {
          label: 'Última verificação',
          value: formatDate(equipment.last_check_at)
        },
        {
          label: 'Último sucesso',
          value: formatDate(equipment.last_success_at)
        }
      ]
    : []

  if (equipment && lifecycleReadOnly) return <>
    <Header title="Histórico do equipamento" description="Consulta de dados históricos; nenhuma coleta ou configuração ativa." />
    <div className="mb-6 flex flex-wrap gap-4 text-sm"><Link to="/equipamentos" className="text-blue-400">Voltar aos equipamentos</Link><IncidentCenterLink to={`/monitoramento/incidentes?equipment_id=${encodeURIComponent(id)}`} className="text-blue-400">Incidentes históricos</IncidentCenterLink></div>
    <section className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="text-lg font-semibold">{equipment.name}</h2><p className="mt-2 text-sm text-slate-400">{equipment.host} · Cadastro #{equipment.equipment_id}</p><p className="mt-2 text-sm text-amber-400">{equipment.lifecycle_status==='archived'?'Arquivado':equipment.lifecycle_status==='isolating'?'Isolamento solicitado':'Estado não confirmado'} · somente consulta</p>{error&&<p role="alert" className="mt-2 text-xs text-amber-300">{error}</p>}</section>
    <MonitoringHistoryPanel key={id} equipmentId={id} equipment={equipment} anchorAt={equipment.last_success_at ?? equipment.as_of}/>
  </>
  return (
    <>
      <Header
        title="Monitoramento"
        description="Acompanhe a saúde e os recursos do equipamento."
      />
      <div className="mb-5 flex justify-end">
        <IncidentCenterLink to={`/monitoramento/incidentes?equipment_id=${encodeURIComponent(id)}`} className="inline-flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-600/10 px-4 py-2.5 text-xs font-medium text-blue-400 transition hover:bg-blue-600/20">
          <IncidentCenterIcon size={16} />Incidentes deste equipamento
        </IncidentCenterLink>
      </div>


      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/monitoramento"
          className="flex items-center gap-2 text-sm text-slate-400 transition hover:text-blue-400"
        >
          <ArrowLeft size={17} />
          Voltar ao monitoramento
        </Link>

        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs text-slate-300 transition hover:border-blue-500 hover:text-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={refreshing ? 'animate-spin' : ''}
          />

          {refreshing ? 'Atualizando...' : 'Atualizar agora'}
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">
          <AlertTriangle size={20} className="shrink-0" />

          <div>
            <p>{error}</p>

            {equipment && (
              <p className="mt-1 text-xs">
                Exibindo a última consulta bem-sucedida.
                Os dados podem estar desatualizados.
              </p>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
          <RefreshCw
            size={28}
            className="mx-auto mb-4 animate-spin text-blue-400"
          />

          <p className="text-sm text-slate-400">
            Carregando informações do equipamento...
          </p>
        </div>
      )}

      {equipment && (
        <>
          {/* Identificação do equipamento */}

          <section className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex min-w-0 items-center gap-4">
                <div className="rounded-xl bg-blue-600/10 p-4 text-blue-400">
                  <Router size={30} />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="wrap-break-word text-2xl font-bold">
                      {equipment.name}
                    </h2>

                    {equipment.favorite && (
                      <Star
                        size={17}
                        className="shrink-0 fill-amber-400 text-amber-400"
                      />
                    )}
                  </div>

                  <p className="mt-1 text-sm text-slate-400">
                    {equipment.host}
                  </p>

                  {equipment.description && (
                    <p className="mt-2 text-xs text-slate-500">
                      {equipment.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end gap-2">
                <MonitoringStatusBadge
                  status={equipment.status}
                />

                {error && (
                  <span className="text-xs text-amber-400">
                    Último estado conhecido
                  </span>
                )}

                <span className="text-xs text-slate-500">
                  ID #{equipment.equipment_id}
                </span>
              </div>
            </div>
          </section>

                
{/* Navegação interna do equipamento */}

<nav
  aria-label="Seções do equipamento"
  className="mb-8 flex gap-2 overflow-x-auto border-b border-slate-800"
>
  {tabs.map((tab) => {
    const Icon = tab.icon
    const selected = activeTab === tab.id

    return (
      <button
        key={tab.id}
        type="button"
        aria-pressed={selected}
        onClick={() => setActiveTab(tab.id)}
        className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${
          selected
            ? 'border-blue-500 text-blue-400'
            : 'border-transparent text-slate-500 hover:text-slate-200'
        }`}
      >
        <Icon size={17} />

        {tab.label}
      </button>
    )
  })}
</nav>

{activeTab === 'interfaces' && (
  <MonitoringInterfacesPanel
    key={id}
    equipmentId={id}
  />
)}

{activeTab === 'wan' && (
  <MonitoringWanPanel
    key={id}
    equipmentId={id}
  />
)}

{activeTab === 'wireguard' && (
  <MonitoringWireGuardPanel
    key={id}
    equipmentId={id}
  />
)}
    {activeTab === 'history' && (
            <MonitoringHistoryPanel key={id} equipmentId={id} equipment={equipment} />
          )}

          {activeTab === 'settings' && (
            <MonitoringSettingsPanel key={id} equipmentId={id} onSaved={refresh} />
          )}

          {activeTab === 'overview' && (
  <>

          {/* Indicadores de recursos */}

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Activity size={19} className="text-blue-400" />

              <h3 className="font-semibold">
                Recursos do sistema
              </h3>
            </div>

            <span className="text-xs text-slate-500">
              Última consulta: {formatDate(equipment.as_of)}
            </span>
          </div>

          {equipment.status !== 'online' && (
            <p className="mb-4 text-xs text-amber-400">
              Não existem métricas atuais confiáveis enquanto
              o monitoramento estiver indisponível.
            </p>
          )}

          <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <MonitoringResourceCard
              title="CPU"
              value={formatPercentage(cpu?.value)}
              percentage={cpu?.value}
              description="Utilização do processador"
              icon={Cpu}
              color="blue"
              collectedAt={cpu?.collected_at}
            />

            <MonitoringResourceCard
              title="Memória RAM"
              value={formatPercentage(memory?.value)}
              percentage={memory?.value}
              description={getCapacityDescription(
                'memory_used',
                'memory_total'
              )}
              icon={MemoryStick}
              color="violet"
              collectedAt={memory?.collected_at}
            />

            <MonitoringResourceCard
              title="Armazenamento"
              value={formatPercentage(disk?.value)}
              percentage={disk?.value}
              description={getCapacityDescription(
                'disk_used',
                'disk_total'
              )}
              icon={HardDrive}
              color="blue"
              collectedAt={disk?.collected_at}
            />

            <MonitoringResourceCard
              title="Uptime"
              value={formatUptime(uptime?.value)}
              description="Tempo em funcionamento na última coleta"
              icon={Clock3}
              color="emerald"
              collectedAt={uptime?.collected_at}
            />
          </section>

          {/* Informações de monitoramento */}

          <section className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="mb-6 flex items-center gap-3">
              <Server size={20} className="text-blue-400" />

              <h3 className="font-semibold">
                Informações de monitoramento
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-5 lg:grid-cols-2">
              {information.map((item) => (
                <div
                  key={item.label}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3"
                >
                  <span className="text-xs text-slate-400">
                    {item.label}
                  </span>

                  <span className="text-sm font-medium text-slate-200">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
          </>
        )}
        </>
      )}
    </>
  )
}

export default MonitoramentoDetalhes
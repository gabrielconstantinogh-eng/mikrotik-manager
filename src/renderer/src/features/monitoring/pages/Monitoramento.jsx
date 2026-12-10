import { useMemo, useState } from 'react'

import {
  Router,
  Wifi,
  WifiOff,
  CircleHelp,
  RefreshCw,
  Search,
  Clock3,
  AlertTriangle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

import Header from '../../../shared/components/Header.jsx'
import { Link as IncidentCenterLink } from 'react-router-dom'
import { BellRing as IncidentCenterIcon } from 'lucide-react'
import StatCard from '../../../shared/components/StatCard.jsx'
import MonitoringEquipmentCard from '../overview/MonitoringEquipmentCard.jsx'
import { useMonitoringOverview } from '../overview/useMonitoringOverview.js'

const PAGE_SIZE = 50

function Monitoramento() {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)

  const {
    data,
    loading,
    refreshing,
    error,
    refresh
  } = useMonitoringOverview(offset, PAGE_SIZE)

  const summary = data?.summary

  const otherCount = summary
    ? summary.total - summary.online - summary.offline
    : '—'

  const filteredEquipments = useMemo(() => {
    const equipments = data?.items ?? []
    const term = search.trim().toLowerCase()

    if (!term) return equipments

    return equipments.filter((equipment) =>
      [
        equipment.name,
        equipment.host,
        equipment.description
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [data, search])

  const lastUpdate = data?.as_of
    ? new Date(data.as_of).toLocaleTimeString('pt-BR')
    : 'Aguardando atualização'

  return (
    <>
      <Header
        title="Monitoramento"
        description="Acompanhe a disponibilidade e a saúde da sua infraestrutura."
      />
      <div className="mb-5 flex justify-end">
        <IncidentCenterLink to="/monitoramento/incidentes" className="inline-flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-600/10 px-4 py-2.5 text-xs font-medium text-blue-400 transition hover:bg-blue-600/20">
          <IncidentCenterIcon size={16} />Central de incidentes
        </IncidentCenterLink>
      </div>


      {/* Indicadores gerais */}

      <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Equipamentos"
          value={summary?.total ?? '—'}
          description="Total de equipamentos cadastrados"
          icon={Router}
          iconColor="text-blue-400"
        />

        <StatCard
          title="Online"
          value={summary?.online ?? '—'}
          description="Monitoramento operacional"
          icon={Wifi}
          iconColor="text-emerald-400"
        />

        <StatCard
          title="Offline"
          value={summary?.offline ?? '—'}
          description="Inacessíveis pelo monitoramento"
          icon={WifiOff}
          iconColor="text-red-400"
        />

        <StatCard
          title="Outros estados"
          value={otherCount}
          description="Erros, desconhecidos ou desabilitados"
          icon={CircleHelp}
          iconColor="text-amber-400"
        />
      </section>

      {/* Mensagem de erro */}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">
          <AlertTriangle size={20} className="shrink-0" />

          <div>
            <p className="font-medium">{error}</p>

            {data && (
              <p className="mt-1 text-xs">
                Os dados exibidos pertencem à última consulta bem-sucedida
                e podem estar desatualizados.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Listagem */}

      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold">
              Equipamentos monitorados
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Dados coletados pela VPS e atualizados a cada 30 segundos
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-blue-500 hover:text-blue-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={refreshing ? 'animate-spin' : ''}
            />

            {refreshing ? 'Atualizando...' : 'Atualizar agora'}
          </button>
        </div>

        {/* Pesquisa e última atualização */}

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar nesta página..."
              aria-label="Buscar equipamento nesta página"
              className="w-full rounded-lg border border-slate-800 bg-slate-900 py-3 pl-10 pr-4 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Clock3 size={15} />
            Última consulta: {lastUpdate}
          </div>
        </div>

        {/* Estados de carregamento, vazio e erro */}

        {loading && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
            <RefreshCw
              size={26}
              className="mx-auto mb-4 animate-spin text-blue-400"
            />

            <p className="text-sm text-slate-400">
              Consultando a infraestrutura...
            </p>
          </div>
        )}

        {!data && error && !loading && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
            <p className="text-sm text-slate-400">
              Os dados de monitoramento estão indisponíveis.
            </p>
          </div>
        )}

        {data && filteredEquipments.length === 0 && (
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
            <Router size={32} className="mx-auto mb-4 text-slate-600" />

            <h3 className="font-medium text-slate-300">
              Nenhum equipamento encontrado
            </h3>

            <p className="mt-2 text-xs text-slate-500">
              {search
                ? 'Tente pesquisar por outro nome ou endereço IP.'
                : 'Nenhum equipamento disponível nesta página.'}
            </p>
          </div>
        )}

        {/* Cards */}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 2xl:grid-cols-3">
          {filteredEquipments.map((equipment) => (
            <MonitoringEquipmentCard
              key={equipment.equipment_id}
              equipment={equipment}
            />
          ))}
        </div>

        {/* Paginação */}

        {data && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {filteredEquipments.length} exibidos · {summary.total} cadastrados
            </span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Página anterior"
                disabled={offset === 0 || refreshing}
                onClick={() =>
                  setOffset((current) =>
                    Math.max(0, current - PAGE_SIZE)
                  )
                }
                className="rounded-lg border border-slate-800 p-2 text-slate-400 transition hover:text-white disabled:opacity-30"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="text-xs text-slate-400">
                Página {Math.floor(offset / PAGE_SIZE) + 1}
              </span>

              <button
                type="button"
                aria-label="Próxima página"
                disabled={
                  !data.pagination.has_more ||
                  refreshing ||
                  offset + PAGE_SIZE > 10000
                }
                onClick={() =>
                  setOffset((current) => current + PAGE_SIZE)
                }
                className="rounded-lg border border-slate-800 p-2 text-slate-400 transition hover:text-white disabled:opacity-30"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}

export default Monitoramento
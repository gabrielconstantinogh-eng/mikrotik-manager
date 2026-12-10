/* eslint-disable react/prop-types */
import { useMemo, useState } from 'react'

import {
  Network,
  ArrowUpCircle,
  ArrowDownCircle,
  ArrowDown,
  ArrowUp,
  RefreshCw,
  Search,
  Clock3,
  AlertTriangle,
  Shield,
  Cable,
  Bell,
  BellOff,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

import StatCard from '../../../shared/components/StatCard.jsx'
import InterfaceStatusBadge from '../shared/components/InterfaceStatusBadge.jsx'

import { useMonitoringInterfaces } from './useMonitoringInterfaces.js'

import {
  formatCounter,
  formatByteCounter,
  formatMonitoringDate,
  INTERFACE_CLASSIFICATIONS
} from '../shared/utils/monitoringFormatters.js'

const PAGE_SIZE = 50

function InterfaceRow({ item, stale }) {
  const Icon =
    item.type === 'wg'
      ? Shield
      : item.type === 'bridge'
        ? Network
        : Cable

  const classification =
    INTERFACE_CLASSIFICATIONS[item.classification] ??
    'Não classificada'

  const isWan =
    item.classification === 'wan_primary' ||
    item.classification === 'wan_secondary'

  const available = item.fresh === true && !stale

  const rxErrors = available ? formatCounter(item.rx_errors) : '—'
  const txErrors = available ? formatCounter(item.tx_errors) : '—'

  const rxHasErrors = available &&
    typeof item.rx_errors === 'string' &&
    /^\d+$/.test(item.rx_errors) &&
    BigInt(item.rx_errors) > 0n

  const txHasErrors = available &&
    typeof item.tx_errors === 'string' &&
    /^\d+$/.test(item.tx_errors) &&
    BigInt(item.tx_errors) > 0n

  return (
    <tr className="border-b border-slate-800 transition last:border-b-0 hover:bg-slate-800/30">
      {/* Identificação */}

      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-600/10 p-2.5 text-blue-400">
            <Icon size={18} />
          </div>

          <div>
            <p className="whitespace-nowrap text-sm font-semibold text-slate-100">
              {item.name}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {item.type || 'Tipo desconhecido'}
            </p>

            {item.comment && (
              <p
                title={item.comment}
                className="mt-1 max-w-40 truncate text-xs text-slate-400"
              >
                {item.comment}
              </p>
            )}
          </div>
        </div>
      </td>

      {/* Classificação */}

      <td className="whitespace-nowrap px-5 py-4">
        <span
          className={`text-xs font-medium ${
            isWan ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          {classification}
        </span>
      </td>

      {/* Estado */}

      <td className="px-5 py-4">
        <InterfaceStatusBadge
          status={available ? item.operational_status : 'unknown'}
        />
      </td>

      {/* RX acumulado */}

      <td className="whitespace-nowrap px-5 py-4">
        <div
          title={available ? `${formatCounter(item.rx_bytes)} bytes` : ''}
          className="flex items-center gap-1.5 text-sm text-emerald-400"
        >
          <ArrowDown size={14} />
          {available ? formatByteCounter(item.rx_bytes) : '—'}
        </div>
      </td>

      {/* TX acumulado */}

      <td className="whitespace-nowrap px-5 py-4">
        <div
          title={available ? `${formatCounter(item.tx_bytes)} bytes` : ''}
          className="flex items-center gap-1.5 text-sm text-blue-400"
        >
          <ArrowUp size={14} />
          {available ? formatByteCounter(item.tx_bytes) : '—'}
        </div>
      </td>

      {/* Contadores de erros */}

      <td className="whitespace-nowrap px-5 py-4 text-xs">
        <p className={rxHasErrors ? 'text-amber-400' : 'text-slate-400'}>
          RX: {rxErrors}
        </p>

        <p className={`mt-1 ${txHasErrors ? 'text-amber-400' : 'text-slate-400'}`}>
          TX: {txErrors}
        </p>
      </td>

      {/* Configuração de alertas */}

      <td className="px-5 py-4">
        <span
          title={item.alerts_enabled ? 'Alertas habilitados' : 'Alertas desabilitados'}
          className={item.alerts_enabled ? 'text-blue-400' : 'text-slate-600'}
        >
          {item.alerts_enabled
            ? <Bell size={17} aria-label="Alertas habilitados" />
            : <BellOff size={17} aria-label="Alertas desabilitados" />}
        </span>
      </td>

      {/* Timestamp */}

      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
        {formatMonitoringDate(item.last_seen_at)}
      </td>
    </tr>
  )
}

function MonitoringInterfacesPanel({ equipmentId }) {
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)

  const {
    data,
    loading,
    refreshing,
    error,
    refresh
  } = useMonitoringInterfaces(equipmentId, offset, PAGE_SIZE)

  const interfaces = data?.items ?? []

  const isOperational = !error && data?.equipment_status === 'online'

  const upCount = interfaces.filter(
    (item) => item.fresh && item.operational_status === 'up'
  ).length

  const downCount = interfaces.filter(
    (item) => item.fresh && item.operational_status === 'down'
  ).length

  const filteredInterfaces = useMemo(() => {
    const term = search.trim().toLowerCase()

    if (!term) return data?.items ?? []

    return (data?.items ?? []).filter((item) =>
      [
        item.name,
        item.comment,
        item.type,
        INTERFACE_CLASSIFICATIONS[item.classification]
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  }, [data, search])

  return (
    <>
      {/* Indicadores da página carregada */}

      <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
        <StatCard
          title="Interfaces"
          value={data ? interfaces.length : '—'}
          description="Interfaces nesta página"
          icon={Network}
          iconColor="text-blue-400"
        />

        <StatCard
          title="Operacionais"
          value={isOperational ? upCount : '—'}
          description="Interfaces com estado UP"
          icon={ArrowUpCircle}
          iconColor="text-emerald-400"
        />

        <StatCard
          title="Inoperantes"
          value={isOperational ? downCount : '—'}
          description="Interfaces com estado DOWN"
          icon={ArrowDownCircle}
          iconColor="text-red-400"
        />
      </section>

      {/* Cabeçalho da listagem */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">
            Inventário de interfaces
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Interfaces descobertas automaticamente pelo Monitoring Engine
          </p>
        </div>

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

          {refreshing ? 'Atualizando...' : 'Atualizar interfaces'}
        </button>
      </div>

      {/* Pesquisa */}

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
            placeholder="Buscar interfaces nesta página..."
            aria-label="Buscar interfaces nesta página"
            className="w-full rounded-lg border border-slate-800 bg-slate-900 py-3 pl-10 pr-4 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-blue-500"
          />
        </div>

        <span className="flex items-center gap-2 text-xs text-slate-500">
          <Clock3 size={15} />

          Última consulta: {formatMonitoringDate(data?.as_of)}
        </span>
      </div>

      {/* Erros e dados desatualizados */}

      {error && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">
          <AlertTriangle size={19} className="shrink-0" />

          <div>
            <p>{error}</p>

            {data && (
              <p className="mt-1 text-xs">
                Exibindo o último inventário conhecido.
                Os estados e contadores atuais estão indisponíveis.
              </p>
            )}
          </div>
        </div>
      )}

      {data && data.equipment_status !== 'online' && !error && (
        <div className="mb-5 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-400">
          O equipamento não está com monitoramento operacional.
          O inventário permanece disponível, mas os estados atuais
          podem ser desconhecidos.
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
          <RefreshCw
            size={26}
            className="mx-auto mb-4 animate-spin text-blue-400"
          />

          <p className="text-sm text-slate-400">
            Consultando interfaces...
          </p>
        </div>
      )}

      {/* Tabela de interfaces */}

      {data && (
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-slate-800 bg-slate-950/50 text-xs font-medium text-slate-400">
                <tr>
                  {[
                    'Interface',
                    'Classificação',
                    'Estado',
                    'RX acumulado',
                    'TX acumulado',
                    'Erros',
                    'Alertas',
                    'Última observação'
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="whitespace-nowrap px-5 py-4 font-medium"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredInterfaces.map((item) => (
                  <InterfaceRow
                    key={item.interface_id}
                    item={item}
                    stale={!isOperational}
                  />
                ))}

                {filteredInterfaces.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-12 text-center">
                      <Network
                        size={30}
                        className="mx-auto mb-4 text-slate-600"
                      />

                      <p className="text-sm text-slate-400">
                        {search
                          ? 'Nenhuma interface corresponde à pesquisa.'
                          : 'Nenhuma interface disponível nesta página.'}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Paginação */}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-4">
            <span className="text-xs text-slate-500">
              {filteredInterfaces.length} de {interfaces.length} interfaces nesta página
            </span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Página anterior"
                disabled={offset === 0 || refreshing}
                onClick={() =>
                  setOffset((current) => Math.max(0, current - PAGE_SIZE))
                }
                className="rounded-lg border border-slate-800 p-2 text-slate-400 transition hover:text-white disabled:opacity-30"
              >
                <ChevronLeft size={17} />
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
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        RX e TX representam contadores acumulados de bytes.
        Uma interface DOWN não implica necessariamente uma falha.
        Atualização automática a cada 30 segundos após a consulta.
      </p>
    </>
  )
}

export default MonitoringInterfacesPanel
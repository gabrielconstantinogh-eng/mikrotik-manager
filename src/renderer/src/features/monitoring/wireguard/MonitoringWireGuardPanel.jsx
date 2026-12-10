
/* eslint-disable react/prop-types */

import { useMemo, useState } from 'react'

import {
  Shield,
  RefreshCw,
  Clock3,
  Search,
  AlertTriangle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

import MonitoringWireGuardCard from './MonitoringWireGuardCard.jsx'

import { monitoringService } from '../shared/services/monitoringService.js'
import { useMonitoringNetworkPage } from '../shared/hooks/useMonitoringNetworkPage.js'
import { formatMonitoringDate } from '../shared/utils/monitoringFormatters.js'

const PAGE_SIZE = 10

function MonitoringWireGuardPanel({ equipmentId }) {
  const [offset, setOffset] = useState(0)
  const [search, setSearch] = useState('')

  const {
    data,
    loading,
    refreshing,
    error,
    refresh
  } = useMonitoringNetworkPage(
    monitoringService.getWireGuard,
    equipmentId,
    offset,
    PAGE_SIZE
  )

  const peers = data?.items ?? []

  const stale =
    Boolean(error) ||
    data?.equipment_status !== 'online'

  const filteredPeers = useMemo(() => {
    const term = search.trim().toLowerCase()

    return (data?.items ?? []).filter((peer) => {
      if (!term) return true

      return [
        peer.name,
        peer.comment,
        peer.interface_name,
        peer.endpoint_address,
        peer.current_endpoint_address,
        ...(peer.allowed_addresses ?? [])
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    })
  }, [data, search])

  return (
    <>
      {/* Cabeçalho */}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Shield size={22} className="text-blue-400" />

            <h3 className="text-lg font-semibold">
              WireGuard
            </h3>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Acompanhe os peers, handshakes e tráfego dos túneis VPN.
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

          {refreshing ? 'Atualizando...' : 'Atualizar peers'}
        </button>
      </div>

      {/* Pesquisa e última consulta */}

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
            placeholder="Buscar peers nesta página..."
            aria-label="Buscar peers nesta página"
            className="w-full rounded-lg border border-slate-800 bg-slate-900 py-3 pl-10 pr-4 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-blue-500"
          />
        </div>

        <span className="flex items-center gap-2 text-xs text-slate-500">
          <Clock3 size={15} />

          Última consulta: {formatMonitoringDate(data?.as_of)}
        </span>
      </div>

      {/* Tratamento de erros */}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">
          <AlertTriangle size={19} className="shrink-0" />

          <div>
            <p>{error}</p>

            {data && (
              <p className="mt-1 text-xs">
                Exibindo o último inventário conhecido.
                As métricas atuais estão indisponíveis.
              </p>
            )}
          </div>
        </div>
      )}

      {data && !error && data.equipment_status !== 'online' && (
        <div className="mb-6 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-400">
          O monitoramento do equipamento não está operacional.
          Os dados atuais dos peers estão indisponíveis.
        </div>
      )}

      {/* Carregamento */}

      {loading && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
          <RefreshCw
            size={28}
            className="mx-auto mb-4 animate-spin text-blue-400"
          />

          <p className="text-sm text-slate-400">
            Consultando peers WireGuard...
          </p>
        </div>
      )}

      {/* Quantidade de peers */}

      {data && (
        <p className="mb-5 text-xs text-slate-500">
          {filteredPeers.length} de {peers.length} peers nesta página
        </p>
      )}

      {/* Estado vazio */}

      {data && filteredPeers.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
          <Shield
            size={38}
            className="mx-auto mb-4 text-slate-600"
          />

          <h3 className="font-semibold text-slate-300">
            Nenhum peer encontrado
          </h3>

          <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-slate-500">
            {search
              ? 'Nenhum peer corresponde à pesquisa.'
              : 'Nenhum peer WireGuard disponível nesta página.'}
          </p>
        </div>
      )}

      {/* Cards */}

      <div className="space-y-6">
        {filteredPeers.map((peer) => (
          <MonitoringWireGuardCard
            key={peer.peer_id}
            peer={peer}
            stale={stale}
          />
        ))}
      </div>

      {/* Paginação */}

      {(offset > 0 || data?.pagination.has_more) && (
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            aria-label="Página anterior"
            disabled={offset === 0}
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
              refreshing ||
              !data?.pagination.has_more ||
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
      )}

      <p className="mt-5 text-xs leading-relaxed text-slate-500">
        Dados coletados pelo Monitoring Engine na VPS.
        A consulta é atualizada automaticamente a cada 30 segundos.
        As métricas seguem o intervalo de coleta WireGuard
        configurado no servidor.
      </p>
    </>
  )
}

export default MonitoringWireGuardPanel

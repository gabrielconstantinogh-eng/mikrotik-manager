/* eslint-disable react/prop-types */
import { useState } from 'react'

import {
  Globe,
  RefreshCw,
  Clock3,
  AlertTriangle,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

import MonitoringWanCard from './MonitoringWanCard.jsx'

import { monitoringService } from '../shared/services/monitoringService.js'
import { useMonitoringNetworkPage } from '../shared/hooks/useMonitoringNetworkPage.js'
import { formatMonitoringDate } from '../shared/utils/monitoringFormatters.js'

const PAGE_SIZE = 10

function MonitoringWanPanel({ equipmentId }) {
  const [offset, setOffset] = useState(0)

  const {
    data,
    loading,
    refreshing,
    error,
    refresh
  } = useMonitoringNetworkPage(
    monitoringService.getLinks,
    equipmentId,
    offset,
    PAGE_SIZE
  )

  const links = data?.items ?? []

  const stale =
    Boolean(error) ||
    data?.equipment_status !== 'online'

  return (
    <>
      {/* Cabeçalho da aba */}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Globe size={22} className="text-blue-400" />

            <h3 className="text-lg font-semibold">
              Links WAN
            </h3>
          </div>

          <p className="mt-2 text-xs text-slate-500">
            Acompanhe o tráfego e os diagnósticos dos links de internet.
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

          {refreshing ? 'Atualizando...' : 'Atualizar links'}
        </button>
      </div>

      {/* Informações da consulta */}

      {data && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {links.length} {links.length === 1
              ? 'link nesta página'
              : 'links nesta página'}
          </span>

          <span className="flex items-center gap-2 text-xs text-slate-500">
            <Clock3 size={15} />
            Última consulta: {formatMonitoringDate(data.as_of)}
          </span>
        </div>
      )}

      {/* Tratamento de erros */}

      {error && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">
          <AlertTriangle size={19} className="shrink-0" />

          <div>
            <p>{error}</p>

            {data && (
              <p className="mt-1 text-xs">
                O último inventário está disponível,
                mas as métricas atuais foram ocultadas.
              </p>
            )}
          </div>
        </div>
      )}

      {data && !error && data.equipment_status !== 'online' && (
        <div className="mb-6 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-400">
          O monitoramento do equipamento não está operacional.
          As taxas e os diagnósticos atuais estão indisponíveis.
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
            Consultando links WAN...
          </p>
        </div>
      )}

      {/* Nenhum link classificado */}

      {data && links.length === 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-12 text-center">
          <Globe
            size={38}
            className="mx-auto mb-4 text-slate-600"
          />

          <h3 className="font-semibold text-slate-300">
            Nenhum link WAN nesta página
          </h3>

          <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-slate-500">
            As interfaces classificadas como WAN principal ou
            WAN secundária serão exibidas automaticamente aqui.
          </p>
        </div>
      )}

      {/* Cards dos links */}

      <div className="space-y-6">
        {links.map((link) => (
          <MonitoringWanCard
            key={link.interface_id}
            link={link}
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
              setOffset((current) => Math.max(0, current - PAGE_SIZE))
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
        Atualização automática a cada 30 segundos após a consulta.
      </p>
    </>
  )
}

export default MonitoringWanPanel
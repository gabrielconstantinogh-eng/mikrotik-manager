
import { useCallback, useEffect, useRef, useState } from 'react'
import { monitoringService } from '../../monitoring/shared/services/monitoringService.js'
import { validOverview, validEvents } from '../utils/dashboardMonitoring.js'

export const DASHBOARD_PAGE_SIZE = 100
const STATUS_REFRESH_INTERVAL = 5000
const EVENT_REFRESH_INTERVAL = 30000
const readOverview = async (offset) => {
  const data = await monitoringService.getOverview({ limit: DASHBOARD_PAGE_SIZE, offset })
  if (!validOverview(data)) throw new Error('Resposta inválida')
  return data
}
const readEvents = async (status) => {
  const data = await monitoringService.getEvents({ status, limit: 5, offset: 0 })
  if (!validEvents(data)) throw new Error('Resposta inválida')
  return data
}

function useQuery(read, key, interval) {
  const refreshRef = useRef(null)
  const [state, setState] = useState({ key, data: null, error: false, refreshing: true })
  useEffect(() => {
    let active = true
    let running = false
    let timer
    async function load() {
      if (!active || running) return
      running = true
      clearTimeout(timer)
      setState((old) => ({ key, data: old.key === key ? old.data : null,
        error: old.key === key && old.error, refreshing: true }))
      try {
        const data = await read(key)
        if (active) setState({ key, data, error: false, refreshing: false })
      } catch {
        if (active) setState((old) => ({ ...old, error: true, refreshing: false }))
      } finally {
        running = false
        if (active) timer = setTimeout(load, interval)
      }
    }
    refreshRef.current = load
    timer = setTimeout(load, 0)
    return () => {
      active = false
      clearTimeout(timer)
      refreshRef.current = null
    }
  }, [read, key, interval])
  const refresh = useCallback(() => refreshRef.current?.(), [])
  const current = state.key === key
  const error = current && state.error
  return { data: current && !error ? state.data : null, error,
    refreshing: !current || state.refreshing, refresh }
}

export function useDashboardMonitoring(offset = 0) {
  const overview = useQuery(readOverview, offset, STATUS_REFRESH_INTERVAL)
  const open = useQuery(readEvents, 'open', EVENT_REFRESH_INTERVAL)
  const recent = useQuery(readEvents, 'all', EVENT_REFRESH_INTERVAL)
  const refresh = () => {
    overview.refresh()
    open.refresh()
    recent.refresh()
  }
  return { overview, open, recent, refresh,
    refreshing: overview.refreshing || open.refreshing || recent.refreshing }
}

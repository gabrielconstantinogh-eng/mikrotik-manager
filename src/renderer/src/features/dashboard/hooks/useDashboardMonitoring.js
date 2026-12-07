
import { useCallback, useEffect, useRef, useState } from 'react'
import { monitoringService } from '../../monitoring/shared/services/monitoringService.js'
import { validOverview, validEvents } from '../utils/dashboardMonitoring.js'

export const DASHBOARD_PAGE_SIZE = 100
const REFRESH_INTERVAL = 30000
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

function useQuery(read, key) {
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
        if (active) timer = setTimeout(load, REFRESH_INTERVAL)
      }
    }
    refreshRef.current = load
    timer = setTimeout(load, 0)
    return () => {
      active = false
      clearTimeout(timer)
      refreshRef.current = null
    }
  }, [read, key])
  const refresh = useCallback(() => refreshRef.current?.(), [])
  const current = state.key === key
  const error = current && state.error
  return { data: current && !error ? state.data : null, error,
    refreshing: !current || state.refreshing, refresh }
}

export function useDashboardMonitoring(offset = 0) {
  const overview = useQuery(readOverview, offset)
  const open = useQuery(readEvents, 'open')
  const recent = useQuery(readEvents, 'all')
  const refresh = () => {
    overview.refresh()
    open.refresh()
    recent.refresh()
  }
  return { overview, open, recent, refresh,
    refreshing: overview.refreshing || open.refreshing || recent.refreshing }
}

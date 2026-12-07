import { useCallback, useEffect, useRef, useState } from 'react'
import { monitoringService } from '../shared/services/monitoringService.js'
import { buildEventQuery } from './monitoringEvents.js'

const REFRESH_INTERVAL = 30000

export function useMonitoringEvents(filters, offset) {
  const key = JSON.stringify({ filters, offset })
  const refreshRef = useRef(null)
  const [state, setState] = useState({ key, data: null, refreshing: true, error: '' })

  useEffect(() => {
    let active = true
    let running = false
    let timer
    const input = JSON.parse(key)

    async function load() {
      if (!active || running) return
      clearTimeout(timer)
      running = true
      setState((old) => ({ key, data: old.key === key ? old.data : null, refreshing: true, error: old.key === key ? old.error : '' }))
      try {
        const data = await monitoringService.getEvents(buildEventQuery(input.filters, input.offset))
        if (!data || !Array.isArray(data.items) || !data.summary || !data.pagination) throw new Error('Resposta inválida.')
        if (active) setState({ key, data, refreshing: false, error: '' })
      } catch {
        if (active) setState((old) => ({ ...old, key, refreshing: false, error: 'Não foi possível consultar os incidentes.' }))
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
  }, [key])

  const refresh = useCallback(() => refreshRef.current?.(), [])
  const current = state.key === key
  const data = current ? state.data : null
  const refreshing = !current || state.refreshing
  return { data, refreshing, loading: !data && refreshing, error: current ? state.error : '', refresh }
}

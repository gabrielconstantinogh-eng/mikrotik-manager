import { useCallback, useEffect, useRef, useState } from 'react'
import { monitoringService } from '../shared/services/monitoringService.js'

// Consulta o último estado persistido; não dispara coleta no RouterOS.
const REFRESH_INTERVAL = 5000

export function useMonitoringOverview(offset = 0, limit = 50) {
  const refreshRef = useRef(null)

  const [state, setState] = useState({
    offset,
    limit,
    data: null,
    refreshing: true,
    error: ''
  })

  useEffect(() => {
    let active = true
    let running = false
    let timer = null

    async function load() {
      if (!active || running) return

      clearTimeout(timer)
      running = true

      setState((current) => ({
        offset,
        limit,
        data:
          current.offset === offset && current.limit === limit
            ? current.data
            : null,
        refreshing: true,
        error: current.offset === offset && current.limit === limit
          ? current.error
          : ''
      }))

      try {
        const result = await monitoringService.getOverview({
          limit,
          offset
        })

        if (!active) return

        setState({
          offset,
          limit,
          data: result,
          refreshing: false,
          error: ''
        })
      } catch {
        if (!active) return

        setState((current) => ({
          ...current,
          refreshing: false,
          error: 'Não foi possível atualizar os dados de monitoramento.'
        }))
      } finally {
        running = false

        if (active) {
          timer = setTimeout(load, REFRESH_INTERVAL)
        }
      }
    }

    refreshRef.current = load

    void load()

    return () => {
      active = false
      clearTimeout(timer)
      refreshRef.current = null
    }
  }, [offset, limit])

  const refresh = useCallback(() => {
    return refreshRef.current?.()
  }, [])

  const currentPage =
    state.offset === offset && state.limit === limit

  const data = currentPage ? state.data : null
  const error = currentPage ? state.error : ''
  const refreshing = !currentPage || state.refreshing

  return {
    data,
    error,
    refreshing,
    loading: !data && refreshing,
    refresh
  }
}

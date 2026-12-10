import { useCallback, useEffect, useRef, useState } from 'react'
import { monitoringService } from '../shared/services/monitoringService.js'

const REFRESH_INTERVAL = 30000

export function useMonitoringInterfaces(id, offset = 0, limit = 50) {
  const refreshRef = useRef(null)

  const [state, setState] = useState({
    id,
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

      setState((current) => {
        const samePage =
          current.id === id &&
          current.offset === offset &&
          current.limit === limit

        return {
          id,
          offset,
          limit,
          data: samePage ? current.data : null,
          refreshing: true,
          error: samePage ? current.error : ''
        }
      })

      try {
        const result = await monitoringService.getInterfaces(id, {
          limit,
          offset
        })

        if (!active) return

        setState({
          id,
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
          error: 'Não foi possível consultar as interfaces.'
        }))
      } finally {
        running = false

        if (active) {
          timer = setTimeout(load, REFRESH_INTERVAL)
        }
      }
    }

    refreshRef.current = load

    timer = setTimeout(load, 0)

    return () => {
      active = false
      clearTimeout(timer)
      refreshRef.current = null
    }
  }, [id, offset, limit])

  const refresh = useCallback(() => {
    return refreshRef.current?.()
  }, [])

  const currentPage =
    state.id === id &&
    state.offset === offset &&
    state.limit === limit

  const data = currentPage ? state.data : null
  const refreshing = !currentPage || state.refreshing

  return {
    data,
    refreshing,
    loading: !data && refreshing,
    error: currentPage ? state.error : '',
    refresh
  }
}
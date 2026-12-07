import { useCallback, useEffect, useRef, useState } from 'react'

const REFRESH_INTERVAL = 30000

export function useMonitoringNetworkPage(
  readPage,
  id,
  offset = 0,
  limit = 10
) {
  const refreshRef = useRef(null)

  const [state, setState] = useState({
    id,
    offset,
    limit,
    readPage,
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
          current.limit === limit &&
          current.readPage === readPage

        return {
          id,
          offset,
          limit,
          readPage,
          data: samePage ? current.data : null,
          refreshing: true,
          error: samePage ? current.error : ''
        }
      })

      try {
        const result = await readPage(id, { limit, offset })

        if (!active) return

        setState({
          id,
          offset,
          limit,
          readPage,
          data: result,
          refreshing: false,
          error: ''
        })
      } catch {
        if (!active) return

        setState((current) => ({
          ...current,
          refreshing: false,
          error: 'Não foi possível atualizar os dados de rede.'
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
  }, [readPage, id, offset, limit])

  const refresh = useCallback(() => {
    return refreshRef.current?.()
  }, [])

  const currentPage =
    state.id === id &&
    state.offset === offset &&
    state.limit === limit &&
    state.readPage === readPage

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
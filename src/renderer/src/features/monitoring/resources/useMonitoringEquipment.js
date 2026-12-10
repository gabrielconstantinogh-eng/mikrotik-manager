
import { useCallback, useEffect, useRef, useState } from 'react'
import { monitoringService } from '../shared/services/monitoringService.js'

// Consulta o último estado persistido; não dispara coleta no RouterOS.
const REFRESH_INTERVAL = 5000

export function useMonitoringEquipment(id) {
  const refreshRef = useRef(null)

  const [state, setState] = useState({
    id,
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
        id,
        data: current.id === id ? current.data : null,
        refreshing: true,
        error: current.id === id ? current.error : ''
      }))

      try {
        const result = await monitoringService.getEquipment(id)

        if (!active) return

        setState({
          id,
          data: result,
          refreshing: false,
          error: ''
        })
      } catch {
        if (!active) return

        setState((current) => ({
          ...current,
          refreshing: false,
          error: 'Não foi possível consultar o equipamento.'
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
  }, [id])

  const refresh = useCallback(() => {
    return refreshRef.current?.()
  }, [])

  const currentEquipment = state.id === id

  const data = currentEquipment ? state.data : null
  const error = currentEquipment ? state.error : ''
  const refreshing = !currentEquipment || state.refreshing

  return {
    data,
    error,
    refreshing,
    loading: !data && refreshing,
    refresh
  }
}

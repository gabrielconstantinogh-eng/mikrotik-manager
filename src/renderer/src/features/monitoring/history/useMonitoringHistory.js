import { useEffect, useState } from 'react'
import { monitoringService } from '../shared/services/monitoringService.js'

export function useMonitoringHistory(equipmentId, query, revision) {
  const key = query ? JSON.stringify([equipmentId, query, revision]) : null
  const [state, setState] = useState({ key: null, data: null, error: '' })
  useEffect(() => {
    if (!key) return
    let active = true
    const [id, params] = JSON.parse(key)
    const timer = setTimeout(async () => {
      try {
        const data = await monitoringService.getHistory(id, params)
        if (active) setState({ key, data, error: '' })
      } catch {
        if (active) setState({ key, data: null, error: 'Não foi possível consultar o histórico. Verifique a conexão ou tente um período menor.' })
      }
    }, 0)
    return () => { active = false; clearTimeout(timer) }
  }, [key])
  return {
    data: key && state.key === key ? state.data : null,
    error: key && state.key === key ? state.error : '',
    loading: Boolean(key && state.key !== key)
  }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { vpsService } from '../services/vpsService.js'
import { appendSample, validSnapshot } from '../utils/vpsMetrics.mjs'

const REFRESH_MS = 5000
const RATE_LIMIT_MS = 60000

export function useVpsStatus() {
  const refreshRef = useRef(null)
  const [state, setState] = useState({
    data: null, history: [], refreshing: true, error: null
  })

  useEffect(() => {
    let active = true
    let running = false
    let timer
    let blockedUntil = 0
    let stopped = false
    let previous = null
    let lastTime = null

    async function load() {
      if (!active || running || stopped || Date.now() < blockedUntil) return
      clearTimeout(timer)
      running = true
      setState((old) => ({ ...old, refreshing: true }))
      let delay = REFRESH_MS
      try {
        const data = await vpsService.getStatus()
        if (!validSnapshot(data)) throw new Error('Resposta inválida')
        if (!active) return
        const time = Date.parse(data.sampledAt)
        // Amostras iguais são cache; timestamps anteriores não substituem dados atuais.
        if (lastTime !== null && time < lastTime) throw new Error('Amostra fora de ordem')
        const baseline = previous
        setState((old) => ({
          data,
          history: appendSample(old.history, baseline, data),
          refreshing: false,
          error: null
        }))
        if (time !== lastTime || previous === null) previous = data
        lastTime = time
      } catch (error) {
        if (!active) return
        previous = null
        const code = error?.statusCode
        if (code === 401 || code === 403) {
          stopped = true
          lastTime = null
          setState({ data: null, history: [], refreshing: false, error: code })
        } else {
          if (code === 429) {
            delay = RATE_LIMIT_MS
            blockedUntil = Date.now() + delay
          }
          setState((old) => ({ ...old, refreshing: false, error: code === 429 ? 429 : 'connection' }))
        }
      } finally {
        running = false
        if (active && !stopped) timer = setTimeout(load, delay)
      }
    }

    refreshRef.current = load
    timer = setTimeout(load, 0)
    return () => {
      active = false
      clearTimeout(timer)
      refreshRef.current = null
    }
  }, [])

  const refresh = useCallback(() => refreshRef.current?.(), [])
  return { ...state, refresh }
}

import { useCallback, useEffect, useRef, useState } from 'react'
import { provisioningService as service } from '../services/provisioningService.js'
import { chooseStatusBatch, mergeDetails } from '../components/provisioningState.mjs'

export const PAGE_SIZE = 10
const INTERVAL = 5000
export function useProvisioning(environment,offset) {
  const [items,setItems] = useState([])
  const [more,setMore] = useState(false)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [lastChecked,setLastChecked] = useState(null)
  const action = useRef(null)
  const refresh = useCallback(()=>action.current?.(true),[])
  useEffect(()=>{
    let alive=true, timer, running=null
    const cache=new Map()
    setItems([]); setMore(false); setError(''); setLastChecked(null); setLoading(environment==='lab')
    if(environment!=='lab')return
    const cycle=(manual=false)=>{
      if(!alive)return
      if(running)return manual?running.then(()=>alive?cycle(true):undefined):running
      clearTimeout(timer)
      if(manual)cache.clear()
      setLoading(true)
      running=(async()=>{
        let again=false
        try {
          const result=await service.list(offset)
          if(!alive)return
          const rows=result.items
          const ids=new Set(rows.map(row=>row.id))
          for(const id of cache.keys())if(!ids.has(id))cache.delete(id)
          for(const row of rows)if(cache.has(row.id)&&cache.get(row.id).version!==row.updated_at)cache.delete(row.id)
          let missed=false
          for(const row of chooseStatusBatch(rows,cache)) {
            let detail=null
            try { detail=await service.status(row.id) } catch { missed=true }
            if(!alive)return
            cache.set(row.id,{detail,checkedAt:Date.now(),version:row.updated_at})
          }
          if(!alive)return
          setItems(mergeDetails(rows,cache));setMore(result.hasMore);setLastChecked(Date.now())
          setError(missed?'Alguns estados não puderam ser consultados. A atualização tentará novamente.':'')
          again=chooseStatusBatch(rows,cache).length>0
        } catch {
          if(alive){setItems([]);setMore(false);setError('Não foi possível consultar as reservas. Tentaremos novamente.');again=true}
        } finally {
          if(alive){setLoading(false);if(again)timer=setTimeout(()=>cycle(),INTERVAL)}
        }
      })().finally(()=>{running=null})
      return running
    }
    action.current=cycle
    cycle()
    return ()=>{alive=false;clearTimeout(timer);action.current=null}
  },[environment,offset])
  return {items,more,loading,error,lastChecked,refresh}
}

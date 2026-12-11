import { useCallback, useEffect, useRef, useState } from 'react'
import { provisioningService as service } from '../services/provisioningService.js'
import { chooseStatusBatch, mergeDetails, describeProvisioning } from '../components/provisioningState.mjs'
import { chooseLifecycleBatch } from '../components/lifecyclePresentation.mjs'

export const PAGE_SIZE = 10
// At most 2 reads per endpoint per six seconds, below the existing 24/min IPC budgets.
const INTERVAL = 6000
export function useProvisioning(environment,offset) {
  const [items,setItems] = useState([])
  const [more,setMore] = useState(false)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [lastChecked,setLastChecked] = useState(null)
  const action = useRef(null)
  const refresh = useCallback(id=>action.current?.(true,typeof id==='string'?id:undefined),[])
  useEffect(()=>{
    let alive=true, timer, running=null
    const cache=new Map(), lifecycle=new Map()
    setItems([]); setMore(false); setError(''); setLastChecked(null); setLoading(['lab','production'].includes(environment))
    if(!['lab','production'].includes(environment))return
    const cycle=(manual=false,preferred)=>{
      if(!alive)return
      if(running)return manual?running.then(()=>alive?cycle(true,preferred):undefined):running
      clearTimeout(timer)
      if(manual && preferred){cache.delete(preferred);lifecycle.delete(preferred)}
      else if(manual){cache.clear();lifecycle.clear()}
      setLoading(true)
      running=(async()=>{
        try {
          const result=await service.list(offset)
          if(!alive)return
          const rows=result.items, ids=new Set(rows.map(row=>row.id))
          for(const map of [cache,lifecycle]){
            for(const id of map.keys())if(!ids.has(id))map.delete(id)
            for(const row of rows)if(map.has(row.id)&&map.get(row.id).version!==row.updated_at)map.delete(row.id)
          }
          let missed=false
          // Prioritize the reservation explicitly refreshed after a mutation.
          const ordered=preferred?[...rows.filter(r=>r.id===preferred),...rows.filter(r=>r.id!==preferred)]:rows
          for(const row of chooseStatusBatch(ordered,cache)) {
            let detail=null
            try { detail=await service.status(row.id) } catch { missed=true }
            if(!alive)return
            cache.set(row.id,{detail,checkedAt:Date.now(),version:row.updated_at})
          }
          const merged=mergeDetails(rows,cache)
          for(const row of chooseLifecycleBatch(merged,lifecycle,preferred)){
            let job=null,enrollment=null,failed=false
            try {
              job=await service.decommissionStatus(row.id)
              if(!alive)return
              if(job.status==='not_requested' && describeProvisioning(row,row.detail).state==='active'){
                enrollment=(await service.maintenanceStatus(row.id)).enrollment
              }
            } catch { failed=true }
            if(!alive)return
            lifecycle.set(row.id,{job,enrollment,failed,checkedAt:Date.now(),version:row.updated_at})
          }
          if(!alive)return
          setItems(merged.map(row=>({...row,lifecycle:lifecycle.get(row.id)??null})))
          setMore(result.hasMore);setLastChecked(Date.now())
          setError(missed?'Alguns estados não puderam ser consultados. A atualização tentará novamente.':'')
        } catch {
          if(alive){setItems([]);setMore(false);setError('Não foi possível consultar as reservas. Tentaremos novamente.')}
        } finally {
          // Active and retired rows also change: keep polling while this page is mounted.
          if(alive){setLoading(false);timer=setTimeout(()=>cycle(),INTERVAL)}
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

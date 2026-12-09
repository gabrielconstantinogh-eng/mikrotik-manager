export function equipmentState(row) {
  const state = row.lifecycleStatus ?? row.lifecycle_status
  if (state === 'archived') return {label:'Arquivado',inactive:true}
  if (state === 'isolating') return {label:'Isolamento solicitado',inactive:true}
  if (state === 'unknown') return {label:'Estado não confirmado',inactive:true}
  if (state === 'legacy' || state === 'managed') return {label:state==='managed'?'Gerenciado':'Legado',inactive:false}
  // Older API cannot distinguish retired equipment. Never infer archive from disabled monitoring.
  return row.transport==='isolated'?{label:'Gerenciado · estado não confirmado',inactive:true}:{label:'Legado',inactive:false}
}
export function inventoryRows(rows,search,showInactive) {
  const term=search.trim().toLowerCase()
  return rows.filter(row=>(showInactive||!equipmentState(row).inactive)&&[row.name,row.host,row.description].join(' ').toLowerCase().includes(term))
}

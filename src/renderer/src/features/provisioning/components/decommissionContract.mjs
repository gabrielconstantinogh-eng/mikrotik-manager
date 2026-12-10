export function confirmationFor(id,mode){
  if(typeof id!=='string'||! /^[1-9]\d{0,18}$/.test(id)||BigInt(id)>9223372036854775807n||!['archive','purge'].includes(mode))throw Error('Pedido inválido.')
  return `${mode==='purge'?'EXCLUIR':'ARQUIVAR'} ${id}`
}
export function decommissionLabel(status){
  return ({not_requested:'Nenhum pedido registrado',pending:'Solicitação registrada — aguardando executor',isolating:'Isolamento em andamento',archived:'Arquivado — IP em quarentena',purged:'Dados excluídos permanentemente'})[status]??'Estado não confirmado'
}

export function expiryState(value,now=Date.now()){
 const end=typeof value==='string'?Date.parse(value):NaN
 if(!Number.isFinite(end))return {known:false,expired:false,seconds:0}
 const seconds=Math.max(0,Math.ceil((end-now)/1000))
 return {known:true,expired:end<=now,seconds}
}
export function remainingLabel(seconds){
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
}
export function notificationError(result){
 if(result?.code==='disabled'||result?.code==='forbidden')return 'Operação indisponível neste ambiente ou sessão.'
 if(result?.statusCode===429||result?.code==='busy')return 'Limite de solicitações ou operação em andamento. Aguarde antes de tentar novamente.'
 if(result?.statusCode===400||result?.code==='invalid')return 'Confira os dados informados.'
 if(result?.statusCode===404||result?.code==='unavailable')return 'Recurso ou confirmação indisponível. Confira os dados e atualize a lista.'
 if(result?.statusCode===409)return 'A operação conflita com um vínculo existente ou um limite de configuração.'
 return 'Resultado não confirmado. Atualize os dados antes de repetir.'
}
export function isDefiniteRejection(result){
 return ['disabled','forbidden','invalid','busy','unavailable'].includes(result?.code)||[400,401,403,404,409,429].includes(result?.statusCode)
}

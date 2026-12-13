export function storageMode(env,dbOK){
 let reason=''
 try{
  if(!dbOK||!env.indexedDB)reason='記録を読み込めません。ブラウザの保存設定を確認して再読込してください。'
  else if(!env.isSecureContext||typeof env.crypto?.randomUUID!=='function')
   reason='記録にはHTTPSと対応ブラウザが必要です。'
 }catch{reason='端末保存が制限されています。'}
 return {reason,canWrite:!reason}
}
export async function writeThenRefresh(action,refresh){
 try{await action()}catch{return 'failed'}
 try{await refresh()}catch{return 'stale'}
 return 'ok'
}

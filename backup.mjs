import {validDay} from './visits.mjs'
export function validateBackup(data){
 function check(ok){if(!ok)throw Error('形式が正しくありません')}
 check(data?.version===1)
 function read(rows,isVisit){
  const seen=new Set()
  check(Array.isArray(rows))
  return rows.map(({qid,name,id,day,note})=>{
   check(typeof qid==='string'&&/^Q[1-9]\d*$/.test(qid)&&typeof name==='string'&&name.trim())
   if(isVisit)check(typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)&&validDay(day)&&typeof note==='string')
   const key=isVisit?id:qid
   check(!seen.has(key))
   seen.add(key)
   return isVisit?{qid,name,id,day,note}:{qid,name}
  })
 }
 return {visits:read(data.visits,true),wanted:read(data.wanted,false)}
}

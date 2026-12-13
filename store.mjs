import {validDay} from './visits.mjs'
function transaction(mode,work){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('stampbook',1)
  open.onupgradeneeded=()=>{
   open.result.createObjectStore('visits',{keyPath:'id'})
   open.result.createObjectStore('wanted',{keyPath:'qid'})
  }
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   try{
    const tx=db.transaction(['visits','wanted'],mode)
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error)
    try{work(tx.objectStore('visits'),tx.objectStore('wanted'))}
    catch(e){tx.abort();reject(e)}
   }catch(e){reject(e)}
   finally{db.close()}
  }
 })
}
export async function snapshot(){
 let a,b
 await transaction('readonly',(v,w)=>{a=v.getAll();b=w.getAll()})
 return {visits:a.result,wanted:b.result}
}
export async function saveVisit(visit){
 if(!validDay(visit.day))throw Error('日付が不正です')
 await transaction('readwrite',v=>v.put(visit))
}
export const deleteVisit=id=>transaction('readwrite',v=>v.delete(id))
export const toggleWanted=({qid,name})=>transaction('readwrite',(_,w)=>{
 const req=w.get(qid)
 req.onsuccess=()=>req.result?w.delete(qid):w.put({qid,name})
})
export const replaceAll=({visits,wanted})=>transaction('readwrite',(v,w)=>{
 v.clear();w.clear()
 for(const item of visits)v.add(item)
 for(const item of wanted)w.add(item)
})

import {validDay} from './visits.mjs'
function transaction(mode,work){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('stampbook',2)
  open.onupgradeneeded=event=>{
   if(event.oldVersion===0){
    open.result.createObjectStore('visits',{keyPath:'id'})
    open.result.createObjectStore('wanted',{keyPath:'qid'})
   }
   open.result.createObjectStore('meta').put({id:crypto.getRandomValues(new Uint32Array(4)).join('-'),fresh:event.oldVersion===0},'generation')
  }
  open.onblocked=()=>reject(Error('ほかのタブで記録を開いています'))
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   try{
    const tx=db.transaction(['visits','wanted','meta'],mode)
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error)
    try{work(tx.objectStore('visits'),tx.objectStore('wanted'),tx.objectStore('meta'))}
    catch(e){tx.abort();reject(e)}
   }catch(e){reject(e)}
   finally{db.close()}
  }
 })
}
export async function snapshotWithGeneration(){
 let visits,wanted,generation
 await transaction('readonly',(v,w,meta)=>{
  visits=v.getAll()
  wanted=w.getAll()
  generation=meta.get('generation')
 })
 return {visits:visits.result,wanted:wanted.result,generation:generation.result}
}
export async function snapshot(){
 const {visits,wanted}=await snapshotWithGeneration()
 return {visits,wanted}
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
function change(store,key,edit){
 const req=store.get(key)
 req.onsuccess=()=>{if(req.result)store.put(edit(req.result))}
}
export const setFavorite=(id,on)=>transaction('readwrite',v=>change(v,id,({fav,...visit})=>on?{...visit,fav:true}:visit))
export const saveMemo=(qid,memo)=>transaction('readwrite',(_,w)=>change(w,qid,({memo:old,...m})=>memo?{...m,memo}:m))
export const addAll=({visits,wanted,edits})=>transaction('readwrite',(v,w)=>{
 for(const item of visits)v.add(item)
 for(const item of wanted)w.put(item)
 for(const item of edits?.visits||[])v.put(item)
 for(const item of edits?.wanted||[])w.put(item)
})
// 同期の結果を書き込む。確認後に利用者が編集した記録（keepがfalse）は上書きしない。
export const applyChanges=(changes,assertCurrent)=>transaction('readwrite',(v,w)=>{
 for(const {kind,id,keep,value} of changes){
  const store=kind==='v'?v:w,req=store.get(id)
  req.onsuccess=()=>{
   if(assertCurrent){
    try{assertCurrent()}catch{store.transaction.abort();return}
   }
   if(!keep(req.result))return
   if(value)store.put(value)
   else store.delete(id)
  }
 }
})

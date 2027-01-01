import {validDay} from './visits.mjs'
function transaction(mode,work){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('stampbook',3)
  open.onupgradeneeded=event=>{
   if(event.oldVersion===0){
    open.result.createObjectStore('visits',{keyPath:'id'})
    open.result.createObjectStore('wanted',{keyPath:'qid'})
   }
   if(event.oldVersion<2){
    open.result.createObjectStore('meta').put({id:crypto.getRandomValues(new Uint32Array(4)).join('-'),fresh:event.oldVersion===0},'generation')
   }
   open.result.createObjectStore('deletions')
  }
  open.onblocked=()=>reject(Error('ほかのタブで記録を開いています'))
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   try{
    const tx=db.transaction(['visits','wanted','meta','deletions'],mode)
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error)
    try{work(tx.objectStore('visits'),tx.objectStore('wanted'),tx.objectStore('meta'),tx.objectStore('deletions'))}
    catch(e){tx.abort();reject(e)}
   }catch(e){reject(e)}
   finally{db.close()}
  }
 })
}
export async function snapshotWithGeneration(){
 let visits,wanted,generation,deletions
 await transaction('readonly',(v,w,meta,journal)=>{
  visits=v.getAll()
  wanted=w.getAll()
  generation=meta.get('generation')
  deletions=journal.getAllKeys()
 })
 return {visits:visits.result,wanted:wanted.result,generation:generation.result,deletions:deletions.result}
}
export async function snapshot(){
 const {visits,wanted}=await snapshotWithGeneration()
 return {visits,wanted}
}
export async function saveVisit(visit){
 if(!validDay(visit.day))throw Error('日付が不正です')
 await transaction('readwrite',(v,w,meta,journal)=>{
  v.put(visit)
  journal.delete('v:'+visit.id)
 })
}
export const deleteVisit=id=>transaction('readwrite',(v,w,meta,journal)=>{
 const req=v.getKey(id)
 req.onsuccess=()=>{
  if(req.result===undefined)return
  v.delete(id)
  journal.put(true,'v:'+id)
 }
})
export const toggleWanted=({qid,name})=>transaction('readwrite',(v,w,meta,journal)=>{
 const req=w.get(qid)
 req.onsuccess=()=>{
  if(req.result){
   w.delete(qid)
   journal.put(true,'w:'+qid)
  }else{
   w.put({qid,name})
   journal.delete('w:'+qid)
  }
 }
})
function change(store,key,edit){
 const req=store.get(key)
 req.onsuccess=()=>{if(req.result)store.put(edit(req.result))}
}
export const setFavorite=(id,on)=>transaction('readwrite',v=>change(v,id,({fav,...visit})=>on?{...visit,fav:true}:visit))
export const saveMemo=(qid,memo)=>transaction('readwrite',(_,w)=>change(w,qid,({memo:old,...m})=>memo?{...m,memo}:m))
export const addAll=({visits,wanted,edits})=>transaction('readwrite',(v,w,meta,journal)=>{
 for(const item of visits){v.add(item);journal.delete('v:'+item.id)}
 for(const item of wanted){w.put(item);journal.delete('w:'+item.qid)}
 for(const item of edits?.visits||[]){v.put(item);journal.delete('v:'+item.id)}
 for(const item of edits?.wanted||[]){w.put(item);journal.delete('w:'+item.qid)}
})
export const forgetDeletions=ids=>transaction('readwrite',(v,w,meta,journal)=>{
 for(const id of ids)journal.delete(id)
})
// 同期の結果を書き込む。確認後に利用者が編集した記録（keepがfalse）は上書きしない。
export const applyChanges=(changes,assertCurrent)=>transaction('readwrite',(v,w,meta,journal)=>{
 for(const {kind,id,keep,value} of changes){
  const store=kind==='v'?v:w,req=store.get(id)
  req.onsuccess=()=>{
   if(assertCurrent){
    try{assertCurrent()}catch{store.transaction.abort();return}
   }
   if(!keep(req.result))return
   const key=kind+':'+id
   if(value){
    const marker=journal.getKey(key)
    marker.onsuccess=()=>{
     if(assertCurrent){try{assertCurrent()}catch{store.transaction.abort();return}}
     if(marker.result===undefined)store.put(value)
    }
   }else{
    store.delete(id)
    journal.delete(key)
   }
  }
 }
})

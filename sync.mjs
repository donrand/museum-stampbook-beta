import {merge,same} from './transfer.mjs'
import {validDay} from './visits.mjs'
// 端末の記録と、前回保管した内容(base)との差から変更を見つけて送る。
// keyは v:訪問ID / w:館ID / n:n。textは内容を並べたJSONで、削除済みはnull。
export function textOf(kind,r){
 if(!r)return null
 return JSON.stringify(kind==='v'?[r.qid,r.name,r.day,r.note||'',r.show||'',r.fav?1:0]:kind==='w'?[r.qid,r.name,r.memo||'']:[r.name])
}
export function recordOf(key,text){
 if(text===null)return null
 const a=JSON.parse(text),id=key.slice(2)
 if(key[0]==='v')return {id,qid:a[0],name:a[1],day:a[2],note:a[3],...(a[4]&&{show:a[4]}),...(a[5]&&{fav:true})}
 return key[0]==='w'?{qid:a[0],name:a[1],...(a[2]&&{memo:a[2]})}:{name:a[0]}
}
const itemOf=(key,{text,at})=>({kind:key[0],id:key.slice(2),at,...(text===null?{deleted:true}:recordOf(key,text))})
const long=(s,n)=>[...(s||'')].length>n
// データベース側の制限と同じ条件。合わない記録は端末だけに残す。
export function fits(key,text){
 if(text===null)return true
 const r=recordOf(key,text)
 if(/[\0\p{Surrogate}]/u.test(Object.values(r).join('')))return false
 if(key[0]==='n')return !long(r.name,24)
 if(!/^Q[1-9]\d{0,11}$/.test(r.qid)||long(r.name,200))return false
 return key[0]==='w'?!long(r.memo,200):/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(r.id)&&validDay(r.day)&&!long(r.note,2000)&&!long(r.show,100)
}
export function track(state,{rows:current,generation,nicknameCleared,deletions=new Set()},now){
 const recreated=state.generation?state.generation!==generation.id:generation.fresh
 if(recreated){
  // 訪問と行きたいを復元する。別の場所に保存した名前の同期状態は引き継ぐ。
  const name=state.base['n:n']
  state={owner:state.owner,rev:0,base:name?{'n:n':name}:{}}
 }
 // 名前を空欄で保存したときだけ、クラウドにも削除を伝える。
 // 保存領域から名前が失われた場合は、再取得するまで同期位置を戻す。
 if(!nicknameCleared&&!current.has('n:n')&&state.base['n:n']){
  delete state.base['n:n']
  state.rev=0
 }
 state.generation=generation.id
 const {base}=state
 const mark=(key,text)=>{base[key]={text,at:Math.max(now,(base[key]?.at||0)+1),dirty:true,...(!fits(key,text)&&{held:true})}}
 for(const [key,text] of current)if(base[key]?.text!==text)mark(key,text)
 for(const key in base){
  if(current.has(key))continue
  if(key==='n:n'?nicknameCleared:deletions.has(key)){
   if(base[key].text!==null)mark(key,null)
  }else{
   // A missing row without a deletion saved by the UI may be local data loss.
   // Re-read the cloud copy instead of sending a deletion.
   delete base[key]
   state.rev=0
  }
 }
 if(state.rev===0)state.visitDeletionsReplayed=true
 return state
}
export function counts(state){
 const rows=Object.values(state?.base||{}).filter(b=>b.dirty)
 return {pending:rows.filter(b=>!b.held).length,held:rows.filter(b=>b.held).length}
}
// 初めて保管するとき。同じ訪問は保管側のIDにそろえ、二重にしない。
export function join(current,remote,now,newId=()=>crypto.randomUUID()){
 const base={},changes=[]
 const change=(key,text)=>{if((current.get(key)??null)!==text)changes.push({key,expect:current.get(key)??null,text})}
 function settle(key,text,r){
  change(key,text)
  const dirty=text!==r.text
  base[key]={text,at:dirty?Math.max(now,r.at+1):r.at,...(dirty&&{dirty,...(!fits(key,text)&&{held:true})})}
 }
 const mine=key=>{const text=current.get(key);base[key]={text,at:now,dirty:true,...(!fits(key,text)&&{held:true})}}
 const left=new Map([...current].filter(([k])=>k[0]==='v').map(([k,t])=>[k,recordOf(k,t)]))
 let waiting=[...remote].filter(([k])=>k[0]==='v').map(([key,r])=>({key,r,v:recordOf(key,r.text)}))
 for(const fit of [(l,v)=>l.id===v.id,(l,v)=>l.qid===v.qid&&l.day===v.day&&same(l,v),(l,v)=>l.qid===v.qid&&l.day===v.day&&merge(l,v)]){
  waiting=waiting.filter(({key,r,v})=>{
   const found=[...left].find(([,l])=>fit(l,v))
   if(!found)return true
   const [lkey,l]=found
   left.delete(lkey)
   const both=l.qid===v.qid&&l.day===v.day?merge(l,v):null
   if(both){
    if(lkey!==key)change(lkey,null)
    settle(key,textOf('v',both),r)
   }else{
    // 同じIDで内容が食い違うときは両方残す。
    settle(key,r.text,r)
    const copy='v:'+newId(),text=current.get(lkey)
    changes.push({key:copy,expect:null,text})
    base[copy]={text,at:now,dirty:true,...(!fits(copy,text)&&{held:true})}
   }
   return false
  })
 }
 for(const {key,r} of waiting)settle(key,r.text,r)
 for(const key of left.keys())mine(key)
 for(const [key,text] of current)if(key[0]!=='v'&&!remote.has(key))mine(key)
 for(const [key,r] of remote){
  if(key[0]==='v')continue
  if(!current.has(key)){settle(key,r.text,r);continue}
  const a=recordOf(key,current.get(key)),b=recordOf(key,r.text)
  if(key[0]==='w'){
   const x=a.memo||'',y=b.memo||'',both=x+' / '+y
   const memo=x.includes(y)?x:y.includes(x)?y:long(both,200)?x:both
   settle(key,textOf('w',{...a,memo}),r)
  }else settle(key,current.get(key),r)
 }
 return {base,changes}
}
// local.read() returns records and their database generation. api(owner) binds all requests to one account.
export function createSync({local,store,api,now=Date.now,lock=f=>f()}){
 const remoteText=x=>x.deleted?null:textOf(x.kind,x)
 async function fresh(){
  const state=await store.load()
  if(!state?.owner)return null
  const next=track(state,await local.read(),now())
  await store.save(next)
  return next
 }
 // 旧版が読み飛ばした可能性のある訪問の削除だけを再取得する。
 // 通常の同期位置と端末の編集中の内容はそのまま保持する。
 async function replayVisitDeletions(state,connection){
  let changed=false
  while(!state.visitDeletionsReplayed){
   const page=await connection.pull(state.visitDeletionCursor??0)
   if(page.error)return {error:page.error,changed}
   const changes=page.items.filter(x=>x.kind==='v'&&x.deleted)
    .map(x=>({key:'v:'+x.id,text:null,deletedVisit:true}))
   if(changes.length){
    connection.assertCurrent()
    await local.apply(changes,connection.assertCurrent)
    for(const {key} of changes)delete state.base[key]
    changed=true
   }
   connection.assertCurrent()
   if(page.more)state.visitDeletionCursor=page.rev
   else{
    delete state.visitDeletionCursor
    state.visitDeletionsReplayed=true
   }
   await store.save(state)
  }
  return {changed}
 }
 async function receive(state,connection){
  let changed=false
  for(;;){
   const page=await connection.pull(state.rev)
   if(page.error)return {error:page.error,changed}
   const changes=[]
   for(const x of page.items){
    const key=x.kind+':'+x.id,b=state.base[key],text=remoteText(x)
    const deletedVisit=x.kind==='v'&&x.deleted
    const pendingVisitDeletion=x.kind==='v'&&b?.dirty&&b.text===null
    if(!deletedVisit&&(pendingVisitDeletion||b?.dirty&&b.at>x.at))continue
    if(deletedVisit||(b?.text??null)!==text)changes.push({key,expect:b?.text??null,text,deletedVisit})
    if(text===null)delete state.base[key]
    else state.base[key]={text,at:x.at}
   }
   // 先に端末へ書く。逆順で中断すると、届いていない記録を削除と誤解する。
   connection.assertCurrent()
   if(changes.length){await local.apply(changes,connection.assertCurrent);changed=true}
   connection.assertCurrent()
   state.rev=page.rev
   await store.save(state)
   if(!page.more)return {changed}
  }
 }
 function batches(state){
  const rows=Object.entries(state.base).filter(([,b])=>b.dirty&&!b.held).sort(([,a],[,b])=>(a.text!==null)-(b.text!==null))
  const out=[]
  let size=0
  for(const row of rows){
   const bytes=(row[1].text?.length||0)*3+300
   if(!out.length||out.at(-1).length>=200||size+bytes>700000){out.push([]);size=0}
   out.at(-1).push(row)
   size+=bytes
  }
  return out
 }
 async function send(state,connection){
  let clean=true,changed=false
  const queue=batches(state)
  while(queue.length){
   const rows=queue.shift(),r=await connection.push(rows.map(([key,b])=>itemOf(key,b)),state.rev)
   connection.assertCurrent()
   if(r.error==='invalid'){
    if(rows.length>1){const half=rows.length>>1;queue.unshift(rows.slice(0,half),rows.slice(half))}
    else{rows[0][1].held=true;await store.save(state)}
    continue
   }
   if(r.error)return {error:r.error,clean,changed}
   const rejected=(r.deleted_visits||[]).map(id=>({key:'v:'+id,text:null,deletedVisit:true}))
   if(rejected.length){
    await local.apply(rejected,connection.assertCurrent)
    changed=true
    for(const {key} of rejected)delete state.base[key]
   }
   connection.assertCurrent()
   const acknowledged=rows.filter(([key,b])=>b.text===null&&key!=='n:n').map(([key])=>key)
   for(const [key,b] of rows)if(b.text===null)delete state.base[key];else{delete b.dirty}
   if(r.clean&&clean)state.rev=r.rev
   else clean=false
   await store.save(state)
   if(acknowledged.length)await local.forgetDeletions?.(acknowledged)
  }
  return {clean,changed}
 }
 async function run(uid,state,connection){
  if(state?.owner!==uid)return {error:'owner'}
  const replay=await replayVisitDeletions(state,connection)
  if(replay.error)return replay
  let changed=replay.changed
  for(let i=0;i<3;i++){
   const got=await receive(state,connection)
   changed||=got.changed
   if(got.error)return {error:got.error,changed}
   const sent=await send(state,connection)
   changed||=sent.changed
   if(sent.error)return {error:sent.error,changed}
   if(sent.clean)break
  }
  return {changed}
 }
 return {
  status:()=>lock(async()=>{const s=await store.load();return {owner:s?.owner||null,...counts(s)}}),
  track:()=>lock(async()=>{const s=await fresh();return {owner:s?.owner||null,...counts(s)}}),
  run:uid=>lock(async()=>run(uid,await fresh(),api(uid))),
  adopt:uid=>lock(async()=>{
   const connection=api(uid)
   const remote=new Map(),deletedVisits=new Set()
   let since=0
   for(;;){
    const page=await connection.pull(since)
    if(page.error)return {error:page.error}
    for(const x of page.items){
     const key=x.kind+':'+x.id
     if(x.deleted){
      remote.delete(key)
      if(x.kind==='v')deletedVisits.add(key)
     }else remote.set(key,{text:remoteText(x),at:x.at})
    }
    since=page.rev
    if(!page.more)break
   }
   const {rows,generation,deletions}=await local.read()
   for(const key of deletedVisits)rows.delete(key)
   const {base,changes}=join(rows,remote,now())
   for(const key of deletedVisits)changes.push({key,text:null,deletedVisit:true})
   connection.assertCurrent()
   if(deletions?.size)await local.forgetDeletions?.([...deletions])
   if(changes.length)await local.apply(changes,connection.assertCurrent)
   connection.assertCurrent()
   const state={owner:uid,rev:since,base,generation:generation.id,visitDeletionsReplayed:true}
   await store.save(state)
   return {...await run(uid,state,connection),changed:true}
  }),
  forget:uid=>lock(async()=>{
   if((await store.load())?.owner===uid)await store.save(null)
  }),
  // 未保管の記録は残す。同期解除後にも読み直して消去できなかった記録を検出する。
  erase:(uid,assertCurrent)=>lock(async()=>{
   const state=await fresh()
   const {pending,held}=counts(state)
   if(state?.owner!==uid||pending||held)return 'blocked'
   const {rows,generation}=await local.read()
   if(generation.id!==state.generation||rows.size!==Object.keys(state.base).length||
      [...rows].some(([key,text])=>state.base[key]?.text!==text))return 'blocked'
   assertCurrent()
   // Detach first. If local deletion is interrupted, no later sync may
   // interpret the missing device records as deletions to send to the cloud.
   await store.save(null)
   assertCurrent()
   await local.apply([...rows].map(([key,text])=>({key,expect:text,text:null})),assertCurrent)
   return (await local.read()).rows.size?'remaining':'cleared'
  })
 }
}

import {today,validDay} from './visits.mjs'
import {replaceAll,snapshot} from './store.mjs'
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
export function settings(view,refresh,canWrite,restore=replaceAll){
 view.innerHTML='<div class="hero"><h1>設定</h1></div><h2>記録のバックアップ</h2><p>記録はこのブラウザだけに保存されます。サイトデータの削除やURL変更に備えて、定期的に保存してください。感想を含むJSONファイルは暗号化されません。</p><button id="download" class="primary">JSONを保存</button><label>バックアップから復元<input type="file" accept=".json,application/json"></label><p role="status" id="feedback"></p>'
 view.querySelector('input').disabled=!canWrite
 const msg=view.querySelector('#feedback')
 view.querySelector('#download').onclick=async()=>{
  try{
   const data=JSON.stringify({version:1,...await snapshot()},null,2)
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}))
   a.download='stampbook-'+today()+'.json'
   document.body.append(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }catch{msg.textContent='記録を読み出せません。'}
 }
 view.querySelector('input').onchange=async e=>{
  if(!canWrite||e.target.disabled)return
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  e.target.disabled=true
  try{
  try{
   const data=validateBackup(JSON.parse(await file.text()))
   if(!confirm('訪問 '+data.visits.length+' 件、行きたい '+data.wanted.length+' 件で現在の全記録を置き換えますか？')){
    msg.textContent='復元を取り消しました。';return
   }
   await restore(data)
  }catch{msg.textContent='復元できません。元の記録は変更していません。';return}
  try{await refresh();msg.textContent='復元しました。'}
  catch{canWrite=false;msg.textContent='復元後の読み込みに失敗しました。再読込してください。'}
  }finally{e.target.disabled=!canWrite}
 }
}

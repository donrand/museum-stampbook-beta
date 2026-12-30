import {validateBackup} from './backup.mjs'
import {today} from './visits.mjs'
import {addAll,snapshot} from './store.mjs'

// MSB1 + z(圧縮)かj(非圧縮) . 確認用8桁 . 本体。発行済みのコードを読めなくする変更はしない。
const limit=20_000_000
function checksum(text){
 let h=0x811c9dc5
 for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),0x01000193)
 return (h>>>0).toString(16).padStart(8,'0')
}
function toBase64(bytes){
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
const fromBase64=text=>Uint8Array.from(atob(text.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
async function through(bytes,stream){
 const reader=new Blob([bytes]).stream().pipeThrough(stream).getReader()
 const chunks=[]
 let size=0
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  size+=value.length
  if(size>limit){await reader.cancel();throw Error('コードが大きすぎます')}
  chunks.push(value)
 }
 return new Uint8Array(await new Blob(chunks).arrayBuffer())
}
function compressor(){
 try{return new CompressionStream('deflate-raw')}catch{return null}
}
export async function encodeBook({visits,wanted,nickname=''}){
 const names={}
 for(const {qid,name} of [...wanted,...visits])names[qid]=name
 const json=JSON.stringify([names,visits.map(v=>[v.qid,v.day,v.note||'',...(v.show||v.fav?[v.show||'',v.fav?1:0]:[])]),wanted.map(m=>m.qid),nickname,
  Object.fromEntries(wanted.filter(m=>m.memo).map(m=>[m.qid,m.memo]))])
 let bytes=new TextEncoder().encode(json)
 const stream=compressor()
 if(stream)bytes=await through(bytes,stream)
 const body=toBase64(bytes)
 return 'MSB1'+(stream?'z':'j')+'.'+checksum(body)+'.'+body
}
export async function decodeBook(text){
 const source=text.trim()
 if(source.startsWith('{'))return {...validateBackup(JSON.parse(source)),nickname:''}
 const match=/^MSB1([zj])\.([0-9a-f]{8})\.([\w-]+)$/.exec(source.replace(/\s/g,''))
 if(!match||checksum(match[3])!==match[2])throw Error('コードが途中で切れているか、正しくありません')
 let bytes=fromBase64(match[3])
 if(match[1]==='z')bytes=await through(bytes,new DecompressionStream('deflate-raw'))
 const [names,visits,wanted,nickname,memos={}]=JSON.parse(new TextDecoder().decode(bytes))
 return {...validateBackup({version:1,
  visits:visits.map(([qid,day,note,show,fav])=>({id:crypto.randomUUID(),qid,name:names[qid],day,note,show,fav:Boolean(fav)})),
  wanted:wanted.map(qid=>({qid,name:names[qid],memo:memos[qid]}))
 }),nickname:typeof nickname==='string'?nickname:''}
}
// 一方が他方の書き足しなら長い方、食い違うならnull。
const extended=(a='',b='')=>a.startsWith(b)?a:b.startsWith(a)?b:null
export function merge(now,old){
 const show=extended(now.show,old.show),note=extended(now.note,old.note)
 return show===null||note===null?null:{...now,note,...(show&&{show}),...((now.fav||old.fav)&&{fav:true})}
}
export const same=(a,b)=>(a.note||'')===(b.note||'')&&(a.show||'')===(b.show||'')&&Boolean(a.fav)===Boolean(b.fav)
export function missing(current,incoming){
 // 同じ日に同じ感想で再訪した記録もあるため、1件ずつ対応させる。
 const left=new Map()
 for(const v of current.visits){
  const key=v.qid+v.day
  left.set(key,[...left.get(key)||[],v])
 }
 function take(v,fits){
  const rows=left.get(v.qid+v.day)||[],i=rows.findIndex(fits)
  return i<0?null:rows.splice(i,1)[0]
 }
 const edits={visits:[],wanted:[]}
 const visits=incoming.visits.filter(v=>!take(v,x=>same(x,v))).filter(v=>{
  const found=take(v,x=>merge(x,v))
  if(!found)return true
  const merged=merge(found,v)
  if(!same(found,merged))edits.visits.push(merged)
  return false
 })
 const saved=new Map(current.wanted.map(m=>[m.qid,m]))
 for(const {qid,memo} of incoming.wanted)if(memo&&saved.has(qid)&&!saved.get(qid).memo)edits.wanted.push({...saved.get(qid),memo})
 return {visits,wanted:incoming.wanted.filter(m=>!saved.has(m.qid)),edits}
}

const changed=({edits})=>edits.visits.length+edits.wanted.length
export function transferPanel(root,{getNickname,restoreNickname,refresh,canWrite}){
 root.innerHTML=`<details class="transfer"><summary>記録を残す・引き継ぐ（移行コード）</summary>
 <section><h2>コードを発行</h2>
  <p>すべての記録を1本のコードにします。保管しておけば、機種変更のあとでも復元できます。</p>
  <button id="issue" class="primary">移行コードを発行</button>
  <div id="issued" hidden><label>あなたの移行コード<textarea id="code" rows="5" readonly></textarea></label>
   <div class="actions"><button id="copy">コピー</button><button id="save-code">ファイルに保存</button></div></div>
  <p role="status" id="issue-status"></p>
  <p class="source">記録が増えたら発行し直してください。コードを持つ人は感想やメモも読めるため、大切に保管してください。</p></section>
 <section><h2>コードから復元</h2>
  <p>今ある記録は残し、足りない記録だけを追加します。</p>
  <label>移行コード<textarea id="paste" rows="4" autocomplete="off" spellcheck="false" placeholder="MSB1…"></textarea></label>
  <label>保存したファイルから読み込む<input type="file" accept=".txt,.json,text/plain,application/json"></label>
  <div class="actions"><button id="inspect">内容を確認</button><button id="restore" class="primary" hidden>追加する</button></div>
  <p role="status" id="restore-status"></p></section></details>`
 const el=s=>root.querySelector(s)
 const code=el('#code'),paste=el('#paste'),restore=el('#restore'),file=el('input[type=file]')
 const say=(s,text)=>{el(s).textContent=text}
 let ready=null
 el('#issue').onclick=async()=>{
  try{
   const book=await snapshot()
   code.value=await encodeBook({...book,nickname:getNickname()})
   el('#issued').hidden=false
   say('#issue-status',`訪問 ${book.visits.length} 件、行きたい ${book.wanted.length} 件を ${code.value.length.toLocaleString()} 文字のコードにしました。`)
  }catch{say('#issue-status','コードを発行できませんでした。再読み込みしてお試しください。')}
 }
 el('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(code.value);say('#issue-status','コピーしました。メモアプリなどに貼り付けて保管してください。')}
  catch{code.focus();code.select();say('#issue-status','自動でコピーできませんでした。選択されたコードを手動でコピーしてください。')}
 }
 el('#save-code').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([code.value],{type:'text/plain'}))
  a.download='museum-stampbook-'+today()+'.txt'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 function reset(){ready=null;restore.hidden=true;say('#restore-status','')}
 paste.oninput=reset
 file.onchange=async()=>{
  reset()
  const chosen=file.files[0]
  if(!chosen)return
  try{paste.value=await chosen.text();await inspect()}
  catch{say('#restore-status','ファイルを読み込めませんでした。')}
  file.value=''
 }
 async function inspect(){
  reset()
  const text=paste.value
  if(!text.trim())return say('#restore-status','移行コードを貼り付けてください。')
  if(!canWrite)return say('#restore-status','このブラウザでは記録を保存できないため、復元できません。')
  let incoming,add
  try{incoming=await decodeBook(text)}
  catch{return say('#restore-status','コードを読み取れません。途中で切れていないか確認してください。記録は変更していません。')}
  try{add=missing(await snapshot(),incoming)}
  catch{return say('#restore-status','今の記録を読み取れません。再読み込みしてください。')}
  if(text!==paste.value)return
  const name=getNickname()?'':incoming.nickname
  const edits=changed(add)
  if(!add.visits.length&&!add.wanted.length&&!edits&&!name)return say('#restore-status','すべて登録済みです。追加する記録はありません。')
  ready={incoming,name}
  restore.hidden=false
  say('#restore-status',`訪問 ${add.visits.length} 件、行きたい ${add.wanted.length} 件${name?'、ニックネーム「'+name+'」':''}を追加します。${edits?`今ある記録 ${edits} 件に、足りない内容を書き足します。`:''}`)
 }
 el('#inspect').onclick=inspect
 restore.onclick=async()=>{
  if(!ready)return
  const {incoming,name}=ready
  ready=null
  restore.disabled=true
  let add
  try{add=missing(await snapshot(),incoming);await addAll(add)}
  catch{restore.disabled=false;reset();return say('#restore-status','復元できませんでした。元の記録は変更していません。')}
  const named=!name||restoreNickname(name)
  await refresh(`訪問 ${add.visits.length} 件、行きたい ${add.wanted.length} 件を追加しました。${changed(add)?`${changed(add)} 件に内容を書き足しました。`:''}${named?'':'ニックネームは保存できませんでした。'}`)
 }
}

import {createPassport,SignedOut} from './passport.mjs'
import {createSync,textOf,recordOf} from './sync.mjs'
import {snapshot,snapshotWithGeneration,applyChanges,forgetDeletions} from './store.mjs'
import {nickname,setNickname,storedNickname} from './member.mjs'
import {esc} from './ui.mjs'

const local={
 forgetDeletions,
 async read(){
  const {visits,wanted,generation,deletions}=await snapshotWithGeneration(),name=storedNickname()
  const rows=new Map([...visits.map(v=>['v:'+v.id,textOf('v',v)]),...wanted.map(m=>['w:'+m.qid,textOf('w',m)]),...(name?[['n:n',textOf('n',{name})]]:[])])
  return {rows,generation,deletions:new Set(deletions),nicknameCleared:name===''}
 },
 async apply(changes,assertCurrent){
  await applyChanges(changes.filter(c=>c.key[0]!=='n').map(({key,expect,text,deletedVisit})=>({kind:key[0],id:key.slice(2),value:recordOf(key,text),
   keep:now=>deletedVisit||textOf(key[0],now)===expect})),assertCurrent)
  assertCurrent?.()
  const name=changes.find(c=>c.key[0]==='n')
  if(name&&(textOf('n',nickname()?{name:nickname()}:null))===name.expect)setNickname(recordOf('n:n',name.text)?.name||'')
 }
}
// 同期の目印は、訪問記録とは別のデータベースに置く。
function shelf(mode,work){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('stampbook-sync',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('state')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('state',mode),req=work(tx.objectStore('state'))
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(tx.error)
   db.close()
  }
 })
}
const store={load:()=>shelf('readonly',s=>s.get('state')).then(x=>x||null),save:state=>shelf('readwrite',s=>s.put(state,'state'))}
let chain=Promise.resolve()
function lock(work){
 if(navigator.locks)return navigator.locks.request('stampbook-sync',work)
 const next=chain.then(work)
 chain=next.catch(()=>{})
 return next
}
const reasons={
 rate:'保管が混み合っています。1分ほどで自動で続けます。',daily:'1日に保管できる量に達しました。翌日に自動で続けます。',
 quota:'保管できる上限に達しました。新しい記録はこの端末に残ります。',paused:'ただいま保管を停止しています。記録はこの端末に残ります。',
 network:'保管先とつながると、自動で保管します。'}
export const stateText=({pending,held,stop,busy})=>{
 const over=held?`${held} 件は文字数などの上限を超えるため、この端末だけに残しています。`:''
 if(stop)return (pending?`${pending} 件が未保管です。`:'')+reasons[stop]+over
 return busy||pending?'保管しています…':over||'すべて保管済み'
}
export function createVault(config,{changed}){
 if(config.origin&&location.origin!==config.origin){
  try{
   localStorage.removeItem('museum-stampbook:session')
   localStorage.removeItem('museum-stampbook:login')
  }catch{}
  return {
   async start(){
    if(/[#&](id_token|error)=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)
    return false
   },
   touch:()=>{},
   panel(element){
    element.innerHTML='<p>このURLでは記録を端末に保存できます。Google連携は<a href="'+esc(config.origin)+'/">新しい公開サイト</a>でご利用ください。端末内の記録は移行コードで引き継げます。</p>'
   }
  }
 }
 const passport=createPassport(config),sync=createSync({local,store,api:passport.forUser,lock})
 let root=null,info={owner:null,pending:0,held:0},stop='',busy=false,leaving=false,message='',screen='',timer=0,failures=0,last=0
 const uid=()=>passport.user()?.id
 const button=(id,label,kind='')=>`<button id="${id}"${kind?` class="${kind}"`:''}>${label}</button>`
 function later(ms){clearTimeout(timer);timer=setTimeout(work,ms)}
 async function attempt(action){
  if(busy)return
  busy=true;stop='';draw()
  try{
   const r=await action()
   stop=r?.error||''
   failures=0;last=Date.now()
   if(r?.changed)await changed()
   if(stop&&stop!=='owner')later(stop==='rate'?61000:3600000)
  }catch(e){
   if(e instanceof SignedOut)message='ログインの期限が切れました。もう一度ログインしてください。'
   else{stop='network';later(Math.min(300000,5000*2**failures++))}
  }
  busy=false
  info=await sync.status().catch(()=>info)
  if(stop==='owner')stop=''
  draw()
 }
 async function work(){
  const owner=uid()
  if(!owner||leaving)return
  if(info.owner===owner)return attempt(()=>sync.run(owner))
  if(!info.owner&&!(await local.read()).rows.size&&uid()===owner)return attempt(()=>sync.adopt(owner))
  draw()
 }
 const settings=()=>'<details><summary>アカウントの設定</summary>'+button('del','保管した記録を削除','danger')+'</details>'
 const views={
  login:()=>`<h2>記録を保管する</h2><p>ログインすると、機種変更をしても記録が戻ります。</p>${info.owner&&info.pending?`<p>${info.pending} 件が未保管です。</p>`:''}
   <div class="actions">${button('login','Googleでログイン','primary')}</div><p><small>感想やメモも運営者のデータベースに保存されます。<button id="about" class="link">保存する内容</button></small></p>`,
  first:async()=>{
   const {visits,wanted}=await snapshot()
   return `<h2>この端末の記録を保管しますか？</h2>${info.owner?'<p>別のアカウントで保管した記録です。このアカウントにも保管します。</p>':''}
   <p><b class="count">訪問 ${visits.length} 件</b><br>行きたい ${wanted.length} 館</p><p class="mail">${esc(passport.user().email)}</p>
   <div class="actions">${button('keep','保管する','primary')}${button('skip','今はしない')}</div>${settings()}`},
  home:()=>`<h2>記録の保管</h2><p class="state${stop||info.pending||info.held||busy?' wait':''}" role="status">${stateText({...info,stop,busy})}</p><p class="mail">${esc(passport.user().email)}</p>
   <details><summary>アカウントの設定</summary><div class="actions">${button('out','ログアウト')}${button('del','保管した記録を削除','danger')}</div></details>`,
  out:()=>{
   const wait=info.pending||info.held
   return `<h2>ログアウトしますか？</h2><label class="choice"><input type="radio" name="leave" value="keep" checked><span>この端末に記録を残す</span></label>
   <label class="choice"><input type="radio" name="leave" value="erase"${wait?' disabled':''}><span>この端末の記録を消す<small>${wait?'未保管の記録があるため選べません':'保管した記録は残ります'}</small></span></label>
   <div class="actions">${button('leave','ログアウト','primary')}${button('back','キャンセル')}</div>`},
  del:()=>`<h2>保管した記録を削除しますか？</h2><p>保管した記録とアカウントを削除します。元に戻せません。</p><p>この端末の記録は残ります。</p>
   <div class="actions">${button('erase','削除する','danger')}${button('back','キャンセル')}</div>`
 }
 let turn=0
 async function draw(){
  if(!root?.isConnected)return
  const me=++turn,owner=uid(),name=!owner?'login':screen||(info.owner!==owner&&!busy?'first':'home')
  const open=root.querySelector('details')?.open
  const html=await views[name]()
  if(me!==turn||!root.isConnected||uid()!==owner)return
  // 確認画面を開いている間は、選んだ内容を消さない。
  if(root.dataset.screen===name&&(name==='out'||name==='del')&&!message)return
  root.dataset.screen=name
  root.innerHTML=`<section class="vault">${html}<p id="vault-message" role="status"></p></section>`
  root.querySelector('#vault-message').textContent=message
  if(open&&root.querySelector('details'))root.querySelector('details').open=true
  for(const b of root.querySelectorAll('button'))b.onclick=()=>press(b,owner)
 }
 const actions={
  async login(){location.assign(await passport.loginUrl(new URL('./',location.href).href))},
  about(){location.assign('./privacy.html#record')},
  keep:owner=>attempt(()=>sync.adopt(owner)),
  async skip(){await passport.logout()},
  out(){screen='out'},del(){screen='del'},back(){screen=''},
  async leave(owner){
   leaving=true
   try{
    let remaining=false
    if(root.querySelector('[value=erase]').checked){
     const result=await sync.erase(owner,passport.forUser(owner).assertCurrent)
     if(result==='blocked'){message='未保管の記録があるため、消しませんでした。';return}
     remaining=result==='remaining'
     await changed()
    }
    clearTimeout(timer)
    if(uid()===owner)await passport.logout()
    screen='';stop=''
    if(remaining)message='この端末に消去できなかった記録が残っています。マイページでご確認ください。'
   }finally{leaving=false}
  },
  async erase(owner){
   clearTimeout(timer)
   const connection=passport.forUser(owner)
   await lock(()=>connection.deleteAccount())
   await sync.forget(owner)
   screen='';stop='';message='保管した記録とアカウントを削除しました。'
  }
 }
 async function press(b,owner){
  if(uid()!==owner){screen='';return draw()}
  message=''
  root.querySelector('#vault-message').textContent=''
  for(const x of root.querySelectorAll('button'))x.disabled=true
  try{await actions[b.id](owner)}
  catch(e){message=e instanceof SignedOut?'もう一度ログインしてください。':'完了できませんでした。通信を確認して、もう一度お試しください。'}
  info=await sync.status().catch(()=>info)
  root.dataset.screen=''
  if(b.id!=='login'||message)await draw()
 }
 addEventListener('storage',e=>{
  if(e.key===(config.origin?'museum-stampbook:cookie-account':'museum-stampbook:session')||e.key===null){screen='';draw()}
 })
 addEventListener('online',()=>{if(stop==='network')later(0)})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>60000&&(!stop||stop==='network'))later(0)})
 return {
  // ログイン画面から戻ったところならtrue。
  async start(){
   const address={hash:location.hash}
   // ログインの証明を、住所欄と履歴に残さない。
   if(/[#&](id_token|error)=/.test(address.hash))history.replaceState(null,'',location.pathname)
   const result=await passport.finish(address)
   if(result!==null)message=result
   info=await sync.track().catch(()=>info)
   later(0)
   return result!==null
  },
  async touch(){
   info=await sync.track().catch(()=>info)
   draw()
   if(uid()&&info.pending&&(!stop||stop==='network'||stop==='quota'))later(1500)
  },
  panel(element){root=element;draw()}
 }
}
export const privacy=`<p>ログインしない場合、ニックネーム・訪問記録・感想・行きたい館・メモは、お使いのブラウザにだけ保存され、外部には送信されません。機種変更やホーム画面への追加の前に、「マイページ」で移行コードを発行してください。</p>
<p>Googleでログインすると、上の記録と、Googleから受け取るメールアドレスなどのアカウント情報を、運営者が管理するデータベース（Supabase、アメリカ）に保存します。機種変更のあとも記録を戻せるようにするためです。ほかの利用者には見えませんが、運営者は管理のために見られる立場にあります。位置情報は保存しません。「マイページ」のアカウントの設定から、いつでも削除できます。障害に備えて毎日取る控えには、削除のあとも最長30日残ります。</p>`

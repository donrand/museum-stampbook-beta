import {home} from './news.mjs'
import {storageMode} from './capabilities.mjs'
import {guide,loadGuide} from './guide.mjs'
import {settings} from './backup.mjs'
import {esc,$,notice,stamp} from './ui.mjs'
import {filterMuseums} from './search.mjs'
import {drawMap} from './map.mjs'
const view=$('#view'),dialog=$('dialog')
let items=[],prefs={},query='',pref='',mode='一覧',limit=36
import {record,book,regions,calendar,discardDraft} from './book.mjs'
import {snapshot} from './store.mjs'
let statusFilter='',page='ホーム',readable=false,modeInfo=storageMode(window,false)
const lookup=q=>items.find(x=>x.qid===q)||state.wanted.find(x=>x.qid===q)||state.visits.find(x=>x.qid===q)
async function sync(){
 try{
  Object.assign(state,await snapshot())
  readable=true
 }catch(e){
  readable=false
  throw e
 }finally{
  modeInfo=storageMode(window,readable)
  notice(modeInfo.reason?'閲覧モード　'+modeInfo.reason:'')
 }
}
function render(){
 const labels=['ホーム','探す','スタンプ帳','行きたい','履歴','設定']
 $('nav').innerHTML=labels.map(s=>'<button data-page="'+s+'" class="'+(page===s?'on':'')+'">'+s+'</button>').join('')
 for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{page=b.textContent;render();window.scrollTo(0,0)}
 if(page==='探す'&&!items.length){view.innerHTML='館データを読み込めません。<button id="retry">再読込</button>';$('#retry').onclick=load}
 else if(page==='ホーム')home(view,items,prefs,state,readable)
 else if(page==='探す')search()
 else if(page==='設定')settings(view,sync,modeInfo.canWrite)
 else if(!readable)view.textContent='保存状態を確認できません。再読込してください。'
 else {
  view.innerHTML='<div class="hero">'+book(page,state,lookup,card)+'</div>'
  if(page==='スタンプ帳')view.querySelector('.grid').insertAdjacentHTML('beforebegin',regions(items,prefs,state.visits))
  if(page==='履歴'){
   view.querySelector('h1').insertAdjacentHTML('afterend','<section id="calendar" aria-label="訪問カレンダー"></section>')
   calendar($('#calendar'),state.visits,lookup,card)
  }
 }
}
const state={visits:[],wanted:[]}
const card=m=>'<button class="card" data-q="'+m.qid+'">'+stamp(m)+'<span><small>'+esc(prefs[m.pref]||'地域未確認')+'</small><b>'+esc(m.name)+'</b></span><em>›</em></button>'
function detail(m){
 $('#sheet').innerHTML='<button class="close" aria-label="閉じる">×</button><div class="identity">'+stamp(m)+'<small>'+esc(prefs[m.pref]||'地域未確認')+'</small><h2>'+esc(m.name)+'</h2></div><div id="record"></div><div id="guide"></div>'
 $('.close').onclick=()=>{if(discardDraft())dialog.close()}
 dialog.oncancel=e=>{if(!discardDraft())e.preventDefault()}
 if(modeInfo.canWrite)record(m,state,async()=>{
  await sync()
  if(page!=='探す')render()
  else if(statusFilter)results()
  if(dialog.open&&dialog.dataset.q===m.qid)detail(m)
 })
 else $('#record').textContent=modeInfo.reason
 dialog.dataset.q=m.qid
 const box=$('#guide')
 loadGuide().then(data=>{if(box.isConnected)box.innerHTML=guide(data?.[m.qid])})
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function results(){
 const filtered=filterMuseums(items,query,pref,statusFilter,state.visits)
 const out=$('#results')
 $('#count').textContent=filtered.length.toLocaleString()+' 館'
 if(!filtered.length){
  out.innerHTML='<p class="empty">該当する美術館がありません。<button id="clear">条件を解除</button></p>'
  $('#clear').onclick=()=>{query=pref=statusFilter='';search()}
  return
 }
 const unmapped=filtered.filter(m=>m.lat==null)
 if(mode==='一覧'||unmapped.length===filtered.length){
  const hint=mode==='地図'?'<p>地図に表示できない館です。下の一覧から選んでスタンプを押せます。</p>':''
  out.innerHTML=hint+'<div class="grid">'+filtered.slice(0,limit).map(card).join('')+'</div>'+(filtered.length>limit?'<button id="more">もっと見る</button>':'')
  if($('#more'))$('#more').onclick=()=>{limit+=36;results()}
 }else{
  const other=unmapped.length?'<details><summary>地図にない '+unmapped.length+' 館から選ぶ</summary>'+unmapped.map(card).join('')+'</details>':''
  out.innerHTML='<div class="maps"><div id="map"></div><div><div id="near"></div>'+other+'</div></div>'
  drawMap($('#map'),filtered,near=>{
   if(near.length===1)detail(near[0])
   else $('#near').innerHTML=near.map(card).join('')
  })
 }
}
function search(){
 view.innerHTML='<div class="hero"><small>MUSEUM PASSPORT　 /　 JAPAN</small><h1>美術館を探す</h1><p>訪れた館を選び、「スタンプを押す」で訪問日を記録できます。位置情報は不要です。</p></div><div class="fields"><input aria-label="館名" type="search" placeholder="美術館名で検索"><select aria-label="都道府県"><option value="">全国すべて</option>'+Object.keys(prefs).sort().map(c=>'<option value="'+c+'">'+esc(prefs[c])+'</option>').join('')+'</select></div><div class="row"><div class="stats"><b id="count"></b><select id="visitFilter" aria-label="訪問状況"><option value="">すべて</option><option value="visited">訪問済み</option><option value="new">未訪問</option></select></div><div class="tabs"><button>一覧</button><button>地図</button></div></div><div id="results"></div>'
 const input=$('input'),select=$('select')
 const filter=$('#visitFilter')
 filter.disabled=!readable
 if(!readable)statusFilter=''
 filter.value=statusFilter
 filter.onchange=()=>{statusFilter=filter.value;limit=36;results()}
 input.value=query;select.value=pref
 input.oninput=()=>{query=input.value;limit=36;results()}
 select.onchange=()=>{pref=select.value;limit=36;results()}
 for(const b of document.querySelectorAll('.tabs button')){
  b.classList.toggle('on',mode===b.textContent)
  b.onclick=()=>{mode=b.textContent;search()}
 }
 results()
}
view.onclick=e=>{
 const q=e.target.closest('[data-q]')?.dataset.q
 if(q)detail(lookup(q))
}
async function load(){
 try{
  ;[items,prefs]=await Promise.all(['museums','prefs'].map(async name=>{
   const r=await fetch('./data/'+name+'.json',{cache:'no-cache'})
   if(!r.ok)throw Error()
   return r.json()
  }))
  $('#date').textContent='　'+items[0].asOf+' 取得'
  await sync().catch(()=>{})
  render()
 }catch(e){
  console.error(e)
  await sync().catch(()=>{})
  render()
  view.innerHTML='館データを読み込めません。<button id="retry">再読込</button>'
  $('#retry').onclick=load
 }
}
load()

async function offlineSetup(){
 const info=$('#offline')
 try{
  if(!('serviceWorker' in navigator))throw Error()
  await navigator.serviceWorker.register('./sw.js',{scope:'./'})
  await navigator.serviceWorker.ready
  const update=()=>{info.textContent=(navigator.onLine?'オフライン利用の準備完了':'オフラインで利用中')+'　外部リンクの表示には通信が必要です。'}
  window.addEventListener('online',update)
  window.addEventListener('offline',update)
  update()
 }catch{info.textContent='この環境ではオフライン利用の準備ができませんでした。'}
}
offlineSetup()

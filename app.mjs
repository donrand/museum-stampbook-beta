import {home} from './news.mjs'
import {storageMode} from './capabilities.mjs'
import {guide,loadGuide} from './guide.mjs'
import {settings} from './backup.mjs'
import {esc,$,notice,stamp} from './ui.mjs'
import {filterMuseums,nearbyMuseums,hasCoordinates,regionalPicks,eligibleDestination} from './search.mjs'
import {today} from './visits.mjs'
import {drawMap} from './map.mjs'
const view=$('#view'),dialog=$('dialog')
let items=[],prefs={},query='',pref='',mode='一覧',limit=36
import {record,book,regions,calendar,discardDraft} from './book.mjs'
import {snapshot} from './store.mjs'
let statusFilter='',page='ホーム',readable=false,modeInfo=storageMode(window,false)
const regionKey='museum-stampbook:home-prefecture'
let recommendationPref='',randomMuseum=null
let savedOnly=false,previousPick=null
let savedIds=new Set(),visitedIds=new Set()
let nearbyCenter=null,nearbyRadius=30,locating=false,locationMessage='',locationRequest=0
const lookup=q=>items.find(x=>x.qid===q)||state.wanted.find(x=>x.qid===q)||state.visits.find(x=>x.qid===q)
async function sync(){
 try{
  Object.assign(state,await snapshot())
  savedIds=new Set(state.wanted.map(m=>m.qid))
  visitedIds=new Set(state.visits.map(v=>v.qid))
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
const statusLabels={review:'再開状況を確認中',temporarily_closed:'休館中',closed:'閉館',relocated:'移転先を確認してください'}
function museumLabel(m){
 const labels=[prefs[m.pref]||'地域未確認']
 if(m.distanceKm!=null)labels.push('約 '+m.distanceKm.toFixed(1)+' km')
 if(statusLabels[m.status])labels.push(statusLabels[m.status])
 return esc(labels.join(' · '))
}
function markers(qid){
 if(!readable||page!=='探す')return ''
 const saved=savedIds.has(qid)?'<span class="saved-marker">行きたい</span>':''
 const visited=visitedIds.has(qid)?'<span class="visited-marker">訪問済み</span>':''
 return saved+visited
}
function card(m){
 return `<button class="card" data-q="${m.qid}">${stamp(m)}
  <span><small>${museumLabel(m)}</small><b>${esc(m.name)}</b>
  <span class="markers">${markers(m.qid)}</span></span><em>›</em></button>`
}
function pickMuseum(destinations,previous){
 const pool=destinations.length>1?destinations.filter(m=>m.qid!==previous?.qid):destinations
 return pool[Math.floor(Math.random()*pool.length)]
}
function renderRecommendations(){
 const picks=regionalPicks(items,recommendationPref,state.visits,state.wanted,today())
 $('#regional-museums').innerHTML=recommendationPref?(picks.map(card).join('')||'<p>現在この地域のおすすめはありません。</p>'):''
}
function renderDiscovery(expanded){
 const destinations=items.filter(eligibleDestination)
 $('.nearby-controls').insertAdjacentHTML('afterend',`<details id="discovery-panel" ${expanded?'open':''}>
  <summary>地域のおすすめ・全国からランダムに選ぶ</summary>
  <div class="discovery">
  <section><h2>地域のおすすめ</h2>
   <label for="recommendation-pref">登録する都道府県</label>
   <select id="recommendation-pref"><option value="">選択してください</option>${Object.keys(prefs).sort().map(code=>`<option value="${esc(code)}">${esc(prefs[code])}</option>`).join('')}</select>
   <p id="region-status" role="status"></p><div id="regional-museums" aria-live="polite"></div>
  </section>
  <section><h2>全国からランダムに選ぶ</h2>
   <button id="draw-museum" class="primary" ${destinations.length?'':'disabled'}>次に行く館を引く</button>
   <div id="random-museum" aria-live="polite"></div>
  </section>
  </div>
 </details>`)
 const select=$('#recommendation-pref'), random=$('#random-museum')
 select.value=recommendationPref
 const showRandom=()=>{random.innerHTML=randomMuseum?card(randomMuseum):''}
 select.onchange=()=>{
  recommendationPref=select.value
  try{
   if(recommendationPref)localStorage.setItem(regionKey,recommendationPref)
   else localStorage.removeItem(regionKey)
   $('#region-status').textContent=recommendationPref?'地域を保存しました。':'地域の登録を解除しました。'
  }catch{$('#region-status').textContent='地域を保存できませんでした。この画面では選んだ地域を表示します。'}
  renderRecommendations()
 }
 $('#draw-museum').onclick=()=>{
  randomMuseum=pickMuseum(destinations,randomMuseum)
  showRandom()
 }
 renderRecommendations()
 showRandom()
}
function detail(m){
 $('#sheet').innerHTML='<button class="close" aria-label="閉じる">×</button><div class="identity">'+stamp(m)+'<small>'+museumLabel(m)+'</small><h2>'+esc(m.name)+'</h2></div><div id="record"></div><div id="guide"></div>'
 $('.close').onclick=()=>{if(discardDraft())dialog.close()}
 dialog.oncancel=e=>{if(!discardDraft())e.preventDefault()}
 if(modeInfo.canWrite)record(m,state,async()=>{
  await sync()
  if(page!=='探す')render()
  else{
   renderRecommendations()
   if(statusFilter||savedOnly)results()
   for(const button of view.querySelectorAll('.card[data-q]')){
    button.querySelector('.markers').innerHTML=markers(button.dataset.q)
   }
  }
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
 const matches=filterMuseums(items,query,pref,statusFilter,state.visits,savedOnly?savedIds:null)
 const filtered=nearbyCenter?nearbyMuseums(matches,nearbyCenter,nearbyRadius):matches
 const destinations=filtered.filter(eligibleDestination)
 const draw=$('#draw-results')
 draw.disabled=!destinations.length
 draw.onclick=()=>{
  previousPick=pickMuseum(destinations,previousPick)
  detail(previousPick)
 }
 $('#reset-search').hidden=!(query||pref||statusFilter||nearbyCenter||savedOnly)
 const out=$('#results')
 const missing=nearbyCenter?matches.filter(m=>!hasCoordinates(m)).length:0
 $('#missing-coordinates').textContent=missing?('位置未確認の'+missing+'館は距離を計算できません。「距離条件を解除」で表示できます。'):''
 $('#count').textContent=filtered.length.toLocaleString()+' 館'
 if(!filtered.length){
  if(missing){
   out.innerHTML='<p class="empty">範囲内と確認できた館はありません。</p>'
   return
  }
  const message=savedOnly&&!savedIds.size?'館の詳細で「＋ 行きたい」を押すと、ここで絞り込めます。':'該当する美術館がありません。'
  out.innerHTML='<p class="empty">'+message+'<button id="clear">条件を解除</button></p>'
  $('#clear').onclick=resetSearch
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
function updateLocationControls(){
 const button=$('#find-nearby')
 if(!button)return
 button.disabled=locating
 button.textContent=nearbyCenter?'現在地を更新':'近くを検索'
 $('#nearby-radius').hidden=!nearbyCenter
 $('#stop-nearby').hidden=!nearbyCenter
 $('#location-status').textContent=locationMessage||(nearbyCenter?'現在地からの直線距離で表示しています。':'')
}
function clearLocation(){
 locationRequest++
 nearbyCenter=null
 locating=false
 locationMessage=''
 limit=36
}
function requestLocation(){
 if(locating)return
 if(!navigator.geolocation){
  locationMessage='このブラウザでは位置情報を利用できません。都道府県で検索できます。'
  updateLocationControls()
  return
 }
 locating=true
 const request=++locationRequest
 locationMessage='現在地を取得しています…'
 updateLocationControls()
 navigator.geolocation.getCurrentPosition(({coords})=>{
  if(request!==locationRequest)return
  nearbyCenter=coords
  locating=false
  locationMessage=''
  limit=36
  updateLocationControls()
  if($('#results'))results()
 },error=>{
  if(request!==locationRequest)return
  locating=false
  locationMessage=error.code===1?'位置情報の利用が許可されていません。':'現在地を取得できませんでした。もう一度お試しください。'
  if(nearbyCenter)locationMessage+=' 前回の位置で表示しています。'
  updateLocationControls()
 },{timeout:10000,maximumAge:0})
}
function resetSearch(){
 query=pref=statusFilter=''
 savedOnly=false
 clearLocation()
 search()
 $('.fields input').focus()
}
function search(){
 const discoveryExpanded=$('#discovery-panel')?.open
 if(!readable)savedOnly=false
 view.innerHTML=`<div class="search-heading">
  <h1>美術館を探す</h1>
  <p>スタンプは館の詳細から押せます。位置情報は不要です。</p>
 </div>
 <div class="fields">
  <input aria-label="館名" type="search" placeholder="美術館名で検索">
  <select aria-label="都道府県"><option value="">全国すべて</option>
   ${Object.keys(prefs).sort().map(c=>`<option value="${esc(c)}">${esc(prefs[c])}</option>`).join('')}
  </select>
 </div>
 <div class="row search-actions">
  <div class="stats"><b id="count" role="status"></b>
   <select id="visitFilter" aria-label="訪問状況">
    <option value="">すべて</option><option value="visited">訪問済み</option><option value="new">未訪問</option>
   </select>
  </div>
  <button id="draw-results">検索結果から1館引く</button>
  <div class="tabs"><button>一覧</button><button>地図</button></div>
 </div>
 <div id="results"></div>`
 const input=$('.fields input'),select=$('.fields select')
 $('.fields').insertAdjacentHTML('afterend',`<div class="nearby-controls">
  <button id="find-nearby" class="primary">近くを検索</button>
  <button id="saved-only" aria-pressed="${savedOnly}">行きたいのみ</button>
  <button id="reset-search" hidden>すべて解除</button>
  <select id="nearby-radius" aria-label="現在地からの検索範囲" hidden>
   <option value="10">10 km以内</option><option value="30">30 km以内</option><option value="100">100 km以内</option>
  </select>
  <button id="stop-nearby" hidden>距離条件を解除</button>
  <span id="location-status" role="status"></span>
  <span id="missing-coordinates" role="status"></span>
 </div>`)
 const savedButton=$('#saved-only')
 savedButton.disabled=!readable
 savedButton.onclick=()=>{
  savedOnly=!savedOnly
  savedButton.setAttribute('aria-pressed',String(savedOnly))
  limit=36
  results()
 }
 $('#reset-search').onclick=resetSearch
 renderDiscovery(discoveryExpanded)
 const radius=$('#nearby-radius')
 radius.value=nearbyRadius
 radius.onchange=()=>{nearbyRadius=Number(radius.value);limit=36;results()}
 $('#find-nearby').onclick=requestLocation
 $('#stop-nearby').onclick=()=>{
  clearLocation()
  updateLocationControls();results();$('#find-nearby').focus()
 }
 updateLocationControls()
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
  b.setAttribute('aria-pressed',String(mode===b.textContent))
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
  try{
   const saved=localStorage.getItem(regionKey)
   if(Object.hasOwn(prefs,saved))recommendationPref=saved
  }catch{}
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

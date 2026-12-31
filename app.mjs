import {home} from './news.mjs?v=20270101-ux4'
import {storageMode} from './capabilities.mjs'
import {guide,loadGuide} from './guide.mjs'
import {memberHeader,nickname,setNickname} from './member.mjs?v=20270101-ux4'
import {transferPanel} from './transfer.mjs'
import {gacha} from './gacha.mjs?v=20270101-ux4'
import {keepsake,badge,achievements} from './keepsake.mjs?v=20270101-ux4'
import {added} from './awards.mjs'
import {history,wishlist} from './shelf.mjs'
import {esc,$,notice,stamp,keepMemo} from './ui.mjs'
import {withPlaces,sortByCity,cities,filterMuseums,nearbyMuseums,hasCoordinates,eligibleDestination,isListedMuseum,mapLink} from './search.mjs?v=20270101-ux4'
import {axes,rate,filterRank,rankPanel,sortByRank,measures,measureText,sortByMeasure} from './rank.mjs?v=20270101-ux4'
import {today} from './visits.mjs'
import {passport} from './config.mjs'
import {quiz,weekend,museumShare,levelPanel,profilePanel,publicProfile,decodeProfile,decodeShare,types,storedType} from './growth.mjs?v=20270101-ux4'
const view=$('#view'),dialog=$('dialog')
let items=[],listed=[],prefs={},query='',pref='',city='',order='rank-desc',limit=36
import {record,book,calendar,discardDraft} from './book.mjs'
import {snapshot,toggleWanted} from './store.mjs'
let tab='スタンプ帳',settingsOpen=false
let works={}
let ranks=null,grade='',strength=''
let sharedProfile=null,sharedType=null,ignoreEmptyHash=false
function go(next){
 if(location.hash.startsWith('#s=')||location.hash.startsWith('#profile=')||location.hash.startsWith('#museum=')||location.hash.startsWith('#type=')){
  const url=new URL(location.href);url.hash=''
  try{history.replaceState(null,'',url.href)}catch{ignoreEmptyHash=true;location.hash=''}
 }
 sharedType=null
 page=next
 render()
 window.scrollTo(0,0)
}
async function saveFeatured(m,button){
 if(!modeInfo.canWrite)return notice(modeInfo.reason)
 if(keepMemo(state.wanted,m.qid))return
 button.disabled=true
 try{await toggleWanted(m);await sync();if(button.isConnected)render()}
 catch{button.disabled=false;notice('保存を確認できませんでした。再読み込みしてください。')}
}

let statusFilter='',page='ホーム',readable=false,modeInfo=storageMode(window,false)
let savedOnly=false
let savedIds=new Set(),visitedIds=new Set()
let outline=null
let nearbyCenter=null,nearbyRadius=30,locating=false,locationMessage='',locationRequest=0
const lookup=q=>items.find(x=>x.qid===q)||state.wanted.find(x=>x.qid===q)||state.visits.find(x=>x.qid===q)
let vault=null
async function sync(){
 await reload()
 vault?.touch()
}
async function reload(){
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
 const labels=['ホーム','探す','マイページ']
 const icons=['<path d="M3 10l9-7 9 7v10H3zM9 20v-7h6v7"/>','<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>','<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>']
 $('nav').innerHTML=labels.map((s,i)=>'<button data-page="'+s+'" class="'+(page===s?'on':'')+'"'+(page===s?' aria-current="page"':'')+'><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg><span>'+s+'</span></button>').join('')
 for(const b of document.querySelectorAll('nav button'))b.onclick=()=>go(b.dataset.page)
 if(page==='探す'&&!items.length){view.innerHTML='館データを読み込めません。<button id="retry">再読込</button>';$('#retry').onclick=load}
 else if(page==='ホーム'){
  home(view,listed,prefs,state,readable,saveFeatured,render)
  const section=document.createElement('div')
  section.className='growth-home'
  section.innerHTML='<section id="type-quiz" class="growth-panel"></section><section id="weekend" class="growth-panel"></section>'
  view.querySelector('.news-title').before(section)
  const shortcuts=document.createElement('div')
  shortcuts.className='home-shortcuts'
  shortcuts.innerHTML='<button id="quick-record" class="primary">訪問を記録する</button><button id="browse">美術館を探す</button>'
  view.querySelector('.mast').before(shortcuts)
  shortcuts.querySelector('#quick-record').onclick=startVisit
  shortcuts.querySelector('#browse').onclick=()=>go('探す')
  quiz(section.querySelector('#type-quiz'),{items:listed,prefs,ranks,initial:sharedType})
  weekend(section.querySelector('#weekend'),{items:listed,prefs,ranks,state})
 }
 else if(page==='公開プロフィール')publicProfile(view,sharedProfile,()=>go('ホーム'))
 else if(page==='探す')search()
 else if(!readable){
  view.innerHTML='<p>この端末の記録を読み取れません。ブラウザの保存設定を確認してください。</p><button id="retry">再読込</button>'
  $('#retry').onclick=()=>sync().catch(()=>{}).then(render)
 }else mypage()
}
function startVisit(){
 query=pref=city=statusFilter=grade=strength=''
 savedOnly=false;clearLocation();go('探す')
 $('.fields input')?.focus()
}
function mypage(){
 const first=!visitedIds.size
 view.innerHTML='<div class="book">'+(tab==='スタンプ帳'&&!first?book(state,lookup,card):'')+'</div><details class="account-settings"'+(settingsOpen?' open':'')+'><summary>記録の保存・共有・引き継ぎ</summary><section id="vault"></section><section id="transfer"></section><div id="profile-settings"></div></details>'
 view.querySelector('.account-settings').ontoggle=e=>{if(e.currentTarget.isConnected)settingsOpen=e.currentTarget.open}
 let redrawYear=()=>{}
 if(tab==='スタンプ帳'&&!first){
  const box=document.createElement('div')
  view.querySelector('.book').prepend(box)
  redrawYear=keepsake(box,{items,prefs,visits:state.visits,loadOutline,lookup,card,nickname})
 }
 const shelf={state,prefs,lookup,card,canWrite:modeInfo.canWrite,sync}
 if(tab==='行きたい')wishlist(view.querySelector('.book'),shelf)
 if(tab==='履歴'){
  view.querySelector('.book').innerHTML='<h2>訪問履歴</h2><section id="calendar" aria-label="訪問カレンダー"></section><section id="history"></section>'
  calendar($('#calendar'),state.visits,lookup,card)
  history($('#history'),shelf)
 }
 if(tab==='実績')achievements(view.querySelector('.book'),{visits:state.visits,items,ranks})
 memberHeader(view,{state,items,tab,select:t=>{tab=t;render()},renamed:()=>{redrawYear();vault?.touch()}})
 const member=view.querySelector('.member')
 if(!first||tab==='実績')member.insertAdjacentHTML('afterend',levelPanel(visitedIds.size))
 if(first&&tab==='スタンプ帳'&&modeInfo.canWrite){
  member.insertAdjacentHTML('afterend','<button class="primary empty-start">最初の美術館を記録する</button>')
  view.querySelector('.empty-start').onclick=startVisit
 }
 const own=storedType()
 if(own){
  member.insertAdjacentHTML('afterend','<button class="my-type"><span><small>あなたの美術館タイプ</small><b>'+esc(types[own].name)+'</b></span><span>結果を見る ›</span></button>')
  view.querySelector('.my-type').onclick=()=>{go('ホーム');$('#type-quiz').scrollIntoView({block:'start',behavior:'smooth'})}
 }
 profilePanel($('#profile-settings'),{visits:state.visits,items,nickname})
 vault?.panel($('#vault'))
 transferPanel($('#transfer'),{getNickname:nickname,restoreNickname:setNickname,canWrite:modeInfo.canWrite,refresh:async message=>{
  await sync().catch(()=>{})
  go('マイページ')
  notice(message)
 }})
}
const state={visits:[],wanted:[]}
const statusLabels={review:'再開状況を確認中',temporarily_closed:'休館中',closed:'閉館',relocated:'移転・改称'}
function museumLabel(m){
 const labels=[(prefs[m.pref]||'地域未確認')+(m.city?' '+m.city:'')]
 if(m.distanceKm!=null)labels.push('約 '+m.distanceKm.toFixed(1)+' km')
 if(statusLabels[m.status])labels.push(statusLabels[m.status])
 return esc(labels.join(' · '))
}
function rankBadge(m){
 const g=ranks?.[m.qid]&&rate(ranks[m.qid]).grade
 return /^(SS|[SABCZ])$/.test(g||'')?'<span class="rank-marker">ランク '+g+'</span>':''
}
function markers(qid){
 if(page!=='探す')return ''
 const count=!nearbyCenter&&order.startsWith('count-')?measureText(ranks?.[qid],order.slice(6)):''
 const trait=ranks?.[qid]&&rate(ranks[qid]).strengths.join('・')
 const ranked=rankBadge({qid})+(trait?'<span class="strength-marker">'+esc(trait)+'</span>':'')+(count?'<span class="count-marker">'+count+'</span>':'')
 if(!readable)return ranked
 const saved=savedIds.has(qid)?'<span class="saved-marker">行きたい</span>':''
 const visited=visitedIds.has(qid)?'<span class="visited-marker">訪問済み</span>':''
 return ranked+saved+visited
}
function card(m){
 const entry=ranks?.[m.qid],description=page==='探す'?(entry?.comment||entry?.feature||''):''
 const work=page==='探す'?works[m.qid]?.works?.[0]:null
 const image=work&&/^Q[1-9][0-9]*$/.test(work.id)?`<span class="card-art"><img loading="lazy" decoding="async" src="./art/${work.id}.jpg" alt=""><small>所蔵作品</small></span>`:stamp(m)
 return `<button class="card" data-q="${m.qid}">${image}
  <span class="card-copy"><small>${museumLabel(m)}</small><b>${esc(m.name)}</b>
  <span class="markers">${markers(m.qid)}</span>${description?'<span class="card-description">'+esc(description)+'</span>':''}</span><em aria-hidden="true">›</em></button>`
}
function refreshCards(){
 if(page!=='探す')return render()
 if(statusFilter||savedOnly)results()
 for(const button of view.querySelectorAll('.card[data-q]')){
  button.querySelector('.markers').innerHTML=markers(button.dataset.q)
 }
}
function openGacha(pool,scope){
 dialog.dataset.q=''
 dialog.oncancel=null
 gacha($('#sheet'),{pool,scope,label:museumLabel,badge:rankBadge,feature:m=>ranks?.[m.qid]?.feature,detail,
  isVisited:q=>visitedIds.has(q),isWanted:q=>savedIds.has(q),close:()=>dialog.close(),
  share:(root,m)=>museumShare(root,m,prefs,false,true),
  want:async m=>{
   if(!modeInfo.canWrite)throw Error(modeInfo.reason)
   if(!savedIds.has(m.qid))await toggleWanted(m)
   await sync()
   refreshCards()
  }})
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function addressBlock(m){
 const past={closed:'閉館時の所在地',relocated:'移転・改称前の所在地'}[m.status]
 const note=past||{town:'番地は公式サイトでご確認ください',city:'番地は公式サイトでご確認ください'}[m.addressLevel]
 const address=m.address?esc(m.address)+(m.addressLevel==='town'&&!past?' 付近':''):'住所未確認'
 const href=esc(mapLink(m,prefs[m.pref]||''))
 return '<p class="address">'+(past?address:'<a class="address-link" href="'+href+'" target="_blank" rel="noopener noreferrer">'+address+' <span>地図で開く ↗</span></a>')+(note?'<small>'+note+'</small>':'')+'</p>'
}
function detail(m,back){
 $('#sheet').innerHTML='<button class="close" aria-label="閉じる">×</button>'+(back?'<button class="back">‹ ガチャの結果へ</button>':'')+'<div class="identity">'+stamp(m)+'<small>'+museumLabel(m)+'</small><h2>'+esc(m.name)+'</h2>'+addressBlock(m)+'</div><div id="record"></div><div id="guide"></div>'+rankPanel(ranks?.[m.qid])+(ranks?.[m.qid]?'<p class="rank-help"><a href="./ranking-guide.html">評価基準を見る</a></p>':'')+'<div id="museum-share"></div>'
 $('.close').onclick=()=>{if(discardDraft())dialog.close()}
 if(back)$('.back').onclick=()=>{if(!discardDraft())return;dialog.dataset.q='';dialog.oncancel=null;back()}
 dialog.oncancel=e=>{if(!discardDraft())e.preventDefault()}
 if(modeInfo.canWrite)record(m,state,async()=>{
  const before=state.visits
  await sync()
  refreshCards()
  if(!dialog.open||dialog.dataset.q!==m.qid)return
  detail(m,back)
  const fresh=added(before,state.visits,items,ranks)
  if(fresh.length)$('#record').insertAdjacentHTML('beforebegin','<div class="new-badges" role="status"><p>実績を達成しました</p><div>'+fresh.map(badge).join('')+'</div></div>')
 })
 else $('#record').textContent=modeInfo.reason
 museumShare($('#museum-share'),m,prefs,visitedIds.has(m.qid))
 dialog.dataset.q=m.qid
 const box=$('#guide')
 loadGuide().then(data=>{if(box.isConnected)box.innerHTML=guide(data?.[m.qid])})
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function results(){
 const matches=filterRank(filterMuseums(listed,query,pref,statusFilter,state.visits,savedOnly?savedIds:null,city),ranks||{},grade,strength)
 const filtered=nearbyCenter?nearbyMuseums(matches,nearbyCenter,nearbyRadius):order==='city'?sortByCity(matches):ranks&&order.startsWith('rank-')?sortByRank(matches,ranks,order==='rank-desc'):ranks&&order.startsWith('count-')?sortByMeasure(matches,ranks,order.slice(6)):matches
 const destinations=filtered.filter(eligibleDestination)
 $('#order').disabled=!!nearbyCenter
 const draw=$('#open-gacha')
 const narrowed=query||pref||city||statusFilter||nearbyCenter||savedOnly||grade||strength
 draw.disabled=!destinations.length
 draw.onclick=()=>openGacha(destinations,(narrowed?'今の検索条件に合う ':'全国の ')+destinations.length.toLocaleString()+' 館から出ます。')
 $('#reset-search').hidden=!narrowed
 const out=$('#results')
 const missing=nearbyCenter?matches.filter(m=>!hasCoordinates(m)).length:0
 $('#missing-coordinates').textContent=missing?('位置が不明な'+missing+'館は含まれていません。'):''
 $('#count').textContent=filtered.length.toLocaleString()+' 館'
 const active=[statusFilter,grade,strength].filter(Boolean).length
 $('#filter-count').textContent=active?active+'件適用中':'条件を追加'
 if(!filtered.length){
  if(missing){
   out.innerHTML='<p class="empty">この範囲に美術館はありません。</p>'
   return
  }
  const message=savedOnly&&!savedIds.size?'館の詳細で「＋ 行きたい」を押すと、ここで絞り込めます。':'該当する美術館がありません。'
  out.innerHTML='<p class="empty">'+message+'<button id="clear">条件を解除</button></p>'
  $('#clear').onclick=resetSearch
  return
 }
 out.innerHTML='<div class="grid">'+filtered.slice(0,limit).map(card).join('')+'</div>'+(filtered.length>limit?'<button id="more">もっと見る</button>':'')
 if($('#more'))$('#more').onclick=()=>{limit+=36;results()}
}
let outlineRequest=null
function loadOutline(){
 return outlineRequest??=fetch('./data/japan.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  outline=data
  return data
 }).catch(()=>{outlineRequest=null;return null})
}
function updateLocationControls(){
 const button=$('#find-nearby')
 if(!button)return
 button.disabled=locating
 button.textContent=nearbyCenter?'現在地を更新':'近くを検索'
 $('#nearby-radius').hidden=!nearbyCenter
 $('#stop-nearby').hidden=!nearbyCenter
 $('#location-status').textContent=locationMessage||(nearbyCenter?'現在地からの直線距離':'')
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
 query=pref=city=statusFilter=grade=strength=''
 savedOnly=false
 clearLocation()
 search()
 $('.fields input').focus()
}
function search(){
 if(!readable)savedOnly=false
 view.innerHTML=`<div class="search-heading">
  <h1>美術館を探す</h1>
 </div>
 <div class="fields">
  <input aria-label="館名・市区町村" type="search" placeholder="館名・市区町村で検索">
  <select aria-label="都道府県"><option value="">全国すべて</option>
   ${Object.keys(prefs).sort().map(c=>`<option value="${esc(c)}">${esc(prefs[c])}</option>`).join('')}
  </select>
  <select id="city" aria-label="市区町村"></select>
 </div>
 <div class="row search-actions">
  <details id="advanced-filters" ${statusFilter||grade||strength?'open':''}><summary>詳細フィルター <span id="filter-count"></span></summary><div class="stats">
   <select id="visitFilter" aria-label="訪問状況">
    <option value="">すべて</option><option value="visited">訪問済み</option><option value="new">未訪問</option>
   </select>
   <select id="rank" aria-label="ランク"><option value="">ランクすべて</option>${['C','B','A','S','SS'].map(g=>`<option value="${g}">ランク ${g}</option>`).join('')}<option value="Z">ランク Z（調査中）</option></select>
   <select id="strength" aria-label="いちばんの強み"><option value="">強みすべて</option>${axes.map(a=>`<option>${a.label}</option>`).join('')}</select>
  </div></details>
  <b id="count" role="status"></b>
  <select id="order" aria-label="並び順"><option value="rank-desc">ランク降順（SS → C）</option><option value="rank-asc">ランク昇順（C → SS）</option>${measures.map(x=>`<option value="count-${x.key}">${x.label}が多い順</option>`).join('')}<option value="name">館名順</option><option value="city">市区町村順</option></select>
  <button id="open-gacha">ガチャを回す</button>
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
 const radius=$('#nearby-radius')
 radius.value=nearbyRadius
 radius.onchange=()=>{nearbyRadius=Number(radius.value);limit=36;results()}
 $('#find-nearby').onclick=()=>requestLocation()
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
 const rankSelect=$('#rank'),strengthSelect=$('#strength')
 rankSelect.hidden=strengthSelect.hidden=!ranks
 rankSelect.value=grade
 strengthSelect.value=strength
 rankSelect.onchange=()=>{grade=rankSelect.value;limit=36;results()}
 strengthSelect.onchange=()=>{strength=strengthSelect.value;limit=36;results()}
 input.value=query;select.value=pref
 input.oninput=()=>{query=input.value;limit=36;results()}
 const citySelect=$('#city'),orderSelect=$('#order')
 function showCities(){
  citySelect.disabled=citySelect.hidden=!pref
  citySelect.innerHTML='<option value="">'+(pref?'市区町村すべて':'市区町村（県を選択）')+'</option>'+cities(listed,pref).map(c=>'<option value="'+c.code+'">'+esc(c.name)+'（'+c.count+'）</option>').join('')
  citySelect.value=city
 }
 showCities()
 citySelect.onchange=()=>{city=citySelect.value;limit=36;results()}
 for(const option of orderSelect.options)if(/^(rank|count)-/.test(option.value))option.disabled=!ranks
 orderSelect.value=!ranks&&/^(rank|count)-/.test(order)?'name':order
 orderSelect.onchange=()=>{order=orderSelect.value;limit=36;results()}
 select.onchange=()=>{pref=select.value;city='';showCities();limit=36;results()}
 results()
}
view.addEventListener('error',e=>{
 const img=e.target.closest?.('.card-art img'),button=img?.closest('[data-q]'),m=button&&lookup(button.dataset.q)
 if(m)img.closest('.card-art').outerHTML=stamp(m)
},true)
view.onclick=e=>{
 const q=e.target.closest('[data-q]')?.dataset.q
 if(q){const m=lookup(q);if(m)detail(m)}
}
async function load(){
 try{
  ;[items,prefs]=await Promise.all(['museums','prefs'].map(async name=>{
   const r=await fetch('./data/'+name+'.json',{cache:'no-cache'})
   if(!r.ok)throw Error()
   return r.json()
  }))
  try{
   const r=await fetch('./data/places.json',{cache:'no-cache'})
   if(r.ok)items=withPlaces(items,await r.json())
  }catch{}
  listed=items.filter(isListedMuseum)
  try{
   const r=await fetch('./data/ranks.json',{cache:'no-cache'})
   if(r.ok)ranks=await r.json()
  }catch{}
  try{
   const r=await fetch('./data/works.json')
   if(r.ok)works=await r.json()
  }catch{}
  $('#date').textContent=' データ基準日：'+items[0].asOf.replaceAll('-','.')
  await sync().catch(()=>{})
  openSharedRoute()
  await startVault()
 }catch(e){
  console.error(e)
  await sync().catch(()=>{})
  render()
  view.innerHTML='館データを読み込めません。<button id="retry">再読込</button>'
  $('#retry').onclick=load
 }
}
// 保管先から届いた記録を表示へ反映する。入力や確認の途中では、画面を描き直さない。
async function received(){
 await reload()
 const typing=view.querySelector('form:not([hidden]),input:focus,textarea:focus,select:focus,details.transfer[open],.quiz-step,.share-card[open]')
 if(page==='探す')refreshCards()
 else if(!dialog.open&&!typing)render()
}
async function startVault(){
 if(!passport||vault)return
 try{
  const {createVault}=await import('./vault.mjs?v=20270101-ux4')
  const made=createVault(passport,{changed:received})
  const returned=await made.start()
  vault=made
  if(returned){settingsOpen=true;go('マイページ')}
  else if(page==='マイページ')vault.panel($('#vault'))
 }catch(e){console.error(e)}
}
function openSharedRoute(){
 const hash=location.hash
 if(hash.startsWith('#s=')){
  const shared=decodeShare(hash.slice(3))
  sharedType=null
  if(shared?.kind==='type'){
   sharedType=shared.value;page='ホーム';render();$('#type-quiz')?.scrollIntoView({block:'start'});return
  }
  if(shared?.kind==='museum'){
   const m=listed.find(x=>x.qid===shared.value)
   page='探す';render();if(m)detail(m);else notice('共有された美術館が見つかりません。');return
  }
  sharedProfile=shared?.kind==='profile'?shared.value:null
  page='公開プロフィール';render();return
 }
 if(hash.startsWith('#profile=')){
  sharedProfile=decodeProfile(hash.slice(9));page='公開プロフィール';render();return
 }
 if(hash.startsWith('#type=')){
  const key=hash.slice(6);sharedType=Object.hasOwn(types,key)?key:null
  page='ホーム';render();$('#type-quiz')?.scrollIntoView({block:'start'});return
 }
 if(hash.startsWith('#museum=')){
  const q=hash.slice(8),m=listed.find(x=>x.qid===q)
  page='探す';render();if(m)detail(m);else notice('共有された美術館が見つかりません。');return
 }
 render()
}
window.addEventListener('hashchange',event=>{
 // file://など履歴置換が制限される環境では、go()が既に表示を更新している。
 if(ignoreEmptyHash&&!new URL(event.newURL).hash){ignoreEmptyHash=false;return}
 if(!items.length)return
 if(dialog.open){if(!discardDraft())return;dialog.close()}
 if(!location.hash){sharedType=null;page='ホーム'}
 openSharedRoute()
})
load()
let homeDay=today()
function refreshDay(){
 if(homeDay!==today()&&!dialog.open){
  homeDay=today()
  if(page==='ホーム')render()
 }
}
document.addEventListener('visibilitychange',refreshDay)
setInterval(refreshDay,30000)

async function offlineSetup(){
 const info=$('#offline')
 try{
  if(!('serviceWorker' in navigator))throw Error()
  await navigator.serviceWorker.register('./sw.js',{scope:'./'})
  await navigator.serviceWorker.ready
  const update=()=>{info.dataset.ready='true';info.textContent=navigator.onLine?'':'オフラインで表示しています'}
  window.addEventListener('online',update)
  window.addEventListener('offline',update)
  update()
 }catch{info.dataset.ready='false'}
}
offlineSetup()

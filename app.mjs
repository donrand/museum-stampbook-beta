import {home} from './news.mjs?v=20270102-ux15'
import {storageMode} from './capabilities.mjs'
import {loadGuide,exhibitionCatalog,museumOverview} from './guide.mjs?v=20270102-ux15'
import {memberHeader,nickname,setNickname,analyticsPanel} from './member.mjs?v=20270102-ux15'
import {transferPanel} from './transfer.mjs'
import {gacha,gachaPool} from './gacha.mjs?v=20270102-ux15'
import {keepsake,badge,achievements} from './keepsake.mjs?v=20270102-ux15'
import {added} from './awards.mjs'
import {history as visitHistory,wishlist} from './shelf.mjs'
import {esc,$,notice,stamp,keepMemo} from './ui.mjs?v=20270102-ux15'
import {withPlaces,sortByCity,cities,filterMuseums,nearbyMuseums,hasCoordinates,isListedMuseum,mapLink} from './search.mjs?v=20270102-ux15'
import {axes,rate,filterRank,rankPanel,sortByRank,measures,measureText,sortByMeasure} from './rank.mjs?v=20270102-ux15'
import {today,journey} from './visits.mjs'
import {drawMap} from './map.mjs'
import {artistNames,collectionMatches,verifiedEvents,currentExhibitionLinks,recommendedMuseums,collectionGroups,itinerary,artistCatalog} from './discover.mjs?v=20270102-ux15'
import {passport} from './config.mjs'
import {quiz,weekend,museumShare,levelPanel,profilePanel,publicProfile,decodeProfile,decodeShare,types,storedType} from './growth.mjs?v=20270102-ux15'
const view=$('#view'),dialog=$('dialog')
let items=[],listed=[],prefs={},query='',pref='',city='',order='rank-desc',limit=36
let museumIndex=new Map()
import {record,book,calendar,discardDraft} from './book.mjs?v=20270102-ux15'
import {snapshot,toggleWanted} from './store.mjs'
let analysisYear=''
let tab='スタンプ帳',settingsOpen=false,recordMode=false,searchView='list',detailRoute=null
let ranks=null,grade='',strength='',works={},artistQuery='',eventOnly=false,guideData={}
let sharedProfile=null,sharedType=null,ignoreEmptyHash=false,skipDetailHash=false
function go(next){
 recordMode=next==='記録'
 if(next==='スタンプ帳')tab='スタンプ帳'
 if(next==='マイページ'&&page==='スタンプ帳')tab='履歴'
 if(location.hash.startsWith('#s=')||location.hash.startsWith('#profile=')||location.hash.startsWith('#museum=')||location.hash.startsWith('#type=')){
  const url=new URL(location.href);url.hash=''
  try{window.history.replaceState(null,'',url.href)}catch{ignoreEmptyHash=true;location.hash=''}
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
 try{await toggleWanted(m);await sync();if(button.isConnected){const wanted=savedIds.has(m.qid);button.setAttribute('aria-pressed',String(wanted));button.textContent=wanted?'✓ 行きたいから外す':'＋ 行きたい';button.disabled=false}}
 catch{button.disabled=false;notice('保存を確認できませんでした。再読み込みしてください。')}
}

let statusFilter='',page='ホーム',readable=false,modeInfo=storageMode(window,false)
let savedOnly=false
let savedIds=new Set(),visitedIds=new Set()
let outline=null
let nearbyCenter=null,nearbyRadius=30,locating=false,locationMessage='',locationRequest=0
const lookup=q=>museumIndex.get(q)||state.wanted.find(x=>x.qid===q)||state.visits.find(x=>x.qid===q)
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
 const labels=['ホーム','探す','記録','スタンプ帳','マイページ']
 const icons=['<path d="M3 10l9-7 9 7v10H3zM9 20v-7h6v7"/>','<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>','<path d="M12 4v16M4 12h16"/>','<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18M12 9h4m-4 4h4"/>','<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>']
 $('nav').innerHTML=labels.map((s,i)=>'<button data-page="'+s+'" class="'+((page===s||['展覧会','作家'].includes(page)&&s==='探す')?'on':'')+'"'+((page===s||['展覧会','作家'].includes(page)&&s==='探す')?' aria-current="page"':'')+'><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icons[i]+'</svg><span>'+s+'</span></button>').join('')
 for(const b of document.querySelectorAll('nav button'))b.onclick=()=>b.dataset.page==='記録'?startVisit():go(b.dataset.page)
 if((page==='探す'||recordMode)&&!items.length){view.innerHTML='館データを読み込めません。<button id="retry">再読込</button>';$('#retry').onclick=load}
 else if(page==='ホーム'){
  home(view,listed,prefs,state,readable,saveFeatured,render,ranks,Object.keys(works).length?works:undefined)
  const progress=journey(state.visits,items)
  const returning=readable&&(progress.museums>0||state.wanted.length>0)
  const mast=view.querySelector('.mast')
  const spotlight=view.querySelector('#spotlight')
  const section=document.createElement('div')
  section.className='growth-home'
  section.innerHTML='<section id="type-quiz" class="growth-panel"></section><section id="weekend" class="growth-panel"></section>'
  view.querySelector('.news-title').before(section)
  const shortcuts=document.createElement('div')
  shortcuts.className='home-shortcuts'
  shortcuts.innerHTML=returning?'<button id="quick-record" class="primary">訪問を記録する</button><button id="browse">美術館を探す</button>':'<button id="browse" class="primary">美術館を探す</button><button id="quick-record">訪問を記録する</button>'
  mast.before(shortcuts)
  shortcuts.querySelector('#quick-record').onclick=startVisit
  shortcuts.querySelector('#browse').onclick=()=>go('探す')
  if(returning){
   shortcuts.insertAdjacentHTML('beforebegin','<section class="home-progress"><div><small>マイスタンプ帳</small><b>'+progress.museums+' <span>館訪問</span></b><small>'+progress.prefs+' / 47 都道府県　今年 '+progress.year+' 回</small></div><button id="home-book">スタンプ帳を見る ›</button></section>')
   $('#home-book').onclick=()=>go('スタンプ帳')
  }
  const nearby=document.createElement('section')
  nearby.className='home-discover'
  nearby.innerHTML='<h2>次の美術館を見つける</h2><div class="actions"><button id="home-nearby">近くの美術館</button><button id="home-events">展覧会を探す</button><button id="home-gacha">美術館ガチャ</button></div>'
  mast.before(nearby)
  const picks=recommendedMuseums(listed,ranks,state)
  if(picks.length)mast.insertAdjacentHTML('beforebegin','<section class="home-recommend"><h2>あなたへのおすすめ</h2><div class="grid">'+picks.map(card).join('')+'</div></section>')
  $('#home-nearby').onclick=()=>{resetConditions();go('探す');requestLocation()}
  $('#home-events').onclick=()=>go('展覧会')
  $('#home-gacha').onclick=()=>openGacha(gachaPool(listed,ranks),'全国の美術館から')
  if(returning){mast.before(section.querySelector('#weekend'));section.classList.add('diagnosis-only')}
  quiz(section.querySelector('#type-quiz'),{items:listed,prefs,ranks,initial:sharedType})
  weekend(view.querySelector('#weekend'),{items:listed,prefs,ranks,state})
 }
 else if(page==='公開プロフィール')publicProfile(view,sharedProfile,()=>go('ホーム'))
 else if(page==='展覧会'){view.innerHTML='<section id="exhibition-catalog" class="exhibition-catalog"></section>';exhibitionCatalog($('#exhibition-catalog'),{items:listed,prefs,wanted:()=>state.wanted.map(x=>x.qid),canRead:readable,back:()=>go('探す')})}
 else if(page==='作家'){view.innerHTML='<section class="exhibition-catalog" id="artist-catalog"></section>';artistCatalog($('#artist-catalog'),{items:listed,ranks,works,prefs,back:()=>go('探す')})}
 else if(page==='探す'||recordMode)search()
 else if(!readable){
  view.innerHTML='<p>この端末の記録を読み取れません。ブラウザの保存設定を確認してください。</p><button id="retry">再読込</button>'
  $('#retry').onclick=()=>sync().catch(()=>{}).then(render)
 }else mypage()
}
function startVisit(){
 query=pref=city=statusFilter=grade=strength=artistQuery='';eventOnly=false
 savedOnly=false;clearLocation();go('記録')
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
 if(tab==='行きたい'){
  wishlist(view.querySelector('.book'),shelf)
  view.querySelector('.book').insertAdjacentHTML('beforeend','<section id="itinerary" class="itinerary"></section>')
  itinerary($('#itinerary'),{items:listed,prefs,state,card})
 }
 if(tab==='スタンプ帳'&&!first){
  const groups=collectionGroups(listed,ranks,state.visits)
  const c=document.createElement('details');c.className='collection-progress'
  c.innerHTML='<summary>美術館図鑑・ランク別達成率</summary><div class="collection-groups">'+groups.map((g,i)=>'<button data-group="'+i+'" '+(!g.total?'disabled':'')+'><b>'+esc(g.name)+'</b><span>'+g.visited+' / '+g.total+' 館</span><progress value="'+g.visited+'" max="'+Math.max(1,g.total)+'"></progress></button>').join('')+'</div><div class="collection-results"></div>'
  view.querySelector('.book').prepend(c)
  for(const b of c.querySelectorAll('[data-group]'))b.onclick=()=>{
   const group=groups[Number(b.dataset.group)],out=c.querySelector('.collection-results');let amount=36
   const draw=()=>{out.innerHTML='<h3>'+esc(group.name)+'</h3><div class="grid">'+group.items.slice(0,amount).map(m=>'<div class="collect-entry'+(visitedIds.has(m.qid)?' collected':'')+'">'+card(m)+'<small>'+(visitedIds.has(m.qid)?'✓ 訪問済み':'未訪問')+'</small></div>').join('')+'</div>'+(group.items.length>amount?'<button data-collection-more>もっと見る</button>':'');const more=out.querySelector('[data-collection-more]');if(more)more.onclick=()=>{amount+=36;draw()}}
   draw()
  }
 }
 if(tab==='履歴'){
  view.querySelector('.book').innerHTML='<h2>訪問履歴</h2><section id="calendar" aria-label="訪問カレンダー"></section><section id="history"></section>'
  calendar($('#calendar'),state.visits,lookup,card)
  visitHistory($('#history'),shelf)
 }
 if(tab==='分析'){
  view.querySelector('.book').innerHTML='<section id="analytics" class="analytics"></section>'
  analyticsPanel($('#analytics'),{visits:state.visits,items,prefs,initialYear:analysisYear,onYear:y=>{analysisYear=y}})
 }
 if(tab==='実績')achievements(view.querySelector('.book'),{visits:state.visits,items,ranks})
 memberHeader(view,{state,items,tab,select:t=>{tab=t;page=t==='スタンプ帳'?'スタンプ帳':'マイページ';render()},renamed:()=>{redrawYear();vault?.touch()}})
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
 const entry=ranks?.[m.qid],g=ranks&&rate(entry).grade
 return g==='Z'?'<span class="rank-marker pending">評価準備中</span>':/^(SS|[SABC])$/.test(g||'')?'<span class="rank-marker">ランク '+g+'</span>':''
}
function markers(qid){
 if(page!=='探す'&&!recordMode)return ''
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
 const action=page==='探す'&&modeInfo.canWrite
 return `${action?'<div class="search-card">':''}<button class="card" data-q="${m.qid}">${stamp(m)}
  <span class="card-copy"><small>${museumLabel(m)}</small><b>${esc(m.name)}</b>
  <span class="markers">${markers(m.qid)}</span>${eventOnly&&page==='探す'?'<small>展覧会の公式案内あり</small>':''}${description?'<span class="card-description">'+esc(description)+'</span>':''}</span><em aria-hidden="true">›</em></button>${action?'<button class="save-card" data-save-q="'+esc(m.qid)+'" aria-pressed="'+savedIds.has(m.qid)+'" aria-label="'+esc(m.name)+'を行きたいに登録・解除">'+(savedIds.has(m.qid)?'✓ 行きたい':'＋ 行きたい')+'</button></div>':''}`
}
function refreshCards(){
 if(page!=='探す'&&!recordMode)return render()
 if(recordMode)return render()
 if(statusFilter||savedOnly||searchView==='map')results()
 for(const button of view.querySelectorAll('.card[data-q]')){
  button.querySelector('.markers').innerHTML=markers(button.dataset.q)
  const save=button.parentElement.querySelector(':scope > .save-card')
  if(save){save.setAttribute('aria-pressed',String(savedIds.has(button.dataset.q)));save.textContent=savedIds.has(button.dataset.q)?'✓ 行きたい':'＋ 行きたい'}
 }
}
function openGacha(pool,scope){
 if(!pool.length)return notice('抽選対象の美術館がありません。')
 dialog.classList.remove('museum-detail','quick-detail')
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
function detail(m,back,quick=false){
 if(!dialog.open&&!back&&!quick&&!location.hash){
  detailRoute={previous:location.href}
  try{window.history.pushState({museumDetail:true},'', '#detail='+encodeURIComponent(m.qid))}catch{detailRoute=null}
 }
 dialog.classList.toggle('museum-detail',!back&&!quick)
 dialog.classList.toggle('quick-detail',quick)

 $('#sheet').innerHTML='<button class="close" aria-label="閉じる">×</button>'+(back?'<button class="back">‹ ガチャの結果へ</button>':'')+'<div class="identity">'+stamp(m)+'<small>'+museumLabel(m)+'</small><h2>'+esc(m.name)+'</h2>'+addressBlock(m)+'</div><div id="record"></div><div id="guide"></div>'+rankPanel(ranks?.[m.qid])+(ranks?.[m.qid]?'<p class="rank-help"><a href="./ranking-guide.html">評価基準を見る</a></p>':'')+'<div id="museum-share"></div>'
 $('.close').onclick=()=>{if(discardDraft()){closeDetailRoute();dialog.close()}}
 if(back)$('.back').onclick=()=>{if(!discardDraft())return;dialog.dataset.q='';dialog.oncancel=null;back()}
 dialog.oncancel=e=>{if(!discardDraft())e.preventDefault()}
 if(modeInfo.canWrite)record(m,state,async()=>{
  const before=state.visits
  await sync()
  refreshCards()
  if(!dialog.open||dialog.dataset.q!==m.qid)return
  detail(m,back)
  if(quick){$('#record').insertAdjacentHTML('beforebegin','<p class="stamp-success" role="status">✓ 訪問記録を保存しました</p>')}
  const fresh=added(before,state.visits,items,ranks)
  if(fresh.length)$('#record').insertAdjacentHTML('beforebegin','<div class="new-badges" role="status"><p>実績を達成しました</p><div>'+fresh.map(badge).join('')+'</div></div>')
 },{quick})
 else $('#record').textContent=modeInfo.reason
 museumShare($('#museum-share'),m,prefs,visitedIds.has(m.qid))
 dialog.dataset.q=m.qid
 const box=$('#guide')
 if(!quick){box.innerHTML=museumOverview(m,ranks?.[m.qid],null,today(),true);loadGuide().then(data=>{if(box.isConnected)box.innerHTML=museumOverview(m,ranks?.[m.qid],data?.[m.qid])})}
 const content=$('#sheet'),rank=content.querySelector('.rank')
 const collection=quick?[]:artistNames(ranks?.[m.qid],works[m.qid])
 const worksList=quick?[]:works[m.qid]?.works||[]
 content.querySelector('#guide').insertAdjacentHTML('afterend','<section id="detail-collection"><h3>所蔵作家・作品</h3>'+(collection.length?'<p>'+collection.map(esc).join('、')+'</p>':'<p>確認済みの作家情報はありません。</p>')+(worksList.length?'<div class="detail-works">'+worksList.map(w=>'<figure><img loading="lazy" src="./art/'+esc(w.id)+'.jpg" alt=""><figcaption>'+esc(w.title)+'<small>'+esc(w.artist)+'</small></figcaption></figure>').join('')+'</div>':'')+'<small>所蔵情報です。展示状況は公式サイトをご確認ください。</small></section>')
 if(!quick&&!back){
  const tabs=document.createElement('div');tabs.className='detail-tabs'
  tabs.innerHTML='<button data-section="guide">来館情報</button><button data-section="detail-collection">コレクション</button><button data-section="rank">評価</button><button data-section="record">訪問記録</button>'
  content.querySelector('.identity').after(tabs)
  tabs.querySelectorAll('button').forEach(b=>b.onclick=()=>{const target=b.dataset.section==='rank'?rank:content.querySelector('#'+b.dataset.section);target?.scrollIntoView({block:'start',behavior:'smooth'})})
  if(!rank)tabs.querySelector('[data-section="rank"]').disabled=true
 }

 if(!dialog.open)dialog.showModal()
 if(quick&&modeInfo.canWrite)$('#add')?.click()
 dialog.scrollTop=0
}
function results(){
 const matches=filterRank(filterMuseums(listed,query,pref,statusFilter,state.visits,savedOnly?savedIds:null,city),ranks||{},grade,strength).filter(m=>collectionMatches(ranks?.[m.qid],works[m.qid],artistQuery)&&(!eventOnly||verifiedEvents(guideData[m.qid],today()).length||currentExhibitionLinks(guideData[m.qid],today()).length))
 const filtered=nearbyCenter?nearbyMuseums(matches,nearbyCenter,nearbyRadius):order==='city'?sortByCity(matches):ranks&&order.startsWith('rank-')?sortByRank(matches,ranks,order==='rank-desc'):ranks&&order.startsWith('count-')?sortByMeasure(matches,ranks,order.slice(6)):order==='name'?[...matches].sort((a,b)=>a.name.localeCompare(b.name,'ja')):matches
 const destinations=gachaPool(filtered,ranks)
 $('#order').disabled=!!nearbyCenter
 const draw=$('#open-gacha')
 const narrowed=query||pref||city||statusFilter||nearbyCenter||savedOnly||grade||strength||artistQuery||eventOnly
 draw.disabled=!destinations.length
 $('#gacha-status').textContent=!ranks?'ランク情報を取得できないため、ガチャは利用できません。':filtered.length&&!destinations.length?'抽選対象の美術館がありません（評価準備中・休館中などは対象外）。':''
 draw.onclick=()=>openGacha(destinations,(narrowed?'今の検索条件に合う ':'全国の ')+destinations.length.toLocaleString()+' 館から出ます（調査中は対象外）。')
 $('#reset-search').hidden=!narrowed
 const out=$('#results')
 const missing=nearbyCenter?matches.filter(m=>!hasCoordinates(m)).length:0
 $('#missing-coordinates').textContent=missing?('位置が不明な'+missing+'館は含まれていません。'):''
 $('#count').textContent=filtered.length.toLocaleString()+' 館'
 const active=[statusFilter,grade,strength,artistQuery,eventOnly].filter(Boolean).length
 $('#filter-count').textContent=active?active+'件適用中':'条件を追加'
 if(!filtered.length){
  if(missing){
   out.innerHTML='<p class="empty">この範囲に美術館はありません。</p>'
   return
  }
  const message=eventOnly?'開催中の展覧会への確認済みリンクがありません。各館の公式サイトをご確認ください。':savedOnly&&!savedIds.size?'館の詳細で「＋ 行きたい」を押すと、ここで絞り込めます。':'該当する美術館がありません。'
  out.innerHTML='<p class="empty">'+message+'<button id="clear">条件を解除</button></p>'
  $('#clear').onclick=resetSearch
  return
 }
 if(searchView==='map'&&!recordMode){
  out.innerHTML='<div class="maps"><section id="map"></section><section id="map-list"><h2>検索結果</h2><div class="grid">'+filtered.slice(0,limit).map(card).join('')+'</div>'+(filtered.length>limit?'<button id="more">もっと見る</button>':'')+'</section></div>'
  const panel=$('#map'),list=$('#map-list')
  const draw=outlines=>{if(!panel.isConnected)return;drawMap(panel,filtered,group=>{list.innerHTML='<h2>地図で選んだ美術館</h2><div class="grid">'+group.map(card).join('')+'</div><button id="all-map">検索結果に戻る</button>';$('#all-map').onclick=results},{outline:outlines,pref,position:nearbyCenter,fit:nearbyCenter?'position':'items',locate:requestLocation,state:m=>savedIds.has(m.qid)?'wanted':visitedIds.has(m.qid)?'visited':'new'});panel.insertAdjacentHTML('beforeend','<p class="map-legend">● 未訪問　<span>● 訪問済み</span>　<b>● 行きたい</b></p><small>位置未確認 '+filtered.filter(m=>!hasCoordinates(m)).length+'館は一覧から選べます。</small>')}
  let outlineRendered=!!outline
  draw(outline);loadOutline().then(data=>{if(data&&panel.isConnected&&!outlineRendered){outlineRendered=true;draw(data)}})
  if($('#more'))$('#more').onclick=()=>{limit+=36;results()}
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
function resetConditions(){query=pref=city=statusFilter=grade=strength=artistQuery='';eventOnly=false;savedOnly=false;clearLocation()}
function resetSearch(){
 resetConditions()
 search()
 $('.fields input').focus()
}
function search(){
 if(!readable)savedOnly=false
 view.innerHTML=`<div class="search-heading">
  <h1>${recordMode?'訪問を記録':'美術館を探す'}</h1>${recordMode?'<p>訪れた美術館を選んで、訪問日を保存しましょう。</p>':'<div class="discovery-shortcuts"><button id="open-exhibitions">展覧会を探す ›</button><button id="open-artists">作家図鑑 ›</button></div>'}
 </div>
 <div class="fields">
  <input aria-label="館名・市区町村" type="search" placeholder="館名・市区町村で検索">
  <select aria-label="都道府県"><option value="">全国すべて</option>
   ${Object.keys(prefs).sort().map(c=>`<option value="${esc(c)}">${esc(prefs[c])}</option>`).join('')}
  </select>
  <select id="city" aria-label="市区町村"></select>
 </div>
 <div class="row search-actions">
  <details id="advanced-filters" ${statusFilter||grade||strength||artistQuery||eventOnly?'open':''}><summary>詳細フィルター <span id="filter-count"></span></summary><div class="stats">
   <select id="visitFilter" aria-label="訪問状況">
    <option value="">すべて</option><option value="visited">訪問済み</option><option value="new">未訪問</option>
   </select>
   <select id="rank" aria-label="ランク"><option value="">ランクすべて</option>${['C','B','A','S','SS'].map(g=>`<option value="${g}">ランク ${g}</option>`).join('')}<option value="Z">評価準備中</option></select>
   <select id="strength" aria-label="いちばんの強み"><option value="">強みすべて</option>${axes.map(a=>`<option>${a.label}</option>`).join('')}</select>
  <input id="artist-query" type="search" placeholder="作家名・作品名" aria-label="所蔵作家・作品名"><label class="event-filter"><input id="event-only" type="checkbox">開催中の展覧会への公式案内あり</label></div></details>
  <b id="count" role="status"></b>
  ${recordMode?'':'<button id="switch-map" aria-pressed="'+(searchView==='map')+'">'+(searchView==='map'?'リスト表示':'地図表示')+'</button>'}
  <select id="order" aria-label="並び順"><option value="rank-desc">ランク降順（SS → C）</option><option value="rank-asc">ランク昇順（C → SS）</option>${measures.map(x=>`<option value="count-${x.key}">${x.label}が多い順</option>`).join('')}<option value="name">館名順</option><option value="city">市区町村順</option></select>
  <button id="open-gacha">ガチャを回す</button><span id="gacha-status" role="status"></span>
 </div>
 <div id="results"></div>`
 if(recordMode){
  view.querySelector('.search-actions').classList.add('record-search-actions')
  const recent=[...state.visits].sort((a,b)=>b.day.localeCompare(a.day)).map(v=>v.qid)
  const picks=[...new Set([...state.wanted.map(w=>w.qid),...recent])].map(lookup).filter(Boolean).slice(0,6)
  if(picks.length)view.querySelector('.search-heading').insertAdjacentHTML('afterend','<section class="record-picks"><h2>行きたい館・最近訪れた館</h2><div class="grid">'+picks.map(card).join('')+'</div></section>')
 }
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
 const openExhibitions=$('#open-exhibitions');if(openExhibitions)openExhibitions.onclick=()=>go('展覧会')
 const openArtists=$('#open-artists');if(openArtists)openArtists.onclick=()=>go('作家')
 const mapButton=$('#switch-map')
 if(mapButton)mapButton.onclick=()=>{searchView=searchView==='map'?'list':'map';mapButton.textContent=searchView==='map'?'リスト表示':'地図表示';mapButton.setAttribute('aria-pressed',String(searchView==='map'));results()}
 $('#artist-query').value=artistQuery
 $('#artist-query').oninput=e=>{artistQuery=e.target.value;limit=36;results()}
 $('#event-only').checked=eventOnly
 $('#event-only').onchange=async e=>{eventOnly=e.target.checked;limit=36;if(eventOnly){$('#count').textContent='展覧会案内を確認中…';guideData=await loadGuide()}if($('#results'))results()}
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
view.onclick=async e=>{
 const save=e.target.closest('[data-save-q]')
 if(save){
  const m=lookup(save.dataset.saveQ)
  if(!m||save.disabled||!modeInfo.canWrite||keepMemo(state.wanted,m.qid))return
  save.disabled=true
  try{await toggleWanted(m);await sync();refreshCards()}catch{notice('保存状態を確認できません。再読み込みしてください。')}
  finally{save.disabled=false}
  return
 }

 const q=e.target.closest('[data-q]')?.dataset.q
 if(q){const m=lookup(q);if(m)detail(m,undefined,recordMode)}
}
async function load(){
 try{
  const data=async name=>{
   const r=await fetch('./data/'+name+'.json',{cache:'no-cache'})
   if(!r.ok)throw Error(name)
   return r.json()
  }
  const optional=name=>data(name).catch(()=>null)
  const [museums,regions,places,rankData,workData]=await Promise.all([
   data('museums'),data('prefs'),optional('places'),optional('ranks'),optional('works')
  ])
  items=places?withPlaces(museums,places):museums
  prefs=regions
  listed=items.filter(isListedMuseum)
  museumIndex=new Map(items.map(m=>[m.qid,m]))
  ranks=rankData
  works=workData||{}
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
 if(page==='探す'||recordMode)refreshCards()
 else if(!dialog.open&&!typing)render()
}
async function startVault(){
 if(!passport||vault)return
 try{
  const {createVault}=await import('./vault.mjs?v=20270102-ux15')
  const made=createVault(passport,{changed:received})
  const returned=await made.start()
  vault=made
  if(returned){settingsOpen=true;go('マイページ')}
  else if(page==='マイページ'||page==='スタンプ帳')vault.panel($('#vault'))
 }catch(e){console.error(e)}
}
function openSharedRoute(){
 const hash=location.hash
 if(hash)recordMode=false
 if(hash.startsWith('#detail=')){const m=lookup(hash.slice(8));if(m){if(!dialog.open){page='探す';recordMode=false;render();detailRoute={previous:location.href.split('#')[0]};detail(m)}return}}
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
function closeDetailRoute(){
 if(detailRoute){const previous=detailRoute.previous;detailRoute=null;if(location.hash.startsWith('#detail='))try{window.history.replaceState(null,'',previous)}catch{}}
}
dialog.addEventListener('close',()=>{if(!dialog.open){dialog.classList.remove('museum-detail','quick-detail');closeDetailRoute()}})
window.addEventListener('popstate',()=>{
 if(detailRoute&&!location.hash.startsWith('#detail=')&&dialog.open){
  if(!discardDraft()){try{window.history.pushState({museumDetail:true},'','#detail='+dialog.dataset.q)}catch{};return}
  detailRoute=null;skipDetailHash=true;dialog.close()
 }
})
window.addEventListener('hashchange',event=>{
 if(skipDetailHash){skipDetailHash=false;return}
 // file://など履歴置換が制限される環境では、go()が既に表示を更新している。
 if(ignoreEmptyHash&&!new URL(event.newURL).hash){ignoreEmptyHash=false;return}
 if(!items.length)return
 if(!location.hash&&page==='探す'&&!dialog.open)return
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

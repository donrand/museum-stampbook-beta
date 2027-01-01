import {esc} from './ui.mjs'
import {journey,visitAnalytics} from './visits.mjs?v=20270102-ux15'

const key='museum-stampbook:nickname'
export function storedNickname(){
 try{return localStorage.getItem(key)?.trim()??null}catch{return null}
}
export function nickname(){return storedNickname()??''}
export function setNickname(name){
 try{
  const value=[...name.trim()].slice(0,24).join('')
  localStorage.setItem(key,value)
  return true
 }catch{return false}
}
const tabs=['スタンプ帳','行きたい','履歴','実績','分析']
const date=day=>day.replaceAll('-','.')
export function memberHeader(view,{state,items,tab,select,renamed}){
 const j=journey(state.visits,items)
 const number=(label,value,unit)=>`<div><dt>${label}</dt><dd><b>${value}</b>${unit}</dd></div>`
 const milestone=(label,v,text)=>v?`<button data-q="${esc(v.qid)}"><small>${label}</small><b>${esc(v.name)}</b><span>${text}</span></button>`:''
 view.insertAdjacentHTML('afterbegin',`<section class="member">
  <small>MY PASSPORT</small>
  <div class="row"><h1></h1><button id="rename"></button></div>
  <form id="name-form" hidden><label>ニックネーム（空欄にすると削除）<input name="nickname" placeholder="例　みどり" maxlength="24" autocomplete="nickname"></label>
   <div class="actions"><button class="primary">保存</button><button type="button">キャンセル</button></div></form>
  <p id="name-status" role="status"></p>
  <dl class="journey${j.first?'':' journey-empty'}">${number('訪れた館',j.museums,'館')}${number('訪問',j.visits,'回')}${number('都道府県',j.prefs,'/ 47')}${number('今年の訪問',j.year,'回')}</dl>
  ${j.first?`<div class="milestones">${milestone('はじめの一館',j.first,date(j.first.day))}${milestone('最近の一館',j.latest,date(j.latest.day))}${milestone('いちばん通った館',j.favorite,j.favorite?j.favorite.count+' 回':'')}</div>`
   :'<p>最初のスタンプを押して、あなたの美術館巡りを始めましょう。</p>'}
  <div class="book-tabs">${tabs.map(t=>`<button aria-pressed="${t===tab}">${t}</button>`).join('')}</div></section>`)
 const el=s=>view.querySelector(s)
 const form=el('#name-form'),input=form.elements.nickname,rename=el('#rename')
 function title(){
  const name=nickname()
  el('.member h1').textContent=(name?name+' さん':'わたし')+'のあゆみ'
  rename.textContent=name?'名前を変更':'名前をつける'
 }
 function toggle(open){form.hidden=!open;rename.hidden=open}
 title()
 rename.onclick=()=>{input.value=nickname();el('#name-status').textContent='';toggle(true);input.focus()}
 form.querySelector('[type=button]').onclick=()=>toggle(false)
 form.onsubmit=e=>{
  e.preventDefault()
  if(!setNickname(input.value)){el('#name-status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';return}
  title();toggle(false);renamed?.()
 }
 for(const b of view.querySelectorAll('.book-tabs button'))b.onclick=()=>select(b.textContent)
}

export function analyticsPanel(root,{visits,items,prefs,initialYear='',onYear}){
 let stats=visitAnalytics(visits,items,initialYear)
 root.innerHTML='<div class="analytics-heading"><div><h2>訪問記録の分析</h2><p>あなたの美術館巡りを振り返る</p></div><label>集計期間<select aria-label="分析する年"><option value="">すべての期間</option>'+stats.years.map(y=>'<option value="'+esc(y)+'">'+Number(y)+'年</option>').join('')+'</select></label></div><div class="analytics-content" aria-live="polite"></div>'
 const select=root.querySelector('select'),out=root.querySelector('.analytics-content')
 select.value=stats.year
 const number=n=>n.toLocaleString('ja-JP')
 const metric=(label,n,unit)=>'<div><small>'+label+'</small><b>'+number(n)+'<span> '+unit+'</span></b></div>'
 const bars=(rows,max)=>rows.map(({label,value,detail})=>'<div class="analytics-bar"><span>'+esc(label)+'</span><div class="analysis-track"><span style="width:'+Math.round(max?value/max*100:0)+'%" aria-hidden="true"></span></div><b>'+number(value)+'<small>'+esc(detail||'')+'</small></b></div>').join('')
 function draw(){
  stats=visitAnalytics(visits,items,select.value)
  const max=Math.max(1,...stats.timeline.map(r=>r.visits))
  const regionMax=Math.max(1,...stats.regions.map(r=>r.visits))
  out.innerHTML='<div class="analytics-metrics">'+metric('訪問回数',stats.visits,'回')+metric('訪れた館',stats.museums,'館')+metric('初訪問の館',stats.newMuseums,'館')+metric('再訪の回数',stats.repeatVisits,'回')+metric('訪問した日数',stats.activeDays,'日')+metric('訪問都道府県',stats.prefCount,'/ 47')+'</div>'+
  '<p class="analytics-note">初訪問は端末に保存された全期間の記録で判定します。同じ日の複数記録もそれぞれ訪問1回です。</p>'+
  (!stats.visits?'<div class="analytics-empty"><h3>この期間の訪問記録はありません</h3><p>訪問を記録すると、月別の傾向やよく訪れる美術館が表示されます。</p></div>':
  '<section class="analytics-chart"><h3>'+(stats.year?'月別':'年別')+'の訪問回数</h3><div class="analytics-timeline" aria-label="期間別訪問回数">'+bars(stats.timeline.map(r=>({label:stats.year?Number(r.key.slice(5))+'月':Number(r.key)+'年',value:r.visits,detail:'回'})),max)+'</div></section>'+
  '<div class="analytics-columns"><section class="analytics-chart"><h3>都道府県別の訪問回数</h3>'+bars(stats.regions.map(r=>({label:prefs[r.pref]||'地域未確認',value:r.visits,detail:'回 / '+r.museums+'館'})),regionMax)+'</section>'+
  '<section class="analytics-chart"><h3>よく訪れる美術館</h3><ol class="analytics-top">'+stats.top.slice(0,10).map(m=>'<li><button data-q="'+esc(m.qid)+'">'+esc(m.name)+'</button><b>'+number(m.visits)+'回</b></li>').join('')+'</ol><small>上位10館。回数が同じ場合は最終訪問日の新しい順。</small></section></div>'+
  '<section class="analytics-chart"><h3>お気に入りの訪問記録</h3><p><b>'+number(stats.favorites)+'</b> / '+number(stats.visits)+' 回</p><progress aria-label="お気に入りの割合" value="'+stats.favorites+'" max="'+stats.visits+'"></progress></section>')
 }
 select.onchange=()=>{onYear?.(select.value);draw()};draw()
}

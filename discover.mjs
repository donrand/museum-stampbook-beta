import {rate} from './rank.mjs?v=20270101-ux13'
import {eligibleDestination} from './search.mjs?v=20270101-ux13'
import {esc} from './ui.mjs'
const normalized=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ja-JP').replace(/\s/g,'')
export function artistNames(entry,collection){
 return [...new Set([...(entry?.masterpiece?.items||[]).filter(x=>x.rule==='artist').map(x=>x.subject),...(collection?.works||[]).map(x=>x.artist)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ja'))
}
export function collectionMatches(entry,collection,query){
 return !normalized(query)||[...artistNames(entry,collection),...(collection?.works||[]).map(w=>w.title),entry?.here?.work].some(value=>normalized(value).includes(normalized(query)))
}
export function verifiedEvents(entry,day){
 return (entry?.events||[]).filter(e=>{
  try{const u=new URL(e.url);return /^\d{4}-\d{2}-\d{2}$/.test(e.start)&&/^\d{4}-\d{2}-\d{2}$/.test(e.end)&&e.start<=day&&e.end>=day&&e.expires>=day&&u.protocol==='https:'&&!u.username&&!u.password}catch{return false}
 })
}
// A current exhibition link is an official navigation aid, does not establish the exhibition dates.
export function currentExhibitionLinks(entry,day){
 return (entry?.links||[]).filter(x=>{
  try{const u=new URL(x.url);return x.label==='開催中の展覧会'&&x.expires>=day&&u.protocol==='https:'&&!u.username&&!u.password}catch{return false}
 })
}
export function recommendedMuseums(items,ranks,state,limit=3){
 if(!state.visits.length&&!state.wanted.length)return []
 const seen=new Set(state.visits.map(v=>v.qid)),wanted=new Set(state.wanted.map(w=>w.qid))
 const regions=new Map(),traits=new Map(),lookup=new Map(items.map(m=>[m.qid,m]))
 for(const q of seen){
  const m=lookup.get(q);if(m)regions.set(m.pref,(regions.get(m.pref)||0)+1)
  for(const trait of rate(ranks?.[q]).strengths)traits.set(trait,(traits.get(trait)||0)+1)
 }
 const score=m=>(wanted.has(m.qid)?100:0)+(regions.get(m.pref)||0)*3+rate(ranks?.[m.qid]).strengths.reduce((n,t)=>n+(traits.get(t)||0)*2,0)
 return items.filter(m=>!seen.has(m.qid)&&eligibleDestination(m)).map(m=>({m,score:score(m)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.m.qid.localeCompare(b.m.qid)).slice(0,limit).map(x=>x.m)
}
export function collectionGroups(items,ranks,visits){
 const seen=new Set(visits.map(v=>v.qid)),group=(name,subset)=>({name,total:subset.length,visited:subset.filter(m=>seen.has(m.qid)).length,items:subset})
 return [group('全国の美術館',items),...['SS','S','A','B','C'].map(g=>group(g+'ランク',items.filter(m=>rate(ranks?.[m.qid]).grade===g)))]
}
const planKey='museum-stampbook:itinerary'
export function readPlan(storage){
 try{const v=JSON.parse((storage||localStorage).getItem(planKey)||'{}');return {day:typeof v.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.day)?v.day:'',ids:Array.isArray(v.ids)?[...new Set(v.ids.filter(id=>typeof id==='string'&&/^Q\d+$/.test(id)))]:[]}}catch{return {day:'',ids:[]}}
}
export function writePlan(plan,storage){
 try{(storage||localStorage).setItem(planKey,JSON.stringify(plan));return true}catch{return false}
}
export function itinerary(root,{items,prefs,state,card}){
 let plan=readPlan()
 const index=new Map(items.map(m=>[m.qid,m]))
 const change=next=>{if(writePlan(next)){plan=next;draw()}else root.querySelector('[role=status]').textContent='この端末に保存できませんでした。'}
 function draw(){
  const options=items.filter(m=>!plan.ids.includes(m.qid)&&eligibleDestination(m)),wanted=new Set(state.wanted.map(m=>m.qid))
  options.sort((a,b)=>Number(wanted.has(b.qid))-Number(wanted.has(a.qid))||a.name.localeCompare(b.name,'ja'))
  root.innerHTML='<h2>美術館巡りプラン</h2><p>訪問予定の館を順番に並べて保存できます。</p><label>訪問予定日<input type="date" value="'+esc(plan.day)+'"></label><div class="plan-search"><input type="search" aria-label="プランに追加する美術館" placeholder="館名で検索"><select aria-label="追加する館"></select><button class="primary" data-plan-add>追加</button></div><ol>'+plan.ids.map((qid,i)=>'<li>'+(index.has(qid)?card(index.get(qid)):'<p>掲載終了・未確認の館 '+esc(qid)+'</p>')+'<div class="actions"><button data-up="'+i+'" '+(!i?'disabled':'')+' aria-label="前へ移動">↑</button><button data-down="'+i+'" '+(i===plan.ids.length-1?'disabled':'')+' aria-label="後ろへ移動">↓</button><button data-remove="'+i+'">外す</button></div></li>').join('')+'</ol><p role="status"></p><small>この端末に保存します。移動時間・開館日・予約は公式情報をご確認ください。</small>'
  const input=root.querySelector('input[type=search]'),select=root.querySelector('select'),add=root.querySelector('[data-plan-add]')
  function list(){const q=normalized(input.value);select.innerHTML=options.filter(m=>normalized(m.name).includes(q)).slice(0,60).map(m=>'<option value="'+esc(m.qid)+'">'+esc(m.name)+'（'+esc(prefs[m.pref]||'')+'）</option>').join('');add.disabled=!select.value}
  input.oninput=list;list()
  root.querySelector('input[type=date]').onchange=e=>change({...plan,day:e.target.value})
  add.onclick=()=>{if(select.value&&!plan.ids.includes(select.value))change({...plan,ids:[...plan.ids,select.value]})}
  for(const b of root.querySelectorAll('[data-remove]'))b.onclick=()=>change({...plan,ids:plan.ids.filter((_,i)=>i!==Number(b.dataset.remove))})
  for(const b of root.querySelectorAll('[data-up],[data-down]'))b.onclick=()=>{let ids=[...plan.ids],i=Number(b.dataset.up??b.dataset.down),j=i+(b.hasAttribute('data-up')?-1:1);if(j>=0&&j<ids.length){[ids[i],ids[j]]=[ids[j],ids[i]];change({...plan,ids})}}
 }
 draw()
}

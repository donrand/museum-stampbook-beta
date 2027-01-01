import {rate} from './rank.mjs?v=20270102-ux14b'
import {eligibleDestination} from './search.mjs?v=20270102-ux14b'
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
const coordinates=m=>m&&Number.isFinite(m.lat)&&Number.isFinite(m.lon)&&Math.abs(m.lat)<=90&&Math.abs(m.lon)<=180
export function straightDistance(a,b){
 if(!coordinates(a)||!coordinates(b))return null
 const rad=x=>x*Math.PI/180
 const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2
 return 12742*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))))
}
export function routeDistance(stops){
 if(!stops.every(coordinates))return null
 return stops.slice(1).reduce((sum,m,i)=>sum+straightDistance(stops[i],m),0)
}
// 開始館は固定。直線距離の近似解であり、道路・交通事情は含まない。
export function optimizeVisitOrder(stops){
 const original=routeDistance(stops)
 if(original===null||stops.length<3||stops.length>50)return [...stops]
 const remaining=stops.slice(1),ordered=[stops[0]]
 while(remaining.length){
  const last=ordered.at(-1)
  let nearest=0
  for(let i=1;i<remaining.length;i++)if(straightDistance(last,remaining[i])<straightDistance(last,remaining[nearest]))nearest=i
  ordered.push(remaining.splice(nearest,1)[0])
 }
 let best=routeDistance(ordered)
 for(let pass=0;pass<10;pass++){
  let improved=false
  for(let i=1;i<ordered.length-1;i++)for(let j=i+1;j<ordered.length;j++){
   const candidate=[...ordered.slice(0,i),...ordered.slice(i,j+1).reverse(),...ordered.slice(j+1)]
   const distance=routeDistance(candidate)
   if(distance<best-1e-8){ordered.splice(0,ordered.length,...candidate);best=distance;improved=true}
  }
  if(!improved)break
 }
 return best<original-1e-8?ordered:[...stops]
}
export function directionsLinks(stops,prefs,mode='transit'){
 if(!['transit','walking','driving'].includes(mode)||stops.length<2||!stops.every(m=>m&&eligibleDestination(m)&&typeof m.name==='string'&&m.name.trim()))return []
 const place=m=>[prefs[m.pref],m.city,m.name].filter(Boolean).join(' ')
 const step=mode==='transit'?1:4,links=[]
 for(let i=0;i<stops.length-1;i+=step){
  const group=stops.slice(i,i+step+1),params=new URLSearchParams()
  params.set('api','1');params.set('origin',place(group[0]));params.set('destination',place(group.at(-1)));params.set('travelmode',mode)
  if(group.length>2)params.set('waypoints',group.slice(1,-1).map(place).join('|'))
  links.push({url:'https://www.google.com/maps/dir/?'+params.toString(),from:group[0].name,to:group.at(-1).name})
 }
 return links
}

export function artistDirectory(items,ranks,works){
 const artists=new Map()
 for(const museum of items){
  if(museum.status==='closed'||museum.status==='relocated')continue
  const entry=ranks?.[museum.qid],collection=works?.[museum.qid]
  for(const name of artistNames(entry,collection)){
   const key=normalized(name)
   if(!key)continue
   if(!artists.has(key))artists.set(key,{name,key,museums:[]})
   const artist=artists.get(key)
   const titles=(collection?.works||[]).filter(w=>normalized(w.artist)===key&&w.title).map(w=>w.title)
   if(!artist.museums.some(m=>m.museum.qid===museum.qid))artist.museums.push({museum,titles:[...new Set(titles)]})
  }
 }
 return [...artists.values()].sort((a,b)=>a.name.localeCompare(b.name,'ja'))
}
export function filterArtists(artists,query='',pref=''){
 const q=normalized(query)
 return artists.flatMap(a=>{
  const museums=a.museums.filter(({museum})=>!pref||museum.pref===pref)
  return museums.length&&(a.key.includes(q)||museums.some(m=>m.titles.some(t=>normalized(t).includes(q))))?[{...a,museums}]:[]
 })
}
export function artistCatalog(root,{items,ranks,works,prefs,back}){
 const all=artistDirectory(items,ranks,works)
 root.innerHTML='<div class="exhibition-heading"><div><h1>作家図鑑</h1><p>作家から関連する美術館・掲載作品を探す</p></div><button data-artist-back>美術館検索へ</button></div><div class="exhibition-fields"><input type="search" aria-label="作家名・作品名" placeholder="作家名・作品名で検索"><select aria-label="作家の関連館の都道府県"><option value="">全国すべて</option>'+Object.keys(prefs).sort().map(k=>'<option value="'+esc(k)+'">'+esc(prefs[k])+'</option>').join('')+'</select></div><p class="exhibition-disclaimer">既存の作品・評価資料から作成した関連館の索引です。全作家・全所蔵作品の網羅や、現在の展示は保証しません。</p><p role="status" class="exhibition-count"></p><div class="artist-results"></div>'
 root.querySelector('[data-artist-back]').onclick=back
 const input=root.querySelector('input'),select=root.querySelector('select'),out=root.querySelector('.artist-results')
 let limit=30
 function draw(){
  const rows=filterArtists(all,input.value,select.value)
  root.querySelector('[role=status]').textContent=rows.length.toLocaleString()+' 作家'
  out.innerHTML=rows.length?rows.slice(0,limit).map(a=>'<details class="artist-entry"><summary><b>'+esc(a.name)+'</b><span>'+a.museums.length+' 関連館</span></summary><div class="artist-museums">'+a.museums.map(({museum:m,titles})=>'<article><button data-q="'+esc(m.qid)+'">'+esc(m.name)+' ›</button><small>'+esc(prefs[m.pref]||'地域未確認')+'</small>'+(titles.length?'<ul>'+titles.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'<small>評価資料に掲載・作品名未登録</small>')+'</article>').join('')+'</div></details>').join('')+(rows.length>limit?'<button data-artist-more>もっと見る</button>':''):'<p>該当する作家が見つかりません。未登録の作家もいます。</p>'
  const more=out.querySelector('[data-artist-more]');if(more)more.onclick=()=>{const start=limit;limit+=30;draw();out.querySelectorAll('summary')[start]?.focus()}
 }
 input.oninput=select.onchange=()=>{limit=30;draw()};draw()
}
const planKey='museum-stampbook:itinerary'
export function readPlan(storage){
 try{const v=JSON.parse((storage||localStorage).getItem(planKey)||'{}');return {day:typeof v.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.day)?v.day:'',ids:Array.isArray(v.ids)?[...new Set(v.ids.filter(id=>typeof id==='string'&&/^Q\d+$/.test(id)))]:[]}}catch{return {day:'',ids:[]}}
}
export function writePlan(plan,storage){
 try{(storage||localStorage).setItem(planKey,JSON.stringify(plan));return true}catch{return false}
}
export function itinerary(root,{items,prefs,state,card}){
 let plan=readPlan(),travelMode='transit'
 const index=new Map(items.map(m=>[m.qid,m]))
 const change=next=>{if(writePlan(next)){plan=next;draw();return true}root.querySelector('[role=status]').textContent='この端末に保存できませんでした。';return false}
 function draw(){
  const options=items.filter(m=>!plan.ids.includes(m.qid)&&eligibleDestination(m)),wanted=new Set(state.wanted.map(m=>m.qid))
  options.sort((a,b)=>Number(wanted.has(b.qid))-Number(wanted.has(a.qid))||a.name.localeCompare(b.name,'ja'))
  root.innerHTML='<h2>美術館巡りプラン</h2><p>訪問予定の館を順番に並べて保存できます。</p><label>訪問予定日<input type="date" value="'+esc(plan.day)+'"></label><div class="plan-search"><input type="search" aria-label="プランに追加する美術館" placeholder="館名で検索"><select aria-label="追加する館"></select><button class="primary" data-plan-add>追加</button></div><ol>'+plan.ids.map((qid,i)=>'<li>'+(index.has(qid)?card(index.get(qid)):'<p>掲載終了・未確認の館 '+esc(qid)+'</p>')+'<div class="actions"><button data-up="'+i+'" '+(!i?'disabled':'')+' aria-label="前へ移動">↑</button><button data-down="'+i+'" '+(i===plan.ids.length-1?'disabled':'')+' aria-label="後ろへ移動">↓</button><button data-remove="'+i+'">外す</button></div></li>').join('')+'</ol><p role="status"></p><small>この端末に保存します。移動時間・開館日・予約は公式情報をご確認ください。</small>'
  const planned=plan.ids.map(q=>index.get(q)),distance=routeDistance(planned)
  if(planned.length>=2){
   const allowed=planned.every(m=>m&&eligibleDestination(m))
   root.querySelector('ol').insertAdjacentHTML('afterend','<div class="route-panel"><h3>移動ルート</h3><p>'+(distance===null?'位置未確認の館があるため距離を算出できません。':'直線距離の合計：約 <b>'+distance.toFixed(1)+' km</b>')+'</p><small>開始館を固定し、直線距離で訪問順を改善します。道路距離・所要時間・開館条件は考慮しません。</small><button data-optimize '+(!allowed||distance===null||planned.length<3||planned.length>50?'disabled':'')+'>距離が短い順に並べ替え</button><label>移動手段<select data-travel-mode><option value="transit">公共交通</option><option value="walking">徒歩</option><option value="driving">車</option></select></label><div data-route-links></div></div>')
   const mode=root.querySelector('[data-travel-mode]'),out=root.querySelector('[data-route-links]')
   const routes=()=>{out.innerHTML=directionsLinks(planned,prefs,travelMode).map(x=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(x.from)+' → '+esc(x.to)+'<small>Google マップで経路・所要時間を確認 ↗</small></a>').join('')||'<small>営業状況未確認の館があるため案内できません。</small>'}
   mode.value=travelMode;mode.onchange=()=>{travelMode=mode.value;routes()};routes()
   root.querySelector('[data-optimize]').onclick=()=>{
    const optimized=optimizeVisitOrder(planned),after=routeDistance(optimized)
    if(after>=distance-1e-8){root.querySelector('[role=status]').textContent='現在の順番から短縮できる経路は見つかりませんでした。';return}
    if(change({...plan,ids:optimized.map(m=>m.qid)}))root.querySelector('[role=status]').textContent='直線距離を約 '+(distance-after).toFixed(1)+' km 短縮しました。'
   }
  }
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

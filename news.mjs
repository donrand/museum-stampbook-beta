import {spotlight} from './feature.mjs'
import {esc} from './ui.mjs'
import {today,validDay} from './visits.mjs'

export function selectNews(rows,index,day,{kind,pref,wanted}={}){
 return rows.filter(x=>{
  const m=index.get(x.qid)
  if(!m||!validDay(x.day)||x.day>day||Date.parse(day)-Date.parse(x.day)>=30*86400000)return false
  try{if(new URL(x.url).protocol!=='https:')return false}catch{return false}
  return (!kind||x.kind===kind)&&(!pref||pref===m.pref)&&(!wanted||wanted.has(x.qid))
 }).sort((a,b)=>b.day.localeCompare(a.day))
}

const facade=`<svg viewBox="0 0 420 240" aria-hidden="true">
 <defs><pattern id="columns" width="44" height="130" patternUnits="userSpaceOnUse" y="110">
 <path d="M2 130V32a20 20 0 0 1 40 0v98" fill="#183e36"/><path d="M8 130V35a17 17 0 0 1 27-15Q16 21 16 40v90" fill="#387365"/>
 </pattern></defs>
 <circle cx="289" cy="80" r="65" fill="#dc6845"/>
 <path fill="#9bbba4" d="M10 240V104L230 45l220 56v139Z"/>
 <path fill="#eddfbc" d="M75 240V99L278 36l189 62v142Z"/>
 <path d="M61 98l217-68 176 56M65 106h370M76 114h355" stroke="#254940" stroke-width="3" fill="none"/>
 <path fill="url(#columns)" d="M85 118h340v122H85Z"/>
 <path d="M42 240v-18h390M57 232h370" stroke="#dfc497" stroke-width="6"/>
 <path d="M15 45l9 4 11-8m12-16 9 5 9-8m42 18 7 4 8-6" stroke="#eddfbc" stroke-width="2" fill="none"/>
 </svg>`
const external='target="_blank" rel="noopener noreferrer"'
export async function home(view,items,prefs,state,readable,save){
 const index=new Map(items.map(m=>[m.qid,m]))
 view.innerHTML='<section class="news"><div class="mast"><div><small>DAILY MUSEUM　 /　 JAPAN</small><h1>今日のおすすめ美術館</h1></div><button id="browse">美術館を探す →</button></div><section id="spotlight">作品を読み込んでいます…</section><h2 class="news-title">美術館ニュース</h2><div id="stories" role="status">新着情報を読み込んでいます…</div></section>'
 spotlight(view.querySelector('#spotlight'),items,prefs,state,save)
 const box=view.querySelector('#stories')
 view.querySelector('#browse').onclick=()=>document.querySelector('nav [data-page="探す"]').click()
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),9000)
 let data
 try{
  const res=await fetch('./data/news.json',{cache:'no-store',signal:controller.signal})
  if(!res.ok)throw Error()
  data=await res.json()
  if(!Array.isArray(data.items)||!validDay(data.updated))throw Error()
 }catch{
  if(box.isConnected){
   box.innerHTML='<p>ニュースを取得できません。美術館の検索は引き続き利用できます。</p><button>再試行</button>'
   box.querySelector('button').onclick=()=>home(view,items,prefs,state,readable,save)
  }
  return
 }finally{clearTimeout(timer)}
 if(!box.isConnected)return
 const rows=selectNews(data.items,index,today())
 const areas=new Set(rows.map(x=>index.get(x.qid).pref))
 const options=Object.keys(prefs).sort().filter(c=>areas.has(c)).map(c=>'<option value="'+c+'">'+esc(prefs[c])+'</option>').join('')
 box.innerHTML='<div class="filters"><div class="kinds">'+['すべて','展覧会','美術館','イベント'].map((k,i)=>'<button aria-pressed="'+(!i)+'">'+k+'</button>').join('')+'</div><select aria-label="ニュースの地域"><option value="">全国</option>'+options+'</select><label><input type="checkbox" '+(readable?'':'disabled')+'>行きたい館のみ</label></div><div id="feed"></div>'
 let kind='',limit=10
 const select=box.querySelector('select'),only=box.querySelector('input')
 function draw(){
  const filtered=selectNews(rows,index,today(),{kind,pref:select.value,wanted:only.checked?new Set(state.wanted.map(x=>x.qid)):null})
  const lead=filtered.find(x=>x.kind==='展覧会')
  const list=filtered.filter(x=>x!==lead)
  function story(x,featured=false){
   const m=index.get(x.qid)
   return '<article class="'+(featured?'feature':'headline')+'"><div><div class="byline"><b>'+esc(x.kind)+'</b><time>'+x.day.replaceAll('-','.')+' 発表</time></div><h2><a '+external+' href="'+esc(x.url)+'">'+esc(x.topic)+' ↗</a></h2><button class="museum" data-q="'+m.qid+'">'+esc(prefs[m.pref]||'地域未確認')+'　'+esc(m.name)+' ›</button></div>'+(featured?facade:'')+'</article>'
  }
  const feed=box.querySelector('#feed')
  feed.innerHTML=(lead?story(lead,true):'')+'<div class="newsnote"><b>新着　'+filtered.length+' 件</b><span>'+data.updated.replaceAll('-','.')+' 更新 · 過去30日</span></div>'+
   (filtered.length?list.slice(0,limit).map(x=>story(x)).join(''):'<p>対象のニュースはありません。</p>')+
   (list.length>limit?'<button id="more">もっと見る</button>':'')+
   '<p class="source">各館の公式RSSをもとに内容を自動分類しています。日付は発表日です。開催日や詳細は見出しから公式記事でご確認ください。</p>'
  const more=feed.querySelector('#more')
  if(more)more.onclick=()=>{limit+=10;draw()}
 }
 for(const b of box.querySelectorAll('.kinds button'))b.onclick=()=>{
  for(const other of b.parentElement.children)other.setAttribute('aria-pressed',String(other===b))
  kind=b.textContent==='すべて'?'':b.textContent
  limit=10;draw()
 }
 select.onchange=only.onchange=()=>{limit=10;draw()}
 draw()
}

import {esc,stamp} from './ui.mjs'
import {rate} from './rank.mjs'
const treasure=(entry,rule)=>{
 const rows=entry.treasure.items.filter(x=>x.rule===rule)
 return {value:rows.reduce((n,x)=>n+(x.count||1),0),estimated:rows.some(x=>!x.url)}
}
export const boards=[
 {key:'total',label:'総合スコア',unit:'点',digits:1,read:(entry,r)=>({value:r.total})},
 {key:'size',label:'所蔵点数',unit:'点',note:'写真や資料を含む、およその数です。',read:entry=>({value:entry.size||0})},
 {key:'national',label:'国宝',unit:'件',read:entry=>treasure(entry,'national')},
 {key:'important',label:'重要文化財',unit:'件',read:entry=>treasure(entry,'important')},
 {key:'artists',label:'有名な作家',unit:'人',note:'作品を持つ、特に知られた作家の数です。',read:entry=>({value:entry.masterpiece.items.filter(x=>x.rule==='artist'&&x.points>=8).length})}
]
// 調査中の館と値のない館は出さない。同じ値は同じ順位にする。
export function leaders(items,ranks,key){
 const board=boards.find(b=>b.key===key),rows=[]
 for(const m of items){
  const entry=ranks?.[m.qid],r=entry&&rate(entry)
  if(!r?.done)continue
  const {value,estimated=false}=board.read(entry,r)
  if(value>0)rows.push({m,value,estimated})
 }
 rows.sort((a,b)=>b.value-a.value||a.m.name.localeCompare(b.m.name,'ja'))
 rows.forEach((x,i)=>{x.place=i&&rows[i-1].value===x.value?rows[i-1].place:i+1})
 return rows
}
const STEP=30
let current='total',limit=STEP
export function ranking(view,{items,ranks,label}){
 const board=boards.find(b=>b.key===current),rows=leaders(items,ranks,current)
 const number=n=>n.toLocaleString('ja-JP',{minimumFractionDigits:board.digits||0,maximumFractionDigits:board.digits||0})
 view.innerHTML='<section class="ranking"><h1>美術館ランキング</h1><p class="ranking-help">調査済みの館を独自基準で集計。<a href="./ranking-guide.html">評価基準を見る</a></p><div class="boards" role="group" aria-label="項目">'+boards.map(b=>'<button data-board="'+b.key+'" aria-pressed="'+(b.key===current)+'">'+b.label+'</button>').join('')+'</div>'+
  (board.note?'<p class="board-note">'+board.note+'</p>':'')+
  (rows.length?'<ol>'+rows.slice(0,limit).map(x=>'<li><button class="card" data-q="'+esc(x.m.qid)+'"><span class="place" aria-label="'+x.place+'位">'+x.place+'</span>'+stamp(x.m)+'<span class="who"><small>'+label(x.m)+'</small><b>'+esc(x.m.name)+'</b></span><span class="value"><b>'+number(x.value)+'</b> '+board.unit+(x.estimated?'<small>推定</small>':'')+'</span></button></li>').join('')+'</ol>':'<p>ランキングを読み込めません。</p>')+
  (rows.length>limit?'<button class="more-ranking">もっと見る</button>':'')+'</section>'
 for(const b of view.querySelectorAll('[data-board]'))b.onclick=()=>{
  current=b.dataset.board;limit=STEP
  ranking(view,{items,ranks,label})
  view.querySelector('[data-board="'+current+'"]').focus()
 }
 const more=view.querySelector('.more-ranking')
 if(more)more.onclick=()=>{
  const from=limit;limit+=STEP
  ranking(view,{items,ranks,label})
  view.querySelectorAll('.ranking .card')[from]?.focus()
 }
}

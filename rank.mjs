import {esc} from './ui.mjs'
// 点数表はここだけに置く。基礎点×係数の合計で、100点を超えてよい。
// 至宝は1件ごとに足し、上限はない。多いほど伸びはゆるやかになる（soften）。
// canonは世界共通の美術史教材に載る作品。
export const axes=[
 {key:'treasure',label:'至宝',factor:2.5,rules:{national:2,canon:2,important:.2}},
 {key:'masterpiece',label:'作家と名作',factor:2,rules:{world:8,widely:4,single:2,artist:1}},
 {key:'only',label:'ここだけ',factor:2,rules:{world:10,largest:7,onsite:7,special:4,group:2}},
 {key:'collection',label:'収集',factor:1.5,rules:{size1000000:12,size100000:10,size10000:6,size1000:4,size100:2,field:1}},
 {key:'building',label:'建物',factor:1,rules:{treasure:10,registered:6,prize:6,garden:6,architect:3}},
 {key:'history',label:'歩み',factor:1,rules:{first:10,firstPref:3,before1850:10,prewar:6}}
]
const round=n=>Math.round(n*100)/100
const grades=[[100,'SS'],[60,'S'],[35,'A'],[15,'B']]
const total=list=>list.reduce((sum,n)=>sum+n,0)
const top=(list,n)=>total(list.sort((a,b)=>b-a).slice(0,n))
// 20点まではそのまま、20〜40点の部分は4分の1、40点を超えた部分は50分の1を足す。
const soften=n=>Math.min(n,20)+Math.max(Math.min(n,40)-20,0)/4+Math.max(n-40,0)/50
// 作家の点（points）に、館が持つ点数の重みをかける。広く知られた名作を持つなら1点でも満額。版画・素描だけなら半分。
const hold=x=>x.rule==='artist'?x.points*(x.famous||x.count>=5?1:x.count>=2?.8:.6)*(x.print?.5:1):1
// 上位5つの6割（最大30点）に、6つ目からは8点以上の作家を1割ずつ（最大20点）足す。byは作品の作者で、作家と二重に数えない。
function masterpiece(rules,items){
 const best=new Map()
 for(const x of items){
  const key=x.by||x.subject,value=rules[x.rule]*hold(x)
  if(!(best.get(key)?.value>=value))best.set(key,{value,major:x.points>=8})
 }
 const list=[...best.values()].sort((a,b)=>b.value-a.value)
 const sum=list=>total(list.map(x=>x.value))
 return round((sum(list.slice(0,5))*.6+Math.min(sum(list.slice(5).filter(x=>x.major))/10,20))/2)
}
// subjectが同じ項目は、最も高い1つだけを数える。建物のsubjectは敷地の名前。
function base(key,rules,items){
 if(key==='treasure')return round(soften(total(items.map(x=>rules[x.rule]*(x.count||1)))))
 if(key==='masterpiece')return masterpiece(rules,items)
 const kept=new Map()
 for(const {rule,subject} of items)
  if(subject&&!(rules[kept.get(subject)]>=rules[rule]))kept.set(subject,rule)
 const chosen=[...kept.values()],points=(...names)=>chosen.filter(r=>names.includes(r)).map(r=>rules[r])
 if(key==='only')return top(points('world','largest'),2)+top(points('onsite'),1)+total(points('special'))+top(points('group'),1)
 const fields=total(items.filter(x=>x.rule==='field').map(x=>x.count||1))
 return total(chosen.map(r=>rules[r]))+Math.min(fields,5)
}
function calculateRate(entry){
 const scores=axes.map(({key,label,factor,rules})=>{
  const known=!!entry?.[key],n=known?base(key,rules,entry[key].items):0
  return {key,label,base:n,points:round(n*factor),known}
 })
 // Zは調査中。情報が足りないので、点数はつけない。
 if(!scores.every(s=>s.known))return {done:false,scores,total:null,grade:'Z',strengths:[]}
 const sum=round(scores.reduce((n,s)=>n+s.points,0))
 // いちばんの強みは、画面の棒と同じ倍率をかけた後の点で選ぶ。目立つ点がない館には付けない。
 const peak=Math.max(...scores.map(s=>s.points))
 return {done:true,scores,total:sum,
  grade:grades.find(([n])=>sum>=n)?.[1]||(sum>0?'C':'ランクなし'),
  strengths:scores.every(s=>s.base<5)?[]:scores.filter(s=>s.points===peak).map(s=>s.label)}
}
// Published rank records are read-only for the lifetime of a loaded catalog.
const rateCache=new WeakMap()
export function rate(entry){
 if(!entry||typeof entry!=='object')return calculateRate(entry)
 if(!rateCache.has(entry))rateCache.set(entry,calculateRate(entry))
 return rateCache.get(entry)
}
function safeSource(value){
 if(typeof value!=='string')return ''
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}
// "No estimate flag" must not be confused with independently verified information.
export function rankConfidence(entry){
 const rows=axes.map(({key,label})=>{
  const axis=entry?.[key]
  if(!axis)return {key,label,status:'missing'}
  if(axis.estimated)return {key,label,status:'estimated'}
  if(!axis.items.length)return {key,label,status:'empty'}
  return {key,label,status:axis.items.every(x=>safeSource(x.url))?'linked':'unlinked'}
 })
 const count=status=>rows.filter(x=>x.status===status).length
 const dates=axes.flatMap(({key})=>[entry?.[key]?.checked,...(entry?.[key]?.items||[]).map(x=>x.checked)]).filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)).sort()
 return {rows,estimated:count('estimated'),missing:count('missing'),linked:count('linked'),unlinked:count('unlinked'),empty:count('empty'),latest:dates.at(-1)||''}
}
const sourceLink=(url,label='根拠資料')=>safeSource(url)?'<a href="'+esc(safeSource(url))+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>':''
export function filterRank(items,ranks,grade,strength){
 if(!grade&&!strength)return items
 return items.filter(m=>{
  const r=rate(ranks[m.qid])
  return (r.done||grade==='Z')&&(!grade||r.grade===grade)&&(!strength||r.strengths.includes(strength))
 })
}
// 点数が確認できるランクのみ並べ替え、ランクなし・調査中は常に末尾。
export function sortByRank(items,ranks,descending=false){
 const scored=items.map(m=>({m,r:rate(ranks?.[m.qid])}))
 const points=r=>/^(SS|[SABC])$/.test(r.grade)?r.total:null
 return scored.sort((a,b)=>{
  const x=points(a.r),y=points(b.r)
  if(x===null||y===null)return x===y?0:x===null?1:-1
  return descending?y-x:x-y
 }).map(x=>x.m)
}
const treasures=rule=>entry=>{
 const rows=entry.treasure.items.filter(x=>x.rule===rule)
 return {value:rows.reduce((n,x)=>n+(x.count||1),0),estimated:rows.some(x=>!x.url)}
}
// 「探す」の並べ替えに使う数。所蔵点数は資料を含むおよその数、有名な作家は8点以上の人だけを数える。
export const measures=[
 {key:'size',label:'所蔵点数',head:'所蔵 約',unit:'点',read:entry=>({value:entry.size||0})},
 {key:'national',label:'国宝',head:'国宝 ',unit:'件',read:treasures('national')},
 {key:'important',label:'重要文化財',head:'重要文化財 ',unit:'件',read:treasures('important')},
 {key:'artists',label:'有名な作家',head:'有名な作家 ',unit:'人',read:entry=>({value:entry.masterpiece.items.filter(x=>x.rule==='artist'&&x.points>=8).length})}
]
// 調査中の館は数えない。
export function measure(entry,key){
 const m=measures.find(m=>m.key===key)
 return m&&entry&&rate(entry).done?{estimated:false,...m.read(entry)}:{value:0,estimated:false}
}
export function measureText(entry,key){
 const {value,estimated}=measure(entry,key),m=measures.find(m=>m.key===key)
 return value?m.head+value.toLocaleString('ja-JP')+m.unit+(estimated?'（推定）':''):''
}
// 多い順。数のない館は、元の順番のまま末尾に置く。
export function sortByMeasure(items,ranks,key){
 return items.map(m=>({m,n:measure(ranks?.[m.qid],key).value})).sort((a,b)=>b.n-a.n).map(x=>x.m)
}
// 点数とは別に、その館でしか見られない作品を1つ伝える。低いランクや調査中の館でも出す。
const herePart=here=>here?'<p class="here">ここでしか見られない作品<b>'+esc(here.work)+'</b><small><span>'+(here.always?'常設':'展示替えあり')+'</span>'+'<span>'+esc(here.checked)+' 確認</span>'+sourceLink(here.url)+'</small></p>':''
// 調査中の館は、点数を出さずに調べた強みの根拠だけを見せる。
export function rankPanel(entry){
 if(!entry)return ''
 const r=rate(entry)
 const confidence=rankConfidence(entry)
 const max=Math.max(1,...r.scores.map(s=>s.points))
 const rows=r.scores.map(s=>{
  const items=entry[s.key]?.items||[]
  const head='<span>'+s.label+(entry[s.key]?.estimated?'（推定）':'')+'</span>'+(r.done?'<span>'+s.points.toFixed(1)+' 点</span>':'')
  const bar=r.done?'<span class="axis-bar" aria-hidden="true"><span style="width:'+Math.round(s.points/max*100)+'%"></span></span>':''
  if(!items.length)return r.done?'<p class="axis">'+head+bar+'</p>':''
  return '<details><summary class="axis">'+head+bar+'</summary><ul>'+items.map(x=>
   '<li>'+esc(x.note)+'<small>'+ (x.checked?'<span>'+esc(x.checked)+' 記録</span>':'')+sourceLink(x.url)+ (Array.isArray(x.more)?x.more.map((url,i)=>sourceLink(url,'追加資料 '+(i+1))).join(''):'')+(!safeSource(x.url)?'<span>出典リンク未掲載</span>':'')+'</small></li>').join('')+'</ul></details>'
 }).join('')
 const grade=r.grade==='Z'?'評価準備中':/^(SS|[SABC])$/.test(r.grade)?'ランク <b>'+r.grade+'</b>':r.grade
 return '<section class="rank" aria-label="ランク"><p class="grade"><span>'+grade+'</span>'+(r.done?'<span class="points">'+r.total.toFixed(1)+' 点</span>':'<span>調査中</span>')+'</p>'+
  '<div class="rank-confidence"><b>'+ (confidence.missing?'評価途中':confidence.estimated?'推定を含む評価':'登録上は推定なし')+'</b><div class="confidence-track" role="img" aria-label="'+esc(confidence.rows.map(x=>x.label+'：'+({estimated:'推定',missing:'未調査',linked:'出典リンクあり',unlinked:'出典リンク未掲載',empty:'加点根拠なし'})[x.status]).join('、'))+'">'+confidence.rows.map(x=>'<span class="confidence-'+x.status+'"></span>').join('')+'</div><p>出典リンクあり '+confidence.linked+' / 6項目 ・ 推定 '+confidence.estimated+'項目 ・ 未調査 '+confidence.missing+'項目</p>'+ (confidence.unlinked||confidence.empty?'<small>出典リンク未掲載 '+confidence.unlinked+'項目・加点根拠の登録なし '+confidence.empty+'項目</small>':'')+(confidence.latest?'<small>最新の記録日：'+esc(confidence.latest)+'</small>':'')+'<small>資料の登録状況を示します。評価の正確性を保証するものではありません。</small></div>'+
  (r.strengths.length?'<p>いちばんの強み　'+r.strengths.join('・')+'</p>':'')+(entry.comment?'<p class="comment">'+esc(entry.comment)+'</p>':'')+herePart(entry.here)+(r.done?'<p class="axis-caption">評価項目別の獲得点（館内比較）</p>':'')+rows+'</section>'
}

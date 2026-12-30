import {summarize,journey} from './visits.mjs'
const units={museum:'館',pref:'都道府県',repeat:'回',season:'季節'}
const rule=(kind,goal,mark,sub,name)=>({id:kind+goal,kind,goal,mark,sub,name})
const rules=[
 rule('museum',1,'初','','はじめの一印'),
 ...[10,30,50,100].map(n=>rule('museum',n,String(n),'館',n+'館めぐり')),
 ...[5,10,20].map(n=>rule('pref',n,String(n),'県',n+'都道府県')),
 rule('pref',47,'全','国','47都道府県'),
 rule('repeat',3,'常','連','同じ館に3回'),
 rule('season',4,'四','季','四季めぐり')
]
const season=day=>Math.floor(Number(day.slice(5,7))%12/3)
// 保存はせず、訪問記録から毎回計算する。
export function awards(visits,items){
 const prefs=new Map(items.map(m=>[m.qid,m.pref]))
 const counts=new Map(),areas=new Set(),seasons=new Set()
 const value={museum:0,pref:0,repeat:0,season:0},days={}
 for(const {qid,day} of [...visits].sort((a,b)=>a.day.localeCompare(b.day))){
  counts.set(qid,(counts.get(qid)||0)+1)
  if(prefs.get(qid))areas.add(prefs.get(qid))
  seasons.add(season(day))
  Object.assign(value,{museum:counts.size,pref:areas.size,repeat:Math.max(value.repeat,counts.get(qid)),season:seasons.size})
  for(const r of rules)if(value[r.kind]>=r.goal)days[r.id]??=day
 }
 return rules.map(r=>({...r,day:days[r.id]||null,value:value[r.kind],rest:'あと'+Math.max(0,r.goal-value[r.kind])+units[r.kind]}))
}
export const earned=(visits,items)=>awards(visits,items).filter(a=>a.day)
export function upcoming(visits,items){
 const kinds=new Set()
 return awards(visits,items).filter(a=>!a.day&&!kinds.has(a.kind)&&kinds.add(a.kind))
}
export function added(before,after,items){
 const old=new Set(earned(before,items).map(a=>a.id))
 return earned(after,items).filter(a=>!old.has(a.id))
}
export function prefCounts(visits,items){
 const prefs=new Map(items.map(m=>[m.qid,m.pref])),counts={}
 for(const qid of summarize(visits).keys()){
  const pref=prefs.get(qid)
  if(pref)counts[pref]=(counts[pref]||0)+1
 }
 return counts
}
export const years=visits=>[...new Set(visits.map(v=>v.day.slice(0,4)))].sort().reverse()
export function yearly(visits,items,year){
 const current=visits.filter(v=>v.day.startsWith(year+'-'))
 const earlier=new Set(visits.filter(v=>v.day<year).map(v=>v.qid))
 const j=journey(current,items)
 return {year,museums:j.museums,visits:j.visits,prefs:j.prefs,favorite:j.favorite,
  fresh:[...summarize(current).keys()].filter(q=>!earlier.has(q)).length,counts:prefCounts(current,items)}
}

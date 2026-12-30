export const today=(d=new Date())=>new Date(d.getTime()+32400000).toISOString().slice(0,10)
export function validDay(s){
 return typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s>='0001-01-01'&&s<=today()&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
}
export function summarize(visits){
 const map=new Map()
 for(const {qid,day} of visits){
  const old=map.get(qid)
  map.set(qid,{count:(old?.count||0)+1,lastDay:old?.lastDay>day?old.lastDay:day})
 }
 return map
}
export function journey(visits,items,day=today()){
 const prefs=new Map(items.map(m=>[m.qid,m.pref]))
 const ordered=[...visits].sort((a,b)=>a.day.localeCompare(b.day))
 const seen=summarize(visits)
 const top=[...seen].sort((a,b)=>b[1].count-a[1].count||b[1].lastDay.localeCompare(a[1].lastDay))[0]
 return {
  museums:seen.size,
  visits:visits.length,
  prefs:new Set([...seen.keys()].map(q=>prefs.get(q)).filter(Boolean)).size,
  year:visits.filter(v=>v.day.slice(0,4)===day.slice(0,4)).length,
  first:ordered[0]||null,
  latest:ordered.at(-1)||null,
  favorite:top&&top[1].count>1?{...visits.find(v=>v.qid===top[0]),count:top[1].count}:null
 }
}

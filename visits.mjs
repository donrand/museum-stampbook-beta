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

// Read-only aggregate; dates use recorded Japan calendar days, not UTC instants.
export function visitAnalytics(visits,items,year='',day=today()){
 const rows=visits.filter(v=>typeof v.qid==='string'&&typeof v.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.day)&&v.day<=day&&Number.isFinite(Date.parse(v.day))&&new Date(v.day).toISOString().startsWith(v.day))
 const years=[...new Set([day.slice(0,4),...rows.map(v=>v.day.slice(0,4))])].sort((a,b)=>b.localeCompare(a))
 const selected=years.includes(year)?year:''
 const filtered=selected?rows.filter(v=>v.day.startsWith(selected+'-')):rows
 const index=new Map(items.map(m=>[m.qid,m]))
 const firstDays=new Map()
 for(const v of rows){if(!firstDays.has(v.qid)||firstDays.get(v.qid)>v.day)firstDays.set(v.qid,v.day)}
 const timeline=selected?Array.from({length:12},(_,i)=>selected+'-'+String(i+1).padStart(2,'0')):years.slice().reverse()
 const periods=new Map(timeline.map(key=>[key,{key,visits:0,museums:new Set()}]))
 const regions=new Map(),museums=new Map(),seenDates=new Set()
 let favorites=0,newMuseums=0
 for(const v of filtered){
  const m=index.get(v.qid),pref=/^(0[1-9]|[1-3][0-9]|4[0-7])$/.test(m?.pref||'')?m.pref:''
  const period=periods.get(v.day.slice(0,selected?7:4))
  period.visits++;period.museums.add(v.qid)
  if(!regions.has(pref))regions.set(pref,{pref,visits:0,museums:new Set()})
  const region=regions.get(pref);region.visits++;region.museums.add(v.qid)
  const museum=museums.get(v.qid)||{qid:v.qid,name:m?.name||v.name||v.qid,visits:0,lastDay:''}
  museum.visits++;if(v.day>museum.lastDay){museum.lastDay=v.day;if(!m?.name)museum.name=v.name||v.qid}
  museums.set(v.qid,museum);seenDates.add(v.day);if(v.fav)favorites++
 }
 for(const qid of museums.keys())if(!selected||firstDays.get(qid).startsWith(selected+'-'))newMuseums++
 const countRows=list=>[...list].map(x=>({...x,museums:x.museums.size}))
 return {year:selected,years,visits:filtered.length,museums:museums.size,newMuseums,activeDays:seenDates.size,favorites,
  revisitMuseums:museums.size-newMuseums,repeatVisits:filtered.length-newMuseums,prefCount:[...regions.keys()].filter(Boolean).length,
  timeline:countRows(periods.values()),regions:countRows(regions.values()).sort((a,b)=>b.visits-a.visits||a.pref.localeCompare(b.pref)),
  top:[...museums.values()].sort((a,b)=>b.visits-a.visits||b.lastDay.localeCompare(a.lastDay)||a.name.localeCompare(b.name,'ja'))}
}

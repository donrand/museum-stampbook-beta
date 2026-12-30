const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export function filterMuseums(items,query,pref,status='',visits=[],saved=null){
 const key=normalize(query)
 const seen=new Set(visits.map(v=>v.qid))
 return items.filter(x=>(!saved||saved.has(x.qid))&&(!pref||x.pref===pref)&&normalize(x.name).includes(key)&&
  (!status||seen.has(x.qid)===(status==='visited')))
}
export const hasCoordinates=m=>Number.isFinite(m.lat)&&Number.isFinite(m.lon)
export const eligibleDestination=m=>!m.status||m.status==='open'||m.status==='unknown'

export function regionalPicks(items,pref,visits,wanted,day){
 if(!pref)return []
 const visited=new Set(visits.map(v=>v.qid))
 const saved=new Set(wanted.map(m=>m.qid))
 const groups=[[],[],[]]
 for(const museum of items){
  if(museum.pref!==pref||!eligibleDestination(museum))continue
  const rank=visited.has(museum.qid)?2:saved.has(museum.qid)?0:1
  groups[rank].push(museum)
 }
 const dayNumber=Math.floor(Date.parse(day)/86400000)
 const picks=[]
 for(const group of groups){
  for(let i=0;i<group.length&&picks.length<3;i++){
   picks.push(group[(dayNumber+i)%group.length])
  }
 }
 return picks
}

const radians=degrees=>degrees*Math.PI/180
export function nearbyMuseums(items,{latitude,longitude},radiusKm){
 const originLat=radians(latitude)
 return items.filter(hasCoordinates).map(m=>{
  const lat=radians(m.lat)
  const halfLon=radians(m.lon-longitude)/2
  const haversine=Math.sin((lat-originLat)/2)**2+Math.cos(originLat)*Math.cos(lat)*Math.sin(halfLon)**2
  const distanceKm=12742*Math.asin(Math.sqrt(Math.min(1,haversine)))
  return {...m,distanceKm}
 }).filter(m=>m.distanceKm<=radiusKm).sort((a,b)=>a.distanceKm-b.distanceKm)
}
export function progress(items,visits){
 const seen=new Set(visits.map(v=>v.qid)), totals={}
 for(const {pref,qid} of items){
  if(!pref)continue
  const row=totals[pref]??={total:0,visited:0}
  row.total++
  if(seen.has(qid))row.visited++
 }
 return totals
}
export function monthDays(month,visits){
 const first=new Date(month+'-01T00:00:00Z')
 first.setUTCMonth(first.getUTCMonth()+1,0)
 const days=Array.from({length:first.getUTCDate()},()=>[])
 for(const v of visits)if(v.day.slice(0,7)===month)days[Number(v.day.slice(8))-1]?.push(v)
 return days
}

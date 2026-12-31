const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export function filterMuseums(items,query,pref,status='',visits=[],saved=null,city=''){
 const key=normalize(query)
 const seen=new Set(visits.map(v=>v.qid))
 return items.filter(x=>(!saved||saved.has(x.qid))&&(!pref||x.pref===pref)&&(!city||x.cityCode===city)&&
  (normalize(x.name).includes(key)||normalize(x.address||'').includes(key))&&
  (!status||seen.has(x.qid)===(status==='visited')))
}
export function withPlaces(items,places){
 return items.map(m=>{
  const p=places[m.qid]
  return p?{...m,...(p.city?{city:p.city,cityCode:p.code}:{}),address:p.address,addressLevel:p.level||'full'}:m
 })
}
// 全国地方公共団体コード順。北から並び、同じ市区町村の館が続く。
export function sortByCity(items){
 const key=m=>m.cityCode||(m.pref?m.pref+'999':'99999')
 return [...items].sort((a,b)=>key(a).localeCompare(key(b))||a.name.localeCompare(b.name,'ja'))
}
export function cities(items,pref){
 const rows=new Map()
 for(const m of items){
  if(m.pref!==pref||!m.cityCode)continue
  const row=rows.get(m.cityCode)||{code:m.cityCode,name:m.city,count:0}
  row.count++
  rows.set(m.cityCode,row)
 }
 return [...rows.values()].sort((a,b)=>a.code.localeCompare(b.code))
}
export const hasCoordinates=m=>Number.isFinite(m.lat)&&Number.isFinite(m.lon)
// 閉館・移転前の施設は新規の検索対象にしない。過去の記録の参照は別途維持する。
export const isListedMuseum=m=>m.status!=='closed'&&m.status!=='relocated'
export function mapLink(m,prefName=''){
 const query=m.address&&(!m.addressLevel||m.addressLevel==='full')?m.address:[prefName,m.city,m.address,m.name].filter(Boolean).join(' ')
 return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)
}
export const eligibleDestination=m=>!m.status||m.status==='open'||m.status==='unknown'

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
 for(const {pref,qid,status} of items){
  if(!pref||!seen.has(qid)&&(status==='closed'||status==='relocated'))continue
  const row=totals[pref]??={total:0,visited:0}
  row.total++
  if(seen.has(qid))row.visited++
 }
 return totals
}
export function filterVisits(visits,query,favorites,nameOf){
 const key=normalize(query)
 return visits.filter(v=>(!favorites||v.fav)&&[v.name,nameOf(v.qid),v.show,v.note].some(s=>normalize(s||'').includes(key)))
}
export function groupByPref(items){
 const groups=new Map()
 for(const m of sortByCity(items)){
  const pref=m.pref||''
  groups.set(pref,[...groups.get(pref)||[],m])
 }
 return [...groups].map(([pref,items])=>({pref,items})).sort((a,b)=>(a.pref||'99').localeCompare(b.pref||'99'))
}
export function monthDays(month,visits){
 const first=new Date(month+'-01T00:00:00Z')
 first.setUTCMonth(first.getUTCMonth()+1,0)
 const days=Array.from({length:first.getUTCDate()},()=>[])
 for(const v of visits)if(v.day.slice(0,7)===month)days[Number(v.day.slice(8))-1]?.push(v)
 return days
}

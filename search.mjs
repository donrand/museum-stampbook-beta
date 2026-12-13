const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
export function filterMuseums(items,query,pref,status='',visits=[]){
 const key=normalize(query)
 const seen=new Set(visits.map(v=>v.qid))
 return items.filter(x=>(!pref||x.pref===pref)&&normalize(x.name).includes(key)&&
  (!status||seen.has(x.qid)===(status==='visited')))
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

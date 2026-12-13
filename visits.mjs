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

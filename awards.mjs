import {summarize,journey} from './visits.mjs'
import {axes,rate} from './rank.mjs?v=20270102-ux14b'
const units={museum:'館',pref:'都道府県',region:'地方',local:'館',visit:'回',repeat:'回',season:'季節',month:'か月',top:'館',strength:'つ',here:'館',note:'件',show:'件',fav:'件'}
const rule=(group,kind,goal,mark,sub,name)=>({id:kind+goal,group,kind,goal,mark,sub,name})
const rules=[
 rule('めぐる','museum',1,'初','','はじめの一印'),
 ...[10,30,50,100].map(n=>rule('めぐる','museum',n,String(n),'館',n+'館めぐり')),
 ...[5,10,20].map(n=>rule('旅する','pref',n,String(n),'県',n+'都道府県')),
 rule('旅する','pref',47,'全','国','47都道府県'),
 rule('旅する','region',8,'八','地方','8つの地方すべて'),
 rule('旅する','local',10,'地','元','同じ県で10館'),
 rule('通う','repeat',3,'常','連','同じ館に3回'),
 rule('通う','visit',30,'30','回','通算30回'),
 rule('通う','visit',100,'100','回','通算100回'),
 rule('通う','season',4,'四','季','四季めぐり'),
 rule('通う','month',12,'12','か月','1月から12月まで'),
 rule('出会う','top',1,'S','','ランクS以上の館'),
 rule('出会う','top',5,'S','5館','ランクS以上を5館'),
 rule('出会う','strength',axes.length,'六','強み','6つの強みすべて'),
 rule('出会う','here',5,'5','唯一','ここだけの作品5館'),
 rule('残す','note',10,'感','想','感想を10件'),
 rule('残す','show',10,'展','覧会','展覧会名を10件'),
 rule('残す','fav',5,'★','','お気に入りを5件')
]
const ranked=new Set(['top','strength','here'])
const season=day=>Math.floor(Number(day.slice(5,7))%12/3)
// 北海道・東北・関東・中部・近畿・中国・四国・九州沖縄。県番号の最後の番号で分ける。
const region=pref=>[1,7,14,23,30,35,39,47].findIndex(last=>Number(pref)<=last)
// 保存はせず、訪問記録から毎回計算する。ランクを読めないときは、ランクを使う実績を出さない。
export function awards(visits,items,ranks){
 const prefs=new Map(items.map(m=>[m.qid,m.pref]))
 const counts=new Map(),perPref=new Map(),regions=new Set(),seasons=new Set(),months=new Set(),strengths=new Set()
 const value=Object.fromEntries(Object.keys(units).map(k=>[k,0])),days={}
 for(const {qid,day,note,show,fav} of [...visits].sort((a,b)=>a.day.localeCompare(b.day))){
  const pref=prefs.get(qid),entry=ranks?.[qid]
  if(!counts.has(qid)){
   if(pref){
    perPref.set(pref,(perPref.get(pref)||0)+1)
    regions.add(region(pref))
    value.local=Math.max(value.local,perPref.get(pref))
   }
   if(entry){
    const r=rate(entry)
    if(r.grade==='S'||r.grade==='SS')value.top++
    if(entry.here)value.here++
    for(const s of r.strengths)strengths.add(s)
   }
  }
  counts.set(qid,(counts.get(qid)||0)+1)
  seasons.add(season(day))
  months.add(day.slice(5,7))
  value.visit++
  if(note?.trim())value.note++
  if(show?.trim())value.show++
  if(fav)value.fav++
  Object.assign(value,{museum:counts.size,pref:perPref.size,region:regions.size,repeat:Math.max(value.repeat,counts.get(qid)),season:seasons.size,month:months.size,strength:strengths.size})
  for(const r of rules)if(value[r.kind]>=r.goal)days[r.id]??=day
 }
 return rules.filter(r=>ranks||!ranked.has(r.kind)).map(r=>({...r,day:days[r.id]||null,value:value[r.kind],rest:'あと'+Math.max(0,r.goal-value[r.kind])+units[r.kind]}))
}
export const earned=(visits,items,ranks)=>awards(visits,items,ranks).filter(a=>a.day)
export function added(before,after,items,ranks){
 const old=new Set(earned(before,items,ranks).map(a=>a.id))
 return earned(after,items,ranks).filter(a=>!old.has(a.id))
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

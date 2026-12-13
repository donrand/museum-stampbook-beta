import {today} from './visits.mjs'
import {esc} from './ui.mjs'
export async function loadGuide(get=fetch){
 try{
  const r=await get('./data/guide.json',{cache:'no-store'})
  if(r.ok)return await r.json()
 }catch{}
 return {}
}
export function guide(data,day=today()){
 const active=x=>x?.expires>=day&&/^https:\/\//.test(x.url)
 const link=(x,s)=>'<a target="_blank" rel="noreferrer" href="'+esc(x.url)+'">'+esc(s)+' ↗</a>'
 const links=Array.isArray(data?.links)?data.links.filter(active).sort((a,b)=>Number(b.label==='公式サイト')-Number(a.label==='公式サイト')):[]
 const events=Array.isArray(data?.events)?data.events.filter(active):[]
 return links.map(x=>{
  const group=links.filter(y=>y.label===x.label)
  const number=group.length>1?' '+(group.indexOf(x)+1):''
  return '<p>'+link(x,x.label+'を見る'+number)+'</p>'
 }).join('')+
 events.map(x=>'<article><b>'+esc(x.title)+'</b><p>'+esc(x.start)+' 〜 '+esc(x.end)+'</p>'+link(x,'公式日程')+'<small>出典　'+esc(x.source)+'　'+esc(x.checked)+' 確認</small></article>').join('')
}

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
 const order=['公式サイト','開催中の展覧会','開催予定の展覧会','展覧会案内','年間スケジュール','ジャパンサーチ']
 const active=x=>{
  try{
   const u=new URL(x.url)
   return x.expires>=day&&u.protocol==='https:'&&!u.username&&!u.password
  }catch{return false}
 }
 const link=(x,s)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(s)+' ↗</a>'
 const links=Array.isArray(data?.links)?data.links.filter(x=>active(x)&&order.includes(x.label))
  .sort((a,b)=>order.indexOf(a.label)-order.indexOf(b.label)):[]
 const events=Array.isArray(data?.events)?data.events.filter(active):[]
 return links.map(x=>{
  const group=links.filter(y=>y.label===x.label)
  const number=group.length>1?' '+(group.indexOf(x)+1):''
  return '<p>'+link(x,x.label+'を見る'+number)+'<small>'+esc(new URL(x.url).hostname)+'</small></p>'
 }).join('')+
 events.map(x=>'<article><b>'+esc(x.title)+'</b><p>'+esc(x.start)+' 〜 '+esc(x.end)+'</p>'+link(x,'公式日程')+'<small>出典　'+esc(x.source)+'　'+esc(x.checked)+' 確認</small></article>').join('')
}

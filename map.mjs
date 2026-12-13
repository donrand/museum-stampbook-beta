export function project(lat,lon){
 return [lat,lon].every(Number.isFinite)?[(lon-122)*8,(46-lat)*10]:null
}
export function points(items){
 const groups=new Map()
 for(const item of items){
  const p=project(item.lat,item.lon)
  if(!p)continue
  const k=p.join(',')
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(item)
 }
 return groups
}
export function drawMap(el,items,choose){
 const groups=points(items)
 el.innerHTML='<div class="controls"><button>＋</button><button>−</button><button>全体</button></div><svg aria-label="日本の美術館分布図"></svg><p>点を選ぶと周辺の館を表示します。ドラッグで移動できます。</p>'
 const svg=el.querySelector('svg')
 let scale=1,x=-6,y=-4,drag
 const redraw=()=>{
  svg.setAttribute('viewBox',[x,y,268/scale,268/scale].join(' '))
  svg.style.setProperty('--radius',1.55/scale**.8+'px')
 }
 const zoom=(factor,u=.5,v=.5)=>{
  const prev=scale
  scale=Math.max(1,Math.min(512,scale*factor))
  x+=268*u*(1/prev-1/scale);y+=268*v*(1/prev-1/scale)
  redraw()
 }
 const [plus,minus,reset]=el.querySelectorAll('button')
 plus.onclick=()=>zoom(2);minus.onclick=()=>zoom(.5)
 reset.onclick=()=>{scale=1;x=-6;y=-4;redraw()}
 svg.innerHTML=[...groups.keys()].map(k=>{
  const [cx,cy]=k.split(',')
  return '<circle cx="'+cx+'" cy="'+cy+'"></circle>'
 }).join('')
 redraw()
 svg.onwheel=e=>{
  e.preventDefault()
  const b=svg.getBoundingClientRect()
  zoom(e.deltaY>0?.7:1.4,(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
 }
 const touch=gesture()
 svg.onpointerdown=e=>{
  svg.setPointerCapture(e.pointerId)
  if(!touch.down(e.pointerId,e.clientX,e.clientY)){drag=null;return}
  drag={id:e.pointerId,u:e.clientX,v:e.clientY,x,y}
 }
 svg.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  touch.move(e.pointerId,e.clientX,e.clientY)
  const ratio=268/scale/svg.clientWidth
  x=drag.x-(e.clientX-drag.u)*ratio;y=drag.y-(e.clientY-drag.v)*ratio;redraw()
 }
 svg.onlostpointercapture=svg.onpointercancel=e=>{
  touch.cancel(e.pointerId)
  if(drag?.id===e.pointerId)drag=null
 }
 svg.onpointerup=e=>{
  const tap=touch.up(e.pointerId)
  if(!drag||drag.id!==e.pointerId)return
  const moved=Math.hypot(e.clientX-drag.u,e.clientY-drag.v)
  drag=null
  if(!tap||moved>5)return
  const b=svg.getBoundingClientRect(),ratio=268/scale/b.width
  const u=x+(e.clientX-b.left)*ratio,v=y+(e.clientY-b.top)*ratio
  const near=[...groups].map(([k,a])=>{
   const [cx,cy]=k.split(',')
   return [Math.hypot(cx-u,cy-v)/ratio,a]
  }).filter(([d])=>d<12).sort((a,b)=>a[0]-b[0]).flatMap(([,a])=>a)
  if(near.length)choose(near)
 }
}

// 一度でもドラッグ・複数指になった操作は最後の指が離れるまで選択しない。
export function gesture(){
 const active=new Set()
 let start,blocked
 return {
  down(id,x,y){
   if(!active.size){start={x,y};blocked=false}
   else blocked=true
   active.add(id)
   return !blocked
  },
  move(id,x,y){
   if(!active.has(id)||active.size!==1)return
   if(Math.hypot(x-start.x,y-start.y)>5)blocked=true
  },
  cancel(id){if(active.delete(id))blocked=true},
  up(id){return active.delete(id)&&!blocked&&!active.size}
 }
}

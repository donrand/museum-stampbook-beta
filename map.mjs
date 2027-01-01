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
const size=228,home={x:-4,y:-4}
export function bounds(places){
 const all=places.filter(Boolean)
 if(!all.length)return {...home,scale:1}
 const xs=all.map(p=>p[0]),ys=all.map(p=>p[1])
 const left=Math.min(...xs),top=Math.min(...ys)
 const span=Math.max(Math.max(...xs)-left,Math.max(...ys)-top,.8)*1.25
 const scale=Math.max(1,Math.min(512,size/span))
 return {scale,x:(left+Math.max(...xs))/2-size/scale/2,y:(top+Math.max(...ys))/2-size/scale/2}
}
export function drawMap(el,items,choose,{outline=null,pref='',position=null,fit='japan',locate,state=()=> 'new'}={}){
 const groups=points(items)
 el.innerHTML='<div class="controls"><button>＋</button><button>−</button><button>全体</button><button id="locate">現在地を表示</button></div><svg aria-label="日本の美術館分布図"></svg><p id="map-status" role="status"></p><p>点を選ぶと館を表示します。</p>'
 const svg=el.querySelector('svg')
 const me=position&&project(position.latitude,position.longitude)
 const near=me&&items.map(m=>project(m.lat,m.lon)).filter(Boolean).sort((a,b)=>Math.hypot(a[0]-me[0],a[1]-me[1])-Math.hypot(b[0]-me[0],b[1]-me[1])).slice(0,8)
 let {scale,x,y}=fit==='position'&&me?around(me,near):fit==='items'?bounds(items.map(m=>project(m.lat,m.lon))):{...home,scale:1}
 let drag
 const redraw=()=>{
  svg.setAttribute('viewBox',[x,y,size/scale,size/scale].join(' '))
  svg.style.setProperty('--radius',1.3/scale**.88+'px')
 }
 const zoom=(factor,u=.5,v=.5)=>{
  const prev=scale
  scale=Math.max(1,Math.min(512,scale*factor))
  x+=size*u*(1/prev-1/scale);y+=size*v*(1/prev-1/scale)
  redraw()
 }
 const [plus,minus,reset,here]=el.querySelectorAll('button')
 plus.onclick=()=>zoom(2);minus.onclick=()=>zoom(.5)
 reset.onclick=()=>{({x,y}=home);scale=1;redraw()}
 here.onclick=locate
 const land=Object.entries(outline||{}).map(([code,d])=>'<path class="land'+(code===pref?' chosen':'')+'" d="'+d+'"></path>').join('')
 svg.innerHTML='<g transform="scale(.01)">'+land+'</g>'+[...groups.keys()].map(k=>{
  const [cx,cy]=k.split(',')
  return '<circle class="pin-'+(groups.get(k).some(m=>state(m)==='wanted')?'wanted':groups.get(k).some(m=>state(m)==='visited')?'visited':'new')+'" cx="'+cx+'" cy="'+cy+'"></circle>'
 }).join('')+(me?'<g class="here"><circle class="halo" cx="'+me[0]+'" cy="'+me[1]+'"></circle><circle class="dot" cx="'+me[0]+'" cy="'+me[1]+'"></circle></g>':'')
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
  const ratio=size/scale/svg.clientWidth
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
  const b=svg.getBoundingClientRect(),ratio=size/scale/b.width
  const u=x+(e.clientX-b.left)*ratio,v=y+(e.clientY-b.top)*ratio
  const near=[...groups].map(([k,a])=>{
   const [cx,cy]=k.split(',')
   return [Math.hypot(cx-u,cy-v)/ratio,a]
  }).filter(([d])=>d<12).sort((a,b)=>a[0]-b[0]).flatMap(([,a])=>a)
  if(near.length)choose(near)
 }
}

// 現在地を中央に置き、近い館が入る範囲を表示する。
export function around([cx,cy],near){
 const reach=Math.max(.8,...near.map(([x,y])=>Math.max(Math.abs(x-cx),Math.abs(y-cy))))
 const scale=Math.max(4,Math.min(256,size/(reach*2.4)))
 return {scale,x:cx-size/scale/2,y:cy-size/scale/2}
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

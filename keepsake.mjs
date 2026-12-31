import {esc} from './ui.mjs'
import {progress} from './search.mjs'
import {summarize,today} from './visits.mjs'
import {awards,prefCounts,yearly,years} from './awards.mjs'
const none='#f3efe2',levels=['#eab9a3','#d67f63','#b33b26'],edge='#a9b3a4'
const shade=n=>!n?none:levels[n<2?0:n<4?1:2]
// 本州を大きく見せるため、離れた沖縄は左上の枠に描く。
const main={x:46,y:0,w:172,h:158},inset={x:52,y:6,w:34,h:38,from:{x:41.5,y:188,w:12.75,h:14.25}}
const box=b=>[b.x,b.y,b.w,b.h].join(' ')
export function badge(a){
 const done=Boolean(a.day)
 return `<figure class="badge${done?'':' next'}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="41" stroke-width="1"/>
  <text x="50" y="${a.sub?57:63}" font-size="${a.mark.length>2?28:35}">${a.mark}</text><text x="50" y="77" font-size="15">${a.sub}</text></svg>
  <figcaption><b>${a.name}</b><small>${done?a.day.replaceAll('-','.'):a.rest}</small>${done?'':`<progress aria-hidden="true" value="${a.value}" max="${a.goal}"></progress>`}</figcaption></figure>`
}
export function achievements(root,{visits,items,ranks}){
 const all=awards(visits,items,ranks)
 root.innerHTML=`<h2>実績</h2><p><span class="total">${all.filter(a=>a.day).length} / ${all.length}</span></p>`+
  [...new Set(all.map(a=>a.group))].map(g=>`<section class="badges"><h3>${g}</h3><div>${all.filter(a=>a.group===g).map(badge).join('')}</div></section>`).join('')
}
let chosen='',openYear=false,year=''
export function keepsake(root,{items,prefs,visits,loadOutline,lookup,card,nickname}){
 const rates=progress(items,visits),counts=prefCounts(visits,items)
 const all=years(visits)
 if(!all.includes(year))year=all.includes(today().slice(0,4))?today().slice(0,4):all[0]||''
 root.innerHTML=`<section class="passport-map"><h2>わたしの日本地図</h2>
  <div class="japan"></div>
  <p class="legend">${['1館','2〜3館','4館以上'].map((s,i)=>`<span><span class="swatch" style="background:${levels[i]}"></span>${s}</span>`).join('')}</p>
  <select id="pref-choice" aria-label="都道府県を選ぶ"><option value="">都道府県を選ぶ</option>${Object.keys(rates).sort().map(c=>`<option value="${c}">${esc(prefs[c])}　${rates[c].visited} / ${rates[c].total} 館</option>`).join('')}</select>
  <div id="pref-detail" aria-live="polite"></div></section>
  ${all.length?`<details class="yearly"><summary>一年のまとめ画像</summary><select id="year-choice" aria-label="年を選ぶ">${all.map(y=>`<option value="${y}">${Number(y)}年</option>`).join('')}</select>
  <canvas width="1080" height="1350" role="img"></canvas>
  <div class="actions"><button class="primary" id="save-year" disabled>画像を保存</button><button id="share-year" hidden>共有する</button></div><p id="year-status" role="status"></p></details>`:''}`
 const el=s=>root.querySelector(s)
 const select=el('#pref-choice')
 function choose(code){
  chosen=rates[code]?code:''
  select.value=chosen
  for(const p of root.querySelectorAll('.japan [data-code]'))p.classList.toggle('chosen',p.dataset.code===chosen)
  const target=el('#pref-detail')
  if(!chosen){target.replaceChildren();return}
  const {visited,total}=rates[chosen]
  const been=[...summarize(visits).keys()].map(lookup).filter(m=>m?.pref===chosen)
  target.innerHTML=`<p>達成率 ${Math.floor(100*visited/total)}%<progress aria-label="${esc(prefs[chosen])}" value="${visited}" max="${total}"></progress></p>${been.map(card).join('')}`
 }
 select.onchange=()=>choose(select.value)
 choose(chosen)
 loadOutline().then(outline=>{
  const target=el('.japan')
  if(!target?.isConnected)return
  if(!outline){target.textContent='日本地図を読み込めませんでした。';return}
  const path=([code,d])=>`<path data-code="${code}" d="${d}" fill="${shade(counts[code])}"></path>`
  const rows=Object.entries(outline)
  target.innerHTML=`<svg viewBox="${box(main)}" aria-hidden="true"><g transform="scale(.01)">${rows.filter(([c])=>c!=='47').map(path).join('')}</g>
   <svg x="${inset.x}" y="${inset.y}" width="${inset.w}" height="${inset.h}" viewBox="${box(inset.from)}"><g transform="scale(.01)">${rows.filter(([c])=>c==='47').map(path).join('')}</g></svg>
   <rect class="frame" x="${inset.x}" y="${inset.y}" width="${inset.w}" height="${inset.h}"></rect></svg>`
  target.onclick=e=>{const code=e.target.closest('[data-code]')?.dataset.code;if(code)choose(code)}
  choose(chosen)
 })
 const panel=el('.yearly')
 if(!panel)return ()=>{}
 const pick=el('#year-choice'),canvas=el('canvas'),save=el('#save-year'),share=el('#share-year')
 const say=s=>el('#year-status').textContent=s
 let file=null,turn=0
 async function draw(){
  if(!panel.open)return
  const mine=++turn
  file=null;save.disabled=true;share.hidden=true;say('')
  const stats=yearly(visits,items,year)
  const outline=await loadOutline()
  if(mine!==turn||!canvas.isConnected)return
  paint(canvas,stats,nickname(),outline)
  canvas.setAttribute('aria-label',`${Number(year)}年のまとめ　${stats.museums}館 ${stats.visits}回 ${stats.prefs}都道府県`)
  const blob=await new Promise(done=>canvas.toBlob(done,'image/png'))
  if(mine!==turn||!canvas.isConnected)return
  if(!blob){say('画像を作れませんでした。');return}
  file=new File([blob],`museum-stampbook-${year}.png`,{type:'image/png'})
  save.disabled=false
  try{share.hidden=!navigator.canShare?.({files:[file]})}catch{}
 }
 pick.value=year
 pick.onchange=()=>{year=pick.value;draw()}
 panel.ontoggle=()=>{openYear=panel.open;draw()}
 panel.open=openYear
 save.onclick=()=>{
  if(!file)return
  const a=document.createElement('a'),url=URL.createObjectURL(file)
  a.href=url;a.download=file.name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 share.onclick=async()=>{
  try{await navigator.share({files:[file]})}
  catch(e){if(e.name!=='AbortError')say('共有できませんでした。「画像を保存」をお使いください。')}
 }
 return draw
}
function fit(c,text,width){
 if(c.measureText(text).width<=width)return text
 const letters=[...text]
 while(letters.length&&c.measureText(letters.join('')+'…').width>width)letters.pop()
 return letters.join('')+'…'
}
const serif='"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif',sans='system-ui,sans-serif'
function paint(canvas,{year,museums,visits,prefs,fresh,favorite,counts},name,outline){
 const c=canvas.getContext('2d'),left=84,width=912
 c.setTransform(1,0,0,1,0,0)
 c.fillStyle='#203832';c.fillRect(0,0,1080,1350)
 c.textBaseline='alphabetic';c.textAlign='left'
 c.fillStyle='#e6b9a5';c.font='28px Georgia,serif';c.fillText('MUSEUM PASSPORT '+Number(year),left,118)
 c.fillStyle='#faf8f1';c.font='600 62px '+serif
 c.fillText(name?fit(c,name,width-c.measureText('さんの一年').width)+'さんの一年':Number(year)+'年の美術館めぐり',left,204)
 if(outline){
  const area=(to,from,codes)=>{
   const k=to.w/from.w
   c.save();c.beginPath();c.rect(to.x,to.y,to.w,to.h);c.clip()
   c.setTransform(k*.01,0,0,k*.01,to.x-from.x*k,to.y-from.y*k)
   c.strokeStyle=edge;c.lineWidth=100/k;c.lineJoin='round'
   for(const [code,d] of Object.entries(outline))if(codes(code)){const p=new Path2D(d);c.fillStyle=shade(counts[code]);c.fill(p);c.stroke(p)}
   c.restore()
  }
  const k=770/main.h,x=(1080-main.w*k)/2,y=250
  area({x,y,w:main.w*k,h:770},main,code=>code!=='47')
  const o={x:x+(inset.x-main.x)*k,y:y+(inset.y-main.y)*k,w:inset.w*k,h:inset.h*k}
  area(o,inset.from,code=>code==='47')
  c.strokeStyle='#ffffff55';c.lineWidth=2;c.strokeRect(o.x,o.y,o.w,o.h)
 }
 c.strokeStyle='#ffffff55';c.lineWidth=2;c.beginPath();c.moveTo(left,1058);c.lineTo(left+width,1058);c.stroke()
 for(const [i,[n,unit]] of [[museums,'館'],[visits,'回'],[prefs,'都道府県']].entries()){
  const at=left+i*310
  c.fillStyle='#faf8f1';c.font='600 88px '+serif;c.fillText(String(n),at,1160)
  const w=c.measureText(String(n)).width
  c.font='32px '+sans;c.fillText(unit,at+w+12,1160)
 }
 c.fillStyle='#dfe5df';c.font='30px '+sans
 c.fillText('はじめて訪れた館　'+fresh+'館',left,1226)
 if(favorite){
  const count='　'+favorite.count+'回'
  c.fillText(fit(c,'いちばん通った館　'+favorite.name,width-c.measureText(count).width)+count,left,1272)
 }
 c.fillStyle='#a9b8ae';c.font='24px '+serif;c.textAlign='right';c.fillText('美術館スタンプ帳',left+width,118)
}

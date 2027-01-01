import {esc,stamp} from './ui.mjs?v=20270102-ux14b'
import {eligibleDestination} from './search.mjs?v=20270102-ux14b'
import {rate} from './rank.mjs?v=20270102-ux14b'

// 未評価・調査中の館は抽選対象外。ランク情報が読み込めない場合も抽選しない。
export function gachaPool(items,ranks){
 return items.filter(m=>eligibleDestination(m)&&/^(SS|[SABC])$/.test(rate(ranks?.[m.qid]).grade))
}

export function pickMuseum(pool,previous,random=Math.random){
 const rest=pool.length>1?pool.filter(m=>m.qid!==previous?.qid):pool
 return rest[Math.floor(random()*rest.length)]
}
// 同じ館は重ねない。
export function pickMany(pool,count,random=Math.random){
 const rest=[...pool],list=[]
 while(list.length<count&&rest.length)list.push(...rest.splice(Math.floor(random()*rest.length),1))
 return list
}
export function greeting(visited,wanted){
 if(visited)return 'おなじみの館と再会！'
 if(wanted)return '行きたい館が出ました！'
 return 'はじめましての館です！'
}
const colors=['#b33b26','#39725f','#3b6181','#c08a3e']
const color=m=>colors[Number(m.qid.slice(1))%4]
// 上半分だけ色を付けたカプセル
const ball=(x,y,fill,i)=>`<g class="ball" style="--i:${i}"><circle cx="${x}" cy="${y}" r="17" fill="#fffdf8"/><path d="M${x-17} ${y}a17 17 0 0 1 34 0z" fill="${fill}"/><circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#203832" stroke-width="1.5"/></g>`
const spots=[[72,128],[107,132],[142,132],[177,128],[88,99],[124,103],[160,99],[106,72],[143,72]]
const machine=`<svg class="machine" viewBox="0 0 250 330" aria-hidden="true">
 <path d="M45 150V95a80 80 0 0 1 160 0v55z" fill="#e3eeea" stroke="#203832" stroke-width="3"/>
 ${spots.map(([x,y],i)=>ball(x,y,colors[i%4],i)).join('')}
 <path d="M62 92a64 64 0 0 1 30-50" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".8"/>
 <path d="M32 150h186v16H32z" fill="#203832"/><path d="M40 166h170v136H40z" fill="#b33b26"/><path d="M32 302h186v14H32z" fill="#203832"/>
 <text x="125" y="188" text-anchor="middle" fill="#faf8f1" font-size="14" font-weight="700" letter-spacing="3">美術館ガチャ</text>
 <g class="knob"><circle cx="125" cy="224" r="25" fill="#faf8f1" stroke="#203832" stroke-width="3"/><rect x="104" y="218" width="42" height="12" rx="6" fill="#c08a3e" stroke="#203832" stroke-width="2"/></g>
 <path d="M96 302v-20a29 24 0 0 1 58 0v20z" fill="#203832"/></svg>`

export function gacha(root,{pool,scope,label,badge,feature,isVisited,isWanted,want,detail,close,share}){
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 const wait=ms=>calm?Promise.resolve():new Promise(done=>setTimeout(done,ms))
 const many=Math.min(10,pool.length)
 const trait=m=>feature(m)?`<strong class="trait"><span>${esc(feature(m))}</span></strong>`:''
 let previous=null,busy=false
 root.innerHTML=`<button class="close" aria-label="閉じる">×</button><div class="gacha">
  <h2>次はどこへ行こう？</h2><p>${esc(scope)}</p>
  <div class="stage">${machine}<div class="capsule" hidden><i></i><i></i></div></div>
  <div class="prize" aria-live="polite"></div>
  <div class="turns"><button id="turn" class="primary">ハンドルを回す</button>${many>1?`<button id="turn-many">${many}連で回す</button>`:''}</div></div>`
 const box=root.querySelector('.gacha'),capsule=root.querySelector('.capsule')
 const prize=root.querySelector('.prize'),turn=root.querySelector('#turn'),turnMany=root.querySelector('#turn-many')
 root.querySelector('.close').onclick=close
 function show(m){
  const wanted=isWanted(m.qid)
  prize.innerHTML=`<p class="cheer">${greeting(isVisited(m.qid),wanted)}</p>${stamp(m)}<small>${label(m)}</small><h3>${esc(m.name)}</h3>${trait(m)}<p class="markers">${badge(m)}</p>
   <div class="actions"><button id="prize-want" aria-pressed="${wanted}">${wanted?'✓ 行きたいに保存済み':'＋ 行きたい'}</button><button id="prize-detail">くわしく見る</button></div><p role="status"></p>`
  const save=prize.querySelector('#prize-want')
  save.disabled=wanted
  save.onclick=async()=>{
   save.disabled=true
   try{await want(m);save.textContent='✓ 行きたいに保存済み';save.setAttribute('aria-pressed','true')}
   catch(e){save.disabled=false;prize.querySelector('[role=status]').textContent=e.message||'保存できませんでした。'}
  }
  prize.querySelector('#prize-detail').onclick=()=>detail(m)
  if(share){const panel=document.createElement('div');prize.append(panel);share(panel,m)}
 }
 function showMany(list){
  prize.innerHTML='<ol class="haul">'+list.map(m=>`<li><button data-q="${m.qid}">${stamp(m)}<span><small>${label(m)}</small><b>${esc(m.name)}</b>${trait(m)}<span class="markers">${badge(m)}</span></span></button></li>`).join('')+'</ol>'
  for(const button of prize.querySelectorAll('[data-q]')){
   const m=list.find(x=>x.qid===button.dataset.q)
   button.onclick=()=>detail(m,()=>{root.replaceChildren(...page);button.focus()})
  }
 }
 async function spin(count){
  if(busy)return
  busy=turn.disabled=true
  if(turnMany)turnMany.disabled=true
  prize.replaceChildren()
  root.closest('dialog').scrollTop=0
  box.className='gacha turning'
  turn.textContent='ガチャガチャ…'
  const list=count>1?pickMany(pool,count):[pickMuseum(pool,previous)]
  previous=list.at(-1)
  await wait(1100)
  capsule.hidden=false
  capsule.style.setProperty('--capsule',color(previous))
  box.className='gacha dropping'
  turn.textContent='コロン…'
  await wait(1000)
  box.className='gacha opening'
  await wait(450)
  if(!box.isConnected)return
  capsule.hidden=true
  box.className='gacha opened'
  if(count>1)showMany(list)
  else show(previous)
  turn.textContent='もう一度回す'
  busy=turn.disabled=false
  if(turnMany)turnMany.disabled=false
 }
 const page=[...root.childNodes]
 turn.onclick=()=>spin(1)
 if(turnMany)turnMany.onclick=()=>spin(many)
}

import {today} from './visits.mjs'
import {eligibleDestination} from './search.mjs'
import {esc} from './ui.mjs'

export function dailyMuseum(items,collection,day=today()){
 const pool=items.filter(m=>eligibleDestination(m)&&collection[m.qid]?.works?.length===3)
 if(!pool.length)return null
 // Stable shuffle shared by every browser, then walk once around the deck.
 let seed=20261230
 for(let i=pool.length-1;i>0;i--){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const j=seed%(i+1)
  ;[pool[i],pool[j]]=[pool[j],pool[i]]
 }
 return pool[Math.floor(Date.parse(day)/86400000)%pool.length]
}
export async function spotlight(box,items,prefs,state,save){
 try{
  const response=await fetch('./data/works.json')
  if(!response.ok)throw Error()
  const collection=await response.json()
  if(!box.isConnected)return
  const m=dailyMuseum(items,collection)
  if(!m)throw Error()
  const {theme,works}=collection[m.qid]
  const wanted=state.wanted.some(row=>row.qid===m.qid)
  box.innerHTML=`<div class="exhibit"><div class="painting"><img alt=""></div>
  <div class="exhibit-copy"><small>${today().replaceAll('-','.')}　／　${esc(prefs[m.pref])}</small>
  <h2>${esc(m.name)}</h2><p>${esc(theme)}</p>
  <div class="actions"><button data-q="${m.qid}">美術館の詳細</button>
  <button class="primary" id="save-feature" aria-pressed="${wanted}">${wanted?'✓ 行きたいから外す':'＋ 行きたい'}</button></div></div></div>
  <h2>所蔵作品から、注目の3点</h2>
  <div class="works">${works.map(w=>`<button><img loading="lazy" alt="" src="./art/${w.id}.jpg"><b>${esc(w.title)}</b><small>${esc(w.artist)}</small></button>`).join('')}</div>
  <div class="art-note" aria-live="polite"></div>
  <p class="source">所蔵作品が展示されていない場合があります。お出かけ前に公式情報をご確認ください。図版は一部のみの場合があります。</p>`
  const main=box.querySelector('.painting img')
  const buttons=box.querySelectorAll('.works button')
  const note=box.querySelector('.art-note')
  function choose(i){
   const w=works[i]
   main.hidden=false
   main.src='./art/'+w.id+'.jpg'
   main.alt=w.artist+'《'+w.title+'》'
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   note.innerHTML=`<b>${esc(main.alt)}</b><p>${esc(w.note)}</p>
    <small><a href="https://www.wikidata.org/wiki/${w.id}" target="_blank" rel="noreferrer">作品情報 · Wikidata ↗</a>　<a href="${esc(w.source)}" target="_blank" rel="noreferrer">画像 · Wikimedia Commons（PD）↗</a></small>`
  }
  box.querySelectorAll('img').forEach(el=>el.onerror=()=>{el.hidden=true})
  buttons.forEach((b,i)=>b.onclick=()=>choose(i))
  box.querySelector('#save-feature').onclick=e=>save(m,e.currentTarget)
  choose(0)
 }catch{box.textContent='今日の作品を読み込めませんでした。美術館は「探す」から検索できます。'}
}

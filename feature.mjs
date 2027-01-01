import {today} from './visits.mjs'
import {eligibleDestination} from './search.mjs?v=20270101-ux10'
import {esc} from './ui.mjs'
import {rate,axes} from './rank.mjs?v=20270101-ux10'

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
// 館の紹介と鑑賞のヒントは作品の紹介から分離する。所蔵と展示中を混同しない。
export function museumIntro(entry,collection){
 const ranked=entry?rate(entry):null
 const grade=ranked?.done&&/^(SS|[SABC])$/.test(ranked.grade)?ranked.grade:''
 const artists=(entry?.masterpiece?.items||[]).filter(x=>x.rule==='artist'&&x.count>0&&x.subject)
  .sort((a,b)=>(b.points||0)-(a.points||0)||(b.count||0)-(a.count||0))
 const names=[...new Set(artists.map(x=>x.subject))].slice(0,4)
 return {heading:entry?.feature||'',summary:entry?.comment||'',tip:collection?.visitTip||'',grade,estimated:axes.some(a=>entry?.[a.key]?.estimated),artists:names}
}
export async function spotlight(box,items,prefs,state,save,ranks,collection){
 try{
  if(!collection){
   const response=await fetch('./data/works.json')
   if(!response.ok)throw Error()
   collection=await response.json()
  }
  if(!box.isConnected)return
  const m=dailyMuseum(items,collection)
  if(!m)throw Error()
  const {theme,works}=collection[m.qid]
  const intro=museumIntro(ranks?.[m.qid],collection[m.qid])
  const wanted=state.wanted.some(row=>row.qid===m.qid)
  box.innerHTML=`<div class="exhibit"><div class="painting"><img alt=""></div>
  <div class="exhibit-copy"><small>${today().replaceAll('-','.')}　／　${esc(prefs[m.pref])}${m.city?'　'+esc(m.city):''}</small>
  <h2>${esc(m.name)}</h2>${intro.grade?'<span class="daily-grade">ランク '+esc(intro.grade)+(intro.estimated?'（推定含む）':'')+'</span>':''}
  ${intro.heading?'<p class="daily-lead">'+esc(intro.heading)+'</p>':''}
  ${intro.summary?'<p class="daily-summary">'+esc(intro.summary)+'</p>':''}
  <div class="actions"><button data-q="${m.qid}">美術館の詳細</button>
  <button class="primary" id="save-feature" aria-pressed="${wanted}">${wanted?'✓ 行きたいから外す':'＋ 行きたい'}</button></div></div></div>
  ${intro.tip||intro.artists.length?`<section class="daily-intro">
   ${intro.tip?`<h2>この美術館の楽しみ方</h2><p class="daily-tip">${esc(intro.tip)}</p>`:''}
   ${intro.artists.length?`<div class="daily-artists"><h3>注目の所蔵作家</h3><ul>${intro.artists.map(name=>'<li>'+esc(name)+'</li>').join('')}</ul></div>`:''}
   <p class="daily-source"><a href="./sources.html">美術館・所蔵情報の出典</a> · 展示中の作品は公式情報をご確認ください。</p>
  </section>`:''}
  <h2>所蔵作品から、注目の3点</h2>
  <p class="daily-theme">${esc(theme)}</p>
  <div class="works">${works.map(w=>`<button><img loading="lazy" alt="" src="./art/${w.id}.jpg"><b>${esc(w.title)}</b><small>${esc(w.artist)}</small></button>`).join('')}</div>
  <div class="art-note" aria-live="polite"></div>
  <p class="source">作品は展示されていない場合があります。</p>`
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

import {esc,notice} from './ui.mjs'
import {filterVisits,groupByPref} from './search.mjs?v=20270102-ux14b'
import {summarize} from './visits.mjs'
import {setFavorite,saveMemo} from './store.mjs'
let query='',favorites=false
const toggled=new Map()
export const star=on=>on?'★':'☆'
export function history(root,{state,lookup,canWrite,sync}){
 root.innerHTML=state.visits.length?`<div class="find"><input type="search" placeholder="館名・展覧会・感想" aria-label="履歴を館名・展覧会名・感想で探す"><button aria-label="お気に入りのみ">★のみ</button></div><div class="entries"></div>`:'<p>まだ訪問記録はありません。</p>'
 if(!state.visits.length)return
 const input=root.querySelector('input'),only=root.querySelector('button'),list=root.querySelector('.entries')
 const nameOf=q=>lookup(q).name
 function show(){
  only.setAttribute('aria-pressed',favorites)
  const rows=filterVisits(state.visits,query,favorites,nameOf).sort((a,b)=>b.day.localeCompare(a.day))
  list.innerHTML=rows.map(v=>`<article class="entry"><div><small>${v.day.replaceAll('-','.')}</small>${v.show?`<p class="show-name">${esc(v.show)}</p>`:''}
   <button class="link" data-q="${esc(v.qid)}">${esc(nameOf(v.qid))}</button><div class="note">${esc(v.note)}</div></div>
   <button class="fav" data-fav="${esc(v.id)}" aria-label="お気に入り" aria-pressed="${Boolean(v.fav)}"${canWrite?'':' disabled'}>${star(v.fav)}</button></article>`).join('')||'<p>該当する記録がありません。</p>'
 }
 input.value=query
 input.oninput=()=>{query=input.value;show()}
 only.onclick=()=>{favorites=!favorites;show()}
 list.onclick=async e=>{
  const button=e.target.closest('[data-fav]')
  if(!button)return
  const id=button.dataset.fav
  button.disabled=true
  try{await setFavorite(id,button.getAttribute('aria-pressed')!=='true');await sync()}
  catch{button.disabled=false;return notice('保存を確認できませんでした。再読み込みしてください。')}
  if(!list.isConnected)return
  show()
  ;(list.querySelector(`[data-fav="${id}"]`)||only).focus()
 }
 show()
}
export function wishlist(root,{state,prefs,lookup,card,canWrite,sync}){
 const seen=summarize(state.visits)
 let editing=''
 function show(){
  const memos=new Map(state.wanted.map(m=>[m.qid,m.memo||'']))
  const groups=groupByPref(state.wanted.map(m=>({...lookup(m.qid),qid:m.qid})))
  const open=pref=>toggled.get(pref)??groups.length===1
  function row(m){
   const memo=memos.get(m.qid),visit=seen.get(m.qid)
   const field=editing===m.qid?`<form><input name="memo" maxlength="200" aria-label="${esc(m.name)}のメモ"><div class="actions"><button class="primary">保存</button><button type="button" data-cancel>キャンセル</button></div></form>`
    :memo||canWrite?`<button class="memo${memo?'':' unset'}" data-memo="${esc(m.qid)}"${canWrite?'':' disabled'}>${memo?esc(memo):'＋ メモ'}</button>`:''
   return `<div class="wish">${card(m)}${field}${visit?`<small>最終訪問 ${visit.lastDay} ・ ${visit.count} 回</small>`:''}</div>`
  }
  root.innerHTML=`<h2>行きたい</h2><p><span class="total">${state.wanted.length} 館</span></p>`+(groups.map(g=>`<details class="pref-group" data-pref="${g.pref}"${open(g.pref)?' open':''}><summary>${esc(prefs[g.pref]||'地域未確認')}<span>${g.items.length}館</span></summary>${g.items.map(row).join('')}</details>`).join('')||'<p>「探す」から美術館を選んでみましょう。</p>')
  for(const d of root.querySelectorAll('details'))d.ontoggle=()=>toggled.set(d.dataset.pref,d.open)
  const form=root.querySelector('form')
  if(!form)return
  const input=form.elements.memo
  input.value=memos.get(editing)
  input.focus()
  form.querySelector('[data-cancel]').onclick=()=>finish(editing)
  form.onsubmit=async e=>{
   e.preventDefault()
   const qid=editing,save=form.querySelector('.primary')
   if(save.disabled)return
   save.disabled=true
   try{await saveMemo(qid,input.value.trim());await sync()}
   catch{save.disabled=false;return notice('保存を確認できませんでした。再読み込みしてください。')}
   if(form.isConnected)finish(qid)
  }
 }
 function finish(qid){
  editing=''
  show()
  root.querySelector(`[data-memo="${qid}"]`)?.focus()
 }
 root.onclick=e=>{
  const button=e.target.closest('[data-memo]')
  if(!button)return
  const draft=root.querySelector('form input')
  if(draft&&draft.value!==(state.wanted.find(m=>m.qid===editing)?.memo||'')&&!confirm('入力中の内容を破棄しますか？'))return
  editing=button.dataset.memo
  show()
 }
 show()
}

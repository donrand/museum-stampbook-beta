import {esc} from './ui.mjs'
import {journey} from './visits.mjs'

const key='museum-stampbook:nickname'
export function storedNickname(){
 try{return localStorage.getItem(key)?.trim()??null}catch{return null}
}
export function nickname(){return storedNickname()??''}
export function setNickname(name){
 try{
  const value=[...name.trim()].slice(0,24).join('')
  localStorage.setItem(key,value)
  return true
 }catch{return false}
}
const tabs=['スタンプ帳','行きたい','履歴','実績']
const date=day=>day.replaceAll('-','.')
export function memberHeader(view,{state,items,tab,select,renamed}){
 const j=journey(state.visits,items)
 const number=(label,value,unit)=>`<div><dt>${label}</dt><dd><b>${value}</b>${unit}</dd></div>`
 const milestone=(label,v,text)=>v?`<button data-q="${esc(v.qid)}"><small>${label}</small><b>${esc(v.name)}</b><span>${text}</span></button>`:''
 view.insertAdjacentHTML('afterbegin',`<section class="member">
  <small>MY PASSPORT</small>
  <div class="row"><h1></h1><button id="rename"></button></div>
  <form id="name-form" hidden><label>ニックネーム（空欄にすると削除）<input name="nickname" placeholder="例　みどり" maxlength="24" autocomplete="nickname"></label>
   <div class="actions"><button class="primary">保存</button><button type="button">キャンセル</button></div></form>
  <p id="name-status" role="status"></p>
  <dl class="journey${j.first?'':' journey-empty'}">${number('訪れた館',j.museums,'館')}${number('訪問',j.visits,'回')}${number('都道府県',j.prefs,'/ 47')}${number('今年の訪問',j.year,'回')}</dl>
  ${j.first?`<div class="milestones">${milestone('はじめの一館',j.first,date(j.first.day))}${milestone('最近の一館',j.latest,date(j.latest.day))}${milestone('いちばん通った館',j.favorite,j.favorite?j.favorite.count+' 回':'')}</div>`
   :'<p>最初のスタンプを押して、あなたの美術館巡りを始めましょう。</p>'}
  <div class="book-tabs">${tabs.map(t=>`<button aria-pressed="${t===tab}">${t}</button>`).join('')}</div></section>`)
 const el=s=>view.querySelector(s)
 const form=el('#name-form'),input=form.elements.nickname,rename=el('#rename')
 function title(){
  const name=nickname()
  el('.member h1').textContent=(name?name+' さん':'わたし')+'のあゆみ'
  rename.textContent=name?'名前を変更':'名前をつける'
 }
 function toggle(open){form.hidden=!open;rename.hidden=open}
 title()
 rename.onclick=()=>{input.value=nickname();el('#name-status').textContent='';toggle(true);input.focus()}
 form.querySelector('[type=button]').onclick=()=>toggle(false)
 form.onsubmit=e=>{
  e.preventDefault()
  if(!setNickname(input.value)){el('#name-status').textContent='保存できませんでした。ブラウザの保存設定を確認してください。';return}
  title();toggle(false);renamed?.()
 }
 for(const b of view.querySelectorAll('.book-tabs button'))b.onclick=()=>select(b.textContent)
}

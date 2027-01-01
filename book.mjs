import {writeThenRefresh} from './capabilities.mjs'
import {esc,$,keepMemo} from './ui.mjs?v=20270102-ux14b'
import {summarize,today} from './visits.mjs'
import {toggleWanted,saveVisit,deleteVisit} from './store.mjs'
const latest=(a,b)=>b.day.localeCompare(a.day)
export function book(state,lookup,card){
 const all=summarize([...state.visits].sort(latest))
 return '<h2>スタンプ帳</h2><p><span class="total">'+all.size+' 館</span></p><div class="grid stamp-album">'+[...all].map(([id,a])=>
  '<div class="stamp-album-entry">'+card(lookup(id))+'<p class="stamp-caption"><time datetime="'+esc(a.lastDay)+'">'+esc(a.lastDay.replaceAll('-', '.'))+'</time><span>'+a.count+' 回訪問</span></p></div>'
 ).join('')+'</div>'+(all.size?'':'<p>「探す」から美術館を選んでみましょう。</p>')
}
export function record(m,state,refresh,{quick=false}={}){
 const {qid,name}=m
 const el=$('#record')
 const visits=state.visits.filter(x=>x.qid===qid).sort(latest)
 const wanted=state.wanted.some(x=>x.qid===qid)
 el.innerHTML='<center>'+ (visits.length?'訪問 '+visits.length+' 回　最終 '+visits[0].day:'未訪問')+'</center><div class="actions"><button id="want">'+(wanted?'行きたいから外す':'＋ 行きたい')+'</button><button class="primary" id="add">'+(visits.length?'再訪を記録':'スタンプを押す')+'</button></div><div id="editor"></div><div role="status" id="error"></div>'+visits.map((v,i)=>'<article><b>'+v.day+'</b>'+(v.fav?' <span class="starred" role="img" aria-label="お気に入り">★</span>':'')+(v.show?'<p class="show-name">'+esc(v.show)+'</p>':'')+'<p class="note">'+esc(v.note)+'</p><div class="actions"><button data-edit="'+i+'">編集</button><button data-del="'+i+'">削除</button></div></article>').join('')
 let busy=false
 async function run(action){
  if(busy)return
  busy=true
  const result=await writeThenRefresh(action,refresh)
  if(result==='stale'){
   el.querySelectorAll('button').forEach(b=>b.disabled=true)
   el.querySelector('#error').textContent='保存済みです。表示を更新できないため再読込してください。'
  }
  if(result==='failed'){busy=false;el.querySelector('#error').textContent='保存できませんでした。日付とブラウザの保存設定を確認してください。'}
 }
 function edit(v){
  if(busy)return
  const competing=el.querySelectorAll('#want,#add,[data-edit],[data-del]')
  for(const b of competing)b.disabled=true
  const id=v?.id??crypto.randomUUID()
  $('#editor').innerHTML='<form><label>訪問日<input name="day" type="date" required min="0001-01-01" max="'+today()+'" value="'+(v?.day||today())+'"></label>'+(quick&&!v?'<details class="optional-visit"><summary>展覧会名・感想を追加（任意）</summary>':'')+'<label>展覧会名（任意）<input name="show" maxlength="100" autocomplete="off"></label><label>感想（任意）<textarea name="note" rows="3"></textarea></label><label class="favorite"><input name="fav" type="checkbox" value="1"'+(v?.fav?' checked':'')+'><span>お気に入り</span></label>'+(quick&&!v?'</details>':'')+'<div class="actions"><button class="primary">'+(quick&&!v?'スタンプを押す':'保存する')+'</button><button type="button">キャンセル</button></div></form>'
  const form=$('#editor form'),field=form.elements
  field.note.defaultValue=v?.note||''
  field.show.defaultValue=v?.show||''
  form.querySelector('[type=button]').onclick=()=>{
   if(busy||!discardDraft())return
   $('#editor').replaceChildren()
   for(const b of competing)b.disabled=false
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const show=field.show.value.trim()
   run(()=>saveVisit({id,qid,name,day:field.day.value,note:field.note.value,...(show&&{show}),...(field.fav.checked&&{fav:true})}))
  }
  form.scrollIntoView({block:'nearest'})
 }
 $('#want').onclick=()=>{if(!keepMemo(state.wanted,qid))run(()=>toggleWanted(m))}
 $('#add').onclick=()=>edit()
 el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(visits[b.dataset.edit]))
 el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
  if(confirm(visits.length===1?'最後の記録を削除するとスタンプも消えます。削除しますか？':'この訪問を削除しますか？'))run(()=>deleteVisit(visits[b.dataset.del].id))
 })
}

export function discardDraft(){
 const fields=document.querySelectorAll('#editor input,#editor textarea')
 return !Array.from(fields).some(f=>f.value!==f.defaultValue||f.checked!==f.defaultChecked)||confirm('入力中の内容を破棄しますか？')
}

import {monthDays} from './search.mjs?v=20270102-ux14b'
export function calendar(root,visits,lookup,card){
 let month=today().slice(0,7)
 function show(){
  const days=monthDays(month,visits)
  const start=new Date(month+'-01T00:00:00Z').getUTCDay()
  root.innerHTML='<div class="row"><button aria-label="前月">‹</button><b>'+month.replace('-','年')+'月</b><button aria-label="翌月">›</button></div>'+
   '<div class="days">'+[...'日月火水木金土'].map(d=>'<span>'+d+'</span>').join('')+
   '<span></span>'.repeat(start)+days.map((events,i)=>events.length?
    '<button data-day="'+i+'" aria-label="'+(i+1)+'日 '+events.length+'回">'+(i+1)+'</button>':'<span>'+(i+1)+'</span>').join('')+
   '</div><div aria-live="polite">印のある日を選ぶと訪問先を表示します。</div>'
  for(const [i,b] of root.querySelectorAll('.row button').entries()){
   b.disabled=i===0?month==='0001-01':month>=today().slice(0,7)
   b.onclick=()=>{
    const d=new Date(month+'-01T00:00:00Z')
    d.setUTCMonth(d.getUTCMonth()+(i?1:-1))
    month=d.toISOString().slice(0,7)
    show()
   }
  }
  for(const button of root.querySelectorAll('[data-day]'))button.onclick=()=>{
   const events=days[button.dataset.day]
   root.lastElementChild.innerHTML='<b>'+events[0].day+'　'+events.length+' 回</b>'+events.map(v=>card(lookup(v.qid))).join('')
  }
 }
 show()
}

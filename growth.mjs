import {esc,stamp} from './ui.mjs?v=20270102-ux14b'
import {rate} from './rank.mjs?v=20270102-ux14b'
import {eligibleDestination} from './search.mjs?v=20270102-ux14b'
import {journey,today} from './visits.mjs'

// 1. 美術館タイプ診断。好みの傾向を表す遊びであり、性格診断ではない。
export const types={
 building:{name:'建築探究家',description:'建物や空間そのものを楽しむ',axis:['building']},
 classic:{name:'名作コレクター',description:'歴史に残る作品や至宝に出会いたい',axis:['masterpiece','treasure']},
 hidden:{name:'秘境アートハンター',description:'その土地ならではの知られざる魅力を発掘する',axis:['only','history']},
 adventure:{name:'感性冒険家',description:'多様な作品や新しい表現に出会いたい',axis:['collection','only']},
 'building-classic':{name:'建築美の鑑賞家',description:'名作を包む建築や光まで味わいたい'},
 'building-hidden':{name:'空間の発掘家',description:'知られざる建築や静かな展示空間を探したい'},
 'building-adventure':{name:'空間クリエイター',description:'大胆な空間設計と新しい表現から刺激を受けたい'},
 'classic-building':{name:'名作と建築の巡礼者',description:'憧れの名作を、その舞台となる美しい建築で見たい'},
 'classic-hidden':{name:'至宝の発掘家',description:'有名な名作だけでなく、埋もれた逸品にも出会いたい'},
 'classic-adventure':{name:'アート史探究家',description:'歴史的な名作から現代の表現へ、変化をたどりたい'},
 'hidden-building':{name:'隠れた建築ハンター',description:'地域に根ざした小さな館と個性的な建築を見つけたい'},
 'hidden-classic':{name:'知られざる名作探偵',description:'意外な土地に眠る価値ある作品を探し出したい'},
 'hidden-adventure':{name:'ローカルアート冒険家',description:'旅先の文化と未知の表現が交わる場所へ行きたい'},
 'adventure-building':{name:'空間体験トラベラー',description:'作品と空間が一体になった体験を求めたい'},
 'adventure-classic':{name:'時代横断アート探究家',description:'新旧の作品を自由に行き来し、意外な共通点を見つけたい'},
 'adventure-hidden':{name:'未知の表現ハンター',description:'まだ知られていない作家や実験的な展示に出会いたい'}
}
const keys=['building','classic','hidden','adventure']
export const questions=[
 ['休日に気になる場所は？','建築が美しい場所','名画のある美術館','静かな小さな美術館','刺激的な展示空間'],
 ['美術館に入って最初に見るものは？','空間や光の入り方','有名な作品','館ならではの展示','初めて見る表現'],
 ['旅先で優先したいことは？','建物も含めて写真を撮る','傑作を実際に見る','地元独自の文化を知る','新しい体験をする'],
 ['好きな展示の雰囲気は？','デザインされた静かな空間','歴史を感じる重厚な空間','個性的で落ち着いた空間','驚きのある自由な空間'],
 ['つい人に話したくなるのは？','建築の工夫','作品の価値や背景','意外な場所の発見','作品から受けた衝撃'],
 ['次に美術館へ行くなら？','庭や外観も楽しめる館','名作が充実している館','そこにしかない魅力のある館','幅広いジャンルに出会える館']
]
export function diagnose(answers){
 if(!Array.isArray(answers)||answers.length!==questions.length||answers.some(a=>!keys.includes(a)))return null
 const scores=Object.fromEntries(keys.map(k=>[k,answers.filter(a=>a===k).length]))
 // 同点なら最後の質問から優先し、最終的な希望を反映する。
 const [primary,secondary]=[...new Set([...answers].reverse())].sort((a,b)=>scores[b]-scores[a])
 return secondary&&scores[secondary]>=2?primary+'-'+secondary:primary
}
function affinity(entry,key){
 const [primary,secondary]=key.split('-')
 const rows=rate(entry).scores
 const score=k=>Math.max(0,...rows.filter(s=>types[k].axis.includes(s.key)&&s.known).map(s=>s.base))
 return secondary?2*score(primary)+score(secondary):score(primary)
}
export function recommendations(items,ranks,key,limit=3){
 if(!Object.hasOwn(types,key)||!ranks)return []
 return items.filter(eligibleDestination).map(m=>({m,score:affinity(ranks[m.qid],key)}))
  .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.m.qid.localeCompare(b.m.qid)).slice(0,limit).map(x=>x.m)
}
const pageURL=()=>{
 const url=new URL(location.protocol==='file:'?location.href:'./',location.href)
 url.hash='';url.search=''
 return url
}
export function routeURL(hash=''){
 const url=pageURL();url.hash=hash;return url.href
}
function museumRows(items,prefs,ranks){
 return items.map(m=>'<button class="growth-museum" data-q="'+esc(m.qid)+'">'+stamp(m)+'<span><small>'+esc(prefs[m.pref]||'地域未確認')+'</small><b>'+esc(m.name)+'</b><small>'+esc(ranks?.[m.qid]?.feature||'')+'</small></span><em>›</em></button>').join('')
}
const diagnosisKey='museum-stampbook:diagnosis'
export function storedType(storage){
 try{const key=(storage??globalThis.localStorage).getItem(diagnosisKey);return Object.hasOwn(types,key)?key:null}catch{return null}
}
export function saveType(key,storage){
 try{if(Object.hasOwn(types,key))(storage??globalThis.localStorage).setItem(diagnosisKey,key)}catch{}
}
export function quiz(root,{items,prefs,ranks,initial,onResult}){
 let answers=[]
 function start(){
  root.innerHTML='<h2>美術館タイプ診断</h2><p>6問で16タイプから、あなたに合う美術館を探します。</p><button class="primary" id="quiz-start">診断する</button>'
  root.querySelector('#quiz-start').onclick=question
 }
 function question(){
  const n=answers.length,[title,...options]=questions[n]
  root.innerHTML='<div class="quiz-step"><small>質問 '+(n+1)+' / '+questions.length+'</small><progress value="'+n+'" max="'+questions.length+'"></progress><h2>'+esc(title)+'</h2><div class="quiz-options">'+options.map((s,i)=>'<button data-answer="'+keys[i]+'">'+esc(s)+'</button>').join('')+'</div><button id="quiz-back">'+(n?'前の質問':'最初に戻る')+'</button></div>'
  root.querySelector('#quiz-back').onclick=()=>{if(n){answers.pop();question()}else start()}
  for(const b of root.querySelectorAll('[data-answer]'))b.onclick=()=>{answers.push(b.dataset.answer);if(answers.length===questions.length)result(diagnose(answers),false,true);else question()}
 }
 function result(key,shared=false,persist=false){
  if(!Object.hasOwn(types,key)){start();return}
  if(persist){saveType(key);onResult?.()}
  const type=types[key],recs=recommendations(items,ranks,key)
  root.innerHTML='<div class="quiz-result"><small>'+(shared?'共有された美術館タイプ':'あなたの美術館タイプ')+'</small><h2>'+esc(type.name)+'</h2><p>'+esc(type.description)+'</p><p class="source">好みの傾向を楽しむための診断です。おすすめは美術館データの強みを参考にしています。</p></div><div class="growth-share"></div><h3>おすすめの美術館</h3>'+ (recs.length?museumRows(recs,prefs,ranks):'<p>おすすめの館情報は現在取得できません。</p>')+'<button id="quiz-again">'+(shared?'自分のタイプを診断する':'もう一度診断する')+'</button>'
  shareCard(root.querySelector('.growth-share'),{label:'美術館タイプ診断',title:type.name,subtitle:type.description,url:shareURL('type',key)})
  root.querySelector('#quiz-again').onclick=()=>{answers=[];question()}
 }
 if(initial&&Object.hasOwn(types,initial))result(initial,true);else if(storedType())result(storedType());else start()
}

// 2. 端末内で共有画像を生成。アプリの個人情報・画像をサーバーに送らない。
function lines(ctx,value,maxWidth,maxLines=3){
 const rows=[];let row=''
 for(const ch of Array.from(String(value))){
  if(ctx.measureText(row+ch).width>maxWidth&&row){rows.push(row);row=ch}else row+=ch
 }
 if(row)rows.push(row)
 if(rows.length>maxLines){
  const last=rows[maxLines-1]
  let chars=Array.from(last)
  while(chars.length&&ctx.measureText(chars.join('')+'…').width>maxWidth)chars.pop()
  return [...rows.slice(0,maxLines-1),chars.join('')+'…']
 }
 return rows
}
export function paintCard(canvas,{label,title,subtitle,url}){
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error('画像を作成できません')
 ctx.fillStyle='#203832';ctx.fillRect(0,0,1080,1350)
 ctx.strokeStyle='#bd9d69';ctx.lineWidth=3;ctx.strokeRect(54,54,972,1242)
 ctx.fillStyle='#d5ba87';ctx.font='30px Georgia, serif';ctx.fillText('MUSEUM PASSPORT',90,125)
 ctx.font='36px sans-serif';ctx.fillText(label,90,245)
 // オリジナルの抽象的なスタンプ装飾
 ctx.beginPath();ctx.arc(540,460,135,0,Math.PI*2);ctx.stroke()
 ctx.beginPath();ctx.arc(540,460,120,0,Math.PI*2);ctx.stroke()
 ctx.beginPath();ctx.moveTo(460,437);ctx.lineTo(540,390);ctx.lineTo(620,437);ctx.closePath();ctx.stroke()
 for(const x of [480,520,560,600]){ctx.beginPath();ctx.moveTo(x,449);ctx.lineTo(x,512);ctx.stroke()}
 ctx.beginPath();ctx.moveTo(455,519);ctx.lineTo(625,519);ctx.stroke()
 ctx.fillStyle='#faf8f1';ctx.font='bold 76px sans-serif'
 let y=720
 for(const line of lines(ctx,title,900,3)){ctx.fillText(line,90,y);y+=94}
 ctx.font='36px sans-serif';ctx.fillStyle='#e1d9c7'
 for(const line of lines(ctx,subtitle,900,3)){ctx.fillText(line,90,y+14);y+=47}
 ctx.strokeStyle='#bd9d69';ctx.beginPath();ctx.moveTo(90,1165);ctx.lineTo(990,1165);ctx.stroke()
 ctx.font='30px sans-serif';ctx.fillText('美術館パスポート',90,1220)
 ctx.font='24px sans-serif'
 const base=url.split('#')[0]
 ctx.fillText(lines(ctx,base,900,1)[0]||'',90,1265)
}
export function shareCard(root,content){
 root.innerHTML='<button class="primary quick-share" data-quick-share>リンクを共有</button><p class="quick-share-status" role="status"></p><details class="share-card"><summary>画像カードを作る</summary><canvas width="1080" height="1350" role="img" aria-label="'+esc(content.title)+'の共有カード"></canvas><div class="actions"><button class="primary" data-save disabled>画像を保存</button><button data-share hidden>共有する</button><button data-copy>リンクをコピー</button></div><input data-link aria-label="共有リンク" readonly><p role="status"></p></details>'
 const details=root.querySelector('details'),canvas=root.querySelector('canvas'),save=root.querySelector('[data-save]'),share=root.querySelector('[data-share]'),link=root.querySelector('[data-link]'),status=details.querySelector('[role=status]')
 link.value=content.url
 root.querySelector('[data-quick-share]').onclick=async()=>{
  const feedback=root.querySelector('.quick-share-status')
  try{
   if(navigator.share){await navigator.share({title:content.title,url:content.url});return}
   await navigator.clipboard.writeText(content.url);feedback.textContent='リンクをコピーしました。'
  }catch(e){if(e.name!=='AbortError'){details.open=true;link.select();feedback.textContent='下のリンクを手動でコピーしてください。'}}
 }
 let file=null
 details.ontoggle=()=>{
  if(!details.open||file)return
  try{paintCard(canvas,content);canvas.toBlob(blob=>{
   if(!blob){status.textContent='画像を作成できませんでした。';return}
   file=new File([blob],'museum-passport.png',{type:'image/png'})
   save.disabled=false
   try{share.hidden=!navigator.canShare?.({files:[file]})}catch{}
  },'image/png')}catch{status.textContent='画像は作成できませんが、リンクを共有できます。'}
 }
 save.onclick=()=>{
  if(!file)return
  const url=URL.createObjectURL(file),a=document.createElement('a')
  a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 share.onclick=async()=>{
  if(!file)return
  try{await navigator.share({files:[file],title:content.title,text:content.url})}catch(e){if(e.name!=='AbortError')status.textContent='画像の保存とリンクのコピーをお使いください。'}
 }
 root.querySelector('[data-copy]').onclick=async()=>{
  try{await navigator.clipboard.writeText(content.url);status.textContent='リンクをコピーしました。'}
  catch{link.select();status.textContent='リンクを選択しました。手動でコピーしてください。'}
 }
}
export function museumShare(root,m,prefs,visited=false,gacha=false){
 shareCard(root,{label:gacha?'美術館ガチャ':visited?'訪問スタンプ':'美術館パスポート',title:m.name,subtitle:prefs[m.pref]||'地域未確認',url:shareURL('museum',m.qid)})
}

// 4. 訪問した異なる館数だけで称号を算出し、過去記録にも適用する。
export const levels=[[0,'アートビギナー'],[5,'美術館探検家'],[10,'アートトラベラー'],[30,'アートコレクター'],[50,'ミュージアムマスター'],[100,'アートレジェンド']]
export function levelFor(count){
 const index=Math.max(0,levels.filter(([n])=>count>=n).length-1)
 const [min,title]=levels[index],next=levels[index+1]?.[0]??null
 return {level:index+1,title,min,next,remaining:next===null?0:Math.max(0,next-count),progress:next===null?1:Math.max(0,Math.min(1,(count-min)/(next-min)))}
}
export function levelPanel(count){
 const l=levelFor(count)
 return '<section class="growth-level"><div><small>LEVEL '+l.level+'</small><h2>'+esc(l.title)+'</h2><p>'+(l.next===null?'最高レベル達成！':'次のレベルまであと '+l.remaining+' 館')+'</p></div><progress value="'+l.progress+'" max="1" aria-label="次のレベルへの進捗"></progress><small>'+count+' 館訪問済み'+(l.next===null?'':' / 目標 '+l.next+' 館')+'</small></section>'
}

// 5. 週末候補。休館・閉館は除外し、行きたい・未訪問を優先する。
// 同じ週末と条件なら同じ候補（開館日・展示状況は確認済みとはみなさない）。
export function weekendDate(day=today()){
 const d=new Date(day+'T00:00:00Z')
 if(d.getUTCDay()!==0)d.setUTCDate(d.getUTCDate()+(6-d.getUTCDay()+7)%7)
 else d.setUTCDate(d.getUTCDate()-1)
 return d.toISOString().slice(0,10)
}
function seeded(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
export function weekendPicks(items,pref,visits,wanted,day=today(),limit=3){
 if(!pref)return []
 const seen=new Set(visits.map(v=>v.qid)),want=new Set(wanted.map(v=>v.qid)),date=weekendDate(day)
 const priority=m=>!seen.has(m.qid)&&want.has(m.qid)?0:!seen.has(m.qid)?1:want.has(m.qid)?2:3
 return items.filter(m=>m.pref===pref&&eligibleDestination(m)).sort((a,b)=>priority(a)-priority(b)||seeded(date+a.qid)-seeded(date+b.qid)||a.qid.localeCompare(b.qid)).slice(0,limit)
}
let chosenPref=''
export function weekend(root,{items,prefs,ranks,state}){
 root.innerHTML='<h2>今週末、どこへ行こう？</h2><p>行きたい館と未訪問の館から、地域別に3館をご提案。</p><label>お出かけ先<select><option value="">都道府県を選択</option>'+Object.entries(prefs).sort().map(([code,name])=>'<option value="'+esc(code)+'">'+esc(name)+'</option>').join('')+'</select></label><div class="weekend-results" aria-live="polite"></div>'
 const select=root.querySelector('select'),out=root.querySelector('.weekend-results')
 select.value=chosenPref
 function draw(){
  chosenPref=select.value
  if(!chosenPref){out.textContent='出かけたい都道府県を選びましょう。';return}
  const picks=weekendPicks(items,chosenPref,state.visits,state.wanted)
  out.innerHTML='<small>'+weekendDate().replaceAll('-','.')+'（土）からの週末候補</small>'+(picks.length?museumRows(picks,prefs,ranks):'<p>候補の館がありません。</p>')+'<p class="source">開館日・営業時間・展示内容・予約の要否は、各館の公式サイトでご確認ください。</p>'
 }
 select.onchange=draw;draw()
}

// 7. 公開プロフィールのMVP。共有した時点の集計だけをURLフラグメントに含める。
// 保存先・アカウントID・館ID・訪問日・感想・メモは含まない。
export function profileSnapshot(visits,items,name=''){
 const j=journey(visits,items)
 return {v:1,n:[...String(name).trim()].slice(0,24).join(''),m:j.museums,r:j.visits,p:j.prefs}
}
export function encodeProfile(profile){return encodeURIComponent(JSON.stringify(profile))}
function validProfile(x){
 return !!x&&Object.keys(x).sort().join(',')==='m,n,p,r,v'&&x.v===1&&typeof x.n==='string'&&[...x.n].length<=24&&[x.m,x.r,x.p].every(Number.isSafeInteger)&&x.m>=0&&x.r>=x.m&&x.r<=1000000&&x.p>=0&&x.p<=Math.min(47,x.m)
}
export function decodeProfile(raw){
 if(typeof raw!=='string'||raw.length>1200)return null
 try{
  const x=JSON.parse(decodeURIComponent(raw))
  return validProfile(x)?x:null
 }catch{return null}
}
// バージョン付きの自己完結コード。ランダムな接頭部を持つが暗号化ではない。
// サーバーや短縮URLサービスに共有情報を保存しない。
const shareKinds=['profile','type','museum']
const shareEncoder=new TextEncoder()
const shareDecoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
const museumId=q=>typeof q==='string'&&/^Q[1-9][0-9]{0,19}$/.test(q)
function base64url(bytes){return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
export function encodeShare(kind,value){
 const tag=shareKinds.indexOf(kind)
 let payload
 if(kind==='profile'&&validProfile(value)){
  const name=shareEncoder.encode(value.n)
  payload=new Uint8Array(7+name.length)
  for(const [offset,n] of [[0,value.m],[3,value.r]]){
   payload[offset]=n>>>16;payload[offset+1]=n>>>8;payload[offset+2]=n
  }
  payload[6]=value.p;payload.set(name,7)
 }else if((kind==='type'&&typeof value==='string'&&Object.hasOwn(types,value))||(kind==='museum'&&museumId(value))){
  payload=shareEncoder.encode(value)
 }else throw Error('無効な共有データ')
 const bytes=new Uint8Array(8+payload.length)
 crypto.getRandomValues(bytes.subarray(0,6))
 bytes[6]=1;bytes[7]=tag;bytes.set(payload,8)
 return base64url(bytes)
}
export function decodeShare(raw){
 if(typeof raw!=='string'||! /^[A-Za-z0-9_-]{11,160}$/.test(raw))return null
 try{
  const bytes=Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  if(base64url(bytes)!==raw||bytes[6]!==1)return null
  const kind=shareKinds[bytes[7]],payload=bytes.subarray(8)
  let value
  if(kind==='profile'){
   if(payload.length<7||payload.length>103)return null
   const read=i=>payload[i]*65536+payload[i+1]*256+payload[i+2]
   value={v:1,n:shareDecoder.decode(payload.subarray(7)),m:read(0),r:read(3),p:payload[6]}
   if(!validProfile(value))return null
  }else if(kind==='type'||kind==='museum'){
   value=shareDecoder.decode(payload)
   if(kind==='type'?!Object.hasOwn(types,value):!museumId(value))return null
  }else return null
  return {kind,value}
 }catch{return null}
}
export function shareURL(kind,value){return routeURL('s='+encodeShare(kind,value))}
export function profilePanel(root,{visits,items,nickname}){
 root.innerHTML='<section class="public-editor"><h2>公開プロフィール</h2><p>訪問館数・訪問回数・都道府県数・称号のみを共有します。</p><label class="profile-option"><input type="checkbox">ニックネームも含める（任意）</label><p><small>共有時点のスナップショットです。リンクには集計情報が含まれ（暗号化されません）、リンクを知っている人は閲覧でき、発行済みリンクの取り消しや自動更新はできません。</small></p><button class="primary" data-profile>共有リンクを作る</button><div class="growth-share"></div></section>'
 const option=root.querySelector('input'),area=root.querySelector('.growth-share')
 option.onchange=()=>area.replaceChildren()
 root.querySelector('[data-profile]').onclick=()=>{
  const p=profileSnapshot(visits,items,option.checked?nickname():'')
  shareCard(area,{label:'公開プロフィール',title:p.n?p.n+' の美術館巡り':'わたしの美術館巡り',subtitle:p.m+' 館 / '+p.r+' 回 / '+p.p+' 都道府県',url:shareURL('profile',p)})
  area.querySelector('details').open=true
 }
}
export function publicProfile(root,p,onHome){
 root.innerHTML=p?'<section class="growth-public"><small>SHARED MUSEUM PASSPORT</small><h1>'+esc(p.n||'ある美術館好き')+' の美術館巡り</h1><div class="growth-stats"><div><b>'+p.m+'</b>館</div><div><b>'+p.r+'</b>回</div><div><b>'+p.p+'</b>都道府県</div></div>'+levelPanel(p.m)+'<p class="source">共有時点の自己申告記録に基づくプロフィールです。</p><button class="primary" data-home>自分のスタンプ帳を始める</button></section>':'<section class="growth-public"><h1>共有リンクを読み込めませんでした</h1><button class="primary" data-home>ホームへ</button></section>'
 root.querySelector('[data-home]').onclick=onHome
}

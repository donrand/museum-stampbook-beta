import {today} from './visits.mjs'
import {esc} from './ui.mjs'
export async function loadGuide(get=fetch){
 try{
  const r=await get('./data/guide.json',{cache:'no-store'})
  if(r.ok)return await r.json()
 }catch{}
 return {}
}
export function guide(data,day=today()){
 const order=['公式サイト','開催中の展覧会','開催予定の展覧会','展覧会案内','年間スケジュール','ジャパンサーチ']
 const active=x=>{
  try{
   const u=new URL(x.url)
   return x.expires>=day&&u.protocol==='https:'&&!u.username&&!u.password
  }catch{return false}
 }
 const link=(x,s)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(x.url)+'">'+esc(s)+' ↗</a>'
 const links=Array.isArray(data?.links)?data.links.filter(x=>active(x)&&order.includes(x.label))
  .sort((a,b)=>order.indexOf(a.label)-order.indexOf(b.label)):[]
 const events=Array.isArray(data?.events)?data.events.filter(active):[]
 return links.map(x=>{
  const group=links.filter(y=>y.label===x.label)
  const number=group.length>1?' '+(group.indexOf(x)+1):''
  return '<p>'+link(x,x.label+'を見る'+number)+'<small>'+esc(new URL(x.url).hostname)+'</small></p>'
 }).join('')+
 events.map(x=>'<article><b>'+esc(x.title)+'</b><p>'+esc(x.start)+' 〜 '+esc(x.end)+'</p>'+link(x,'公式日程')+'<small>出典　'+esc(x.source)+'　'+esc(x.checked)+' 確認</small></article>').join('')
}

// A digest of catalog fields and allowed links, never inferred opening hours or fees.
export function museumOverview(m,entry,data,day=today(),loading=false){
 const states={open:'開館登録あり',unknown:'開館状況未確認',review:'再開状況を確認中',temporarily_closed:'休館中',closed:'閉館',relocated:'移転・改称'}
 const status=states[m?.status]||states.unknown
 const unavailable=['closed','relocated','temporarily_closed','review'].includes(m?.status)
 const n=rule=>(entry?.treasure?.items||[]).filter(x=>x.rule===rule).reduce((sum,x)=>sum+(Number.isSafeInteger(x.count)&&x.count>0?x.count:1),0)
 const figures=[['所蔵資料数',entry?.size,'約','点'],['国宝の登録',n('national'),'','件'],['重要文化財の登録',n('important'),'','件']].filter(([,v])=>Number.isSafeInteger(v)&&v>0)
 const links=guide(data,day)
 const official=(data?.links||[]).some(x=>{try{const u=new URL(x.url);return x.label==='公式サイト'&&x.expires>=day&&u.protocol==='https:'&&!u.username&&!u.password}catch{return false}})
 return '<h3>来館情報</h3><div class="museum-info-status"><span class="museum-status'+(unavailable?' attention':'')+'">'+esc(status)+'</span><small>'+(m?.asOf?'館データ基準日 '+esc(m.asOf)+' · ':'')+'当日の営業を保証するものではありません。</small></div>'+
 (entry?.feature?'<p class="museum-intro">'+esc(entry.feature)+'</p>':'')+
 (figures.length?'<dl class="museum-facts">'+figures.map(([label,value,prefix,unit])=>'<div><dt>'+label+'</dt><dd>'+prefix+' <b>'+value.toLocaleString('ja-JP')+'</b> '+unit+'</dd></div>').join('')+'</dl><small>掲載済みの評価資料に基づく参考値です。未登録の項目は表示しません。</small>':'')+
 '<div class="museum-visit-check"><h4>訪問前に確認</h4><dl><div><dt>開館時間・休館日</dt><dd>'+ (official?'公式サイトで確認':'未登録')+'</dd></div><div><dt>入館料・予約</dt><dd>'+(official?'公式サイトで確認':'未登録')+'</dd></div><div><dt>展覧会の会期・展示状況</dt><dd>公式案内で確認</dd></div></dl>'+(unavailable?'<p class="museum-warning">訪問前に営業状況・再開予定を確認してください。</p>':'')+'</div>'+
 '<h3 class="museum-links-heading">公式情報・展覧会</h3>'+(loading?'<p role="status">公式案内を読み込んでいます…</p>':links?'<div class="museum-guide-links">'+links+'</div>':'<p>確認済みの公式案内がありません。</p>')+'<small>案内のリンクは登録期限内のものを表示します。個別の開館時間・料金・会期は転載していません。</small>'
}

// 展覧会の公式ページへの索引。リンク種別は個々の展覧会の開催を保証しない。
const exhibitionKinds=[['now','開催中の展覧会'],['next','開催予定の展覧会'],['guide','展覧会案内'],['calendar','年間スケジュール']]
const normalize=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ja-JP').replace(/\s/g,'')
function exhibitionKind(label){return exhibitionKinds.find(([,name])=>name===label)?.[0]}
function validOfficialLink(row,day){
 try{const url=new URL(row.url);return /^\d{4}-\d{2}-\d{2}$/.test(row.expires)&&row.expires>=day&&url.protocol==='https:'&&!url.username&&!url.password&&Boolean(exhibitionKind(row.label))}catch{return false}
}
export function exhibitionDirectory(items,data,day=today()){
 return items.filter(m=>m.status!=='closed'&&m.status!=='relocated').flatMap(m=>{
  const links=(Array.isArray(data?.[m.qid]?.links)?data[m.qid].links:[]).filter(x=>validOfficialLink(x,day))
  const seen=new Set(),unique=links.filter(x=>{const key=x.label+'\n'+x.url;if(seen.has(key))return false;seen.add(key);return true})
  unique.sort((a,b)=>exhibitionKinds.findIndex(([,n])=>n===a.label)-exhibitionKinds.findIndex(([,n])=>n===b.label))
  return unique.length?[{museum:m,links:unique}]:[]
 }).sort((a,b)=>(a.museum.pref||'99').localeCompare(b.museum.pref||'99')||a.museum.name.localeCompare(b.museum.name,'ja'))
}
export function filterExhibitionDirectory(rows,{kind='',pref='',query='',wanted=null}={}){
 const q=normalize(query)
 return rows.filter(({museum:m})=>(!pref||m.pref===pref)&&(!wanted||wanted.has(m.qid))&&[m.name,m.city,m.address].some(x=>normalize(x).includes(q))).flatMap(row=>{
  const links=kind?row.links.filter(x=>exhibitionKind(x.label)===kind):row.links
  return links.length?[{...row,links}]:[]
 })
}
export async function exhibitionCatalog(root,{items,prefs,wanted,canRead,back,get=fetch}){
 root.innerHTML='<div class="exhibition-heading"><div><h1>展覧会を探す</h1><p>美術館の確認済み公式案内から探せます。</p></div><button data-exhibitions-back>美術館検索へ</button></div><p role="status">公式案内を読み込んでいます…</p>'
 root.querySelector('[data-exhibitions-back]').onclick=back
 let data
 try{
  const r=await get('./data/guide.json',{cache:'no-store'});if(!r.ok)throw Error()
  data=await r.json();if(!data||typeof data!=='object'||Array.isArray(data))throw Error()
 }catch{
  if(root.isConnected){const status=root.querySelector('[role=status]');status.innerHTML='公式案内を取得できませんでした。<button data-retry>再試行</button>';status.querySelector('button').onclick=()=>exhibitionCatalog(root,{items,prefs,wanted,canRead,back,get})}
  return
 }
 if(!root.isConnected)return
 const filters={kind:'',pref:'',query:'',wanted:null}
 let limit=24
 // 新しい日付では期限切れを再除外する。
 const rows=()=>exhibitionDirectory(items,data,today())
 const labels=[['','すべての案内'],['now','開催中の案内'],['next','開催予定の案内'],['guide','展覧会案内'],['calendar','年間スケジュール']]
 root.insertAdjacentHTML('beforeend',`<div class="exhibition-controls"><div class="exhibition-kinds" role="group" aria-label="公式案内の種類">${labels.map(([key,label])=>`<button data-kind="${key}" aria-pressed="${!key}">${esc(label)} <span data-kind-count="${key}"></span></button>`).join('')}</div><div class="exhibition-fields"><input type="search" aria-label="展覧会案内の館名・地域" placeholder="館名・市区町村で検索"><select aria-label="展覧会案内の都道府県"><option value="">全国すべて</option>${Object.keys(prefs).sort().map(code=>`<option value="${esc(code)}">${esc(prefs[code])}</option>`).join('')}</select>${canRead?'<button data-exhibition-wanted aria-pressed="false">行きたい館のみ</button>':''}</div></div><p class="exhibition-disclaimer">公式案内ページの種類です。各展覧会の名称・会期・料金・開館日はリンク先でご確認ください。</p><div class="exhibition-results"></div>`)
 const list=root.querySelector('.exhibition-results'),count=root.querySelector('[role=status]')
 count.className='exhibition-count'
 const draw=()=>{
  const base=filterExhibitionDirectory(rows(),{...filters,kind:''}),filtered=filterExhibitionDirectory(base,{kind:filters.kind})
  for(const [key] of labels){const n=filterExhibitionDirectory(base,{kind:key}).length;root.querySelector(`[data-kind-count="${key}"]`).textContent=n}
  count.textContent=`${filtered.length.toLocaleString()} 館・${filtered.reduce((n,r)=>n+r.links.length,0).toLocaleString()} 件の公式案内`
  list.innerHTML=filtered.length?filtered.slice(0,limit).map(({museum:m,links})=>`<article class="exhibition-entry"><div class="exhibition-entry-title"><div><small>${esc(prefs[m.pref]||'地域未確認')}${m.city?' · '+esc(m.city):''}</small><h2>${esc(m.name)}</h2>${m.status==='temporarily_closed'?'<span class="rank-marker pending">休館中</span>':m.status==='review'?'<span class="rank-marker pending">営業状況確認中</span>':''}</div><button data-q="${esc(m.qid)}">館の詳細 ›</button></div><div class="exhibition-links">${links.map(x=>`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.label)}</b><small>${esc(new URL(x.url).hostname)} ↗</small></a>`).join('')}</div></article>`).join('')+' '+(filtered.length>limit?'<button data-exhibitions-more>もっと見る</button>':''):'<p class="empty">条件に合う確認済みの案内はありません。案内が未掲載でも展覧会がないとは限りません。</p>'
  const more=list.querySelector('[data-exhibitions-more]');if(more)more.onclick=()=>{limit+=24;draw();list.querySelectorAll('.exhibition-entry')[limit-24]?.querySelector('button')?.focus()}
 }
 for(const b of root.querySelectorAll('[data-kind]'))b.onclick=()=>{filters.kind=b.dataset.kind;limit=24;for(const x of root.querySelectorAll('[data-kind]'))x.setAttribute('aria-pressed',String(x===b));draw()}
 root.querySelector('input[type=search]').oninput=e=>{filters.query=e.target.value;limit=24;draw()}
 root.querySelector('select').onchange=e=>{filters.pref=e.target.value;limit=24;draw()}
 const saved=root.querySelector('[data-exhibition-wanted]');if(saved)saved.onclick=()=>{filters.wanted=filters.wanted?null:new Set(wanted());saved.setAttribute('aria-pressed',String(!!filters.wanted));limit=24;draw()}
 draw()
}

export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const $=s=>document.querySelector(s)
export const keepMemo=(wanted,qid)=>Boolean(wanted.find(m=>m.qid===qid)?.memo)&&!confirm('メモも消えます。行きたいから外しますか？')
export const notice=s=>$('#status').textContent=s
export function stamp(m){
 const id=Number(m.qid.slice(1)),k=id%4
 const building=[
 'M16 37L50 19 84 37Z M21 41H79 M25 45V67M35 45V67M45 45V67M55 45V67M65 45V67M75 45V67 M20 71H80M16 75H84 M47 31a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
 'M16 72H84M22 71V43H78V71M18 43H82L70 38H30ZM34 38V32Q50 9 66 32V38M31 33H69 M28 66V51H35V66ZM65 66V51H72V66ZM42 71V56A8 8 0 0 1 58 56V71M50 49V71',
 'M16 73H84M20 73V44L47 29V73M47 46L79 29V73M15 42L48 24M47 41L80 24M27 51V64M34 47V64M41 43V64M55 51V64M62 47V64M69 43V64',
 'M15 72H85M21 69V45H79V69M14 44L32 29H68L86 44ZM25 37H75M21 40H79M29 51V65H38V51ZM62 51V65H71V51ZM44 69V51H56V69M50 51V69'
 ][k]
 const edge=[ '<circle cx="50" cy="50" r="47"/>','<rect x="4" y="4" width="92" height="92" rx="14"/>','<circle cx="50" cy="50" r="47" stroke-dasharray="2 2"/>','<rect x="4" y="4" width="92" height="92" rx="28"/>' ][Math.floor(id/4)%4]||'<circle cx="50" cy="50" r="47"/>'
 return '<svg class="stamp s'+k+'" viewBox="0 0 100 100" aria-hidden="true">'+edge+'<circle cx="50" cy="50" r="43" stroke-width="1"/><path d="'+building+'"/><text x="50" y="85" text-anchor="middle" font-size="7" letter-spacing=".4" stroke="none" fill="currentColor">'+esc([...String(m.name||'美術館')].slice(0,8).join(''))+'</text><path d="M50 12v4"/></svg>'
}

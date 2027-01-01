export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const $=s=>document.querySelector(s)
export const keepMemo=(wanted,qid)=>Boolean(wanted.find(m=>m.qid===qid)?.memo)&&!confirm('メモも消えます。行きたいから外しますか？')
export const notice=s=>$('#status').textContent=s
// デジタル記念印。公式印・実際の建築の再現ではなく、館名とIDに基づくオリジナル意匠。
const stampMotifs=[
 // 額縁と山水、アーチ、光と幾何、波紋、開いた画集、彫刻的なフォルム
 'M30 30H90V73H30Z M35 35H85V68H35Z M35 65L48 50L58 60L72 44L85 63 M51 44a4 4 0 1 0 0 .1',
 'M31 73H89M39 73V47a21 21 0 0 1 42 0V73M48 73V47a12 12 0 0 1 24 0V73M60 35V25M35 37L29 32M85 37L91 32',
 'M60 26L88 52 60 78 32 52Z M60 35L78 52 60 69 42 52Z M60 26V78M32 52H88',
 'M30 44Q45 27 60 44T90 44M30 56Q45 39 60 56T90 56M30 68Q45 51 60 68T90 68M60 29V24',
 'M60 40Q47 31 31 34V69Q47 66 60 76Q73 66 89 69V34Q73 31 60 40V76M39 44Q48 43 53 47M39 54Q48 53 53 57M67 47Q72 43 81 44M67 57Q72 53 81 54',
 'M35 75H85M41 70H79M49 70V63Q42 55 49 46L64 26Q73 29 72 39L63 55Q77 60 76 70M55 45Q61 46 64 40',
 // 写真、陶磁器、ステンドグラス、庭園、筆・書、屏風
 'M29 41H41L46 33H74L79 41H91V73H29Z M60 44a12 12 0 1 0 0 24a12 12 0 1 0 0-24 M82 47H85',
 'M51 28H69M53 29V40Q34 47 42 64Q47 76 60 76Q73 76 78 64Q86 47 67 40V29M42 55Q60 64 78 55M47 70H73',
 'M38 75V47Q38 28 60 22Q82 28 82 47V75ZM60 22V75M38 49H82M38 49L60 34 82 49 60 65Z',
 'M29 73H91M60 73V33M60 50Q40 52 35 34Q52 31 60 50M60 61Q79 63 85 43Q68 41 60 61M40 73Q48 64 60 65',
 'M38 69Q37 57 51 50L76 25L85 34L60 59Q51 72 38 69ZM70 31L79 40M31 77Q48 72 64 77H87',
 'M29 36L44 30 60 36 76 30 91 36V76L76 70 60 76 44 70 29 76ZM44 30V70M60 36V76M76 30V70M36 60L51 49 62 59 72 43 83 56',
 // 12–23: 芸術と造形を表す抽象モチーフ（どの館にも使用できる）
 'M32 76V35H54V76M46 26H76V76M68 42H88V76M28 76H92M36 41H43M57 32H65M72 49H82',
 'M60 27L88 43 88 65 60 81 32 65 32 43Z M60 59L32 43M60 59L88 43M60 59V81M46 35L74 51V73',
 'M30 73L48 35 62 66 75 43 90 73ZM34 73H86M45 51L48 45M75 43L79 36',
 'M60 27a25 25 0 1 1-25 25a25 25 0 0 1 25-25Z M60 36a16 16 0 1 1-16 16a16 16 0 0 1 16-16Z M51 52a9 9 0 1 0 9-9',
 'M31 73L43 31 58 64 72 27 89 73ZM43 31L50 73M72 27L68 73M31 73H89',
 'M39 73H81V31H39ZM39 45H81M39 59H81M53 31V73M67 31V73M45 38H47M72 52H76M57 66H62',
 'M32 74V52Q32 27 60 27Q88 27 88 52V74M42 74V54Q42 38 60 38Q78 38 78 54V74M53 74V55Q53 47 60 47Q67 47 67 55V74M28 74H92',
 'M29 73L42 40 60 27 78 40 91 73ZM42 40L78 40M60 27V73M42 40L60 73 78 40',
 'M30 56Q44 27 60 56T90 56M30 62Q44 33 60 62T90 62M30 68Q44 39 60 68T90 68M34 74H86',
 'M32 36H88V72H32ZM39 43H81V65H39ZM49 50L60 43 71 50V59L60 65 49 59Z',
 'M60 27Q89 27 89 53Q89 79 60 79Q31 79 31 53Q31 27 60 27ZM60 27V79M31 53H89M40 35L80 71M80 35L40 71',
 'M31 36L60 29 89 36 82 71 60 79 38 71ZM31 36L60 51 89 36M60 51V79M41 39L60 34 79 39',
 // 24–39: 館名のテーマに対応するモチーフ
 'M29 37H91V75H29ZM37 37V75M83 37V75M29 44H37M29 55H37M29 66H37M83 44H91M83 55H91M83 66H91M46 47H74V65H46Z',
 'M38 31H82M43 31V40L36 62Q34 75 60 75Q86 75 84 62L77 40V31M37 60Q60 52 83 60M45 45Q60 49 75 45',
 'M60 26L87 48 78 77H42L33 48Z M60 26V77M33 48H87M33 48L60 61 87 48M42 77L60 61 78 77',
 'M25 74H95M33 74V48L48 30 60 45 72 30 87 48V74M40 74V51H55V74M65 74V51H80V74M46 44H74',
 'M40 28H80V72H40ZM35 30V70M85 30V70M48 39H72M48 46H72M48 53H68M48 60H64M55 76H65',
 'M35 77H85M41 72H79M54 72V63Q43 55 47 44Q48 30 60 28Q73 28 75 41Q77 51 67 58V72M58 35Q65 34 69 41M48 48H54',
 'M31 76H89M36 70L43 33H77L84 70ZM43 33L60 28 77 33M45 46H75M43 58H77M55 34V70M65 34V70',
 'M60 28L66 43 82 39 77 55 90 64 73 69 60 81 47 69 30 64 43 55 38 39 54 43Z M60 43a12 12 0 1 0 0 24a12 12 0 1 0 0-24',
 'M28 75H92M38 75Q43 48 49 33Q55 40 60 54Q65 35 73 28Q80 46 82 75M48 50L40 45M74 48L84 42M60 54V75',
 'M30 31H90V73H30ZM38 38H82V66H38ZM42 59Q52 43 62 54Q74 37 80 59M49 43H53M33 76H87',
 'M33 76V42L60 27 87 42V76M40 44H80M44 49V71M54 49V71M66 49V71M76 49V71M29 76H91',
 'M31 74H89M35 69V44H52V69M55 69V28H84V69M35 44L52 36M62 36H77M62 44H77M62 52H77M62 60H77',
 'M60 27L83 38 81 61Q72 74 60 79Q48 74 39 61L37 38ZM60 36L74 43 72 59Q66 67 60 70Q54 67 48 59L46 43Z',
 'M31 73H89M41 71L50 39H70L79 71M45 53H75M50 39Q45 30 60 28Q75 30 70 39M52 61Q60 56 68 61',
 'M34 74H86M40 69V59Q45 49 55 46L69 30 79 34 63 52Q74 58 77 69M53 69V59M59 42L68 48',
 'M30 38H90V74H30ZM36 44H84V68H36ZM44 60Q51 49 60 55Q69 42 76 60M60 29V34M51 76H69'
]
const stampFrames=[
 '<rect x="5" y="5" width="110" height="110" rx="17" stroke-width="2.4"/><rect x="10" y="10" width="100" height="100" rx="12" stroke-width=".8"/>',
 '<circle cx="60" cy="60" r="55" stroke-width="2.4"/><circle cx="60" cy="60" r="50" stroke-width=".8"/>',
 '<path d="M23 5H97L115 23V97L97 115H23L5 97V23Z" stroke-width="2.4"/><path d="M25 11H95L109 25V95L95 109H25L11 95V25Z" stroke-width=".8"/>',
 '<rect x="5" y="5" width="110" height="110" rx="30" stroke-width="2.4"/><rect x="10" y="10" width="100" height="100" rx="25" stroke-width=".8"/>',
 '<rect x="5" y="5" width="110" height="110" rx="3" stroke-width="2.4"/><rect x="11" y="11" width="98" height="98" rx="1" stroke-width=".8"/><path d="M5 21H21V5M99 5V21H115M115 99H99V115M21 115V99H5" stroke-width="1"/>',
 '<path d="M5 48Q5 5 48 5H72Q115 5 115 48V115H5Z" stroke-width="2.4"/><path d="M10 48Q10 10 48 10H72Q110 10 110 48V110H10Z" stroke-width=".8"/>',
 '<path d="M5 23Q23 23 23 5H97Q97 23 115 23V97Q97 97 97 115H23Q23 97 5 97Z" stroke-width="2.4"/><path d="M11 28Q28 28 28 11H92Q92 28 109 28V92Q92 92 92 109H28Q28 92 11 92Z" stroke-width=".8"/>',
 '<ellipse cx="60" cy="60" rx="54" ry="56" stroke-width="2.4" stroke-dasharray="3 2"/><ellipse cx="60" cy="60" rx="49" ry="51" stroke-width="1.3"/>'
]
// 上部に付ける記念印の小装飾。中央の図柄・館名には重ねない。
const stampOrnaments=[
 'M42 19H54M66 19H78M60 16L63 19 60 22 57 19Z',
 'M43 19H54M66 19H77M57 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
 'M43 21L49 17 54 21M66 21L71 17 77 21M60 15V23M56 19H64',
 'M42 19Q48 15 54 19M66 19Q72 15 78 19M56 21L60 15 64 21Z',
 'M40 19H80M46 16L49 19 46 22M74 16L71 19 74 22M60 16V22',
 'M48 16V22M60 15V23M72 16V22M44 19H52M56 19H64M68 19H76',
 'M44 19L49 16 54 19 49 22Z M66 19L71 16 76 19 71 22Z M57 19H63',
 'M42 20Q48 14 54 20T66 20T78 20M60 15V22'
]
const genericMotifs=[0,1,2,3,4,...Array.from({length:12},(_,i)=>12+i),35]
const namedMotifs=[
 [/写真|フォト/,[6,24,39]],[/陶|焼|やきもの|セラミック/,[7,25,37]],
 [/ガラス|硝子|ステンドグラス/,[8,26,31]],[/庭園|植物|庭|公園/,[9,32]],
 [/書道|書画|墨|筆/,[10,28]],[/彫刻|彫塑/,[5,29,38]],[/屏風|浮世絵|日本画/,[11,33]],
 [/建築/,[1,27,34,35]],[/歴史|博物館|宝物|資料館/,[30,34,36]],[/工芸|伝統/,[31,37,26]]
]
export const stampPatternCounts=Object.freeze({motifs:stampMotifs.length,frames:stampFrames.length,inks:12,ornaments:stampOrnaments.length})
function mix(hash,salt){
 let v=Math.imul(hash^salt,0x85ebca6b)>>>0
 v=Math.imul(v^(v>>>16),0xc2b2ae35)>>>0
 return (v^(v>>>13))>>>0
}
export function stampDesign(m){
 const name=String(m.name||'美術館')
 // IDから外枠とインクを決定。名前が示すテーマ以外は抽象的な芸術モチーフを使う。
 let hash=2166136261
 for(const c of String(m.qid||name))hash=Math.imul(hash^c.codePointAt(0),16777619)>>>0
 const motifs=namedMotifs.find(([re])=>re.test(name))?.[1]??genericMotifs
 return {motif:motifs[mix(hash,11)%motifs.length],frame:mix(hash,29)%stampPatternCounts.frames,ink:mix(hash,47)%stampPatternCounts.inks,ornament:mix(hash,71)%stampPatternCounts.ornaments}
}
export function stamp(m){
 const {motif,frame,ink,ornament}=stampDesign(m),chars=[...String(m.name||'美術館')]
 const name=chars.length>9?chars.slice(0,8).join('')+'…':chars.join('')
 const size=Math.min(9,72/Math.max(1,[...name].length))
 return `<svg class="stamp stamp-ink-${ink}" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${stampFrames[frame]}<path d="${stampOrnaments[ornament]}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><path d="${stampMotifs[motif]}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 84H88" stroke-width=".8"/><text x="60" y="96" text-anchor="middle" font-size="${size}" font-weight="600" stroke="none" fill="currentColor">${esc(name)}</text></svg>`
}

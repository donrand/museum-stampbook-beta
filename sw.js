// The external guide has expiry and revocation rules. Never cache it here.
const files=['discover.mjs','discover.mjs?v=20270102-ux15','map.mjs','feature.mjs?v=20270102-ux15','news.mjs?v=20270102-ux15','member.mjs?v=20270102-ux15','app.mjs?v=20270102-ux15','style.css?v=20270102-ux15','growth.mjs?v=20270102-ux15','gacha.mjs?v=20270102-ux15','rank.mjs?v=20270102-ux15','search.mjs?v=20270102-ux15','keepsake.mjs?v=20270102-ux15','growth.mjs','vault.mjs?v=20270102-ux15','config.mjs','passport.mjs','sync.mjs','vault.mjs','shelf.mjs','awards.mjs','keepsake.mjs','member.mjs','transfer.mjs','gacha.mjs','feature.mjs','data/works.json','rank.mjs','data/ranks.json','news.mjs','index.html','about.html','sources.html','ranking-guide.html','privacy.html','style.css','app.mjs','backup.mjs','book.mjs','capabilities.mjs',
 'guide.mjs','guide.mjs?v=20270102-ux15','search.mjs','store.mjs','ui.mjs','ui.mjs?v=20270102-ux15','book.mjs?v=20270102-ux15','visits.mjs','visits.mjs?v=20270102-ux15',
 'data/prefs.json','data/places.json','data/japan.json','data/museums.json','manifest.webmanifest','icon192.png','icon512.png']
const scope=self.registration.scope
const prefix='stampbook:'+scope+':'
const version=prefix+'13.37-ux15'
const allowed=new Set(files.map(path=>new URL(path,scope).href))
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(version).then(cache=>cache.addAll([...allowed].map(url=>new Request(url,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys()){
   if(key.startsWith(prefix)&&key!==version)await caches.delete(key)
  }
  await self.clients.claim()
 })())
})
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const key=req.url===scope?scope+'index.html':req.url
 if(!allowed.has(key))return
 event.respondWith((async()=>{
  if(new URL(key).searchParams.get('v')==='20270102-ux15'){
   const cached=await (await caches.open(version)).match(key)
   if(cached)return cached
  }
  let response
  try{response=await fetch(req,{cache:'reload'})}catch{}
  if(response&&response.status<500){
   if(response.ok&&!response.redirected){
    try{await (await caches.open(version)).put(key,response.clone())}catch{}
   }
   return response
  }
  return await (await caches.open(version)).match(key)||response||Response.error()
 })())
})

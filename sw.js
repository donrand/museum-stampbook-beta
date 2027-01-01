// The external guide has expiry and revocation rules. Never cache it here.
const files=['discover.mjs','discover.mjs?v=20270102-ux14b','map.mjs','feature.mjs?v=20270102-ux14b','news.mjs?v=20270102-ux14b','member.mjs?v=20270102-ux14b','app.mjs?v=20270102-ux14b','style.css?v=20270102-ux14b','growth.mjs?v=20270102-ux14b','gacha.mjs?v=20270102-ux14b','rank.mjs?v=20270102-ux14b','search.mjs?v=20270102-ux14b','keepsake.mjs?v=20270102-ux14b','growth.mjs','vault.mjs?v=20270102-ux14b','config.mjs','passport.mjs','sync.mjs','vault.mjs','shelf.mjs','awards.mjs','keepsake.mjs','member.mjs','transfer.mjs','gacha.mjs','feature.mjs','data/works.json','rank.mjs','data/ranks.json','news.mjs','index.html','about.html','sources.html','ranking-guide.html','privacy.html','style.css','app.mjs','backup.mjs','book.mjs','capabilities.mjs',
 'guide.mjs','guide.mjs?v=20270102-ux14b','search.mjs','store.mjs','ui.mjs','ui.mjs?v=20270102-ux14b','book.mjs?v=20270102-ux14b','visits.mjs',
 'data/prefs.json','data/places.json','data/japan.json','data/museums.json','manifest.webmanifest','icon192.png','icon512.png']
const scope=self.registration.scope
const prefix='stampbook:'+scope+':'
const version=prefix+'13.36-ux14b'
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
  if(new URL(key).searchParams.get('v')==='20270102-ux14b'){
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

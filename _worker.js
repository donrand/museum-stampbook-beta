import {passport} from './config.mjs'

const api='/api/passport/'
const types={'pull':'passport_pull','push':'passport_push','delete-account':'passport_delete_account'}
const cookieOptions='; Path=/; Secure; HttpOnly; SameSite=Strict'
const idPattern=/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const maxBody=3_000_000

function reply(status,body=null){
 return new Response(body===null?null:JSON.stringify(body),{status,
  headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
}
function cookieNames(id){return ['__Host-passport-access-'+id,'__Host-passport-refresh-'+id]}
function readCookies(request,id){
 const names=cookieNames(id),values=new Map()
 for(const entry of (request.headers.get('cookie')||'').split(';')){
  const i=entry.indexOf('=')
  if(i<0)continue
  const name=entry.slice(0,i).trim(),value=entry.slice(i+1)
  if(names.includes(name)&&/^[A-Za-z0-9._-]{1,3800}$/.test(value))values.set(name,value)
 }
 return names.map(name=>values.get(name))
}
function setCookies(response,id,access='',refresh=''){
 for(const [i,name] of cookieNames(id).entries()){
  const value=i===0?access:refresh
  response.headers.append('Set-Cookie',name+'='+value+'; Max-Age='+(value?604800:0)+cookieOptions)
 }
 return response
}
function post(path,body,access){
 const headers={'content-type':'application/json',apikey:passport.key}
 if(access)headers.authorization='Bearer '+access
 return fetch(passport.url+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'error'})
}
function validToken(s){return typeof s==='string'&&/^[A-Za-z0-9._-]{1,3800}$/.test(s)}
function sessionTokens(data){return validToken(data?.access_token)&&validToken(data?.refresh_token)}

async function handleApi(request,operation){
 if(request.method!=='POST')return reply(405)
 if(request.headers.get('origin')!==passport.origin||new URL(request.url).origin!==passport.origin)return reply(403)
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return reply(415)
 const length=Number(request.headers.get('content-length')||0)
 if(length>maxBody)return reply(413)
 const text=await request.text()
 if(text.length>maxBody)return reply(413)
 let data
 try{data=JSON.parse(text)}catch{return reply(400)}
 if(!data||typeof data!=='object')return reply(400)
 if(operation==='login'){
  if(typeof data.id_token!=='string'||data.id_token.length>12000||!/^[0-9a-f]{64}$/.test(data.nonce||''))return reply(400)
  const upstream=await post('/auth/v1/token?grant_type=id_token',{provider:'google',id_token:data.id_token,nonce:data.nonce})
  const body=await upstream.json()
  if(!upstream.ok){
   const closed=JSON.stringify(body).includes('passport_signup_closed')
   return reply(upstream.status===429?429:401,{code:closed?'passport_signup_closed':'sign_in_failed'})
  }
  if(!sessionTokens(body)||!idPattern.test(body.user?.id))return reply(502)
  const loginId=crypto.randomUUID()
  return setCookies(reply(200,{loginId,user:{id:body.user.id,email:body.user.email||''}}),loginId,body.access_token,body.refresh_token)
 }
 const id=request.headers.get('x-passport-session')||''
 if(!idPattern.test(id))return reply(401)
 let [access,refresh]=readCookies(request,id)
 if(operation==='logout'){
  if(access)try{await post('/auth/v1/logout?scope=local',{},access)}catch{}
  return setCookies(reply(204),id)
 }
 if(!Object.hasOwn(types,operation))return reply(404)
 if(!access||!refresh)return setCookies(reply(401),id)
 const path='/rest/v1/rpc/'+types[operation]
 let rotated=false,result=await post(path,data,access)
 if(result.status===401){
  const renewed=await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:refresh})
  if([400,401,403].includes(renewed.status))return setCookies(reply(401),id)
  if(!renewed.ok)return reply(502)
  const body=await renewed.json()
  if(!sessionTokens(body))return setCookies(reply(401),id)
  access=body.access_token
  refresh=body.refresh_token
  rotated=true
  result=await post(path,data,access)
 }
 if([401,409].includes(result.status))return setCookies(reply(401),id)
 const payload=result.ok?await result.text():''
 const value=payload?JSON.parse(payload):null
 const response=reply(result.ok?result.status:502,value)
 if(result.ok&&operation==='delete-account')return setCookies(response,id)
 return rotated?setCookies(response,id,access,refresh):response
}

const htmlPolicy=[
 "default-src 'self'","script-src 'self'","style-src 'self' 'unsafe-inline'",
 "img-src 'self' data: blob:","connect-src 'self'","object-src 'none'","base-uri 'none'",
 "frame-ancestors 'none'","form-action 'self'"
].join('; ')

export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname.startsWith(api)){
   try{return await handleApi(request,url.pathname.slice(api.length))}
   catch{return reply(502)}
  }
  const asset=await env.ASSETS.fetch(request)
  if(!asset.headers.get('content-type')?.includes('text/html'))return asset
  const response=new Response(asset.body,asset)
  response.headers.set('Content-Security-Policy',htmlPolicy)
  response.headers.set('X-Frame-Options','DENY')
  response.headers.set('X-Content-Type-Options','nosniff')
  response.headers.set('Referrer-Policy','no-referrer')
  response.headers.set('Permissions-Policy','geolocation=(self), camera=(), microphone=()')
  return response
 }
}

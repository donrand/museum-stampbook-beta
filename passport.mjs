// Googleログインと、保管用の関数の呼び出し。Googleへ直接つなぎ、受け取った証明(IDトークン)を保管先に渡す。
const sessionKey='museum-stampbook:session',loginKey='museum-stampbook:login'
const hex=bytes=>[...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')
const secret=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
export class SignedOut extends Error{}
export function createPassport({url,key,client,google='https://accounts.google.com/o/oauth2/v2/auth'},{storage=localStorage,request=(...a)=>fetch(...a),now=Date.now}={}){
 function session(){
  try{return JSON.parse(storage.getItem(sessionKey))}catch{return null}
 }
 function keep(data,loginId=secret()){
  const {access_token,refresh_token,expires_in,user}=data
  if(!access_token||!refresh_token||!user?.id)throw Error('ログインの応答が不正です')
  storage.setItem(sessionKey,JSON.stringify({loginId,access_token,refresh_token,expires_at:now()+expires_in*1000,user:{id:user.id,email:user.email||''}}))
 }
 const post=(path,body,token)=>request(url+path,{method:'POST',headers:{apikey:key,'content-type':'application/json',...(token&&{authorization:'Bearer '+token})},body:JSON.stringify(body)})
 function forUser(owner){
  const loginId=session()?.loginId??null
  function assertCurrent(){
   const s=session()
   if(!owner||s?.user.id!==owner||(s.loginId??null)!==loginId)throw new SignedOut()
   return s
  }
  async function token(force){
   const s=assertCurrent()
   if(!force&&s.expires_at-now()>60000)return s.access_token
   const r=await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token})
   const other=assertCurrent()
   if(other.refresh_token!==s.refresh_token)return other.access_token
   if([400,401,403].includes(r.status)){
    storage.removeItem(sessionKey)
    throw new SignedOut()
   }
   if(!r.ok)throw Error('ログインを更新できません')
   const data=await r.json(), latest=assertCurrent()
   if(latest.refresh_token!==s.refresh_token)return latest.access_token
   if(data.user?.id!==owner)throw new SignedOut()
   keep(data,loginId)
   return session().access_token
  }
  async function rpc(name,body){
   async function send(force){
    const access=await token(force)
    assertCurrent()
    const response=await post('/rest/v1/rpc/'+name,body,access)
    assertCurrent()
    return response
   }
   let r=await send(false)
   if(r.status===401)r=await send(true)
   if([401,409].includes(r.status)){storage.removeItem(sessionKey);throw new SignedOut()}
   if(!r.ok)throw Error('保管先が応答しません')
   const text=await r.text()
   assertCurrent()
   return text?JSON.parse(text):null
  }
  return {
   assertCurrent,
   pull:since=>rpc('passport_pull',{since}),
   push:(items,since)=>rpc('passport_push',{items,since}),
   async deleteAccount(){
    await rpc('passport_delete_account',{})
    assertCurrent()
    storage.removeItem(sessionKey)
   }
  }
 }
 return {
  user:()=>session()?.user||null,
  async loginUrl(back){
   const nonce=secret(),state=secret()
   storage.setItem(loginKey,JSON.stringify({nonce,state}))
   return google+'?'+new URLSearchParams({client_id:client,redirect_uri:back,response_type:'id_token',scope:'openid email',prompt:'select_account',state,
    nonce:hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce)))})
  },
  // ログイン画面から戻ったときに呼ぶ。null=戻りではない、''=成功、それ以外=理由。
  async finish(address){
   const back=new URLSearchParams(address.hash.slice(1)),id_token=back.get('id_token'),error=back.get('error')
   if(!id_token&&!error)return null
   let started=null
   try{started=JSON.parse(storage.getItem(loginKey))}catch{}
   storage.removeItem(loginKey)
   // この端末で始めたログインでなければ受け付けない。
   if(!started?.state||back.get('state')!==started.state)return 'ログインできませんでした。もう一度お試しください。'
   if(error)return error==='access_denied'?'ログインを取りやめました。':'ログインできませんでした。もう一度お試しください。'
   try{
    const r=await post('/auth/v1/token?grant_type=id_token',{provider:'google',id_token,nonce:started.nonce})
    if(!r.ok){
     if((await r.text()).includes('passport_signup_closed'))return 'ただいま新しい登録を受け付けていません。記録は、これまでどおり端末に残せます。'
     throw Error()
    }
    keep(await r.json())
    return ''
   }catch{return 'ログインできませんでした。通信を確認して、もう一度お試しください。'}
  },
  async logout(){
   const s=session()
   storage.removeItem(sessionKey)
   if(s)try{await post('/auth/v1/logout?scope=local',{},s.access_token)}catch{}
  },
  forUser
 }
}

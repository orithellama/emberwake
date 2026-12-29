import {validName} from '../public/pilot-name.js'

export {validName}
export const fail=(status,message)=>{throw Object.assign(Error(message),{status})}

export function localAuth(){
  return {
    public:{mode:'local'},
    async verify(token,name){
      if(!validName(token)||(name!==undefined&&name!==token))fail(401,'Choose a pilot name.')
      return token.toLowerCase()
    }
  }
}

// Only the game service talks to GoTrue. Its credentials stay on the server.
export function supabaseAuth({origin,url,key,request=fetch}){
  if(!url||new URL(url).origin!==url||!url.startsWith('https://')||!key?.startsWith('sb_publishable_'))
    throw Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for official play.')
  async function call(path,headers,body){
    const res=await request(url+'/auth/v1/'+path,{
      method:body?'POST':'GET',headers:{apikey:key,...(body?{'Content-Type':'application/json'}:{}),...headers},redirect:'error',
      body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(7500)
    })
    if(res.status===429)fail(429,'Please wait before trying again.')
    if(!res.ok){
      if(res.status<500&&path==='verify')fail(401,'That code or link is invalid or expired. Request a new one.')
      if(res.status<500&&(!body||path.startsWith('token?')))fail(401,'Sign in again to play.')
      fail(503,'Sign-in is temporarily unavailable.')
    }
    return res
  }
  function identity(user){
    if(!user?.email_confirmed_at||user.is_anonymous||!/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(user.id))
      fail(401,'Confirm your email before joining a world.')
    return user.id
  }
  async function exchange(path,body){
    const data=await (await call(path,{},body)).json()
    const id=identity(data.user)
    if(!data.access_token||!data.refresh_token||!(data.expires_in>0))fail(503,'Sign-in is temporarily unavailable.')
    return {id,access:data.access_token,refresh:data.refresh_token,until:Date.now()+data.expires_in*1000}
  }
  return {
    public:{mode:'supabase'},
    async checkSettings(){
      const settings=await (await call('settings',{})).json()
      return {email:settings.external?.email===true,signup:settings.disable_signup===false}
    },
    async otp(email){
      const redirect=encodeURIComponent(origin+'/worlds.html')
      const res=await call('otp?redirect_to='+redirect,{},{email,create_user:true})
      await res.body?.cancel()
    },
    confirm({email,code,hash}){
      return exchange('verify',hash?{type:'email',token_hash:hash}:{type:'email',email,token:code})
    },
    renew(refresh_token){
      return exchange('token?grant_type=refresh_token',{refresh_token})
    },
    async logout(token){
      const res=await call('logout?scope=local',{Authorization:'Bearer '+token},{})
      await res.body?.cancel()
    },
    async verify(token){
      if(typeof token!=='string'||token.length>8192||!/^[-.\w]+$/.test(token))fail(401,'Sign in to play.')
      const res=await call('user',{Authorization:'Bearer '+token})
      const user=await res.json()
      return identity(user)
    }
  }
}

import {randomBytes} from 'node:crypto'
import {fail} from './auth.js'

// Each official browser gets a random host-only cookie. Keep active logins
// in memory and restore their sealed credentials lazily after a deployment.
const cookie='__Host-emberwake'
const lifetime=86400
const expired=()=>fail(401,'Sign in again to play.')

function sessionCookie(value,age){
  return cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age
}

export function browserSessions(auth,store){
  const active=new Map(),restoring=new Map()
  let closed=false
  function remove(entry){
    if(!entry||!active.delete(entry.key))return
    clearTimeout(entry.timer)
    for(const ws of entry.sockets)closed?ws.close(1012,'Reconnecting'):ws.close(4401,'Your session ended. Sign in again.')
  }
  function remember(key,{credentials,end}){
    if(closed||end<=Date.now())return
    if(active.size>=5000)fail(503,'Sign-in is busy. Please try again later.')
    const entry={key,credentials,end,sockets:new Set()}
    entry.timer=setTimeout(()=>remove(entry),end-Date.now())
    entry.timer.unref()
    active.set(key,entry)
    return entry
  }
  async function lookup(req){
    const key=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
    if(!key||!/^[a-zA-Z0-9_-]{43}$/.test(key)||closed)return
    const entry=active.get(key)
    if(entry&&entry.end<=Date.now()){remove(entry);return}
    if(entry||!store)return entry
    if(!restoring.has(key)){
      if(restoring.size>=128)fail(503,'Sign-in is busy. Please try again later.')
      restoring.set(key,store.read(key).then(row=>row&&remember(key,row)).finally(()=>restoring.delete(key)))
    }
    return restoring.get(key)
  }
  async function revoke(entry){
    if(!entry)return
    await store?.delete(entry.key)
    remove(entry)
  }
  async function check(entry,verify=false){
    if(!entry||active.get(entry.key)!==entry)expired()
    if(entry.end<=Date.now()){remove(entry);expired()}
    if(entry.pending)await entry.pending
    else if(entry.credentials.until<=Date.now()+60000||verify){
      entry.pending=(async()=>{
        const c=entry.credentials
        if(c.until<=Date.now()+60000){
          const next=await auth.renew(c.refresh)
          if(next.id!==c.id)expired()
          if(store&&!await store.rotate({...entry,credentials:next}))expired()
          entry.credentials=next
        }else if(await auth.verify(c.access)!==c.id)expired()
      })().catch(async error=>{
        if(error.status===401)await revoke(entry)
        throw error
      }).finally(()=>{entry.pending=null})
      await entry.pending
    }
    if(active.get(entry.key)!==entry)expired()
    return entry.credentials.id
  }
  // Only active players renew in the background. No provider calls per tick.
  const interval=setInterval(()=>{
    for(const entry of active.values())if(entry.sockets.size){
      check(entry).catch(()=>{if(entry.credentials.until<=Date.now())remove(entry)})
    }
  },30000)
  interval.unref()
  const cleanup=setInterval(()=>store?.cleanup().catch(()=>console.warn('Login cleanup deferred.')),3600000)
  cleanup.unref()
  return {
    async signedIn(req){return !!await lookup(req)},
    async login(req,res,data){
      if(active.size>=5000)fail(503,'Sign-in is busy. Please try again later.')
      const credentials=await auth.confirm(data)
      await revoke(await lookup(req))
      const key=randomBytes(32).toString('base64url')
      const end=Date.now()+lifetime*1000
      await store?.create({key,credentials,end})
      remember(key,{credentials,end})
      res.setHeader('Set-Cookie',sessionCookie(key,lifetime))
    },
    async logout(req,res){
      const entry=await lookup(req)
      await revoke(entry)
      res.setHeader('Set-Cookie',sessionCookie('',0))
      if(entry){
        // Destroy local credentials even if the provider is temporarily down.
        await entry.pending?.catch(()=>{})
        try{await auth.logout(entry.credentials.access)}catch{console.warn('Supabase sign-out unavailable. Local session closed.')}
      }
    },
    async user(req,ws,verify=true){
      const entry=await lookup(req)
      const id=await check(entry,verify)
      if(ws){
        if(ws.readyState!==1)expired()
        entry.sockets.add(ws)
        ws.once('close',()=>entry.sockets.delete(ws))
      }
      return id
    },
    close(){
      closed=true
      clearInterval(interval)
      clearInterval(cleanup)
      for(const entry of active.values())remove(entry)
    }
  }
}

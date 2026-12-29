import {randomBytes} from 'node:crypto'
import {fail} from './auth.js'

// Each official browser gets a random host-only cookie. Only this process
// holds the Supabase tokens. A restart ends logins, never saved campaigns.
const cookie='__Host-emberwake'
const lifetime=86400
const expired=()=>fail(401,'Sign in again to play.')

function sessionCookie(value,age){
  return cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age
}

export function browserSessions(auth){
  const active=new Map()
  function remove(entry){
    if(!entry||!active.delete(entry.key))return
    clearTimeout(entry.timer)
    for(const ws of entry.sockets)ws.close(4401,'Your session ended. Sign in again.')
  }
  function lookup(req){
    const key=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
    const entry=active.get(key)
    if(entry&&entry.end<=Date.now()){remove(entry);return}
    return entry
  }
  async function check(entry,verify=false){
    if(!entry||!active.has(entry.key))expired()
    if(entry.end<=Date.now()){remove(entry);expired()}
    if(entry.pending)await entry.pending
    else if(entry.credentials.until<=Date.now()+60000||verify){
      entry.pending=(async()=>{
        const c=entry.credentials
        if(c.until<=Date.now()+60000){
          const next=await auth.renew(c.refresh)
          if(next.id!==c.id)expired()
          entry.credentials=next
        }else if(await auth.verify(c.access)!==c.id)expired()
      })().catch(error=>{
        if(error.status===401)remove(entry)
        throw error
      }).finally(()=>{entry.pending=null})
      await entry.pending
    }
    if(!active.has(entry.key))expired()
    return entry.credentials.id
  }
  // Only active players renew in the background. No provider calls per tick.
  const interval=setInterval(()=>{
    for(const entry of active.values())if(entry.sockets.size){
      check(entry).catch(()=>{if(entry.credentials.until<=Date.now())remove(entry)})
    }
  },30000)
  interval.unref()
  return {
    async login(req,res,data){
      if(active.size>=5000)fail(503,'Sign-in is busy. Please try again later.')
      const credentials=await auth.confirm(data)
      remove(lookup(req))
      const key=randomBytes(32).toString('base64url')
      const entry={key,credentials,end:Date.now()+lifetime*1000,sockets:new Set()}
      entry.timer=setTimeout(()=>remove(entry),lifetime*1000)
      entry.timer.unref()
      active.set(key,entry)
      res.setHeader('Set-Cookie',sessionCookie(key,lifetime))
    },
    async logout(req,res){
      const entry=lookup(req)
      remove(entry)
      res.setHeader('Set-Cookie',sessionCookie('',0))
      if(entry){
        // Destroy local credentials even if the provider is temporarily down.
        await entry.pending?.catch(()=>{})
        try{await auth.logout(entry.credentials.access)}catch{console.warn('Supabase sign-out unavailable. Local session closed.')}
      }
    },
    async user(req,ws,verify=true){
      const entry=lookup(req)
      const id=await check(entry,verify)
      if(ws){
        if(ws.readyState!==1)expired()
        entry.sockets.add(ws)
        ws.once('close',()=>entry.sockets.delete(ws))
      }
      return id
    },
    close(){
      clearInterval(interval)
      for(const entry of active.values())remove(entry)
    }
  }
}

import {randomBytes,randomInt} from 'node:crypto'
import {fail} from './auth.js'

const secret=()=>randomBytes(32).toString('base64url')
const lifetime=120000
const invalid=()=>fail(409,'Pairing expired or canceled. Show a new QR code and try again.')

// Keep pending requests on the world host. Restarting cancels outstanding
// codes and only completed logins reach the sealed browser session store.
export function devicePairs({sessions,store,now=Date.now}){
  const pending=new Map()
  function valid(ticket,item){
    if(!item||item!==pending.get(ticket)||item.expires<=now())invalid()
  }
  return async function pair(req,res,{action,ticket,claim,code}){
    for(const [key,item] of pending)if(item.expires<=now())pending.delete(key)
    if(action==='start'){
      const source=await sessions.pairSource(req,true)
      const pilot=await store.lobbyPilot(source.credentials.id)
      if(!pilot?.name)fail(409,'Create your pilot before pairing.')
      for(const [key,item] of pending)if(item.source===source)pending.delete(key)
      if(pending.size>=500)fail(503,'Pairing is busy. Please try again later.')
      const ticket=secret()
      pending.set(ticket,{source,name:pilot.name,expires:now()+lifetime,state:'waiting'})
      setTimeout(()=>pending.delete(ticket),lifetime).unref()
      return {ticket,expiresIn:lifetime}
    }
    const item=pending.get(ticket)
    valid(ticket,item)
    if(action==='claim'){
      if(await sessions.signedIn(req))fail(409,'Sign out on this device before pairing.')
      valid(ticket,item)
      if(item.state!=='waiting')invalid()
      item.state='claimed'
      item.claim=secret()
      item.code=String(randomInt(10000)).padStart(4,'0')
      return {claim:item.claim,code:item.code,name:item.name,expiresIn:item.expires-now()}
    }
    if(claim!==undefined){
      if(!item.claim||claim!==item.claim)invalid()
      if(action==='finish'){
        if(item.state!=='approved')invalid()
        // Consume before any async work, including session verification.
        pending.delete(ticket)
        await sessions.pairLogin(req,res,item.source)
        return {ok:true}
      }
    }else{
      if(await sessions.pairSource(req)!==item.source)invalid()
      valid(ticket,item)
      if(action==='approve'){
        if(item.state!=='claimed')invalid()
        if(code!==item.code){
          pending.delete(ticket)
          fail(409,'The numbers didn’t match. Start again with a new QR code.')
        }
        item.state='approved'
        return {ok:true}
      }
    }
    if(action==='watch')return {state:item.state}
    if(action==='cancel'){pending.delete(ticket);return {ok:true}}
    fail(400,'Unknown pairing action.')
  }
}

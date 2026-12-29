import {validName,fail} from './auth.js'
import {gearInfo,gearCount,slots} from '../public/gear.js'
import {rank,trades} from '../public/professions.js'
import {skillLevel} from '../public/progression.js'
import {W,H} from '../public/world.js'

const radius=140
function audible(p,q,frontier){
  if(p===q)return true
  if(frontier.active(p.id)||frontier.active(q.id))return frontier.nearby(p.id,q.id,radius)
  const a=p.pos,b=q.pos
  if(!a||!b||a.r!==b.r||a.frontier!==b.frontier||a.inside!==b.inside)return false
  if(a.inside&&(a.i!==b.i||a.j!==b.j))return false
  return Math.hypot((a.i-b.i)*W+a.x-b.x,(a.j-b.j)*H+a.y-b.y)<=radius
}

// Use only catalog names and bounded numbers. Never send the campaign,
// bag, bank, XP, account ID, coordinates or contact graph with Inspect.
function appearance(s={}){
  const gear=[]
  for(const slot of slots){
    const id=s?.armory?.equipped?.[slot.id]
    if(!Number.isInteger(id)||id<0||id>=gearCount)continue
    const item=gearInfo(id)
    if(item.slot===slot.id)gear.push({slot:slot.label,name:item.name})
  }
  const levels=trades.map(t=>({name:t.name,level:rank(s??{},t.id)}))
  for(const [key,name] of [['combat','Combat'],['fire','Firemaking'],['craft','Crafting']]){
    const xp=s?.skill?.[key]
    levels.push({name,level:skillLevel(Number.isSafeInteger(xp)&&xp>=0?xp:0)})
  }
  return {gear,levels,totalLevel:levels.reduce((sum,v)=>sum+v.level,0)}
}

export async function community(store,id,roster){
  const online=new Map(),edges=new Map()
  const edge=(a,b)=>edges.get(a)?.get(b)
  function set(a,b,kind){
    if(!kind)return edges.get(a)?.delete(b)
    if(!edges.has(a))edges.set(a,new Map())
    edges.get(a).set(b,kind)
  }
  for(const {source,sender,target,recipient,kind} of await store.links()){
    roster.set(source,{id:source,name:sender})
    roster.set(target,{id:target,name:recipient})
    set(source,target,kind)
  }
  let revision=0,queue=Promise.resolve()
  const hidden=(a,b)=>edge(a.id,b.id)==='block'||edge(b.id,a.id)==='block'
  function send(p,event){
    if(!p)return
    if(p.events.length>=50)p.events.shift()
    p.events.push(event)
  }
  const notice=(target,text)=>send(online.get(target),{kind:'notice',text})
  function enter(p,campaign){
    revision++
    p.events=[]
    p.look=appearance(campaign)
    online.set(p.id,p)
    roster.set(p.id,{id:p.id,name:p.name})
  }
  function leave(p){
    online.delete(p.id)
    revision++
  }
  function sync(p,frontier){
    const active=frontier.active(p.id)
    if(active!==!!p.shared){p.shared=active;revision++}
    const events=p.events.splice(0).filter(e=>!e.from||!hidden(p,{id:e.from}))
    return {events,revision}
  }
  function social(p,frontier){
    const players=[],blocked=[]
    const known=new Set([...online.keys(),...edges.get(p.id)?.keys()??[]])
    for(const key of edges.keys())if(edge(key,p.id)==='request')known.add(key)
    for(const key of known){
      const target=roster.get(key)
      if(!target||key===p.id)continue
      const next=edge(p.id,key)
      if(next==='block')blocked.push({id:key,name:target.name})
      if(hidden(p,target))continue
      players.push({id:key,name:target.name,online:online.has(key),friend:next==='friend',
        sent:next==='request',incoming:edge(key,p.id)==='request',frontier:frontier.active(key)})
    }
    return {players,blocked}
  }
  async function update(key,p,{op,name,target},frontier){
    if(online.get(p.id)!==p)fail(409,'Session ended.')
    if(op==='rename'){
      if(!p.canRename)fail(409,'You already changed your name.')
      if(!validName(name)||name===p.name)fail(400,'Choose a different valid name.')
      await store.rename(key,name)
      p.canRename=false
      p.name=name
      roster.set(p.id,{id:p.id,name})
      revision++
      return {name,canRename:false}
    }
    const q=roster.get(target)
    const a=edge(p.id,target),b=edge(target,p.id)
    if(!q||target===p.id||(!online.has(target)&&!a&&!b))fail(404,'Pilot unavailable.')
    let next,back
    if(op==='unblock'&&a==='block')back=b==='block'?b:null
    else if(hidden(p,q))fail(403,'Pilot unavailable.')
    else if(op==='block'){next='block'}
    else if(op==='request'&&!a&&!b&&online.has(target)){
      if(edges.get(p.id)?.size>=200)fail(409,'Your contact list is full.')
      next='request'
    }else if(op==='accept'&&b==='request')next=back='friend'
    else if(!(op==='remove'&&(a==='friend'||a==='request')||op==='decline'&&b==='request'))
      fail(409,'That request is no longer available.')
    await store.relate(key,target,next,back)
    set(p.id,target,next)
    set(target,p.id,back)
    if(op==='request')notice(target,p.name+' sent a friend request.')
    if(op==='accept')notice(target,p.name+' accepted your friend request.')
    if(op==='block')frontier.cancelBetween(p.id,target)
    revision++
    return {ok:true}
  }
  async function rpc(key,p,body,frontier){
    const {op,target}=body
    if(op==='social')return social(p,frontier)
    if(['rename','request','accept','decline','remove','block','unblock'].includes(op)){
      // Serialize two simultaneous accept/block actions, never motion or chat.
      const work=queue.then(()=>update(key,p,body,frontier))
      queue=work.catch(()=>{})
      return work
    }
    if(op==='chat'&&target==null){
      const text=message(body.text)
      for(const q of online.values())if(!hidden(p,q)&&audible(p,q,frontier))
        send(q,{kind:'chat',from:p.id,name:p.name,text})
      return {ok:true}
    }
    const q=online.get(target)
    if(!q||hidden(p,q))fail(404,'Pilot unavailable.')
    if(op==='tradeInvite'&&q!==p){
      notice(q.id,p.name+' wants to trade. M → Teleports → Trade & raids.')
      return {ok:true}
    }
    if(op==='inspect'){
      const highscores=await store.score(id,q.id)??{xp:0,wins:0,clears:0,depth:0,level:1,rank:null}
      return {name:q.name,...q.look,highscores}
    }
    if(op==='chat'){
      if(edge(p.id,q.id)!=='friend')fail(403,'Private messages are for friends.')
      const e={kind:'dm',from:p.id,target:q.id,name:p.name,text:message(body.text)}
      send(q,e);send(p,e)
      return {ok:true}
    }
    fail(400,'Unknown action.')
  }
  return {enter,leave,hidden,sync,rpc,friend:(p,q)=>edge(p.id,q.id)==='friend',save(p,campaign){p.look=appearance(campaign)}}
}

function message(text){
  if(typeof text!=='string'||!text.trim()||text.length>240||/[\p{Cc}\p{Cf}]/u.test(text))
    fail(400,'Use 1–240 printable characters.')
  return text.trim()
}

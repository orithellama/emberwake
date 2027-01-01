import {validName,fail} from './auth.js'
import {gearInfo,gearCount,slots} from '../public/gear.js'
import {skillSummary} from './rankings.js'
import {W,H} from '../public/world.js'
import {clearGallery} from '../public/caverns.js'
import {medicineAid} from '../public/specialist-skills.js'

const partyLimit=8
const buildings=new Set(['house','well','garden','market','bank','forge','bakery','inn','chapel','library','guild'])
function property(player){
  const s=player.current?.()?.s
  const realm=s?.campaign??s
  const town=realm?.estates?.[realm.r]
  if(!town?.plots?.some(o=>o.kind==='house'))return
  // A visit never exports the owner's location, workers or storage.
  return {name:town.name,r:realm.r,plots:town.plots.filter(o=>buildings.has(o.kind)).slice(0,11)
    .map(({kind,x,y})=>({kind,x,y}))}
}
function mend(p,q,frontier){
  if(!p.party||p===q||p.party!==q.party)fail(409,'Join the same party first.')
  const healer=p.current?.(),patient=q.current?.(),a=healer?.s,b=patient?.s
  if(!a||!b||frontier.active(p.id)||frontier.active(q.id)||a.hp<=0||b.hp<=0||
    a.inOrbit||b.inOrbit||a.overflight||b.overflight||a.enteringOrbit||b.enteringOrbit||
    a.r!==b.r||a.seed!==b.seed||a.frontier!==b.frontier||a.inside!==b.inside||
    a.i!==b.i||a.j!==b.j||Math.hypot(a.x-b.x,a.y-b.y)>120||
    healer.zone.cavern&&!clearGallery(healer.zone.cavern,a.x,a.y,b.x,b.y))
    fail(409,'Stand within 120 px of your teammate in the same area.')
  const hp=Math.min(30,patient.max-b.hp),now=Date.now()
  if(hp<=0)fail(409,'Your teammate is already at full health.')
  if(a.aidReady>now)fail(409,'Mend recharges in '+Math.ceil((a.aidReady-now)/1000)+'s.')
  if(!(a.adventure.mana>=12))fail(409,'Mend costs 12 mana.')
  a.adventure.mana-=12
  a.aidReady=now+6000
  b.hp+=hp
  const trained=medicineAid(healer)
  p.changed()
  q.changed()
  return {hp,mana:a.adventure.mana,aidReady:a.aidReady,trained}
}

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
  const levels=skillSummary(s??{}).map(({name,level})=>({name,level}))
  return {gear,levels,totalLevel:levels.reduce((sum,v)=>sum+v.level,0)}
}

export async function community(store,id,roster){
  const online=new Map(),edges=new Map()
  const edge=(a,b)=>edges.get(a)?.get(b)
  const friends=(a,b)=>edge(a,b)==='friend'&&edge(b,a)==='friend'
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
  const notice=(target,text,kind='notice')=>send(online.get(target),{kind,text})
  function announce(text,author){
    for(const p of online.values())if(!author||!hidden(p,{id:author}))
      send(p,{kind:'notice',text:'World · '+text,from:author})
  }
  function enter(p,campaign){
    revision++
    p.events=[]
    p.look=appearance(campaign)
    online.set(p.id,p)
    roster.set(p.id,{id:p.id,name:p.name})
  }
  function part(p){
    if(!p.party)return
    const party=p.party
    delete p.party
    party.delete(p)
    for(const member of party){
      notice(member.id,p.name+' left the party.')
      if(party.size===1)delete member.party
    }
    revision++
  }
  function leave(p){
    part(p)
    for(const q of online.values())if(q.invite?.by===p)delete q.invite
    for(const q of online.values())if(q.visit?.owner===p)delete q.visit
    online.delete(p.id)
    revision++
  }
  function sync(p,frontier){
    const active=frontier.active(p.id)
    if(active!==!!p.shared){p.shared=active;revision++}
    const events=p.events.splice(0).filter(e=>e.kind==='dm'?friends(e.from,e.target):!e.from||!hidden(p,{id:e.from}))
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
      const peer=online.get(key)
      players.push({visiting:!!peer?.doors&&friends(p.id,key),party:!!p.party&&p.party===peer?.party,invited:p.invite?.by===peer&&!!peer&&p.invite.until>Date.now(),id:key,name:target.name,online:online.has(key),friend:friends(p.id,key),
        sent:next==='request',incoming:edge(key,p.id)==='request',frontier:frontier.active(key)})
    }
    return {players,blocked,party:p.party?[...p.party].map(q=>q.name):[]}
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
    if(op==='block'){
      frontier.cancelBetween(p.id,target)
      if(p.party&&p.party===online.get(target)?.party)part(p)
      if(p.invite?.by.id===target)delete p.invite
      if(online.get(target)?.invite?.by===p)delete online.get(target).invite
    }
    revision++
    return {ok:true}
  }
  async function rpc(key,p,body,frontier){
    const {op,target}=body
    if(op==='social')return social(p,frontier)
    if(op==='doors'){
      if(body.open===true&&!property(p))fail(409,'Build a house in your current home realm first.')
      p.doors=body.open===true
      if(!p.doors)for(const q of online.values())if(q.visit?.owner===p&&q!==p)delete q.visit
      revision++
      return {open:p.doors}
    }
    if(op==='partyLeave'){part(p);return {ok:true}}
    if(op==='chat'){
      if(store.muted&&!(p.muteChecked>Date.now())){
        p.muted=await store.muted(p.id)
        p.muteChecked=Date.now()+15000
      }
      if(p.muted)fail(403,'Chat is temporarily muted.')
      if(body.party===true){
        if(!p.party)fail(409,'Join a party first.')
        const text=message(body.text)
        for(const member of p.party)send(member,{kind:'party',name:p.name,from:p.id,text})
        return {ok:true}
      }
    }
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
    if(op==='visit'){
      if(p!==q&&(!q.doors||!friends(p.id,q.id)))fail(403,'Visit a friend who has opened their house.')
      const town=property(q),now=Date.now()
      if(!town)fail(409,'Build a house in your current home realm first.')
      let v=p.visit
      if(v?.owner!==q||now-v.at>6000){
        v=p.visit={owner:q,x:0,y:120,at:now}
        if(p!==q&&!(p.visitNotice>now)){
          notice(q.id,p.name+' is visiting '+town.name+'.')
          p.visitNotice=now+30000
        }
      }
      if(Number.isFinite(body.x)&&Number.isFinite(body.y)){
        const dx=Math.min(250,Math.max(-250,body.x))-v.x,dy=Math.min(170,Math.max(-170,body.y))-v.y
        const k=Math.min(1,Math.max(0,now-v.at)*.13/(Math.hypot(dx,dy)||1))
        v.x+=dx*k;v.y+=dy*k
      }
      v.at=now
      const guests=[]
      for(const other of online.values())if(other.visit?.owner===q&&now-other.visit.at<=2500&&
        (other===q||q.doors&&friends(other.id,q.id))&&!hidden(p,other))
        guests.push({name:other.name,x:Math.round(other.visit.x),y:Math.round(other.visit.y),me:other===p})
      return {town,guests,open:!!q.doors}
    }
    if(op==='aid'){
      const result=mend(p,q,frontier)
      notice(q.id,p.name+' restored '+result.hp+' HP.')
      return result
    }
    if(op==='report'&&q!==p){
      if(!['Harassment','Cheating','Spam'].includes(body.reason))fail(400,'Choose a report reason.')
      if(!store.safetyEvent)fail(503,'Reports are available on hosted servers.')
      await store.safetyEvent('report',q.id,p.id,body.reason)
      return {ok:true}
    }
    if(op==='partyInvite'&&q!==p){
      if(q.party||p.party?.size>=partyLimit)fail(409,'Party unavailable.')
      if(q.invite?.until>Date.now()&&q.invite.by!==p)fail(409,'That pilot has a pending invite.')
      q.invite={by:p,until:Date.now()+60000}
      notice(q.id,p.name+' invited you. Open Players → Join party.')
      revision++
      return {ok:true}
    }
    if(op==='partyDecline'&&p.invite?.by===q){delete p.invite;revision++;return {ok:true}}
    if(op==='partyJoin'&&q!==p){
      if(p.party||p.invite?.by!==q||p.invite.until<=Date.now()||q.party?.size>=partyLimit||
         q.party&&[...q.party].some(m=>hidden(m,p)))fail(409,'Invitation no longer available.')
      delete p.invite
      q.party??=new Set([q])
      p.party=q.party
      p.party.add(p)
      for(const member of p.party)notice(member.id,p.name+' joined the party.')
      revision++
      return {ok:true}
    }
    if(op==='tradeInvite'&&q!==p){
      notice(q.id,p.name+' wants to trade. Meet at M → Teleports → Trade & raids.')
      return {ok:true}
    }
    if(op==='inspect'){
      const highscores=await store.score(id,q.id)??{xp:0,wins:0,clears:0,depth:0,level:1,rank:null}
      return {name:q.name,...q.look,highscores}
    }
    if(op==='chat'){
      if(!friends(p.id,q.id))fail(403,'Private messages are for friends.')
      const e={kind:'dm',from:p.id,target:q.id,name:p.name,text:message(body.text)}
      send(q,e);send(p,e)
      return {ok:true}
    }
    fail(400,'Unknown action.')
  }
  return {enter,leave,hidden,sync,rpc,announce,notice,online:id=>online.has(id),
    friend:(p,q)=>friends(p.id,q.id),save(p,campaign){p.look=appearance(campaign)}}
}

function message(text){
  if(typeof text!=='string'||!text.trim()||text.length>240||/[\p{Cc}\p{Cf}]/u.test(text))
    fail(400,'Use 1–240 printable characters.')
  return text.trim()
}

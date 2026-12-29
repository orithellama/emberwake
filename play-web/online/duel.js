import {randomUUID} from 'node:crypto'
import {fail} from './auth.js'

// Only completed, ranked results enter the world snapshot. A host shutdown
// cancels unfinished fights. No campaign stats, equipment or stakes apply.
const beats={strike:'feint',guard:'strike',feint:'guard'}
const countdown=12000,inviteTime=45000,practiceTime=300000
const damage=round=>round%3===0?42:27
const fresh=()=>({duels:0,losses:0,draws:0,rematches:{}})

export function duelArena({records={},save,active,hidden,now=Date.now}){
  const live=new Map(),matches=new Map(),results=new Map(),nextInvite=new Map()
  function notice(p,text){
    if(p.events.length>=50)p.events.shift()
    p.events.push({kind:'notice',text})
  }
  function ranked(a,b,t){
    return !(records[a.id]?.rematches[b.id]>t)
  }
  function remove(m){
    for(const p of m.pair)matches.delete(p.id)
  }
  function end(m,winner,reason,t){
    remove(m)
    // Both pilots must actually fight to earn a rank. Disconnects and
    // concessions before either player has landed a blow grant no wins.
    const scored=m.ranked&&m.fought
    for(const [i,p] of m.pair.entries()){
      const rival=m.pair[1-i]
      const outcome=winner===null?'Draw':i===winner?'Victory':'Defeat'
      if(scored){
        const row=records[p.id]??=fresh()
        row[winner===null?'draws':i===winner?'duels':'losses']++
        for(const [id,until] of Object.entries(row.rematches))if(until<=t)delete row.rematches[id]
        row.rematches[rival.id]=t+practiceTime
      }
      results.set(p.id,{phase:'finished',rival:rival.name,ranked:scored,outcome,reason,
        hp:m.hp[i],enemy:m.hp[1-i],last:m.last?.[i]})
      notice(p,'Sunscar Pit · '+outcome+' · '+reason)
    }
    if(scored)save(records)
  }
  function resolve(m,t){
    const [a,b]=m.moves
    const hit=damage(m.round)
    const taken=a===b?[8,8]:(!b||beats[a]===b)?[0,hit]:[hit,0]
    if(a&&b)m.fought=true
    m.last=m.moves.map((move,i)=>{
      m.misses[i]=move?0:m.misses[i]+1
      m.hp[i]=Math.max(0,m.hp[i]-taken[i])
      return {round:m.round,move,rival:m.moves[1-i],taken:taken[i],dealt:taken[1-i]}
    })
    if(m.misses.some(n=>n>=2)){
      const [x,y]=m.misses
      return end(m,x===y?null:x>y?1:0,'Two missed turns',t)
    }
    if(m.hp.includes(0)||m.round===9){
      const [x,y]=m.hp
      return end(m,x===y?null:x>y?0:1,m.round===9?'Final round':'Knockout',t)
    }
    m.round++
    m.moves=[null,null]
    m.until=t+countdown
  }
  function tick(t=now()){
    for(const [id,until] of nextInvite)if(until<=t)nextInvite.delete(id)
    for(const m of new Set(matches.values())){
      if(hidden(...m.pair)){remove(m);continue}
      if(m.until>t)continue
      if(m.round)resolve(m,t)
      else{
        remove(m)
        notice(m.pair[0],'The duel invitation expired.')
      }
    }
  }
  function leave(p){
    const m=matches.get(p.id)
    if(m){
      if(m.round&&!hidden(...m.pair))end(m,1-m.pair.indexOf(p),'Opponent disconnected',now())
      else remove(m)
    }
    live.delete(p.id)
    results.delete(p.id)
  }
  function block(p,target){
    const m=matches.get(p.id)
    if(!m||m.pair[1-m.pair.indexOf(p)].id!==target)return
    // Blocking always disconnects the pair. It can't erase a ranked loss
    // once the two pilots have exchanged their first moves.
    if(m.round)end(m,1-m.pair.indexOf(p),'Forfeit',now())
    else remove(m)
  }
  function challenge(p,target,t){
    const q=live.get(target)
    if(!q||q===p||hidden(p,q))fail(404,'Pilot unavailable.')
    if(matches.has(q.id)||matches.has(p.id)||active(q.id)||active(p.id))fail(409,'One pilot is busy.')
    if(nextInvite.has(p.id))fail(429,'Wait a few seconds before challenging again.')
    nextInvite.set(p.id,t+10000)
    const m={token:randomUUID(),pair:[p,q],ranked:ranked(p,q,t),until:t+inviteTime}
    for(const pilot of m.pair){
      results.delete(pilot.id)
      matches.set(pilot.id,m)
    }
    notice(q,p.name+' challenges you! M → Teleports → Duel Arena')
  }
  function act(p,{action,target,token,round,move},t){
    if(!action)return
    if(action==='dismiss'){results.delete(p.id);return}
    if(action==='challenge')return challenge(p,target,t)
    const m=matches.get(p.id)
    if(!m||m.token!==token)fail(409,'This duel is no longer available.')
    const i=m.pair.indexOf(p)
    if(!m.round){
      if(action==='decline'){
        remove(m)
        notice(m.pair[1-i],i?'Challenge declined.':'Challenge withdrawn.')
        return
      }
      if(action!=='accept'||i!==1)fail(403,'Only the challenged pilot can accept.')
      if(m.pair.some(q=>active(q.id)))fail(409,'One pilot is busy.')
      Object.assign(m,{round:1,hp:[100,100],moves:[null,null],misses:[0,0],until:t+countdown,fought:false})
      notice(m.pair[0],p.name+' accepted. Choose your first move!')
      return
    }
    if(action==='yield')return end(m,1-i,'Forfeit',t)
    if(action!=='move'||typeof move!=='string'||!Object.hasOwn(beats,move))fail(400,'Unknown stance.')
    if(round!==m.round||m.moves[i])fail(409,'Move already locked or round ended.')
    m.moves[i]=move
    if(m.moves[1-i])resolve(m,t)
  }
  function rpc(p,body){
    const t=now()
    tick(t)
    act(p,body,t)
    const row=records[p.id]??fresh()
    const stats={duels:row.duels,losses:row.losses,draws:row.draws}
    const m=matches.get(p.id)
    if(!m){
      if(results.has(p.id))return {stats,...results.get(p.id)}
      const opponents=[]
      for(const q of live.values()){
        if(q===p||hidden(p,q)||matches.has(q.id)||active(q.id))continue
        opponents.push({id:q.id,name:q.name,ranked:ranked(p,q,t)})
      }
      return {phase:'lobby',stats,opponents}
    }
    const i=m.pair.indexOf(p)
    const shared={stats,token:m.token,rival:m.pair[1-i].name,ranked:m.ranked,remaining:m.until-t}
    if(!m.round)return {...shared,phase:i?'invited':'waiting'}
    return {...shared,phase:'duel',round:m.round,hp:m.hp[i],enemy:m.hp[1-i],hit:damage(m.round),
      mine:m.moves[i],last:m.last?.[i]}
  }
  return {enter:p=>live.set(p.id,p),leave,block,rpc,tick,busy:id=>!!matches.get(id)?.round,
    close:()=>matches.clear()}
}

import {randomUUID} from 'node:crypto'
import {fail} from './auth.js'

// Only completed, ranked results enter the world snapshot. A host shutdown
// cancels unfinished fights. No campaign stats, equipment or stakes apply.
const beats={strike:'feint',guard:'strike',feint:'guard'}
const countdown=12000,inviteTime=45000,practiceTime=300000
const searchLease=5000
const damage=round=>round%3===0?42:27
const fresh=()=>({duels:0,losses:0,draws:0,rematches:{}})

export function duelArena({records={},save,active,hidden,now=Date.now}){
  const live=new Map(),matches=new Map(),results=new Map(),nextInvite=new Map()
  const searches=new Map(),pending=new Set()
  function notice(p,text,from){
    if(p.events.length>=50)p.events.shift()
    p.events.push(from?{kind:'duel',text,from:from.id,name:from.name}:{kind:'notice',text})
  }
  function ranked(a,b,t){
    return !(records[a.id]?.rematches?.[b.id]>t||records[b.id]?.rematches?.[a.id]>t)
  }
  function remove(m){
    pending.delete(m)
    for(const p of m.pair)matches.delete(p.id)
  }
  function pair(a,b,t){
    const m={token:randomUUID(),pair:[a,b],ranked:ranked(a,b,t),until:t+inviteTime}
    pending.add(m)
    for(const p of m.pair){
      searches.delete(p.id)
      results.delete(p.id)
      matches.set(p.id,m)
    }
    return m
  }
  function begin(m,t){
    Object.assign(m,{round:1,hp:[100,100],moves:[null,null],misses:[0,0],until:t+countdown,fought:false})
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
      results.set(p.id,{phase:'finished',token:m.token,rivalId:rival.id,rival:rival.name,ranked:scored,outcome,reason,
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
    for(const [id,s] of searches)if(s.until<=t||s.lease<=t||active(id))searches.delete(id)
    for(const m of pending){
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
    if(live.get(p.id)!==p)return
    searches.delete(p.id)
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
  function challenge(p,target,t,previous){
    const q=live.get(target)
    if(!q||q===p||hidden(p,q))fail(404,'Pilot unavailable.')
    if(matches.has(q.id)||matches.has(p.id)||searches.has(q.id)||searches.has(p.id)||active(q.id)||active(p.id))fail(409,'One pilot is busy.')
    // A single invitation tied to a completed fight can be sent immediately.
    // Creating the invitation consumes that result on both sides.
    if(!previous&&nextInvite.has(p.id))fail(429,'Wait a few seconds before challenging again.')
    nextInvite.set(p.id,t+10000)
    const prior=results.get(q.id)
    const m=pair(p,q,t)
    m.previous=previous
    if(previous&&prior?.token===previous)m.summary=prior.outcome+' · '+prior.reason
    notice(q,p.name+(previous?' wants a rematch!':' challenges you!')+' P → Duel Arena',p)
  }
  function invitation(id){
    const m=matches.get(id)
    if(!m||m.round||m.pair[1].id!==id||m.until<=now()||hidden(...m.pair))return null
    const challenger=m.pair[0]
    return {id:challenger.id,name:challenger.name}
  }
  function search(p,t){
    if(matches.has(p.id)||active(p.id))fail(409,'Finish your current activity first.')
    if(searches.has(p.id))return
    results.delete(p.id)
    // FIFO among compatible pilots. Prefer a fresh opponent to a practice
    // bout. No named target, ranking or move supplied by the client applies.
    let other
    for(const id of searches.keys()){
      const q=live.get(id)
      if(!q||q===p||hidden(p,q))continue
      if(ranked(p,q,t)){other=q;break}
      other??=q
    }
    if(!other){
      searches.set(p.id,{token:randomUUID(),until:t+inviteTime,lease:t+searchLease})
      return
    }
    const m=pair(other,p,t)
    begin(m,t)
    notice(other,'Quick match · '+p.name+' is ready. Choose your first move!')
  }
  function act(p,{action,target,token,round,move},t){
    if(!action)return
    if(action==='dismiss'){results.delete(p.id);return}
    if(action==='challenge')return challenge(p,target,t)
    if(action==='queue')return search(p,t)
    if(action==='cancelSearch'){
      if(searches.get(p.id)?.token===token)searches.delete(p.id)
      return
    }
    const m=matches.get(p.id)
    if(action==='rematch'){
      const last=results.get(p.id)
      if(last&&last.token===token)return challenge(p,last.rivalId,t,token)
      // Both pressed Rematch on the same result before the invite arrived.
      if(!m||m.round||m.pair[1]!==p||!token||m.previous!==token)fail(409,'Rematch no longer available.')
      action='accept'
      token=m.token
    }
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
      begin(m,t)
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
    if(live.get(p.id)!==p)fail(409,'Rejoin the arena first.')
    const t=now()
    // Frequent move and status packets only need their own live match.
    // Full expiry sweeps still run on the host checkpoint and in the lobby.
    const current=matches.get(p.id)
    if(!current||current.until<=t||hidden(...current.pair))tick(t)
    act(p,body,t)
    const row=records[p.id]??fresh()
    const stats={duels:row.duels,losses:row.losses,draws:row.draws}
    const m=matches.get(p.id)
    if(!m){
      const search=searches.get(p.id)
      if(search){
        if(body.token===search.token)search.lease=t+searchLease
        return {stats,phase:'searching',token:search.token,remaining:search.until-t}
      }
      if(results.has(p.id)){
        const {rivalId,...result}=results.get(p.id)
        const q=live.get(rivalId)
        const available=q&&!hidden(p,q)&&!active(q.id)&&!matches.has(q.id)&&!searches.has(q.id)&&!active(p.id)
        return {stats,...result,rematch:available?(ranked(p,q,t)?'ranked':'practice'):null}
      }
      const opponents=[]
      let ready=0
      for(const q of live.values()){
        if(q===p||hidden(p,q)||matches.has(q.id)||active(q.id))continue
        if(searches.has(q.id)){ready++;continue}
        opponents.push({id:q.id,name:q.name,ranked:ranked(p,q,t)})
      }
      return {phase:'lobby',stats,opponents,ready}
    }
    const i=m.pair.indexOf(p)
    const shared={stats,token:m.token,rival:m.pair[1-i].name,ranked:m.ranked,remaining:m.until-t}
    if(!m.round)return {...shared,phase:i?'invited':'waiting',rematch:!!m.previous,summary:i?m.summary:undefined}
    return {...shared,phase:'duel',round:m.round,hp:m.hp[i],enemy:m.hp[1-i],hit:damage(m.round),
      mine:m.moves[i],last:m.last?.[i]}
  }
  return {enter:p=>live.set(p.id,p),leave,block,rpc,tick,invitation,busy:id=>!!matches.get(id)?.round,
    close(){matches.clear();pending.clear();searches.clear()}}
}

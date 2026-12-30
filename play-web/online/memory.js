// Loopback demo only. No credentials, disk access or network dependencies.
import {randomUUID} from 'node:crypto'
import {newGame} from '../public/game.js'
import {initialHero,lobbyProfile} from './pilot.js'
import {scoreMetric} from '../public/score-skills.js'
import {adventureBoards,findRankedPilot,publicProgress} from './rankings.js'

const conflict=message=>{throw Object.assign(Error(message),{status:409})}
export function memoryStore(ids=[1]){
  const accounts=new Map(), sessions=new Map(), edges=new Map()
  const worlds=ids.map(id=>({id,capacity:100,seed:413,online:0,available:false,scores:[]}))
  const duels=new Map()
  const snapshots=new Map()
  const world=id=>worlds.find(w=>w.id===id)
  const byName=name=>[...accounts.values()].find(a=>a.name.toLowerCase()===name.toLowerCase())
  function profiles(){
    const result=[]
    for(const {id,name,campaign} of accounts.values()){
      const ranked=worlds.filter(w=>w.scores.some(row=>row.id===id)).map(w=>w.id)
      if(ranked.length)result.push({name,worlds:ranked,progress:publicProgress(campaign)})
    }
    return result
  }
  function create(user,name,hero){
    if(accounts.has(user))conflict('This account already has a pilot.')
    if(byName(name))conflict('That pilot name is taken.')
    const account={id:randomUUID().replaceAll('-',''),name,canRename:true,campaign:newGame(worlds[0].seed)}
    if(hero)account.campaign.hero=hero
    accounts.set(user,account)
    return account
  }
  function leave(key){
    const session=sessions.get(key)
    if(session){
      session.w.online--
      delete session.account.session
      sessions.delete(key)
    }
  }
  function setLink(source,target,kind){
    const key=source+':'+target
    if(kind)edges.set(key,{source,target,kind})
    else edges.delete(key)
  }
  const friend=(a,b)=>edges.get(a+':'+b)?.kind==='friend'
  return {
    async worlds(){return worlds.map(({scores,...row})=>row)},
    async acquire(id){
      const w=world(id)
      w.available=true
      return {seed:w.seed,capacity:w.capacity,state:structuredClone(snapshots.get(id)),records:[...accounts.values()].map(({id,name})=>({id,name}))}
    },
    async heartbeat(id,host,ids){return ids.filter(key=>sessions.has(key))},
    async release(id){
      world(id).available=false
      for(const [key,{w}] of sessions)if(w.id===id)leave(key)
    },
    async pilot(user){return {name:accounts.get(user)?.name??null}},
    async createPilot(user,name,appearance){
      const account=create(user,name,initialHero(name,appearance))
      return lobbyProfile(name,account.campaign.hero)
    },
    async lobbyPilot(user){
      const account=accounts.get(user)
      return account?lobbyProfile(account.name,account.campaign.hero):null
    },
    async onlineFriends(user){
      const id=accounts.get(user)?.id
      if(!id)return []
      return [...sessions.values()]
        .filter(({account,w})=>w.available&&friend(id,account.id)&&friend(account.id,id))
        .map(({account,w})=>({name:account.name,world:w.id}))
        .sort((a,b)=>a.world-b.world||a.name.localeCompare(b.name))
    },
    async join(id,host,key,user,name){
      const w=world(id)
      if(w.online>=w.capacity)conflict('World full.')
      const account=accounts.get(user)??create(user,name)
      if(account.session)conflict('This pilot is already playing.')
      account.session=key
      sessions.set(key,{account,w})
      w.online++
      return {id:account.id,name:account.name,canRename:account.canRename,campaign:structuredClone(account.campaign)}
    },
    async links(){
      const names=new Map([...accounts.values()].map(a=>[a.id,a.name]))
      return [...edges.values()].map(link=>({...link,sender:names.get(link.source),recipient:names.get(link.target)}))
    },
    async relate(key,target,forward,reverse){
      const source=sessions.get(key)?.account.id
      if(!source)conflict('This session has ended.')
      setLink(source,target,forward)
      setLink(target,source,reverse)
    },
    async rename(key,name){
      const a=sessions.get(key).account
      const taken=byName(name)??accounts.get(name.toLowerCase())
      if(taken&&taken!==a)conflict('Name taken.')
      // Local demo tokens follow the name. Stable account IDs stay unchanged.
      if(accounts.get(a.name.toLowerCase())===a){
        accounts.delete(a.name.toLowerCase())
        accounts.set(name.toLowerCase(),a)
      }
      a.name=name
      a.canRename=false
    },
    async score(worldId,id){
      const scores=world(worldId).scores
      const found=scores.find(row=>row.id===id)
      if(!found)return
      const {xp,wins,clears,level,depth}=found
      return {xp,wins,clears,level,depth,rank:1+scores.filter(p=>p.xp>xp).length}
    },
    async saveCampaign(key,data){sessions.get(key).account.campaign=structuredClone(data)},
    async leave(key){leave(key)},
    async checkpoint(id,host,state,scores,transfers=[]){
      for(const [key] of transfers)if(sessions.get(key)?.w.id!==id)conflict('Exchange session expired.')
      for(const [key,data] of transfers)sessions.get(key).account.campaign=structuredClone(data)
      snapshots.set(id,structuredClone(state))
      world(id).scores=scores
      duels.set(id,structuredClone(state.duels??{}))
    },
    async rankedPilot(name){return findRankedPilot(profiles(),name)},
    async highscores(metric,worldId=null,limit=50,offset=0){
      if(scoreMetric(metric))return adventureBoards(profiles())(metric,worldId,limit,offset)
      const totals=new Map()
      const names=new Map([...accounts.values()].map(a=>[a.id,a.name]))
      for(const w of worlds){
        if(worldId&&w.id!==worldId)continue
        if(metric==='duels'){
          for(const [id,s] of Object.entries(duels.get(w.id)??{})){
            if(!names.has(id))continue
            const row=totals.get(id)??{name:names.get(id),duels:0,losses:0,draws:0}
            for(const m of ['duels','losses','draws'])row[m]+=s[m]
            totals.set(id,row)
          }
          continue
        }
        for(const s of w.scores){
          const row=totals.get(s.id)??{name:names.get(s.id),xp:0,wins:0,clears:0,depth:0,level:1}
          for(const m of ['xp','wins','clears'])row[m]+=s[m]
          for(const m of ['depth','level'])row[m]=Math.max(row[m],s[m])
          totals.set(s.id,row)
        }
      }
      const list=[...totals.values()].sort((a,b)=>b[metric]-a[metric]||a.name.localeCompare(b.name))
      list.forEach((r,i)=>{r.rank=r[metric]===list[i-1]?.[metric]?list[i-1].rank:i+1})
      return list.slice(offset,offset+limit)
    },
    async close(){}
  }
}

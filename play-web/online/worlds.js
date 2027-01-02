import {randomUUID} from 'node:crypto'
import {createFrontier} from '../frontier.js'
import {campaignHost} from './campaign.js'
import {islandCourse} from './island.js'
import {appendMotion} from '../public/peer-wire.js'
import {fail} from './auth.js'
import {community} from './social.js'
import {duelArena} from './duel.js'
import {validate} from '../public/voyage.js'
import {onFrontier,planetSeed} from '../public/frontier.js'
import {overworld} from './overworld.js'
import {exchange} from '../public/exchange-goods.js'
import {nextXP} from '../public/progression.js'
import {eventSite,eventSchedule} from '../public/world-event.js'

function scores(state){
  // Ranked XP counts server-earned adventure XP plus group activity XP once.
  return Object.entries(state.people).map(([id,p])=>({
    id,xp:(p.storyXP||0)+p.exp+16*p.level*(p.level-1),level:p.courierLevel||p.level,wins:p.wins,
    clears:p.expeditions??0,depth:p.deepest??0
  }))
}

function campaignValid(s,seed){
  // Older solo saves allow missing chapters and islands. Either would reset
  // part of the story or map when loaded into an official world.
  try{validate(s)}catch{return false}
  if(!s.journey||s.continent!==true||(s.campaign?.seed??s.seed)!==seed)return false
  // A starter has no pack yet. After initialization, don't let partial
  // records silently turn a missing bank, armory or quest log into defaults.
  if(s.pack!==undefined){
    for(const book of [s.pack,s.pack?.locker,s.armory?.equipped,s.guild,s.court,s.fishing,s.money,s.workshop])
      if(!book||typeof book!=='object'||Array.isArray(book))return false
    if(!Array.isArray(s.armory.owned)||!Array.isArray(s.armory.stock))return false
  }
  // Visited planets retain their own terrain, derived from the one world seed.
  for(const [index,place] of Object.entries(s.surfaces??{}))
    if(place.seed!==planetSeed(seed,Number(index)))return false
  return s.seed===(onFrontier(s)?planetSeed(seed,s.frontier):seed)
}

// WebSocket messages are ordered. Track two independent views per connection
// and only send players who changed or left since the last response.
function rosterDelta(){
  let previous=new Map()
  return (result,compact=false)=>{
    if(!result.players)return result
    const next=new Map(),updates=[],motion=[]
    for(const p of result.players){
      const last=previous.get(p.id)
      if(!last)updates.push(p)
      else if(compact){
        if(!appendMotion(motion,last,p))updates.push(p)
      }else if(Object.keys(p).some(field=>p[field]!==last[field]))updates.push(p)
      next.set(p.id,p)
      previous.delete(p.id)
    }
    result.gone=[...previous.keys()]
    result.updates=updates
    if(motion.length)result.motion=motion
    delete result.players
    previous=next
    return result
  }
}

// Keep room in the database pool for the world lease while saving a full
// server. Wait for every write, even on failure, before allowing a retry.
export async function drainSaves(tasks,concurrency=1){
  const queue=tasks.values(),errors=[]
  async function worker(){
    for(const save of queue){
      try{await save()}catch(error){errors.push(error)}
    }
  }
  await Promise.all(Array.from({length:concurrency},worker))
  if(errors.length)throw errors[0]
}

// One exclusive writer per world. SQL never participates in movement or
// combat ticks. The checkpoint and public rankings commit together.
export async function hostWorlds({store,ids,onFault,engine,mode='official',tutorial=false}){
  const owner=randomUUID(), worlds=new Map()
  let updating=false,closing=false
  async function open(id){
    const {seed,capacity,state,records}=await store.acquire(id,owner)
    const roster=new Map(records.map(p=>[p.id,p])), players=new Map()
    let pending,writing,renewing,expires=Date.now()+25000
    const people=await community(store,id,roster)
    const official=mode==='official',living=official?overworld(state?.living,Date.now,people.announce):null
    let ledger=state,failed=false,prepared=false
    const frontier=createFrontier({mode,seed,records:roster,initialState:state,exchange:official?exchange:null,
      online:people.online,announce:people.announce,notice:people.notice,hidden:people.hidden,onSave:s=>{ledger=pending=s},tickMs:32})
    const bind=mode==='pvp'?(await import('./open-combat.js')).createOpenCombat({players,frontier,people}):null
    const duels=duelArena({records:state?.duels,save:frontier.recordDuels,active:frontier.active,hidden:people.hidden})
    function check(){
      if(failed||Date.now()>=expires)fail(503,'World unavailable. Please reconnect.')
    }
    function checkpoint(batch=[]){
      if(writing)return writing
      if(failed)return
      living?.sweep()
      duels.tick()
      frontier.save()
      if(!pending&&!living?.dirty&&!batch.length)return
      const snapshot=structuredClone(ledger)
      if(living)snapshot.living=living.snapshot()
      pending=null
      writing=store.checkpoint(id,owner,snapshot,scores(snapshot),batch)
        .catch(error=>{
          // Once input is frozen, retry the same world snapshot without
          // dropping sessions. Exchange transfers still require fail-stop.
          if((updating||closing)&&!batch.length){
            pending=ledger
            throw error
          }
          // A failed exchange may have changed both ledgers in memory.
          // Stop the lease before any independent save can expose half.
          failed=true
          onFault(id,error)
          throw error
        })
        .finally(()=>{writing=null})
      return writing
    }
    function heartbeat(){
      if(renewing)return renewing
      const next=Date.now()+25000
      const keys=[...players.keys()]
      renewing=store.heartbeat(id,owner,keys).then(renewed=>{
        expires=next
        const valid=new Set(renewed)
        for(const key of keys)if(!valid.has(key))players.get(key)?.disconnect()
      }).catch(error=>{
        // A transient outage during a save retry must not evict the players.
        // Never continue after losing the lease or its local safety margin.
        if(!updating||error.status===409||Date.now()>=expires)throw error
      }).finally(()=>{renewing=null})
      return renewing
    }
    async function join(user,name,disconnect,delta=false){
      check()
      if(updating)fail(503,'World update in progress.')
      if(players.size>=capacity)fail(409,'World full. Choose another world.')
      const key=randomUUID()
      const pilot=await store.join(id,owner,key,user,name)
      const player={id:pilot.id,name:pilot.name,canRename:pilot.canRename,disconnect}
      let course,firstVisit=false
      function enter(campaign){
        people.enter(player,campaign)
        duels.enter(player)
        return frontier.courier(player.id,campaign)
      }
      let prior
      try{
        if(!campaignValid(pilot.campaign,seed))fail(409,'Unable to load this campaign. Your saved data was kept.')
        if(official&&tutorial&&pilot.campaign.island?.complete!==true){
          firstVisit=!pilot.campaign.island
          course=islandCourse(pilot.campaign)
        }
        else prior=enter(pilot.campaign)
      }catch(error){
        await store.leave(key)
        throw error
      }
      if(pilot.campaign.hero)pilot.campaign.hero.name=pilot.name
      if(prior?.skullUntil)pilot.campaign.skullUntil=prior.skullUntil
      let simulation,dirty=false,saving,checkpointAt=0,previousXP=prior?.xp
      let damaged=false,assisted=false,transferring
      const terrain=living?.seat(player,()=>!course&&players.has(key)&&!frontier.active(player.id),(game,enemy)=>{
        const {xp,level}=game.s
        game.defeat(enemy,true)
        let earned=game.s.xp-xp
        for(let n=level;n<game.s.level;n++)earned+=nextXP({level:n})
        frontier.courier(player.id,game.s,Math.max(0,earned))
        dirty=assisted=true
      })
      const markHit=()=>{dirty=true;damaged=true}
      player.current=()=>simulation?.game
      player.changed=markHit
      function simulate(){
        if(!simulation){
          simulation=campaignHost(engine,structuredClone(pilot.campaign))
          bind?.(player,simulation.game,markHit)
        }
        return simulation
      }
      function credit(){
        const record=frontier.courier(player.id,simulation?.state??pilot.campaign)
        const earned=record.xp-previousXP
        previousXP=record.xp
        if(earned>0){
          simulate().reward(earned)
          frontier.courier(player.id,simulation.state)
          dirty=true
        }
        if(record.skullUntil&&record.skullUntil!==(simulation?.state??pilot.campaign).skullUntil){
          simulate().state.skullUntil=record.skullUntil
          dirty=true
        }
        return earned
      }
      const persist=async()=>{
        if(transferring)await transferring
        if(failed)return
        if(saving)await saving
        if(!dirty)return
        const data=simulation.checkpoint()
        if(!campaignValid(data,seed))fail(409,'Unable to checkpoint. Previous save kept.')
        const snapshot=structuredClone(data)
        dirty=false
        saving=store.saveCampaign(key,snapshot).catch(error=>{dirty=true;throw error}).finally(()=>{saving=null})
        await saving
        people.save(player,snapshot)
        checkpointAt=Date.now()
      }
      const surface=delta?rosterDelta():result=>result
      const shared=delta?rosterDelta():result=>result
      player.saveProgress=async()=>{if(!course){credit();await persist()}}
      players.set(key,player)
      let left=false
      return {
        pilotId:player.id,
        // The WebSocket host warms the real client during join. Storage
        // tools and older clients may still construct the engine lazily.
        prepare(){
          check()
          if(course)return
          const {game}=simulate()
          if(terrain){
            terrain.before(game)
            this.welcome.area=terrain.sync()
          }
        },
        welcome:{...pilot,world:id,seed,...(course?{island:course.progress,firstVisit}:{}),...(mode==='official'?{}:{mode})},
        async leave(){
          if(left)return
          left=true
          players.delete(key)
          terrain?.leave()
          if(course)return store.leave(key)
          duels.leave(player)
          people.leave(player)
          frontier.leave(player.id)
          try{await player.saveProgress()}finally{await store.leave(key)}
        },
        async rpc(body,transport){
          check()
          if(updating)fail(503,'World update in progress.')
          if(left)fail(409,'Already left.')
          if(course){
            if(body.op!=='island')fail(409,'Complete Gullwake Isle to enter the world.')
            // Only acknowledge the opening scene. No player-supplied
            // inventory, position or lesson progress enters the checkpoint.
            if(body.arrival===true&&firstVisit){
              await store.saveCampaign(key,{...pilot.campaign,island:course.progress})
              firstVisit=false
              return {ok:true}
            }
            firstVisit=false
            const {ready,...reply}=await course.act(body,data=>store.saveCampaign(key,data),data=>campaignHost(engine,data))
            if(ready){
              simulation=ready
              pilot.campaign=ready.state
              previousXP=enter(ready.state).xp
              course=null
              terrain.before(ready.game)
              reply.area=terrain.sync()
              reply.campaign=ready.checkpoint()
            }
            return reply
          }
          if(body.op==='island')fail(409,'This courier has already left Gullwake Isle.')
          if(body.op==='play'){
            if(frontier.active(player.id)&&Array.isArray(body.inputs)&&body.inputs.some(a=>a?.[0]==='step'||a?.[0]==='atlas'))fail(409,'Finish the current activity first.')
            const result=await simulate().play(body,n=>frontier.courier(player.id,simulation.state,n),()=>{
              check()
              if(left)fail(409,'Already left.')
              transport?.check()
            },transport?.metrics,terrain)
            dirty=true
            if(bind&&player.game!==simulation.game)bind(player,simulation.game,markHit)
            player.pos=simulation.position
            if(!checkpointAt)checkpointAt=Date.now()
            if(!saving&&Date.now()-checkpointAt>=15000){
              checkpointAt=Date.now()
              void persist().catch(()=>{console.error('Campaign checkpoint deferred.',id)})
            }
            return result
          }
          if(body.op==='sync'){
            if(Object.hasOwn(body,'pos'))fail(400,'Positions are computed by the world.')
            const {x,y,r,i,j,inside,dir,style,frontier:planet}=pilot.campaign
            const pos=simulation?.position??{x,y,r,i,j,inside,dir,style,frontier:planet}, peers=[]
            if(!player.pos||Object.keys(pos).some(k=>pos[k]!==player.pos[k]))player.pos=pos
            for(const p of players.values()){
              const b=p.pos
              if(p===player||!b||b.r!==pos.r||b.frontier!==pos.frontier||b.inside!==pos.inside||
                  b.i!==pos.i||b.j!==pos.j||frontier.active(p.id)||people.hidden(player,p))continue
              peers.push({id:p.id,name:p.name,pos:b,friend:people.friend(player,p)})
            }
            const reply=surface({players:peers,world:id,online:players.size,...people.sync(player,frontier)},body.motion===true)
            const area=terrain?.sync()
            if(area)reply.area=area
            if(assisted){
              reply.assist=simulation.checkpoint(true)
              assisted=false
            }
            if(damaged){
              const {hp,adventure:{mana,stamina,recoveryIn}}=simulation.state
              reply.wounded=hp>0?{hp,adventure:{mana,stamina,recoveryIn}}:simulation.state
              damaged=false
            }
            return reply
          }
          if(mode==='pve'&&body.op==='duel')fail(403,'Duels are disabled on PvE servers.')
          if(body.op==='board'){
            const t=Date.now(),site=official&&eventSite(seed)
            const schedule=site&&{...eventSchedule(t),site}
            if(schedule?.active)schedule.defeated=living.cleared(seed,site,schedule.wave)
            return {...frontier.board(player.id,t,player.party),t,schedule}
          }
          if(body.op==='rally'&&official){
            const site=eventSite(seed),s=simulate().state
            if(!site||s.frontier!=null||s.r!==site.r||s.inOrbit||s.inside||s.overflight)fail(409,'Return to the Bloomreach surface first.')
            if(s.pin?.fish!==undefined)s.fishing.track=null
            s.pin={...site,title:'Starfall clearing'}
            dirty=true
            return {pin:s.pin}
          }
          if(body.op==='duel')return duels.rpc(player,body)
          if(body.op==='frontier'||body.op==='exchange'){
            if(body.op==='exchange'&&!official)fail(403,'Use Lantern Quay on a private world.')
            if(duels.busy(player.id)&&!body.exit)fail(409,'Finish your duel in Sunscar Pit first.')
            const exchangeRequest=official&&(body.command?.kind==='consign'||body.command?.kind==='collect'||
              (body.command?.kind==='list'||body.command?.kind==='take')&&body.command.fromPack===true)
            // Wait before touching either ledger. From the final lease
            // check through checkpoint() we own the next database write.
            if(exchangeRequest){
              if(saving)await saving
              while(writing)await writing
            }
            check()
            if(left)fail(409,'Already left.')
            const pack=official&&(body.trade===true||body.op==='exchange'||exchangeRequest)?simulate().state:null
            const result=frontier.handle(player,body,pack)
            const earned=credit()
            if(earned)result.earned=earned
            if(result.exchangeDelta){
              const data=structuredClone(simulation.checkpoint())
              dirty=false
              transferring=(async()=>{
                await checkpoint([[key,data]])
                check()
                people.save(player,data)
                checkpointAt=Date.now()
              })()
              try{await transferring}finally{transferring=null}
            }
            return body.op==='exchange'?result:shared(result)
          }
          if(body.op==='save'){
            if(Object.hasOwn(body,'campaign'))fail(400,'Campaign uploads are disabled.')
            await persist()
            return {ok:true}
          }
          if(['chat','inspect','social','request','accept','block','remove','decline','unblock','rename','tradeInvite','report','partyInvite','partyJoin','partyDecline','partyLeave','aid','visit','doors'].includes(body.op)){
            if(body.op==='aid'&&(duels.busy(player.id)||duels.busy(body.target)))fail(409,'Finish dueling before healing.')
            const result=await people.rpc(key,player,body,frontier)
            if(body.op==='social'){
              result.offers=official?frontier.incoming(player.id):[]
              result.duel=duels.invitation(player.id)
            }
            if(body.op==='rename'){
              if(pilot.campaign.hero)pilot.campaign.hero.name=player.name
              if(simulation){simulation.state.hero.name=player.name;dirty=true}
            }
            if(body.op==='block')duels.block(player,body.target)
            return result
          }
          fail(400,'Unknown action.')
        }
      }
    }
    async function flush(){
      await Promise.all([writing,renewing])
      if(!prepared)await checkpoint()
    }
    return {join,heartbeat,checkpoint,stopDuels:duels.close,flush,async prepareUpdate(){
      check()
      if(prepared)return
      // Pay out outstanding activity XP before snapshotting the rankings.
      await drainSaves([...players.values()].map(player=>player.saveProgress),official?3:1)
      await flush()
      check()
      prepared=true
    }}
  }
  const timers=[],released=new Set()
  async function close(){
    closing=true
    for(const timer of timers)clearInterval(timer)
    await drainSaves([...worlds].map(([id,world])=>async()=>{
      if(released.has(id))return
      await world.flush()
      await store.release(id,owner)
      released.add(id)
    }),3)
  }
  for(const id of ids){
    try{worlds.set(id,await open(id))}
    catch(error){
      await store.release(id,owner).catch(()=>{})
      await close()
      throw error
    }
  }
  for(const [ms,task] of [[8000,'heartbeat'],[3000,'checkpoint']]){
    timers.push(setInterval(()=>{
      if(updating&&task==='checkpoint')return
      for(const [id,world] of worlds)world[task]()?.catch(error=>{if(task==='heartbeat')onFault(id,error)})
    },ms))
  }
  function stopDuels(){for(const world of worlds.values())world.stopDuels()}
  function beginUpdate(){
    updating=true
    stopDuels()
  }
  return {worlds,close,stopDuels,beginUpdate,prepareUpdate(){
    beginUpdate()
    return drainSaves([...worlds.values()].map(world=>world.prepareUpdate))
  }}
}

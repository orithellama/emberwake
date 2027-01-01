// Only the open map and ordinary caves are public. Story encounters, farms,
// placed objects and personal vaults belong to their original save.
import {monsters,resources} from './world.js'
import {CLEARED} from './build.js'
import {harvestBlocked} from './respawn.js'
import {invalidateStreets} from './town.js'
import {peerPosition} from './peer-motion.js'
import {eventSite,eventSpawn} from './world-event.js'

export const areaKey=(g,z=g.zone)=>[g.s.seed,g.s.frontier??'home',z.key].join(':')
const indexed=new WeakMap()
const sightings=new WeakMap()
export function setWorldBoss(g,wave){
  const z=g.zone
  if(z.inside||z.r!==0||Number.isInteger(z.frontier)||!z.continent||z.estateName)return
  const site=eventSite(g.s.seed)
  if(!site||site.i!==z.i||site.j!==z.j)return
  const spawns=population(g,z)
  if(z.invasion?.wave===wave)return
  if(z.invasion){
    z.invasion.gone=true
    spawns.delete(z.invasion.id)
    z.objects=z.objects.filter(o=>o!==z.invasion)
    delete z.invasion
  }
  if(wave==null)return
  const o=eventSpawn(z,wave)
  if(!o)return
  z.objects.push(o)
  z.invasion=o
  spawns.set(o.id,{o,kind:o.kind,mob:true,down:false,base:{...o}})
}
export function population(g,z=g.zone){
  const known=indexed.get(z)
  if(known)return known
  const spawns=new Map()
  indexed.set(z,spawns)
  if(z.inside&&z.inside!=='cave'||z.depth||z.shop||z.cabin||z.moon)return spawns
  for(const o of z.objects){
    if(!o.id||o.story||o.placed||o.incident||o.bed||o.raid||o.guardPost||o.nightborn||
       o.ambush!=null||o.wildDanger||o.retinue||o.boss||o.profile||o.champion||o.native?.lair)continue
    const timed=Number.isFinite(g.s.changes[o.id]?.returnAt)
    if(o.gone&&!timed)continue
    const kind=timed&&o.kind==='stump'?'tree':o.kind
    const mob=monsters.includes(kind)
    if(!mob&&!resources.includes(kind))continue
    // Retire legacy personal timers once, never reinstate a permanent clearing.
    if(timed){
      delete g.s.changes[o.id]
      z.regrowing?.delete(o)
      o.kind=kind;o.gone=false
      if(o.hardness)o.cuts=0
    }
    spawns.set(o.id,{o,kind,mob,down:false,base:mob?{...o,hp:o.max,gone:false}:null})
  }
  return spawns
}

export function setAbsent(g,z,spawn,down){
  if(spawn.down===down)return
  const {o,kind,mob}=spawn
  // A pilot can pay to clear a stump and put their camp in that spot.
  // Public regrowth must respect their private construction.
  if(!mob&&(g.s.changes[o.id]===CLEARED||!down&&harvestBlocked(g,z,o)))return
  spawn.down=down
  if(mob){
    sightings.delete(o)
    if(down)o.gone=true
    else{
      // Preserve object identity and ordering for server-replayed pointer targets.
      for(const key of Object.keys(o))delete o[key]
      Object.assign(o,spawn.base)
    }
    if(o.warning)o.warning.life=0
  }else{
    o.kind=down&&kind==='tree'?'stump':kind
    o.gone=down&&kind!=='tree'
    if(o.hardness)o.cuts=0
    delete g.s.chops[o.id]
    z.regrowing?.delete(o)
    invalidateStreets(z)
  }
}

// Only one pilot is pursued at a time. Show that attack to the others,
// without running another copy of the AI or spawning duplicate projectiles.
export function observe(o,t,action){
  if(!action){
    if(o.observing){
      sightings.delete(o)
      o.observing=false
      o.aim=null
      o.state=o.pose=''
      o.ready=t+.2
      o.lift=0
    }
    return
  }
  o.observing=true
  o.facing=action.facing
  o.pose=action.pose
  o.state=action.state
  o.aim=action.aim
  const remaining=Number.isFinite(action.remaining)?Math.max(0,action.remaining):0
  o.until=t+remaining
  // Observers skip steer(), which normally sets the rush duration. Retain
  // a valid frame even when an older packet lacks the phase length.
  const duration=Number.isFinite(action.duration)&&action.duration>0?action.duration:Math.max(.01,remaining)
  if(o.state==='rush')o.duration=duration
  if(o.state==='windup')o.windup=o.until-duration
}

// Only the renderer reads the delayed position. Keep the real object at
// the latest simulation coordinates for attacks, targeting and checkpoints.
export function observedPosition(o,now){
  const sample=sightings.get(o)
  if(!sample?.move||now>=sample.move.end||o.x!==sample.x||o.y!==sample.y)return o
  return peerPosition(sample,now)
}
function trackObserver(o,now){
  const prev=sightings.get(o)
  const sample={x:o.x,y:o.y,at:now}
  sightings.set(o,sample)
  // Never drag a warning across the ground or glide through a teleport.
  if(!prev||now-prev.at>=500||o.state==='windup')return
  if(prev.x===o.x&&prev.y===o.y){
    sample.move=prev.move
    return
  }
  const from=peerPosition(prev,now)
  const dx=from.x-o.x,dy=from.y-o.y
  if(Math.hypot(dx,dy)>=64||Math.hypot(prev.x-o.x,prev.y-o.y)>=64)return
  const ms=Math.max(50,Math.min(180,now-prev.at))
  sample.move={dx,dy,end:now+ms,ms}
}

// Public state never enters a campaign upload. Predict a local depletion,
// then use a complete set of depleted IDs when the server revision changes.
export function surfaceReplica(clock=()=>performance.now()){
  let last,active
  // A sync follows the last submitted input batch on the ordered socket.
  // Compare it to that point in the simulation, not to the later frame
  // being drawn when it arrives. Key by spawn so a new zone or a rebuilt
  // Game cannot inherit the previous predictions.
  function checkpoint(g){
    const sent=new Map()
    for(const s of population(g).values()){
      if(s.down)sent.set(s,{down:true})
      else if(s.mob){
        const {hp,x,y}=s.o
        sent.set(s,{hp,x,y})
      }
    }
    return {zone:g.zone,sent}
  }
  function apply(g,z,packet,baseline){
    if(!packet||packet.area!==areaKey(g,z))return
    setWorldBoss(g,packet.invasion)
    const sent=baseline?.zone===z?baseline.sent:null
    const spawns=population(g,z)
    const down=new Set(packet.down),now=clock()
    for(const [id,s] of spawns){
      // Only a snapshot covering a local kill/harvest can overturn it.
      if(sent&&s.down&&!sent.get(s)?.down)continue
      setAbsent(g,z,s,down.has(id))
    }
    for(const [id,hp,x,y,action] of packet.foes){
      const entry=spawns.get(id)
      if(!entry?.mob||entry.down)continue
      const o=entry.o,prior=sent?.get(entry)
      if(hp!==prior?.hp){
        if(hp<o.hp)o.hit=.15
        o.hp=hp
      }
      // Observed enemies run their AI on another seat. Always take their
      // movement, including the first frame after a change of target.
      const predicted=!action&&!o.observing&&prior&&!prior.down&&Math.hypot(prior.x-x,prior.y-y)<=1.5
      observe(o,g.time,action)
      if(!predicted&&Math.hypot(o.x-x,o.y-y)>1.5){o.x=x;o.y=y}
      if(action)trackObserver(o,now)
    }
    g.starfall=packet.starfall
  }
  const hooks={
    enter(g){
      for(const {mob,o} of population(g).values())if(mob)sightings.delete(o)
      g.starfall=false
      apply(g,g.zone,last)
    },
    retire(g,o){
      const spawn=population(g).get(o.id)
      if(spawn?.o!==o)return false
      setAbsent(g,g.zone,spawn,true)
      return true
    }
  }
  function attach(g,area=last){
    if(!g||active===g)return
    active=g
    last=area
    g.living=hooks
    hooks.enter(g)
  }
  return {attach,checkpoint,receive(g,packet,baseline){
    attach(g)
    if(packet){last=packet;apply(g,g.zone,packet,baseline)}
  }}
}

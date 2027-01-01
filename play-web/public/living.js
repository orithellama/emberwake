import {releaseFoe} from './pursuit.js'
// Only the open map and ordinary caves are public. Story encounters, farms,
// placed objects and personal vaults belong to their original save.
import {monsters,resources,zoneKey} from './world.js'
import {CLEARED} from './build.js'
import {harvestBlocked} from './respawn.js'
import {invalidateStreets} from './town.js'
import {peerPosition} from './peer-motion.js'
import {eventSite,eventSpawn} from './world-event.js'

export const areaKey=(g,z=g.zone)=>[g.s.seed,g.s.frontier??'home',z.key].join(':')
// Visible tiles in every direction, including corners.
// Derive this from the packet's origin, since the player may already have
// moved by the time it arrives. Never generate terrain just to subscribe.
export function nearbyAreas(area,radius=1){
  const [seed,planet,r,i,j,inside]=area.split(':')
  const cells=new Set()
  if(!inside)for(let dx=-radius;dx<=radius;dx++)for(let dy=-radius;dy<=radius;dy++){
    if(!dx&&!dy)continue
    const key=zoneKey(r,Number(i)+dx,Number(j)+dy)
    cells.add([seed,planet,key].join(':'))
  }
  return cells
}
const indexed=new WeakMap()
const byObject=new WeakMap()
const sightings=new WeakMap()
export function setWorldBoss(g,wave,z=g.zone){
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
    if(o.roam||!o.id||o.story||o.placed||o.incident||o.bed||o.raid||o.guardPost||o.nightborn||
       o.ambush!=null||o.wildDanger||o.retinue||o.boss||o.profile||o.champion||o.native?.lair)continue
    // Settlement rebuilds shallow-copy the zone, including existing stumps.
    const known=byObject.get(o)
    if(known){spawns.set(o.id,known);continue}
    const timed=Number.isFinite(g.s.changes[o.id]?.returnAt)
    if(o.gone&&!timed)continue
    const kind=timed&&o.kind==='stump'?'tree':o.kind
    const mob=monsters.includes(kind)
    if(!mob&&!resources.includes(kind))continue
    // Retire legacy personal timers once, never reinstate a permanent clearing.
    if(timed){
      if(z===g.zone)delete g.s.changes[o.id]
      z.regrowing?.delete(o)
      o.kind=kind;o.gone=false
      if(o.hardness)o.cuts=0
    }
    const spawn={o,kind,mob,down:false,base:mob?{...o,hp:o.max,gone:false}:null}
    spawns.set(o.id,spawn)
    byObject.set(o,spawn)
  }
  return spawns
}

export const sharedSpawn=(g,o)=>population(g,o.roam?.origin).get(o.id)?.o===o

// Render-only previews may be generated on one machine alone. Commit any
// personal save cleanup only when both simulations enter the tile.
export function activateSpawns(g){
  for(const [id,spawn] of population(g)){
    if(Number.isFinite(g.s.changes[id]?.returnAt))delete g.s.changes[id]
    if(spawn.down&&!spawn.mob)delete g.s.chops[id]
  }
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
      if(o.roam)releaseFoe(g,o)
      // Preserve object identity and ordering for server-replayed pointer targets.
      for(const key of Object.keys(o))delete o[key]
      Object.assign(o,spawn.base)
    }
    if(o.warning)o.warning.life=0
  }else{
    o.kind=down&&kind==='tree'?'stump':kind
    o.gone=down&&kind!=='tree'
    if(o.hardness)o.cuts=0
    if(z===g.zone)delete g.s.chops[o.id]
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
      delete o.patrol
      o.aim=null
      o.state=o.pose=''
      o.ready=t+.2
      o.lift=0
    }
    return
  }
  o.observing=true
  o.patrol=action.patrol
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
  // Keep small records for nearby terrain, independent of Game's zone cache.
  // An input can be in flight while its original zone is evicted and rebuilt.
  const records=new Map(),prepared=new WeakSet(),depleted=new Map()
  let active,retired=0
  function record(area){
    let row=records.get(area)
    if(row)records.delete(area)
    else row={down:new Set(depleted.get(area)),predicted:new Map(),foes:[]}
    if(records.size>=100)records.delete(records.keys().next().value)
    records.set(area,row)
    return row
  }
  function remember(area,state,baseline,starfall){
    const row=record(area)
    row.down=new Set(state?.down??depleted.get(area))
    row.foes=state?.foes||[]
    row.invasion=state?.invasion
    row.starfall=!!starfall
    for(const [id,stamp] of row.predicted){
      if(stamp>(baseline?.retired??Infinity))row.down.add(id)
      else row.predicted.delete(id)
    }
  }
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
    for(const o of g.pursuers||[]){
      const spawn=population(g,o.roam.origin).get(o.id)
      if(spawn)sent.set(spawn,{hp:o.hp,x:o.x-o.roam.dx,y:o.y-o.roam.dy})
    }
    return {zone:g.zone,sent,retired}
  }
  function apply(g,z,packet,baseline,primary=false){
    if(!packet)return
    if(primary||z!==g.zone)setWorldBoss(g,packet.invasion,z)
    const sent=baseline?.zone===g.zone?baseline.sent:null
    const spawns=population(g,z)
    const now=clock()
    for(const [id,s] of spawns)setAbsent(g,z,s,packet.down.has(id))
    // A delayed preview may cover the zone we have since walked into.
    // Never let it steer an active battle or change the player's event.
    if(z===g.zone&&!primary)return
    if(z===g.zone)g.starfall=packet.starfall
    for(const [id,hp,x,y,action,guarded=0] of packet.foes){
      const entry=spawns.get(id)
      if(!entry?.mob||entry.down)continue
      const o=entry.o,prior=sent?.get(entry)
      o.guarded=guarded
      if(z!==g.zone&&!o.roam){
        o.hp=hp;o.x=x;o.y=y
        observe(o,g.time,action)
        continue
      }
      if(hp!==prior?.hp){
        if(hp<o.hp)o.hit=.15
        o.hp=hp
      }
      // Observed enemies run their AI on another seat. Always take their
      // movement, including the first frame after a change of target.
      const predicted=!action&&!o.observing&&prior&&!prior.down&&Math.hypot(prior.x-x,prior.y-y)<=1.5
      observe(o,g.time,action)
      const u=x+(o.roam?.dx||0),v=y+(o.roam?.dy||0)
      if(!predicted&&Math.hypot(o.x-u,o.y-v)>1.5){o.x=u;o.y=v}
      if(action)trackObserver(o,now)
    }
  }
  function preview(g,z){
    if(prepared.has(z))return
    prepared.add(z)
    const key=areaKey(g,z)
    if(records.has(key)||depleted.has(key))apply(g,z,record(key))
  }
  let center,neighbors
  function update(g,packet,baseline){
    const {area,nearby}=packet
    // The whole public world shares one sparse set of absent spawns. It
    // outlives the movement cache so a remote teleport is correct on frame 1.
    const changes=packet.depleted
    if(changes){
      if(changes.full)depleted.clear()
      for(const [key,ids] of Object.entries(changes.areas)){
        if(ids.length)depleted.set(key,ids)
        else depleted.delete(key)
      }
      // A distant death or regrowth invalidates an old position as well.
      for(const key of [...records.keys()]){
        if(changes.full||Object.hasOwn(changes.areas,key))remember(key,null,baseline,packet.starfall)
      }
    }
    if(nearby){
      if(center!==area){
        center=area
        neighbors=nearbyAreas(area,2)
      }
      for(const key of neighbors)if(nearby[key]||records.has(key))remember(key,nearby[key],baseline,packet.starfall)
    }
    remember(area,packet,baseline,packet.starfall)
    for(const z of g.zones.values()){
      const key=areaKey(g,z)
      if(key!==area&&!(nearby&&neighbors.has(key))&&
         !(changes&&(changes.full||Object.hasOwn(changes.areas,key))))continue
      prepared.add(z)
      apply(g,z,record(key),baseline,key===area)
    }
  }
  const hooks={
    shared:sharedSpawn,preview,locate:population,
    visiting(g,key,x,y,reach){
      return records.get(areaKey(g,{key}))?.foes.some(([,hp,u,v])=>hp>0&&Math.hypot(x-u,y-v)<=reach)
    },
    enter(g){
      activateSpawns(g)
      for(const {mob,o} of population(g).values())if(mob)sightings.delete(o)
      // Existing objects already contain the latest prediction. Replaying
      // the last network packet here would undo a recent harvest or hit.
      g.starfall=!!records.get(areaKey(g))?.starfall
    },
    retire(g,o){
      const z=o.roam?.origin||g.zone
      const spawn=population(g,z).get(o.id)
      if(spawn?.o!==o)return false
      const row=record(areaKey(g,z))
      row.down.add(o.id)
      row.predicted.set(o.id,++retired)
      setAbsent(g,z,spawn,true)
      return true
    }
  }
  function attach(g,packet){
    if(!g||active===g)return
    active=g
    if(packet===null){records.clear();depleted.clear()}
    g.living=hooks
    if(packet)update(g,packet)
    else for(const z of g.zones.values()){
      prepared.add(z)
      apply(g,z,record(areaKey(g,z)),undefined,z===g.zone)
    }
    hooks.enter(g)
  }
  return {attach,checkpoint,receive(g,packet,baseline){
    attach(g)
    if(packet)update(g,packet,baseline)
  }}
}

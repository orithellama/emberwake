import {monsters,resources,distance} from './world.js'
import {occupiedBase} from './obstacles.js'
import {onStreet,footprint} from './art/footprints.js'
import {invalidateStreets} from './town.js'
import {harvestSeconds} from './regrowth.js'

export const huntDelay=300
const cohorts=new WeakMap()
const respawns=o=>monsters.includes(o.kind)&&!o.boss&&!o.champion&&!o.incident&&!o.nightborn&&
  o.ambush==null&&!o.guardPost&&!o.story&&!o.native?.lair

// Only depleted nodes need ticking. Keep their original object, including
// its coordinates, species and biome. Estate rebuilds shallow-copy the zone.
export function trackHarvest(s,z,o){
  const past=s.changes[o.id]
  // Old saves stored a permanent harvest as 1. Start a timer on first visit.
  const deadline=s.huntTime+harvestSeconds(s,o)
  if(!past||past===1)s.changes[o.id]={returnAt:deadline}
  else if(!Number.isFinite(past.returnAt))return
  // Cap old long waits once without restarting a partially elapsed timer.
  else if(past.returnAt>deadline)past.returnAt=deadline
  z.regrowing??=new Set()
  z.regrowing.add(o)
}
export function harvestBlocked(game,z,o){
  return z===game.zone&&distance(game.s,o)<13||o.kind==='stump'&&o.gone||occupiedBase(z,o.x,o.y,0,o)||
    z.estateSize&&onStreet(z,o.x,o.y,footprint(o))
}
function regrow(game,z){
  const {s}=game
  for(const o of z.regrowing){
    const due=s.changes[o.id]?.returnAt
    if(!Number.isFinite(due)){z.regrowing.delete(o);continue}
    if(due>s.huntTime)continue
    // A player, camp or new village may occupy the old harvest site.
    if(harvestBlocked(game,z,o))continue
    if(o.kind==='stump')o.kind='tree'
    o.gone=false
    if(o.hardness)o.cuts=0
    delete o.shake
    delete o.chopSide
    delete s.chops[o.id]
    delete s.changes[o.id]
    z.regrowing.delete(o)
    invalidateStreets(z)
  }
}

// Keep the original spawn positions and stats, even when an enemy follows
// the player across a tile boundary. Only timestamps need to go in a save.
export function prepareHunt(game,z){
  if(z.inside==='dungeon'||z.depth||z.shop||z.cabin||z.moon)return
  const spawns=[]
  for(const o of z.objects){
    if(o.guildOre&&o.gone)trackHarvest(game.s,z,o)
    if(!respawns(o))continue
    const past=game.s.changes[o.id]
    if(o.gone&&!past)continue
    if(past===1)game.s.changes[o.id]={returnAt:game.s.huntTime+huntDelay}
    if(past)o.gone=true
    spawns.push({...o,gone:false})
  }
  if(spawns.length)cohorts.set(z,spawns)
}
export function retire(game,o,options){
  if(game.living?.retire(game,o,options))return
  if(resources.includes(o.kind)){
    trackHarvest(game.s,game.zone,o)
    invalidateStreets(game.zone)
  }else if(game.zone.inside!=='dungeon'&&!game.zone.depth&&respawns(o)){
    game.s.changes[o.id]={returnAt:game.s.huntTime+huntDelay}
  }else game.mark(o)
}
export function refreshHunt(game,dt=0){
  const {s,zone:z}=game
  s.huntTime+=dt
  if(dt&&Math.floor(s.huntTime)===Math.floor(s.huntTime-dt))return
  for(const area of game.zones.values())if(area.regrowing?.size)regrow(game,area)
  for(const spawn of cohorts.get(z)||[]){
    const due=s.changes[spawn.id]?.returnAt
    if(!Number.isFinite(due)||s.huntTime<due||distance(spawn,s)<55||occupiedBase(z,spawn.x,spawn.y,4))continue
    const old=z.objects.findIndex(o=>o.id===spawn.id)
    if(old>=0)z.objects[old]={...spawn}
    else z.objects.push({...spawn})
    delete s.changes[spawn.id]
    game.fx.push({x:spawn.x,y:spawn.y-8,nova:15,color:'#91f7d8',life:.45,ttl:.45})
  }
}

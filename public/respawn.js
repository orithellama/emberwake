import {monsters,distance} from './world.js'
import {occupiedBase} from './obstacles.js'

export const huntDelay=300
const cohorts=new WeakMap()
const respawns=o=>o.guildOre||monsters.includes(o.kind)&&!o.boss&&!o.champion&&!o.incident&&!o.nightborn&&
  !o.guardPost&&!o.story&&!o.native?.lair

// Keep the original spawn positions and stats, even when an enemy follows
// the player across a tile boundary. Only timestamps need to go in a save.
export function prepareHunt(game,z){
  if(z.inside==='dungeon'||z.depth||z.shop||z.cabin||z.moon)return
  const spawns=[]
  for(const o of z.objects){
    if(!respawns(o))continue
    const past=game.s.changes[o.id]
    if(o.gone&&!past)continue
    if(past===1)game.s.changes[o.id]={returnAt:game.s.huntTime+huntDelay}
    if(past)o.gone=true
    spawns.push(o.guildOre?{...o,gone:false,cuts:0}:{...o,gone:false})
  }
  if(spawns.length)cohorts.set(z,spawns)
}
export function retire(game,o){
  if(game.zone.inside!=='dungeon'&&!game.zone.depth&&respawns(o)){
    game.s.changes[o.id]={returnAt:game.s.huntTime+huntDelay}
  }else game.mark(o)
}
export function refreshHunt(game,dt=0){
  const {s,zone:z}=game
  s.huntTime+=dt
  if(dt&&Math.floor(s.huntTime)===Math.floor(s.huntTime-dt))return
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

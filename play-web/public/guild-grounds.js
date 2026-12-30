import {recordHarvest} from './harvests.js'
import {landscape,terrainBlock,onRoute} from './art/continents.js'
import {random,solid,distance} from './world.js'
import {occupiedBase} from './obstacles.js'
import {placeLoot} from './pack.js'
import {guildAction,guildSites} from './guild.js'
import {fieldLedger} from './lodge.js'
import {retire} from './respawn.js'

// The coach must fit past the whole ore sprite, even on a tight turn.
function cutsRoad(z,x,y){
  for(let dx=-24;dx<=24;dx+=12){
    for(let dy=-18;dy<=12;dy+=10)if(onRoute(z,x+dx,y+dy))return true
  }
  return false
}

// Place the three training grounds on their own random stream. The existing
// map, save IDs, roads, crops and generated encounters keep their positions.
export function guildGrounds(s,z){
  if(z.inside||z.r!==0||Number.isInteger(s.frontier))return
  const site=Object.keys(guildSites).find(k=>k!=='harbor'&&guildSites[k][0]===z.i&&guildSites[k][1]===z.j)
  if(!site)return
  const herd=site==='pasture',rng=random(z.seed^0x164a1)
  let index=0
  for(let t=0;t<1000&&index<6;t++){
    // Keep seams on the far side of each cut, away from the central
    // settlement lots. Keep depleted nodes in the spacing check on reload.
    // Crowded layouts can use a wider area outside the initial cluster.
    const edge=t>=700&&z.continent
    const x=Math.round(site==='copper'&&t<350?-48-rng()*124:(rng()-.5)*(edge?490:z.continent?418:340))
    const y=Math.round(site==='iron'&&t<350?40+rng()*112:(rng()-.5)*(edge?370:236))
    if(Math.abs(x)<28&&Math.abs(y)<31)continue
    if(z.objects.some(o=>o.kind!=='pickup'&&distance(o,{x,y})<34+(solid[o.kind]||6)))continue
    if(z.continent&&(terrainBlock(z,x,y)||['water','wood','dirt','stone'].includes(landscape(z,x,y))))continue
    if(occupiedBase(z,x,y,18)||!herd&&cutsRoad(z,x,y))continue
    const id=z.key+'@guild'+index
    const o={id,x,y,v:index%3,gone:!!s.changes[id]}
    if(herd)Object.assign(o,{kind:'cow',homeX:x,homeY:y,hp:36,max:36,phase:index})
    else Object.assign(o,{kind:'ore',guildOre:site,hardness:3,cuts:Math.max(0,Math.min(2,Number(s.chops[id])||0))})
    z.objects.push(o)
    index++
  }
}

export function harvestSeam(game,o,bonus=0){
  const {s}=game,id=o.guildOre+'Ore'
  if(!o.guildOre||o.gone)return
  s.workshop[id]++
  recordHarvest(s,id)
  o.gone=true
  retire(game,o)
  game.pop(o,'+1 '+game.itemName(id))
  game.xp(12+bonus+(game.starfall?4:0),'ore')
  game.train('engineering',6)
  guildAction(game,'mine',o.guildOre)
  fieldLedger(game,'harvest',{type:'ore',id})
  game.sound('mine')
  game.emit('save')
}

export function harvestCow(game,enemy){
  retire(game,enemy)
  enemy.gone=true
  game.fx.push({defeat:'cow',x:enemy.x,y:enemy.y,v:enemy.v,dir:enemy.facing||0,life:.55,ttl:.55})
  placeLoot(game,'cowhide',1,enemy)
  game.train('hunting',8)
  game.xp(6,'combat')
  guildAction(game,'cow')
  game.sound('defeat')
  game.emit('save')
}

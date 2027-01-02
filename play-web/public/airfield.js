import {insidePlanet} from './planet-bounds.js'
import {W,H,isThreat,distance} from './world.js'
import {terrainBlock,landscape} from './art/continents.js'
import {walkable} from './art/terrain.js'
import {occupiedBase} from './obstacles.js'
import {driveLock,routeLock} from './kingdoms.js'
import {worlds} from './lore.js'

export const ready=s=>!!s.gear.warp&&!driveLock(s)&&s.fleet.includes(s.shipIndex)
export const reachable=(s,r)=>ready(s)&&Number.isInteger(r)&&!!worlds[r]&&!routeLock(s,r)&&(!r||!!s.progress[r-1].boss)
export const fieldShip=o=>!o.gone&&o.kind==='ship'&&!o.encounter
export function pad(s){
  const p=s.parking
  if(p?.r===s.r&&Number.isInteger(p.i)&&Number.isInteger(p.j)&&Math.abs(p.i)<1e7&&Math.abs(p.j)<1e7&&
    Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<W/2-30&&Math.abs(p.y)<H/2-30&&
    (!s.continent||insidePlanet(s.seed,s.r,s.frontier,p.i*W+p.x,p.j*H+p.y+24)))return p
  return {r:s.r,i:0,j:0,x:-94,y:-62}
}
export function besideShip(game){
  return !game.s.inside&&game.zone.objects.some(o=>fieldShip(o)&&distance(game.s,o)<58)
}
export function launchIssue(game){
  if(driveLock(game.s))return driveLock(game.s)
  if(!ready(game.s))return 'Repair the warp drive first.'
  if(game.s.inside&&!game.zone.cabin)return 'Step outside before taking off.'
  if(!game.zone.cabin&&!besideShip(game)&&!game.s.upgrades.core)return 'Go to your ship. The Ship marker on the world map shows where you parked.'
  if(!game.canRest())return 'Move clear of combat before taking off.'
  return ''
}

// Only the active ship moves. Shipwrecks are independent quest locations.
export function placeShip(s,z){
  if(z.inside||z.r!==s.r)return
  const p=pad(s)
  const docked=z.i===p.i&&z.j===p.j
  const ship=z.objects.find(fieldShip)
  if(ship){
    if(!docked)z.objects.splice(z.objects.indexOf(ship),1)
    else Object.assign(ship,{x:p.x,y:p.y})
  }else if(docked)z.objects.push({kind:'ship',v:s.r,x:p.x,y:p.y,id:z.key+'@berth'})
}
export function park(game,p){
  const {s}=game
  if(s.continent&&!insidePlanet(s.seed,s.r,s.frontier,p.i*W+p.x,p.j*H+p.y+24))return false
  s.parking={r:s.r,i:p.i,j:p.j,x:p.x,y:p.y}
  for(const z of game.zones.values())placeShip(s,z)
  game.jump(p.i,p.j,p.x,p.y+24)
}
export function coordinate(x,y){
  const i=Math.floor(x/W+.5),j=Math.floor(y/H+.5)
  return {i,j,x:Math.round(x-i*W),y:Math.round(y-j*H)}
}
export function touchdown(game,x,y){
  const {s}=game
  if(s?.continent&&!insidePlanet(s.seed,s.r,s.frontier,x,y))return false
  const p=coordinate(x,y),z=game.at(p.i,p.j),berth=z.objects.find(fieldShip)
  if(Math.abs(p.x)>=W/2-32||Math.abs(p.y)>=H/2-36)return false
  const dry=(u,v)=>walkable(u,v,z.seed,'',z)&&!terrainBlock(z,u,v)&&
    (!z.continent||!['water','wood'].includes(landscape(z,u,v)))
  // Keep both the landing gear and a clear path out of the hatch on dry land.
  if(!dry(p.x,p.y)||!dry(p.x,p.y+24)||occupiedBase(z,p.x,p.y+24,5,berth))return false
  const same=berth&&distance(p,berth)<3
  if(!same){
    if(occupiedBase(z,p.x,p.y,22,berth))return false
    for(const dx of [-23,0,23])for(const dy of [-11,10])if(!dry(p.x+dx,p.y+dy))return false
  }
  return game.canRest(z,{x:p.x,y:p.y+24})&&!z.objects.some(o=>isThreat(o)&&distance(o,p)<70)
}

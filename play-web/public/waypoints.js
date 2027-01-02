import {insidePlanet} from './planet-bounds.js'
import {surfaceRecord} from './frontier.js'
import {pad} from './airfield.js'
import {W,H,zoneKey,areaAt,areaName,isThreat,distance,hash,region,generate} from './world.js'
import {announce} from './realms.js'
import {estateAnchor} from './homestead.js'
import {landscape} from './art/continents.js'
import {surfaceAt,walkable} from './art/terrain.js'
import {occupiedBase} from './obstacles.js'
import {driveLock,routeLock} from './kingdoms.js'
import {worlds} from './lore.js'
import {lairAt,lairState} from './lairs.js'

export const teleportDelay=24*60*1000
export const secondsLeft=(s,now=Date.now())=>Math.max(0,Math.ceil((s.teleportReadyAt-now)/1000))
const validIndex=n=>Number.isInteger(n)&&Math.abs(n)<=1e7
const validTile=p=>p&&Number.isInteger(p.r)&&worlds[p.r]&&validIndex(p.i)&&validIndex(p.j)
const reachableTile=(s,p)=>!s.continent||insidePlanet(s.seed,p.r,s.frontier,p.i*W+(p.x??0),p.j*H+(p.y??0))
const validPoint=p=>validTile(p)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=W/2&&Math.abs(p.y)<=H/2
const sameTile=(a,b)=>a.r===b.r&&a.i===b.i&&a.j===b.j
const key=p=>zoneKey(p.r,p.i,p.j)
const cleanName=name=>typeof name==='string'?name.trim().replace(/\s+/g,' ').slice(0,32):''

// Only the generated map determines where a public stone exists. Keep
// geometry separate from a character's lit flags and personal bookmarks.
const geometry=new Map()
function stonePosition(s,z){
  if(z.type==='harbor')return {x:0,y:-42}
  if(!['city','haven','village','outpost','waystone'].includes(z.type))return null
  const id=s.seed+':'+(s.frontier??'-')+':'+z.key
  if(!geometry.has(id)){
    const zone=generate(s.seed,z.r,z.i,z.j,'',true,landscape,undefined,s.frontier)
    const stone=zone.objects.find(o=>o.waystone)
    if(geometry.size>=512)geometry.delete(geometry.keys().next().value)
    geometry.set(id,stone?{x:stone.x,y:stone.y+14}:null)
  }
  return geometry.get(id)
}
function placeName(s,z){
  if(z.type==='harbor'&&Number.isInteger(s.frontier)&&s.planetName)return s.planetName
  return s.realms?.[z.r]?.sites.find(t=>t.i===z.i&&t.j===z.j)?.name||areaName(z)
}
export function publicStone(s,p){
  if(!s.continent||!validTile(p)||!reachableTile(s,p)||Number.isInteger(s.frontier)&&p.r!==s.r)return null
  const {r,i,j}=p,z=region(s.seed,r,i,j,s.frontier),at=stonePosition(s,z)
  return at?{r,i,j,...at,name:placeName(s,z)}:null
}
function currentStone(s,p){
  const home=estateAnchor(s,p.r)
  return home&&sameTile(home,p)?home:publicStone(s,p)
}
function synchronizeStones(s){
  const live={},retired=worlds.map(()=>0)
  for(const [id,p] of Object.entries(s.waystones)){
    if(!validPoint(p)||id!==key(p)||Number.isInteger(s.frontier)&&p.r!==s.r)continue
    const anchor=currentStone(s,p)
    if(anchor)live[id]=anchor
    // A discontinued stone retains the visit and any custom bookmark,
    // without providing a teleport to now-empty ground.
    else{
      s.seen[id]=true
      retired[p.r]++
    }
  }
  for(const [r,n] of retired.entries())if(n){
    const a=s.realms[r]
    announce(a,a.beat,n+(n===1?' waystone has':' waystones have')+' closed. Your visits and bookmarks remain. Open Map → Teleports to find current stops.')
  }
  s.waystones=live
}
export function initWaypoints(s){
  if(s.continent)synchronizeStones(s)
  const now=Date.now()
  s.teleportReadyAt=Number.isSafeInteger(s.teleportReadyAt)?Math.max(0,Math.min(now+teleportDelay,s.teleportReadyAt)):0
  const saved=Array.isArray(s.waypoints)?s.waypoints:[]
  s.waypoints=saved.filter(p=>validPoint(p)&&cleanName(p.name)&&discovered(s,p))
    .map(({r,i,j,x,y,name})=>({r,i,j,x,y,name:cleanName(name)}))
}

// Revealed quest markers and neighboring terrain are not visits.
export function discovered(s,p){
  if(!validTile(p)||!reachableTile(s,p))return false
  const stone=s.waystones[key(p)]
  return s.seen[key(p)]===true||!!(validPoint(stone)&&sameTile(stone,p))
}
function unlocked(s,r){
  return r===s.r||!Number.isInteger(s.frontier)&&!!(!driveLock(s)&&!routeLock(s,r)&&s.gear.warp&&(r===0||s.progress[r-1]?.boss))
}
export function location(s,{r,i,j}){
  const z=s.continent?region(s.seed,r,i,j,s.frontier):
    {r,i,j,type:areaAt(s.seed,r,i,j,false),worldSeed:s.seed,seed:hash(s.seed,r,i,j,30)}
  const {type}=z,site=s.continent&&lairAt(z),town=s.estates?.[r]
  const name=!town?.pending&&town?.i===i&&town.j===j?town.name:site&&lairState(s,site)!=='Settled'?site.name:placeName(s,z)
  return {r,i,j,type,name}
}
export function exploredPlaces(s){
  const places=[]
  for(const id of new Set([...Object.keys(s.seen),...Object.keys(s.waystones)])){
    if(!id.endsWith(':'))continue
    const [r,i,j]=id.split(':').map(Number)
    if(id!==zoneKey(r,i,j)||!discovered(s,{r,i,j})||!unlocked(s,r))continue
    places.push(location(s,{r,i,j}))
  }
  return places.reverse()
}
function destination(s,p){
  if(!discovered(s,p)||!unlocked(s,p.r))return null
  if('x' in p||'y' in p)return validPoint(p)?p:null
  const stone=s.waystones[key(p)]
  if(validPoint(stone)&&sameTile(stone,p))return stone
  return {r:p.r,i:p.i,j:p.j,x:0,y:p.i||p.j?0:-42}
}

export function savePoint(game,name,target=game.s){
  const {s}=game
  const p=target===s?(s.inside?null:s):destination(s,target)
  name=cleanName(name)
  if(!name||!validPoint(p)||!discovered(s,p))return false
  const existing=s.waypoints.find(o=>sameTile(p,o)&&distance(p,o)<1)
  if(existing)existing.name=name
  else s.waypoints.unshift({r:p.r,i:p.i,j:p.j,x:p.x,y:p.y,name})
  game.emit('save')
  return true
}
export function editPoint(game,point,name){
  const {waypoints}=game.s,index=waypoints.indexOf(point)
  if(index<0)return false
  if(name===null)waypoints.splice(index,1)
  else if(cleanName(name))point.name=cleanName(name)
  else return false
  game.emit('save')
  return true
}

// A bookmark can record any visited point. The only precise arrivals are
// the ship's hatch and the protected landing harbor. Elsewhere even a
// saved point must use the lit stone on its tile.
function anchor(s,p){
  const ship=pad(s)
  if(sameTile(ship,p)&&p.x===ship.x&&p.y===ship.y+24)return p
  const stone=s.waystones[key(p)]
  if(!validPoint(stone)||!sameTile(stone,p))return null
  if(!s.continent)return stone
  const current=currentStone(s,p)
  if(!current)return null
  return p.i||p.j?current:p
}
export const unlit='No lit waystone here'
export function travelBlock(game,target){
  const {s}=game
  if(s.inside||s.flight||s.inOrbit)return 'Step outside to teleport'
  if(game.cd>0||!game.canRest())return 'Leave combat to teleport'
  const saved=destination(s,target)
  if(!saved)return 'Explore this region first'
  const p=anchor(s,saved)
  if(!p)return unlit
  if(sameTile(s,p)&&distance(s,p)<2)return 'Already here'
  return ''
}

// Map choices carry tile IDs only. The server chooses the title, planet
// and safe ground from the actual visited surface, including parked ones.
export function revivalSurface(s,p){
  if(!validTile(p)||!Number.isInteger(p.surface)||p.surface< -1)return
  const data=surfaceRecord(s,p.surface)
  if(!data||p.surface!==-1&&p.r!==data.r)return
  if(data.seen?.[key(p)]===true&&reachableTile({...data,frontier:p.surface<0?undefined:p.surface},p))return data
}
export function setRevival(game,{r,i,j},surface=game.s.frontier??-1){
  const {s}=game,p={surface,r,i,j},data=revivalSurface(s,p)
  if(!data||s.inOrbit||s.flight||game.fallen||s.hp<=0)return false
  const view={...data,frontier:surface<0?undefined:surface}
  const name=location(view,p).name+' · '+(view.planetName||worlds[r].name)
  s.revival={...p,name}
  game.emit('save')
  game.emit('toast','Respawn set · '+name)
  return true
}
export function revivalHere(s,p,surface=s.frontier??-1){
  return s.revival?.surface===surface&&sameTile(s.revival,p)
}
export function revivalOptions(s){
  const list=[]
  for(const surface of new Set([s.frontier??-1,-1,...Object.keys(s.surfaces||{}).map(Number)])){
    const data=surfaceRecord(s,surface)
    if(!data)continue
    const view={...data,frontier:surface<0?undefined:surface}
    for(const id of Object.keys(data.seen).reverse()){
      if(!id.endsWith(':'))continue
      const [r,i,j]=id.split(':').map(Number),p={r,i,j,surface}
      if(key(p)===id&&revivalSurface(s,p))list.push({...p,name:location(view,p).name,world:view.planetName||worlds[r].name})
    }
  }
  return list
}
export function revivalLanding(game,p){
  const a=currentStone(game.s,p)
  return landing(game,{r:p.r,i:p.i,j:p.j,x:a?.x??0,y:a?.y??(p.i||p.j?0:-42)})
}
export function landing(game,p){
  const {s}=game,origin=s.r
  if(!reachableTile(s,p))return
  // Build the destination with its own active events and quest state. Do
  // not enter it, change the save or spend the cooldown until a spot fits.
  let z
  try{s.r=p.r;z=game.at(p.i,p.j)}finally{s.r=origin}
  const foes=z.objects.filter(isThreat)
  const safe=(x,y)=>Math.abs(x)<W/2-5&&Math.abs(y)<H/2-5&&walkable(x,y,z.seed,'',z)&&
    surfaceAt(x,y,z.seed,z.r,'',z.type==='harbor',z)!=='water'&&!occupiedBase(z,x,y,5)&&
    !foes.some(o=>Math.hypot(x-o.x,y-o.y)<40)
  if(safe(p.x,p.y))return p
  // Saved ground may have flooded or acquired a building since the visit.
  for(let radius=5;radius<=W;radius+=5){
    for(let d=-radius;d<radius;d+=5){
      for(const [dx,dy] of [[d,-radius],[radius,d],[-d,radius],[-radius,-d]]){
        const x=p.x+dx,y=p.y+dy
        if(safe(x,y))return {x,y}
      }
    }
  }
}
export function teleport(game,target,now=Date.now()){
  const {s}=game,error=travelBlock(game,target)
  if(error||secondsLeft(s,now)){
    game.emit('toast',error||'Teleport is recharging')
    return false
  }
  const point=landing(game,anchor(s,destination(s,target)))
  if(!point){game.emit('toast','No safe landing nearby');return false}
  s.teleportReadyAt=now+teleportDelay
  game.sound('warp')
  game.jump(target.i,target.j,point.x,point.y,'',target.r)
  return true
}

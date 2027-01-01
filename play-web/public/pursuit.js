import {wards} from './districts.js'
import {W,H,distance,isThreat,zoneKey,areaAt,enemyInset} from './world.js'
import {hitsBase} from './obstacles.js'
import {walkable} from './art/terrain.js'

export function pursuitSight(game,e,p={}){
  const {s,time}=game,anger=e.alert>time
  // A long kite eventually makes a creature walk back to its territory.
  // Distance is measured from its spawn, never from a streaming boundary.
  if(!e.nightborn&&mobile(e)){
    const away=Math.hypot(e.x-e.homeX,e.y-e.homeY)
    if(away>510)e.returning=true
    if(e.returning){
      if(away>335)return 0
      delete e.returning
    }
  }
  if(s.adventure?.stealth&&!anger&&!e.nightborn){
    const rear=(e.lookX??(e.facing===3?-1:1))*(s.x-e.x)+(e.lookY||0)*(s.y-e.y)<-.15*distance(s,e)
    return rear?11:35
  }
  if(game.zone.type==='harbor'&&!e.pursuit)return 56
  return anger?Math.max(198,p.sight||0):p.sight??(e.kind==='wraith'?133:113)
}

// Scripted encounters and keepers stay in their own arenas.
export function mobile(e){
  return isThreat(e)&&!e.boss&&!e.champion&&!e.profile&&!e.worldBoss&&!e.native?.lair&&
    !e.raider?.leader&&!e.raid&&!e.retinue&&!e.guardPost&&e.ambush==null&&!e.wildDanger&&!e.story&&!e.incident
}

export function enemyStep(game,e,x,y,flies){
  const {zone:z,s}=game
  const i=Math.floor((x+W/2)/W),j=Math.floor((y+H/2)/H)
  if((i||j)&&(!z.continent||z.inside||!mobile(e)))return false
  const cell=i||j?game.at(s.i+i,s.j+j):z
  const u=x-i*W,v=y-j*H
  if(!walkable(u,v,cell.seed,cell.inside,cell))return false
  if(!flies&&hitsBase(cell,e.x-i*W,e.y-j*H,u,v,false,1))return false
  e.x=x;e.y=y
  return true
}

// Keep the same object (including incoming shots, aim and cooldowns) and
// its original spawn slot. Only its coordinate frame changes. The home
// reference is runtime-only, never part of a save or network message.
function translate(e,x,y){
  e.x+=x;e.y+=y
  if(e.homeX!=null)e.homeX+=x
  if(e.homeY!=null)e.homeY+=y
}

export function projectFoe(g,origin,e){
  if(!mobile(e)||e.roam||origin===g.zone||e.nightborn)return
  const index=origin.objects.indexOf(e)
  if(index<0)return
  const dx=(origin.i-g.s.i)*W,dy=(origin.j-g.s.j)*H
  const slot={gone:true,kind:'vacant'}
  origin.objects[index]=slot
  Object.defineProperty(e,'roam',{value:{origin,slot,dx,dy},configurable:true})
  translate(e,dx,dy)
  e.pursuit=true
  g.zone.objects.push(e)
  g.pursuers??=new Set()
  g.pursuers.add(e)
  g.living?.acquire?.(g,origin,e)
  return e
}

export function releaseFoe(g,e){
  const {origin,slot,dx,dy}=e.roam
  const index=g.zone.objects.indexOf(e)
  if(index>=0)g.zone.objects.splice(index,1)
  translate(e,-dx,-dy)
  const home=origin.objects.indexOf(slot)
  if(home>=0)origin.objects[home]=e
  else origin.objects.push(e)
  if(Math.abs(e.x)>=W/2||Math.abs(e.y)>=H/2)origin.wanderers=true
  delete e.roam
  delete e.pursuit
  g.pursuers.delete(e)
}

export function releasePursuers(g){
  for(const e of g.pursuers||[])releaseFoe(g,e)
  g.scanAt=0
}

// Cache addresses, never live enemies. Empty streets in the next district
// don't need all their residents, buildings and terrain generated per pilot.
const scans=new WeakMap()
function neighbors(g){
  const {zone,s}=g
  let cells=scans.get(zone)
  if(cells)return cells
  cells=[]
  for(let di=-2;di<=2;di++)for(let dj=-2;dj<=2;dj++){
    if(!di&&!dj)continue
    const i=s.i+di,j=s.j+dj,key=zoneKey(s.r,i,j)
    const area=[s.seed,s.frontier??'home',key].join(':')
    const wild=Math.abs(di)<=1&&Math.abs(dj)<=1&&!wards.includes(areaAt(s.seed,s.r,i,j,true,s.frontier))
    cells.push({i,j,key,area,dx:di*W,dy:dj*H,wild})
  }
  scans.set(zone,cells)
  return cells
}

// Probe only terrain that intersects the player's combat radius. Borrow a
// little beyond sight so that targeting, dodging and bolts work both ways.
export function advancePursuit(g,force=false){
  const {s,time}=g
  if(!s.continent||s.inside||!force&&time<g.scanAt)return
  g.scanAt=time+.08
  for(const e of g.pursuers||[]){
    if(e.gone||distance(e,s)>285&&!e.burn&&e.state!=='rush'&&e.state!=='windup')releaseFoe(g,e)
  }
  const reach=218
  for(const {i,j,key,area,dx,dy,wild} of neighbors(g)){
    const x=s.x-dx,y=s.y-dy
    const u=Math.max(0,Math.abs(x)-W/2),v=Math.max(0,Math.abs(y)-H/2)
    const edge=u*u+v*v
    if(edge>(reach+685)**2)continue
    const cached=g.zones.get(key)
    // Fresh scatter keeps a margin. An already moving enemy, including
    // one from another pilot, can be anywhere inside the pursuit radius.
    const local=cached?edge<=reach*reach||cached.wanderers:wild&&edge<=(reach-enemyInset)**2
    if(!local&&!g.living?.visiting?.(area,x,y,reach))continue
    const home=g.at(i,j)
    g.living?.locate?.(g,home)
    for(const e of home.objects){
      if(!mobile(e)||e.nightborn||Math.hypot(x-e.x,y-e.y)>reach)continue
      projectFoe(g,home,e)
    }
  }
}

import {firePower} from './climate.js'
import {occupiedBase} from './obstacles.js'
import {W,H,hash,solid,distance} from './world.js'
import {wards} from './districts.js'
import {walkable} from './art/terrain.js'
import {nightDemonAttack,crawlerAttack,hellBeastAttack} from './enemies.js'

export const nightRules=Object.freeze({
  dusk:18*60, hunt:20*60, dawn:5*60, sunrise:6*60,
  shelter:72, campGlow:68, reach:185, grace:12, interval:14, limit:3, hellBeastOdds:1000
})
const rules=nightRules
const clamp=n=>Math.min(1,Math.max(0,n))
const daylight={phase:0,darkness:0,fire:0,distance:Infinity,lights:[],safe:true,hunt:false}
export function hunterStats(profile,realm,level=1,blood=false){
  const above=Math.max(0,level-1)
  return {...profile,skin:profile,
    hp:profile.hp+profile.realmHP*realm+profile.levelHP*above+(blood?16:0),
    damage:profile.damage+Math.round(profile.levelHit*above),
    pace:profile.pace+Math.min(15,above)}
}
export const crawlerHP=(realm,level)=>hunterStats(crawlerAttack,realm,level).hp

// Roll once per successful placement using inputs shared with the host.
// Crawlers keep their scheduled slots.
export function hellBeastSpawn(s,count){
  return hash(s.seed,s.frontier??-1,s.r,s.i,s.j,Math.floor(s.minutes),s.kills,count,5941)%rules.hellBeastOdds===0
}

// A correction restores the original level even if the courier has since
// levelled up. Profiles stay local and restore never rolls a second spawn.
export function nightHunter(s,{crawler,hellBeast,blood,huntLevel=s.level}){
  const native=hunterStats(crawler?crawlerAttack:hellBeast?hellBeastAttack:nightDemonAttack,s.r,huntLevel,blood)
  return {kind:'demon',nightborn:true,crawler,hellBeast,native,blood,huntLevel,v:s.r,hp:native.hp,max:native.hp}
}

// Count from sunset, rather than midnight, so a blood moon cannot change
// halfway through the same watch. The first is on the fourth evening.
export function bloodMoon(s){
  const m=s.minutes%1440
  return !s.inside&&(m>=rules.hunt||m<rules.dawn)&&Math.floor((s.minutes-rules.dusk)/1440)%4===3
}

export function generatorPoint(s){
  const e=s.adventure?.generator
  if(!e||s.r!==e.r||s.inside!==e.inside)return null
  if(s.inside&&(e.i!==s.i||e.j!==s.j))return null
  const x=e.x-s.x+(e.i-s.i)*W,y=e.y-s.y+(e.j-s.j)*H
  return {x,y,d:Math.hypot(x,y)}
}

export function fireDistance(game,lights){
  const {s,zone}=game
  // Use world coordinates so a fire continues to work across a streaming edge.
  const reach=lights?rules.reach:rules.shelter
  let nearest=Infinity
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
    if((di||dj)&&(s.inside||!s.continent||Math.abs(di*W-s.x)>W/2+reach||Math.abs(dj*H-s.y)>H/2+reach))continue
    const z=di||dj?game.at(s.i+di,s.j+dj):zone
    for(const o of z.objects){
      if(o.kind!=='fire'||o.gone)continue
      const x=o.x+di*W-s.x,y=o.y+dj*H-s.y
      if(lights)lights.push({x,y,power:firePower(s,o,z)})
      nearest=Math.min(nearest,Math.hypot(x,y))
    }
  }
  return nearest
}

export function nightState(game){
  const {s,zone}=game
  const m=s.frontier===9||s.frontier===12||s.frontier===14?0:s.minutes%1440
  if(s.inside||m>=rules.sunrise&&m<rules.dusk)return daylight
  const phase=m>=rules.dusk?clamp((m-rules.dusk)/(rules.hunt-rules.dusk)):
    clamp((rules.sunrise-m)/(rules.sunrise-rules.dawn))
  const hunt=m>=rules.hunt||m<rules.dawn
  const town=zone.type==='harbor'||wards.includes(zone.type)||zone.estateName
  const lights=[]
  let nearest=fireDistance(game,lights)
  const generator=generatorPoint(s)
  if(generator&&generator.d<440){
    lights.push(generator)
    nearest=Math.min(nearest,generator.d)
  }
  const fire=clamp((rules.reach-nearest)/(rules.reach-rules.shelter))
  const carried=s.adventure?.light==='lantern'?.4:s.adventure?.torch>0?.23:0
  const blood=bloodMoon(s)
  return {phase,darkness:phase*(.30+(town?.20:.70)*(1-fire)*(1-carried)),fire,distance:nearest,lights,
    safe:!hunt||!!town||nearest<=rules.shelter,hunt,blood}
}

function summon(game){
  const {s,zone:z,time}=game
  const phase=hash(s.seed,s.r,s.i,s.j,Math.floor(s.minutes),s.kills)%628/100
  for(let i=0;i<24;i++){
    const a=phase+i*2.4,radius=106+(i%4)*9
    const x=Math.round(s.x+Math.cos(a)*radius),y=Math.round(s.y+Math.sin(a)*radius)
    if(!walkable(x,y,z.seed,'',z)||Math.abs(x)>W/2-12||Math.abs(y)>H/2-12)continue
    if(occupiedBase(z,x,y,8)||z.objects.some(o=>!o.gone&&distance(o,{x,y})<(o.kind==='fire'?rules.shelter:(solid[o.kind]||5)+8)))continue
    const blood=bloodMoon(s)
    // Count successful spawns, so killing the first hunters doesn't stop
    // a crawler from appearing. It occupies a regular slot in the pack.
    const crawler=++game.huntCount%(blood?2:3)===0&&!z.objects.some(o=>o.crawler&&!o.gone)
    const hellBeast=!crawler&&hellBeastSpawn(s,game.huntCount)
    const hunter=nightHunter(s,{crawler,hellBeast,blood})
    z.objects.push({...hunter,x,y,homeX:x,homeY:y,phase,
      id:z.key+'@night'+time+'-'+game.huntCount,alert:time+10,ready:time+1})
    game.fx.push({x,y:y-10,nova:hellBeast?64:41,color:hellBeast||crawler?hunter.native.color:'#b978ff',ttl:.72,life:.72})
    game.sound('staff')
    game.emit('toast',hellBeast?'Hell Beast  ·  Sidestep, then slip between the rings':
      crawler?'Night crawler  ·  Dodge the marked ground':blood?'Blood moon hunter  ·  Find shelter':'Night demon  ·  Sidestep, then leave the ring')
    return true
  }
  return false
}

export function updateNight(game,dt){
  const n=nightState(game)
  if(n.safe&&!game.exposed)return
  // Towns prevent new spawns but a pursuer can follow you through the gate.
  // Firelight, interiors and dawn always cancel even a committed attack.
  const chase=n.hunt&&n.distance>rules.shelter
  let alive=0
  for(const z of game.zones.values()){
    // Hunters disappear in the light and when left behind. They never become
    // permanent save flags or accumulate in unloaded terrain.
    for(let i=z.objects.length-1;i>=0;i--){
      const o=z.objects[i]
      if(!o.nightborn)continue
      if(z===game.zone&&!o.gone&&(!n.safe||chase&&o.pursuit)){alive++;continue}
      if(z===game.zone&&!o.gone)game.fx.push({x:o.x,y:o.y-9,nova:30,color:'#ffca78',ttl:.43,life:.43})
      z.objects.splice(i,1)
    }
  }
  if(n.safe){
    if(alive)return
    game.exposed=0
    game.nextHunt=rules.grace
    return
  }
  if(!game.exposed){
    game.huntCount=0
    game.nextHunt=n.blood?8:rules.grace
    game.emit('toast',n.blood?'Blood moon  ·  Hunters gather faster':'Darkness gathers  ·  Light a fire with 2 wood')
  }
  game.exposed=(game.exposed||0)+dt
  if(alive<(n.blood?5:rules.limit)&&game.exposed>=game.nextHunt)
    game.nextHunt=game.exposed+(summon(game)?n.blood?9:rules.interval:1)
}

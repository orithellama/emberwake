import {W,H,hash,solid,distance} from './world.js'
import {wards} from './districts.js'
import {walkable} from './art/terrain.js'

export const nightRules=Object.freeze({
  dusk:18*60, hunt:20*60, dawn:5*60, sunrise:6*60,
  shelter:72, reach:185, grace:12, interval:14, limit:3
})
const rules=nightRules
const clamp=n=>Math.min(1,Math.max(0,n))
const daylight={darkness:0,fire:0,distance:Infinity,lights:[],safe:true,hunt:false}

export function nightState(game){
  const {s,zone}=game
  const m=s.minutes%1440
  if(s.inside||m>=rules.sunrise&&m<rules.dusk)return daylight
  const phase=m>=rules.dusk?clamp((m-rules.dusk)/(rules.hunt-rules.dusk)):
    clamp((rules.sunrise-m)/(rules.sunrise-rules.dawn))
  const hunt=m>=rules.hunt||m<rules.dawn
  const town=zone.type==='harbor'||wards.includes(zone.type)||zone.estateName
  // Use world coordinates so a fire continues to work across a streaming edge.
  const lights=[]
  let nearest=Infinity
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
    if((di||dj)&&(!s.continent||Math.abs(di*W-s.x)>W/2+rules.reach||Math.abs(dj*H-s.y)>H/2+rules.reach))continue
    const z=di||dj?game.at(s.i+di,s.j+dj):zone
    for(const o of z.objects){
      if(o.kind!=='fire'||o.gone)continue
      const x=o.x+di*W-s.x,y=o.y+dj*H-s.y
      lights.push({x,y})
      nearest=Math.min(nearest,Math.hypot(x,y))
    }
  }
  const fire=clamp((rules.reach-nearest)/(rules.reach-rules.shelter))
  return {darkness:phase*(.30+(town?.20:.70)*(1-fire)),fire,distance:nearest,lights,
    safe:!hunt||!!town||nearest<=rules.shelter,hunt}
}

function summon(game){
  const {s,zone:z,time}=game
  const phase=hash(s.seed,s.r,s.i,s.j,Math.floor(s.minutes),s.kills)%628/100
  for(let i=0;i<24;i++){
    const a=phase+i*2.4,radius=106+(i%4)*9
    const x=Math.round(s.x+Math.cos(a)*radius),y=Math.round(s.y+Math.sin(a)*radius)
    if(!walkable(x,y,z.seed,'',z)||Math.abs(x)>W/2-12||Math.abs(y)>H/2-12)continue
    if(z.objects.some(o=>!o.gone&&distance(o,{x,y})<(o.kind==='fire'?rules.shelter:(solid[o.kind]||5)+8)))continue
    const hp=46+s.r*11
    z.objects.push({kind:'demon',nightborn:true,x,y,v:s.r,hp,max:hp,homeX:x,homeY:y,phase,
      id:z.key+'@night'+time,alert:time+10,ready:time+1})
    game.fx.push({x,y:y-10,nova:41,color:'#b978ff',ttl:.72,life:.72})
    game.sound('staff')
    game.emit('toast','Night demon  ·  Seek firelight')
    return true
  }
  return false
}

export function updateNight(game,dt){
  const n=nightState(game)
  if(n.safe&&!game.exposed)return
  let alive=0
  for(const z of game.zones.values()){
    // Hunters disappear in the light and when left behind. They never become
    // permanent save flags or accumulate in unloaded terrain.
    for(let i=z.objects.length-1;i>=0;i--){
      const o=z.objects[i]
      if(!o.nightborn)continue
      if(!n.safe&&z===game.zone&&!o.gone){alive++;continue}
      if(z===game.zone&&!o.gone)game.fx.push({x:o.x,y:o.y-9,nova:30,color:'#ffca78',ttl:.43,life:.43})
      z.objects.splice(i,1)
    }
  }
  if(n.safe){
    game.exposed=0
    game.nextHunt=rules.grace
    return
  }
  if(!game.exposed){
    game.nextHunt=rules.grace
    game.emit('toast','Darkness gathers  ·  Light a fire with 2 wood')
  }
  game.exposed=(game.exposed||0)+dt
  if(alive<rules.limit&&game.exposed>=game.nextHunt)
    game.nextHunt=game.exposed+(summon(game)?rules.interval:1)
}

import {wards} from './districts.js'
import {occupiedBase} from './obstacles.js'
import {riverDepth,terrainBlock} from './art/continents.js'

// This mark comes from the online world. Neither local clock time in the
// story nor a camp rest can consume its one real hour.
export const marked=s=>s.skullUntil>0&&s.skullUntil>Date.now()
export const watchDamage=s=>24+3*s.level
export const refugeRadius=54
const range=36
const warning=1.15
export function bankRefuge(s,z){
  if(z.shop==='bank'||s.inside==='room-bank')return true
  return !s.inside&&z.objects.some(o=>o.kind==='bank'&&!o.gone&&Math.hypot(s.x-o.x,s.y-o.y)<=refugeRadius)
}

// Sentries stand on opposite sides of the square. They are part of the
// town watch, like the guards in the online village, never farmable mobs.
function posts(z){
  const [u,v]=z.plaza??[0,0]
  const guards=[]
  for(const sign of [-1,1]){
    for(const [a,b] of [[73,17],[54,33],[85,0],[40,14],[64,-14],[102,23],[31,51],[20,12]]){
      const x=u+sign*a,y=v+b
      if(occupiedBase(z,x,y,6)||terrainBlock(z,x,y)||riverDepth(z,x,y))continue
      guards.push({kind:'watch',x,y})
      break
    }
  }
  return guards
}
export function enterWatch(game,respawn=false){
  const {s,zone:z,time}=game
  const previous=game.cityWatch
  game.cityWatch=null
  if(!marked(s)||s.inside||z.inside||z.moon||!(wards.includes(z.type)||z.type==='harbor'))return
  const guards=posts(z)
  if(!guards.length)return
  const grace=respawn?10:5
  const ready=respawn||!previous?time+grace:Math.max(time+.4,previous.ready)
  game.cityWatch={guards,ready,aim:null,safe:bankRefuge(s,z)}
}
export function tickWatch(game){
  const {s,time,zone:z}=game
  if(!marked(s)){
    game.cityWatch=null
    return false
  }
  // An online sync can deliver the skull after the area was generated.
  if(!game.cityWatch)enterWatch(game)
  const watch=game.cityWatch
  if(!watch)return false
  watch.safe=bankRefuge(s,z)
  if(watch.safe){
    watch.aim=null
    watch.ready=Math.max(watch.ready,time+1)
    return false
  }
  if(watch.aim){
    const {guard,x,y,until}=watch.aim
    if(time<until)return false
    watch.aim=null
    watch.ready=time+1.05
    game.fx.push({x,y,nova:range,color:'#ff874c',life:.32,ttl:.32})
    game.sound('bow')
    if(Math.hypot(s.x-x,s.y-y)<=range)return game.takeHit(watchDamage(s),guard)
    return false
  }
  if(time<watch.ready)return false
  const dist=g=>Math.hypot(g.x-s.x,g.y-s.y)
  const guard=watch.guards.reduce((a,b)=>dist(a)<dist(b)?a:b)
  watch.aim={guard,x:s.x,y:s.y,radius:range,until:time+warning}
  game.sound('mine')
  return false
}

export function markLabel(game){
  const left=Math.ceil((game.s.skullUntil-Date.now())/1000)
  const clock=Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
  const watch=game.cityWatch
  const safe=bankRefuge(game.s,game.zone)
  const seconds=Math.ceil((watch?.ready-game.time)||0)
  const status=safe?'Bank · Safe':watch?.aim?'Dodge the guard shot!':
    seconds>1?'Guards attack in '+seconds+'s':watch?'Guards hostile':'City guards hostile'
  return 'Skull '+clock+' · '+status
}

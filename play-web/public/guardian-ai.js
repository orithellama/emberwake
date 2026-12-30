import {windUp,impact,threatened} from './bosses.js'
import {perfectRoll} from './counterplay.js'
import {walkable} from './art/terrain.js'
import {clearGallery} from './caverns.js'
import {hitsBase} from './obstacles.js'
import {moves} from './enemies.js'
import {W,H,distance} from './world.js'

const reinforcements={
  demon:{...moves.demon,wild:true,shape:'goblin',name:'Powder runner',id:'powder-runner',color:'#ffbb55',shade:'#7d4240'},
  reedstalker:{...moves.reedstalker,wild:true,shape:'spider',name:'Hatchling',id:'hatchling',color:'#dbf29a',shade:'#81428a'}
}
// Recreate the same two summon slots on a checkpoint without running the
// attack, awarding anything or looking for another spawn location.
export function reinforcement(boss,kind,id,x,y){
  if(!Object.hasOwn(reinforcements,kind)||![boss.id+'#cohort-1',boss.id+'#cohort1'].includes(id))return
  const hp=Math.ceil(Math.sqrt(boss.max)*2)
  return {id,kind,hp,max:hp,x,y,homeX:x,homeY:y,v:0,phase:0,retinue:boss.id,native:reinforcements[kind]}
}
function canMove(z,e,x,y){
  return Math.abs(x)<W/2-10&&Math.abs(y)<H/2-10&&walkable(x,y,z.seed,z.inside,z)&&
    !hitsBase(z,e.x,e.y,x,y,false,2)
}
export function summon(game,e,kind){
  const z=game.zone
  // Two reusable slots prevent farming and unbounded generation during
  // long fights. Only the captain's defeat writes a permanent save flag.
  for(const dir of [-1,1]){
    const id=e.id+'#cohort'+dir
    const slot=z.objects.find(o=>o.id===id)
    if(slot&&!slot.gone)continue
    for(let i=0;i<8;i++){
      const x=e.x+dir*48*Math.cos(i*.78),y=e.y+dir*48*Math.sin(i*.78)
      if(!canMove(z,e,x,y)||Math.hypot(x-game.s.x,y-game.s.y)<30)continue
      const minion=reinforcement(e,kind,id,x,y)
      minion.alert=game.time+4;minion.ready=game.time+.7
      if(slot)z.objects[z.objects.indexOf(slot)]=minion
      else z.objects.push(minion)
      game.fx.push({x,y,nova:22,color:e.profile.color,life:.5,ttl:.5})
      break
    }
  }
}

function steerGuard(game,e,to,stride){
  const dist=distance(e,to)||1
  const step=Math.min(stride,dist)/dist
  const x=e.x+(to.x-e.x)*step,y=e.y+(to.y-e.y)*step
  if(canMove(game.zone,e,x,y)){e.x=x;e.y=y;return true}
  return false
}

function current(game,e,fx,dt){
  const s=game.s
  if(game.dash>0||!fx.pull&&!fx.wind)return
  const d=Math.max(1,distance(s,e))
  const x=s.x+dt*(fx.wind?fx.wind*36:(e.x-s.x)*40/d)
  const y=s.y+dt*(fx.pull?(e.y-s.y)*40/d:0)
  // Wind cannot carry the player across an area seam.
  if(Math.abs(x)<W/2-5&&Math.abs(y)<H/2-5)game.move(x,y,true)
}
function resolve(game,e,fx,hit){
  const t=game.time
  if(fx.summon)summon(game,e,fx.summon)
  if(fx.heal){
    const amount=Math.min(e.max-e.hp,Math.ceil(e.max*.025))
    e.hp+=amount
    if(amount)game.pop(e,'+'+amount,'#83f7a2')
  }
  if(fx.hazard){
    e.pool={zones:fx.zones,x:e.x,y:e.y,ttl:fx.hazard,life:fx.hazard,hot:true,damage:Math.ceil(fx.damage*.42)}
    game.fx.push(e.pool)
  }
  if(fx.charge){
    e.charge={...fx.destination,until:t+.35}
  }
  if(fx.flight)e.lift=0
  if(fx.breakTime||fx.charge&&!hit||fx.guard&&!fx.counter){
    e.exposed=t+(fx.breakTime||1.28)
    e.nextWave=Math.max(e.nextWave,e.exposed+.2)
  }
  if(fx.guard&&fx.counter)fx.damage=Math.ceil(fx.damage*1.45)
  for(const o of fx.zones){
    game.fx.push({x:o.x,y:o.y,nova:o.r||30,color:e.profile?.color||'#ff9544',life:.36,ttl:.36})
  }
  if(!hit)return false
  const hp=game.s.hp
  const fallen=game.takeHit(fx.damage,e)
  if(fx.jam&&!fallen&&game.s.hp<hp){
    game.specialCD=Math.max(game.specialCD,4)
    game.pop(game.s,'Special jammed','#e4aaef')
  }
  return fallen
}

// Bosses have no passive contact hit. Even a dagger user can move in
// during recovery. Every attack snapshots the target before the warning.
export function tickGuardian(game,e,dt){
  const {time:t,s,zone:z}=game
  const dist=distance(s,e)
  const visible=!z.cavern||clearGallery(z.cavern,e.x,e.y,s.x,s.y)
  if(e.pool?.life>0&&threatened(e.pool.zones,s)&&game.takeHit(e.pool.damage,e))return true
  if(e.charge){
    const d=distance(e,e.charge)
    if(t>e.charge.until||d<1||!steerGuard(game,e,e.charge,dt*530))e.charge=null
    else return false
  }
  if(e.warning){
    const fx=e.warning
    if(visible)current(game,e,fx,dt)
    if(fx.flight)e.lift=17*Math.sin(Math.PI*fx.life/fx.ttl)
    const hit=impact(game,e)
    if(!e.warning&&visible&&t<=e.nextWave)perfectRoll(game,e,fx)
    return !e.warning&&resolve(game,e,fx,hit&&visible)
  }
  if(dist>290||e.exposed>t)return false
  e.facing=s.x<e.x?3:1
  if(dist>28&&!(e.stunned>0)){
    const speed=(e.stage===3?51:35)*(e.chilledUntil>t?.65:1)
    steerGuard(game,e,s,speed*dt)
  }
  if(visible&&t>(e.nextWave??(e.nextWave=t+1.2)))windUp(game,e)
  return false
}

export function releaseGuard(game,e){
  if(e.pool)e.pool.life=0
  for(const follower of game.zone.objects)if(follower.retinue===e.id)follower.gone=true
}

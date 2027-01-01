import {charterLevel} from './charters.js'
import {wards} from './districts.js'
import {occupiedBase} from './obstacles.js'
import {mobile} from './pursuit.js'
import {retire} from './respawn.js'
import {streetRoute} from './town.js'
import {walkable} from './art/terrain.js'
import {W,H,distance} from './world.js'

const arrow={tool:'bow',art:{id:'bow'},speed:295,color:'#93ffd1'}
const draw=.3,range=142
const patrols=new WeakMap()
const protectedTown=({zone:z,s})=>!s.inside&&!z.inside&&!z.moon&&
  (z.type==='harbor'||wards.includes(z.type)||z.estateName&&charterLevel(s)>=3)

// A pursuit can still be on the far side of the seam. Only defend the
// streets themselves, and never let an observer run a second fight.
const intruder=o=>o.pursuit&&!o.observing&&mobile(o)&&o.hp>0&&
  o.x>=-W/2&&o.x<W/2&&o.y>=-H/2&&o.y<H/2&&
  o.kind!=='guardian'&&!o.elite&&!o.native?.veteran&&!o.hellBeast

// Approach from two separate streets on the town side of the breach.
// Keep guards out of the permanent object list and all player target lists.
function muster(game,enemy){
  const {zone:z,time}=game,guards=[]
  const inward=Math.atan2(-enemy.y,-enemy.x)
  for(const side of [-1,1]){
    for(let n=0;n<32;n++){
      const angle=inward+side*(.65+n*2.4),r=132-(n%4)*13
      const x=Math.round(enemy.x+Math.cos(angle)*r),y=Math.round(enemy.y+Math.sin(angle)*r)
      if(!walkable(x,y,z.seed,'',z)||occupiedBase(z,x,y,7)||guards.some(g=>distance(g,{x,y})<56))continue
      guards.push({kind:'reinforcement',x,y,post:{x,y},flankX:60*Math.cos(angle),flankY:60*Math.sin(angle),
        ready:time+(side<0?.48:1.12),draw:-Infinity,stride:0})
      break
    }
  }
  return {zone:z,guards}
}

function face(g,to){
  const x=to.x-g.x,y=to.y-g.y
  g.facing=Math.abs(x)>Math.abs(y)?x>0?1:3:y>0?0:2
}

function approach(game,guards,g,to,dt){
  if(g.goal!==to||game.time>=g.replan){
    g.goal=to
    const end=to===g.post?to:{x:to.x+g.flankX,y:to.y+g.flankY}
    g.route=streetRoute(game.zone,g,end)
    g.replan=game.time+.65
  }
  const next=g.route.at(-1)
  if(!next)return
  // Hold a clear firing position when both paths meet on a narrow street.
  if((to===g.post||distance(g,to)<=range)&&guards.some(o=>o!==g&&distance(next,o)<30))return
  face(g,next)
  const d=distance(g,next),step=Math.min(d,dt*72)
  g.walking=step>0
  g.stride+=step
  g.x+=(next.x-g.x)*step/(d||1)
  g.y+=(next.y-g.y)*step/(d||1)
  if(step===d)g.route.pop()
}

// Also used when a player lands the final hit after the guards dealt at
// least half of the damage. No loot, kill credit, assists or quest progress.
export function guardDefeat(game,e){
  if(e.gone)return
  if(!e.nightborn)retire(game,e,{guard:true})
  e.gone=true;e.hp=0
  game.fx.push({defeat:e.crawler?'crawler':e.kind,native:e.native,v:e.v,dir:e.facing||0,
    x:e.x,y:e.y,life:.55,ttl:.55})
  game.sound('defeat')
  if(game.s.changes[e.id])game.emit('save')
}

function advanceArrow(game,f,dt){
  const e=f.to
  if(!intruder(e)||!game.zone.objects.includes(e)){f.life=0;f.guardShot=null;return}
  const d=distance(f,e),step=dt*arrow.speed
  if(d>step){
    f.dx=(e.x-f.x)/d;f.dy=(e.y-f.y)/d
    f.x+=f.dx*step;f.y+=f.dy*step
    return
  }
  f.life=0;f.x=e.x;f.y=e.y
  const damage=Math.min(e.hp,Math.ceil(e.max/5),40)
  e.hp-=damage
  e.guarded=(e.guarded||0)+damage
  e.hit=.18
  game.pop(e,'−'+damage,arrow.color,true)
  game.fx.push({x:e.x,y:e.y-9,dx:f.dx,dy:f.dy,weapon:'bow',nova:10,color:arrow.color,life:.24,ttl:.24})
  if(!e.hp)guardDefeat(game,e)
}

export function tickTownDefense(game,dt){
  const {zone:z,time}=game
  if(!protectedTown(game)){patrols.delete(game);return}
  let patrol=patrols.get(game)
  if(patrol&&patrol.zone!==z){patrols.delete(game);patrol=null}
  if(patrol)for(const f of game.fx)if(f.guardShot&&f.life>0)advanceArrow(game,f,dt)
  const enemy=z.objects.find(intruder)
  if(!enemy&&!patrol)return
  if(!patrol){
    patrol=muster(game,enemy)
    patrols.set(game,patrol)
  }
  patrol.target=enemy
  if(enemy)patrol.dismiss=time+1.4
  else if(time>=patrol.dismiss){patrols.delete(game);return}
  for(const g of patrol.guards){
    g.walking=false
    if(!enemy){
      g.aim=null
      approach(game,patrol.guards,g,g.post,dt)
      continue
    }
    face(g,enemy)
    const d=distance(g,enemy)
    if(g.aim){
      if(g.aim!==enemy||d>range)g.aim=null
      else if(time>=g.draw+draw){
        g.aim=null
        g.ready=time+1
        game.fx.push({guardShot:arrow,to:enemy,x:g.x,y:g.y,dx:(enemy.x-g.x)/(d||1),
          dy:(enemy.y-g.y)/(d||1),life:1,ttl:1})
        game.sound('bow')
      }
    }else if(time>=g.ready&&d<=range){
      g.aim=enemy
      g.draw=time
    }else if(d>76&&time>=g.draw+2*draw)approach(game,patrol.guards,g,enemy,dt)
  }
}

export function townGuards(game){
  const patrol=patrols.get(game)
  return patrol?.zone===game.zone?patrol.guards:[]
}

// Send a small visual sample with the target's action. Other pilots see
// the patrol in the same street without simulating the damage twice.
export function patrolFrame(game){
  const patrol=patrols.get(game),enemy=patrol?.target
  if(!enemy||enemy.gone||enemy.observing||game.zone!==patrol.zone)return
  const guards=patrol.guards.map(g=>[Math.round(g.x-enemy.x),Math.round(g.y-enemy.y),g.facing,
    g.walking?Math.round(g.stride):-1,Math.min(60,Math.round((game.time-g.draw)*100))])
  return {enemy,guards}
}

export function observedGuards(o,t){
  return o.patrol.map(([x,y,facing,stride,draw])=>({
    kind:'reinforcement',x,y,facing,walking:stride>=0,stride,draw:draw>=60?-Infinity:t-draw/100
  }))
}

export function guardSprite(art,g,t,r){
  const striking=!g.walking&&t<g.draw+2*draw
  const frame=striking?Math.min(11,Math.floor((t-g.draw)*6/draw)):g.walking?Math.floor(g.stride*12/32)%12:Math.floor(t*4)%12
  return art('hero',3,frame,g.facing,r,striking?'strike:bow':g.walking?'walk:bow':'idle:bow')
}

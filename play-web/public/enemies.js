import {hitsBase} from './obstacles.js'
import {clearGallery} from './caverns.js'
import {walkable} from './art/terrain.js'
import {distance,hash,monsters,W,H} from './world.js'
import {bloomEnemies} from './bloomreach-enemies.js'

// Target snapshots stay fixed after a warning, so a well-timed dodge works.
export const moves={
  slime:{attack:'Hop',damage:8,contact:5,delay:.29,speed:91,range:40,rest:.68},
  bat:{attack:'Double dive',damage:11,delay:.42,speed:182,range:94,rest:.91,flies:true,followUp:.5,pace:41},
  demon:{attack:'Rupture charge',damage:16,delay:.69,speed:216,range:114,rest:1.04,followUp:.65,aftershock:35,color:'#ff7040',pace:41},
  wraith:{attack:'Phantom fan',damage:13,delay:.66,range:120,rest:1.21,bolt:132,reach:184,spread:.36,flies:true,pace:38,color:'#c88aff'},
  ...bloomEnemies
}
export const crawlerAttack=Object.freeze({
  range:138,radius:34,damage:30,windup:1.1,minRest:2.4,maxRest:5.6
})
function move(game,e,x,y){
  const z=game.zone
  if(!walkable(x,y,z.seed,z.inside,z)){
    // Chasing a courier across a streaming edge can start outside this
    // window. Permit the pursuer to re-enter, but never move farther out.
    const excess=(a,b)=>Math.max(0,Math.abs(a)-W/2+1)+Math.max(0,Math.abs(b)-H/2+1)
    if(!z.continent||z.inside||excess(x,y)>=excess(e.x,e.y))return false
  }
  if(!(e.native||moves[e.kind])?.flies){
    if(hitsBase(z,e.x,e.y,x,y,false,1))return false
  }
  e.x=x;e.y=y
  return true
}

function windup(e,p,t,ux,uy,d,second=false){
  if(!d){ux=e.facing===3?-1:1;uy=0}
  e.lookX=ux;e.lookY=uy;e.facing=ux>0?1:3
  const a=e.aim={x:ux,y:uy,length:Math.min(p.range+8,d+(e.kind==='slime'?3:23)),second}
  // Wounded lair keepers close the gaps in the first pattern. Rotate
  // only when the new warning starts, never while the player dodges.
  const turn=second&&(p.rotate||p.lair&&e.hp<e.max/2)
  const alternate=e.swings%2===1
  if(second&&p.aftershock){
    a.length=0
    a.radius=p.aftershock
  }
  if(p.radius){
    a.length=e.kind==='sporecap'?0:d
    a.radius=p.radius
    // Keep satellite impacts relative to the attack origin, just like the
    // main circle. The renderer and hit test use this same snapshot.
    if((p.cross||alternate)&&p.flanks){
      const {offset,radius}=p.flanks
      const dx=turn?(ux-uy)*Math.SQRT1_2:ux,dy=turn?(ux+uy)*Math.SQRT1_2:uy
      a.flanks=[-offset,offset].map(k=>({x:ux*a.length-dy*k,y:uy*a.length+dx*k,radius}))
      if(p.cross){
        for(const k of [-offset,offset])a.flanks.push({x:ux*a.length+dx*k,y:uy*a.length+dy*k,radius})
      }
    }
  }
  if(p.overshoot)a.length=d+p.overshoot
  if(p.bolt){
    a.length=p.reach
    if(turn&&p.radial){
      const angle=Math.PI/p.radial,c=Math.cos(angle),s=Math.sin(angle)
      const x=ux*c-uy*s
      uy=uy*c+ux*s
      ux=x
    }
    a.rays=[{x:ux,y:uy}]
    const spread=second?p.followSpread:p.spread
    const count=spread?(alternate&&p.wideFan?2:1):0
    const angles=[]
    if(p.radial){
      for(let j=1;j<p.radial;j++)angles.push(j*Math.PI*2/p.radial)
    }else for(let j=1;j<=count;j++)angles.push(-j*spread,j*spread)
    for(const angle of angles){
      const c=Math.cos(angle),s=Math.sin(angle)
      a.rays.push({x:ux*c-uy*s,y:ux*s+uy*c})
    }
  }
  e.state=e.pose='windup';e.windup=t;e.until=t+(second?p.followUp:p.delay)
}

function recover(e,p,t){
  e.swings=(e.swings||0)+1
  e.state='wait';e.until=t+p.rest;e.pose='';e.recovery=t
}

function burst(game,e,p,x,y){
  const a=e.aim
  function circle(x,y,r){
    game.fx.push({x,y,nova:r,slam:true,color:p.color||'#76f9cc',ttl:.39,life:.39})
    return Math.hypot(game.s.x-x,game.s.y-y)<=r
  }
  let hit=circle(x,y,a.radius)
  if(a.flanks)for(const f of a.flanks)if(circle(e.x+f.x,e.y+f.y,f.radius))hit=true
  game.sound(e.kind==='sporecap'?'staff':'mine')
  return hit
}

function crawl(game,e,dt){
  const {s,time:t}=game,p=crawlerAttack
  e.alert=t+4
  if(e.state==='windup'){
    if(t<e.until)return false
    const a=e.aim,x=e.x+a.x*a.length,y=e.y+a.y*a.length
    // Roll once per slam, including misses. Frame rate cannot change the roll.
    e.swings=(e.swings||0)+1
    const roll=hash(s.seed,e.homeX,e.homeY,e.phase*100,e.swings,846)/4294967296
    e.state='wait';e.pose='rush';e.recovery=t
    e.ready=e.until=t+p.minRest+roll*(p.maxRest-p.minRest)
    game.fx.push({x,y,nova:a.radius,slam:true,color:'#ff7059',ttl:.32,life:.32})
    game.sound('mine')
    return Math.hypot(s.x-x,s.y-y)<=a.radius
  }
  if(e.state==='wait'){
    if(t<e.recovery+.24)return false
    e.pose=''
    if(t<e.recovery+.85)return false
    if(t>=e.until)e.state=''
  }
  const d=distance(e,s),ux=(s.x-e.x)/(d||1),uy=(s.y-e.y)/(d||1)
  e.lookX=ux;e.lookY=uy;e.facing=ux>0?1:3
  if(d<=p.range&&t>=(e.ready??0)){
    e.aim={x:ux,y:uy,length:d,radius:p.radius}
    e.state=e.pose='windup';e.windup=t;e.until=t+p.windup
    game.sound('bow')
  }else if(d>30){
    const step=dt*(39+2*s.r)*(e.blood?1.18:1)*(e.chilledUntil>t?.52:1)
    if(!move(game,e,e.x+ux*step,e.y+uy*step))move(game,e,e.x-uy*step,e.y+ux*step)
  }
  return false
}

// Cows can be hunted but never join a fight or attack a nearby courier.
export function graze(game,e,dt){
  const a=game.time*.64+e.phase
  const dx=e.homeX+18*Math.sin(a)-e.x,dy=e.homeY+14*Math.cos(a*1.3)-e.y
  const step=dt*10/Math.max(1,Math.hypot(dx,dy))
  e.facing=dx<0?3:1
  move(game,e,e.x+dx*step,e.y+dy*step)
}

// A pack spreads across both flanks on approach. Never enlist civilians,
// scripted encounters, or creatures currently facing a different rival.
function rally(game,e,radius){
  let side=1
  for(const o of game.zone.objects){
    if(o.gone||o===e||o.rival||o.kind==='cow'||o.profile||o.boss||o.champion||o.story||o.native?.lair)continue
    if(!!o.raider!==!!e.raider||o.raider?.site!==e.raider?.site)continue
    if(!monsters.includes(o.kind)||distance(e,o)>radius||e.native?.faction&&o.native?.faction!==e.native.faction)continue
    o.alert=Math.max(o.alert||0,game.time+2.6)
    o.flankUntil=game.time+1.6
    o.flankSide=side
    side*=-1
  }
}

export function steer(game,e,dt,playerDistance){
  if(e.crawler)return crawl(game,e,dt)
  const s=game.s,p=e.native||moves[e.kind],target=e.rival||s,t=game.time
  const d=e.rival?distance(e,target):playerDistance??distance(e,s)
  // A distant idle patrol walks about one pixel per update. Keep full
  // simulation for windups, chases and faction fights, even off screen.
  if(d>Math.max(240,(p.sight||0)+32)&&!e.rival&&!e.state&&!(e.alert>t)&&!(e.retreatUntil>t)){
    e.idleTime=(e.idleTime||0)+dt
    if(e.idleTime<.08)return false
    dt=e.idleTime
  }
  e.idleTime=0
  const toX=target.x-e.x,toY=target.y-e.y
  const ux=toX/(d||1),uy=toY/(d||1)
  const harbor=game.zone.type==='harbor',anger=e.alert>t
  const sneaking=s.adventure?.stealth&&!anger&&!e.nightborn
  const rear=(e.lookX??(e.facing===3?-1:1))*ux+(e.lookY||0)*uy<-.15
  const active=!!e.rival||d<(sneaking?(rear?11:35):harbor?56:anger?198:p.sight??(e.kind==='wraith'?133:113))
  // An unaware sentry looks along its patrol, rather than tracking a
  // hidden courier behind it. The same vector is used by backstabs.
  if(active&&e.state!=='windup'&&e.state!=='rush'){
    e.lookX=ux;e.lookY=uy;e.facing=toX>0?1:3
  }
  e.lift=0
  if(e.state==='windup'){
    e.pose='windup'
    if(t<e.until)return false
    const a=e.aim
    if(p.bolt){
      const speed=p.bolt*(game.gravity||1)**.2,ttl=p.reach/speed
      for(const ray of a.rays){
        game.fx.push({bolt:true,x:e.x,y:e.y-9,dx:ray.x,dy:ray.y,speed,ttl,life:ttl,caster:e,color:p.color,damage:p.damage})
      }
      // A wounded dragon tracks the dodge a third time. Each salvo is
      // telegraphed separately, including after a host correction.
      const third=p.family==='dragonZombie'&&e.hp<e.max/2&&a.second&&!a.third
      if(p.followUp&&(!a.second||third)&&d<=p.reach){
        windup(e,p,t,ux,uy,d,true)
        if(third)e.aim.third=true
      }else recover(e,p,t)
      game.sound(e.kind==='thornling'?'bow':'staff')
    }else if(p.pulse||a.second&&p.aftershock){
      const hit=burst(game,e,p,e.x+a.x*a.length,e.y+a.y*a.length)
      const third=p.lair&&p.tier===4&&e.hp<e.max/2&&a.second&&!a.third
      if(p.followUp&&(!a.second||third)&&d<=p.range){
        windup(e,p,t,ux,uy,d,true)
        e.aim.third=!!third
      }else recover(e,p,t)
      return hit
    }else{
      e.state='rush'
      e.duration=Math.max(.01,a.length/(p.speed+s.r*8))
      e.traveled=0
      e.until=t+e.duration
    }
    return false
  }
  if(e.state==='rush'){
    const k=1-Math.max(0,(e.until-t)/e.duration)
    e.pose='rush'
    // Finish on the marked landing, independent of the render rate.
    const step=e.aim.length==null?(p.speed+s.r*8)*dt:Math.max(0,e.aim.length*k-(e.traveled||0))
    const ok=move(game,e,e.x+e.aim.x*step,e.y+e.aim.y*step)
    e.traveled=(e.traveled||0)+step
    if(e.kind==='slime')e.lift=Math.sin(Math.PI*k)*11
    if(e.kind==='bat')e.lift=-Math.sin(Math.PI*k)*4
    if(e.kind==='reedstalker')e.lift=Math.sin(Math.PI*k)*21
    if(!ok||k>=1){
      // A clean dive can turn back. A charge blocked by cover ends
      // immediately, so dodging behind a trunk also cancels the slam.
      const next=distance(e,s)
      const third=p.lair&&p.tier===1&&e.hp<e.max/2&&e.aim.second&&!e.aim.third
      if(ok&&!harbor&&p.followUp&&(!e.aim.second||third)&&(p.aftershock||next<=p.range)){
        windup(e,p,t,(s.x-e.x)/(next||1),(s.y-e.y)/(next||1),next,true)
        if(third)e.aim.third=true
      }else recover(e,p,t)
      e.lift=0
      if(!ok&&e.kind==='tuskboar'){
        e.stunned=1.1;e.ready=t+p.rest
        game.sound('mine')
      }
      game.fx.push({dust:true,x:e.x,y:e.y,ttl:.26,life:.26})
      if(p.radius)return ok&&burst(game,e,p,e.x,e.y)
    }
    return ok&&!p.radius&&distance(s,e)<(p.hitRadius??(e.kind==='demon'?20:16))
  }
  if(e.state==='wait'&&t>=e.until)e.state=''
  if(active&&!anger&&!e.rival){
    e.alert=t+3.1
    e.ready=t+.15+e.phase*.06
    if(!harbor)rally(game,e,68)
  }
  if(active&&!harbor&&!e.rival&&e.hp<e.max){
    if(!e.called&&(e.elite?.name==='Warden'||e.raider?.leader&&e.hp<e.max*.65)){
      e.called=true
      rally(game,e,176)
      game.pop(e,'Rally!','#ffc564')
    }
    if((e.elite||e.native)&&!p.lair&&!e.story&&!e.champion&&!e.incident&&!e.fled&&e.hp<.3*e.max&&
      (!e.raider||p.family==='bandit'||p.family==='pirate')){
      e.fled=true
      e.retreatUntil=t+1.15
      rally(game,e,96)
    }
  }
  const retreat=e.retreatUntil>t&&!e.rival
  if(active&&!retreat&&e.state!=='wait'&&d<=p.range&&t>=(e.ready??0)&&(d>1||p.damage)){
    windup(e,p,t,ux,uy,d)
    return false
  }
  const pace=dt*(active?(p.pace??34)+s.r*2.7:11)*(e.blood?1.18:1)*(e.chilledUntil>t?.52:1)*(e.elite?.name==='Fleetfoot'?1.35:1)
  let dx=ux,dy=uy
  if(!active){
    const a=t*.66+e.phase
    dx=e.homeX-e.x+Math.cos(a)*21;dy=e.homeY-e.y+Math.sin(a*1.35)*13
    const n=Math.max(Math.hypot(dx,dy),1);dx/=n;dy/=n
    e.lookX=dx;e.lookY=dy;e.facing=dx<0?3:1
  }else if(retreat){
    dx=-ux;dy=-uy
    e.lookX=dx;e.lookY=dy;e.facing=dx<0?3:1
  }else if(e.state==='wait'){
    if(!e.rival&&(e.kind==='bat'||p.bolt)){
      const side=e.phase<3?-1:1,back=d<(e.kind==='bat'?48:69)?-.83:.14
      dx=ux*back-uy*side;dy=uy*back+ux*side
    }else{dx=dy=0}
  }else if(e.flankUntil>t&&!e.rival&&d>p.range){
    dx=ux*.8-uy*.6*e.flankSide
    dy=uy*.8+ux*.6*e.flankSide
  }
  if(dx||dy){
    if(!move(game,e,e.x+dx*pace,e.y+dy*pace))move(game,e,e.x-dy*pace,e.y+dx*pace)
  }
  return false
}

export function advanceBolts(game,dt){
  let hit=false
  for(const fx of game.fx){
    if(!fx.bolt||fx.life<=0)continue
    const step=dt*(fx.speed||105)
    // Ground crews fire physical volleys. Trees, wreckage and gravestones
    // provide cover, while flying dragons can breathe fire above them.
    if(fx.caster?.raider&&!fx.caster.native.flies&&
      hitsBase(game.zone,fx.x,fx.y+9,fx.x+fx.dx*step,fx.y+9+fx.dy*step,true,1)){
      fx.life=0
      continue
    }
    if(game.zone?.cavern&&!clearGallery(game.zone.cavern,fx.x,fx.y+9,fx.x+fx.dx*step,fx.y+9+fx.dy*step)){
      fx.life=0
      continue
    }
    fx.x+=fx.dx*step;fx.y+=fx.dy*step
    if(Math.hypot(fx.x-game.s.x,fx.y+9-game.s.y)<11){
      game.lastBolt=fx
      fx.life=0
      hit=true
    }else if(fx.caster?.native?.faction){
      for(const other of game.zone.objects){
        if(other.gone||!other.native?.faction||other.native.faction===fx.caster.native.faction)continue
        if(Math.hypot(fx.x-other.x,fx.y+9-other.y)>=11)continue
        fx.life=0
        other.hp-=fx.damage
        other.hit=.16
        game.pop(other,'−'+fx.damage,fx.color,true)
        if(other.hp<=0){
          // Persist the casualty without granting a bystander XP or loot.
          other.gone=true
          if(!game.living?.retire(game,other))game.mark(other)
          game.fx.push({defeat:other.kind,native:other.native,x:other.x,y:other.y,dir:other.facing,life:.55,ttl:.55})
        }
        break
      }
    }
  }
  return hit
}

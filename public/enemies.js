import {walkable} from './art/terrain.js'
import {distance,monsters,solid,W,H} from './world.js'

// Target snapshots stay fixed after a warning, so a well-timed dodge works.
const moves={
  slime:{delay:.29,speed:91,range:40,rest:.68},
  bat:{delay:.42,speed:163,range:94,rest:1.04},
  demon:{delay:.69,speed:192,range:114,rest:1.13},
  wraith:{delay:.66,speed:89,range:120,rest:1.48}
}
function move(game,e,x,y){
  const z=game.zone
  if(!walkable(x,y,z.seed,z.inside,z)){
    // Chasing a courier across a streaming edge can start outside this
    // window. Permit the pursuer to re-enter, but never move farther out.
    const excess=(a,b)=>Math.max(0,Math.abs(a)-W/2+1)+Math.max(0,Math.abs(b)-H/2+1)
    if(!z.continent||z.inside||excess(x,y)>=excess(e.x,e.y))return false
  }
  if(e.kind==='slime'||e.kind==='demon'){
    for(const o of z.objects){
      if(o.gone||!solid[o.kind])continue
      const d=(a,b)=>Math.hypot(a-o.x,1.55*(b-o.y))
      if(d(x,y)<solid[o.kind]+1&&d(x,y)<d(e.x,e.y))return false
    }
  }
  e.x=x;e.y=y
  return true
}

export function steer(game,e,dt){
  const s=game.s,p=moves[e.kind],d=distance(e,s),t=game.time
  const toX=s.x-e.x,toY=s.y-e.y
  const ux=toX/(d||1),uy=toY/(d||1)
  const harbor=game.zone.type==='harbor',anger=e.alert>t
  const sneaking=s.adventure?.stealth&&!anger&&!e.nightborn
  const rear=(e.lookX??(e.facing===3?-1:1))*ux+(e.lookY||0)*uy<-.15
  const active=d<(sneaking?(rear?11:35):harbor?56:anger?198:e.kind==='wraith'?133:113)
  // An unaware sentry looks along its patrol, rather than tracking a
  // hidden courier behind it. The same vector is used by backstabs.
  if(active){
    e.lookX=ux;e.lookY=uy;e.facing=toX>0?1:3
  }
  e.lift=0
  if(e.state==='windup'){
    e.pose='windup'
    if(t<e.until)return false
    const a=e.aim
    if(e.kind==='wraith'){
      game.fx.push({bolt:true,x:e.x,y:e.y-9,dx:a.x,dy:a.y,ttl:1.65,life:1.65,caster:e})
      e.state='wait';e.until=t+p.rest;e.pose='';e.recovery=t
      game.sound('staff')
    }else{
      e.state='rush'
      e.duration=a.length/(p.speed+s.r*8)
      e.until=t+e.duration
    }
    return false
  }
  if(e.state==='rush'){
    const k=1-Math.max(0,(e.until-t)/e.duration)
    e.pose='rush'
    const step=(p.speed+s.r*8)*dt
    const ok=move(game,e,e.x+e.aim.x*step,e.y+e.aim.y*step)
    if(e.kind==='slime')e.lift=Math.sin(Math.PI*k)*11
    if(e.kind==='bat')e.lift=-Math.sin(Math.PI*k)*4
    if(!ok||k>=1){
      e.state='wait';e.until=t+p.rest;e.pose='';e.recovery=t
      game.fx.push({dust:true,x:e.x,y:e.y,ttl:.26,life:.26})
    }
    return distance(s,e)<(e.kind==='demon'?20:16)
  }
  if(e.state==='wait'&&t>=e.until)e.state=''
  if(active&&!anger){
    e.alert=t+3.1
    e.ready=t+.15+e.phase*.06
    if(!harbor)for(const o of game.zone.objects){
      if(o.gone||o===e||!monsters.includes(o.kind)||distance(e,o)>68)continue
      o.alert=t+2.6
    }
  }
  if(active&&e.state!=='wait'&&d<=p.range&&t>=(e.ready??0)&&d>1){
    e.aim={x:ux,y:uy,length:Math.min(p.range+8,d+(e.kind==='slime'?3:23))}
    e.state='windup';e.until=t+p.delay;e.pose='windup';e.windup=t
    return false
  }
  const pace=dt*(active?34+s.r*2.7:11)*(e.blood?1.18:1)*(e.chilledUntil>t?.52:1)
  let dx=ux,dy=uy
  if(!active){
    const a=t*.66+e.phase
    dx=e.homeX-e.x+Math.cos(a)*21;dy=e.homeY-e.y+Math.sin(a*1.35)*13
    const n=Math.max(Math.hypot(dx,dy),1);dx/=n;dy/=n
    e.lookX=dx;e.lookY=dy;e.facing=dx<0?3:1
  }else if(e.state==='wait'){
    if(e.kind==='bat'||e.kind==='wraith'){
      const side=e.phase<3?-1:1,back=d<(e.kind==='bat'?48:69)?-.83:.14
      dx=ux*back-uy*side;dy=uy*back+ux*side
    }else{dx=dy=0}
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
    fx.x+=fx.dx*dt*105;fx.y+=fx.dy*dt*105
    if(Math.hypot(fx.x-game.s.x,fx.y+9-game.s.y)<11){
      game.lastBolt=fx
      fx.life=0
      hit=true
    }
  }
  return hit
}

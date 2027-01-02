import {disciplines} from './disciplines.js'
import {distance} from './world.js'

// Use the mainland's introductory reach, timing, projectile speed and spell cost.
const arts={sword:disciplines.sword[0],bow:disciplines.bow[0],gun:disciplines.gun[0],
  staff:disciplines.staff.find(a=>a.id==='air')}
const required={hunt:'sword',volley:'bow',pistol:'gun',air:'staff',ambush:'sword'}
const foe=(kind,x,y,hp)=>({kind,x,y,hp,max:hp})
const target=(x,y)=>foe('target',x,y,5)
const spar=()=>[foe('guardian',254,164,42)]
const encounters={
  hunt:s=>[s.bag.cowhide===1?foe('cow',559,278,20):foe('cow',510,294,20)],
  volley:()=>[target(226,160),target(260,148),target(294,160)],
  pistol:()=>[target(288,175)],
  dodge:spar,guard:spar,
  air:()=>[target(224,172)],
  ambush:()=>[foe('slime',120,210,20)],
  counter:()=>[foe('slime',78,182,20),foe('slime',136,224,20)],
  sentries:()=>[foe('bat',214,115,16),foe('bat',296,115,16),foe('guardian',255,104,42)]
}

function encounter(s,id){
  if(s.combat?.id===id)return s.combat
  return {id,objects:encounters[id](s),shots:[],cooldown:0,rest:0,windup:0}
}

// The focus marker and auto-aim share the same target, including while the
// guardian is shielded. Read-only previews need no combat state in the save.
export function combatField(s,id){
  if(!Object.hasOwn(encounters,id))return {objects:[],shots:[]}
  const c=encounter(s,id),objects=c.objects.filter(o=>o.hp>0)
  const active=objects.filter(o=>o.kind!=='guardian'||objects.length===1)
  const focus=active.sort((a,b)=>distance(s,a)-distance(s,b))[0]
  const field={objects,shots:c.shots,focus}
  if(c.windup>0){
    field.alert=id==='dodge'?'dodge':'guard'
    field.windup=c.windup
    field.focus=c.objects[c.attacker]
  }
  return field
}

function face(s,x,y){
  if(x||y)s.dir=Math.abs(x)>Math.abs(y)?x<0?3:1:y<0?2:0
}

function hit(c,o,damage){
  o.hp=Math.max(0,o.hp-damage)
  if(o.hp)return
  if(o===c.objects[c.attacker])c.windup=0
  if(c.objects.every(t=>!t.hp)&&o.kind!=='target')c.drop={x:o.x,y:o.y}
}

// Index targets instead of keeping object references so an in-flight shot
// survives a JSON round trip and keeps its original damage if weapons change.
function advanceShots(c,dt){
  c.shots=c.shots.filter(f=>{
    const to=c.objects[f.to],d=distance(f,to),step=dt*arts[f.kind].speed
    if(!to.hp)return false
    if(d<=step){
      hit(c,to,f.damage)
      return false
    }
    f.dx=(to.x-f.x)/d
    f.dy=(to.y-f.y)/d
    f.x+=f.dx*step
    f.y+=f.dy*step
    return true
  })
}

function strike(s,c,o){
  const weapon=s.weapon,art=arts[weapon],need=required[c.id]
  if(need&&weapon!==need)return {hint:'Switch to your '+(need==='gun'?'pistol':need)+'.'}
  if(c.id==='ambush'&&!s.sneak)return {hint:'Sneak before swinging your sword.'}
  const d=distance(s,o)
  if(d>art.range)return {hint:'Move closer to the '+o.kind+'.'}
  if(weapon==='staff'){
    if(s.mp<art.cost)return {hint:'Let your mana recover.'}
    s.mp-=art.cost
  }
  const dx=o.x-s.x,dy=o.y-s.y
  face(s,dx,dy)
  const power={sword:c.id==='ambush'?29:11,bow:s.vest?13:11,gun:6,staff:15}
  const damage=Math.round(power[weapon]*art.power)+(c.id==='counter'&&s.bag.shade?3:0)
  s.sneak=false
  c.cooldown=art.delay
  if(art.speed)c.shots.push({kind:weapon,x:s.x,y:s.y,dx:dx/(d||1),dy:dy/(d||1),to:c.objects.indexOf(o),damage})
  else hit(c,o,damage)
  return {action:weapon}
}

const drill=id=>id==='dodge'||id==='guard'
function approach(s,c,dt){
  // All sentries close in, but only one foe winds up at a time.
  const {objects,focus}=combatField(s,c.id)
  for(const o of objects){
    if(o.kind==='guardian'&&objects.length>1)continue
    const d=distance(o,s)
    if(d<=22||d>115&&o.hp===o.max)continue
    const step=Math.min(d-22,dt*(o.kind==='bat'?75:55))/d
    o.x+=(s.x-o.x)*step
    o.y+=(s.y-o.y)*step
  }
  c.rest=Math.max(0,c.rest-dt)
  if(c.rest<=0&&distance(s,focus)<=34){
    c.attacker=c.objects.indexOf(focus)
    c.windup=1
    c.response=''
  }
}

function roll(s,c,o,{u=0,v=0}){
  // A stationary roll sidesteps the blow, including with a single touch.
  if(!u&&!v){
    u=o.y-s.y
    v=s.x-o.x
    if(!u&&!v)u=1
    if(u*(320-s.x)+v*(208-s.y)<0){u=-u;v=-v}
  }
  const d=Math.hypot(u,v)
  face(s,u,v)
  c.dash={u:u/d,v:v/d,left:.15}
  c.immune=.35
}

function defend(s,c,input,dt){
  const o=c.objects[c.attacker]
  let action
  if(!c.response&&distance(s,o)<=42){
    if(input.dodge&&c.id!=='guard'){
      roll(s,c,o,input)
      c.response='dodge'
      action='boots'
    }else if(input.guard&&c.id!=='dodge'){
      face(s,o.x-s.x,o.y-s.y)
      c.response='guard'
      action='shield'
    }
    if(action)s.sneak=false
  }
  // The attacker stays put. Walking out avoids damage but the drill only
  // passes after the requested move protects the player at impact.
  c.windup=Math.max(0,c.windup-dt/.9)
  if(c.windup>1e-8)return {action}
  c.windup=0
  c.rest=.7
  const clear=distance(s,o)>42
  const defended=c.response==='guard'&&!clear||c.response==='dodge'&&(clear||c.immune>0)
  if(defended&&drill(c.id))o.hp=0
  if(!defended&&clear&&c.id==='guard')return {action,hint:'Stay in the circle and guard the strike.'}
  if(!defended&&!clear){
    const damage=5-(s.vest?1:0)-(s.buckler?1:0)-(c.id==='counter'&&s.blessed?1:0)
    s.hp=Math.max(1,s.hp-damage)
    return {action,hint:drill(c.id)?'Try again during the red warning.':'Guard or dodge the next blow.'}
  }
  return {action}
}

export function fight(s,id,input,dt){
  if(!Object.hasOwn(encounters,id))return {done:false}
  const c=s.combat=encounter(s,id)
  c.cooldown=Math.max(0,c.cooldown-dt)
  if(s.mp<arts.staff.cost){
    c.recover=(c.recover||0)+dt
    if(c.recover>=.7){s.mp=arts.staff.cost;c.recover=0}
  }
  advanceShots(c,dt)
  let event={}
  if(c.objects.some(o=>o.hp)){
    if(!required[id]){
      if(!c.windup)approach(s,c,dt)
      if(c.windup)event=defend(s,c,input,dt)
    }
    if(c.immune>0)c.immune-=dt
    if(c.dash){
      const {u,v,left}=c.dash,step=Math.min(dt,left)*320
      s.x=Math.max(62,Math.min(578,s.x+step*u))
      s.y=Math.max(66,Math.min(350,s.y+step*v))
      c.dash.left-=dt
      if(c.dash.left<=1e-8)delete c.dash
    }
    if(!drill(id)&&!event.action&&input.attack&&c.cooldown<=1e-8)
      event={...event,...strike(s,c,combatField(s,id).focus)}
  }
  return {done:c.objects.every(o=>!o.hp),...event,drop:c.drop}
}

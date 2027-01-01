import {realmBosses} from './boss-roster.js'
export {storyBosses,surveyBosses,hiddenBosses,storyEnemy} from './boss-roster.js'

// Only the defensive affinity turns. A dragon still breathes fire in phase III.
const rotation=['fire','frost','spark']
export function guardianAffinity(element,stage=1){
  const index=rotation.indexOf(element)
  return index<0?element:rotation[(index+stage-1)%3]
}

export const trophies=[
  {name:'Briarheart',icon:'heart',power:'Restore 4 health after every kill.'},
  {name:'Cinder Coil',icon:'fire',power:'Weapon hits ignite enemies for 3 extra damage.'},
  {name:'Heron Plume',icon:'feather',power:'Blink recharges in two seconds instead of four.'},
  {name:'Lowbell Chime',icon:'relic',power:'Survive one fatal blow each day with half health.'},
].map((item,r)=>({...item,attack:realmBosses[r].attack,cue:realmBosses[r].cue}))

// The finite plate can break partway through a hit. Excess force carries
// through. Counters and steam breaks also punch through a raised guard.
export function crackArmor(game,boss,force,shatter=false,tool){
  if(boss.plating==null){
    boss.plating=boss.maxPlate=Math.ceil(boss.max*.28+game.s.level*3+game.s.gear.blade*11)
    boss.stage=1
  }
  boss.lastTool=tool
  if(!boss.warning&&boss.nextWave==null)windUp(game,boss)
  const wave=boss.warning
  if(wave?.heal){
    wave.heal=false
    wave.label='Spring broken'
    boss.exposed=game.time+1.25
  }
  if(wave?.guard && (wave.guard==='all'||tool===wave.guard)){
    if(shatter){
      wave.guard=null
      boss.exposed=game.time+1.5
      wave.label='Guard broken'
    }else{
      wave.counter=true
      force=Math.max(1,Math.round(force*.24))
    }
  }
  if(wave?.flight&&tool==='sword')force=Math.max(1,Math.round(force*.3))
  if(boss.exposed>game.time)force=Math.round(force*1.75)
  const blocked=Math.min(boss.plating,Math.floor(force*(shatter?.22:.68)))
  if(boss.plating>0){
    boss.plating=Math.max(0,boss.plating-blocked-(shatter?Math.ceil(force*.74):0))
    if(!boss.plating){
      game.sound('mine')
      game.pop({...boss,y:boss.y-13},'Armor shattered','#ffcf69')
      game.fx.push({x:boss.x,y:boss.y-14,nova:35,ttl:.52,life:.52,color:'#ffc866'})
    }
  }
  // A sealed throne caps damage at its next threshold in applyDamage.
  if(!boss.seals)advancePhase(game,boss,boss.hp-force+blocked)
  return force-blocked
}

export function advancePhase(game,boss,left){
  const stage=left<boss.max*.33?3:left<boss.max*.68?2:1
  if(left>0&&stage>boss.stage){
    boss.stage=stage
    boss.cycle=0
    const weak=guardianAffinity(boss.element,stage+1)
    const text=stage===2?'Phase II  ·  Split attack':'Phase III  ·  Frenzy'
    game.emit('toast',weak&&boss.profile?text+'  ·  Weak to '+weak:text)
    if(!boss.warning)boss.nextWave=Math.min(boss.nextWave,game.time+.4)
  }
}

const circle=(p,r,x=0,y=0)=>({x:p.x+x,y:p.y+y,r})
const lane=(p,w,h,angle=0)=>({x:p.x,y:p.y,w,h,angle})
function ray(from,to,width,turn=0){
  const angle=Math.atan2(to.y-from.y,to.x-from.x)+turn
  return lane({x:from.x+112*Math.cos(angle),y:from.y+112*Math.sin(angle)},130,width,angle)
}
const cross=(p,w,angle=0)=>[lane(p,190,w,angle),lane(p,w,150,angle)]
const star=p=>[circle(p,39),circle(p,23,-50,-34),circle(p,23,50,34)]
const ring=(p,r,inside)=>({...circle(p,r),inside})

// Every world-space coordinate is captured on windup. The same intervals
// and shapes appear in the renderer, the combat checks and the wiki.
export function windUp(game,boss){
  const p=game.s,profile=boss.profile||realmBosses[p.r],stage=boss.stage||1
  const step=boss.cycle||0
  boss.cycle=step+1
  const side=step%2?1:-1
  const move=(step+(profile.offset||0))%3
  const split=stage>=2, fast=stage===3
  const ttl=fast?.92:split?1.05:1.15
  const fx={x:boss.x,y:boss.y,label:profile.moves[move],life:ttl,ttl,damage:profile.damage}
  const past=boss.history||[]
  const z=fx.zones=[]
  switch(profile.form){
    case 'bandit':
      if(move===0){
        z.push(circle(p,31),circle(p,23,65,-20),circle(p,23,-60,22))
        if(!boss.called){fx.summon='demon';boss.called=true}
      }else if(move===1){
        for(const turn of [-.55,0,.55])z.push(ray(boss,p,9,turn))
      }else{
        fx.charge=true
        z.push(ray(boss,p,16))
      }
      break
    case 'brood':
      if(move===0){
        z.push(...cross(p,12,Math.PI/4))
        fx.summon='reedstalker'
      }else if(move===1){
        z.push(circle(p,26),circle(p,24,-52),circle(p,24,52))
        fx.hazard=2
      }else{
        z.push(circle(p,42))
        fx.charge=true
      }
      break
    case 'mammoth':
      if(!move){
        z.push(ray(boss,p,27))
        fx.charge=true
      }else if(move===1){
        for(let i=-2;i<=2;i++)z.push(circle(p,28,i*60,Math.sin(i*1.7)*25))
      }else{
        z.push(ring(boss,139,36))
      }
      break
    case 'stag':
      if(move===0)z.push(circle(boss,57))
      else if(move===1){
        z.push(...cross(p,14))
      }else{
        fx.heal=true
        z.push(ring(boss,126,47))
      }
      break
    case 'knight':
      if(!move){
        fx.guard='all'
        z.push(circle(boss,67))
      }else if(move===1){
        z.push(ray(boss,p,18),ray(boss,p,18,.7*side))
        fx.charge=true
      }else{
        z.push(circle(boss,80),circle(p,23))
      }
      break
    case 'maw':
      if(!move)z.push(...cross(boss,15))
      else if(move===1){
        for(const i of [-1,0,1])z.push(lane({x:p.x+i*96,y:p.y},19,175))
        fx.hazard=2.2
      }else{
        z.push(circle(boss,68))
        fx.breakTime=2.1
      }
      break
    case 'leviathan':
      if(!move){
        z.push(circle(boss,64))
        fx.pull=!p.space?.kit?.sub
      }else if(move===1){
        z.push(circle(p,27),circle(p,33,-42,-40),circle(p,33,42,40))
      }else{
        z.push(ring(boss,148,50),lane(boss,14,145))
      }
      break
    case 'executioner':
      if(!move)z.push(...cross(p,13,side*.65))
      else if(move===1){
        fx.clone={x:2*p.x-boss.x,y:2*p.y-boss.y}
        z.push(ray(boss,p,16),ray(fx.clone,p,16))
      }else{
        fx.jam=true
        z.push(circle(p,43),ring(p,112,83))
      }
      break
    case 'dragon':
      if(!move){
        for(const turn of [-.76,-.38,0,.38,.76])z.push(ray(boss,p,9,turn))
      }else if(move===1){
        z.push(circle(p,37),...past.slice(-2).map(pos=>circle(pos,24)))
        fx.hazard=2.5
        fx.flight=true
      }else{
        fx.flight=true
        fx.charge=true
        z.push(circle(p,50))
      }
      break
    case 'heron':
      if(!move)z.push(...star(p))
      else if(move===1){
        fx.wind=side
        z.push(lane(p,24,163),lane({x:p.x+side*85,y:p.y},22,163))
      }else{
        z.push(...cross(p,15,Math.PI/4),circle(boss,35))
      }
      break
    case 'sable':
      if(move===0){
        fx.guard=boss.lastTool||p.style||'sword'
        fx.label='Mirror · '+fx.guard
        if(fx.guard==='sword')z.push(circle(boss,66))
        else if(fx.guard==='staff')z.push(...star(p))
        else for(const angle of [-.4,0,.4])z.push(ray(boss,p,10,angle))
      }else if(move===1){
        z.push(...cross(p,12,-Math.PI/4))
        if(past.length)z.push(circle(past.at(-1),31))
      }else{
        z.push(ring(boss,135,45),ray(boss,p,12))
      }
      break
    case 'eater':
      if(!move)z.push(ring(boss,125,36))
      else if(move===1){
        z.push(circle(p,33),...past.map(pos=>circle(pos,28)))
        fx.hazard=1.7
      }else{
        z.push(...cross(boss,12,step*.24),ring(p,99,48))
      }
      break
  }
  if(boss.throne!=null){
    // Each broken seal adds a second pattern to the normal family cycle.
    // Never grow a warning at impact, the animation must show all hazards.
    const id=boss.throne,broken=3-boss.seals
    if(id===4&&move===0)fx.hazard=2.2
    if(id===9&&move===1)fx.summon='demon'
    if(broken&&move===2){
      const angle=step*.54+id
      if(id%3===0)z.push(...cross(p,8,angle))
      if(id%3===1)z.push(ring(boss,114,68))
      if(id%3===2)z.push(ray(boss,p,10,.95),ray(boss,p,10,-.95))
    }
  }
  if(split){
    if(profile.form==='heron')z.push(circle(boss,32))
    else if(!fx.heal)z.push(circle(p,profile.form==='eater'?13:24))
    // Predict a runner's next step from the last two marks. The lead is
    // fixed at windup and shares the normal warning, parry and hit check.
    const last=past.at(-1)
    if(last&&!fx.heal){
      const dx=p.x-last.x,dy=p.y-last.y,d=Math.hypot(dx,dy)
      if(d>24)z.push(circle(p,23,dx*56/d,dy*56/d))
    }
  }
  if(fast&&past.length)z.push(circle(past.at(-1),20))
  boss.history=[...past.slice(-2),{x:p.x,y:p.y}]
  fx.destination={x:p.x,y:p.y}
  game.fx.push(fx)
  boss.warning=fx
  boss.nextWave=game.time+(fast?2.25:split?2.9:3.75)
  game.sound('bow')
}

export function threatened(zones,pos){
  return zones.some(o=>{
    const x=pos.x-o.x,y=pos.y-o.y
    if(o.w){
      const c=Math.cos(o.angle||0),s=Math.sin(o.angle||0)
      return Math.abs(c*x+s*y)<o.w&&Math.abs(-s*x+c*y)<o.h
    }
    const radius=Math.hypot(x,y)
    return radius<o.r&&radius>=(o.inside||0)
  })
}

export function impact(game,boss){
  const fx=boss.warning
  if(!fx)return false
  if(game.fx.includes(fx)&&fx.life>0)return false
  boss.warning=null
  if(game.time>boss.nextWave)return false
  boss.recovery=game.time
  game.sound('mine')
  return threatened(fx.zones,game.s)
}
export function paintWarning(g,zones,ox,oy,progress,hot=false){
  g.save()
  g.strokeStyle=hot?'#ffcf63':'#ff636f';g.lineWidth=1.5
  g.fillStyle=hot?'#ff662569':'rgba(255,60,90,'+(.16+progress*.18)+')'
  // Fill the union once so overlapping beams do not hide the player.
  // A reversed inner contour leaves the center of a ring safe unless a
  // different attack also reaches it.
  for(const scale of [1,progress]){
    g.beginPath()
    for(const z of zones){
      g.save()
      g.translate(z.x+ox,z.y+oy)
      if(z.angle)g.rotate(z.angle)
      if(z.w)g.rect(-z.w*scale,-z.h*scale,z.w*scale*2,z.h*scale*2)
      else{
        const inside=z.inside||0,r=inside+(z.r-inside)*scale
        g.moveTo(r,0);g.arc(0,0,r,0,Math.PI*2)
        if(inside&&scale===1){g.moveTo(inside,0);g.arc(0,0,inside,Math.PI*2,0,true)}
      }
      g.restore()
    }
    if(scale===1)g.fill()
    g.stroke()
    if(hot||progress>=1)break
  }
  g.restore()
}

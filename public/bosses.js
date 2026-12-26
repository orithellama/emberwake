export const trophies=[
  {name:'Briarheart',icon:'heart',power:'Restore 4 health after every kill.',attack:'Thorn burst',cue:'Roll out of the ring of thorns.'},
  {name:'Cinder Coil',icon:'fire',power:'Weapon hits ignite enemies for 3 extra damage.',attack:'Furnace cross',cue:'Dodge diagonally between the lines of fire.'},
  {name:'Heron Plume',icon:'feather',power:'Blink recharges in two seconds instead of four.',attack:'Featherfall',cue:'Move out from under the falling stars.'},
  {name:'Lowbell Chime',icon:'relic',power:'Survive one fatal blow each day with half health.',attack:'Black tide',cue:'Stand close to the guardian or get beyond the outer ring.'},
]

// Breakable plating absorbs a finite part of each hit. The remaining force
// always reaches the guardian and an overpowered strike carries through.
export function crackArmor(game,boss,force,shatter=false){
  if(boss.plating==null){
    boss.plating=boss.maxPlate=Math.ceil(boss.max*.28+game.s.level*3+game.s.gear.blade*11)
    boss.stage=1
  }
  if(!boss.warning&&boss.nextWave==null)windUp(game,boss)
  const blocked=Math.min(boss.plating,Math.floor(force*(shatter?.22:.68)))
  if(boss.plating>0){
    boss.plating=Math.max(0,boss.plating-blocked-(shatter?Math.ceil(force*.74):0))
    if(!boss.plating){
      game.sound('mine')
      game.pop({...boss,y:boss.y-13},'Armor shattered','#ffcf69')
      game.fx.push({x:boss.x,y:boss.y-14,nova:35,ttl:.52,life:.52,color:'#ffc866'})
    }
  }
  const left=boss.hp-force+blocked
  const stage=left<boss.max*.33?3:left<boss.max*.68?2:1
  if(left>0&&stage>boss.stage){
    boss.stage=stage
    game.emit('toast',stage===2?'Phase II  ·  Split attack':'Phase III  ·  Frenzy')
    if(!boss.warning)boss.nextWave=Math.min(boss.nextWave,game.time+.4)
  }
  return force-blocked
}

// The same circles and rectangles drive the danger indicators and the hit test.
// Their positions are fixed at the start of the wind-up, even if the boss moves.
export function windUp(game,boss){
  const s=game.s,r=s.r
  const dx=boss.x,dy=boss.y
  let zones
  if(r===0)zones=[{x:dx,y:dy,r:57}]
  if(r===1)zones=[{x:dx,y:dy,w:190,h:15},{x:dx,y:dy,w:15,h:150}]
  if(r===2)zones=[{x:s.x,y:s.y,r:39},{x:s.x-50,y:s.y-34,r:23},{x:s.x+50,y:s.y+34,r:23}]
  if(r===3)zones=[{x:dx,y:dy,r:125,inside:36}]
  // Middle phase adds a new danger zone. Frenzy shortens the gap between
  // attacks while retaining a safe route out of every telegraph.
  if(boss.stage>=2){
    if(r===0)zones.push({x:s.x,y:s.y,r:25})
    if(r===1)zones.push({x:s.x,y:s.y,r:21})
    if(r===2)zones.push({x:dx,y:dy,r:32})
    if(r===3)zones.push({x:dx,y:dy,r:13})
  }
  const ttl=boss.stage===3?.92:1.15
  const effect={x:dx,y:dy,zones,life:ttl,ttl}
  game.fx.push(effect)
  boss.warning=effect
  boss.nextWave=game.time+(boss.stage===3?2.25:boss.stage===2?2.9:3.75)
  game.sound('bow')
}
export function impact(game,boss){
  const fx=boss.warning
  if(!fx)return false
  if(game.fx.includes(fx)&&fx.life>0)return false
  boss.warning=null
  if(game.time>boss.nextWave)return false
  boss.recovery=game.time
  game.sound('mine')
  return fx.zones.some(o=>{
    const x=game.s.x-o.x,y=game.s.y-o.y
    if(o.w)return Math.abs(x)<o.w&&Math.abs(y)<o.h
    const radius=Math.hypot(x,y)
    return radius<o.r&&radius>=(o.inside||0)
  })
}
export function paintWarning(g,zones,ox,oy,progress){
  g.save()
  g.strokeStyle='#ff636f';g.lineWidth=1.5
  g.fillStyle='rgba(255,60,90,'+(.16+progress*.18)+')'
  for(const z of zones){
    const x=z.x+ox,y=z.y+oy
    g.beginPath()
    if(z.w)g.rect(x-z.w,y-z.h,z.w*2,z.h*2)
    else{
      g.arc(x,y,z.r,0,Math.PI*2)
      if(z.inside){g.moveTo(x+z.inside,y);g.arc(x,y,z.inside,0,Math.PI*2)}
    }
    g.fill('evenodd');g.stroke()
    g.beginPath()
    if(z.w)g.rect(x-z.w*progress,y-z.h*progress,z.w*progress*2,z.h*progress*2)
    else g.arc(x,y,(z.inside||0)+(z.r-(z.inside||0))*progress,0,Math.PI*2)
    g.stroke()
  }
  g.restore()
}

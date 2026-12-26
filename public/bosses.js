export const trophies=[
  {name:'Briarheart',icon:'heart',power:'Restore 4 health after every kill.',attack:'Thorn burst',cue:'Roll out of the ring of thorns.'},
  {name:'Cinder Coil',icon:'fire',power:'Weapon hits ignite enemies for 3 extra damage.',attack:'Furnace cross',cue:'Dodge diagonally between the lines of fire.'},
  {name:'Heron Plume',icon:'feather',power:'Blink recharges in two seconds instead of four.',attack:'Featherfall',cue:'Move out from under the falling stars.'},
  {name:'Lowbell Chime',icon:'relic',power:'Survive one fatal blow each day with half health.',attack:'Black tide',cue:'Stand close to the guardian or get beyond the outer ring.'},
]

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
  const ttl=1.15
  const effect={x:dx,y:dy,zones,life:ttl,ttl}
  game.fx.push(effect)
  boss.warning=effect
  boss.nextWave=game.time+(boss.hp<boss.max*.38?2.8:3.75)
  game.sound('bow')
}
export function impact(game,boss){
  const fx=boss.warning
  if(!fx)return false
  if(game.fx.includes(fx)&&fx.life>0)return false
  boss.warning=null
  if(game.time>boss.nextWave)return false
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

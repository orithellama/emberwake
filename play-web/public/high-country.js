import {climateUnderfoot} from './climate.js'
import {terrains} from './geography.js'
import {W,H} from './world.js'

const motion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')

// A single phase for the steam warning, eruption and damage window.
function phase(o,t){return (t+Math.abs(o.x*7+o.y*13)*.017)%7}
export function tickVents(game){
  const {s,zone}=game
  if(s.r!==1||Number.isInteger(s.frontier)||s.inside)return
  for(const o of zone.objects)if(o.vent&&!o.gone&&phase(o,game.time)>6.38&&Math.hypot(s.x-o.x,s.y-o.y)<26)
    return game.takeHit(s.gear.kit_sulfur?7:14,{element:'fire',storm:true,x:o.x,y:o.y})
}
export function ventArt(rect,glow,x,y,o,t){
  const age=phase(o,t),boil=age>4.6,blast=age>6.38
  const fire=blast?'#ffffb4':boil?'#ff8335':'#ff6337'
  glow(x,y-3,blast?40:boil?28:13,blast?'#ffe54cc9':'#ff431769')
  rect(x-6,y-4,12,2,fire)
  rect(x-3,y-5,7,4,'#ffa738')
  if(boil)for(let a=0;a<32;a++){
    const r=a*Math.PI/16+t*.5
    rect(x+Math.cos(r)*26,y+Math.sin(r)*26,3,2,a%2?fire:'#ffd978')
  }
  for(let j=0;j<(blast?27:boil?12:5);j++){
    const u=(t*(blast?2.7:.75)+j*.618)%1
    const size=blast?4+u*5:2+u*3
    rect(x+Math.sin(j*7+t*4)*u*(blast?24:8)-size/2,y-6-u*(blast?52:21),size,size,
      u>.76?'#e9d1ac65':blast?j%2?'#ff9a3d':'#fff9ab':boil?'#ffcf6199':'#d8b5b485')
  }
}

// Keep the courier visible inside the fog. Lit torches push the edge back.
export function veil(ctx,game,w,h,x,y,night=0,sky){
  const {zone:z,s}=game,t=motion?.matches?0:game.time
  const outdoor=!s.inside&&s.continent&&!Number.isInteger(s.frontier)
  const mix=outdoor?climateUnderfoot(s):0
  const near=outdoor?terrains[mix&15]:z.biome,far=terrains[mix>>4&15]
  const weight=(mix>>8)/14
  const mist=id=>id==='highlands'||id==='tundra'?1:id==='elfwood'?-1:0
  const haze=s.inside?0:mist(near)*(1-weight)+mist(far)*weight
  const mountain=haze>0,court=haze<0
  if(!mountain&&!court&&!(z.depth>=2))return
  ctx.save()
  if(haze){
    // The heat of a settlement thins the veil as its plaza comes into view.
    const shelter=z.plaza?Math.max(0,1-Math.hypot(s.x-z.plaza[0],s.y-z.plaza[1])/288):0
    ctx.globalAlpha*=Math.abs(haze)*(1-.56*shelter)
  }
  const radius=(mountain?131:court?109:Math.max(73,133-11*z.depth))+
    (s.adventure.light==='lantern'?70:s.adventure.light==='torch'?49:0)+Math.sin(t*.8)*5
  const fog=ctx.createRadialGradient(x,y-8,radius*.44,x,y-8,radius*1.75)
  const tint=mountain?[177-night*141,203-night*159,228-night*145].map(Math.round).join(','):court?'36,22,60':'13,8,30'
  const color=alpha=>'rgba('+tint+','+alpha+')'
  fog.addColorStop(0,color(0))
  fog.addColorStop(.49,color(mountain?.31:.55))
  fog.addColorStop(1,color(mountain?.71:.87))
  ctx.fillStyle=fog
  ctx.fillRect(0,0,w,h)
  if(!z.depth&&sky!=='snow')for(let k=0;k<28;k++){
    const depth=.48+(k%4)*.17
    const u=k*73.49+(t*(mountain?29:3)-s.x-s.i*W)*depth
    const v=k*127.37+Math.sin(t+k)*6-(s.y+s.j*H)*depth
    const px=Math.floor((u%w+w)%w),py=Math.floor((v%h+h)%h)
    ctx.fillStyle=mountain?'#f2ffff48':k%3?'#c58dff98':'#66ffc3d4'
    ctx.fillRect(px,py,mountain?4:1,1)
    if(court&&Math.sin(t*2+k)>.8){
      ctx.fillRect(px-1,py,3,1)
      ctx.fillRect(px,py-2,1,5)
    }
  }
  ctx.restore()
}

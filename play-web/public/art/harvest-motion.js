import {raw,rawId} from '../harvests.js'
import {treeColors} from './surface-style.js'

const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const {round,sin,cos,PI,min,floor}=Math

// Bake a few diagonal planes of reflected light and progressive fractures.
// The sprite key is weak so changing planets can release both sets of frames.
const facets=new WeakMap()
export function oreMotion(src,o,time,q){
  const age=o.shake-time
  const cracks=min(2,o.cuts||0)
  const flash=!reduced?.matches&&age>.08&&age<.215
  const cycle=(floor(time*14)+(o.x*7+o.y*19&63))&63
  const sheen=!cracks&&!flash&&!reduced?.matches&&q>1&&cycle<8
  if(!cracks&&!flash&&!sheen)return src
  const key=sheen?cycle:8+cracks+(flash?3:0)
  let cache=facets.get(src)
  if(!cache)facets.set(src,cache=new Map())
  if(cache.has(key))return cache.get(key)
  const {width:w,height:h}=src
  const frame=Object.assign(document.createElement('canvas'),{width:w,height:h})
  const g=frame.getContext('2d')
  g.drawImage(src,0,0)
  g.globalCompositeOperation='source-atop'
  if(sheen){
    for(let y=2;y<h-6;y++){
      const x=cycle*5-round(y*.46)
      g.fillStyle='#c7ffff32';g.fillRect(x-1,y,6,1)
      g.fillStyle='#e0ffff64';g.fillRect(x,y,2,1)
    }
  }
  if(cracks){
    const x=w>>1,y=h-11
    for(let k=0;k<cracks;k++){
      const sign=k?-1:1
      for(let j=0;j<10;j++){
        const dx=x+sign*(j-(j<3?0:j<6?3:2))
        const dy=y-(k?-2:0)-round(j*(k?.4:.78))
        g.fillStyle=flash?'#ffcc6c':'#aaedee';g.fillRect(dx,dy+1,2,1)
        g.fillStyle='#231938';g.fillRect(dx,dy,2,1)
        if(j===4)g.fillRect(dx+sign*2,dy+1,2,3)
      }
    }
    g.fillStyle='#231938';g.fillRect(x-1,y-1,cracks+1,3)
  }
  if(flash){
    g.fillStyle='#dfffff54'
    g.fillRect(0,0,w,h)
  }
  cache.set(key,frame)
  return frame
}

// The pick and axe reach their contact cel about 60 ms into a .36s swing.
// A final blow fans fragments out in both directions, keeping dust low.
export function harvestFX(g,x,y,o,f,q){
  const wood=o.tree&&treeColors(o.tree,o.tree)
  const metal=!wood&&(o.ore?.color||raw[rawId(o.ore||{r:0},'ore')]?.color||'#52e9ee')
  const tint=wood?.trim||metal,light=wood?.glow||'#ebffff'
  const dark=wood?.shade||'#352947'
  const t=(f-.11)/.89
  if(t<0||t>1)return
  const side=o.side||1
  const center=round(x-side*(wood?4:6)),base=round(y)
  const burst=o.breaking
  g.save()
  if(reduced?.matches){
    g.globalAlpha=.8*(1-t)
    g.fillStyle=light
    g.fillRect(center-2,base,5,1);g.fillRect(center,base-2,1,5)
    g.restore()
    return
  }
  if(t<.48){
    const radius=round((burst?10:6)*sin(t*PI/.48))+1
    g.globalAlpha=1-t*1.4
    g.fillStyle=tint
    g.fillRect(center-radius,base-1,radius*2+1,3)
    g.fillRect(center-1,base-radius,3,radius*2+1)
    g.fillStyle=light
    g.fillRect(center-radius+1,base,radius*2-1,1)
    g.fillRect(center,base-radius+1,1,radius*2-1)
    if(!wood)for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
      const d=round(radius*.69)
      g.fillRect(center+d*i,base+d*j,2,2)
    }
  }
  if(burst&&q>1){
    g.globalAlpha=.42*(1-t*t)
    for(let i=0;i<10;i++){
      const u=round(x+cos(i*2.75)*(6+19*t)),v=round(y+8+sin(i*3)*3-t*8)
      const r=1+round((i%4+1)*sin(t*PI))
      g.fillStyle=i%2?tint:light
      g.fillRect(u-r,v,2*r,2);g.fillRect(u-r+1,v-1,2*r-1,1)
    }
  }
  g.globalAlpha=1-t*t
  const count=(q===1?5:9)+(burst?6:0)
  for(let i=0;i<count;i++){
    const dx=cos(i*2.4)*(12+i*1.65)-(burst?0:side*4)
    const dy=17+(i*11)%26+(burst?11:0)
    const u=round(center+dx*t),v=round(base+t*(t*(dy+9)-dy))
    const tilt=round(sin(i+t*12)),len=i%3+1
    g.fillStyle=dark;g.fillRect(u,v,len+1,2)
    g.fillStyle=i%4===0?light:tint
    g.fillRect(u,v-1,len,2)
    g.fillRect(u+tilt,v-2,wood?2:1,2)
    g.fillStyle=light;g.fillRect(u+tilt,v-2,1,1)
  }
  g.restore()
}

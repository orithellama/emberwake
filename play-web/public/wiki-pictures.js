import {drawPlanet} from './art/planet.js'
import {globe} from './space.js'
import { wikiArt, specimen, gearArt } from './wiki-art.js'
import {itemArt} from './pack-art.js'
import {gearInfo} from './gear.js'

function canvas(width,height){
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  return c
}

// Each globe has a different surface, including lava seams in Cinderdeep
// and crater rims on Vesper. Paint both sides of the orbit around the disk.
function planet(which) {
  if(which>=5)return globe(which-5,413)
  const c=canvas(94,74), g=c.getContext('2d')
  if(which===0){drawPlanet(g,47,37,30,0,0,413);return c}
  const palette = [
    '221633 304164 276981 319eac 58dac4 9df3cf d6ffe0',
    '321630 5c1f3a 972e44 d6403b f97531 ffb14d fff39d',
    '352754 704e7e c6788f f9968e ffc28c ffe58a fffedc',
    '1a102f 351e51 553186 7444bd a36de7 e487f0 fff1ff',
    '201537 3b325e 585685 8785ba bcbdeb e1e4ff ffffea',
  ][which].split(' ').map(s=>'#'+s)
  function pixel(x,y,color) {
    g.fillStyle=color
    g.fillRect(47+Math.round(x),37+Math.round(y),1,1)
  }
  function arc(front) {
    const tilt=[-.26,.32,-.4,.43,-.15][which]
    for (let i=0;i<420;i++) {
      const t = i*Math.PI/420+(front ? 0 : Math.PI)
      if (which===1 && i%18>6) continue
      if (which===4 && i%10>1) continue
      const x=Math.cos(t)*44,y=Math.sin(t)*(which===3?9:7)
      const u=x*Math.cos(tilt)-y*Math.sin(tilt), v=x*Math.sin(tilt)+y*Math.cos(tilt)
      pixel(u,v,front?palette[5]:palette[3])
      if (which<4 && i%20<17) pixel(u,v+2,palette[3])
    }
  }
  arc(false)
  const r=[28,26,25,26,23][which]
  for(let y=-r-1;y<=r+1;y++) for(let x=-r-1;x<=r+1;x++) {
    const u=x/r,v=y/r,d=u*u+v*v
    if(d>1.09)continue
    if(d>1){pixel(x,y,'#171025');continue}
    const z=Math.sqrt(1-d), light=z*.72-u*.61-v*.55
    const noise=Math.sin(10*u+3*z+v)+.55*Math.cos(16*v-5*u+z)+.35*Math.sin(25*u+32*v)
    let k=.9+3.45*light+((x*13+y*7)&3)*.1
    if(which===0)k+=noise>.22 ? 1.12:-.61
    if(which===1)k+=Math.abs(noise)<.18?3.9:-.81
    if(which===2)k+=Math.sin(v*18+u*5+z*3)*.83+.5*Math.cos(v*41-u*6+z)
    if(which===3)k+=noise*.48+(Math.abs(noise)<.12 && u<.3?2.45:-.45)
    if(which===4)for(const [a,b,size] of [[-.5,-.4,.15],[.27,-.28,.22],[-.35,.27,.25],[.5,.29,.12],[.08,.61,.09]]) {
      const ratio=Math.hypot(u-a,v-b)/size
      if(ratio<1.2)k+=ratio>.82?1:-1
    }
    if(d>.908)k=light>0?6:2
    pixel(x,y,palette[Math.min(6,Math.max(0,Math.floor(k)))])
  }
  arc(true)
  return c
}

export function picture([type,id,v,r]){
  if(type==='planet')return planet(id)
  if(type==='gear')return gearArt(gearInfo(id))
  if(type==='specimen')return specimen(id,v)
  if(id==='pack-item')return itemArt(v)
  return wikiArt(id,v,r)
}

import {W,H,random} from '../world.js'
import {pathStyle} from './planet-paths.js'
import {surfaceStyle} from './surface-style.js'
import {portSeal} from './port-seals.js'

// Match the packed RGBA layout of the terrain buffer. Keep the studs and
// petals in the same pass, avoiding a separate canvas drawing per brick.
function ink(hex){
  const c=parseInt(hex.slice(1),16)
  return (0xff000000|(c&255)<<16|(c&0xff00)|c>>>16)>>>0
}

// Jurisdiction marks are part of the paving. Leave the surface mask and all
// doorways untouched. Each landing pad also has three inset approach bars.
function mosaic(dot,z,u,v,a,b){
  const style=surfaceStyle(z),harbor=z.type==='harbor'
  const [shadow,base,glass,brass,spark]=[style.shade,style.wall,style.glass,style.trim,style.glow].map(ink)
  const sectors=[8,12,4,6,8,6,4,12,4,6,8,8,4,6,12,4,10,8,8,4][style.id]
  const industrial=['foundry','refinery','neon'].includes(z.portStyle)
  const round=Math.round
  const dotAt=(x,y,c)=>dot(u+round(x),v+round(y),c)
  const steps=a*7
  for(let k=0;k<steps;k++){
    const angle=k*Math.PI*2/steps
    const blade=Math.abs(Math.sin(angle*sectors*.5))
    const x=a*Math.cos(angle),y=b*Math.sin(angle)
    const radius=industrial?.77:.54+blade*.22
    if(industrial&&blade<.25)continue
    dotAt(x*radius,y*radius+1,shadow)
    dotAt(x*radius,y*radius,brass)
    if(harbor||blade<.41){
      dotAt(x*(radius-.08),y*(radius-.08),shadow)
      dotAt(x*(radius-.08),y*(radius-.08)-1,glass)
    }
    if(blade<.11){
      dotAt(x*.81,y*.81,shadow)
      dotAt(x*.81,y*.81-1,spark)
    }
  }
  for(const side of [-1,1]){
    const x=round(a*.51)*side
    for(let y=-5;y<=5;y++){
      const half=8-Math.abs(y)
      for(let i=-half;i<=half;i++)dotAt(x+i,y,Math.abs(i)===half?brass:shadow)
    }
    const seal=portSeal(z.portStyle)
    for(let j=0;j<7;j++)for(let i=0;i<7;i++){
      if(seal[j][i]!=='.')dotAt(x+i-3,j-3,seal[j][i]==='o'?spark:brass)
    }
  }
  if(!harbor)return
  for(let j=0;j<3;j++)for(let i=-4;i<=4;i++){
    const x=a+6+j*8+Math.abs(i),y=i+2
    dotAt(x-1,y,shadow);dotAt(x,y,glass);dotAt(x+1,y,brass);dotAt(x+2,y,base)
  }
  // A path through the northern arch. Its centre stays clear of tall props
  // and the street mask clips the paving before the river and bridge deck.
  const motif=z.portStyle
  for(const d of [-1,1]){
    for(let i=0;i<=137;i++){
      const y=v-i+19,offset=i%24
      if(industrial){
        const x=W/2+(offset<5?9+offset:offset<12?13:offset<17?25-offset:9)*d
        dot(x,y,shadow);dot(x+d,y,glass)
        if(offset===5||offset===17)dot(x+d,y,spark)
        if(offset%8<4)dot(W/2+d*7,y,brass)
      }else if(motif==='reef'||motif==='grove'||motif==='orchard'){
        const x=W/2+round(10+3*Math.sin(i*Math.PI/12))*d
        dot(x,y,shadow);dot(x+d,y,brass)
        if(offset%12===1){
          dot(x-d,y,glass);dot(x-d,y-1,glass);dot(x-2*d,y,spark)
        }
      }else{
        const x=W/2+d*11
        dot(x+d,y,shadow);dot(x,y,brass)
        const cut=Math.abs(offset-12)
        if(cut<6){
          dot(x-d*(6-cut),y,glass)
          if(cut===0)dot(x-3*d,y,spark)
        }
      }
    }
  }
}

// Bake stonework into the same texture as the native landscape. Each public
// building has a small apron of flagstones that meets its own garden walk.
export function streets(pixels,z,surface){
  const w=W,h=H
  const rng=random(z.seed^30567)
  const [u,v,a,b]=z.plaza
  const buffer=new Uint8Array(w*h),X=w/2,Y=h/2
  const set=(x,y,n)=>{if(x>=0&&y>=0&&x<w&&y<h)buffer[x+y*w]=n}
  if(z.type!=='harbor'){
    for(const o of z.objects){
      if(o.gone||(!o.doorway&&!['palace','market','shuttle'].includes(o.kind)))continue
      const dx=o.kind==='palace'?67:o.kind==='market'?32:o.kind==='house'?33:43
      for(let x=-dx;x<=dx;x++)for(let y=-23;y<=16;y++){
        const edge=Math.min(dx-Math.abs(x),16-y,y+23,dx+14-Math.abs(x)-Math.abs(y+4))
        if(edge<0)continue
        set(o.x+X+x,o.y+Y+y,edge<1?2:edge<3?3:1)
      }
    }
  }
  for(const [x,y,x2,y2,n] of z.roads){
    const l=Math.round(Math.min(x,x2)-n/2),r=Math.round(Math.max(x,x2)+n/2)
    const t=Math.round(Math.min(y,y2)-n/2),d=Math.round(Math.max(y,y2)+n/2)
    for(let j=t;j<=d;j++)for(let i=l;i<=r;i++){
      const edge=Math.min(i-l,r-i,j-t,d-j)
      if(z.rural&&edge<rng()*4)continue
      if(buffer[i+X+(j+Y)*w]!==1)set(i+X,j+Y,edge<1?2:edge<3?3:1)
    }
  }
  for(let y=-b;y<=b;y++)for(let x=-a;x<=a;x++){
    const r=Math.sqrt(x*x/a/a+y*y/b/b)
    if(r>1)continue
    const theta=Math.atan2(y/b,x/a),arc=Math.abs(Math.sin(8*theta))
    const base=x*x/a/a+(y+10)*(y+10)/b/b
    const color=r>.976?2:r>.93?3:r>.9?4:r>.88?2:
      base<.083?5:base<.108?4:base<.125?3:
      !z.rural&&r<.36+.19*Math.pow(1-arc,2)?6:1
    set(X+x+u,Y+y+v,color)
  }
  const palette=[
    ['#9b6b72','#c59482','#d8a88d','#daac91','#cca08e','#e7bb9c','#98575d','#64516a','#705e74','#8e7381'],
    ['#623444','#925145','#a55949','#bd624c','#ac604c','#db7f51','#7e3e41','#372339','#53303f','#613442'],
    ['#967495','#ccabb2','#edcbb2','#efc5aa','#cba3a5','#f9dfbb','#aa89a2','#5b5480','#69648c','#9884a1'],
    ['#382457','#5a3f77','#6b518e','#76578b','#5b4278','#92689c','#493267','#2d274f','#363563','#424074']
  ][z.r].map(ink)
  const edge=['#594259','#705267','#ae806e','#edc990','#794556','#f3cc89'].map(ink)
  const paths=pathStyle(z)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const n=buffer[y*w+x]
    if(!n)continue
    if(surface){
      const material=surface[y*w+x]&248
      if(material===96||material===64)continue
    }
    if(paths){
      pixels[y*w+x]=n===1?paths.tile[(x&63)+((y&63)<<6)]:paths.edge[n]
      if(surface)surface[y*w+x]=255
      continue
    }
    const row=Math.floor(y/8),col=Math.floor((x+row%2*7)/14),ix=(x+row%2*7)%14,iy=y%8
    let val=Math.abs((row*7189+col*19423+z.seed)|0)%17
    let fill=palette[1+val%4]
    if(ix===0||iy===7)fill=palette[0]
    else if(iy===0||ix===1)fill=palette[val%2?5:3]
    if(n===5){
      fill=palette[iy===7||ix===0?7:iy===0?9:8]
    }else if(n>1){
      fill=edge[n===2?ix===0||iy===7?0:1:n===3?2:n===4?3:5]
    }
    if(z.rural&&n===1)fill=palette[rng()<.04?5:rng()<.06?2:3]
    pixels[y*w+x]=fill
    if(surface)surface[y*w+x]=255
  }
  // Wayfinding studs and flower petals soften the joins.
  const brass=paths?.stud??ink('#ffcd75'),glint=paths?.spark??ink('#ffffb6')
  const petals=[ink('#fff2a1'),ink('#ffb380')]
  function dot(x,y,c){
    if(x<0||x>=w||y<0||y>=h)return
    const i=y*w+x
    if(surface?surface[i]===255:buffer[i])pixels[i]=c
  }
  for(let i=0;i<12;i++){
    const theta=i*Math.PI/6
    const x=Math.round(u+X+Math.cos(theta)*a*.917),y=Math.round(v+Y+Math.sin(theta)*b*.917)
    dot(x-1,y,brass);dot(x+1,y,brass);dot(x,y-1,brass);dot(x,y+1,brass)
    dot(x,y,glint)
  }
  for(let i=0;i<260;i++){
    const x=Math.floor(rng()*w),y=Math.floor(rng()*h)
    if(!buffer[x+y*w])continue
    for(let k=0;k<=i%3;k++)dot(x+k,y,petals[i%2])
  }
  if(z.portStyle&&!z.rural)mosaic(dot,z,X+u,Y+v,a,b)
}

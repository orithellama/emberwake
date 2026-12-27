import {surface} from './actors.js'
import {architecture} from './planet-architecture.js'
import {grove,groundcover} from './planet-groves.js'
import {harvest} from './planet-harvests.js'
import {surfaceStyle,treeColors} from './surface-style.js'

// All replacements keep the size and bottom-centred contact point of the
// original art. They can reuse the same occupancy, wind and shadow passes.
const cache=new WeakMap()
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const {round,floor,sin,cos}=Math
const factories=['house','forge','inn','bank','bakery','guild','library','chapel','tower']
export function biomeSprite(src,o,z,frame=0){
  if(!z||z.inside||o.camp||o.native)return src
  const profile=surfaceStyle(z)
  const cinder=profile.id===1
  const biome=o.habitat||z.biome
  let style
  if(o.kind==='tree'){
    if(profile.id>=3)style='grove'
    else if(profile.id===2)style=biome==='tundra'?'tundra':'highlands'
    else if(['elfwood','rainforest','tundra','highlands'].includes(biome)&&!cinder)style=biome
    else if(cinder)style='char'
  }else if(o.kind==='stump'&&(profile.id||['elfwood','rainforest','tundra','highlands'].includes(biome))){
    style='stump'
  }else if((profile.id&&['log','ore','cactus'].includes(o.kind))||
    (o.kind==='log'&&['elfwood','rainforest','tundra','highlands'].includes(biome))){
    style=o.kind
  }else if(profile.id&&['bush','flower','shroom'].includes(o.kind)){
    style='cover'
  }else if(profile.id&&['palace','market','bank'].includes(o.kind)){
    style='canopy'
  }else if(cinder){
    if(o.kind==='peak')style=biome==='sulfur'?'brimstone':'spires'
    if(o.kind==='rock')style=o.vent?'vent':'basalt'
    if(factories.includes(o.kind))style='industry'
  }else if(profile.id>=2&&factories.includes(o.kind))style='canopy'
  if(!style)return src
  let frames=cache.get(src)
  if(!frames){frames=new Map();cache.set(src,frames)}
  const animated=style==='canopy'||style==='cover'||style==='ore'||style==='cactus'
  const phase=reduced?.matches?0:(frame+(o.x>>4)+(o.y>>5))&3
  const habitat=!profile.id&&(style==='stump'||style==='log')?biome:''
  const key=style+profile.id+'/'+(o.v&3)+(animated?'/'+phase:habitat)
  if(frames.has(key))return frames.get(key)
  if(style==='canopy'){
    const image=architecture(src,o.kind,profile,phase)
    frames.set(key,image)
    return image
  }
  const w=src.width,h=src.height,mid=w>>1,v=o.v&3
  const grid=surface(w,h)
  const {line:l,box:b,poly:p,oval:a}=grid
  let seed=938+v*1987
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return floor(n*seed/4294967296)}
  const ink='#26182e',base='#553251',ridge='#ae5864',cream='#ffefb2'
  function trunk(bark,light){
    const x=mid,y=h-2
    p(ink,x-13,y,x-7,y-5,x-4,y-13,x-7,24,x+4,24,x+5,y-11,x+8,y-5,x+12,y,x+3,y-2,x,y-5,x-4,y)
    p(bark,x-11,y-1,x-5,y-7,x-3,y-13,x-6,24,x+1,24,x+3,y-11,x+7,y-4,x+2,y-6,x-4,y-1,x-3,y-5)
    l(light,x-9,y-2,x-4,y-7,x-2,y-15,x-4,29)
    l(ink,x+8,y-1,x+2,y-7,x,y-12,x+2,y-16)
    l(light,x-4,y-2,x,y-8,x+2,y-6)
    for(const d of [-1,1]){
      l(ink,x,y-16,x+d*13,y-27,x+d*14,y-34)
      l(bark,x,y-17,x+d*12,y-27,x+d*13,y-34)
      l(light,x,y-18,x+d*11,y-27,x+d*12,y-34)
    }
  }
  if(style==='cover')groundcover(grid,w,h,o.kind,profile,rand,phase)
  else if(style==='ore'||style==='cactus'||style==='log')
    harvest(grid,style,z,profile.id?profile:{...profile,...treeColors(o,z)},rand,phase)
  else if(style==='stump'){
    const wood=treeColors(o,z)
    p(ink,1,12,5,8,5,4,16,4,16,8,20,12,15,11,13,14,8,13,6,11)
    p(wood.shade,3,11,6,7,6,5,15,5,15,8,18,11,14,10,12,13,9,12,7,10)
    l(wood.wall,3,11,6,8,6,5);l(wood.glass,13,7,14,9,16,10)
    b(wood.wall,8,6,1,5);b(wood.trim,9,8,1,3)
    a(ink,10,4,7,3);a(wood.trim,10,4,6,2);a(wood.wall,10,4,4,1)
    b(wood.glow,7,3,3);b(ink,10,4,2)
  }else if(style==='grove')grove(grid,w,h,profile,rand,trunk)
  else if(style==='tundra'||style==='highlands'){
    trunk('#68506a','#c79991')
    const frost=style==='highlands'?'#70b3a2':'#bae8fc',shade=style==='highlands'?'#417986':'#7099cd',blue='#40588b',pine='#274264'
    for(let k=4;k>=0;k--){
      const x=mid+(k%2?1:-1),y=4+k*floor((h-28)/4),r=7+round(k*(w-22)/9)
      const bottom=y+16
      p(ink,x-r,bottom,x-r+5,bottom-7,x,y-3,x+r,bottom,x+4,bottom+3,x,bottom+6,x-5,bottom+3)
      p(pine,x-r+2,bottom,x,y,x+r-2,bottom,x,bottom+4)
      p(blue,x-r+2,bottom,x,y,x+2,bottom-3,x-7,bottom+2)
      for(let d=-r;d<=r;d++){
        const z=Math.abs(d)/r
        const top=y-2+round(15*z),bough=round(4*cos(d*.52+k))
        const len=Math.max(2,round((1-z)*12)+2+bough+rand(2))
        b(shade,x+d,top,1,len+2);b(frost,x+d,top,1,len)
        b('#fffcee',x+d,top,1,1+Math.max(0,round(len*(d<0?.66:.24))))
        if(d<0&&rand(8)===0)b('C',x+d,top+len+2,1,1+rand(3))
      }
      for(let i=0;i<r;i++)b(i%3?pine:'Z',x+rand(r*2-5)-r+2,bottom-2+rand(4),2)
    }
    a('Z',mid-9,h-4,6,2);a('C',mid-10,h-5,4,1)
    a('Z',mid+8,h-4,4,2);a('C',mid+7,h-5,3,1)
  }else if(style==='rainforest'||style==='elfwood'){
    const elf=style==='elfwood'
    trunk(elf?'#63478a':'#754459',elf?'#cd8bdf':'#e67b55')
    const leaf=elf?['#291b55','#502b85','#8239a2','#b24dc0','#de7ddd','#ffb5e7']:
      ['#183b43','#176052','#1d8c68','#42b765','#92cf55','#ddf786']
    const r=mid-5,top=floor(h*.4)
    // Long vines hang behind the crown, with roots and fruit lit from above.
    for(const d of [-1,1]){
      for(let i=0;i<3;i++){
        const x=mid+d*(10+rand(r-10)),end=h-(elf?23:11)-rand(12)
        for(let y=top;y<=end;y++){
          const u=x+round(2*sin(y*.26+i))
          b(leaf[0],u,y,2)
          b(leaf[2],u,y)
          if((y+i)%6===0){
            l(leaf[3],u,y,u+d*4,y-1,u+2*d,y+2)
            b(leaf[4],u+d*3,y-1,2)
          }
        }
      }
    }
    // Staggered fans of leaves give the rainforest a split palm silhouette.
    function frond(x,y,z,d,k){
      const rise=5+rand(5),drop=rand(6)+k
      for(let i=0;i<z;i++){
        const q=i/z,u=x+d*i,v=y-round(sin(q*3.14)*rise-q*drop)
        const len=2+round(sin(q*3.14)*7)+rand(2),notch=i%5===0
        b(leaf[0],u,v,1,len+3)
        b(leaf[1],u,v,1,len+1)
        b(leaf[2],u,v,1,notch?2:len)
        b(leaf[3],u,v,1,notch?1:round(len*.56))
        b(leaf[i%3===0?5:4],u,v,1,1+i%2)
      }
    }
    if(elf){
      // Overlapping clusters of violet blossom above a string of lanterns.
      for(let k=2;k>=0;k--){
        for(let i=-k;i<=k;i++){
          const x=mid+i*floor(r/3),y=10+k*9+rand(4)
          const a1=floor(mid*.35)+rand(3)
          a(leaf[0],x,y,a1,9);a(leaf[1],x,y-1,a1-1,8)
          for(let j=0;j<8;j++){
            const u=x+rand(a1*2-6)-a1+3,v=y+rand(10)-6
            a(leaf[2],u,v,4,4);a(leaf[3],u,v-1,4,2)
            b(leaf[4],u-2,v-3,3);b(leaf[5],u-2,v-4,2)
          }
        }
      }
      for(const d of [-1,1]){
        const x=mid+d*floor(mid*.6),y=h-18-(d<0?4:0)
        l(ink,x,32,x,y);l('Y',x-1,32,x-1,y)
        p(ink,x-4,y,x,y-5,x+4,y,x+4,y+4,x,y+8,x-4,y+4)
        p('Y',x-3,y,x,y-3,x+3,y,x+3,y+4,x,y+6,x-3,y+4)
        b('I',x-2,y,5,4);b('W',x-1,y,2,4)
        b('A',x-3,y+4,6);b('l',x,y+7,1,3)
        b('C',x-5,y-3,2);b('l',x+4,y+9)
      }
    }else{
      for(let k=2;k>=0;k--)for(const d of [-1,1]){
        frond(mid-d*3,top-7+k*4,r+rand(4),d,k*2)
        frond(mid,top-6+k*6,r-6+rand(4),d,k*3)
      }
      for(const d of [-1,1])frond(mid,14,12+d*2,d,0)
      for(let i=0;i<5;i++){
        const x=mid-10+rand(21),y=top+5+rand(7)
        a('#9f2944',x,y,2,3);a('#ff5645',x,y-1,2,2);b('Y',x-1,y-2,2)
      }
      for(const d of [-1,1])for(let k=1;k<4;k++){
        const x=mid+d*(8+k),y=h-6
        p(leaf[k],x,y,x+d*(2+k),y-8+k,x+d*(4+k),y-9+k,x+d*2,y+2)
        l(leaf[4],x,y,x+d*(3+k),y-7+k)
      }
    }
  }else if(style==='char'){
    trunk('#402543','#dc513b')
    for(let i=-2;i<=2;i++){
      const x=mid+i*8,y=8+rand(13)
      p(ink,mid-4,h-13,x-4,y+9,x,y,x+4,y+12,mid+5,h-13)
      p('#472044',mid-3,h-16,x-3,y+9,x,y+1,x+1,y+10,mid+1,h-20)
      l('R',x-3,y+12,x,y+1,x+1,y+8)
      l('Y',x-1,y+4,x,y+1)
    }
  }else if(style==='spires'||style==='brimstone'||style==='vent'||style==='basalt'){
    const small=o.kind==='rock',sulfur=style==='brimstone'
    const dark=sulfur?'#572e41':'#2d1b3b',edge=sulfur?'#c88536':'#69528c'
    const light=sulfur?'#fff35f':'#c295cf'
    const y=h-6
    a(ink,mid,y,mid-2,4);a(base,mid,y-1,mid-3,4)
    for(const i of [-1,1,0]){
      const x=mid+i*floor(w*.24),k=x+i*round(w*.1)
      const top=small?3+rand(5):6+Math.abs(i)*round(h*.35)+rand(7)
      const r=small?5:floor(mid*.28)
      p(ink,x-r,y,k-r+1,top+r,k+1,top,k+r,top+r*2,x+r,y+2)
      p(dark,x-r+1,y,k-r+2,top+r,k+1,top+1,k+r-1,top+r*2,x+r-1,y+1)
      p(edge,x-r+2,y-1,k-r+2,top+r,k,top+1,x-1,y-4)
      l(light,x-r+1,y-4,k-r+1,top+r,k,top+1)
      l(base,k,top+r*2,k+r-2,top+r*3,x+r-3,y)
      if(!small){
        for(let j=0;j<13;j++)b(rand(4)?base:light,x+rand(10)-5,y-1-rand(10),1+rand(3))
        l(ridge,x-r+2,y-2,x-r+7,y-12,x+1,y-17,x+4,y-23)
      }
    }
    if(o.vent){
      a(ink,mid,7,8,4);a('R',mid,7,7,3);a('Y',mid,7,6,2);a(cream,mid,6,4,1)
      l('O',mid-4,7,mid,13,mid-3,16);l('Y',mid+2,7,mid+5,12,mid+3,14)
    }
  }else if(style==='industry'){
    // Fit auxiliary boilers outside the door and shop emblems. Existing
    // smoke and lamp sockets target the same facade coordinates as before.
    const copper='#d07843',shine='#ffd37a',metal='#49415f'
    const chimney=({forge:23,bakery:-24,house:13,inn:24})[o.kind]
    const side=chimney<0||o.kind==='bank'||o.kind==='guild'?-1:1
    const x=mid+(chimney??side*(mid-11)),y=h-5
    const top=h-({forge:70,bakery:71,house:68,inn:78}[o.kind]??floor(h*.72))
    b(ink,x-5,top,11,25);b(metal,x-4,top+1,9,24)
    b('#995250',x-3,top+2,3,22);b(copper,x-3,top+4,1,18)
    for(let j=0;j<3;j++){
      const u=top+8*j
      b(ink,x-6,u,13,5);b(copper,x-5,u+1,11,2);b(shine,x-4,u+1,6)
      b(ink,x-3,u+2);b(ink,x+3,u+2)
    }
    for(let i=-1;i<=1;i++)b('R',x-1+3*i,top+5,2,3)
    const u=mid+side*(mid-6),v1=y-33
    for(const [dx,color] of [[-2,ink],[2,ink],[1,ridge],[0,copper],[-1,shine]]){
      l(color,x+dx,top+23,u+dx,top+27,u+dx,y)
    }
    for(let i=0;i<3;i++){
      const h1=v1+14*i
      b(ink,u-3,h1,7,4);b(metal,u-2,h1+1,5,2);b('L',u-2,h1+1,3)
    }
    const axle=mid-side*(mid-10),height=y-(o.kind==='forge'?27:o.kind==='bakery'?18:25)
    b(ink,axle-6,height-13,13,29);b(metal,axle-5,height-12,11,27)
    for(let j=-2;j<=2;j++){
      b(ink,axle-4,height+5*j,9,3);b(j%2?'R':'O',axle-3,height+5*j,6,1)
      b(shine,axle-3,height+5*j,2)
    }
    if(['forge','guild','tower'].includes(o.kind)){
      for(let k=0;k<8;k++){
        const t=k*Math.PI/4
        b(ink,axle+round(7*cos(t))-2,height+round(7*sin(t))-2,5,5)
        b(copper,axle+round(7*cos(t))-1,height+round(7*sin(t))-1,3,3)
      }
      a(ink,axle,height,7,7);a(copper,axle,height,6,6)
      a(ink,axle,height,5,5);a(metal,axle,height,4,4);a(shine,axle,height,2,2)
      b('C',axle-1,height-1,2)
    }else if(['bakery','house','inn'].includes(o.kind)){
      // A dial and a pair of copper hoops around the steam cylinder.
      for(const i of [-13,12]){
        b(ink,axle-7,height+i,15,5);b(copper,axle-6,height+i+1,13,2)
        b(shine,axle-4,height+i+1,6)
      }
      a(ink,axle,height-5,6,6);a(copper,axle,height-5,5,5)
      a(ink,axle,height-5,4,4);a(cream,axle,height-5,3,3)
      l('B',axle-1,height-4,axle+2,height-7)
      b(ink,axle-1,height-6,2,2)
    }else{
      for(const d of [-1,1]){
        b(copper,axle+4*d,height-12,1,26)
        b('I',axle+4*d,height-9,1,6)
      }
    }
  }
  let image=grid.finish()
  if(style==='industry'){
    const overlay=image
    image=document.createElement('canvas');image.width=w;image.height=h
    const ctx=image.getContext('2d')
    ctx.drawImage(src,0,0);ctx.drawImage(overlay,0,0)
  }
  frames.set(key,image)
  return image
}

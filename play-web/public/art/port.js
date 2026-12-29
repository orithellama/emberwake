import {surface} from './actors.js'

import {portSeal} from './port-seals.js'

const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const cache=new Map()
export const portProps=new Set(['gate','banner','lantern','crates'])

function gate(grid,style,p,f){
  const {box:b,line:l,poly:a,oval:e,stamp}=grid
  const {ink,wall,shade,trim,glass,glow}=p
  const tech=['foundry','refinery','neon'].includes(style)
  const grove=style==='grove'||style==='orchard'
  // Keep the original passage and lantern sockets. Towers flank the road
  // even on worlds with a freestanding beam instead of a stone arch.
  if(tech){
    a(ink,18,11,27,11,31,15,51,15,55,11,64,11,64,34,58,34,52,26,30,26,24,34,18,34)
    b(wall,20,17,42,6);b(shade,20,20,42,3);b(trim,20,16,42)
    for(const x of [23,47])for(let k=0;k<3;k++){
      l(glass,x+k*4,22,x+3+k*4,19)
      b((k===f?glow:trim),x+k*4+1,24,3)
    }
    if(style==='neon'){
      l(trim,16,6,29,6,32,9,50,9,53,6,66,6)
      b(glass,31,11,20)
    }else for(const y of [13,14])l(y===13?trim:shade,22,y-6,32,y,50,y,60,y-6)
  }else{
    a(ink,16,15,26,15,41,8,56,15,66,15,66,41,60,41,51,29,44,26,38,26,31,29,22,41,16,41)
    a(shade,18,16,27,16,41,9,55,16,64,16,63,38,51,27,41,24,31,27,19,38)
    a(wall,18,17,25,17,41,10,57,17,64,17,64,26,49,22,33,22,18,26)
    l(trim,20,16,26,16,41,9,56,16,62,16)
    l(trim,21,38,31,27,38,24,44,24,51,27,61,38)
    l(glass,19,27,30,23,52,23,63,27)
    for(const x of [24,28,32,50,54,58]){
      const y=20+Math.floor(Math.abs(x-41)/6)
      b(shade,x,y-3,2,3);b(trim,x,y-4,2)
    }
    if(style==='tundra')for(let x=25;x<58;x+=4){
      const y=26+Math.floor(Math.abs(x-41)*.37)
      l(trim,x,y-3,x,y+((x*3)%5));b(glow,x,y-3)
    }
    if(grove)for(const d of [-1,1]){
      l(glass,41+d*6,14,41+d*9,11,41+d*18,11,41+d*19,8)
      for(let i=0;i<4;i++)e(i%2?trim:glow,41+d*(7+i*3),12-i%2*3,1,1)
    }
  }
  const crestY=tech?18:17
  e(ink,41,crestY,9,9);e(trim,41,crestY,8,8)
  e(shade,41,crestY,7,7);e(ink,41,crestY,6,6)
  stamp(38,crestY-3,portSeal(style),{x:trim,o:glow})
  b(glow,38+f*2,crestY-8,2)
  for(const x of [13,69]){
    b(ink,x-9,23,19,40);b(shade,x-8,25,17,35);b(wall,x-7,25,11,34)
    // Narrow vertical seams on metal piers, staggered masonry elsewhere.
    if(tech){
      for(const dx of [-7,6]){
        b(ink,x+dx,27,2,32);b(glass,x+dx,29,1,27)
        b(glow,x+dx,31+f*6,1,4)
      }
    }else{
      for(let j=0;j<8;j++){
        const y=28+4*j
        b(shade,x-7,y,11);b(shade,x+(j%2?-4:1),y,1,4)
        b(trim,x-7,y+1,j%3+1)
        b(wall,x+5,y+1,2)
      }
    }
    for(const y of [29,41,57]){
      b(ink,x-10,y,21,3);b(wall,x-9,y,19);b(trim,x-7,y,7)
    }
    b(ink,x-11,59,23,6);b(shade,x-10,60,21,3);b(wall,x-10,60,13,2);b(trim,x-9,60,6)
    for(const y of [36,52]){
      e(ink,x,y-1,4,4);b(ink,x-4,y-1,9,5)
      b(glass,x-2,y-3,5,6);b(glow,x-2,y-2,2,4)
      b(trim,x+1,y-2,2,f===1?3:4);b(shade,x,y-3,1,6)
      b(ink,x-5,y+3,11,2);b(trim,x-4,y+3,7)
      b(shade,x-7,y,2);b(wall,x+5,y-3,2)
    }
    if(tech){
      const refinery=style==='refinery'
      b(ink,x-10,10,21,18);b(shade,x-9,11,19,16)
      b(wall,x-8,11,14,14);b(trim,x-8,12,2,11)
      for(let i=0;i<3;i++)b((i===f?glow:glass),x-4,14+i*3,8,2)
      for(const u of [x-5,x+5]){
        const y=refinery?(u<x?3:7):style==='neon'?1:5
        b(ink,u-3,y,7,12-y);b(wall,u-2,y+1,4,11-y)
        b(trim,u-3,y,7,2);b(glow,u-2,y,2);b(glass,u-3,y+4,7)
      }
      if(refinery){
        e(ink,x,17,7,7);e(trim,x,17,6,6);e(shade,x,17,5,5)
        e(glass,x,18,5,4);e(glow,x-2,15,1,1)
        b(glow,x+2,19-f,1,1)
      }
    }else if(style==='bastion'){
      b(ink,x-11,14,23,12);b(wall,x-10,15,21,8)
      for(const u of [x-8,x,x+8]){
        b(ink,u-3,8,7,9);b(wall,u-2,9,5,7);b(trim,u-2,9,5,2)
        b(shade,u+1,11,2,6);b(ink,u,18,2,4)
      }
    }else if(style==='reef'){
      // A spiral shell over a fan of tidal fins.
      for(const d of [-1,1])for(let i=0;i<3;i++){
        const u=x+d*(4+i*4),y=3+i*5
        a(shade,x,24,u,y,u,18)
        l(trim,x,24,u,y)
      }
      e(ink,x,17,9,8);e(glass,x,17,8,7)
      l(trim,x-8,16,x-4,11,x+3,11,x+6,15,x+5,19,x,21,x-4,18,x-2,15,x,15)
      b(glow,x-1,16,2,2)
    }else if(style==='crypt'){
      a(ink,x-11,23,x-9,4,x-5,12,x,2,x+5,12,x+9,4,x+11,23)
      e(shade,x,18,9,8)
      e(trim,x,15,6,7);e(shade,x+2,14,6,6)
      b(glow,x+4,13,1,4);b(glow,x+3,14,3)
    }else if(style==='quarry'){
      for(const d of [-1,1,0]){
        const u=x+6*d,y=d===0?2:11
        a(ink,u-5,24,u-5,y+5,u,y,u+5,y+5,u+5,24)
        a(glass,u-4,23,u-4,y+6,u,y+1,u+3,y+6,u,23)
        l(glow,u-4,y+5,u,y+1,u-1,16);l(trim,u+3,y+6,u+1,22)
      }
    }else{
      const slope=grove?8:2
      for(let j=0;j<(style==='grove'?2:1);j++){
        const y=24-j*10,r=12-j*4,tip=slope-j*5
        a(ink,x-r,y,x-6,y-7,x,tip,x+6,y-7,x+r,y)
        a(shade,x-r+2,y-1,x,tip+2,x+r-2,y-1)
        a(style==='tundra'?trim:glass,x-r+2,y-2,x,tip+2,x+2,y-2)
        l(trim,x-r+1,y-1,x,tip+1,x+r-1,y-1)
        l(glow,x-r+2,y-2,x-3,tip+5)
        for(let row=1;row<=3;row++){
          const span=2*row+1,u=x-span,v=y-15+row*4
          if(v<=tip+3)continue
          b(shade,u,v,span*2)
          b(trim,u,v-1,2);b(glass,u+3,v-1,span-1)
          b(wall,x+3,v+1,2)
        }
      }
      e(trim,x,slope,2,2);b(glow,x-1,slope-1,2,2)
      if(style==='orchard'){
        l(ink,x,8,x,2);b(glass,x,2,7,3);b(trim,x,2,5)
        b(glass,x+7,2+(f%2),2,2)
      }
      if(style==='aerie')for(const d of [-1,1]){
        a(trim,x+d*5,17,x+d*12,11,x+d*9,19,x+d*4,22)
        l(glow,x+d*4,19,x+d*11,13)
      }
    }
    b(ink,x-11,24,23,4);b(wall,x-10,25,21,2);b(trim,x-10,25,18)
    b(glow,x-8,25,4);b(shade,x+5,26,6)
  }
}

function banner(grid,style,p,f){
  const {box:b,poly:a,line:l,stamp,oval:e}=grid
  const {ink,shade,wall,glass,trim,glow}=p
  const wave=[0,1,0,-1][f]
  e(ink,9,36,6,2);b(wall,5,35,9,2);b(trim,6,35,5)
  b(shade,8,3,3,33);b(trim,8,3,1,31)
  if(['crypt','quarry','tundra'].includes(style)){
    a(ink,3,34,3,11,9,1,15,11,15,34)
    a(shade,4,33,4,12,9,3,14,12,14,33)
    a(wall,4,13,9,3,9,31,4,33)
    l(trim,4,30,4,12,9,3);l(glass,5,12,9,6,13,12)
    b(ink,3,13,13,12);b(trim,3,13,13);b(trim,3,24,13)
    stamp(6,15,portSeal(style),{x:glass,o:glow})
    b(glow,8,8+wave,3);b(glow,9,7+wave,1,3)
    b(ink,2,31,15,6);b(wall,3,32,13,3);b(trim,3,32,10)
    b(ink,6,26,1,4);b(ink,12,26,1,4)
    return
  }
  if(['foundry','refinery','neon'].includes(style)){
    b(ink,2,5,15,22);b(wall,3,6,13,20);b(shade,6,6,10,20);b(ink,4,8,11,16)
    b(trim,3,6,11);b(glow,7,3,5);b(glass,4,9,11)
    if(style==='neon'){
      l(trim,2,28,1,28,1,7,5,3,6,3)
      l(glass,12,3,17,8,17,26,14,29)
    }else{
      b(trim,4,2,2,4);b(trim,13,2,2,4)
      b(shade,5,27,3,8);b(shade,11,27,3,8)
    }
    stamp(6,12,portSeal(style),{x:trim,o:glow})
    for(let i=0;i<4;i++)b(i===f?glow:glass,4+i*3,21,2)
    b(ink,3,33,13,4);b(shade,4,34,11,2);b(trim,4,34,6)
    return
  }
  e(trim,9,3,2,2);b(glow,8,2,2)
  const x=3+wave
  a(ink,2,6,16,6,x+13,27,x+6,23,x-1,27)
  a(glass,3,8,15,8,x+12,25,x+6,21,x,25)
  b(ink,4,10,11,11);stamp(6,12,portSeal(style),{x:trim,o:glow})
  b(trim,1,6,17,2);b(glow,2,6,7)
  b(trim,x,23,1,5);b(trim,x+12,23,1,5)
  if(style==='aerie'||style==='reef'){
    for(const d of [-1,1]){
      l(trim,9+d*3,6,9+d*8,1,9+d*7,5)
      b(glow,9+d*6,4)
    }
  }
  b(trim,4,9,9);b(trim,5,21,9)
  b(glass,7,30,5,3);b(trim,7,30,5)
}

function lamp(grid,style,p,f){
  const {box:b,line:l,poly:a,oval:e}=grid
  const {ink,shade,wall,glass,trim,glow}=p
  const tech=style==='neon'||style==='refinery'
  b(ink,3,5,4,32);b(wall,4,6,2,30);b(trim,4,7,1,26)
  b(shade,1,33,8,5);b(wall,1,34,6,2);b(trim,2,33,6)
  l(ink,5,14,12,7);l(ink,4,3,12,3,13,11)
  b(wall,3,4,12,2);b(trim,2,3,13)
  for(const v of [6,25,31]){
    b(ink,2,v,6,3);b(shade,3,v,4,2);b(trim,3,v,3)
  }
  b(glow,3,3,5);b(trim,6,11,2);b(trim,8,9,2)
  b(ink,11,11,5,11)
  if(tech)b(glass,10,9,7,12)
  else if(['foundry','bastion','grove'].includes(style)){
    b(glass,10,12,7,8);a(wall,8,12,13,8,17,12);b(trim,9,12,8)
    b(ink,9,19,9,2);b(trim,10,19,6)
  }else if(style==='reef'||style==='crypt'){
    e(glass,13,15,4,5);b(trim,11,10,5)
    b(glass,11,23,1,3);b(trim,15,22,1,3)
  }else a(glass,9,15,13,8,17,15,13,22)
  b(glow,11,13,4,6);b(trim,12,20,3);b(glow,13,21,1,2)
  b('#ffffff',12,14+(f&1),2,3)
}

function freight(grid,style,p){
  const {box:b,line:l,oval:e}=grid
  const {ink,shade,wall,glass,trim,glow}=p
  const industrial=['quarry','foundry','refinery','neon'].includes(style)
  for(const [x,y] of [[15,11],[1,8],[12,16]]){
    b(ink,x,y-7,14,15);b(shade,x+1,y-6,12,13);b(wall,x+1,y-6,9,11)
    b(trim,x+1,y-6,12);b(trim,x+1,y-5,1,8)
    b(ink,x+3,y-3,8,7)
    if(industrial){
      b(glass,x+4,y-2,6,4);b(glow,x+4,y-2,4)
      b(trim,x+3,y+5,4)
    }else{
      l(wall,x+3,y+3,x+10,y-4);l(trim,x+3,y+2,x+10,y-5)
      l(wall,x+3,y-3,x+10,y+4)
      e(glass,x+7,y,2,2);b(glow,x+6,y-1,2)
    }
  }
}

const props={gate,banner,lantern:lamp,crates:freight}
export function portSprite(src,kind,style,profile,frame){
  const f=reduced?.matches||kind==='crates'?0:frame&3
  const key=profile.id+'/'+style+'/'+kind+'/'+f
  if(cache.has(key))return cache.get(key)
  const grid=surface(src.width,src.height)
  props[kind](grid,style,profile,f)
  const sprite=grid.finish()
  cache.set(key,sprite)
  return sprite
}

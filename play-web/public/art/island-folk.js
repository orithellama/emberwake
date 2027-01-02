import {surface} from './actors.js'

const {round,abs}=Math
const ink='#211730',ivory='#fff7ce',gold='#ffcf63'
const tones=s=>s.split(' ').map(c=>'#'+c)
const styles={}
for(const [folk,port,stone,skin,cloth] of [
  ['goblin','foundry','713044 c65b32 ffbe48 51dbc8 fff7a4','356440 6aba57 b1eb68','bf4132 8e314d b86b31 287365'],
  ['elf','grove','234968 218367 f3c665 7ded98 fffad2','ae6371 f5b08f ffe3b4','237b5e 3973a1 963d78 599949'],
  ['troll','bastion','3c365e 77619a f0b290 83dbf0 f8f6ff','51436f 787bbb b6bcf2','98464a 2f6482 6c397a 92685b'],
  ['tidekin','reef','23487b 28999d ff9376 8afae4 fff9d2','275387 3da7b2 8af4d4','3c6baf 984882 227686 c95b57']
]){
  const [shade,wall,trim,glass,glow]=tones(stone)
  styles[folk]={id:folk,folk,port,ink,shade,wall,trim,glass,glow,skin:tones(skin),cloth:tones(cloth)}
}
export const folkStyle=id=>id&&Object.hasOwn(styles,id)?styles[id]:null
const sides=[-1,1]

// One face rig serves the walking sprite and the larger, speaking portrait.
// The origin is at eye height, so horns, ears and braids rise together.
export function folkFace(grid,style,v,cx,cy,scale=1,dir=0,wave=0,blink=false,talk=false){
  const {folk,skin:[dark,skin,light],cloth,glass}=style
  const x=u=>cx+round(u*scale),y=t=>cy+round(t*scale)
  const b=(c,u,t,w=1,h=1)=>grid.box(c,x(u),y(t),x(u+w)-x(u),y(t+h)-y(t))
  const a=(c,u,t,w,h)=>grid.oval(c,x(u),y(t),round(w*scale),round(h*scale))
  const points=xy=>xy.map((n,i)=>i%2?y(n):x(n))
  const l=(c,...xy)=>grid.line(c,...points(xy)),p=(c,...xy)=>grid.poly(c,...points(xy))
  const goblin=folk==='goblin',elf=folk==='elf',troll=folk==='troll'
  const side=dir===1||dir===3,back=dir===2,look=side?2:0
  const hair=['#fff0ab','#d58558','#dcdbff','#93ebbc'][v],cap=cloth[v]
  const w=troll?8:elf?5:6
  if(elf){
    a('#99617a',0,0,7,8);a(hair,-1,-1,6,7)
    for(const d of sides){
      l(hair,d*6,1,d*7,5,d*6+wave,9)
      b(gold,d*6+wave,8,2);b(glass,d*6+wave,9)
    }
  }
  for(const d of sides){
    if(goblin||elf){
      const tip=elf?-5:-2
      p(dark,d*4,-2,d*11,tip,d*8,2,d*4,3)
      p(skin,d*4,-2,d*10,tip,d*7,1,d*4,2)
      l(light,d*5,-2,d*10,tip)
      l('#db7d5f',d*6,0,d*(elf?8:7),elf?-3:-1)
      if(d===-1||v%2)b(gold,d*8,1,1,2)
    }else if(troll){
      p('#a45e58',d*4,-3,d*10,-4,d*10,-10,d*8,-7,d*4,-6)
      p('#f2b177',d*5,-4,d*9,-5,d*10,-10,d*8,-6,d*5,-6)
      l(ivory,d*7,-6,d*10,-10)
    }else{
      // Coral fronds and translucent cheek fins.
      for(let i=0;i<3;i++){
        const u=d*(10-i),t=-6+i*4+wave
        p('#bb466c',d*4,-3+i*2,u,t,d*7,3)
        l('#ff966e',d*5,-2+i*2,u,t);b(ivory,u,t)
      }
    }
  }
  a(dark,0,0,w,5);a(skin,0,-1,w-1,5);a(light,-1,-2,w-2,3)
  if(troll){
    b(dark,-7,0,15,6);b(skin,-6,1,13,4)
    for(const d of sides){
      p(dark,0,-4,d*2,-8,d*6,-8,d*8,-3,d*5,-1)
      p('#a290c7',d*2,-5,d*3,-8,d*6,-7,d*7,-4)
      b('#d6daff',d*3,-8,2)
    }
    b(dark,-1,-9,3,5);b(light,-1,-9,2,3)
  }else if(goblin){
    p(cap,-6,-3,-4,-7,2,-10,8+wave,-8,5,-6,6,-3)
    l('#ffb14c',-5,-5,-3,-7,2,-9,6,-8)
    b(ink,-6,-5,13,2);b(gold,7+wave,-8,2,2)
    if(!back)for(const d of sides){
      const u=d*3+look
      a(gold,u,-4,2,2);a(ink,u,-4,1,1);b(glass,u-1,-5,2,2);b(ivory,u-1,-5)
    }
  }else if(elf){
    const leaf=style.wall
    p(hair,-6,-2,-5,-7,0,-9,5,-6,6,-3,3,-4,-1,-2,-3,-4)
    l('#ad6a64',-5,-3,0,-5,5,-3)
    for(const d of sides){
      p(leaf,0,-4,d*4,-9,d*6,-9,d*5,-6)
      l('#b8f69b',0,-4,d*5,-8)
    }
    a(gold,look,-4,1,2);b(ivory,look,-5)
  }else{
    for(let i=-2;i<=2;i++){
      const u=i*2,t=-9+abs(i)*2
      p('#d5536b',u-2,-3,u+wave,t,u+2,-3)
      b('#ffb073',u+wave,t,1,4);b(ivory,u+wave,t)
    }
    l('#ffba71',-5,-4,0,-2,5,-4);b(ivory,look-1,-4,3,2)
  }
  if(back){
    a(elf?hair:dark,0,0,w-1,4)
    l(elf?ivory:skin,-4,0,-2,1,3,1)
    return
  }
  for(const d of sides){
    const u=look+d*(side?2:3)
    b(ink,u-1,-1,2,blink?1:3)
    if(!blink){
      b(ivory,u-1,-1)
      b(goblin?gold:glass,u,1)
    }
    if(troll)l(dark,u-d,-2,u+d*2,-3)
    if(!elf)b(light,u-1,2,2)
  }
  if(goblin||troll){b(dark,look-1,1,3,2);b(light,look-1,1,2)}
  if(talk){b(ink,look-1,3,3,2);b('#ff8c7c',look,4,2)}
  else b(dark,look-1,3,3)
  if(troll||goblin)for(const d of sides){
    const u=look+d*(troll?4:2)
    p(ivory,u,4,u+d,4,u+d,troll?1:3)
  }
}

const figures=new Map()
export function folkFigure(style,o,f){
  const v=(o.citizen?.variant??o.v)&3,dir=o.facing||0
  const key=[style.folk,v,dir,Number(!!o.walking),f&3].join('/')
  if(figures.has(key))return figures.get(key)
  const g=surface(24,30,dir===3,true),{box:b,oval:a,line:l,poly:p}=g
  const {folk,cloth,trim,shade,skin}=style
  const wave=[0,1,0,-1][f&3],stride=o.walking?wave:0
  const bob=o.walking?f%2:Number(f===2)
  const y=(folk==='goblin'?15:folk==='troll'?13:12)-bob
  const w=folk==='troll'?7:folk==='elf'?4:5,coat=cloth[v]
  const side=dir===1||dir===3
  for(const d of sides){
    const x=side?11+d*(1+stride*4):11+d*3+stride
    const boot=26-Number(d*stride<0)
    b(ink,x-1,24,3,boot-21);b(shade,x-1,boot,3,2);b(trim,x-1,boot,2)
  }
  p(shade,12-w,y+3,12+w,y+3,13+w-stride,26,12,25,11-w-stride,26)
  b(coat,12-w,y+4,w*2,24-y-4)
  l(trim,12-w,24,12,25,12+w,24)
  for(const d of sides){
    const x=12+w*d-(side?2*d*stride:0),u=y+6+stride*d
    a(shade,x,u,2,3);b(coat,x-1,u-1,3,2);b(trim,x-1,u+1,3)
    b(skin[1],x-1,u+2,2,2)
    if(folk==='troll'){a('#463753',x,u-1,3,3);b(trim,x-2,u-2,4);b(ivory,x-1,u-3,2)}
  }
  if(folk==='tidekin')p(ivory,7,17,16,17,12,23)
  l(trim,9,y+4,12,y+7,15,y+4)
  b(ink,12-w,22,w*2,2);b(gold,11,22,3,2);b(ivory,11,22)
  folkFace(g,style,v,11,y,1,dir,wave,f===3&&v===1)
  const sprite=g.finish()
  figures.set(key,sprite)
  return sprite
}

export function folkBust(style,variant,size){
  const v=variant&3
  return (blink,talk)=>{
    const g=surface(size,size)
    g.oval(style.shade,20,42,20,10);g.oval(style.cloth[v],20,42,18,9)
    g.line(style.trim,5,35,20,41,35,35)
    g.oval(gold,20,38,3,3);g.oval(style.glass,20,38,2,2);g.put(ivory,19,37)
    folkFace(g,style,v,20,22,1.75,0,0,blink,talk)
    return Uint32Array.from(g.cells,c=>c?parseInt(c.slice(1),16):0)
  }
}

import {creatureSurface,hitFlash} from './actors.js'
import {wildSprite} from './wild-monsters.js'

// The feet, body and head follow the same animation clocks as the local
// wildlife. The extra space belongs to regalia, wings and spell effects.
const bodies={
  bandit:['goblin','bomb'],brood:['spider','void'],stag:['deer'],knight:['knight'],
  mammoth:['mammoth'],maw:['giant'],dragon:['dragon'],heron:['hawk'],
  sable:['elf','staff'],leviathan:['wyrm'],eater:['ghost'],executioner:['knight']
}
const frames=new WeakMap()
const {round,sin,cos,PI}=Math
const sides=[-1,1]

export function guardianSprite(profile,f=0,dir=1,pose=''){
  let cache=frames.get(profile)
  if(!cache){cache=new Map();frames.set(profile,cache)}
  const {form,color:c,shade:d,hidden}=profile,left=dir===3
  const [shape,crest]=bodies[form],wind=pose==='windup',land=pose==='land'
  const action=wind?'windup':land?'land':pose==='hit'?'hit':''
  const key=(f%12)+'/'+left+'/'+action
  if(cache.has(key))return cache.get(key)
  const sprite=creatureSurface(67,55,left)
  const {box:b,line:l,poly:p,oval:o}=sprite
  const t=f*PI/6,s=round(sin(t)*2),beat=round(cos(t)*3)
  const hw=shape==='giant'||shape==='mammoth'
  const x0=hw?8:13,y0=hw?12:18
  const y=y0+22+(wind?round(f/5):land?round(3-f/4):round(s/2))
  const glow=wind?'W':c
  function gem(x,y,size=4,light=glow){
    p('P',x,y-size-1,x+size,y,x,y+size+1,x-size,y)
    p(light,x,y-size,x+size-1,y,x,y+size,x-size+1,y)
    l('W',x,y-size+1,x-size+2,y,x,y)
    b('C',x,y-1)
  }
  function crown(x,y){
    p('H',x-9,y-8,x-4,y-3,x,y-10,x+4,y-3,x+9,y-8,x+7,y,x-7,y)
    l('F',x-9,y-8,x-4,y-3,x,y-10,x+4,y-3,x+9,y-8)
    b('Y',x-7,y-2,15,3);gem(x,y-2,3)
  }
  function lantern(x,y){
    l('O',x-3,y-4,x,y-8,x+3,y-4)
    b('B',x-4,y-5,9,11);b('Y',x-4,y-5,9,2);b('Y',x-3,y+4,7)
    b(d,x-3,y-3,7,7);gem(x,y,3)
    l('I',x-3,y+5,x,y+7,x+3,y+5)
  }
  if(form==='sable'||form==='bandit'||form==='knight'){
    const hem=form==='sable'?'q':'B'
    p(hem,31,y-10,17,y-4,5,y+10+s,18,y+6,12,y+12,40,y+7)
    l('Y',31,y-9,17,y-3,6,y+9+s,19,y+5,14,y+11,37,y+6)
    l('P',28,y-5,17,y+4,24,y+3,21,y+7)
  }
  for(const a of sides){
    if(form==='brood'){
      const v=y-25+a*beat
      l(d,33,y-2,33+a*17,v+7,33+a*28,v+4,33+a*30,y+2)
      l(c,33,y-3,33+a*17,v+6,33+a*28,v+3,33+a*30,y+1)
      l('I',33+a*8,y-9,33+a*18,y-6,33+a*29,y-10)
      l('I',33+a*17,v+6,33+a*18,y-6,33+a*20,y+4)
      gem(33+a*28,v+4,3)
    }
    if(form==='mammoth'||form==='maw'){
      const x=29+a*12
      for(let i=0;i<3;i++){
        const u=x+i*5,h=y-24+a*2+i%2*4
        if(form==='mammoth'){
          p(d,u-5,h+14,u-2,h,u+3,h+7,u+6,h+14)
          p(c,u-3,h+9,u-2,h,u+3,h+7);l('W',u-2,h,u-4,h+9)
        }else{
          b('P',u-2,h+3,5,15);b('L',u-2,h+4,4,3);b('V',u,h+4,2,3)
          p(c,u-1,h+3,u-3,h-3+beat,u,h-1,u+2,h-5-s,u+1,h+3)
        }
      }
    }
    if(form==='leviathan'){
      for(const i of [0,1]){
        const x=33+a*(24-i*4),h=20+i*12+beat*a
        const strand=[33,50,x,49,x+a*5,h+6,x,h-3,x-a*4,h]
        for(let k=-3;k<=3;k++){
          const points=strand.map((v,j)=>j%2?v:v+k)
          l(k===3?'P':k===-3?c:d,...points)
        }
        gem(x-a*4,h,4)
        for(let j=0;j<4;j++)b('I',x+a*(5-j),h+8+j*4,2,2)
      }
    }
    if(form==='heron'||form==='dragon'){
      const top=wind?6:11+beat*2
      const x=33+a*30
      p(d,33,36,x,top,x-a*4,32,x-a*11,27,x-a*15,39,33,44)
      l(c,33,35,x,top,x-a*4,31,x-a*11,26,x-a*15,38)
      for(let i=0;i<4;i++){
        const u=x-a*i*4
        const h=top+i*3+1
        p(form==='heron'?c:'B',u-a*5,h+4,u,h,u-a*4,h+16)
        l(form==='heron'?'W':'O',u-a*5,h+4,u,h,u-a*4,h+16)
      }
    }
    if(form==='eater'){
      const x=33+a*25,h=29+s*a
      p('P',33,26,x-5*a,h-9,x+3*a,45,33+a*11,41,33+a*8,52,33,41)
      l(d,33,25,x-5*a,h-10,x+4*a,45,33+a*10,40,33+a*8,51)
      l(c,33+a*13,h-14,x,h-21,x+4*a,h-19,x,h-14,x,h-6)
      lantern(x,h)
    }
    if(form==='executioner'){
      const x=33+24*a,h=18+a*beat
      b('N',x-3,h-5,7,18);b(d,x-2,h-4,5,12);b('l',x-2,h-4,5,2)
      for(let i=0;i<4;i++)b(c,x-1,h+i*3,3,2)
      l(c,x,h+12,x,h+18,33+12*a,h+24)
      l('l',x+3*a,h+7,x+5*a,h-4,x+5*a,h-8)
    }
  }
  // Keep native pixel proportions and edges at every camera zoom.
  const offset=(...points)=>points.map((n,i)=>n+(i%2?y0:x0))
  wildSprite({
    line:(color,...points)=>l(color,...offset(...points)),
    poly:(color,...points)=>p(color,...offset(...points)),
    box:(color,x,y,...size)=>b(color,x+x0,y+y0,...size),
    oval:(color,x,y,...size)=>o(color,x+x0,y+y0,...size)
  },{shape,crest,color:c,shade:d},f,action)
  if(form==='bandit'){
    crown(31,y-12)
    const h=y-4+s-(wind?5:0)
    l('P',21,y+5,14,h,7,h);b('P',3,h-2,15,5);b('i',3,h-2,14,3)
    b('I',3,h-2,3,4);b('O',7,h-2,2,4);b('Y',13,h,2,3)
    if(wind)gem(3,h,3,'Y')
  }else if(form==='stag'){
    for(const a of sides){
      const u=41+13*a,h=y-27
      l('i',40,y-10,u,h+4,u+a*3,h-6)
      l('I',41,y-10,u+a,h+4,u+a*4,h-6)
      l('I',41+8*a,h+9,41+6*a,h+2,41+6*a,h-3)
      for(let i=0;i<3;i++){
        const x=u-a*i*4,v=h+i*5
        p('s',x,v,x+6*a,v-3,x+4*a,v+1)
        b(c,x+4*a,v-2,2)
      }
    }
    gem(41,y-14,4)
    gem(29,y+1,wind?5:3)
  }else if(form==='knight'){
    const x=25+(wind?7:0)
    p('L',x-9,y-8,x,y-12,x+9,y-8,x+7,y+4,x,y+10,x-7,y+4)
    p('U',x-7,y-7,x,y-10,x+7,y-7,x+5,y+3,x,y+8,x-5,y+3)
    l(c,x-6,y-7,x,y-3,x+6,y-7);gem(x,y-1,wind?6:4)
  }else if(form==='maw'){
    const h=y-3
    o('N',33,h,10,8);o('B',33,h,9,6);o(c,33,h,7,5)
    for(let x=27;x<41;x+=4){
      p('L',x-2,h-5,x+2,h-6,x,h-1)
      p('I',x-2,h+5,x+2,h+5,x,h+1)
    }
    b(glow,30,h-1,7,2)
  }else if(form==='eater'){
    crown(33,21+s)
    o('N',34,34+s,6,6);gem(34,34+s,5)
  }else if(form==='heron'){
    const h=wind?34:34+s
    p('O',39,h-4,58,h-1,39,h)
    l('F',39,h-4,58,h-1)
    o('Y',36,h-16,10,2);o('N',36,h-16,8,1);gem(36,h-17,3)
  }else if(form==='sable'){
    crown(31,y-17)
    for(let i=0;i<3;i++)gem(10+i*5,23+round(sin(t+i*1.7)*5),3)
  }else if(form==='executioner'){
    b('N',23,y-16,18,7);b('q',24,y-15,16,3);b(c,28,y-14,12);b('W',32,y-14,2)
    p('P',44,y+1,60,y-20,62,y-13,48,y+3);l(c,44,y+1,60,y-20,61,y-14,48,y+3)
    l('W',46,y+1,59,y-16)
  }
  if(wind||hidden)for(let i=0;i<6;i++){
    const x=33+round(28*cos(t+i*2)),h=25+round(19*sin(t+i*2))
    b(c,x-1,h,3);b(c,x,h-1,1,3);b('W',x,h)
  }
  const result=sprite.finish()
  if(action==='hit')hitFlash(result,f)
  cache.set(key,result)
  return result
}

import {roamer} from './roaming.js'
import {actor,surface,hitFlash} from './actors.js'
import {wildSprite} from './wild-monsters.js'
import {raiderSprite} from './raiders.js'
import {shoreSprite} from './shore-life.js'

// Species definitions live for the entire session. Keep only recent cels
// across all native species and ranks instead of one permanent sheet each.
const cache=new Map(),skins=new WeakMap()
let nextSkin=0
const {round,sin,cos,PI}=Math
function remember(key,image){
  if(cache.size>=768)cache.delete(cache.keys().next().value)
  cache.set(key,image)
  return image
}

// Draw one family per skeleton. Native colors carry through the eyes,
// charge flares, projectile trails and nameplates on each world.
export function frontierSprite(native,frame=0,dir=1,pose=''){
  if(native.skin&&!native.veteran)native=native.skin
  if(!skins.has(native))skins.set(native,nextSkin++)
  const f=native.yield?frame%4:frame%12,left=dir===3
  const action=['idle','windup','rush','hit','stun','land'].includes(pose)?pose:''
  const key=skins.get(native)+'/'+f+'/'+left+'/'+action
  if(cache.has(key)){
    const image=cache.get(key)
    cache.delete(key);cache.set(key,image)
    return image
  }
  const {color:c,shade:d,shape,crest}=native
  // Level-scaled hunters share their original animation sheets.
  if(shape==='demon'||shape==='crawler'||shape==='hellBeast')
    return remember(key,actor(shape,0,f,dir,action||'chase'))
  const large=shape==='giant'||shape==='mammoth'
  // Leave headroom for antlers and wing tips without moving the foot origin.
  const canvas=native.family==='dragonZombie'?surface(59,52,left,true,2,5):native.yield?surface(31,19,left):
    surface(large?55:native.wild?45:43,large?48:native.wild?42:40,left,true,2,5)
  const {box:b,line:l,poly:p,oval:o,finish}=canvas
  const t=f*PI/6,wind=action==='windup',rush=action==='rush'
  const pulse=round(sin(t)),lift=round(cos(t)*2),walk=!action||rush
  const y=wind?22+round(f/5):action==='stun'?24:action==='land'?21+round((11-f)*.3):21+pulse
  const eye=wind?'A':'F'
  const spark=(x,v)=>{
    b(c,x-2,v,5);b(c,x,v-2,1,5);b('C',x,v)
  }
  // An unfurling pennant behind the body and one gold stitch per rank make
  // the veteran bands recognisable at a distance, even with labels hidden.
  if(native.veteran){
    const h=(large?15:12)+pulse
    p('B',19,h+1,11,h-3,2,h-2+lift,6,h+1+lift,2,h+4+lift,10,h+3,19,h+6)
    l('R',19,h,11,h-3,2,h-2+lift)
    l('Y',4,h+4+lift,10,h+3,17,h+5)
    for(let i=0;i<native.veteran;i++)b('F',6+i*2,h-1+round(lift*(1-i/3)),1,2)
  }
  if(native.shore){
    shoreSprite(canvas,native,f,action)
  }else if(shape==='raider'){
    raiderSprite(canvas,native,f,action)
  }else if(shape==='cavern'){
    const v=y-2-(native.flies?3+lift:0),dx=rush?3:0
    const light=wind?'F':c
    if(native.form==='widow'){
      for(const s of [-1,1])for(let n=0;n<4;n++){
        const tip=round(2*sin(t+n*2)),i=19+s*(16-n),h=v-11+n*5
        l('N',19+s*5,v,i-s*4,h,i+s,30+tip)
        l(d,19+s*5,v-1,i-s*4,h-1,i,29+tip)
        b(c,i-s*4-1,h-2,3,2);b('I',i,29+tip,1,2)
      }
      o('N',17,v-5,9,9);o(d,17,v-6,8,7)
      l(c,12,v-9,17,v-5,22,v-10);l(light,16,v-12,17,v-10,19,v-12)
      o('N',21,v+2,8,6);b(d,16,v-2,11,3)
      for(let i=0;i<4;i++)b(eye,16+i*3,v+1,2,2)
      for(const x of [18,24])l('I',x,v+5,x+1,v+8,x+2,v+6)
    }else if(native.form==='hound'){
      const u=25+dx
      for(const s of [-1,1])for(const j of [10,21]){
        const k=j+s*(3+lift)
        l('N',j,v,k,v+6,k+1,31);b(d,k,27,3,5);b(c,k,31,4)
      }
      l(c,12,v,5,v-3,2,v-9+lift,5,v-13+lift)
      l(d,13,v+2,3,v,1,v-6+lift)
      o('N',15,v,12,7);o(d,14,v-1,10,5)
      for(let j=0;j<3;j++)p(c,7+j*4,v-4,6+j*4,v-11-j,12+j*4,v-5)
      p('N',u-8,v-2,u-11,v-14,u-3,v-9,u+2,v-14,u+5,v-4,u+10,v-2,u+7,v+3,u-4,v+4)
      p(d,u-7,v-2,u-9,v-12,u-2,v-7,u+1,v-11,u+4,v-3,u+9,v-1,u+6,v+2,u-4,v+3)
      l(light,u-5,v-6,u,v-3,u+2,v-4);b('W',u,v-4,2);b('I',u+5,v+1,1,4)
    }else{
      for(const s of [-1,1]){
        const u=19+s*9
        if(native.form==='kite'){
          const tip=wind?2:7+3*lift
          p('N',19,v-5,u+s*9,tip,u+s*6,v+3,u,v+11,19,v+4)
          p(d,19,v-4,u+s*8,tip+2,u+s*4,v+1,u,v+9,19,v+3)
          l(light,19,v-2,u+s*7,tip+4,u+s*3,v,u,v+5)
          b('I',u-1,v-3,2,2)
        }else if(native.form==='beetle'){
          for(let i=0;i<3;i++)l(d,u,v-4+i*4,u+s*5,v-2+i*4,u+s*(7-lift),v+i*5)
          p('N',19,v-10,u,v-7,u+s*3,v+3,u,v+9,19,v+6)
          p(d,19,v-9,u-s,v-6,u+s*2,v+3,u,v+7,19,v+5)
          l(c,19,v-8,u-s,v-4,u+s,v+3);b(light,u-1,v+2,3,2)
          l(c,u,v-7,u+s*3,v-13,u,v-16)
        }else{
          for(let n=0;n<3;n++){
            const k=u-s*n*3
            l(d,k,v,k+s*(4+lift),v+6,k-s*lift,v+11-n)
            b(c,k-s*lift,v+10-n,2,2)
          }
          o('N',u,v-3,6,5);o(d,u,v-4,5,4);o(c,u,v-5,3,2)
        }
      }
      o('N',19,v-1,7,9);o(d,19,v-2,6,8)
      l(c,14,v-6,19,v-10,24,v-6);b('N',14,v-2,11,5)
      b(eye,16,v-1,2,3);b(eye,21,v-1,2,3)
      if(native.form==='bulb'){
        for(let i=-2;i<=2;i++){
          const h=v-15+i*i
          b(c,19+i*3,h,1,7);o(light,19+i*3,h,2,2);b('W',19+i*3,h-1)
        }
      }else b(light,18,v-7,3,4)
    }
    if(wind)spark(19,4)
  }else if(shape==='roamer'){
    roamer(canvas,native,f,action)
  }else if(native.wild){
    wildSprite(canvas,native,f,action)
  }else if(native.yield){
    // Keep every ore seam inside the original rock's 31 x 19 footprint.
    p('P',1,13,7,7,19,5,28,10,29,15,23,17,4,17)
    p('V',2,12,8,7,18,7,13,12,6,14)
    l('L',3,12,8,7,15,7)
    for(const [x,v,h,a] of [[9,13,7,-4],[22,14,8,4],[15,14,12,1]]){
      p(d,x-3,v-1,x+a-3,v-h+3,x+a,v-h,x+a+3,v-h+2,x+3,v-1,x,v+1)
      p(c,x-3,v-2,x+a-3,v-h+3,x+a,v-h+1,x,v)
      l('W',x+a-2,v-h+3,x+a,v-h+1,x+a+2,v-h+2)
      l('D',x-3,v,x,v+1,x+3,v)
    }
    b(c,5,15,3);b(c,20,16,2)
    if(f===1)spark(17,3)
  }else if(shape==='ram'||shape==='fox'){
    const ram=shape==='ram',h=y+(wind?2:rush?1:-1),x=rush?27:24
    for(const side of [-1,1]){
      const dx=walk?side*round(3*sin(t)):0,v=32-(walk?Math.max(0,side*lift):0)
      b('P',17+side*5-dx,y+1,3,9)
      l(d,16+side*5,y+1,16+side*6+dx,v-1,18+side*6+dx,v-1)
      l(c,17+side*5,y+1,17+side*6+dx,v-1)
      b('W',16+side*6+dx,v,4)
    }
    const tail=y-7+lift
    if(!ram){
      p(d,14,y+2,6,y,2,tail-4,8,tail,11,y-4)
      p(c,2,tail-4,8,tail,10,tail+5,5,tail+3)
      l('W',2,tail-4,5,tail-1)
    }
    o(d,16,y,8,5);o(c,16,y-2,7,3)
    l('W',10,y-3,14,y-5,18,y-5)
    for(let k=0;k<3;k++)l(d,12+k*3,y-2,14+k*3,y+1)
    o('P',x,h,6,6)
    o(d,x+1,h-1,5,5)
    p(c,x-4,h+2,x-1,h-3,x+6,h-1,x+9,h+3,x+4,h+5,x-2,h+5)
    b('N',x+7,h+1,3,2)
    b('D',x+1,h-1,4,3);b(eye,x+3,h-1,2,2)
    if(ram){
      o(d,x-4,h-4,5,5);o(c,x-4,h-5,4,4);o('P',x-4,h-4,2,2)
      const tip=wind?x+10:x+5
      l(c,x-4,h-7,x,h-10,tip,h-14)
      l('W',x-4,h-8,x,h-11,tip,h-14)
      l('W',x,h-11,x-3,h-15)
      b('W',x-4,h-5,2)
    }else{
      p(c,x-5,h-3,x-7,h-12,x,h-5)
      p(c,x+1,h-5,x+3,h-11,x+4,h-4)
      l('P',x-5,h-9,x-3,h-5)
    }
  }else if(shape==='ray'||shape==='moth'){
    const ray=shape==='ray',v=17+lift
    if(ray){
      l(d,18,v+1,10,v+4,3,v+3-pulse,1,v+6-lift)
      l(c,17,v+1,10,v+3,4,v+2-pulse)
      b('W',3,v+2-pulse,2)
    }
    for(const side of [-1,1]){
      const x=19+side*(wind?10:16),tip=v-(ray?6:10)+round(4*sin(t))
      p(d,19,v-2,x,tip,x-side,v+2,x-side*5,v+7,19,v+2)
      p(c,19,v-2,x,tip,x-side*5,v-2,19,v+1)
      l('W',x,tip,x-side*6,tip+3)
      if(ray){
        l(c,x-side*2,v+1,x-side*5,v+4,x-side*8,v+1)
      }else{
        o('P',x-side*4,v+1,3,3);o(c,x-side*4,v+1,2,2);b('W',x-side*4,v)
        l(c,19,v+4,19+side*5,v+11+lift,19+side*3,v+12+lift)
        l(d,19,v-3,19+side*4,v-10);b('F',19+side*4,v-10,2,2)
      }
    }
    o('P',20,v,5,5);o(d,21,v-2,4,3)
    l(c,19,v-4,21,v-2,24,v-4)
    b(eye,19,v,2,2);b(eye,23,v,2,2)
    b(c,21,v+4,2,2)
  }else if(shape==='eel'){
    for(let i=0;i<14;i++){
      const x=i*2+4,v=23+round(4*sin(t+i*.65)),r=i<4?1:3
      o(d,x,v,r,r);b(c,x-1,v-r,3,2)
      if(i%3===1)l(c,x,v-r,x-2,v-r-3)
      if(i%3===0)b('W',x,v-r)
    }
    const v=21+round(4*sin(t+8.45))
    o(d,28,v,6,4);o(c,28,v-2,5,2)
    l('P',30,v+1,34,v+1);b('W',32,v+2,1,2)
    b('P',28,v-2,4,3);b(eye,30,v-2,2,2)
    l(c,26,v-4,23,v-9,26,v-12,30,v-12);o('F',31,v-12,1,1)
  }else if(shape==='fungus'||shape==='jelly'){
    const cap=shape==='fungus',v=cap?y-3:14+lift
    if(cap){
      b(d,15,v+2,9,10);b('I',17,v+3,5,7)
      b(c,13,v+10,6,2);b(c,21,v+10,6,2)
    }else for(let i=0;i<5;i++){
      const dx=round(3*sin(t+i)),x=9+i*5
      l(i%2?d:c,x,v+1,x+dx,v+7,x-dx,v+11,x,v+14-i%2*3)
      b('W',x,v+14-i%2*3)
    }
    o(d,19,v,12,4);o(c,19,v-3,10,6)
    p(d,9,v-3,17,v-9,16,v-5,19,v-1,14,v+1,7,v)
    l('W',15,v-8,19,v-9,23,v-8)
    for(const [x,h] of [[12,-4],[19,-5],[25,-3]])o('W',x,v+h,1,1)
    b('P',16,v,10,4);b(eye,18,v+1,2,2);b(eye,23,v+1,2,2)
    if(cap){
      b('W',10,v+3,3);b('W',26,v+3,3)
      b(c,8,v-8-f%4,2,2);b(c,25,v-12+pulse,2,2)
    }
  }else if(shape==='crab'||shape==='golem'){
    const big=shape==='golem',v=big?y-3:y+1
    for(const side of [-1,1]){
      if(!big){
        for(let i=0;i<3;i++){
          const x=19+side*(6+i*3),h=29-i+side*pulse
          l(d,19+side*4,v,x,h-4,x+side*2,h)
          l(c,19+side*4,v-1,x,h-5,x+side*2,h-1)
        }
      }else{
        const x=16+side*5+(walk?side*lift:0),sole=32-(walk?Math.max(0,side*pulse*2):0)
        b('P',x,v+5,6,sole-v-4);b(d,x,v+6,6,sole-v-6);b(c,x+1,v+6,2,2)
        b('V',x-1,sole-2,8,2);b('L',x,sole-2,5)
      }
      const x=19+side*13,h=Math.min(28,v+(wind?-round(f*.98):rush?7:side*lift))
      l(d,19,v+2,x,h)
      o('P',x,h,4,5);o(d,x,h-1,4,4);b(c,x-2,h-4,5,2)
      if(!big)p(c,x-4,h,x-4,h-7,x,h-4,x+3,h-7,x+3,h)
      else for(let i=-2;i<=2;i+=2)b(c,x+i,h+1,1,3)
    }
    o('P',19,v,9,big?9:6);o(d,19,v-2,8,big?7:4)
    l(c,12,v-2,19,v-6,26,v-2)
    if(big){
      for(let i=-1;i<=1;i++)p(c,17+i*4,v-5,19+i*4,v-12+Math.abs(i)*3,21+i*4,v-5)
      l(c,16,v+3,19,v+6,22,v+3)
    }
    b('N',14,v-1,11,4);b(eye,16,v,2,2);b(eye,21,v,2,2)
  }else if(shape==='drone'){
    const v=15+lift
    for(const i of [-1,1]){
      const x=19+12*i
      b('P',x-3,v-2,7,7);b(c,x-2,v-2,5,2)
      b('L',x-2,v+1,5,2)
      b(c,x-1,v+5,3,5+pulse*i);b('W',x,v+5,1,3)
    }
    o('P',19,v,10,6);o(d,19,v-2,8,4);b(c,15,v-6,9,2)
    o('N',21,v,4,4);o(c,21,v,3,3);b('W',20,v-2,2,2)
    l('V',14,v-3,11,v-10);b(eye,10,v-11,2,2)
  }else{
    const v=y-4
    for(const i of [-1,1]){
      const x=17+3*i+(walk?lift*i:0),sole=31-(walk?Math.max(0,i*pulse*2):0)
      b('P',x,v+6,4,sole-v-6);b('L',x,v+7,4,2);b(d,x,sole-1,6,2)
    }
    b(d,13,v,12,8);b(c,14,v,3,7);b('P',13,v+6,12,2)
    p(d,14,v-1,6,v-3,2,v+lift+1,6,v,14,v+2)
    l(c,13,v-1,5,v-2,2,v+lift+1)
    o(d,19,v-6,7,7);b('P',14,v-7,13,5)
    b(c,17,v-6,10,2);b('W',19,v-6,3)
    l(c,13,v-9,17,v-12,23,v-12)
    b('L',12,v-6,3,4)
    if(shape==='lancer'){
      const h=wind?v-1:v-3
      l('V',10,v+6,36,h);l('I',10,v+5,36,h-1)
      p(c,28,h,33,h-3,37,h-2,33,h+1)
    }else{
      b('P',18,v,16,4);b('L',20,v,12,2);b(c,32,v-1,3,5)
      b(d,11,v,7,8);b(c,12,v+1,5,5);b('W',14,v+3)
    }
    b('W',22,v+3,3,2)
  }
  // Local adaptations remain visible even outside an attack.
  if(crest==='circuit'){
    const u=17+lift
    for(const sign of [-1,1]){
      const x=18+sign*9
      l('N',x,y-3,x,y-10,x+4*sign,y-14,x+4*sign,y-17)
      l('T',x+1,y-3,x+1,y-10,x+1+4*sign,y-14,x+1+4*sign,y-17)
      b('l',x+4*sign-1,y-17,3,3);b('C',x+4*sign,y-16)
    }
    b('N',11,y-9,15,4);b('T',12,y-8,13);b('W',u,y-8,4)
  }else if(crest==='flag'){
    l('I',10,y+5,10,y-17);p(d,9,y-16,1,y-14+pulse,5,y-11,9,y-10);b('F',6,y-14,2,2)
  }else if(crest==='drill'){
    p('I',26,y-4,37,y-10,31,y-2);l('V',29,y-5,31,y-3,31,y-6,33,y-5)
  }else if(crest==='sail'||crest==='shards'||crest==='spines'){
    for(let i=0;i<3;i++){
      const x=10+i*4,v=(crest==='sail'?15+lift:y-3)
      p(c,x,v,x-1,v-6-i,x+3,v);l('W',x,v-2,x-1,v-6-i)
    }
  }else if(crest==='smoke'||crest==='embers'||crest==='flame'||crest==='vapour'){
    for(let i=0;i<3;i++){
      const x=11+5*i+pulse,v=y-8-(f+4*i)%12
      o(crest==='smoke'?'L':c,x,v,1,1);b(crest==='vapour'?'m':'F',x,v-1)
    }
  }else if(crest==='bloom'||crest==='leaves'){
    p('s',7,y-5,2,y-13,8,y-10,13,y-13,10,y-6)
    if(crest==='bloom'){o('l',8,y-9,3,3);o('Y',8,y-9,1,1)}
  }else if(crest==='streamers'||crest==='wings'||crest==='spikes'){
    for(const side of [-1,1]){
      const x=19+side*14,v=15+lift
      if(crest==='streamers')l(c,x,v+3,x+side*3,v+9,x+pulse,v+14)
      else p(c,x-2,v,x+3*side,v-11,x+2,v)
    }
  }else if(crest==='corona'){
    for(let i=0;i<9;i++)b('F',18+round(15*cos(i*.39)),13+lift-round(11*sin(i*.39)),2,2)
  }else if(crest==='candle'||crest==='angler'){
    l(d,19,12+lift,23,5,28,4);o('A',28,4,2,2);b('F',28,3,1,2)
  }else if(crest==='crypt'){
    b('P',17,y-14,5,8);b(c,19,y-13,1,6);b(c,17,y-11,5)
  }else if(crest==='visor'){
    b('V',16,y-14,13,2);b('W',23,y-14,4)
  }
  if(wind)spark(30+lift,14-f)
  if(action==='stun')spark(19+round(6*sin(t)),4+pulse)
  const image=native.lair?crowned(finish(),native,f,wind):finish()
  if(action==='hit')hitFlash(image,f)
  return remember(key,image)
}

// A floating crown and orbiting embers distinguish the lair ruler from its
// retinue. Nearest-neighbour doubling keeps the native pixel grid intact.
function crowned(frame,native,f,wind){
  const w=frame.width*2,h=frame.height*2+18
  const {box:b,line:l,poly:p,finish}=surface(w,h)
  const c=wind?'#ff6c49':native.color,t=f*PI/6,x=frame.width,y=4+round(2*cos(t))
  p('O',x-11,y+1,x-5,y+5,x,y-1,x+5,y+5,x+11,y+1,x+8,y+11,x-8,y+11)
  l('F',x-10,y+2,x-5,y+6,x,y,x+5,y+6,x+10,y+2)
  b('Y',x-8,y+9,17,2);b('I',x-7,y+9,14)
  p('D',x-3,y+6,x,y+2,x+3,y+6,x,y+10)
  b(c,x-1,y+4,3,4);b('C',x-1,y+4)
  for(let i=0;i<12;i++){
    const a=i*PI/6+t,u=x+round((x-5)*cos(a)),v=round(h*.6+12*sin(a))-(4*i+f*3)%32
    b(c,u-1,v,3);b(c,u,v-1,1,4);b('W',u,v)
  }
  const image=finish(),g=image.getContext('2d')
  g.imageSmoothingEnabled=false
  g.drawImage(frame,0,18,w,frame.height*2)
  return image
}

// The host locks attack directions at windup. Keep each foot origin fixed
// while moving the weapon, jaw, wing tips and trailing cloth on that clock.
const {round,sin,cos,PI}=Math
export function raiderSprite(surface,native,frame,pose){
  const {box:b,oval:o,line:l,poly:p}=surface
  const {family,gear,color:c,shade:d,rank}=native,t=frame*PI/6
  const wind=pose==='windup',rush=pose==='rush',walking=rush||!pose
  const sway=round(2*cos(t)),step=walking?round(3*sin(t)):0
  const bob=pose==='stun'||pose==='land'?3:wind?1:rush?-2:round(sin(t))
  const glare=wind?'R':'F'
  function star(x,y){
    b(c,x-2,y,5);b(c,x,y-2,1,5);b('C',x,y)
  }
  if(family==='dragonZombie'){
    const h=28+bob,x=39+(rush?3:0),y=h-(wind?9:5)
    // Torn sails have a heavy spar, hanging ribs and open holes.
    for(const side of [-1,1]){
      const tip=side<0?2:49,top=(side<0?13:34)+sway,high=wind?1:7+round(6*sin(t))
      p('N',24,h+1,top,high-2,tip,high+7,tip+side,high+18,top,high+12,top-side,high+18,22,h-4)
      p(d,24,h,top,high,tip,high+7,tip-side,high+14,top,high+10,top-side,high+15,22,h-5)
      l('I',24,h,top,high-1,tip,high+7);l(c,23,h,top,high+1,tip,high+8)
      l('L',top,high,top-3*side,high+12);b('C',top-1,high-2,3,3)
      b('N',top+2*side,high+5,3,3);b('N',top+5*side,high+8)
    }
    // Spine and segmented tail.
    for(let k=0;k<17;k++){
      const q=1+2*k,v=h+round(6*sin(.38*k+t*.5))-round(.36*k)
      o('N',q,v,1+Math.floor(k/4),2+Math.floor(k/5))
      b(k%2?'I':c,q-1,v-1,2,3)
    }
    o('N',24,h,13,8);o(d,24,h,12,7)
    for(let j=0;j<5;j++)l('I',16+3*j,h-5,18+3*j,h,17+3*j,h+4)
    l(c,14,h-3,20,h-6,30,h-5,36,h-9)
    for(const side of [-1,1]){
      const a=24+side*7+side*step,v=40+bob+round(sway*side*.5)
      l('N',a,h+3,a-3,h+7,a,v,a+4,v+2)
      l('I',a+1,h+2,a-2,h+7,a+1,v,a+5,v+1)
      b(c,a,v-1,3,2)
    }
    p(d,25,h-4,x-7,y-9,x+3,y-5,x-1,y+6,29,h+6)
    l(c,27,h-4,x-7,y-8,x+3,y-4)
    for(let k=0;k<3;k++)p('I',x-6+k*5,y-5,x-11+k*5,y-15+k,x+k*5,y-5)
    o('N',x,y,9,8);o('I',x,y-1,8,6)
    b('N',x-3,y-4,8,5);b(glare,x,y-3,3,2);b('C',x+2,y-3)
    l(d,x-6,y-7,x-2,y-3,x+5,y-6)
    b('N',x+4,y-2,11,6);b('I',x+4,y-2,10,4);b('P',x+11,y-1,2,2)
    for(let k=0;k<4;k++)b('W',x+5+k*2,y+2,1,k%2?2:3)
    const gape=wind?6:1
    l('N',x-1,y+4,x+4,y+5+gape,x+14,y+5+gape)
    l('I',x,y+3,x+4,y+4+gape,x+13,y+4+gape)
    if(wind){b(c,x+5,y+4,8,4);star(x+13,y+6)}
    if(gear==='wyrm')for(let i=0;i<4;i++)star(9+i*5,18+sway+(i%2)*4)
    return
  }
  if(family==='wolfZombie'){
    const x=30+(rush?2:0),h=22+bob,y=h-(wind?6:3)
    p('N',16,h+1,5,h-5+sway,0,h-10+sway,1,h+1+sway,14,h+6)
    l(c,15,h+3,5,h-1+sway,1,h-7+sway)
    for(const j of [12,24])for(const side of [-1,1]){
      const a=j+side*(step+2),v=34-Math.max(0,side*step)
      l('N',j,h,a-3*side,h+7,a,v,a+4,v);l('I',j+1,h,a+1-3*side,h+7,a+1,v-1)
      b(d,a-1,v-2,5,2);b('C',a+3,v-1,2)
    }
    o('N',18,h,12,6);o(d,18,h,11,5)
    for(let j=0;j<4;j++)l('I',12+j*3,h-3,14+j*3,h,13+j*3,h+4)
    for(let j=0;j<6;j++)p(j%2?d:c,10+j*3,h-4,7+j*3,h-8-j,15+j*3,h-4)
    if(gear==='alpha')for(let i=0;i<4;i++)star(10+i*4,y-10+(i%2)*2)
    p(d,x-7,y-2,x-10,y-12,x-2,y-8,x+4,y-12,x+5,y,x,y+6,x-11,y+8)
    l(c,x-8,y-10,x-5,y-6,x+2,y-7,x+4,y-10)
    p('I',x-5,y-4,x+3,y-6,x+5,y-1,x+10,y,x+9,y+3,x+2,y+3,x-4,y+1)
    b('N',x-2,y-3,5,4);b(glare,x,y-2,2);b('N',x+8,y,3,2)
    b('W',x+4,y+3,1,3);b('W',x+7,y+3,1,2)
    l(c,x-1,y+3,x+3,y+(wind?8:5),x+8,y+(wind?7:4))
    return
  }
  const skull=family==='skeleton',rot=family==='zombie',sea=family==='pirate'
  const skin=skull?'I':rot?c:'i',x=20+(rush?3:wind?-1:0),h=20+bob
  // Boots, belts and a trailing scarf. Each attack has a distinct silhouette.
  for(const side of [-1,1]){
    const k=20+side*3+step*side,v=35-Math.max(0,side*step)
    l('N',x+side*2,h+3,k-1,v-1);l(skull?'I':d,x+side*2+1,h+3,k,v-1)
    if(!skull)b('N',k-2,v-4,4,4)
    b('N',k-2,v-1,6,2);b(skull?'I':'h',k-1,v-1,4)
  }
  p(rank>=3?'B':d,x+3,h-4,x-8,h-6,x-15,h+8+sway,x-10,h+6,x-11,h+10+sway,x+4,h+5)
  l(c,x-5,h-5,x-11,h+4+sway,x-10,h+2)
  o('N',x,h+1,7,8);b(d,x-5,h-5,11,12)
  if(skull||rot){
    b('N',x-3,h-2,8,8)
    for(let i=0;i<3;i++)l('I',x-3,h+i*2,x+2,h+i*2+1,x+5,h+i*2)
    b('S',x+1,h,1,5)
  }else{
    b(c,x-5,h-3,11,4);l('I',x-4,h-2,x+4,h+4)
    for(let i=0;i<3;i++)b('Y',x+3,h+i*2)
  }
  b('N',x-6,h+5,13,2);b('Y',x,h+5,3,2)
  const v=h-9+(rot?1:0)
  o('N',x,v,8,8);o(skin,x+1,v,6,7)
  if(skull||rot){
    b('N',x-5,v-1,5,4);b('N',x+3,v-1,4,4)
    b(glare,x-3,v,2,2);b(glare,x+4,v,2,2)
    b('N',x,v+2,2,2);b('N',x-3,v+5,9)
    for(let i=-2;i<6;i+=2)b('W',x+i,v+5,1,2)
    if(rot){p(d,x-6,v-5,x-2,v-8,x+6,v-5,x+1,v-4,x-3,v-1);b('B',x-5,v+3,2,3)}
    else l('L',x,v-6,x+2,v-4,x,v-2)
  }else if(sea){
    b('N',x-2,v,3,3);l('N',x-4,v-4,x,v+1,x+5,v-4)
    b('N',x+4,v,2,2);b('F',x+5,v)
    l('h',x-4,v+3,x+2,v+6,x+6,v+4)
    b('B',x-7,v-5,15,4);b('R',x-6,v-5,12,2)
    l('R',x-6,v-3,x-11,v-2+sway,x-14,v-4+sway)
    if(rank>=3){
      p('N',x-11,v-7,x-4,v-6,x,v-12,x+5,v-6,x+10,v-7,x+7,v-2,x-7,v-2)
      l(c,x-10,v-6,x-7,v-3,x+7,v-3,x+9,v-6)
      b('W',x-1,v-8,4,3);b('N',x,v-7,2)
    }
  }else{
    p(d,x-9,v+5,x-9,v-3,x-6,v-8,x+3,v-9,x+8,v-3,x+7,v+5)
    l(c,x-8,v-3,x-5,v-7,x+2,v-8,x+7,v-4)
    b('N',x-5,v-2,12,5);b(glare,x-2,v,3);b(glare,x+4,v,2)
    p('B',x-6,v+2,x+7,v+2,x+4,v+7,x-4,v+5)
    l('R',x-5,v+2,x+6,v+3)
  }
  if(gear==='crown'||family==='bandit'&&rank===3){
    p('Y',x-6,v-4,x-8,v-10,x-3,v-7,x,v-11,x+4,v-7,x+7,v-10,x+6,v-4)
    b('O',x-5,v-5,11,2);b('F',x,v-7,2,3)
  }
  const a=x+8+(rush?2:0),y=h+(wind?-3:1)
  l('N',x+4,h,a+1,y);b(skin,a-2,y-2,4,4)
  if(gear==='bow'){
    l('N',a+1,y-10,a+6,y-6,a+8,y,a+6,y+6,a+1,y+10)
    l(c,a,y-10,a+5,y-6,a+7,y,a+5,y+6,a,y+10)
    l('W',a,y-9,x+(wind?-3:2),y,a,y+9)
    l('i',x-1,y,a+9,y);p('C',a+7,y-2,a+11,y,a+7,y+2)
  }else if(gear==='shield'){
    p('N',a-5,y-6,a+5,y-6,a+5,y+4,a,y+9,a-5,y+4)
    p(c,a-4,y-5,a+4,y-5,a+4,y+3,a,y+7,a-4,y+3)
    b(d,a-3,y-4,7,7);o('Y',a,y,2,2)
  }else if(gear==='gun'){
    b('N',a-5,y-4,16,7);b('L',a-4,y-3,14,2);b(c,a+6,y-4,2,7);b('V',a+9,y-4,2,7)
  }else if(gear==='bomb'){
    o('N',a+1,y-1,5,5);o('V',a,y-2,3,2)
    l('Y',a+1,y-5,a+3,y-8,a+6,y-8+sway);star(a+6,y-8+sway)
  }else if(gear==='staff'||gear==='crown'){
    b('i',a,y-12,2,23);p('N',a-4,y-10,a,y-18,a+5,y-10,a,y-5)
    p(c,a-2,y-10,a+1,y-16,a+3,y-10,a,y-7);b('C',a,y-12,2,3)
  }else if(gear==='claws'){
    for(const side of [-1,1]){
      const k=x+7+side*3,q=h+side*3
      l(d,x-2,h,k,q,k+5,q-2);b(c,k+2,q-3,5,3);b('I',k+5,q,1,2)
    }
  }else{
    const dx=rush?10:wind?-2:5,dy=rush?0:gear==='knife'?-7:-12
    l('N',a-1,y+3,a+dx,y+dy);l('I',a,y+2,a+dx+1,y+dy)
    if(gear==='axe')p('V',a+dx-3,y+dy,a+dx+4,y+dy-2,a+dx+6,y+dy+5,a+dx-2,y+dy+4)
    else p('Z',a+1,y-1,a+dx,y+dy,a+dx+2,y+dy+2,a+2,y+1)
    b('Y',a-3,y,7,2)
  }
  if(wind)star(a+5,y-5+sway)
}

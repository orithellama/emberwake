// Campaign bestiary. The feet stay at the same origin as the ordinary
// monster art, including on the two larger 51 × 43 sprites.
const {sin,cos,round}=Math
export function wildSprite({box:b,oval:o,line:l,poly:p},native,f,pose){
  const {shape,color:c,shade:d,crest}=native
  const t=f*Math.PI/6,s=round(2*sin(t)),step=round(3*cos(t))
  const aim=pose==='windup',rush=pose==='rush',land=pose==='land'
  const walk=!pose||rush,drive=walk?step:0
  const y=22+(aim?round(f/5):land?round(2-f/5):rush?-2:pose==='hit'?-Math.max(s,0):round(s/2))
  const eye=aim?'R':'F'
  const footLift=side=>walk?Math.max(0,side*s):0
  function glare(x,y){
    const blink=pose==='hit'&&f<6||pose==='idle'&&f===9
    b('N',x-2,y-1,6,4);b(eye,x,y,3,blink?1:2)
    if(!blink)b('W',x+2,y)
    if(aim)l('I',x-2,y-3,x,y-2,x+2,y-2)
  }
  function talons(x,y){
    for(let i=-1;i<2;i++)l('I',x+2*i,y,x+2*i+1,y+2)
  }
  function wings(v,feather){
    for(const a of [-1,1]){
      // At full extension the wing opens from its wrist to the primary
      // feathers. On the upstroke the tips trail one joint behind.
      const x=20+(rush?15:19)*a,h=Math.max(2,v-(aim?14:9)+step*2)
      const elbow=20+13*a,k=Math.max(3,v-9+s*2)
      p('P',20,v+1,elbow,k,x,h,x-2*a,h+8,elbow,v+4,20,v+7)
      p(d,20,v,elbow,k,x,h,x-2*a,h+6,elbow,v+2,20,v+5)
      p(c,20,v,elbow,k,x,h,elbow,k+4,20,v+3)
      l('W',20,v,elbow,k,x,h)
      if(!feather)l('I',elbow,k,elbow-a,k-2)
      for(let i=0;i<3;i++){
        const u=x-i*a*4,z=h+3+i*2,r=Math.min(32,z+10+round(s/2))
        p(feather?c:d,u,z,u-a,r,u-4*a,z+3)
        l(feather?'I':'P',elbow,k+2,u-a,r)
        if(!feather)l(c,elbow+a,k+2,u,r-1)
      }
    }
  }
  if(shape==='ghost'){
    const v=14+s,light=aim?'W':c
    for(const a of [-1,1]){
      const x=20+12*a,h=v+6+a*step-(aim?8:0)
      l('P',20,v+2,x,h);o(d,x,h,3,4)
      for(let i=-1;i<=1;i++)b(light,x+i*2,h-4+i,1,4)
      b('C',x,h-3)
    }
    for(let i=-2;i<=2;i++){
      const x=20+i*3,h=29-Math.abs(i)*2
      p(d,x-4,v,x,h+step,x+4,v)
      l(c,x-3,v+7,x,h+s,x+round(2*sin(t+i)),h+s+2)
    }
    o(d,20,v,10,10);o(c,20,v-1,9,9);o('P',21,v+1,8,7)
    l('C',14,v-7,20,v-10,25,v-8)
    for(const a of [-1,1]){
      b('N',19+4*a,v-3,4,6);b(light,20+4*a,v-2,2,4);b('C',20+4*a,v-2,2)
    }
    o('N',21,v+4,2,2);b(c,20,v+5,2)
    if(native.id==='lantern-ghost'){
      const h=Math.min(25,v+8+step-(aim?8:0))
      l('Y',29,h+3,32,h,35,h+3)
      b('N',28,h+3,9,8);b('Y',29,h+4,7,6);b('I',30,h+5,5,4)
      b('W',32,h+5,1,3)
    }else{
      for(const a of [-1,1])p(c,20+a*5,v-7,20+a*12,v-12,20+a*10,v-4)
    }
  }else if(shape==='imp'||shape==='fiend'||shape==='dragon'){
    const dragon=shape==='dragon',small=shape==='imp',v=small?y-1:dragon?15+s:y-6
    const x=dragon?23:21
    if(dragon){
      wings(v,false)
      for(let i=0;i<14;i++){
        const u=20-i,h=v+9+round(4*sin(t+i*.32))
        o(d,u,h,i>10?1:3,i>10?1:3);b(c,u,h-2,2)
        if(i%3===1)b('I',u,h-4,1,2)
      }
      o('P',20,v+6,8,8);o(d,20,v+5,7,7)
      for(let j=0;j<4;j++)l(c,19,v+4+j*2,23,v+5+j*2,26,v+4+j*2)
    }else{
      for(const a of [-1,1]){
        const u=20+16*a,h=v-4+step*a
        p('P',20,v,u,h,u-a*3,h+9,20+a*10,h+7,20+a*8,v+11)
        l(c,20,v,u,h,u-a*3,h+9)
        l(d,u,h,20+a*10,h+7)
        const foot=18+a*(5+drive),z=31-footLift(a)
        p('P',18+a*5,v+5,22+a*5,v+5,foot+4,z,foot,z)
        b(c,foot,z,6,2);b('I',foot+4,z,2)
      }
      o('P',20,v+6,8,6);o(d,20,v+5,7,6)
      l(c,15,v+5,20,v+9,25,v+5);b('I',19,v+6,3,2)
    }
    for(const a of [-1,1]){
      const u=x+5*a,k=small?4:6
      p(c,u-3,v-4,u+4*a,v-k-2,u+5*a,v-k-7,u+7*a,v-k-1,u+3*a,v-2)
      l('W',u+5*a,v-k-7,u+6*a,v-k-2)
      const handX=20+a*(small?9:rush?14:11),handY=Math.min(31,v+9-a*s-(aim?round(f*.7):0))
      l('P',20+a*6,v+3,handX-a,handY+1)
      l(d,20+a*6,v+2,handX,handY)
      o('P',handX,handY,3,3);o(d,handX,handY-1,2,2);talons(handX,handY+1)
    }
    o('P',x,v,small?8:10,8);o(d,x,v-2,small?7:9,6)
    for(const a of [-1,1]){
      glare(x+4*a,v-2);l(c,x,v-2,x+7*a,v-6)
    }
    if(dragon){
      const jaw=aim?round(f*.46):land?round((11-f)*.45):rush?4:1
      p('N',26,v+3,35,v+3,36,v+7+jaw,27,v+6+jaw)
      p(aim?'O':'B',29,v+5,35,v+4,34,v+5+jaw,28,v+4+jaw)
      l(c,27,v+6,34,v+7+jaw,36,v+6+jaw)
      b('I',33,v+5+jaw,1,2)
      p(d,24,v,35,v,37,v+5,25,v+6)
      b(c,28,v,7,2);b('N',32,v+1,2,2)
      b('I',30,v+5,2,3);b('I',34,v+5,1,2)
      p(c,22,v-5,18,v-13,26,v-8)
      if(aim&&f>4){b('Y',34,v+6,4,2);b('W',36,v+6);b('O',38,v+3+f%3)}
    }else{
      b('N',x-5,v+2,11,4);b(c,x-2,v+4,5)
      b('I',x-4,v+2,2,3);b('I',x+3,v+2,2,3)
      if(!small)b('Y',x-1,v-8,3,4)
    }
  }else if(shape==='wolf'||shape==='fox'||shape==='deer'){
    const deer=shape==='deer',fox=shape==='fox',v=y
    const h=v+(rush?2:deer?-6:-3)+(aim?round(f*.35):0)
    const tip=fox?v-9+s:deer?v-5:v+(rush?-3:5)+s
    p('P',12,v,4,v-3,1,tip-3,3,tip+3,11,v+5)
    p(c,12,v,4,v-3,1,tip-3,5,tip+2,10,v+3)
    if(fox||deer)p('W',1,tip-3,6,tip+1,5,tip+3,3,tip+2)
    for(let i=0;i<4;i++){
      const a=i%2?1:-1,far=i<2,side=far?a:-a,u=17+a*7+i-2
      const q=u+side*drive+(rush?4*a:0),z=31-footLift(side)-(rush?2:0)
      const knee=u+a*2+round(side*drive*.5),k=v+6-footLift(side)
      l('P',u,v+1,knee,k,q,z,q+3,z+1)
      l(far?d:c,u+1,v+1,knee+1,k,q+1,z-1)
      b('P',q-1,z,5,2);b(far?'S':'I',q,z,3)
    }
    o(d,17,v,10,5);o(c,17,v-1,10,4)
    l('I',10,v-4,16,v-6,23,v-4)
    if(deer){
      l('I',10,v+2,16,v+3,20,v+2)
      for(let i=0;i<6;i++)b('W',11+2*i,v-3+i%2*2,2)
      for(const a of [-1,1]){
        const u=28+6*a
        l('h',28,h-3,u,h-10,u+2*a,h-14)
        l('Y',29,h-3,u+1,h-10,u+2*a+1,h-14)
        l('I',u,h-9,u+5*a,h-10,u+6*a,h-13)
        l('W',u-a*3,h-6,u-a*3,h-12)
      }
    }
    o(d,24,v-2,5,6);o(c,25,v-4,4,5)
    if(!fox&&!deer)for(let i=0;i<4;i++)p('P',23,v-6+i*2,16-i%2*2,v-7+i*2,22,v-2+i*2)
    o(d,28,h,6,6)
    p(c,23,h,21,h-(fox?11:7),28,h-5,32,h-9,33,h+1)
    p('I',25,h+1,36,h,35,h+4,27,h+6)
    b('N',35,h-1,3,3);glare(29,h-2)
    if(fox)b('W',24,h-5,1,3)
    if(!deer){
      const gape=rush?3:aim?round(f/5):0
      b('P',30,h+3,6,1+gape);b('W',34,h+4,1,2)
      if(gape){
        l('I',29,h+4,33,h+4+gape,35,h+3+gape)
        b('R',30,h+4,gape)
      }
    }
  }else if(shape==='goblin'||shape==='troll'){
    const troll=shape==='troll',v=troll?y-8:y-4
    for(const a of [-1,1]){
      const x=19+a*5+drive*a,z=31-footLift(a)
      b('P',x-2,v+7,6,z-v-6);b(d,x-1,v+7,4,z-v-7)
      b('N',x-3,z,7,3);b(c,x-2,z,5,2)
    }
    o('P',18,v+8,troll?12:8,troll?9:6);o(d,18,v+7,troll?11:7,troll?8:5)
    l(c,10,v+5,18,v+10,26,v+5)
    b('P',11,v+10,15,3);b('Y',17,v+10,4,3)
    const u=aim?33:rush?33:32
    const h=Math.max(troll?11:10,v+(aim?2-f:rush?9:2)+s),hand=aim?h+7:v+9-s
    for(const a of [-1,1]){
      p(d,18+a*5,v-5,18+a*16,v-7,18+a*12,v,18+a*6,v+3)
      l(c,18+a*6,v-5,18+a*15,v-7)
      p('P',18+a*8,v-4,18+a*13,v-5,18+a*8,v+1)
    }
    if(troll){
      l('P',22,v+9,28,hand,u,h);l('i',23,v+9,29,hand,u+1,h)
      o('P',u,h,6,8);o('h',u,h-1,5,7)
      b('L',u-5,h-5,11,3);b('I',u-5,h-5,8);b('V',u-5,h+2,10,2)
      p('I',u-3,h-7,u,h-10,u+1,h-7)
    }else if(crest==='bomb'){
      o('N',u,h,5,5);o('V',u-1,h-2,2,2);l('I',u,h-5,u+3,h-8);b('Y',u+3,h-9,3,3)
    }else{
      const dx=rush?6:aim?-1:3,dy=rush?-3:-12
      const tip=Math.min(39,32+dx),top=hand+dy
      l('P',26,hand+2,31,hand-1)
      p('V',29,hand-2,tip,top,34,hand-3)
      l('C',30,hand-3,tip,top)
      b('Y',28,hand-3,8,2)
    }
    for(const a of [-1,1]){
      const z=a===1?hand:Math.min(31,v+9+s)
      l(d,18+a*5,v+6,18+a*10,z)
      o('P',18+a*10,z,4,4);o(c,18+a*10,z-1,3,3)
      b('I',17+a*10,z-2,3)
    }
    o(d,18,v-1,troll?10:8,8);o(c,18,v-4,7,5)
    if(!troll){b('B',11,v-8,14,3);b('R',11,v-8,13);l('B',11,v-7,6,v-10+s)}
    glare(14,v-2);glare(22,v-2);b(d,17,v-1,3,4)
    b('N',13,v+3,11,2);b('I',14,v+1,2,3);b('I',21,v+1,2,3)
  }else if(shape==='spider'){
    const v=y+1-(rush?3:0)
    for(const a of [-1,1])for(let i=0;i<4;i++){
      const stride=(i%2?-1:1)*a
      const reach=aim&&i<2?round(f*.6):0
      const x=20+a*(15-i*2),h=v-8+i*3-reach,z=29+i-footLift(stride)-reach
      const u=20+a*(17-i*3)+stride*round(drive/3)
      l('N',20,v+1,x,h,u,z);l(d,20,v,x,h-2,u+a,z)
      l(c,20,v-1,x,h-3,x+a,h+2);b('I',x-1,h-3,3,2)
      b('N',u,z,1,2);b(c,u,z-3)
    }
    o('P',18,v-6,10,9);o(d,18,v-8,9,7)
    l(c,10,v-10,15,v-14,21,v-14,25,v-11);b('I',14,v-14,4)
    if(crest==='widow'){
      p(c,14,v-12,22,v-12,18,v-8,22,v-5,14,v-5,18,v-8)
    }else if(crest==='void'){
      o('N',18,v-10,6,3);o(c,18,v-10,3,3);b('W',18,v-12,1,4)
    }else for(const x of [12,18,24])o(c,x,v-(x===18?11:8),2,2)
    o('P',21,v,8,6);o(d,21,v-1,7,5)
    b('N',15,v-2,13,5);b(eye,18,v-1,3,3);b(eye,23,v-1,3,3)
    for(const a of [-1,1]){
      b(c,21+a*6,v-1,1,2);b(c,21+a*3,v-4,2,1)
      const x=21+4*a
      p('I',x-1,v+3,x+2,v+3,x+(aim||rush?a:-a),v+(rush?10:7));b(c,x-1,v+3,3)
    }
  }else if(shape==='mantis'||shape==='wasp'){
    const fly=shape==='wasp',v=fly?y+s-4:y
    if(fly){
      for(const a of [-1,1]){
        const x=14+a*10
        p('Z',17,v,x,v-10+step,x+3,v-12+step,22,v-5)
        l('C',16,v-2,x+2,v-11+step)
      }
      p('I',12,v+3,2,v+9,7,v+2);o('P',13,v+2,8,5)
      for(let x=8;x<18;x+=5)l(c,x,v-2,x-1,v+3,x+2,v+6)
      for(let i=0;i<3;i++)l(d,17+i*3,v,16+i*3,v+8,13+i*3+s,v+11)
    }else{
      p(d,18,v+4,5,v+2+s,16,v-2,21,v-10,24,v-8)
      l(c,7,v+2+s,16,v-3,21,v-10)
      for(const a of [-1,1]){
        l('g',18,v,16+8*a,v-4,16+10*a+step*a,33)
        l(c,18,v-1,17+8*a,v-5,17+10*a+step*a,33)
      }
      for(const a of [-1,1]){
        const x=23+10*a,h=Math.min(23,v-(aim?8:0)+a*s)
        l(d,19,v,x,h,x+2*a,h+12)
        p(c,x,h-2,x+5*a,h+1,x+2*a,h+11,x+a,h+4)
        l('W',x+a,h-2,x+5*a,h+1,x+2*a,h+10)
      }
    }
    o(d,23,v-5,7,6);o(c,23,v-7,6,4)
    for(const a of [-1,1]){
      l(d,23+a*3,v-10,24+a*8,v-16+s)
      b(c,24+8*a,v-16+s,2,2);glare(23+a*5,v-6)
    }
    l('I',22,v-2,24,v+1,26,v-2)
  }else if(shape==='elf'||shape==='knight'){
    const knight=shape==='knight',v=y-7
    for(const a of [-1,1]){
      const x=17+4*a+drive*a,z=31-footLift(a)
      b('P',x,v+9,4,z-v-8);b(d,x,z-3,5,4);b(c,x,z-2,5)
    }
    p('P',18,v+1,11,v+2,3,v+12+s,11,v+10,9,v+15,23,v+10)
    l(d,13,v+2,5,v+10+s,14,v+7)
    p(d,13,v,24,v,27,v+11,11,v+11)
    l('P',13,v+1,17,v+5,14,v+10);l('I',12,v+10,16,v+11,20,v+10)
    l(c,13,v+1,19,v+6,24,v+1);b('N',13,v+7,13,2);b('Y',18,v+7,3,2)
    o(d,19,v-5,8,8);o(c,19,v-8,7,4);b('N',14,v-7,12,6)
    b(eye,16,v-5,3,2);b(eye,22,v-5,3,2)
    if(knight){
      b('V',12,v-1,15,3);b('L',18,v-7,3,8);b('I',18,v-8,3,2)
      for(const a of [-1,1]){
        l('i',19+6*a,v-9,19+11*a,v-11,19+13*a,v-15)
        l('I',19+6*a,v-8,19+11*a,v-10,19+13*a,v-14)
        l('I',19+8*a,v-9,19+7*a,v-13)
      }
      const h=aim||rush?v+1:v-5+s
      l('L',6,v+8,36,h);l('W',6,v+7,36,h-1)
      p(c,31,h,39,h-2,34,h+2)
      p('P',7,v+1,17,v+1,17,v+9,12,v+14,7,v+9)
      l(c,7,v+1,17,v+1,17,v+9,12,v+14,7,v+9,7,v+1)
      b('Y',11,v+5,3,4)
    }else{
      for(const a of [-1,1]){
        p('L',19+6*a,v-6,19+15*a,v-10,19+10*a,v-3,19+6*a,v-2)
        b('Y',19+9*a,v-3,2,3)
      }
      p('L',12,v-10,22,v-12,30,v-7,24,v-8,20,v-6,21,v-9,13,v-5,11,v+2)
      l('C',13,v-10,19,v-12,25,v-10)
      l('C',13,v-8,12,v-4);b(c,21,v-8,2,2);b('W',21,v-8)
      b('L',13,v-1,2,4);b(c,12,v+3,3,2);b('I',13,v+3)
      b('L',23,v+3,7,3)
      if(crest==='staff'){
        l('i',29,v+15,31,v-9);o('Y',31,v-9,4,4);o('N',31,v-9,3,3)
        o(c,31,v-9+s,2,2);b('C',31,v-10+s)
      }else{
        const pull=aim?round(f*.7):2
        l('i',30,v-4,35,v+1,35,v+7,30,v+13)
        l('I',30,v-4,30-pull,v+4,30,v+13);l(c,25-pull,v+4,39-pull,v+4)
        p('I',35-pull,v+2,39-pull,v+4,35-pull,v+6)
      }
    }
  }else if(shape==='mammoth'){
    const v=y-3,h=v+(rush?3:aim?-3:0)
    for(let i=0;i<4;i++){
      const side=i%2?1:-1,x=8+i*6+side*drive,z=38-footLift(side)
      b('P',x,v,6,z-v);b(d,x,v,4,z-v);b('I',x,z,6,2);b('M',x+3,z,1,2)
    }
    o('P',19,v,16,13);o(d,19,v-2,15,12)
    p(c,4,v-3,9,v-12,17,v-15,27,v-13,33,v-6,15,v-6,10,v-2)
    for(let x=5;x<29;x+=4){
      const k=x%3
      p(k?d:'P',x,v+2,x+7,v+1,x+4,v+10+k)
      l(c,x,v-2-k,x+3,v+1-k,x+6,v-3-k)
      l(c,x+2,v+4,x+3,v+7-k);l('P',x+1,v+6,x+3,v+10)
    }
    for(let x=10;x<=22;x+=4)l('I',x,v-9,x+2,v-12,x+4,v-10)
    l('W',8,v-11,16,v-15,23,v-14)
    o(d,33,h-1,10,11);o('P',27,h,6,9);o(d,26,h-1,5,7)
    p(c,24,h-6,30,h-11,38,h-11,44,h-6,38,h-6,36,h-3,33,h-6,31,h-2)
    l('I',27,h-8,32,h-11,39,h-10)
    glare(36,h-1)
    const tail=aim?0:9+s
    l('P',40,h,44,h+11,48,h+tail)
    for(let i=0;i<4;i++)l(i===3?c:d,39+i,h,41+i,h+11,46+i,h+tail)
    for(let i=0;i<3;i++)b('P',41,h+3+i*3,2)
    p('S',29,h+4,35,h+2,40,h+8,47,h+6,49,h+1,48,h+10,38,h+13,32,h+10)
    p('I',29,h+3,34,h+3,39,h+8,46,h+7,49,h+1,48,h+9,39,h+11,33,h+8)
    l('C',31,h+3,39,h+9,46,h+7,49,h+1)
  }else if(shape==='owl'||shape==='hawk'||shape==='drake'){
    const v=aim?16:16+s,owl=shape==='owl',dragon=shape==='drake'
    wings(v,!dragon)
    if(dragon){
      l(d,18,v+3,13,v+10,6,v+11,2,v+8+s);l(c,18,v+2,13,v+9,6,v+10,2,v+7+s)
      p(d,11,v,10,v-11,19,v-6,25,v-9,24,v)
    }else for(const a of [-1,1])talons(19+a*4,v+9)
    o('P',20,v+2,8,8);o(d,20,v+1,7,7)
    for(let i=0;i<3;i++)l(c,16,v+3*i,20,v+3*i+2,24,v+3*i)
    if(owl){
      o(d,20,v-3,9,7)
      for(const a of [-1,1]){
        p(c,20,v-6,20+10*a,v-11,20+8*a,v-2)
        o(c,20+a*4,v-3,4,4);o('N',20+a*4,v-3,3,3)
        b(eye,19+a*4,v-4,2,3);b('C',20+a*4,v-5)
      }
      p('Y',18,v,22,v,20,v+4)
      if(crest==='halo'){o('Y',20,3,8,2);o('C',20,3,6,1)}
    }else{
      o(d,23,v-4,7,6);p(c,13,v-11,25,v-9,29,v-5,18,v-7)
      if(dragon){
        p(c,25,v-4,33,v-4,36,v,30,v+2,24,v)
        b('N',32,v-3,2,2);b('I',29,v+1,2,3);b('I',33,v,1,3)
        l('I',21,v-7,14,v-10,13,v-13)
        if(crest==='bone')for(let i=0;i<3;i++)l('I',14,v+i*3,20,v+i*3+2,26,v+i*3)
      }else{
        p('Y',25,v-4,32,v-3,31,v+2,29,v,25,v)
        if(crest==='arc')l('T',23,v-9,30,v-13,30,v-10,36,v-12)
      }
      glare(24,v-5)
    }
  }else if(shape==='scorpion'){
    const v=y+1
    for(let i=0;i<10;i++){
      const u=i*.46+2.1
      const x=15+round(9*cos(u)),h=v-9+round(10*sin(u))+s
      o('P',x,h,3,3);o(d,x,h-1,3,2);b(c,x-1,h-3,3);b('W',x-2,h-3)
    }
    p('I',22,v-9+s,28,v-11+s,29,v-4+s)
    for(const a of [-1,1]){
      for(let i=0;i<3;i++){
        const x=18+a*(8+i*2)
        l(c,18,v,x,v+2+i,x+a*2,32-a*round(s/2))
      }
      const x=20+14*a,h=v+(aim?-5:2)+a*s
      l('P',20,v,x,h);o(d,x,h,4,5)
      p(crest==='iron'?'L':c,x-4,h,x-4,h-7,x,h-4,x+4,h-7,x+4,h,x,h+3)
    }
    o(d,19,v,10,6);b(c,13,v-4,13,2)
    glare(17,v);glare(24,v);talons(21,v+3)
  }else if(shape==='cat'||shape==='bull'){
    const bull=shape==='bull',v=y,h=v+(aim?3:rush?1:-3)
    for(const a of [-1,1]){
      const x=17+7*a
      const z=32-footLift(a),rear=32-footLift(-a)
      b('P',x-2-a*drive,v+3,4,rear-v-3);b('I',x-2-a*drive,rear,5)
      l(d,x,v+2,x+a*drive,z-1);l(c,x+1,v+2,x+1+a*drive,z-1)
      b(c,x-1+a*drive,z-1,5,2)
    }
    l(d,11,v,4,v-3,3,v-9,7,v-13+s);b(c,6,v-13+s,3,2)
    o(d,17,v,11,bull?8:6);o(c,17,v-2,10,bull?6:4)
    if(bull){
      o('P',19,v-3,8,6)
      for(let j=-1;j<=1;j++){
        const x=18+5*j,h=v-12+Math.abs(j)*3
        p(d,x-4,v-2,x,h,x+3,v-2);l(c,x-4,v-2,x,h,x+1,h+3)
      }
    }else{
      for(let i=0;i<4;i++){
        const u=10+i*4
        l('P',u,v-4,u-1,v-2,u,v);b('I',u+1,v-3)
      }
      l('I',9,v-3,13,v-6,19,v-6);b('I',17,v+3,5)
    }
    o(d,28,h,7,7)
    for(const a of [-1,1]){
      const x=28+a*5
      if(bull)p('I',x-2,h-3,x+a*4,h-12,x+a*4,h-5,x,h)
      else p(c,x-3,h-3,x+a*3,h-10,x+3,h-4)
    }
    l(c,23,h-5,29,h-7,34,h-4);glare(29,h-2)
    b(bull?'V':'I',29,h+1,8,4);b('N',34,h+1,3,2);b('W',31,h+5,2,2)
    if(bull){b('Y',33,h+5,3,3);b('P',34,h+5,1,2)}
  }else if(shape==='giant'){
    const v=y-3
    for(const a of [-1,1]){
      const x=25+16*a,h=aim?v-6:35-v+6+a*s
      b('P',21+7*a,v+8,9,12);b(d,20+7*a,35,11,5);b(c,21+7*a,35,8,2)
      b('P',x-5,h-6,10,15);b(d,x-5,h-6,10,10);b(c,x-4,h-5,8,2)
      for(let i=-1;i<=1;i++)b('L',x+3*i-1,h+4,2,4)
      o('P',25+12*a,v-2,7,6);o(d,25+12*a,v-4,6,4)
      l(c,x,v-4,x-a*4,v-7,x-a*7,v-5)
    }
    o('P',25,v,12,12);o(d,25,v,10,10)
    for(let i=0;i<3;i++)l(c,17+i,v+i*3,25,v+4+i*3,33-i,v+i*3)
    o('P',25,v-9,8,7);b(d,19,v-15,13,5);b(c,20,v-15,10,2)
    glare(21,v-9);glare(28,v-9);b('I',23,v-5,5,2)
  }else if(shape==='toad'){
    for(const a of [-1,1]){
      o(d,20+a*11,y+2,6,6);b(c,16+a*12,31,8,2)
      o(c,20+a*10,y,2,2)
    }
    o(d,20,y,13,9);o(c,20,y+3,aim?11:8,aim?7:5)
    l('I',14,y+2,18,y+4,23,y+4,26,y+2);b('W',18,y+2,4)
    for(const a of [-1,1]){
      o(c,20+a*7,y-6,5,5);glare(20+a*7,y-7)
      l(c,20+a*8,y+1,20+a*9,y+8,20+a*6,y+9)
      talons(20+a*6,y+9);b('W',20+a*7,y-10,3);b(c,20+a*14,y+4,2)
    }
    l('P',9,y-3,14,y,26,y,31,y-3)
  }else if(shape==='wyrm'){
    for(let i=0;i<9;i++){
      const x=20+round(6*sin(t+i*.5)),h=31-i*2
      o(crest==='ghost'?'U':'P',x,h,7,3);o(d,x,h-1,6,2)
      b(c,x-4,h-3,8,2);l('I',x-6,h,x-10,h-3)
    }
    const x=20+round(6*sin(t+4))
    o(c,x,13,10,9);o('P',x,14,8,7);o('N',x,14,5,5)
    for(let i=-1;i<2;i++){
      p('I',x+4*i-2,8,x+4*i+2,8,x+4*i,aim?12:14)
      p('W',x+4*i-1,19,x+4*i+1,19,x+4*i,16)
    }
    o(eye,x,15,1,1)
  }
}

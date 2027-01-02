// Twelve-frame cels on the same foot line as the other wildlife. The local
// trim colour is repeated on the shell, the eye glints and the moving limbs.
const {sin,cos,PI,round,max,min}=Math
export function shoreSprite({line:l,box:b,poly:p,oval:o},native,f,pose){
  const {shape,form,color:c,shade:d,trim:a,motif:mark}=native
  const t=f*PI/6,winding=pose==='windup',rushing=pose==='rush',walking=rushing||!pose
  const bob=round(sin(t)),step=round(2*cos(t)),rise=winding?round(f*.46):0
  const land=pose==='land'?round((11-f)*.25):0
  const light=winding?'F':a
  function eye(x,y){
    o('N',x,y,2,2)
    if(pose==='idle'&&f===9||pose==='stun'){b(a,x-1,y,3);return}
    b(winding?'R':'I',x-1,y-1,3,3)
    b('N',x,y-1,2,3);b('W',x+1,y-1)
  }
  function crest(x,y){
    const h=y+min(0,bob)
    if(mark==='coral'){
      for(const s of [-1,1])l(a,x,y,x+s*3,h-2,x+s*3,h-5,x+s*5,h-6)
      b(a,x-1,h-7,2,7);b('W',x,h-7)
    }else if(mark==='flower'){
      for(const s of [-1,1])p(a,x,y,x+s*5,h-4,x+s*2,h-4,x,h-2)
      o(a,x,h-4,1,3);o('Y',x,h-1,2,2);b('I',x-1,h-2,2)
    }else if(mark==='crystal'||mark==='crown'){
      for(const s of [-1,1])p(a,x,y,x+s*6,h-5,x+s*4,y+1)
      p(a,x-3,y,x,h-8,x+3,y);l('W',x-2,h-3,x,h-8)
      b(mark==='crown'?'Y':c,x-3,y-1,7,2)
    }else if(mark==='lamp'){
      l(d,x,y,x-2,h-6,x+3,h-7,x+6,h-4)
      o(a,x+6,h-4,2,2);b('W',x+5,h-5,2,2)
    }else if(mark==='vent'){
      for(const s of [-1,1]){
        b('P',x+2*s-1,y-4,3,5);b('A',x+2*s-1,y-4,3)
        b(light,x+2*s+bob,y-6-(f+(s+1))%4,2)
      }
    }else if(mark==='fan'){
      for(let i=-2;i<=2;i++)l(i%2?'I':a,x,y,x+i*3,h-7+Math.abs(i))
    }else{
      for(const s of [-1,1]){
        l(a,x,y,x+s*4,h-3,x+s*4,h-6)
        b('W',x+s*4-1,h-7,3,2)
      }
    }
  }

  if(shape==='crab'){
    const hermit=form==='hermit',king=form==='king'
    const tuck=hermit&&(winding||rushing),y=23+bob+land+(tuck?3:0)
    // Each opposing pair of feet plants while the next pair swings ahead.
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const k=t+i*PI/2+s*PI/2
      const foot=20+s*(15-3*i)+(walking?round(2*cos(k)):0)
      const v=32-i%2-(walking?max(0,round(3*sin(k))):0)
      const knee=20+s*(17-3*i),h=y+1+i
      l('N',20+s*4,y+2,knee,h,foot,v)
      l(d,20+s*4,y+1,knee,h-1,foot+s,v-1)
      b(c,knee-1,h-1,3,2);b('I',foot,v)
      if(form==='swimmer'&&!i)o(a,foot,v-1,3,1)
    }
    if(hermit){
      const h=y-7
      o('P',17,h,11,11);o(d,17,h-1,10,9)
      o(c,16,h-2,9,8);o(d,17,h-1,7,6)
      for(let i=0;i<36;i++){
        const u=i*.31+(rushing?t:0),r=7-i*.17
        b(a,16+round(cos(u)*r),h-2+round(sin(u)*r),2,2)
      }
      crest(14,h-9)
    }
    p('N',9,y-2,14,y-7,26,y-7,31,y-2,28,y+5,21,y+7,12,y+5)
    p(d,10,y-2,14,y-6,26,y-6,30,y-2,27,y+4,20,y+6,13,y+4)
    p(c,10,y-2,14,y-6,26,y-6,30,y-2,25,y+1,15,y+1)
    l(a,12,y-3,16,y-5,24,y-5,28,y-3)
    l('I',15,y+2,20,y+4,25,y+2)
    if(!hermit)crest(20,y-6)
    if(king)for(let i=-2;i<=2;i++)p(a,18+i*4,y-4,20+i*5,y-9+Math.abs(i),22+i*4,y-4)
    for(const s of [-1,1]){
      const u=20+s*4,h=tuck?y-1:y-6+(form==='ghost'?-3:0)
      b(d,u-1,h,3,y-h+1);b(c,u,h,1,y-h)
      eye(u+1,h)
      const big=form==='fiddler'&&s===1
      const x=20+s*(tuck?8:big?13:14)
      const v=tuck?y+1:y-2+s*bob-rise-(big?3:0)
      l('P',20+s*8,y+2,x-s*2,y+4,x,v)
      l(c,20+s*8,y+1,x-s,y+3,x+s,v)
      const r=big?6:king?5:4,gap=winding?4:1+max(0,step)
      o('N',x,v,r+1,r);o(d,x,v,r,r-1);o(c,x,v-1,r-1,r-2)
      p(c,x-s*r,v,x-s*r,v-r-4,x+s,v-r+1,x+s,v)
      p(c,x+s*r,v,x+s*r,v-r-3,x+s*gap,v-r,x,v+1)
      l('N',x-s*2,v-r-2,x,v-1,x+s*gap,v-r)
      b(light,x-s*r-1,v-r-4,2,2);b(light,x+s*r-1,v-r-3,2,2)
      b('I',x-2,v+1,3)
    }
  }else if(shape==='tern'){
    const h=rushing?21:16+bob
    for(const s of [-1,1]){
      const tip=20+s*(rushing?12:19),v=winding?0:rushing?h-5:8+round(9*sin(t))
      const elbow=20+s*10,k=h-6+round(4*sin(t-.65))
      p(d,20,h,elbow,k-4,tip,v,tip-3*s,v+7,elbow,k+5,20,h+5)
      p('I',20,h-2,elbow,k-3,tip,v,elbow,k+2)
      for(let i=0;i<3;i++)l(c,tip-i*s*2,v+2+i,tip-(i+3)*s,v+8+i)
    }
    p(d,21,h+3,8,h+10,14,h+3,8,h+1)
    o(d,21,h,8,6);o('W',22,h+1,6,4);o(c,26,h-4,5,5)
    crest(24,h-7)
    p('Y',29,h-4,38,h-2,29,h-1);b('O',33,h-2,4)
    eye(27,h-5)
    for(const s of [-1,1])l('O',21+s*3,h+5,20+s*3,h+8,23+s*3,h+8)
  }else if(shape==='jelly'){
    const h=14+step,r=11+bob+round(rise/2)
    for(let i=-3;i<=3;i++){
      let x=20+i*3
      for(let j=1;j<17-Math.abs(i)*2;j++){
        const u=20+i*3+round(2*sin(t+i+j*.45))
        l(j%3?d:c,x,h+j+1,u,h+j+2)
        if(j%5===0)b(light,u-1,h+j+1,3,2)
        x=u
      }
    }
    o(d,20,h,r,9);o(c,20,h-2,r-1,8)
    for(let i=-2;i<=2;i++)l(a,20,h-9,20+i*4,h-4,20+i*5,h+2)
    for(let i=-2;i<=2;i++)o(d,20+i*5,h+3,3,2)
    l('W',13,h-6,16,h-8,21,h-9);crest(20,h-7)
    eye(17,h);eye(24,h)
  }else if(shape==='shrimp'){
    const y=21+land+bob
    p(a,8,y+2,1,y-3,1,y+6,10,y+5)
    for(let j=0;j<6;j++){
      const x=8+j*3,v=y+round(4*cos(t*.4+j*.85))
      o(d,x,v,4,5);o(c,x+1,v-1,3,4)
      l(a,x-1,v-4,x+1,v-2,x,v+2)
      if(j>1)l(d,x,v+3,x-2,31+round(sin(t+j)),x-5,32)
    }
    o(d,25,y-5,6,7);crest(22,y-10)
    for(const i of [-1,1]){
      l(a,26,y-5,29+i*3,y-12,34+i*4,y-14+step)
      eye(26+i*3,y-8)
      const x=27+i*3+(rushing?6:0),v=y+2-rise+i*2
      l('P',23,y,23+i*5,y+6,x,v)
      o(d,x,v,4,5);o(c,x,v-1,3,4);b(light,x+1,v-3,3,6)
    }
  }else if(shape==='skipper'){
    const y=24+bob+land+round(rise/2)-(rushing?4:0),tip=y-6+step
    p(d,14,y,2,tip-3,4,tip+3,1,tip+7,14,y+4)
    for(let i=-1;i<=1;i++)l(c,4,tip+2+i*3,14,y+1)
    p(a,12,y-2,14,y-12,22,y-5,22,y+1)
    o(d,20,y,12,6);o(c,22,y-2,11,5)
    o('I',27,y+2,7,3);l(d,24,y+1,29,y+2,34,y+1)
    crest(21,y-6)
    for(const s of [-1,1]){
      o(d,27+s*3,y-6,3,4);eye(28+s*3,y-7)
      const x=20+s*6+(walking?s*step:0)
      p(d,21+s*4,y+1,x-3,32,x+3,32,24+s*4,y+2)
      b(a,x-2,31,5,2)
    }
    for(let i=0;i<3;i++)b(a,13+i*4,y-2+i%2,2,2)
  }else if(shape==='cuttle'){
    const h=19+bob+land
    for(let i=-3;i<=3;i++){
      const x=20+i*2,tip=x+i*3+step
      const v=31-Math.abs(i)*2+round(2*sin(t+i))-rise
      l(d,x,h,x+i*2,h+5,tip,v,tip-2,v+1)
      l(c,x+1,h,x+i*2+1,h+5,tip+1,v)
      b(light,tip-1,v,3,2)
    }
    for(const s of [-1,1]){
      const edge=20+s*(13+step)
      p(a,20,h-12,edge,h-7,edge-s*2,h,20,h+4)
      for(let i=0;i<3;i++)b(c,edge-s*2,h-6+3*i,2,2)
    }
    o(d,20,h-5,9,11);o(c,20,h-7,7,8)
    for(let i=0;i<3;i++)l(a,14,h-11+3*i,20,h-9+3*i,26,h-11+3*i)
    crest(20,h-13)
    eye(16,h);eye(24,h)
    const mouth=winding?3:2
    o('N',20,h+3,mouth,mouth)
  }
}

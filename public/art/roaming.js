// Hand-drawn at 41×37. Local growths, feathers and mechanical parts share
// the joints of each pose so they move with the animal.
export function roamer({line:l,box:b,oval:o,poly:p},native,f,action){
  const {color:c,shade:d,form,ornament}=native
  const t=f*Math.PI/6,a=Math.round(2*Math.sin(t)),v=Math.round(2*Math.cos(t))
  const charging=action==='windup',rush=action==='rush'
  const moving=!action||rush
  const y=charging?23:action==='stun'?25:rush?19:21+Math.round(a/2)
  const glint=charging?'R':'F'
  function eye(x,h){
    b('N',x-2,h-1,6,4);b(glint,x,h,3,2);b('W',x+2,h);b('I',x-2,h-2,3)
  }
  function ornamentAt(x,h){
    h=Math.max(h,ornament==='cinder'?13:10)
    if(ornament==='circuit'){
      const u=x+3*a
      l('N',x-8,h-3,x-6,h-6,x+6,h-6,x+8,h-3,x+5,h-1,x-5,h-1,x-8,h-3)
      l('T',x-8,h-4,x-6,h-7,x+6,h-7,x+8,h-4,x+5,h-2,x-5,h-2,x-8,h-4)
      b('l',u-1,h-8,3,3);b('W',u,h-7);b('C',x-a,h-2,3)
    }else if(ornament==='fin'){
      p('N',x,h,x-9,h-8,x-2,h-6,x,h-9,x+4,h)
      p('S',x,h,x-7,h-6,x,h-3,x+1,h-7,x+3,h)
      l('I',x,h,x-4,h-4)
    }else if(ornament==='prism'){
      for(const i of [-1,0,1]){
        const u=x+3*i,w=h-9+2*Math.abs(i)
        p('K',u-2,h-2,u+i,w,u+2,h-2,u,h)
        l('Z',u,h-2,u+i,w+1);b('W',u+i,w)
      }
    }else if(ornament==='leaf'){
      p('g',x,h,x-8,h-4,x-8,h-7,x-3,h-6,x+1,h)
      p('s',x,h,x+1,h-7,x+6,h-8,x+4,h-3)
      l('m',x,h-1,x+3,h-5)
      o('H',x,h-1,3,2);b('R',x-1,h-3,3,2);b('I',x,h-3)
    }else if(ornament==='pennant'){
      l('O',x,h+1,x,h-8);b('Y',x,h-8,2)
      p('B',x-1,h-7,x-8,h-6+a,x-6,h-3+a,x-1,h-3)
      l('R',x-7,h-6+a,x-2,h-7)
    }else{
      for(const i of [-1,0,1]){
        const u=x+i*4,w=h-(f+i*4+12)%9
        if(ornament==='mist'){
          l(c,u,h,u+v,h-3,u-a,h-5);b('W',u-a,w)
        }else{
          p('B',u-2,h,u+a,w-1,u+2,h);l('O',u,h,u+a,w);b('Y',u,h-2,1,3)
        }
      }
    }
  }
  if(form==='eye'||form==='wasp'||form==='ray'){
    const h=charging?19:17+a
    if(form==='eye'){
      for(let i=0;i<6;i++){
        const q=t+i*Math.PI/3,x=20+Math.round(14*Math.cos(q)),z=18+Math.round(13*Math.sin(q))
        p('N',x-2,z,x,z-3,x+2,z,x,z+3);b(c,x-1,z-1,3,3);b('W',x,z)
      }
      o('N',20,h,10,10);o(d,20,h-1,9,8)
      l(c,12,h-3,16,h-7,24,h-7,28,h-3)
      o('I',21,h,7,5);o(c,23,h,4,5);o('N',24,h,2,4);b('C',22,h-3,2,2)
      if(charging)l('R',14,h-4,20,h-2,27,h-5)
      ornamentAt(17,h-7)
    }else if(form==='wasp'){
      for(const s of [-1,1]){
        const u=19+s*(12+v)
        p('G',19,h,u,h-12+v,u+s*2,h-6+v,21,h+3)
        p('Z',19,h,u-s,h-10+v,u,h-6+v,20,h+1)
        l('C',19,h,u,h-8+v)
        l('N',19,h+3,19+s*6,h+9,19+s*(9+a),h+10)
      }
      o('N',14,h+2,10,6);o(d,14,h+1,9,5)
      for(const x of [9,15])p(c,x,h-3,x+3,h-4,x+1,h+5,x-2,h+5)
      l('I',10,h-3,15,h-4,17,h-3)
      p('W',7,h,1,h+5,6,h+4)
      o('N',25,h,7,7);o(d,25,h-1,6,5);eye(26,h-2)
      p('I',29,h+2,36,h+5,29,h+4)
      ornamentAt(21,h-4)
    }else{
      for(let j=0;j<2;j++){
        const x=17+j*6
        l(d,x,h+4,x+a,h+10,x-v,h+13,x+v,h+16)
      }
      for(const s of [-1,1]){
        const u=20+s*18,w=charging?11:6+2*v
        p('N',20,h-6,u,w,u-s*4,h+6,u-s*9,h+11,20,h+6)
        p(d,20,h-5,u-s,w+2,u-s*5,h+5,u-s*10,h+9,20,h+4)
        p(c,20,h-4,u-s,w+3,u-s*5,h-2,u-s*10,h+4)
        l('W',u-s*3,w+4,u-s*7,h-4)
        b('I',20+s*12-1,h+4,2)
      }
      o('N',20,h,8,7);o(d,20,h-2,7,6);eye(16,h);eye(22,h)
      ornamentAt(20,h-5)
    }
  }else if(form==='hare'||form==='cat'){
    for(const s of [-1,1]){
      for(const x of [12,24]){
        const side=x===12?s:-s,stride=rush?5*side:moving?side*a:s
        const z=32-(moving?Math.max(0,side*v):0)
        l('N',x,y,x-stride,y+5,x+stride,z)
        b(s>0?d:'V',x+stride-1,z-3,4,4);b('I',x+stride+1,z,3)
      }
    }
    if(form==='cat'){
      l('N',12,y,5,y-2,2,y-10,4,y-15+v,8,y-14+v)
      l(c,11,y+1,4,y-1,1,y-9,3,y-14+v)
    }else o('I',7,y-2,4,4)
    o('N',18,y+1,12,7);o(d,17,y,11,6);o(c,14,y-3,6,4)
    l('I',10,y-5,14,y-6,17,y-5);b(d,14,y-3,3,2)
    b(c,18,y,3);b(c,21,y+1,2)
    const x=rush?30:27,h=y-4
    for(const s of [-1,1]){
      const u=x+s*4,w=form==='hare'?h-14:h-9
      const tip=u+2*s+(charging?-5:a)
      p('N',u-4,h,tip,w,u+3,h)
      p(c,u-2,h,tip,w+2,u+2,h)
      l('I',u,h-1,tip,w+3)
    }
    o('N',x,h+1,8,7);o(d,x,h,7,5);eye(x,h-1)
    b('I',x+4,h+3,4,2);b('N',x+6,h+2,2,2)
    if(form==='cat')for(const u of [x+2,x+5])b('W',u,h+5,1,3)
    ornamentAt(13,y-5)
  }else if(form==='turtle'||form==='horn'){
    for(const s of [-1,1])for(const x of [10,22]){
      const side=x===10?s:-s,u=x+s*3+(moving?side*a:0)
      const z=32-(moving?Math.max(0,side*v):0)
      l('N',x,y+2,u,y+6,u+s,z)
      b(d,u-2,z-3,5,4);b(c,u-1,z-1,4);b('I',u+2,z,2)
    }
    o('N',16,y,14,10);o(d,16,y-1,13,9)
    for(let j=0;j<3;j++){
      const h=y-8+j*3
      l(c,6+j,h+4,15,h,22,h+2,25,h+5)
    }
    for(const x of [11,19])l('N',x,y-7,x-1,y-1,x+2,y+3)
    l('I',6,y-4,11,y-7);l('I',17,y-8,20,y-7)
    b(c,9,y+5,14);b('I',12,y+5,3)
    ornamentAt(14,y-8)
    o('N',29,y+1,7,6);o(d,29,y,6,5);eye(29,y)
    if(form==='horn'){
      const tip=charging?y-5:y-13
      p('N',27,y-4,35,y-7,38,tip,38,y-5,34,y-2)
      l('I',28,y-4,36,y-7,38,tip);b('Y',35,y-6,2)
    }else b('I',31,y+4,6,2)
  }else if(form==='titan'||form==='sentry'){
    const wide=form==='titan'?7:4
    for(const s of [-1,1]){
      const x=20+s*wide,u=x+(moving?s*a:0),z=30-(moving?Math.max(0,s*v):0)
      b('N',x-3,y+3,7,z-y-2);b('V',x-2,y+4,4,z-y-4);b(d,u-3,z,8,4)
      b(c,u-2,z,6)
    }
    p('N',10,y-7,30,y-7,27,y+6,13,y+6)
    p(d,12,y-6,28,y-6,24,y+4,16,y+4)
    l(c,13,y-4,20,y,27,y-4);b('I',19,y,3,2)
    for(const s of [-1,1]){
      const x=20+s*(7+wide),h=charging?10+a:y+v*s
      l('N',20+s*7,y-3,x,y-1,x,h)
      o('N',x,h,wide,wide);o(d,x,h-1,wide-1,wide-2);b(c,x-wide+2,h-3,wide+1,2)
      b('I',x-2,h+1,5,2)
      if(form==='titan'){
        l('I',x-4,h-4,x,h-5,x+3,h-4)
        for(let j=-2;j<4;j+=2)b('N',x+j,h,1,5)
        b(c,x-3,h+3,6)
      }
    }
    o('N',20,y-9,8,7);o(d,20,y-10,7,5);b(c,15,y-14,10,2)
    eye(20,y-10);ornamentAt(14,y-13)
    if(form==='sentry'){
      const h=charging?15:y+1
      b('N',23,h-2,15,6);b('V',24,h-1,13,3);b(c,34,h-2,3,5);b(glint,37,h,2)
    }
  }else if(form==='wyrm'){
    for(let i=11;i>=0;i--){
      const x=21+Math.round((11-i*.45)*Math.sin(t+i*.68)),h=10+i*2
      const r=6-Math.floor(i/3)
      o('N',x,h,r+1,r);o(d,x,h-1,r,r-1)
      l(c,x-r+1,h-1,x,h-3,x+r-1,h-1);b('I',x-1,h-1,2);b('I',x-r,h-2)
    }
    const x=21+Math.round(11*Math.sin(t))
    o('N',x,12,8,7);o(d,x,11,7,6)
    l(c,x-7,8,x-9,3,x-1,7,x+6,3,x+6,8)
    ornamentAt(Math.max(9,x-3),9)
    eye(x,11);b('I',x+3,16,1,4);b('I',x+6,16,1,3)
  }
  if(charging&&native.brace){
    // Shield glints align with the exact window of physical mitigation.
    const x=30,h=21+v
    p('N',x-6,h-6,x+6,h-6,x+5,h+2,x,h+7,x-5,h+2)
    p('T',x-5,h-5,x+5,h-5,x+4,h+2,x,h+6,x-4,h+2)
    p('K',x-4,h-4,x+4,h-4,x+3,h+1,x,h+4,x-3,h+1)
    b('W',x,h-3,1,6);b('Z',x-2,h-1,5)
  }
}

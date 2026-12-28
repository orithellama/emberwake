// The weapon's combat slot is shared with ordinary gear. Give each relic a
// silhouette of its own in the pack, on the ground and in the field guide.
export function mythicIcon(item,{p,b,o,l,star,disc,jewel,finish},inks){
  const n=item.id-7204
  const gold=inks[2],ice=inks[8],ash=inks[10],blood=inks[5],voidstone=inks[11]
  const white=0xfffbe1,ink=0x20152e,sun=0xffe255,teal=0x38f8fe,fire=0xff7825
  const glow=parseInt(item.color.slice(1),16)

  // Scan the shard edges at pixel centers. All following passes use the same
  // integer grid so trim and jewels stay crisp at 1x and 2x.
  function fill(c,...points){
    for(let y=1;y<47;y++){
      const row=[]
      for(let j=0,i=points.length-2;j<points.length;i=j,j+=2){
        const a=points[i+1],d=points[j+1]
        if((a>y)!==(d>y))row.push(points[i]+(y-a)*(points[j]-points[i])/(d-a))
      }
      row.sort((a,b)=>a-b)
      for(let i=0;i<row.length;i+=2)for(let x=Math.ceil(row[i]);x<=row[i+1];x++)p(x,y,c)
    }
  }
  function handle(x,m=gold){
    l(6,41,x,47-x,m[0],3)
    l(6,40,x,46-x,m[3],2)
    l(5,39,x-1,45-x,m[5])
    for(let t=10;t<x-2;t+=5)l(t-2,45-t,t+2,49-t,m[1])
    disc(6,41,4,m)
    o(6,41,1,1,glow)
  }
  function guard(x,y,r,m=gold){
    l(x-r,y-r,x+r,y+r,m[0],2)
    l(x-r,y-r-1,x+r,y+r-1,m[4],1)
    disc(x,y,5,m)
    jewel(x,y,3,4,voidstone)
  }
  function wing(x,y,d,m){
    for(let i=0;i<3;i++){
      const a=x+d*(6+i*3),v=y+d*(6+i*3)
      const tip=a+11-i*2,h=v-11+i*2
      l(a,v,tip,h,m[1],2)
      l(a,v-1,tip,h-1,m[4],1)
      l(a,v-2,tip,h-2,m[5])
    }
  }
  if(n===0){
    // Thunderlord's Hammer, twin bevels and forked lightning.
    handle(33,ash)
    for(let x=10;x<46;x++)for(let y=2;y<36;y++){
      const u=(x+y-47)/2,v=(x-y-13)/2
      const w=Math.abs(u),h=Math.abs(v)
      if(w>10||h>(w>7?7:6))continue
      const m=w>5&&w<=7?gold:ash
      p(x,y,m[h>5?4:w<3?2:v>3?5:v>0?3:1])
    }
    disc(30,17,7,gold)
    o(30,17,5,5,ink)
    fill(sun,32,10,25,18,30,18,28,24,35,15,30,15)
    for(const [x,y] of [[9,6],[35,30]]){
      l(x+6,y,x,y+7,teal,1);l(x,y+7,x+5,y+7,teal);l(x+5,y+7,x,y+14,white)
    }
  }else if(n===1){
    for(const d of [-1,1]){
      const m=d===1?voidstone:inks[9]
      const x=24-d*10,y=32
      l(x,y,x-d*8,40,m[1],3);l(x,y,x-d*8,40,m[4],1)
      fill(m[1],x-d*3,y-1,x+12*d,10,x+27*d,4,x+23*d,17,x+2*d,y+2)
      fill(m[3],x-d*2,y-2,x+12*d,11,x+27*d,4,x+12*d,21)
      fill(m[5],x+8*d,17,x+12*d,11,x+27*d,4,x+13*d,14)
      l(x,y,x+17*d,15,glow)
      guard(x,y,5,m);disc(x-d*8,40,3,gold)
    }
  }else if(n===2){
    handle(33,ice)
    for(const d of [-1,1]){
      const x=32+9*d,y=15+9*d
      l(23,24,x,y,ice[2],2)
      l(x,y,x+3,y-4,white,1)
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,x=32+Math.round(10*Math.cos(a)),y=15+Math.round(10*Math.sin(a))
      l(32,15,x,y,ice[3],1);l(32,15,x,y,white)
      star(x,y,2,teal)
    }
    jewel(32,15,5,9,ice);jewel(20,27,3,4,ice)
  }else if(n===3){
    handle(34)
    for(const d of [-1,1]){
      wing(23,24,d,gold)
      l(23,24,23+d*9,24+d*9,gold[2],1)
    }
    fill(gold[2],25,16,45,2,31,22,22,25)
    fill(white,25,16,45,2,25,22)
    fill(sun,25,22,45,2,31,22)
    disc(23,24,6,gold);star(23,24,5,white)
  }else if(n===4){
    handle(19,blood)
    for(let j=0;j<4;j++){
      const x=14+j*6,y=30-j*6
      fill(blood[2],x,y,x-5,y-6,x-3,y-15,x,y-9,x+5,y-12,x+4,y)
      fill(fire,x-1,y-1,x-3,y-8,x,y-5,x+4,y-8,x+1,y)
    }
    fill(blood[1],10,27,29,8,45,2,39,18,20,37)
    fill(fire,11,28,30,9,45,2,15,32)
    fill(sun,14,29,45,2,27,24,29,19,17,33)
    fill(ink,5,15,15,26,23,24,21,34,31,43,17,38,9,29)
    guard(15,32,6,blood);jewel(15,32,3,4,gold)
  }else if(n===5||n===6){
    const bow=n===5,m=bow?gold:ash
    for(const d of [-1,1]){
      const x=24+d*17,y=23+d*17
      l(x,y,8,39,bow?white:ash[3])
      wing(27,20,d,m)
      for(let j=0;j<18;j++){
        const offset=Math.round(5*Math.cos(j*.094))
        const u=24+j*d+offset,v=23+j*d-offset
        o(u,v,2,2,m[1]);o(u,v-1,1,1,m[4])
        if(j%4===1)star(u,v-2,1,white)
      }
      jewel(x,y,3,4,bow?gold:blood)
    }
    if(!bow)handle(34,inks[3])
    l(7,40,40,7,ink,1);l(7,40,40,7,bow?sun:ash[5])
    fill(bow?sun:white,31,8,44,3,39,16,36,11)
    if(bow){disc(29,18,6,gold);star(29,18,5,white)}
    else {guard(19,28,5,ash);jewel(19,28,3,4,blood)}
  }else if(n===7){
    handle(27,blood)
    for(const d of [-1,1]){
      fill(gold[3],29,28,29+d*11,19,29+d*14,6,29+d*15,23,29,31)
      l(29,29,29+d*13,22,white);jewel(29+d*13,22,2,4,blood)
    }
    fill(blood[2],29,2,37,16,32,22,26,22,21,16)
    fill(blood[4],29,3,28,20,22,16)
    star(26,14,3,white);jewel(29,27,3,4,gold)
  }else if(n===8||n===12){
    const rail=n===8,m=rail?ice:gold
    fill(inks[3][2],10,19,21,20,13,42,4,39)
    for(let j=0;j<4;j++)l(8-j,26+j*4,14-j,28+j*4,m[4],1)
    o(20,27,6,6,m[3]);o(20,27,4,4,0)
    b(5,13,37,13,m[0]);b(5,13,37,3,m[4])
    b(6,17,35,6,m[2]);b(5,12,7,3,m[5]);b(34,11,5,3,m[4])
    if(rail){
      b(13,9,15,4,ash[1]);b(11,7,19,4,ash[3])
      b(9,6,4,7,m[4]);b(28,6,4,7,m[4])
      b(39,12,6,15,ash[2]);b(42,11,3,17,m[4])
      b(22,17,21,5,m[0]);b(20,18,23,2,teal)
      disc(15,20,8,ash);jewel(15,20,5,7,m)
    }else{
      b(20,16,21,2,white);b(39,13,4,10,m[4])
      b(6,8,4,6,m[1]);disc(17,18,8,m);o(17,18,6,6,ink)
      star(17,18,5,sun);jewel(10,34,2,3,m)
    }
  }else if(n===9){
    handle(32,voidstone)
    for(const d of [-1,1]){
      fill(voidstone[3],31+d*7,18,31+d*13,11,31+d*12,2,31+d*9,10,31+d*5,8)
      l(31+d*12,3,31+d*10,10,glow)
    }
    o(31,14,9,8,ash[3]);o(31,12,8,7,ash[5]);b(26,17,11,7,ash[4])
    for(const d of [-1,1]){
      o(31+d*4,14,3,3,ink);o(31+d*4,15,1,1,0xcf49ff)
      l(31+d*2,20,31+d*2,24,ash[1])
    }
    b(30,17,3,2,ink);jewel(21,26,3,4,voidstone)
  }else if(n===10){
    handle(41,voidstone)
    // Receding bevel of a crescent blade.
    for(let i=0;i<40;i++){
      const a=i*.044,x=Math.round(35+9*Math.sin(a)-4*a),y=10+Math.round(i*.88)
      const r=Math.max(1,Math.round(6*(1-i/39)))
      o(x,y,r,r,voidstone[2]);p(x-r,y,glow);p(x+r,y,voidstone[4])
    }
    fill(voidstone[3],13,5,37,6,37,17,27,10)
    disc(33,14,7,voidstone);o(33,14,5,5,ink);star(33,14,3,teal)
  }else{
    handle(30,ice)
    disc(30,16,13,gold);o(30,16,10,10,0)
    for(const d of [-1,1]){
      l(30,16+d*10,30+d*13,16,glow,1)
      l(30,16+d*10,30-d*13,16,glow,1)
    }
    o(30,16,10,5,white);disc(30,16,5,ice)
    o(30,16,2,4,ink);star(32,14,1,white)
    jewel(18,29,3,5,gold)
  }
  for(const [x,y,r] of [[6,16,2],[39,33,3],[17,4,1],[26,41,2]])star(x,y,r,glow)
  return finish()
}

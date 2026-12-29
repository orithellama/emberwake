// Garments use the same 48 px grid, outline and left-hand light as forged gear.
// Draw from the back forward so straps, hems, quivers and pauldrons overlap.
export function outfitIcon({style,rank},slot,{p,b,l,o,star,disc,finish},m,a){
  const [ink,shade,dark,base,light,shine]=m
  const ivory=0xfff8db,gold=0xffbe54,brass=0xb16a3e,strap=0x5b2f34
  const mage=style==='mage',ranger=style==='ranger',knight=style==='knight',gunner=style==='gunner',space=style==='space'
  const death=mage&&rank===3
  const sides=[-1,1]
  // Left and right contours share a centre seam. The inner cutouts use
  // negative space so the chest and legs remain distinct at hotbar scale.
  function plate(y,width,h,c,tip=0){
    for(let j=0;j<h;j++){
      const w=width-Math.round(tip*j/(h-1))
      b(24-w,y+j,2*w+1,1,c)
    }
  }
  function skull(x,y){
    o(x,y,6,5,ink);b(x-4,y+2,9,5,ink)
    o(x,y-1,5,4,0xb7a7ce);o(x-1,y-2,4,3,ivory)
    b(x-3,y+2,7,4,0xe7dbef)
    for(const d of sides){
      o(x+3*d,y,2,2,ink);l(x+3*d,y,x+2*d,y,a)
      b(x+d,y+4,1,2,shade)
    }
    p(x,y+2,ink)
  }
  function clasp(x,y,r){
    disc(x,y,r,m);o(x,y,2,2,ink);b(x-1,y-1,3,3,a);p(x-1,y-1,ivory)
  }
  function belt(y,w){
    b(24-w,y,2*w+1,6,ink);b(25-w,y+1,2*w-1,3,strap)
    b(25-w,y+1,2*w-1,1,brass)
    for(const d of sides)p(24+d*(w-3),y+2,gold)
    b(20,y-1,9,7,ink);b(21,y,7,5,gold);b(22,y+1,5,3,strap);b(23,y+2,4,1,ivory)
  }
  function hood(){
    // Deep face opening, embroidered lining, and a folded edge over each ear.
    for(let y=4;y<=40;y++){
      const w=Math.min(15,Math.round(3+(y-4)*.8))+Math.max(0,Math.floor((y-31)/2))
      const mid=24+(ranger?Math.max(0,8-Math.floor(y/2)):0)
      b(mid-w,y,2*w+1,1,shade)
      b(mid-w+1,y,Math.round(w*1.65),1,base)
      b(mid-w+2,y,Math.max(1,Math.round(w*.52)),1,light)
      if(y>=15&&y<39){
        const inner=Math.min(11,Math.round(3+(y-15)*.94))
        b(23-inner,y,inner*2+3,1,light)
        b(24-inner,y,inner*2+1,1,ink)
      }
    }
    l(11,19,19,8,shine);l(12,19,16,14,shine)
    for(const d of sides){
      l(24+d*17,39,24+d*9,42,d<0?light:base,1)
      l(24+d*18,37,24+d*10,40,a)
      l(24+d*4,16,24+d*12,24,d<0?shine:light)
      if(death){
        l(24+d*12,25,24+d*13,37,a)
        l(24+d*5,23,24+d*9,18,dark,1)
      }
    }
    if(death)skull(24,28)
    else if(mage){
      star(24,12,4,a)
      for(const d of sides){p(24+d*6,13,shine);star(24+d*15,34,1,a)}
    }else{
      l(14,34,31,38,base,3);l(14,32,33,35,light);l(16,36,27,38,dark)
      for(let i=0;i<15;i++){
        const x=32+Math.round(i*.74),y=21-i
        const r=Math.round(4*Math.sin(i*Math.PI/14))
        b(x-r,y,2*r+1,1,gold);b(x,y,r+1,1,a)
        if(i%4===2)p(x-r,y,0)
      }
      l(31,23,42,7,ivory);clasp(34,21,4)
    }
  }
  function helm(){
    if(rank<3){
      o(31,10,11,6,shade);o(30,9,11,6,a);o(30,12,7,5,dark)
      l(39,8,42,17,a,2);l(26,5,34,5,shine)
    }
    o(24,22,15,14,dark);o(23,21,14,13,base);o(21,17,10,8,light)
    l(13,18,20,11,shine,1);b(10,22,29,15,dark)
    plate(37,14,6,shade,11);plate(35,12,7,base,10)
    b(9,20,31,8,ink)
    for(const d of sides){
      l(24,20,24+d*15,18,base,2);l(24,19,24+d*15,16,shine)
      l(24+d*4,24,24+d*10,23,a)
      l(24+d*3,30,24+d*13,27,d<0?light:base,2)
      for(let j=0;j<3;j++)b(24+d*(5+3*j),32-j,1,5-j,ink)
      l(24+d*13,36,24+d*2,40,shine)
      if(rank===3){
        l(24+d*4,14,24+d*11,6,gold,2);l(24+d*11,6,24+d*11,15,brass,1)
      }
    }
    plate(10,3,30,base,2);b(22,12,1,23,shine)
    if(rank===3){plate(4,1,11,gold,-3);b(12,13,25,3,gold);b(13,13,22,1,ivory)}
    clasp(24,16,4)
  }
  function goggles(){
    b(3,15,43,16,shade);b(4,17,41,10,base);b(5,18,39,2,light)
    for(const x of [14,34]){
      l(x-3,33,x+4,36,dark,3)
      disc(x,24,10,m);o(x,24,8,8,ink)
      o(x,24,6,6,shade);o(x,25,5,5,base);o(x-1,26,5,3,a)
      l(x-4,22,x,19,a,1);l(x-4,23,x,19,ivory)
      p(x+4,25,ivory);l(x-4,28,x-1,25,ivory)
      for(const j of [-1,1])b(x-1,23+j*9,3,2,gold)
    }
    b(22,21,5,5,ink);b(22,22,5,2,light)
    if(rank>1){b(36,8,4,8,dark);b(37,8,2,5,shine);o(38,7,2,2,a)}
  }
  function dome(){
    b(37,6,2,15,dark);o(38,6,2,2,a)
    o(24,23,17,18,dark);o(23,21,16,15,light);o(20,19,12,12,shine)
    o(24,22,15,13,base);o(24,23,14,12,ink)
    o(24,22,12,10,0x303467);o(24,24,12,8,0x19234a)
    o(24,28,10,4,0x276594);o(24,29,9,3,0x359fc0)
    l(15,21,20,15,0x8df7ff,1);l(15,21,19,16,ivory);star(29,19,2,ivory)
    b(15,37,19,5,shade);b(16,38,17,2,a);b(19,38,10,2,light)
    for(const d of sides){
      const x=24+d*16
      b(x-2,20,5,11,shade);b(x-1,21,3,7,light);b(x-1,25,3,3,a)
    }
  }
  function shoulders(){
    if(ranger){
      for(const x of [34,39,44]){
        l(x-7,22,x,4,brass,1);l(x-2,9,x,4,a,1);l(x-1,10,x,5,ivory)
      }
      l(38,15,32,31,strap,5);l(38,15,32,31,brass,3)
      l(33,10,43,14,ink,2);l(33,10,43,14,gold)
    }
    if(space){b(8,9,33,21,shade);b(10,7,29,3,dark);b(12,7,24,1,light)}
    plate(10,12,23,dark,2);plate(11,11,21,base,3)
    b(15,16,6,15,light);b(27,17,5,13,dark)
    for(const d of sides){
      const x=24+d*14
      if(mage){
        l(x,15,x+3*d,30,shade,5);l(x-1,15,x+2*d,30,d<0?light:base,4)
        l(x-2*d,23,x+5*d,26,dark,1);l(x-2*d,24,x+5*d,27,a)
        l(x-d,29,x+6*d,32,light,1)
      }else{
        l(x,16,x+2*d,23,dark,4);l(x,16,x+2*d,22,base,3)
        b(x-4,22,9,3,shade);b(x-3,22,7,1,a)
      }
      if(knight){
        for(let j=2;j>=0;j--){
          const y=12+4*j
          o(x,y,7,5,ink);o(x,y-1,6,4,base);o(x-1,y-2,4,2,light)
          b(x-4,y-3,5,1,shine)
          if(j===0)b(x-4,y-1,8,2,a)
        }
      }
      if(space){
        o(x,17,5,6,base);o(x,16,5,5,light);b(x-4,17,9,2,a)
      }
      if(mage||ranger){
        l(x,13,24,22,shade,4);l(x,12,24,20,d<0?light:base,4)
        l(x,13,24,21,shine);l(x,15,24,23,a)
      }
    }
    o(24,10,10,6,light);o(24,9,8,5,shade);o(24,9,6,3,ink)
    b(19,4,11,1,shine)
  }
  function coat(){
    for(let j=0;j<12;j++){
      const w=9+Math.floor(j*.45)
      b(24-w,30+j,w*2+1,1,shade);b(25-w,30+j,w,1,light)
      b(26,30+j,Math.floor(w*.6),1,base)
      if(j===9)b(24-w,30+j,2*w+1,1,a)
    }
    shoulders()
    if(knight){
      for(const d of sides){
        l(24,24,24+d*9,18,shade,2);l(24,22,24+d*9,16,shine,1)
        l(24,27,24+d*10,22,light)
        l(24+d*3,35,24+d*3,41,ink)
      }
      clasp(24,21,5)
    }else if(space){
      b(15,16,18,12,shade);b(16,17,16,10,light);b(18,18,12,5,ink)
      b(19,19,10,2,a);b(18,24,3,2,0xe34d47);b(23,24,3,2,0x70eaff)
      for(const d of sides){
        l(24+d*13,23,24+d*9,31,ink,2);l(24+d*13,23,24+d*9,31,shine)
      }
    }else if(mage){
      if(death)skull(24,21)
      else{star(24,21,4,a);star(16,26,1,a);star(32,26,1,a)}
    }else{
      l(13,31,34,11,ink,3);l(13,30,34,10,strap,3);l(11,29,32,9,gold)
      if(gunner)for(let i=0;i<5;i++){
        const x=16+i*4,y=27-i*4
        l(x-2,y-2,x+2,y+2,ink,2);l(x-2,y-2,x+2,y+2,gold,1)
        l(x-2,y-2,x+1,y+1,ivory);p(x+2,y+2,a)
      }
      else clasp(25,20,4)
    }
    belt(29,11)
    if(mage)star(24,37,2,a)
  }
  function legs(){
    if(mage){
      plate(11,9,29,dark,-10);plate(12,7,27,base,-9)
      for(const d of sides){
        l(24+d*5,13,24+d*10,38,shade,2)
        l(24+d*4,15,24+d*8,38,light)
        l(24+d*3,14,24+d*5,40,a)
      }
      b(6,37,37,2,a);plate(28,6,16,shade,4)
      if(death)skull(24,29)
      else star(24,33,3,a)
    }else for(const d of sides){
      const x=24+d*8
      // Taper into the knees and open the cuffs over the boots.
      const ankle=x+d
      b(x-6,10,13,15,shade);b(x-5,11,11,13,base);b(x-5,13,4,9,light)
      b(x-5,23,11,4,dark);b(x-4,23,5,2,light)
      b(ankle-5,26,11,13,shade);b(ankle-4,26,9,12,base);b(ankle-4,27,3,10,light)
      b(ankle-6,37,13,4,dark);b(ankle-5,38,11,1,a);b(ankle-4,40,6,1,base)
      if(knight){
        for(let i=0;i<3;i++){
          b(x-6,15+i*4,13,4,shade);b(x-6,15+i*4,12,2,light)
        }
        disc(x,30,6,m);b(x-2,27,5,5,light);b(x-1,28,3,3,a)
        b(x-4,35,8,2,shine)
      }else if(space){
        for(const y of [16,26,29,32,37]){b(x-6,y,13,2,dark);b(x-5,y,9,1,shine)}
        b(ankle-5,34,10,2,light)
        b(x-5,18,10,6,shade);b(x-4,19,8,4,light);b(x-4,20,8,2,a)
      }else if(gunner){
        b(x-5,19,11,3,ink);b(x-5,26,11,3,ink)
        b(x+d*5-4,15,9,15,strap);b(x+d*5-3,16,7,10,brass)
        b(x+d*5-3,17,7,5,shade);b(x+d*5-1,20,3,2,a)
        b(x-5,33,11,2,dark)
      }else{
        for(const y of [19,25,31]){
          l(x-5,y,x+5,y+4,shade,1);l(x-5,y,x+5,y+4,a)
          l(x+5,y-1,x-4,y+4,strap)
        }
      }
    }
    belt(7,14)
  }
  if(slot==='armor')coat()
  else if(slot==='legs')legs()
  else if(mage||ranger)hood()
  else if(knight)helm()
  else if(gunner)goggles()
  else dome()
  if(rank>=2)star(6,8,2,a)
  if(rank===3){star(42,37,2,a);star(12,4,1,ivory)}
  return finish()
}

import {mythicIcon} from './mythic-icons.js'
import {infernalIcon} from './infernal.js'
import {regalia} from '../regalia.js'
import {outfitIcon} from './regalia-icons.js'

// Six paint values for each raw material, in the same order as the forge.
const inks=[
  '3c1f3a 622b4b 8b4562 b66582 e29b99 ffe0ad',
  '502341 8e3657 c34a65 ed7584 ffa7b2 fff2dc',
  '692c3f a84b30 de772d ffae35 ffe774 fffbd9',
  '21192e 332336 54394a 795354 a57664 ffaf72',
  '451c31 852539 c33a37 f75e32 ff9e44 ffe4a3',
  '5c1438 972140 dd353b ff624e ffa580 fff5a0',
  '193649 22605b 439176 7abf8c c6e997 fff8c9',
  '452541 7d3b46 b56244 d88e58 f5bb7d fff1bc',
  '1c3166 235488 328cc5 4bd7e8 9affef f0ffff',
  '251b36 322443 4b3574 7851a4 ca79be ffa6d9',
  '26244f 494072 726aa2 9a9fc3 c8d2ea f7ffff',
  '1b183e 37246b 5838a8 8550d8 c383fc ffe2ff'
].map(row=>row.split(' ').map(value=>parseInt(value,16)))
const ink=0x1b112a,ivory=0xfffae4,gold=inks[2],steel=inks[10],teal=inks[8]
const rays=[0xff6663,0xff963a,0xe68bff,0x7ccaff,0xffe566,0xad87ff,0x72fff4,0x97ff86,
  0x83ee91,0xffc696,0xc5e9e8,0x97edff,0xffde80,0xfd5b9a,0xf37631,0xdafff9]
const glyphs=[
  [17,27,27,10,10,0,0],[4,4,31,14,31,4,4],[14,17,23,21,29,1,14],[4,14,17,21,21,14,4],
  [4,21,14,10,31,0,0],[6,12,24,24,24,13,7],[6,12,8,31,2,6,12],[17,10,4,4,14,21,4],
  // Guild knots, foundry stamps and the three seals of the Thrones.
  [4,14,21,4,4,14,21],[14,17,16,16,17,14,4],[31,4,4,4,4,4,31],
  [4,10,17,14,17,10,4],[17,21,31,14,14,4,4],
  [14,31,21,31,14,14,10],[4,6,11,19,21,17,14],[4,10,21,31,21,4,4]
]
const {sin,cos,abs,round,floor,sqrt}=Math
function grid(){
  const data=new Uint32Array(48*48)
  function p(x,y,c){if(x>=0&&x<48&&y>=0&&y<48)data[y*48+x]=c}
  function b(x,y,w,h,c){for(let i=0;i<w;i++)for(let j=0;j<h;j++)p(x+i,y+j,c)}
  function o(x,y,a,d,c){
    for(let i=-d;i<=d;i++){
      const n=floor((a+.5)*sqrt(1-(i/(d+.5))**2))
      b(x-n,y+i,2*n+1,1,c)
    }
  }
  function l(x,y,u,v,c,r=0){
    const n=Math.max(abs(x-u),abs(y-v),1)
    for(let i=0;i<=n;i++)o(x+round(i*(u-x)/n),y+round(i*(v-y)/n),r,r,c)
  }
  function star(x,y,r,c){b(x-r,y,2*r+1,1,c);b(x,y-r,1,2*r+1,c);p(x,y,ivory)}
  function jewel(x,y,a,d,m){
    for(let j=-d;j<=d;j++){
      const n=round(a*(1-abs(j/d)))
      for(let i=-n;i<=n;i++){
        const side=i<0?1:0
        p(x+i,y+j,m[abs(i)===n?(i<=0?5:1):j<0?3+side:1+side])
      }
    }
    star(x-1,y-2,1,m[5])
  }
  function disc(x,y,r,m){
    o(x,y,r,r,m[0]);o(x,y-1,r-1,r-1,m[4]);o(x,y,r-2,r-2,m[2])
    o(x,y,r-3,r-3,m[3]);b(x-2,y-r+1,5,1,m[5])
  }
  function rune(x,y,id,c){
    for(const edge of [1,0])glyphs[id].forEach((row,j)=>{
      for(let i=0;i<5;i++)if(row&(16>>i))o(x+i-2,y+j-3,edge,edge,edge?ink:c)
    })
  }
  function finish(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=48
    const g=canvas.getContext('2d'),image=g.createImageData(48,48),out=image.data
    for(let i=0;i<data.length;i++){
      let color=data[i]
      if(!color&&(data[i-48]||data[i+48]||i%48&&data[i-1]||i%48!==47&&data[i+1]))color=ink
      if(!color)continue
      out[4*i]=color>>16;out[4*i+1]=color>>8&255;out[4*i+2]=color&255;out[4*i+3]=255
    }
    g.putImageData(image,0,0)
    return canvas
  }
  return {p,b,l,o,star,jewel,disc,rune,finish}
}

export function gearArt(item){
  if(item.infernal)return infernalIcon(item.slot,grid())
  if(item.mythic)return mythicIcon(item,grid(),inks)
  const {tier:t,slot,rune:id,material}=item
  const suit=regalia[item.uniform]
  const m=suit?suit.palette.map(c=>parseInt(c.slice(1),16)):item.nightfire?[0x190f2a,0x321934,0x532348,0xa03456,0xec5142,0xffbc63]:inks[material]
  const glow=suit?parseInt(suit.accent.slice(1),16):item.nightfire?0xffdb68:rays[id],trim=t===4?gold:t>=2?steel:inks[7]
  if(suit&&['helmet','armor','legs'].includes(slot))return outfitIcon(suit,slot,grid(),m,glow)
  const {p,b,l,o,star,jewel,disc,rune,finish}=grid()
  function shaft(start,end){
    l(start,47-start,end,47-end,m[0],3)
    l(start,46-start,end,46-end,m[3],2)
    l(start-1,45-start,end-1,45-end,m[5])
    for(let k=start+2;k<start+12;k+=3)l(k-2,46-k,k+2,49-k,m[1])
    disc(start,47-start,3,trim);p(start,47-start,glow)
  }
  if(slot==='crossbow'){
    // A broad transverse prod, taut strings meeting at the trigger nut,
    // then the much shorter stock under a steel quarrel.
    for(const d of [-1,1]){
      const x=20+d*(12+t),y=27+d*(12+t)
      l(x,y,17,30,ivory)
      for(let j=0;j<=12+t;j++){
        const u=j/(12+t),curve=round(8*(1-u*u))
        const px=20+curve+j*d,py=27-curve+j*d
        o(px,py,3,3,m[0]);o(px,py-1,2,2,m[3])
        p(px+1,py-3,m[5])
        if(j%5===3)p(px,py,glow)
      }
      disc(x,y,3,trim);p(x,y,glow)
      if(t>=2)jewel(26+7*d,21+7*d,3,4,trim)
    }
    l(7,40,28,19,m[0],4);l(7,39,28,18,m[3],3)
    l(6,37,26,17,m[5]);l(8,41,11,38,trim[2],2)
    for(let j=0;j<3;j++)l(4+2*j,38-2*j,8+2*j,42-2*j,m[1])
    l(16,30,34,12,ink,2);l(16,30,34,12,steel[2],1)
    l(16,29,34,11,steel[5])
    for(const d of [-1,1])l(23,23,20+d*3,26+d*3,glow,1)
    // Scan across the point rather than stacking diagonal one-pixel lines.
    for(let x=29;x<=42;x++)for(let y=4;y<=17;y++){
      const u=42-x,v=y-4,d=u+v
      if(d<=18&&abs(u-v)<=d*.5)p(x,y,u>=v?steel[5]:steel[2])
    }
    disc(16,31,6,m);rune(16,31,id,glow)
  }else if(slot==='bow'){
    l(5,9,9,41,0xffd99b);l(9,41,40,43,0xffd99b)
    for(let i=0;i<=36;i++){
      const a=i/36,f=round(9*sin(a*Math.PI))
      const x=5+i+f,y=8+i-f
      o(x,y,3,3,m[0]);o(x,y,2,2,m[3]);p(x+1,y-1,m[5])
      if(i%6===0)p(x,y,glow)
    }
    for(const k of [0,1])jewel(6+k*34,9+k*33,4,5,trim)
    l(6,42,40,8,m[0],1);l(6,42,40,8,glow)
    jewel(39,9,4,6,trim);disc(30,18,5,m);rune(30,18,id,glow)
  }else if(slot==='sword'){
    shaft(6,23)
    const length=[22,25,27,29,30][t]
    // Sample along and across the spine so each profile has its own tip,
    // grind and fuller. The sabre and cutlass have a forward curve.
    for(let x=6;x<47;x++)for(let y=1;y<40;y++){
      const d=(x-y+19)*.5
      if(d<0||d>length)continue
      const u=d/length,z=(x+y-47)*.5+(t<2?round(4*u*u):0)
      const width=[2.5,2+3*u,3,4,4+sin(u*14)][t]*Math.min(1,(1-u)*5)
      if(abs(z)>width)continue
      const shade=z< -width+.8?5:z>=width-.8?1:z<0?4:z===0?2:3
      p(x,y,m[shade])
      if(z===0&&d>7&&u<.85)p(x,y,glow)
    }
    const a=5+t
    l(14-a,33-a,14+a,33+a,trim[0],2);l(14-a,32-a,14+a,32+a,trim[4],1)
    if(t===1){l(20,40,13,43,trim[3],1);l(13,43,7,42,trim[3],1)}
    if(t>1)for(const d of [-1,1])jewel(15+a*d,31+a*d,2,4,trim)
    disc(15,32,5,m);rune(15,32,id,glow)
  }else if(slot==='gun'){
    const left=10-t*2,end=34+t*2
    for(let i=0;i<15;i++){
      const x=left+5-floor(i*.3)
      b(x,25+i,10,1,m[0]);b(x+1,25+i,7,1,m[2]);b(x+2,25+i,2,1,m[4])
      if(i%3===0)b(x+3,25+i,6,1,m[1])
    }
    l(left+12,31,left+18,31,trim[3]);l(left+18,31,left+20,26,trim[2])
    if(t)b(23,26,6,5+t,trim[2])
    if(t>=2){b(13,10,18,5,steel[1]);b(15,10,13,2,m[4]);b(29,9,3,7,glow)}
    b(left,15,end-left,12,m[0]);b(left,16,end-left,7,m[3]);b(left,16,end-left,2,m[5])
    b(left+1,25,end-left-3,2,m[1]);b(24,18,end-23,4,ink);b(25,19,end-24,2,glow)
    if(t>2)for(let i=23;i<36;i+=4)b(i,16,2,8,m[1])
    if(t===4){b(32,12,11,3,m[3]);b(32,27,11,3,m[3]);b(36,13,6,1,glow);b(36,28,6,1,glow)}
    else{b(end-1,14,4,14,m[1]);b(end,15,2,9,m[4])}
    disc(left+8,21,7,m);rune(left+8,21,id,glow)
  }else if(slot==='staff'){
    shaft(5,31)
    for(const d of [-1,1]){
      const x=30+d*(6+t),y=17+d*(6+t)
      l(23,24,x,y,m[1],2);l(23,23,x,y,m[4])
      if(t>=1)l(x,y,x+4,y-4,trim[4],1)
      if(t>=3)jewel(x+2,Math.max(7,y-5),3,5,trim)
    }
    if(t===4)for(let i=0;i<72;i++){
      const a=i/12
      o(32+round(12*cos(a)),15+round(12*sin(a)),1,1,i%8<3?glow:gold[3])
    }
    jewel(32,15,6+t,8+t,m);rune(32,15,id,glow)
  }else if(slot==='wand'){
    // The wardstone floats in a crescent above a short wrapped grip.
    shaft(10,22)
    l(12,33,15,36,trim[4],1);l(17,28,20,31,trim[4],1)
    for(const d of [-1,1]){
      const x=26+d*(7+t),y=21+d*(7+t)
      l(21,26,x,y,trim[0],2);l(21,25,x,y-1,trim[4],1)
      l(x,y,x+4,y-4,trim[2],1);l(x,y-1,x+4,y-5,trim[5])
      if(t>=2)jewel(x+4,y-4,2,3,m)
    }
    jewel(31,16,5+t,7+t,m);rune(31,16,id,glow)
    star(37,8,2,glow);star(42,14,1,ivory)
    if(t>2)star(21,5,2,glow)
  }else if(slot==='helmet'){
    o(24,22,16,15,m[0]);o(24,21,15,14,m[3]);o(21,16,10,7,m[4])
    l(13,15,19,10,m[5],1)
    b(8,20,33,11+2*t,m[1]);b(10,22,29,8+2*t,ink)
    for(const d of [-1,1]){
      const x=24+d*13
      l(x,21,x-d*3,31+t*2,m[2],3);l(x,22,x-d*3,31+t*2,m[4])
      l(24+d*4,24,24+d*9,23,glow)
      if(t>1)jewel(x+d*3,15,3,t*2,trim)
      if(t>2)for(let i=0;i<3;i++)l(24+d*4,31+3*i,24+d*8,29+3*i,m[2],1)
    }
    b(7,18,35,4,trim[2]);b(7,18,35,1,trim[5])
    if(t){b(22,7,5,25+t,trim[3]);b(23,7,1,24+t,trim[5])}
    if(t===4)jewel(24,9,4,7,m)
    disc(24,17,6,m);rune(24,17,id,glow)
  }else if(slot==='legs'){
    for(const d of [-1,1]){
      const x=24+d*8
      for(let j=0;j<31;j++){
        const r=j<12?8:6
        b(x-r,10+j,r*2,1,m[1]);b(x-r+1,10+j,r*2-3,1,m[3]);b(x-r+2,10+j,2,1,m[4])
      }
      for(let j=0;j<=t;j++)b(x-7,14+2*j,14,1,trim[2])
      b(x-6,37,12,3,trim[3])
      if(t>0)disc(x,27,5+t%2,m)
      if(t>1)jewel(x,28,3,3+t,trim)
    }
    b(8,6,32,6,trim[1]);b(8,6,32,2,trim[4])
    disc(24,10,6,m);rune(24,10,id,glow)
  }else if(slot==='boots'){
    for(const [x,y] of [[12,30],[28,38]]){
      b(x-8,y-13-3*t,15,14+3*t,m[0]);b(x-7,y-13-3*t,12,14+3*t,m[3])
      b(x-8,y-13-3*t,16,4,trim[3]);b(x-8,y-13-3*t,16,1,trim[5])
      for(let j=0;j<t;j++)l(x-5,y-8-j*3,x+4,y-7-j*3,trim[2],1)
      o(x+8,y,9,5,m[2]);o(x+10,y-2,6,3,m[4]);b(x+8,y-4,6,1,m[5])
      b(x-8,y,18,5,m[3]);b(x-8,y+3,25,3,m[0]);b(x-8,y+3,25,1,trim[3])
      disc(x,y-3,6,m);rune(x,y-3,id,glow)
    }
  }else if(slot==='ring'){
    o(24,27,17,16,m[0]);o(24,26,16,15,m[3]);o(24,25,15,14,m[5])
    o(24,26,14,13,m[2]);o(24,27,11,11,m[1]);o(24,28,10,9,0)
    if(t>1)for(const d of [-1,1])jewel(24+d*12,18,3,t+2,trim)
    if(t===1||t===3)disc(24,12,8+t,m)
    else jewel(24,13,8+t,7+t,trim)
    disc(24,13,5,m);rune(24,13,id,glow)
  }else if(slot==='band'){
    for(let i=0;i<=14+3*t;i++){
      o(24,35-i,17,7,m[0]);o(24,34-i,16,7,i%7===0?trim[4]:i%7===1?trim[1]:m[3])
      b(11,37-i,3,1,m[4]);b(35,37-i,3,1,m[2])
    }
    o(24,20-t*3,16,6,trim[4]);o(24,20-t*3,13,4,m[1]);o(24,21-t*3,12,3,ink)
    jewel(24,32-t,9+t,7+t,trim);disc(24,32-t,5,m);rune(24,32-t,id,glow)
  }else if(slot==='shield'){
    if(t<2){
      disc(24,24,15+4*t,trim);disc(24,24,12+4*t,m)
    }else for(let y=0;y<39;y++){
      const r=Math.min(13+t,10+y,round((38-y)*(t===3?1.9:.8)))
      b(24-r,y+5,2*r+1,1,trim[3]);p(24-r,y+5,trim[5])
      if(r>3&&y>2){
        b(27-r,y+5,2*r-5,1,m[2]);b(27-r,y+5,r-3,1,m[4])
      }
    }
    for(const d of [-1,1]){
      l(24,24,24+d*(9+t),16,trim[4],1)
      if(t===4)jewel(24+d*13,13,5,9,m)
    }
    disc(24,23,8,trim);disc(24,23,6,m);rune(24,23,id,glow)
  }else if(slot==='armor'){
    for(let y=9;y<=36+t;y++){
      const a=14-floor((y-9)/6)+(t===3&&y>31?3:0)
      b(24-a,y,2*a+1,1,m[0]);b(25-a,y,2*a-1,1,m[2]);b(26-a,y,a-2,1,m[3])
      if(y>26&&(y-27)%4===0)b(25-a,y,2*a-1,1,m[4])
    }
    for(const d of [-1,1]){
      l(24,28,24+12*d,20,trim[2],1);l(24,27,24+12*d,19,trim[4])
      const x=24+d*13
      if(t>0){
        if(t>=3)jewel(x+2*d,11,4,8,trim)
        o(x,16,4+t,6+t,m[0]);o(x,14,4+t,5+t,m[3]);o(x-1,12,3+t,3,m[4])
        l(x-3,12,x+1,10,m[5]);b(x-3,19,7,2,trim[4])
        if(t>=2)jewel(x,16,2,4,m)
      }
    }
    o(24,9,9,7,trim[3]);o(24,8,8,6,ink);o(24,6,9,5,0)
    b(14,32,21,4,ink);b(15,33,19,2,trim[2]);b(21,31,7,6,trim[4]);b(23,32,3,4,m[1])
    rune(24,21,id,glow)
  }else if(slot==='charm'){
    for(const d of [-1,1])for(let i=0;i<=8;i++){
      const x=24+d*round(14*cos(i*.19)),y=5+i*2
      o(x,y,2,2,trim[1]);o(x,y-1,1,1,trim[5]);p(x,y,ink)
    }
    if(t===1||t===4)for(const d of [-1,1])for(let j=0;j<4;j++){
      l(24+d*6,27+j,24+d*(18-j*2),16+j*4,trim[2],2)
      l(24+d*6,26+j,24+d*(18-j*2),15+j*4,trim[4])
    }
    if(t===2||t===4)jewel(24,29,10+t,12+t,m)
    else disc(24,28,9+t,m)
    if(t===3)for(const d of [-1,1])jewel(24+d*12,28,3,6,trim)
    rune(24,28,id,glow)
  }else{
    shaft(6,34)
    if(slot==='axe'){
      for(const d of (t===4?[-1,1]:[1]))for(let i=-5-t;i<=5+t;i++){
        const x=28+i,y=19-i
        const outer=10+floor(t/2)-floor(i*i/16)
        const inner=abs(i)<3?0:3+floor(i*i/16)
        for(let j=inner;j<=outer;j++){
          const shade=j===outer?5:j>=outer-2?4:j===inner?1:i<0?2:3
          b(x+d*j,y+d*j,2,2,m[shade])
        }
      }
      l(22,11,34,23,m[1],3);l(22,9,34,21,m[4],1)
    }else if(t===4){
      for(let i=0;i<19;i++){
        const a=floor((19-i)*.46)
        l(25+i-a,22-i-a,25+i+a,22-i+a,m[i%3===0?5:2],1)
      }
      l(18,17,30,29,gold[3],2)
    }else{
      for(let i=-16;i<=15;i++){
        const d=round(i*i/48),a=Math.max(0,round((16-abs(i))*.26))
        const x=29+i-d,y=18+i+d
        l(x-a,y+a,x+a,y-a,m[2],1);l(x,y,x+a,y-a,m[4]);p(x+a+1,y-a-1,m[5])
      }
      if(t===1)jewel(16,7,4,5,m)
      if(t===2)jewel(39,29,4,7,m)
      if(t===3)l(36,38,42,28,m[4],3)
    }
    disc(28,19,6,trim);rune(28,19,id,glow)
  }
  if(t>1){
    star(8,10,t-1,glow);star(39,37,t-2,glow)
    if(t>2){star(18,5,1,glow);star(34,42,1,glow)}
    if(t===4)for(let i=0;i<12;i++){
      const a=i*.52,x=24+round(21*cos(a)),y=24+round(21*sin(a))
      p(x,y,glow);p(x,y-1,ivory)
    }
  }
  if(item.nightfire){
    for(const [x,y,size] of [[9,25,6],[20,16,10],[31,11,8],[38,35,7],[21,40,5]]){
      for(let j=0;j<size;j++){
        const off=round(1.4*sin(j*.93+x)),r=floor(3*(1-j/size))
        b(x+off-r,y-j,1+2*r,1,0xe63c34)
        if(r)b(x+off-r+1,y-j,2*r-1,1,0xff953e)
        if(j<3)p(x+off,y-j,0xfff0a2)
      }
    }
  }
  return finish()
}

export {grid,inks,ink,ivory,gold,steel,teal,glyphs}

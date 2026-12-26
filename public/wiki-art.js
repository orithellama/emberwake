import {companionArt} from './companions.js'
import {rareArt} from './scarcity.js'
import {actor} from './art/actors.js'
import {scenery} from './art/scenery.js'
import {peak} from './art/mountains.js'
import {facades} from './districts.js'
import {townscape} from './art/townscape.js'
import {royal} from './art/royal.js'
import {vessel,corsair,raider,meteor,sentry} from './flight.js'
import {icon} from './art/icons.js'

const terrain='tree bush rock ore shroom flower log stump cactus house market tower cave dungeon'.split(' ')
const court='palace king spire relay shuttle guard lunar'.split(' ')
const cast='hero fire chest sign letter shrine villager angel slime bat wraith demon guardian'.split(' ')
const aliases={
  player:'hero',courier:'hero',merchant:'villager',smith:'villager',resident:'villager',npc:'villager',
  keeper:'angel',waystone:'shrine',camp:'fire',campfire:'fire',boss:'guardian',champion:'guardian',
  archive:'library',door:'gate',display:'book',caravan:'wagon',observatory:'tower',shipwreck:'ship',
  sanctuary:'angel',graveyard:'shrine',oasis:'well',watchpost:'tower',fair:'market',oona:'lunar',
  armor:'shield',charm:'relic',sunleaf:'flower',glowshroom:'shroom',tonic:'potion'
}
export function wikiArt(kind,variant=0,realm=0){
  const k=String(kind).toLowerCase()
  if(k.startsWith('companion-'))return companionArt(k.slice(10))
  if(k.startsWith('rare-'))return rareArt(k.slice(5))
  if(Object.hasOwn(currencies,kind))return specimen('currency',kind)
  if(['moth','kestrel','sunbell'].includes(k))return vessel(['moth','kestrel','sunbell'].indexOf(k),1)
  const id=aliases[k]||k,v=variant&3,r=realm&3
  if(id==='corsair')return corsair(1)
  if(id==='raider')return raider()
  if(id==='drone')return sentry(1)
  if(id==='comet')return meteor()
  if(id==='ship')return vessel(v,1)
  if(court.includes(id))return royal(id,r,v,1)
  if(facades.includes(id))return townscape(id,r,v,1)
  if(id==='peak')return peak(r,v)
  if(terrain.includes(id))return scenery(id,v,r,1)
  if(cast.includes(id))return actor(id,v,1,0)
  return icon(id)
}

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
const rays=[0xff6663,0xff963a,0xe68bff,0x7ccaff,0xffe566,0xad87ff,0x72fff4,0x97ff86]
const glyphs=[
  [17,27,27,10,10,0,0],[4,4,31,14,31,4,4],[14,17,23,21,29,1,14],[4,14,17,21,21,14,4],
  [4,21,14,10,31,0,0],[6,12,24,24,24,13,7],[6,12,8,31,2,6,12],[17,10,4,4,14,21,4]
]
const currencies={bloom:1,hellfire:4,halo:8,darkGold:7,darkMatter:11,coin:2}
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
  const {tier:t,slot,rune:id,material}=item
  const m=inks[material],glow=rays[id],trim=t===4?gold:t>=2?steel:inks[7]
  const {p,b,l,o,star,jewel,disc,rune,finish}=grid()
  function shaft(start,end){
    l(start,47-start,end,47-end,m[0],3)
    l(start,46-start,end,46-end,m[3],2)
    l(start-1,45-start,end-1,45-end,m[5])
    for(let k=start+2;k<start+12;k+=3)l(k-2,46-k,k+2,49-k,m[1])
    disc(start,47-start,3,trim);p(start,47-start,glow)
  }
  if(slot==='sword'){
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
  return finish()
}

// Fieldbook specimens are drawn at a uniform scale independent of world art.
export function specimen(type,id){
  const {p,b,l,o,star,jewel,disc,rune,finish}=grid()
  const n=Number(id)||0
  if(type==='fish'){
    const m=inks[[2,6,1,7,3,4,5,10,8,2,8,10,9,11,9,11][n]]
    const fin=[inks[4],inks[2],steel,teal][floor(n/4)]
    const a=[10,13,12,16,11,12,16,16,10,13,14,16,11,13,12,16][n]
    const d=[5,8,8,6,7,10,4,5,5,7,14,8,5,8,10,4][n]
    const eel=n===6||n===15,ray=n===10
    for(const k of [-1,1]){
      const x=19+a
      l(x-2,24,42,24+k*(n===2?14:7),fin[2],2)
      l(x-2,24,43,24+k*5,fin[4])
      if(n===2)l(39,24+10*k,45,24+12*k,fin[4])
      if(ray)l(16,24,25,24+k*18,teal[3],2)
    }
    for(let i=0;i<13;i++){
      const t=round(sin(i/13*Math.PI)*4)
      b(14+i,23-d-t,1,t+4,fin[i%3===0?2:4])
    }
    for(let i=-a;i<=a;i++){
      const x=20+i,y=24+(eel?round(4*sin(i*.27)):0)
      const span=round(d*sqrt(1-(i/a)**2)*(1-.3*i/a))
      for(let j=-span;j<=span;j++){
        const shade=j===-span?5:j<0?3:j>span*.6?4:2
        p(x,y+j,m[shade])
        if((i*3+j*5+n)%9===0&&abs(j)<span-2)p(x,y+j,m[shade+1])
      }
      if(n===15&&i%2)p(x,y-span,ivory)
    }
    if(!ray){
      o(10,24,5,d-1,m[3]);b(5,26,6,1,m[1])
      o(11,22,3,3,ivory);o(10,22,2,2,ink);p(10,21,ivory)
      l(18,25,24,29,fin[2],2);l(18,24,24,28,fin[4])
    }else{
      for(const k of [-1,1])o(12,24+k*4,2,2,ink)
    }
    if(n===9){o(16,9,8,3,gold[4]);o(16,9,6,1,0)}
    if(n===14){l(15,16,11,7,m[4]);l(11,7,5,11,m[4]);disc(5,12,3,gold);star(5,12,2,ivory)}
    if(n===3){b(2,27,9,6,ivory);l(2,27,6,30,inks[1][3]);l(10,27,6,30,inks[1][3])}
    if(n===7||n===14)for(let x=6;x<12;x+=2)b(x,26,1,2,ivory)
    if(n===11)for(let i=0;i<5;i++)jewel(16+i*4,16+i,2,4,gold)
    if(n===12||n===5)star(38,13,3,gold[4])
    if(n===1||n===13||n===2)for(let i=0;i<3;i++)l(20+5*i,19,17+i*5,23,m[1],1)
  }else if(type==='meal'){
    const m=inks[7]
    o(24,30,19,9,steel[2]);o(24,28,19,8,ivory);o(24,28,15,6,steel[4])
    if(n===4){
      o(24,27,16,11,teal[1]);o(24,24,16,7,teal[4]);o(24,24,14,5,inks[11][3])
      for(let i=0;i<6;i++)o(13+i*4,23+i%3,2,1,i%2?gold[4]:inks[6][4])
    }else if(n===1){
      for(const y of [20,28]){
        l(6,y+5,41,y-3,m[2])
        for(let i=0;i<5;i++)disc(12+i*6,y+4-i*2,4,inks[[4,6,7,1,2][i]])
      }
    }else{
      o(22,25,14,7,m[1]);o(22,23,14,7,m[4]);o(22,22,13,6,n===2?steel[5]:inks[4][3])
      for(let i=0;i<4;i++)l(14+i*5,19,11+i*5,25,m[2],1)
      if(n===3){disc(33,26,6,gold);o(11,28,5,3,inks[6][3]);o(25,29,3,3,inks[1][3])}
    }
    for(const x of [15,25,32])for(let i=0;i<7;i++)p(x+round(sin(i)),7+i,ivory)
  }else if(type==='material'){
    const m=inks[n]
    if(n%3===0){
      for(let j=0;j<21;j++)o(32-j,15+j,9,7,m[j===0?4:2])
      for(let i=-5;i<7;i+=3)l(32+i,12+i,10+i,34+i,m[i%2?4:1])
      disc(12,34,8,m);o(12,34,4,4,m[1]);o(12,34,2,2,m[4])
      l(25,20,20,10,m[2],2);p(20,8,m[5])
    }else if(n%3===1){
      for(const [x,y] of [[5,25],[13,13]]){
        for(let i=0;i<13;i++){
          const a=floor(i*.45)
          b(x+6-a,y+i,20+a*2,1,m[i<4?4:i<7?3:2]);b(x+8-a,y+i,4,1,m[5])
        }
        b(x+1,y+13,30,2,m[1])
      }
      star(35,13,3,ivory)
    }else{
      jewel(14,27,9,13,m);jewel(33,27,10,14,m);jewel(23,21,12,19,m);star(20,11,3,ivory)
    }
  }else if(type==='currency'){
    const m=inks[currencies[id]??2]
    if(id==='darkMatter'){
      for(let i=0;i<100;i++){
        const a=i/16
        o(24+round(18*cos(a)),24+round(12*sin(a)-6*cos(a)),1,1,m[2+i%4])
      }
      jewel(24,23,12,18,m);rune(24,23,5,ivory)
    }else{
      disc(24,25,17,m);disc(24,23,17,m)
      o(24,23,12,12,m[1]);o(24,24,11,11,m[2])
      const symbol={bloom:7,hellfire:6,halo:4,darkGold:5,coin:3}[id]??4
      for(let j=0;j<7;j++)for(let i=0;i<5;i++)if(glyphs[symbol][j]&(16>>i))b(17+3*i,14+3*j,3,3,m[5])
      star(13,11,3,ivory)
    }
  }else if(type==='relic'){
    const m=inks[[7,6,11,8,3,10,10,8,2,11,7,7][n]]
    if(n===0){
      o(24,15,10,8,m[4])
      for(let j=0;j<21;j++){
        const a=10+floor(j/6)
        b(24-a,15+j,a*2,1,m[3]);b(26-a,15+j,4,1,m[5])
        if(j%4===0)for(let x=22-a;x<33;x+=5)p(x,15+j,m[1])
      }
      b(10,35,28,4,m[2])
    }else if(n===1){disc(24,24,16,m);o(24,25,7,7,inks[1][3]);l(24,20,29,14,m[1],1)}
    else if(n===2||n===8){
      b(8,10,32,28,m[2]);b(9,11,30,25,ivory)
      if(n===2)for(let i=0;i<100;i++)p(24+round(cos(i)*i*.12),23+round(sin(i)*i*.1),m[2+i%3])
      else{for(let i=0;i<5;i++)b(13,15+4*i,15,2,m[2]);b(32,13,4,19,m[3])}
    }else if(n===3||n===6){
      l(10,39,33,14,m[2],3);l(9,38,32,13,m[5],1);disc(33,14,9,m)
      if(n===3)jewel(33,12,6,10,inks[4])
    }else if(n===4){
      for(let j=0;j<30;j++){const a=10-floor(j/3);b(24-a,10+j,2*a+1,1,steel[3]);b(24-a,10+j,3,1,steel[5])}
      rune(24,17,0,gold[4])
    }else if(n===5){disc(24,24,15,m);o(22,22,9,9,m[4]);star(18,16,4,ivory)}
    else if(n===7){
      l(24,10,24,37,m[3],2);l(14,16,34,16,m[4],2)
      for(const d of [-1,1]){l(24,38,24+d*13,28,m[3],2);jewel(24+d*13,26,4,6,m)}
      disc(24,9,5,m)
    }else if(n===9){disc(24,24,17,gold);o(24,24,12,12,ink);l(16,33,32,15,m[4],2);star(24,24,3,ivory)}
    else if(n===10){for(const x of [15,33]){o(x,24,7,11,m[4]);o(x,18,8,5,m[3]);o(x,17,5,3,m[5])}}
    else{l(9,39,32,14,m[3],2);l(14,35,19,40,m[3],2);disc(32,14,10,m);o(32,14,5,5,0)}
  }else if(type==='trophy'){
    const m=inks[[6,4,8,11][n]]
    if(n===0){
      o(16,17,10,10,m[3]);o(32,17,10,10,m[3])
      for(let j=0;j<21;j++){const a=20-j;b(24-a,21+j,2*a+1,1,m[j<12?3:2])}
      rune(24,22,7,gold[4])
    }else if(n===1){
      for(let i=0;i<4;i++){o(24,15+6*i,15,6,m[2]);o(24,13+6*i,14,4,m[4]);o(24,13+6*i,10,2,m[0])}
      jewel(24,12,6,10,gold)
    }else if(n===2){
      for(let j=0;j<26;j++){const a=round(sin(Math.PI*j/26)*10);l(13+j-a,33-j-a,13+j+a,33-j+a,m[j%4?3:4])}
      l(6,42,38,7,m[5],1)
    }else{
      disc(24,35,5,gold);o(24,20,12,14,m[3]);b(12,20,25,12,m[3]);b(8,31,33,5,gold[3]);rune(24,21,2,ivory)
    }
    star(37,8,3,gold[4])
  }else return wikiArt(String(id))
  return finish()
}

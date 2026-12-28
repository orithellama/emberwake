import {surfaceStyle} from './surface-style.js'

// Rooms use a fixed floor plan so the player and guests can walk on the
// same floor in every district. Each trade has its own wall bays and inlay.
const themes={
  inn:     ['bottle','fire',   '95374a','d85d46','ffc670'],
  forge:   ['anvil', 'forge',  '71333f','de633f','ffb652'],
  library: ['books', 'books',  '225066','2f9295','ecc376'],
  chapel:  ['altar', 'altar',  '573871','985383','f9c678'],
  bakery:  ['bread', 'oven',   'a94b4a','f28760','ffe2ac'],
  guild:   ['board', 'arms',   '284752','4c8977','f5bc57'],
  house:   ['bed',   'fire',   '713668','c7506a','ffa96c'],
  tower:   ['books', 'orrery', '3b326b','7156bb','8cebdd'],
  bank:    ['boxes', 'vault',  '143e58','278c87','ffcf68'],
}
const dark=0x1a1228,ink=0x261731,plum=0x42213b,wood=0x6f3543,
  oak=0xa85846,top=0xd88252,beige=0xffcf82,gold=0xffba4f,ivory=0xfff0b5,
  slate=0x4c3a55,metal=0x81748b,silver=0xd7d0cd,red=0xc43e47,leaf=0x499276
const glass=[
  [0x38547e,0x4fc2c4,0xa6ffe8],[0x993449,0xf8693e,0xffd26d],
  [0x8160ad,0xfb9284,0xffefb5],[0x403571,0x8f63ce,0xe5a7ff]
]
const books=[0x5466a0,0x2d836e,0xc45c4c,0x854d79,0xdb963f,0x54796d,0x763955]
// Each hall uses its own local stone or timber. Colors run from the
// shadow in the joints through two grain tones to the dressed edge.
const floors={
  inn:    [0x592a39,0x89413c,0x9e5041,0xbe6848],
  house:  [0x663449,0x9c514e,0xab594d,0xcd745b],
  guild:  [0x402637,0x6e393a,0x784239,0x9e5540],
  bakery: [0x86433d,0xac5c46,0xb8684c,0xd98d5b],
  library:[0x382033,0x6b3239,0x783b3e,0x915045],
  bank:   [0x30273f,0x4a425e,0x5d536b,0x7e7488],
  forge:  [0x231b32,0x433348,0x4f3a49,0x604453],
  chapel: [0x57405a,0x79607c,0x876c82,0xaa8490],
  tower:  [0x241d3c,0x40335c,0x4a3a69,0x684f81]
}

function mix(a,b,t){
  const r=(a>>16)*(1-t)+(b>>16)*t
  const g=(a>>8&255)*(1-t)+(b>>8&255)*t
  return r<<16|g<<8|((a&255)*(1-t)+(b&255)*t)|0
}

export function room(kind,realm=0,frame=0,frontier){
  const [west,east,...colors]=themes[kind]||themes.house
  const style=surfaceStyle({r:realm,frontier})
  const [rock,wall,brass,window,spark]=[style.shade,style.wall,style.trim,style.glass,style.glow].map(c=>parseInt(c.slice(1),16))
  const [base,dye,trim]=colors.map((c,i)=>mix(parseInt(c,16),[rock,window,brass][i],style.id?.64:0))
  const [deep,blue,light]=style.id?[rock,window,spark]:glass[0]
  const f=frame&3
  const masonry=['forge','tower','chapel','bank'].includes(kind)
  const [joint,low,high,edge]=(floors[kind]||floors.house).map((c,i)=>mix(c,i<2?rock:wall,style.id?.56:0))
  const enamel=mix(base,dark,.28)
  let seed=7622+kind.length+Object.keys(themes).indexOf(kind)*957
  const rnd=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296)}
  const width=342,height=234,pixels=new Uint32Array(width*height).fill(0x140e22)
  const lights=[]
  function rect(x,y,w,h,c){
    for(let i=0;i<h;i++)pixels.fill(c,(y+i)*width+x,(y+i)*width+x+w)
  }
  const dot=(x,y,c)=>{pixels[y*width+x]=c}
  function line(x,y,tx,ty,c){
    const n=Math.max(Math.abs(tx-x),Math.abs(ty-y),1)
    for(let i=0;i<=n;i++)dot(x+Math.round((tx-x)*i/n),y+Math.round((ty-y)*i/n),c)
  }
  function oval(x,y,rx,ry,c){
    for(let i=-ry;i<=ry;i++){
      const a=Math.round(rx*Math.sqrt(1-i*i/(ry*ry)))
      rect(x-a,y+i,a*2+1,1,c)
    }
  }
  function gem(x,y,r,c){
    for(let i=-r;i<=r;i++){
      const a=r-Math.abs(i)
      rect(x-a,y+i,a*2+1,1,c)
    }
  }
  function border(x,y,w,h,a,b,c){
    rect(x,y,w,h,a);rect(x+1,y+1,w-2,h-2,b)
    rect(x+2,y+2,w-4,h-4,c)
  }
  function beam(x,y,w,h){
    border(x,y,w,h,dark,wood,plum)
    rect(x+1,y+1,w-2,1,oak)
    if(h>w)rect(x+2,y+2,1,h-4,oak)
    for(let side of [0,1]){
      const u=x+(w>h?3+side*(w-8):Math.floor(w/2))
      const v=y+(h>w?3+side*(h-8):Math.floor(h/2))
      rect(u-1,v-1,3,3,dark);dot(u,v,top)
    }
  }
  function plank(x,y,w,h,c,stone=false){
    rect(x,y,w,h,joint)
    rect(x+1,y+1,w-1,h-1,c)
    rect(x+1,y+1,w-2,1,edge)
    const grain=mix(c,joint,.28)
    rect(x+w-1,y+1,1,h-1,grain);rect(x+1,y+h-1,w-1,1,grain)
    for(let i=0;i<(stone?3:6);i++){
      const u=x+2+rnd(w-5),v=y+2+rnd(h-3)
      rect(u,v,1+rnd(Math.min(x+w-u,stone?3:9)),1,i%3?grain:mix(c,edge,.46))
    }
    if(!stone){dot(x+2,y+3,joint);dot(x+w-3,y+h-3,joint)}
  }
  function candle(x,y){
    rect(x-2,y-1,5,2,oak);rect(x-1,y-6,3,6,beige);rect(x-1,y-6,1,5,ivory)
    gem(x,y-9,2,0xf16a2a);rect(x-1,y-10,3,3,gold)
    rect(x,y-10,1,3,ivory);dot(x+(f===2?1:0),y-12,gold)
    lights.push([x,y-9,26+f,39,23,5])
  }
  function pendant(x,y){
    for(let i=y>100?y-20:15;i<y-8;i+=3){rect(x-1,i,3,2,ink);dot(x,i,oak)}
    border(x-5,y-7,11,15,dark,wood,0xff9842)
    rect(x-3,y-5,3,10,0xffe270);rect(x-2,y-3,2,7,ivory)
    rect(x-6,y-8,13,3,plum);rect(x-5,y-8,9,1,oak)
    rect(x-3,y-10,7,2,wood);rect(x-6,y+5,13,3,plum)
    rect(x-4,y+5,8,1,top);gem(x,y+9,2,oak)
    lights.push([x,y,50+f,47,24,2])
  }
  function arch(x,y,w,h,color){
    const radius=Math.floor(w/2)
    oval(x,y+radius,radius,radius,color)
    rect(x-radius,y+radius,w,h-radius,color)
  }
  function windowAt(x){
    arch(x,19,29,44,dark);arch(x,21,25,40,oak);arch(x,22,23,39,ink)
    arch(x,24,19,35,deep)
    for(let i=-9;i<=9;i++){
      const py=39+Math.round(2*Math.cos(i*.63))
      rect(x+i,py,1,59-py,blue)
      rect(x+i,46+rnd(2),1,6,light)
      const h=4+rnd(6)
      rect(x+i,59-h,1,h,deep)
      if(rnd(2))dot(x+i,60-h,blue)
    }
    oval(x-4,32,3,3,light);dot(x+4,30,ivory);dot(x+6,35,ivory)
    rect(x-1,24,3,35,plum);rect(x-9,37,19,2,plum);rect(x-9,48,19,2,plum)
    beam(x-16,59,33,6)
    lights.push([x,43,33,0,13,23])
    for(const k of [-1,1]){
      const side=x+13*k
      for(let y=25;y<61;y++){
        const w=Math.min(8,3+Math.floor(Math.abs(46-y)/3))
        rect(side-(k===1?w:0),y,w,1,base)
        dot(side-k*Math.floor(w/2),y,dye)
      }
      rect(side-(k===1?4:1),44,6,2,gold)
      rect(side-(k===1?7:0),58,7,1,trim)
    }
  }
  // Flat designs only in the walkable area. The central crest is woven
  // into cloth or set into the floor, never freestanding furniture.
  function rosette(x,y,r,c){
    gem(x,y,r,c)
    for(const k of [-1,1]){
      line(x,y+k*(r+2),x,y,c)
      line(x+k*(r+2),y,x,y,c)
    }
    gem(x,y,r-1,base)
    dot(x,y,c)
  }
  function crest(x,y){
    const thread=mix(trim,dye,.36)
    oval(x,y,22,22,enamel);oval(x,y,21,21,dye);oval(x,y,20,20,enamel)
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      gem(x+Math.round(Math.sin(a)*18),y+Math.round(Math.cos(a)*18),i%4?1:2,i%4?dye:thread)
    }
    if(kind==='inn'){
      // The Drowsy Fox.
      for(let i=0;i<17;i++){
        const w=i<7?11:17-i
        rect(x-w,y-6+i,w*2+1,1,dye)
        if(i>7)rect(x-w,y-6+i,w*2+1,1,thread)
      }
      for(const k of [-1,1]){
        for(let j=0;j<7;j++)rect(x+k*9-(k===1?j:1),y-12+j,j+2,1,dye)
        line(x+8*k,y,x+6*k,y+2,enamel);line(x+6*k,y+2,x+4*k,y+1,enamel)
      }
      gem(x,y+6,2,enamel)
    }else if(kind==='bakery'){
      for(let k=-1;k<=1;k++){
        line(x-k*4,y+12,x+k*8,y-8,thread)
        for(let i=0;i<4;i++)for(const side of [-1,1]){
          const u=x+k*(3+i*2),v=y-i*3
          line(u,v,u+2*side,v-2,thread);dot(u+side,v-2,thread)
        }
      }
      rect(x-5,y+5,11,2,dye);gem(x,y+5,2,thread)
    }else if(kind==='library'){
      for(const k of [-1,1])for(let i=0;i<12;i++){
        const t=Math.round(2*Math.sin(Math.PI*i/13))
        rect(x+i*k,y-6-t,1,14,dye)
        rect(x+i*k,y-7-t,1,12,thread)
        if(i>1&&i<10)for(const d of [-4,-1,2])dot(x+i*k,y+d-t,base)
      }
      rect(x,y-7,1,15,base);rosette(x,y-12,2,thread)
    }else if(kind==='bank'){
      oval(x,y,12,12,thread);oval(x,y,10,10,base);oval(x,y,9,9,dye)
      for(let i=-7;i<=7;i++){
        const h=4+Math.max(0,5-Math.abs(i)*2,Math.abs(i)-3)
        rect(x+i,y+3-h,1,h,thread)
      }
      rect(x-6,y+4,13,2,thread);gem(x,y,2,base)
    }else if(kind==='guild'){
      for(const k of [-1,1]){
        for(let i=0;i<3;i++)line(x-11*k+i,y-11,x+10*k+i,y+10,thread)
        line(x+4*k,y+11,x+11*k,y+4,dye)
      }
      for(let i=-8;i<=8;i++){
        const h=18-Math.floor(i*i/9)
        rect(x+i,y-8,1,h,enamel)
        if(Math.abs(i)<7)rect(x+i,y-7,1,h-3,dye)
      }
      rosette(x,y-1,4,thread)
    }else if(kind==='chapel'){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        gem(x+Math.round(Math.sin(a)*10),y+Math.round(Math.cos(a)*10),4,i%2?dye:thread)
      }
      rosette(x,y,6,thread)
    }else{
      oval(x-2,y-1,11,11,thread);oval(x+3,y-4,10,10,enamel)
      rosette(x+5,y-2,3,dye);gem(x+8,y+6,2,thread)
    }
  }
  function rug(x,y,w,h){
    const cx=x+w/2,cy=y+h/2
    for(let i=3;i<w-2;i+=3){
      rect(x+i,y-2,1,3,rnd(2)?dye:oak);rect(x+i,y+h,1,3,rnd(2)?oak:dye)
    }
    rect(x+1,y+2,w,h,joint)
    border(x,y,w,h,joint,base,dye)
    border(x+3,y+3,w-6,h-6,trim,base,base)
    border(x+7,y+7,w-14,h-14,dye,base,base)
    for(let i=8;i<w-8;i++)for(let j=8;j<h-8;j++){
      const weave=kind==='bakery'?((i>>3)+(j>>3))%2:((i+j)%12===0||(i-j)%12===0)
      if(weave)dot(x+i,y+j,mix(base,dye,kind==='bakery'?.46:.23))
    }
    for(let i=10;i<w-8;i+=8){
      gem(x+i,y+5,1,trim);gem(x+i,y+h-6,1,trim)
    }
    for(const k of [-1,1]){
      const u=cx+k*(w/2-5)
      for(let i=10;i<h-8;i+=8)gem(u,y+i,1,trim)
      for(const d of [-1,1]){
        const v=cy+d*(h/2-5)
        gem(u,v,4,dye);gem(u,v,2,trim);gem(u,v,1,base)
      }
    }
    if(w>50){
      const horizontal=w>h
      for(const k of [-1,1]){
        const u=cx+(horizontal?36*k:0),v=cy+(horizontal?0:36*k)
        rosette(u,v,5,dye)
        for(const d of [-1,1]){
          for(let i=0;i<5;i++){
            const a=(23+i*5)*k,b=(15-Math.round(Math.sin(i*.8)*4))*d
            gem(cx+(horizontal?a:b),cy+(horizontal?b:a),i%2?1:2,i===2?trim:dye)
          }
        }
      }
      crest(cx,cy)
      return
    }
    const r=Math.min(w/2,h/2)-11
    for(const k of [-1,1])for(const j of [-1,1]){
      line(cx+k*r,cy,cx,cy+j*r,dye)
      line(cx+k*(r-5),cy,cx,cy+j*(r-5),dye)
    }
    for(const k of [-1,1]){
      gem(cx+k*r,cy,3,trim);gem(cx,cy+k*r,3,trim)
    }
    gem(cx,cy,6,dye);gem(cx,cy,3,trim);gem(cx,cy,2,base)
  }
  // Foundation, floorboards, walkable carpets and paneled wall.
  border(16,10,310,213,dark,plum,ink)
  for(let y=76;y<213;y+=10){
    for(let x=28;x<312;){
      let n=masonry?20:25+rnd(25)
      if(x===28)n=12+rnd(11)
      if(x+n+9>=312)n=312-x
      const tint=kind==='bank'?((x>>4)+(y-76)/10)%2:rnd(5)/4
      plank(x,y,n,10,mix(low,high,tint),masonry)
      x+=n
    }
  }
  if(kind==='chapel'||kind==='guild'||kind==='bank')rug(135,91,72,114)
  else if(kind==='tower'){
    // Brass star chart. The planet highlights pulse in turn.
    const brass=mix(edge,beige,.55)
    for(const [r,c] of [[47,joint],[46,brass],[45,base],[40,dye],[39,joint],[38,enamel],[25,dye],[24,enamel],[13,brass],[12,base]]){
      oval(171,149,r+Math.floor(r/4),r,c)
    }
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24
      gem(171+Math.round(53*Math.cos(a)),149+Math.round(43*Math.sin(a)),i%6?1:3,i%6?dye:brass)
    }
    for(const x of [-1,1])for(const y of [-1,1]){
      rosette(171+42*x,149+35*y,3,dye)
      line(171,149,171+x*7,149+y*7,beige)
    }
    for(let i=0;i<3;i++){
      const a=.45+i*2,r=13+12*i
      const x=171+Math.round(1.25*r*Math.cos(a)),y=149+Math.round(r*Math.sin(a))
      oval(x,y,6,6,joint);oval(x,y,5,5,deep);oval(x-1,y-1,4,4,blue);dot(x-1,y-3,light)
      if(i===f)gem(x-2,y-3,2,light)
    }
    rosette(171,149,7,trim);gem(171,149,3,brass);gem(171,149,1,light)
    lights.push([171,149,56,5,12,35])
  }else if(kind==='forge'){
    for(const k of [-1,1]){
      const x=171+k*81
      for(const j of [-1,1])for(let i=0;i<3;i++){
        const u=x+(i-1)*28,v=146+j*38
        border(u-13,v-4,27,10,dark,slate,ink)
        for(let m=-10;m<=10;m+=4)rect(u+m,v-2,1,6,mix(wood,red,.25+(m+10)%3*.3))
        dot(u-11,v-2,metal);dot(u+11,v+3,metal)
      }
    }
    for(const [r,c] of [[40,dark],[39,metal],[38,slate],[33,dark],[32,oak],[31,plum],[30,joint]]){
      for(let i=-r;i<=r;i++){
        const a=Math.min(r,Math.floor(1.42*r)-Math.abs(i))
        rect(171-a,147+i,2*a+1,1,c)
      }
    }
    for(let i=0;i<16;i++){
      const a=(i+.5)*Math.PI/8
      const x=171+Math.round(Math.cos(a)*36),y=147+Math.round(Math.sin(a)*36)
      gem(x,y,2,ink);gem(x,y-1,1,metal)
    }
    const brass=mix(top,wood,.6)
    for(let i=0;i<12;i++)rect(149+i,136+i,39-i-(i>6?i-6:0),1,i===0?top:brass)
    for(let i=0;i<7;i++)rect(163-Math.floor(i*i/8),148+i,17+2*Math.floor(i*i/8),1,brass)
    rect(157,155,29,5,brass);rect(157,155,29,1,top)
    rect(153,139,35,1,oak);rect(164,148,15,2,wood)
    for(let i=0;i<3;i++)line(165,127+i,182,121+i,oak)
    for(let i=0;i<6;i++)line(160+i,124,163+i,132,i===0?top:brass)
    for(const x of [175,182,191])gem(x,134-(x-175)%6,1,top)
  }else{
    rug(114,105,114,70)
  }
  for(const x of [51,247]){
    if(['house','inn','library'].includes(kind))rug(x,107,44,38)
    if(kind==='chapel')for(let y=105;y<=185;y+=20){
      gem(x+21,y,5,ink);gem(x+21,y,4,metal);gem(x+21,y,3,slate);gem(x+21,y,1,trim)
    }
    if(kind==='tower')for(let j=0;j<7;j++){
      const u=x+rnd(50),v=106+rnd(78)
      rosette(u,v,j%2+1,metal)
    }
  }
  // Window light reaches over the floorboards. The pane shadows follow
  // the same skew as the reflected arch. Leave clear paths to both bays.
  for(const x of [123,219]){
    const k=x===123?-1:1
    for(let v=0;v<68;v++){
      if(v===23||v===24||v===45||v===46)continue
      const r=Math.min(10+Math.floor(v/7),Math.round(5*Math.sqrt(68-v)))
      for(let u=-r;u<=r;u++){
        if(Math.abs(u)<2)continue
        const i=(v+78)*width+x+u+Math.round(v*.26)*k
        const tint=kind==='chapel'?(u<0?0xff95ae:0x88ecff):light
        pixels[i]=mix(pixels[i],tint,(1-v/73)*(kind==='chapel'?.42:.24))
      }
    }
    lights.push([x+10*k,101,43,5,8,15])
  }
  for(let y=76;y<211;y++)for(let x=32;x<310;x++){
    const edge=Math.min(x-32,309-x,y-76,211-y)
    const i=y*width+x
    let shade=Math.max(0,31-edge)*.015
    if(edge<6)shade+=.15
    if(y<100&&Math.abs(x-171)<34)shade+=.32
    if(y<92&&Math.abs(Math.abs(x-171)-96)<27)shade+=.25
    if(shade>0)pixels[i]=mix(pixels[i],dark,Math.min(.78,shade))
  }
  rect(26,12,290,64,ink)
  for(let y=17;y<72;y+=8)for(let x=26-(y%16===1?9:0);x<308;x+=19){
    const shade=masonry?[0x45314a,0x52384f,0x634357]:[0x743c41,0x683341,0x713640]
    rect(x,y,18,7,shade[rnd(3)])
    rect(x+1,y,16,1,masonry?0x72516a:0x935044)
  }
  beam(19,70,303,7)
  const fascia=masonry?slate:wood,lip=masonry?metal:oak
  function cornice(x,y,w){
    border(x,y,w,10,dark,fascia,ink)
    rect(x+1,y+1,w-2,2,lip);rect(x+2,y+1,w-5,1,mix(lip,trim,.38))
    rect(x+2,y+5,w-4,3,fascia)
    for(let u=x+6;u<x+w-4;u+=10){
      rect(u-2,y+4,5,5,dark);rect(u-1,y+4,3,4,lip);dot(u,y+4,trim)
    }
  }
  cornice(14,7,314)
  // A stepped lintel, recessed jambs and raised side rails give the room
  // a cutaway silhouette without covering the keeper or either exhibit.
  function pillar(x,y){
    const stone=masonry&&kind!=='forge'
    border(x-10,y,21,23,dark,joint,fascia)
    border(x-10,y-5,21,20,dark,lip,stone?slate:wood)
    border(x-8,y-4,17,16,ink,fascia,base)
    gem(x,y+4,6,enamel);gem(x,y+4,4,dye);gem(x,y+4,2,trim);dot(x,y+3,ivory)
    rect(x-8,y+14,17,1,lip);rect(x-7,y+17,15,1,joint)
    for(const k of [-1,1])rect(x+k*8,y+16,1,5,lip)
  }
  for(const x of [15,310]){
    const u=x+8
    border(x,11,17,206,dark,lip,fascia)
    for(let y=17;y<201;y+=15){
      border(x+2,y,13,15,ink,fascia,joint)
      rect(x+4,y+1,8,1,lip)
    }
    for(const k of [-1,1]){
      rect(u+k*7,15,1,199,lip)
      rect(u+k*6,15,1,199,ink)
    }
    cornice(x-2,66,21)
  }
  for(const x of [44,107,139,203,235,298]){
    border(x-5,14,11,63,dark,fascia,joint)
    rect(x-3,18,2,57,lip);rect(x+2,18,1,57,fascia)
    for(const k of [-1,1])for(let n=0;n<6;n++)line(x+k*5,36-n,x+k*23,18-n,[dark,joint,fascia,lip,fascia,dark][n])
    for(const y of [17,66]){
      border(x-7,y,15,8,dark,lip,fascia)
      rect(x-5,y+2,11,1,lip)
      gem(x,y+4,2,ink);dot(x,y+4,trim)
    }
  }
  pillar(23,10);pillar(318,10)
  for(const x of [123,219])windowAt(x)
  // A heraldic standard behind the counter.
  rect(157,19,29,34,ink);rect(158,20,27,32,base)
  for(let i=0;i<13;i++)rect(159+i,51+i,25-i*2,1,base)
  for(const x of [160,181])rect(x,21,2,29,dye)
  for(const k of [-1,1]){
    line(171,59,171+11*k,48,dye);line(171,57,171+10*k,47,trim)
    rect(171+8*k,21,1,28,enamel)
  }
  rect(154,18,35,3,oak);rect(154,18,35,1,gold)
  if(kind==='bank'){
    rect(171,26,1,18,trim);rect(166,42,11,2,trim);rect(163,30,17,1,trim)
    gem(171,26,2,trim)
    for(const x of [165,177]){
      for(const k of [-1,1])line(x,30,x+k*3,37,dye)
      rect(x-4,37,9,1,trim);rect(x-2,38,5,1,gold)
    }
  }else if(kind==='library'){
    book(171,39)
    for(let i=0;i<5;i++)rect(170+i,32-i,3,5,trim)
    line(171,37,177,24,ivory)
  }else if(kind==='guild'){
    rect(164,30,15,11,trim)
    line(164,30,171,36,base);line(171,36,178,30,base)
    gem(171,36,2,red)
  }else{
    gem(171,34,8,dye);gem(171,34,5,trim);gem(171,34,3,base)
    rect(171,25,1,18,trim);rect(167,34,9,1,trim)
  }
  for(let i=0;i<6;i++)rect(142+3*i,14-2*i,59-6*i,3,i%2?fascia:lip)
  for(const k of [-1,1]){
    line(171,2,171+29*k,14,dark)
    line(171,4,171+26*k,15,trim)
    gem(171+27*k,14,3,ink);gem(171+27*k,14,1,gold)
  }
  gem(171,12,8,ink);gem(171,12,6,lip);gem(171,12,5,base)
  gem(171,12,3,trim);gem(171,12,1,ivory)
  if(kind==='chapel'||kind==='tower'){
    for(let i=-3;i<=3;i++){
      const x=171+i*5,y=33+Math.abs(i)*2
      rect(x-1,23,3,y-22,i%2?deep:blue)
      gem(x,y,2,i%2?light:trim)
    }
    rosette(171,31,6,trim)
    lights.push([171,31,37,20,12,36])
  }
  function bottle(x,y,c){
    const h=7+rnd(3)
    rect(x-2,y-h+3,5,h-2,ink);rect(x-1,y-h,3,4,ink)
    rect(x-1,y-h+3,3,h-3,c);rect(x,y-h,1,4,c)
    rect(x-1,y-h,3,1,top);rect(x-1,y-h+4,1,2,ivory)
  }
  function loaf(x,y){
    oval(x,y-2,6,3,wood);oval(x,y-3,5,3,top);oval(x,y-4,4,2,gold)
    for(let i=-3;i<=3;i+=3)line(x+i,y-5,x+i-1,y-3,ivory)
  }
  function rack(x,goods){
    border(x-25,24,51,56,dark,oak,wood)
    rect(x-22,27,45,49,ink)
    for(let shelf=0;shelf<3;shelf++){
      const y=39+shelf*16
      if(goods==='books'){
        for(let i=x-20;i<x+19;){
          const w=2+rnd(4),h=7+rnd(6)
          rect(i,y-h,w,h,books[rnd(books.length)])
          rect(i,y-h+2,w,1,rnd(2)?gold:oak);rect(i,y-2,w,1,wood)
          i+=w+1
        }
      }else if(goods==='bread'){
        for(let j=-1;j<=1;j++)loaf(x+j*14,y-1)
      }else{
        for(let j=-2;j<=2;j++)bottle(x+j*8,y-1,books[rnd(books.length)])
      }
      rect(x-23,y,47,4,dark);rect(x-23,y,47,2,oak)
      rect(x-23,y,47,1,top)
    }
    beam(x-26,21,53,6)
    border(x-25,76,51,8,dark,oak,wood)
    for(let j=-1;j<=1;j++){
      border(x+j*16-8,77,16,6,plum,wood,oak)
      rect(x+j*16-2,79,5,2,plum);rect(x+j*16-1,79,3,1,gold)
    }
    if(goods==='bread'){
      for(let i=-3;i<=3;i++){
        const u=x+i*7,c=i%2?dye:beige
        rect(u-3,21,7,7,c);oval(u,27,3,2,c);rect(u-3,21,7,1,i%2?top:ivory)
      }
    }
    for(const k of [-1,1]){
      rect(x+k*24,26,1,49,top)
      gem(x+k*23,24,2,wood);dot(x+k*23,24,gold)
    }
  }
  function hearth(x,bay){
    const oven=bay==='oven'
    border(x-19,15,39,65,dark,slate,plum)
    for(let y=19;y<75;y+=7)for(let i=-1;i<=1;i++){
      rect(x+i*12-5,y,11,6,rnd(2)?slate:0x60435a)
      rect(x+i*12-5,y,10,1,metal)
    }
    border(x-24,45,49,36,dark,metal,slate)
    beam(x-27,39,55,7)
    arch(x,49,37,32,metal);arch(x,51,33,30,plum);arch(x,53,29,28,ink)
    for(let i=-2;i<=2;i++){
      const y=72+Math.abs(i),h=[13,9,15,11][(f+i+4)&3]-Math.abs(i)*2
      for(let j=0;j<h;j++){
        const w=Math.round(4*(1-j/h)),cx=x+i*5+Math.round(Math.sin((j+f+i)*.5))
        rect(cx-w,y-j,w*2+1,1,j<h*.24?ivory:j<h*.54?gold:j<h*.8?0xfc7027:0xce332d)
      }
      rect(x+i*6-3,75+(i&1),6,4,dark)
      rect(x+i*6-2,75+(i&1),4,2,red)
    }
    beam(x-26,79,53,6)
    if(oven){rect(x-16,70,33,3,ink);loaf(x-7,71);loaf(x+6,71)}
    if(bay==='forge'){
      for(let i=-2;i<=2;i++)rect(x+i*6,59,2,16,ink)
      rect(x-14,58,29,2,ink);rect(x-14,72,29,2,ink)
    }
    gem(x,29,7,ink);gem(x,29,5,oak);gem(x,29,3,gold)
    candle(x-18,38);candle(x+18,38)
    lights.push([x,70,55+f*2,76,30,0])
  }
  function bench(x,y,w){
    rect(x-w/2-2,y+3,w+4,16,ink)
    rect(x-w/2,y+5,w,13,wood)
    for(let i=x-w/2+1;i<x+w/2-1;i+=8){
      rect(i,y+6,1,11,plum);rect(i+1,y+7,1,10,oak)
    }
    rect(x-w/2-2,y-1,w+4,10,ink)
    rect(x-w/2-1,y,w+2,7,oak)
    rect(x-w/2-1,y,w+2,1,top)
    rect(x-w/2-1,y+5,w+2,2,top)
    for(let k of [-1,1])gem(x+k*(w/2-4),y+12,1,gold)
  }
  function blade(x,y){
    for(let k of [-1,1]){
      for(let i=0;i<5;i++)line(x+13*k+i-2,y-13,x-8*k+i-2,y+8,[ink,metal,silver,ivory,ink][i])
      for(let i=0;i<3;i++)line(x-13*k+i-1,y+13,x-7*k+i-1,y+7,oak)
      line(x-11*k,y+4,x-4*k,y+11,gold)
    }
  }
  function book(x,y){
    rect(x-8,y-6,17,9,plum);rect(x-7,y-7,15,8,beige)
    rect(x-6,y-7,6,7,ivory);rect(x,y-7,1,9,top)
    for(let i=0;i<3;i++){
      rect(x-5,y-6+2*i,4,1,top);rect(x+2,y-6+2*i,3,1,oak)
    }
  }
  function plant(x,y){
    border(x-6,y-11,13,12,dark,oak,wood);rect(x-7,y-12,15,3,top)
    for(let i=-2;i<=2;i++){
      const u=x+i*4,v=y-22+rnd(6)
      line(x,y-11,u,v,0x34615b)
      oval(u,v,3,4,0x234656);oval(u-1,v-1,2,3,leaf);dot(u-1,v-2,0x8bc785)
      if(rnd(2)){gem(u,v-3,2,red);dot(u,v-3,gold)}
    }
  }
  function display(x,bay){
    if(['fire','forge','oven'].includes(bay))return hearth(x,bay)
    if(['books','bread','bottle'].includes(bay))return rack(x,bay)
    if(bay==='boxes'||bay==='vault'){
      border(x-26,21,53,61,dark,metal,slate)
      border(x-23,24,47,55,ink,trim,plum)
      if(bay==='boxes'){
        for(let i=-1;i<=1;i++)for(let j=0;j<5;j++){
          const a=x+14*i,b=27+j*10
          border(a-6,b,13,10,dark,metal,slate)
          rect(a-4,b+3,4,2,beige);rect(a+2,b+4,2,3,ink)
          dot(a+3,b+3,gold)
        }
      }else{
        // Brass-rimmed steel vault with a six-spoke locking wheel.
        const rings=[dark,metal,silver,slate,dark,gold,wood,slate]
        rings.forEach((color,i)=>oval(x,52,22-i,22-i,color))
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6
          const u=d=>x+Math.round(d*Math.cos(a)),v=d=>52+Math.round(d*Math.sin(a))
          gem(u(19),v(19),1,ink);dot(u(19),v(19),gold)
          if(i%2)continue
          line(x,53,u(11),v(11)+1,ink);line(x,52,u(11),v(11),gold)
          gem(u(11),v(11),2,oak);gem(u(11),v(11),1,ivory)
        }
        oval(x,52,5,5,ink);oval(x,52,4,4,gold);gem(x,52,2,base)
        for(const y of [36,60])border(x-24,y,8,9,ink,metal,silver)
        gem(x+14,31,2,ivory)
      }
      beam(x-27,79,55,6)
      return
    }
    if(bay==='bed'){
      border(x-24,52,49,34,ink,oak,wood)
      border(x-22,48,45,30,plum,beige,ivory);rect(x-22,60,45,19,dye)
      rect(x-22,60,45,3,base);rect(x-22,72,45,2,trim)
      for(const k of [-1,1]){
        border(x+k*10-8,50,17,8,top,beige,ivory)
        rect(x+23*k,45,2,34,oak);gem(x+23*k,45,3,plum);gem(x+23*k,44,2,top)
      }
      for(let i=-18;i<=18;i+=6)gem(x+i,67,2,(i/6)%2?base:trim)
      rect(x-22,75,45,2,base)
      border(x-16,21,33,22,dark,top,deep)
      oval(x+5,28,4,4,light)
      for(let i=-13;i<=13;i++){
        const v=32+Math.round(3*Math.sin(i*.48))
        rect(x+i,v,1,41-v,blue)
        const h=3+Math.round(1.8*Math.sin(i*.26))
        rect(x+i,41-h,1,h,0x296355);dot(x+i,41-h,leaf)
      }
      beam(x-25,78,51,7)
      return
    }
    bench(x,65,48)
    if(bay==='anvil'||bay==='arms'){
      border(x-23,20,47,40,ink,oak,plum)
      blade(x,39)
      if(bay==='anvil'){
        rect(x-8,58,17,9,slate);rect(x-11,64,23,3,metal)
        for(let i=0;i<7;i++)rect(x-18+i,53+i,32-i,1,i===0?silver:metal)
      }else{
        gem(x,46,12,ink);gem(x,46,10,gold);gem(x,46,8,base);gem(x,46,5,dye)
        gem(x,46,3,silver)
      }
    }else if(bay==='board'){
      border(x-24,22,49,36,ink,top,wood)
      for(let j=0;j<2;j++)for(let i=-1;i<=1;i++){
        const u=x+i*14-5+rnd(3),v=24+15*j+rnd(3)
        rect(u,v,10,12,beige);rect(u+1,v+2,6,1,wood);rect(u+2,v+5,7,1,oak)
        gem(u+5,v+9,2,red);dot(u+5,v,ink)
      }
      book(x,66)
    }else if(bay==='altar'){
      arch(x,18,39,43,ink);arch(x,20,35,39,deep)
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4
        gem(x+Math.round(Math.sin(a)*11),37+Math.round(Math.cos(a)*11),4,k%2?dye:blue)
      }
      gem(x,37,8,trim);gem(x,37,6,blue);gem(x,37,4,light)
      for(let k=-2;k<=2;k++)candle(x+k*6,65+(k&1))
      lights.push([x,37,34,17,10,35])
    }else{
      oval(x,42,19,19,gold);oval(x,42,18,18,ink)
      for(let j=0;j<60;j++)dot(x-14+rnd(29),29+rnd(26),slate)
      oval(x,42,10,10,deep);oval(x-3,39,7,7,blue);oval(x-5,36,3,3,light)
      line(x-18,51,x+18,33,gold);gem(x+13,36,3,ivory)
      rect(x-4,60,9,8,oak);rect(x-9,65,19,3,gold)
      lights.push([x,42,31,11,32,43])
    }
    candle(x-18,66);candle(x+18,66)
  }
  for(const x of [75,267])oval(x,84,27,4,masonry?0x382641:0x61323c)
  oval(171,92,34,4,masonry?0x382641:0x61323c)
  display(75,west);display(267,east)
  bench(171,74,60)
  rect(166,74,11,18,base);rect(167,74,1,17,trim);rect(175,74,1,17,trim)
  gem(171,85,3,trim);gem(171,85,1,dye)
  if(kind==='bakery'){loaf(152,75);loaf(190,75)}
  else if(kind==='bank'){
    book(153,75)
    for(const [x,count] of [[185,3],[191,5],[196,2]]){
      for(let i=0;i<count;i++){
        const y=77-2*i
        rect(x-3,y,7,2,wood);rect(x-2,y,5,1,gold);dot(x-1,y,ivory)
      }
      if(count===5)gem(x,65,f===2?2:1,ivory)
    }
  }
  else if(kind==='forge'||kind==='guild'){
    rect(148,68,6,9,metal);rect(148,68,6,1,silver);rect(149,71,13,2,top)
    candle(194,74)
  }else if(kind==='inn'){
    bottle(148,76,leaf);bottle(153,76,blue);bottle(193,76,red)
    rect(185,70,5,7,oak);rect(185,69,5,2,ivory)
    // A pot over the hearth, with bubbles and two curls of steam.
    for(const k of [-1,1])line(267+k*8,69,267+k*5,48,ink)
    oval(267,68,9,6,dark);oval(267,68,7,5,slate)
    oval(267,65,10,4,ink);oval(267,65,8,3,metal);oval(267,65,7,2,dye)
    for(let i=0;i<3;i++)dot(262+i*4,64+(i+f)%3,gold)
    for(let i=0;i<2;i++)for(let j=0;j<4;j++){
      const t=(f+j*4+i*2)%16
      rect(264+i*5+Math.round(Math.sin(t*.6)),61-t,t>10?1:2,2,t>10?metal:silver)
    }
    // Curled up on the bar, a ginger cat with one ear on the guests.
    const y=f===1?74:75
    oval(214,78,12,2,plum)
    oval(214,y,10,5,ink);oval(214,y,9,4,top)
    for(const x of [213,216,219])line(x,y-3,x-1,y,wood)
    for(const x of [204,211]){
      line(x,67,x,72,ink);line(x+1,68,x+1,72,top)
    }
    oval(208,74,6,5,ink);oval(208,74,5,4,gold)
    for(const x of [205,209])rect(x,74,2,1,ink)
    rect(207,76,2,1,ivory)
    oval(217,78,7,2,ink);oval(217,78,6,1,top)
    rect(211,77,3,2,ivory)
    // Bunting runs along the upper beam, clear of the shopkeeper.
    for(let i=0;i<108;i++){
      const x=117+i,h=15+Math.round(8*Math.sin(i*Math.PI/108))
      dot(x,h,ink)
      if(i%12<9){
        const n=7-Math.abs(i%12-4)
        rect(x,h+1,1,n,[dye,blue,gold][Math.floor(i/12)%3])
        dot(x,h+n,trim)
      }
    }
  }else{book(154,75);candle(194,74)}
  for(const x of [44,298])plant(x,90)
  for(const x of [104,238])pendant(x,37)
  for(const x of [24,317])for(const y of [114,186])pendant(x,y)
  // Narrow side alcoves leave the guests and the entrance unobstructed.
  for(const x of [26,315]){
    if(['inn','bakery','guild'].includes(kind)){
      border(x-9,127,19,40,dark,oak,wood)
      border(x-9,122,19,39,plum,top,oak)
      for(let y=129;y<160;y+=7)rect(x-7,y,15,1,wood)
      candle(x,129)
      for(let y=139;y<159;y+=14){
        if(kind==='guild')book(x,y)
        else{
          oval(x,y-2,7,4,plum);oval(x,y-3,6,3,silver)
          if(kind==='bakery'||x<100)loaf(x,y-1)
          else{rect(x-3,y-9,6,8,wood);rect(x-3,y-9,6,2,ivory);rect(x-3,y-4,6,1,gold)}
        }
      }
    }else if(['tower','chapel'].includes(kind)){
      border(x-9,136,19,24,dark,metal,slate)
      border(x-7,133,15,19,ink,dye,base)
      gem(x,133,9,ink);gem(x,133,7,deep);gem(x,132,5,blue);gem(x,131,3,light)
      gem(x,149,3,trim);gem(x,149,1,dye)
      lights.push([x,133,32,14,30,34])
    }else if(kind==='forge'){
      border(x-10,134,21,24,ink,metal,slate)
      for(let i=0;i<4;i++){
        rect(x-8+i*4,136+rnd(2),3,18,ink)
        for(let j=0;j<4;j++)rect(x-7+i*4,138+j*4,1,2,j===f?ivory:red)
      }
      lights.push([x,143,29,55,18,1])
    }else{
      beam(x-9,135,19,28)
      plant(x,147)
      gem(x,156,3,dye);gem(x,156,1,trim)
    }
    if(!masonry)for(const y of [129,167]){
      const u=x<100?x+7:x-7
      oval(u,y+4,4,1,wood);oval(u,y,2,1,leaf);dot(u+1,y-1,trim)
    }
  }
  if(['house','inn','library','bakery'].includes(kind)){
    for(const x of [34,93,238,290]){
      for(let k=0;k<8;k++){
        const u=x+k*2,v=13+rnd(7)+(k%3===0?6:0)
        rect(u,12,1,v-12,0x23505b);oval(u,v,2,3,0x265b54)
        oval(u,v-1,1,2,leaf);dot(u-1,v-2,0xaec573)
      }
    }
  }
  for(const k of [-1,1]){
    const x=k===1?191:16
    border(x,216,135,14,dark,fascia,joint)
    for(let i=0;i<5;i++){
      const u=x+7+25*i
      border(u,220,24,8,dark,fascia,ink)
      rect(u+3,221,18,1,lip)
      gem(u+12,224,2,fascia);dot(u+12,223,lip)
    }
    cornice(x,211,135)
    pillar(k===1?318:23,207)
  }
  for(let n=0;n<3;n++)plank(151-n*2,210+n*7,40+n*4,7,[oak,wood,plum][n])
  for(const x of [145,197]){
    beam(x-5,200,11,23)
    candle(x,204)
  }
  // Three panes cast separate bars of coloured light over the runner.
  // Tint the existing pixels so boards, stonework and stitch detail show through.
  for(const x of [123,219]){
    for(let y=0;y<61;y++){
      const size=6+(y>>4),start=x-12+Math.round(y*.28)
      const strength=(1-y/61)*.31
      for(let n=0;n<3;n++)for(let u=0;u<size;u++){
        const k=(89+y)*width+start+n*(size+2)+u
        pixels[k]=mix(pixels[k],n===1?light:blue,strength)
      }
    }
    // Tiny interrupted trails of grit on either side of the threshold.
    for(let i=0;i<14;i++){
      const u=171+(x===123?-1:1)*(3+i*11%14),v=208-i*7%24
      dot(u,v,mix(pixels[v*width+u],dark,.41))
      dot(u,v+1,mix(pixels[(v+1)*width+u],edge,.36))
    }
  }
  // Warm spill from ovens and a few drifting motes in the cool window beams.
  if(east==='fire'||east==='oven'||east==='forge'){
    lights.push([261,86,75+f,kind==='forge'?79:49,19,3])
    for(let i=0;i<4;i++){
      const h=(i*3+f)%12
      dot(259+i*5,65-h,h>8?red:gold)
    }
  }
  for(const x of [123,219])for(let i=0;i<5;i++){
    const u=x+((i*7+f)%18)-9,v=114-((i*11+f*2)%40)
    dot(u,v,mix(pixels[v*width+u],light,.54))
  }

  if(style.id){
    // Twin side lamps bear the seal from the local cave gates.
    const n=3+style.id%6
    for(const x of [24,317]){
      const y=123
      rect(x-6,y-29,13,59,ink);rect(x-5,y-28,11,57,rock)
      for(const dir of [-1,1]){
        for(let j=0;j<3;j++)gem(x,y+dir*(12+6*j),3,(f+j)%4?wall:window)
      }
      gem(x,y,10,ink);gem(x,y,9,trim);gem(x,y,8,rock)
      for(let j=0;j<n;j++)dot(x+Math.round(5*Math.cos(j*6.28/n)),y+Math.round(5*Math.sin(j*6.28/n)),spark)
      gem(x,y,3,window);gem(x,y,1+f%2,spark)
      lights.push([x,y,32+f,window>>18,(window>>10)&63,(window>>2)&63])
    }
  }
  if(style.tree==='synth'){
    for(const side of [-1,1]){
      const x=171+side*132,tone=side===1?brass:window
      rect(x-2,90,5,119,ink)
      rect(x,91,1,116,tone)
      for(let k=0;k<7;k++)rect(x-1,92+k*16+f*3,3,2,spark)
      line(x,208,x-side*10,218,tone)
      line(x-side*10,218,171+side*38,218,tone)
      lights.push([x,159,39,...(side===1?[45,6,37]:[4,32,42])])
      const u=171+side*58
      rect(u-15,14,31,14,ink);rect(u-14,15,29,12,rock)
      for(let i=0;i<9;i++){
        const n=1+((i*i+f*2)%9)
        rect(u-13+i*3,26-n,2,n,tone);rect(u-13+i*3,26-n,2,1,spark)
      }
      lights.push([u,23,24,12,27,31])
    }
  }
  // Accumulate small pools of warm and cool light on the pixel grid.
  for(const [x,y,r,rr,gg,bb] of lights){
    for(let v=Math.max(0,y-r);v<=Math.min(height-1,y+r);v++){
      for(let u=Math.max(0,x-r);u<=Math.min(width-1,x+r);u++){
        const d=(u-x)**2+(v-y)**2
        if(d>r*r)continue
        const t=Math.floor((1-Math.sqrt(d)/r)**2*10)/10
        const i=v*width+u,c=pixels[i]
        pixels[i]=(Math.min(255,(c>>16)+t*rr)<<16)|(Math.min(255,(c>>8&255)+t*gg)<<8)|Math.min(255,(c&255)+t*bb)
      }
    }
  }
  const image=document.createElement('canvas')
  image.width=width;image.height=height
  const ctx=image.getContext('2d')
  for(let y=0;y<height;y++)for(let x=0;x<width;){
    const start=x,c=pixels[y*width+x++]
    while(x<width&&pixels[y*width+x]===c)x++
    ctx.fillStyle='#'+c.toString(16).padStart(6,'0')
    ctx.fillRect(start,y,x-start,1)
  }
  return image
}

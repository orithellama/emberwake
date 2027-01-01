import {actor} from './actors.js'

// Four cels per prop, shared between every site. The royal stone inlays take
// their colour from the local sky.
const cache=new Map()
const ink='#221c34',dark='#39314c',stone='#6a6178',light='#9995a2',rim='#ded3ba',
  bark='#6c3540',wood='#a55844',oak='#df945c',gold='#fec859',glint='#ffffba',
  silk='#e04250',teal='#60ecce',sky=['#34bbaa','#ee7752','#aa94f3','#d16ce9']

function painter(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x|0,y|0,w,h)}
  const face=(x,y,w,h,c,hi=light)=>{
    box(x,y,w,h,ink);box(x+1,y+1,w-2,h-2,c);box(x+1,y+1,w-3,1,hi);box(x+w-3,y+2,2,h-3,'#180e283e')
  }
  const block=(x,y,w,h)=>{face(x,y,w,h,stone);box(x+1,y+1,3,1,rim)}
  return {canvas,g,box,face,block}
}
function lantern({box,face},x,y,light,f){
  face(x,y,8,10,bark,oak)
  box(x+2,y+2,4,6,light?gold:dark);if(light)box(x+3,y+3+(f&1),2,4,glint)
  box(x-1,y+8,10,1,ink);box(x+3,y-2,2,2,oak)
}
const glyphs=[
  ['..###..','.##....','###....','###....','###...#','.#####.','..###..'],
  ['...#...','.#...#.','..###..','#.###.#','..###..','.#...#.','...#...'],
  ['.......','..##...','.####.#','#...##.','..##...','.####.#','#...##.']
]
const night=s=>s.minutes%1440>=1080||s.minutes%1440<360

export function trailSprite(o,s,f){
  const name=o.trail,active=name==='moon'?night(s):o.lit
  const key=[name,o.rune,active,s.r,f].join('/')
  if(cache.has(key))return cache.get(key)
  const gate=name==='castle'||name==='temple',wreck=name==='wreck'
  const width=gate?61:wreck?53:31,height=gate?56:wreck?39:34
  const p=painter(width,height),{g,canvas,box,face,block}=p
  const colour=sky[s.r]||teal
  if(gate){
    const keep=name==='castle'
    for(let n=0;n<4;n++)block(9-n*2,42+n*3,43+4*n,5)
    box(14,13,33,29,ink)
    for(let i=0;i<6;i++)box(18+i*2,15-i,25-i*4,26+i,dark)
    for(let i=0;i<5;i++){
      block(16+2*i,16-i*2,5,6);block(40-2*i,16-i*2,5,6)
      box(24+i*3,17,1,21+i%2*3,keep?stone:ink)
    }
    if(keep)face(22,20,17,3,stone)
    for(const x of [5,40]){
      for(let n=0;n<6;n++){
        block(x+2,10+n*6,12,7)
        box(x+4+n%2*6,13+n*6,1,3,dark)
      }
      if(keep){
        for(let i=0;i<3;i++)if(x===5||i<2)block(x+i*6,1+i%2,5,7)
      }else block(x+3,4,10,6)
      block(x,7,16,5);block(x,41,16,6);face(x+2,14,12,18,keep?bark:colour,gold)
      face(x+5,18,6,8,gold,glint)
      lantern(p,x+4,30,true,f)
      for(let i=0;i<5;i++)box(x+i*2,9+i%2,2,1+(i*3+x)%9,i%2?'#407456':'#7aaa55')
    }
    block(25,4,11,11)
    face(27,6,7,7,colour,teal)
    box(29,8,2,3,glint)
    if(!keep)for(let i=0;i<3;i++)box(25+i*5,40-(i*3+f)%9,2,2,teal)
  }else if(wreck){
    for(let n=0;n<3;n++)face(7+n*2,8+n*6,21,4,wood,oak)
    for(let n=0;n<6;n++)face(17+n,1+n*4,4,7,bark,oak)
    for(let n=0;n<9;n++)box(20+n*2,2+Math.floor((n+f)*.4)%3,2,9-n,silk)
    for(let i=0;i<5;i++)face(2+i*2,18+i*4,49-i*5,5,i<3?wood:bark,oak)
    for(let i=0;i<4;i++)face(7+i*9,21+i%2,6,7,dark,gold)
    for(let i=0;i<7;i++)box(8+i*6,31+(i%3),4,3,i%2?dark:'#497461')
    for(let i=0;i<4;i++)face(42+i*2,27-4*i,4,6,wood,gold)
  }else if(name==='moon'||name==='pilgrim'){
    const broker=name==='moon'
    face(3,3,4,29,wood,oak);face(1,3,15,3,bark,oak)
    lantern(p,9,8,!broker||active,f)
    if(!broker||active){
      const body=actor('villager',broker?1:0,f)
      g.drawImage(body,20-(body.width>>1),34-body.height)
      if(!broker){box(14,23,12,3,silk);box(10,24+(f&1),6,2,silk)}
    }
  }else if(name==='glass'){
    for(let i=0;i<3;i++){
      const x=3+8*i,top=active?[14,5,11][i]:23+i%2*2
      face(x,top,9,32-top,active?'#3978be':stone,light)
      for(let j=0;j<4;j++)box(x+1+j,top-j,7-j*2,2,active?teal:light)
      if(active){box(x+2,top+1,2,22-top,teal);box(x+1,top+((i+f)%4)*2,3,2,'#e9ffff')}
    }
    for(let i=0;i<4;i++)block(1+i*7,27+i%2*2,8,5)
  }else if(name==='stone'||name==='inscription'){
    block(5,26,21,8);block(8,7,15,21);block(10,4,11,5)
    face(10,10,11,11,dark,light)
    glyphs[o.rune??0].forEach((row,y)=>[...row].forEach((pixel,x)=>{
      if(pixel==='#')box(x+12,y+12,1,1,active?teal:glint)
    }))
    box(11,23,9,2,active?teal:colour)
  }else if(name==='vault'){
    block(1,27,29,7);face(3,10,25,18,bark,gold);face(4,8,23,12,silk,oak)
    for(const x of [7,21])face(x,9,4,18,gold,glint)
    face(12,16,7,8,gold,glint);box(15,19,1,3,ink)
  }else{
    const banner=name==='rift'
    face(6,1,4,31,bark,oak)
    for(let i=0;i<10;i++)box(9+i*2,4+Math.floor((i+f)*.4)%2,2,banner?15+i%2:10-i,i%3===0?'#b7334d':silk)
    if(banner){
      box(13,7,10,7,rim);box(15,14,6,3,rim)
      for(const x of [14,19])box(x,10,3,3,ink)
    }
    for(const x of [8,16,20])face(x,26+x%3,9,5,bark,oak)
    if(!banner)for(let n=0;n<7;n++){box(14+n,23+n,2,1,glint);box(20-n,23+n,2,1,glint)}
  }
  cache.set(key,canvas)
  return canvas
}

export function trailGlint(g,list,s,t,glow,q){
  for(const {o,x,y,image,offscreen} of list){
    if(offscreen||!o.trail&&(!o.siteObject||o.lit||o.kind==='sign'))continue
    const top=y-image.height-4+(q>1?Math.round(Math.sin(t*3+x)*2):0)
    const tint=o.trail==='rift'?'#ff5454':o.lit?'#6affed':gold
    if(q>1)glow(x,top,10,tint+'6c')
    g.fillStyle=tint;g.fillRect(x-3,top,7,1);g.fillRect(x,top-3,1,7)
    g.fillStyle=glint;g.fillRect(x-1,top-1,3,3)
  }
}

export function cistern(r,f){
  const p=painter(342,234),{canvas,box,block,face}=p
  box(0,0,342,234,ink)
  for(let row=0;row<14;row++)for(let col=0;col<16;col++){
    const x=14+col*20-(row%2)*10,y=73+row*11
    box(x,y,19,10,['#453e5d','#403858','#494567'][(col*7+row*11)%3])
    box(x,y,18,1,'#615778')
    if((col+row*3)%7===1)box(x+5,y+4,7,1,'#7ca8bd66')
  }
  for(let i=0;i<5;i++){
    const x=21+i*60
    for(let n=0;n<10;n++)block(x+2*n,28-n*2,22,6)
    for(let n=0;n<8;n++)block(x+39-n*2,28-n*2,22,6)
    for(let n=0;n<8;n++)box(x+14+n,34-n*2,32-2*n,43+2*n,'#312948')
    for(let n=0;n<5;n++)box(x+18+n*6,27,2,48,ink)
    box(x+26,29,9,44,sky[r]+'64')
    for(let n=0;n<4;n++){
      const ripple=Math.floor(Math.sin(n*7+f*1.57))*3
      box(x+24+ripple,78+n*4,14-n*2,1,sky[r])
    }
  }
  for(let i=0;i<6;i++){
    const x=11+i*60
    for(let n=0;n<6;n++)block(x+2,20+n*10,16,11)
    block(x,16,20,9);block(x,76,20,7)
    lantern(p,x+6,45,true,f)
    for(let n=0;n<5;n++)box(x+4+n%2*3,84+n*4,11-n*2,1,'#ffca6766')
  }
  // Inlaid compass rose, worn mosaic paths and a pair of seepage pools.
  for(let n=-45;n<=45;n++){
    const d=Math.abs(n),u=171+n
    const h=Math.floor(Math.sqrt(2025-d*d)*.46)
    box(u,146-h,1,2*h+1,'#302c46b5')
    for(const dir of [-1,1]){
      box(u,146+dir*h,1,1,ink)
      box(u,146+dir*(h-1),1,1,'#bc945d')
      if(d%7<4)box(u,146+dir*Math.floor(h*.83),1,1,'#77738c')
      const v=Math.floor(Math.max(0,22-2.3*d))
      box(u,146+dir*Math.floor((37-d)*.12),1,1,d>35?dark:'#dcbc77')
      if(v)box(u,146+dir*Math.floor(v*.5),1,Math.ceil(v*.5),d<3?'#98705c':dark)
    }
  }
  face(167,142,9,9,sky[r],gold)
  for(const d of [-1,1]){
    for(let i=0;i<5;i++){
      const x=171+d*(54+i*15),y=146+(i%2)*2
      box(x-6,y,12,1,dark)
      box(x-3,y-2,6,1,stone)
    }
    for(let i=0;i<12;i++){
      const x=171+d*115,y=173+i
      const w=Math.round(Math.sin(i*.29)*22)
      box(x-w,y,w*2,1,'#242d4a')
      if(i%3===0)box(x-4+(i*7+f)%8,y,6,1,'#7088a6')
    }
  }
  for(let i=0;i<6;i++){
    const x=21+i*60
    for(let r=22;r>0;r-=3)for(let y=-r;y<=r;y++){
      const span=Math.floor(Math.sqrt(r*r-y*y))
      box(x-span,50+y,span*2,1,'#ff9e2e0c')
    }
    for(let m=0;m<6;m++){
      const u=x-7+m*3,h=(i*3+m*7)%13+2
      box(u,17,1,h,'#243845')
      box(u-1,17+h,3,2,m%2?'#366054':'#44715c')
    }
    for(let n=0;n<4;n++)box(x-4+n%2*3,61+n*4,10-2*n,1,'#ffb65231')
  }
  for(const x of [2,318])for(let n=0;n<11;n++)block(x,78+n*13,22,14)
  for(let n=0;n<6;n++)face(150-n,197+n*6,42+2*n,7,stone,light)
  for(const x of [2,194])for(let n=0;n<6;n++)block(x+n*24,215,24,16)
  return canvas
}

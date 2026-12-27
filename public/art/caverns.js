import {depthAt,pulse} from '../caverns.js'
import {W,H,random} from '../world.js'
import {surfaceStyle} from './surface-style.js'
import {surface} from './actors.js'

const {floor,round,sin,cos,abs}=Math
export const abyss='#100d20'
function mix(a,b,t){
  const color=i=>round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')
  return '#'+color(1)+color(3)+color(5)
}
function rgba(hex){
  const n=parseInt(hex.slice(1),16)
  return 0xff000000|((n&255)<<16)|(n&65280)|(n>>16)
}
// Paint the cliff at its true lip, then look down the same column for
// walkable ground. This keeps the entire raised wall outside the floor.
export function cavernTile(c){
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(W,H),out=new Uint32Array(image.data.buffer)
  const rng=random(c.seed),{ink,shade,wall,trim,glass,glow}=c.style
  const stone=mix(wall,shade,.33),vein=mix(wall,glass,.55)
  const circuit=c.motif==='circuit',tile=c.vault||c.motif==='kiln'||circuit,ice=c.motif==='shards'
  const indices=[abyss,ink,mix(ink,shade,.36),shade,stone,mix(stone,trim,.09),mix(stone,trim,.23),mix(vein,trim,.45),mix(ink,glass,.48),mix(ink,wall,.36),mix(ink,wall,.54),mix(ink,wall,.7),wall,mix(wall,trim,.6),mix(ink,abyss,.55)].map(rgba)
  const rnd=n=>floor(n*rng())
  const ornaments=[]
  for(let i=0;i<W;i++){
    const x=i-W/2
    let last=H+100
    for(let j=H-1;j>=0;j--){
      const y=j-H/2,d=depthAt(c,x,y)
      let col=0
      if(d>=0){
        last=j
        const v=tile?j:j+round(4*sin(i/33)+3*cos(i/17))
        const a=v>>3,b=floor((i+(a&1)*11)/22)
        const scatter=((a*87+b*231+a*b*109)&15)
        const seam=tile&&((v%8===0||(i+(a&1)*11)%22===0))
        col=d<2?1:d<6?9:d<11?10:seam?3:4+Number(scatter>9)+Number(ice&&scatter>5)
        if(d>11&&rnd(43)===0)col=rnd(3)?6:3
        if(d>7&&d<9&&rng()<.22)col=8
        if(circuit&&d>6&&((i&63)===8||(i&63)===14))col=(j&31)<4?13:8
      }else{
        const lip=last-j
        const flute=i+round(sin(i*.12)*2+cos(j*.15))
        const fissure=(flute+50)%11
        const rise=24+round(4*sin(i*.17)+3*sin(i*.053))
        if(lip<=rise){
          if(lip===rise&&i%11===0&&rng()<.72)ornaments.push([i,j])
          col=lip===rise?13:lip>rise-4?12:lip<3||!fissure?1:lip>rise-7?2:
            (fissure<=2?11:fissure>=8?2:9)+Number(lip>12)
          if(rnd(27)===0)col=3
        }else if(d> -5)col=d> -2?13:10
        else if(d> -13)col=rnd(5)?2:9
        else if(d> -25)col=14
      }
      out[j*W+i]=indices[col]
    }
  }
  ctx.putImageData(image,0,0)
  const box=(color,x,y,w=1,h=1)=>{ctx.fillStyle=color;ctx.fillRect(round(x),round(y),w,h)}
  // Mineral chips, stray flagstones, short grass and broken shell inlays.
  for(let n=0;n<2000;n++){
    const i=rnd(W),j=rnd(H),d=depthAt(c,i-W/2,j-H/2)
    if(d<10)continue
    const len=1+rnd(5)
    box(shade,i,j,len);box(n%9?mix(stone,trim,.32):vein,i+1,j-1,len)
    if(n%7===0)box(vein,i-1,j+2,2)
  }
  for(const [x,y] of ornaments){
    const length=7+rnd(13)
    if(circuit){
      // Dead ticket machines still connected to Line Zero.
      box(ink,x-6,y-5,13,22);box(shade,x-5,y-4,11,20);box(wall,x-5,y-4,11)
      box(ink,x-4,y-2,9,8);box(vein,x-3,y-1,7,6)
      box(glow,x-2,y+1,2);box(glow,x+1,y+1,2);box(glass,x-1,y+3,3)
      for(let k=7;k<=13;k+=3){
        box(ink,x-4,y+k,9,2);box(rnd(2)?glass:trim,x-3,y+k,1+rnd(5));box(glow,x+3,y+k)
      }
    }else if(c.motif==='roots'){
      for(let k=-5;k<=6;k++){
        const size=rnd(10)+2
        const stem=rnd(5)
        box(ink,x+k,y-3-stem,1,size+2+stem);box(k%3?glass:vein,x+k,y-4-stem,1,size+stem)
      }
      for(let k=0;k<length;k++){
        const u=x+round(sin(k*.34)*2)
        box(ink,u,y+k,3);box(glass,u+1,y+k)
        if(k%5===0)box(k%2?trim:vein,u-1,y+k,3,2)
      }
    }else if(c.motif==='kiln'){
      box(ink,x-5,y-6,11,22);box(shade,x-4,y-5,9,20)
      for(let i=-3;i<5;i+=3){
        box(ink,x+i,y-2,2,14);box(glass,x+i,y,1,11);box(trim,x+i,y+8,1,3)
      }
      box(wall,x-4,y-5,9,2);box(trim,x-3,y-5,2)
    }else if(c.motif==='reef'){
      for(let k=-1;k<2;k++){
        const u=x+5*k,v=y-3-rnd(10)
        box(ink,u-2,v,6,y-v+3);box(glass,u-1,v,4,y-v+2)
        box(vein,u+1,v,2,y-v+2);box(trim,u-2,v,6,2);box(ink,u,v,2)
      }
    }else if(c.motif==='void'){
      box(ink,x-1,y,3,length);box(wall,x,y,1,length)
      for(let k=-5;k<=5;k++){
        const w=5-abs(k)
        box(ink,x-w,y+length+k,w*2+1)
        if(w>1)box(k===0?glow:glass,x-w+2,y+length+k,w*2-3)
      }
    }else{
      const sign=ice?1:-1
      for(let k=0;k<length;k++){
        const width=1+floor(5*(1-k/length)),u=x+floor(k*.22),v=y+sign*k
        box(ink,u-width,v,width*2+1);box(ice?vein:wall,u-width+1,v,width)
        if(width>1)box(ice?glass:shade,u+1,v,width-1)
        box(k>length-4?glow:trim,u-width+1,v)
      }
    }
  }
  return canvas
}

export function caveEffects(ctx,c,ox,oy,t,quality){
  const {glow,glass,trim,ink}=c.style
  const bubble=c.motif==='reef',data=c.motif==='circuit',fall=c.motif==='shards'||data
  const box=(color,x,y,w=1,h=1)=>{ctx.fillStyle=color;ctx.fillRect(round(ox+x),round(oy+y),w,h)}
  for(let i=1;i<=(quality?96:42);i++){
    const x=i*67%480-240+(data?0:sin(i+t)*4)
    const y=(i*91+(fall?t*31:320-(t*15)%320))%320-160
    if(depthAt(c,x,y)<-15)continue
    if(data){
      box(i%3?glass:trim,x,y-4,1,3);box(glow,x,y);box(glass,x,y-7)
    }else box(i%3?glass:glow,x,y,1,fall?4:1)
    if(bubble&&i%3===1){
      box(glow,x-1,y+1,1,2);box(glass,x+2,y+1,1,2);box(glass,x,y+3,2)
    }
  }
  for(const v of c.vents){
    const x=v.x,y=v.y,a=pulse(v,t),hot=a>=5.45,warn=a>=3.65
    for(let i=-8;i<=8;i++){
      box(ink,x+i,y+sin(i),1,3);box(warn?glow:glass,x+i,y+sin(i)+1)
    }
    for(let i=0;i<36;i++){
      const u=cos(i*.17453+t*.45),b=sin(i*.17453+t*.45)
      if(warn){
        const r=hot?v.radius:2+19*(a-3.65)/1.8
        box(ink,x+v.radius*u-1,y+v.radius*b-1,4,4)
        box(hot?glow:'#ff7556',x+v.radius*u,y+v.radius*b,2,2)
        box(trim,x+r*u,y+r*b,2,2)
      }
      if(hot||i%5===0){
        const h=(t*42+i*7)%(hot?34:9)
        box(i%2?glow:glass,x+u*(hot?17:7),y+5*b-h,hot?3:1,hot?9:2)
      }
    }
  }
}

const objects=new WeakMap()
// Retain the original cracks, glints and detail across animation frames.
export function caveObject(src,c,kind){
  let versions=objects.get(src)
  if(!versions){versions=[];objects.set(src,versions)}
  const s=c.style
  if(versions[s.id])return versions[s.id]
  const img=document.createElement('canvas')
  img.width=src.width;img.height=src.height
  const ctx=img.getContext('2d')
  ctx.drawImage(src,0,0)
  const bitmap=ctx.getImageData(0,0,img.width,img.height),data=bitmap.data
  const ramp=[s.ink,s.shade,s.wall,kind==='rock'?s.wall:s.glass,s.trim,s.glow]
    .map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))
  for(let k=0;k<data.length;k+=4){
    if(!data[k+3])continue
    const tone=Math.max(data[k],data[k+1],data[k+2])
    const color=ramp[Math.min(5,Math.floor(tone/46))]
    const amount=kind==='chest'?.4:kind==='guardian'?.56:.76
    for(let i=0;i<3;i++)data[k+i]+=(color[i]-data[k+i])*amount
  }
  ctx.putImageData(bitmap,0,0)
  versions[s.id]=img
  return img
}

const gates=new Map()
export function cavernGate(o,z,f){
  const p=surfaceStyle(z),{ink,shade,wall,trim,glass,glow}=p
  const big=o.kind==='dungeon',echo=o.echo,frame=f&3,key=p.id*16+(echo?8:big?4:0)+frame
  if(gates.has(key))return gates.get(key)
  const w=echo?25:big?73:67,h=echo?31:big?75:45,x=w>>1,y=h-5
  const {box:b,line:l,oval:a,finish}=surface(w,h)
  if(echo){
    a(ink,x,y,11,4);a(shade,x,y-2,9,3);a(trim,x,y-3,8,2)
    const v=12+[0,-1,0,1][frame]
    for(let k=-8;k<=8;k++){
      const r=7-floor(abs(k)*.8)
      b(ink,x-r,v+k,2*r+1);b(glass,x-r+1,v+k,r);b(trim,x,v+k,r)
    }
    l(glow,x-3,v,x,v-5,x+3,v,x,v+4,x-3,v)
    b(glow,3,6+frame);b(trim,19,18-frame)
  }else{
    const top=big?24:14
    a(ink,x,y,31,4)
    for(let k=0;k<6;k++){
      const r=29-k*2
      a([ink,shade,wall,shade,trim,ink][k],x,top+17,r,14-k)
      b([ink,shade,wall,shade,trim,ink][k],x-r,top+17,2*r+1,y-top-16)
    }
    for(const sign of [-1,1]){
      const u=x+sign*23
      for(let k=0;k<4;k++){
        const v=y-k*7
        b(ink,u-7,v-6,15,7);b(shade,u-6,v-6,13,6);b(wall,u-5,v-5,9,4)
        b(trim,u-5,v-5,5);b(glass,u+3,v-3,2,2)
      }
      const v=big?16:10
      if([1,7,15].includes(p.id)){
        b(ink,u-6,v-5,13,y-v-22);b(wall,u-5,v-3,11,y-v-25)
        for(let j=-3;j<=3;j+=3)b(j===frame?glow:glass,u+j,v+1,2,big?18:6)
        b(trim,u-4,v-3,9,2)
      }else if([2,5,8,12,14].includes(p.id)){
        for(let i=v-7;i<y-25;i++){
          const r=Math.min(7,1+floor((i-v+7)*.4))
          b(ink,u-r,i,2*r+1);b(glass,u-r+1,i,r);b(wall,u+1,i,r-1);b(glow,u-r+1,i)
        }
      }else{
        for(let k=0;k<5;k++){
          const i=u+sign*(k-2)*3,j=v+6-abs(k-2)*2
          a(ink,i,j,5,5);a(k%2?glass:wall,i,j-1,4,3);b(trim,i-2,j-3,3)
          if(k%2)b(glass,i,j+1,1,7+frame)
        }
      }
      if(big){
        l(ink,x,y-42,u,12,u,47);l(trim,x,y-43,u,11,u,47)
        b(ink,u-5,29,10,10);b(glass,u-4,30,8,8);b(glow,u-2,32,4,4)
      }
    }
    const v=top+4
    a(ink,x,v,10,9);a(trim,x,v,8,7);a(shade,x,v,7,6)
    const n=3+p.id%6
    for(let i=0;i<n;i++){
      b(glow,x+round(5*cos(i*6.28/n)),v+round(4*sin(i*6.28/n)))
    }
    b(glass,x-2,v-2,5,5);b(glow,x-1,v-1,3,3)
    for(let k=0;k<4;k++){
      b(shade,x-11-k*2,y-5+k*2,23+k*4,2);b(k===frame?trim:wall,x-11-k*2,y-5+k*2,23+k*4)
    }
    for(let i=0;i<7;i++)b(i%3?glass:glow,x-12+i*4,y-8-((i*5+frame*2)%(big?20:9)))
  }
  const sprite=finish()
  gates.set(key,sprite)
  return sprite
}

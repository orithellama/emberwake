import {surface} from './actors.js'
import {folkFace,folkFigure,folkStyle} from './island-folk.js'
import {surfaceStyle} from './surface-style.js'

const ink='#181329'
const {round,abs,floor}=Math
const styles=Array.from({length:20},(_,id)=>surfaceStyle(id<4?{r:id}:{frontier:id-4}))
const accents=['#ff7663','#67dfdb','#f7b34c','#d991fc','#8fb8f9','#ffbc99','#9eec98','#ffe19d']
// Keep all dress decisions stable when a person changes activity, turns to
// face the courier, or appears at a larger scale in the dialogue panel.
export function livery({id,variant:v}){
  const s=styles[id]
  const accent=accents[(v>>>2)&7]
  const fabric=[s.wall,s.glass,s.shade,accent][v&3]
  const sash=fabric===accent?s.trim:accent
  return {...s,fabric,sash,cut:(v>>>10)&3}
}

// One set of headpieces, rendered at two scales. Tiny moving details
// remain pixel aligned and follow the same breathing cycle as the head.
export function headdress(s,box,wave=0){
  const {shade:d,wall:w,trim:t,glass:a,glow:g,sash:k,fabric:f,id}=s
  const line=(c,x,y,u,v)=>{
    const n=Math.max(abs(u-x),abs(v-y),1)
    for(let i=0;i<=n;i++)box(c,x+round((u-x)*i/n),y+round((v-y)*i/n))
  }
  const gem=(x,y,c)=>{
    box(ink,x-1,y-1,3,3);box(c,x,y-1,1,3);box(c,x-1,y,3);box(g,x,y)
  }
  const brim=(r,c)=>{
    box(ink,-r-1,9,2*r+3,3);box(c,-r,9,2*r+1,2)
    box(g,-r+1,9,r);box(d,1,10,r)
  }
  const plume=(x,y,c)=>{
    for(let i=0;i<6;i++){
      box(c,x-i,y-2*round(i*.5),2,3)
      box(g,x-i,y-2*round(i*.5))
    }
  }
  switch(id){
    case 0: // Orchard caps with a leaf and two pears
      box(f,-6,6,13,4);box(f,-4,4,8,3);box(k,-6,7,13,2)
      box(g,-4,5,5);line(a,-1,4,4,1);box(a,2,2,4);box(g,2,2)
      brim(8,t);gem(-5,8,t);gem(-7,6,k);break
    case 1: // Heat shield and split kiln goggles
      box(w,-5,5,11,5);box(d,-6,6,13,4);box(t,-4,4,9)
      for(const x of [-3,3]){
        box(ink,x-3,6,7,5);box(t,x-2,6,5,4);box(d,x-1,7,3,2)
        box(a,x-1,7,2);box(g,x-1,7)
      }
      box(t,-1,2,3,4);box(g,0,2,1,3);break
    case 2: // Highmere feathered circlet
      for(const b of [-1,1])for(let j=0;j<3;j++){
        const x=b*(10-j),y=2+j*2
        line(a,x,y,b*5,y+5);line(g,x,y-1,b*5,y+4)
      }
      brim(6,t);gem(0,9,a);break
    case 3: // The Hush, a star in a crescent of silk
      for(let i=0;i<7;i++)box(i<2?t:f,-1-i,3+i,4+2*i)
      box(ink,-3,4,8);box(a,-2,3,6);gem(0,4+wave,a)
      line(t,-8,8,0,11);line(t,0,11,8,8);gem(0,10,k);break
    case 4: // Reef shell
    case 8: // Opal shards
      for(let i=-2;i<=2;i++){
        const x=i*4,y=2+abs(i)*2,c=i%2?a:t
        line(d,x-1,y+1,i*2,10);line(c,x,y,i*2+1,9);line(g,x+1,y,i*2+2,9)
        if(id===4)box(c,x-1,y,3,2)
      }
      brim(6,id===4?a:k);gem(0,9,t);break
    case 5: // Frost hoods and fur lining
      box(f,-6,5,13,5);box(f,-4,3,9,2);gem(-5,3,k)
      for(let i=-3;i<=3;i++){
        const x=i*2,y=7+(i&1)
        box(a,x-1,y,3,4);box(g,x-1,y,3,2)
      }
      box(g,-8,10,2,5);box(a,7,10,2,5);break
    case 6: // Sand wrap
    case 17: // Steppe turban
      box(f,-6,5,13,5);box(k,-4,3,9,3)
      for(let j=0;j<3;j++){
        line(d,-6,7+j*2,6,4+j*2);line(j===1?t:k,-6,6+j*2,6,3+j*2)
      }
      if(id===17){plume(-3,7,a);gem(-4,8,t)}
      else line(k,6,9,9+wave,14)
      break
    case 7: // Brass pressure gauges
      brim(7,w);box(d,-5,4,11,5);box(k,-4,3,9,2)
      for(const x of [-5,5]){
        box(ink,x-2,4,5,6);box(t,x-1,5,3,4);box(a,x-1,6,3,2)
        box(g,x+wave,6)
      }
      gem(0,3,t);break
    case 9: // Bellwood roofs
      for(let i=0;i<7;i++){
        const r=round(i*1.35)
        box(i%2?k:f,-r,3+i,r*2+1);box(g,-r,3+i,2)
      }
      brim(9,d);gem(0,3,t)
      for(const b of [-1,1]){box(t,9*b,10,1,3);gem(9*b,13+wave,t)}
      break
    case 10: // Leaves
      line(k,-8,9,6,5);plume(0,7,a);plume(-4,9,w)
      for(let i=0;i<7;i++)box(w,i,8-i,3,3)
      line(g,2,8,8,2);brim(7,f);gem(3,8,a);break
    case 11: // Mirror fen protective visor
      box(f,-6,4,13,5);box(ink,-7,6,15,6);box(t,-6,7,13,4)
      box(a,-5,7,11,3);box(g,-5+wave,7,4);box(d,-5,9,9)
      for(const b of [-1,1])gem(b*7,11,k)
      break
    case 12: // Ivory diadem
      for(let i=-2;i<=2;i++){
        const x=i*3,y=2+abs(i)*2
        box(t,x-1,y,3,10-y);box(g,x-1,y-1,1,10-y)
      }
      brim(7,k);gem(0,8,a);break
    case 13: // Antlers
      for(const b of [-1,1]){
        line(t,b*4,9,b*9,5);line(t,b*9,5,b*10,1)
        box(t,b*6,3,1,5);box(g,b*10,1);box(g,b*6,3);gem(b*5,9,a)
      }
      line(a,-4,9,0,11);line(a,4,9,0,11);break
    case 14: // Solar halo
      for(let i=-3;i<=3;i++){
        const x=i*3,y=1+round(i*i*.7)
        line(t,x,y,round(x*.55),10);box(g,x,y)
      }
      box(k,-3,5,7,4);box(a,-2,4,5,5);brim(8,t);gem(0,7,g);break
    case 15: // River captain
      box(d,-7,5,15,5);box(f,-6,4,13,5);box(t,-6,4,13)
      for(const b of [-1,1]){
        line(k,b*9,4,b*7,9);line(t,b*10,4,b*8,9)
      }
      brim(8,d);gem(0,8,a);break
    case 16: // Lantern keeper
      box(d,-5,5,11,5);box(a,-4,4,9,5)
      for(let x=-3;x<4;x+=3) box(t,x,4,1,6)
      box(k,-4,3,9);brim(8,f);gem(0,2+wave,t);break
    case 18: // Bioluminescent tendrils
      for(const b of [-1,1]){
        line(a,b*4,9,b*7,4);line(t,b*7,4,b*5,2+wave)
        line(k,b*6,9,b*10,7);gem(b*5,3+wave,t);gem(b*9,7-wave,a)
      }
      gem(0,8,t);break
    case 19: // Neon Meridian. Fibre crests and a segmented VR headset.
      if(s.cut===1){
        for(const side of [-1,1]){
          line(k,side*4,9,side*8,2);line(a,side*5,9,side*9,3)
          gem(side*8,3+wave,t)
        }
      }else if(s.cut===2){
        box(w,-6,5,13,4);box(k,-4,3,9,5)
        for(let j=-3;j<=3;j+=3){
          box(a,j,1+abs(j),1,5);box(g,j,1+abs(j))
        }
      }else if(s.cut===3){
        for(const side of [-1,1]){
          box(w,side*5-2,4,5,5);box(k,side*5-1,2,4,5)
          box(g,side*5-1,2,3);box(t,side*5-2,7,5,1)
        }
      }else for(let j=0;j<5;j++){
        const x=-6+2*j,y=6-Math.min(j,3)
        line(w,x,8,x+3,y);line(t,x,7,x+5,y-1);box(g,x+4,y-1)
      }
      box(ink,-8,8,17,5);box(a,-7,9,15,3);box(d,-5,9,11,2)
      box(g,-3+wave*2,9,5);box(t,-7,10,2);box(t,6,10,2)
      for(const side of [-1,1]){
        box(ink,side*8-1,8,3,7);box(t,side*8,9,1,5)
        box(g,side*8,11+wave)
      }
      break
  }
}

// Paired features are mirrored around the nose. Use the same model for
// in-world faces and speaker portraits so ears and markings always match.
export function features(s,b,wave=0,v=0){
  const {id,trim:t,glass:a,glow:g,shade:d,sash:k,wall:w}=s
  for(const side of [-1,1]){
    const p=(c,x,y,width=1,h=1)=>b(c,side<0?1-x-width:x,y,width,h)
    switch(id){
      case 0: case 6: case 17: { // Fox, jackal and hare
        const fur=id===0?'#f38c4a':id===6?'#884443':g
        const start=id===17?0:id===6?2:4
        for(let y=start;y<=10;y++){
          const width=id===17?3:1+floor((y-start)*.6)
          const x=id===17?8-round((y-start)*.2):10-width
          p(fur,x,y,width);p(d,x+width,y)
          if(y>start+1&&y<10)p('#ef7762',x+1,y,Math.max(1,width-2))
        }
        p(g,5,15,3);p(g,4,16,2)
        if(id!==6)p(g,8,15+wave)
        break
      }
      case 1: // Hooked horns
        p(t,6,8,4,3);p(t,8,5,3,4);p(g,10,3,1,4);p(w,7,9,2);p(g,4,15,1,2);break
      case 2: case 4: case 12: case 14: // Feathers, fins and spines
        for(let j=0;j<3;j++){
          const x=10-j,y=11+j*2+wave
          p(id===2?g:id===14?w:a,5,y,x-4);p(t,6,y+1,x-6);p(g,x,y-1)
        }
        if(id===12){p(t,0,15,2);p(w,0,16)}
        break
      case 3: case 18: // Hanging wisps and tentacles
        for(let j=0;j<3;j++){
          const x=6+j,y=17+j+wave
          p(j===1?a:d,x,10,1,y-10)
          p(j===1?g:t,x+(j===2?wave:0),y,1,2)
        }
        break
      case 5: // Polar bear
        p(t,5,5,5,4);p(t,6,4,3);p(w,6,6,3,2)
        p(g,0,15,4,2);p(ink,0,15,2);break
      case 7: case 11: case 15: // Gears, implants and air hoses
        p(t,6,12,3,5);p(d,7,13,2,3);p(a,7,13+wave,2)
        if(id===15){p(a,8,16,2,4);p(t,7,18,4)}
        else if(id===7){p(t,1,16,4);p(k,8,10,2,2)}
        else if(side===1){p(a,1,12,6);p(g,3+wave,12,2);p(a,4,13,1,3)}
        break
      case 8: // Living crystal
        for(let j=0;j<5;j++){p(a,6+j,15-j,1,4-j%2);p(g,6+j,15-j)}
        p(t,0,12);p(k,4,15);break
      case 9: case 16: // Moth and firefly
        for(let j=0;j<6;j++)p(t,5+j,7-j+wave)
        p(a,9,1+wave,2,2);p(g,10,1+wave)
        p(id===9?t:a,6,14,3,3);p(g,7,15);break
      case 10: // Petals
        p(k,7,10,3,5);p(a,6,11,5,3);p(t,7,12,3);p(g,8,12)
        p(w,7,15,1,3);p(t,8,16+wave,2);break
      case 13: // Hind's ears
        p(w,6,12,4,3);p(t,8,11,3,2);p(g,9,11);p(t,4,15);break
      case 19: // Temple jacks and a light strip across the eyes
        p(d,6,13,2,4);p(a,5,15,2);p(g,4,16,2);p(a,1,13,4)
        p(g,3+wave,13);p(k,8,16,2,2);p(t,9,15);break
    }
    // Individuals can wear a single tassel, silver brows, or paired
    // earrings. Markings stay fixed across conversations and work shifts.
    switch((v>>>7)&7){
      case 1:
        if(side===1){p(t,6,14,1,4);p(k,6,18+wave,2,2);p(g,6,18+wave)}
        break
      case 2: p('#c4bedf',1,12,4);p('#fff8e4',2,12,2);break
      case 3: p(k,5,16,1,2);p(g,5,16);break
      case 4: p(w,3,15,2);p(k,4,16);break
      case 5: if(side===-1){p(t,4,9,3,3);p(k,5,10);p(g,6,9)}break
    }
  }
}

function dress(g,o,s,f,dir){
  const {box:b,line:l,oval:a,poly:p}=g
  const {fabric:frock,sash,shade:dark,trim,glow,glass,id}=s
  const v=o.citizen.variant,wave=[0,1,0,-1][f],stride=o.walking?wave:0
  const bob=o.walking?f%2:f===2?1:0
  const side=dir===1||dir===3,back=dir===2&&o.walking
  const float=[2,3,11,16,18].includes(id),metal=[1,7,11,15,19].includes(id)
  const wide=[1,5,7,15].includes(id)
  const y=float?18-wave:19-bob,cx=side?13:12
  const w=wide?7:5
  if(float){
    for(const d of [-1,0,1]){
      const x=12+d*3
      l(glass,x,y+4,x+wave,26-abs(d),x+2*wave,y+10-abs(d))
      b(glow,x,y+8-abs(d))
    }
  }else for(const d of [-1,1]){
    const step=stride*d
    const x=side?12+4*step+d:12+stride+3*d
    b(ink,x-2,24,4,5+(step<0?-1:0))
    b(dark,x-1,25,3,3);b(metal?trim:glass,x-1,step<0?26:27,3)
  }
  // Cloak, clasp, alternating sash, individual brooch and cuffs.
  const tail=side?-6:stride
  p(dark,12-w,y,12+w,y,12+w+tail,y+7,12+tail,y+6,11-w+tail,y+7)
  l(sash,11-w+tail,y+6,12+tail,y+5,11+w+tail,y+6)
  b(frock,12-w,y,2*w,5);b(dark,10+w,y,2,5)
  if(v&32)l(trim,12-w,y,12+w-2,y+5)
  else l(trim,12+w-2,y,12-w,y+5)
  b(ink,11-w,y+3,2*w+1,1);b(trim,11,y+3,2,2)
  if(metal)for(const dx of [-3,3])b(glass,11+dx,y+1,2,1)
  for(const d of [-1,1]){
    const x=12+d*w+(side?-stride*2:0),yy=y+d*stride
    a(dark,x,yy+2,2,3);b(frock,x-1,yy,3,3);b(sash,x-1,yy+2,3)
    b(trim,x-1,yy+3,2,2);b(glow,x-1,yy+3)
    if(wide){a(dark,x,yy,3,2);b(trim,x-2,yy-1,4);b(glass,x-1,yy,3)}
  }
  const m=y-6
  a(dark,cx-1,m,7,6);a(frock,cx-1,m-1,7,5)
  a(ink,cx,m,6,4)
  if(back){
    a(dark,cx,m,6,4);b(frock,7,m-2,8,5);l(trim,7,m+1,12,m+3,17,m+1)
    b(ink,7,y-1,9,7);b(dark,8,y,7,5);b(sash,8,y,7,2);b(trim,11,y+2,2,1)
  }else{
    b(sash,cx-5,m+4,10,2);b(trim,cx+2,m+4,2);b(dark,cx+1,m+5,3)
    l(sash,cx-4,m+4,cx-7,m+7,cx-9,m+6-wave)
    const look=side?2:0
    for(const d of [-1,1]){
      const x=cx+look+d*2-1
      b(glass,x,m,2,2)
      b(glow,x,m,1,2)
      if(f===3&&!(v&4))b(ink,x,m,2,1)
    }
    if(v&64)b(sash,cx-4,m+2,1)
  }
  const draw=(c,x,u,w=1,h=1)=>b(c,x+11,Math.max(0,m-13+u),w,h)
  headdress(s,draw,wave)
  if(!back)features(s,draw,wave,v)
}

// Cache only for the lifetime of the actors in a streamed settlement.
// Direction and motion frames are independent of their held work prop.
const wardrobe=new WeakMap()
export function citizenSprite(image,o,f){
  const folk=folkStyle(o.folk||o.citizen?.folk)
  if(folk&&o.kind==='villager')return folkFigure(folk,o,f)
  if(!o.citizen||!['villager','guard','king','angel','lunar'].includes(o.kind))return image
  const dir=o.facing||0
  const key=(f&3)+4*dir+(o.walking?16:0)
  let frames=wardrobe.get(o)
  if(!frames){frames=[];wardrobe.set(o,frames)}
  if(frames[key])return frames[key]
  const s=livery(o.citizen)
  const g=surface(image.width,image.height,o.kind==='villager'&&dir===3)
  if(o.kind==='villager'){
    dress(g,o,s,f&3,dir)
    frames[key]=g.finish()
  }else{
    // Preserve the larger story sprites, including halo, crown and weapon.
    const x=image.width>>1,y=image.height-9
    const {box:b,line:l}=g
    if(o.kind==='angel'||o.kind==='lunar'){
      const angel=o.kind==='angel',lift=[0,1,2,1][f&3]
      const eye=angel?16-lift:18-lift
      const draw=(c,u,v,w,h)=>b(c,x+u,eye-13+v,w,h)
      if(folk)folkFace(g,folk,o.citizen.variant&3,x,eye,1,0,lift-1)
      else features(s,draw,lift-1,o.citizen.variant)
      for(const d of [-1,1]){
        l(s.fabric,x+5*d,eye+5,x+3*d,eye+8,x+4*d,eye+12)
        if(angel)l(s.sash,x+15*d,eye,x+8*d,eye+5)
      }
      b(s.trim,x-1,eye+7,3,3);b(s.glass,x,eye+8)
    }else{
      for(const d of [-1,1]){
        l(s.trim,x+8*d,y-9,x+4*d,y-4,x+6*d,y+4)
        l(s.fabric,x+7*d,y-9,x+3*d,y-4,x+5*d,y+4)
      }
      for(let j=-6;j<=6;j++){
        const r=6-Math.max(0,j-2)
        b(s.trim,x-r,y+j,r*2+1)
        if(j>-6&&j<6)b(s.ink,x-r+1,y+j,r*2-1)
      }
      seal(g,x,y-1,s.id)
    }
    const canvas=document.createElement('canvas')
    canvas.width=image.width;canvas.height=image.height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(image,0,0);ctx.drawImage(g.finish(),0,0)
    frames[key]=canvas
  }
  return frames[key]
}
// A shield carries the same seal on the village page and on a
// monarch's mantle. Native resolution of the embroidered motif is 11×11.
function seal(g,x,y,id){
  const {box:b,line:l,oval:o}=g,{glow:c,trim:t,glass:a,ink:d}=styles[id]
  const p=(u,v,w=1,h=1,k=c)=>b(k,x+u,y+v,w,h)
  const line=(i,j,k,m,color=c)=>l(color,x+i,y+j,x+k,y+m)
  const disk=(i,j,r,s,color=c)=>o(color,x+i,y+j,r,s)
  switch(id){
    case 0: // pear
      disk(0,2,4,3,t);disk(0,0,3,3,t);p(-1,-4,3,2,t);p(0,-5)
      line(2,-4,4,-5,a);p(-2,0,1,2);p(-1,-1);break
    case 1: // anvil
      p(-5,-2,11,2);p(-3,0,6,2,t);p(-2,2,4,2,t);p(-4,4,8)
      line(-3,-5,-2,-4,t);line(3,-5,2,-4,t);p(0,-5);break
    case 2: // wing
      for(let i=0;i<4;i++){line(-5+i*2,-3+i,4,i-5);line(-4+i*2,-2+i,3,i-4,t)}
      line(4,-4,-1,5);break
    case 3: // eclipse
      disk(0,0,5,5,t);disk(-1,-1,4,4,d);disk(-1,-1,1,1);p(4,-4);break
    case 4: // scallop
      for(let i=-2;i<=2;i++){line(0,4,i*2,-4+abs(i),t);p(i*2,-5+abs(i),1,3)}
      p(-2,4,5);break
    case 5: // snowflake
      for(let i=-1;i<=1;i+=2){
        line(-4,i*3,4,-i*3);p(3*i,-3,1,7,t)
        p(-1,4*i,3)
      }
      p(0,-5,1,11);p(-3,0,7);break
    case 6: // crossed spears
      for(const i of [-1,1]){line(-4*i,5,4*i,-4,t);line(2*i,-4,5*i,-5);line(5*i,-5,4*i,-2)}
      disk(0,1,2,2);p(0,1,1,1,a);break
    case 7: // gear
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)disk(i*4,j*4,1,1,t)
      disk(0,0,4,4,t);disk(0,0,2,2,d);p(0,0);break
    case 8: // faceted stone
      for(const i of [-1,1]){line(0,-5,5*i,-1);line(0,5,5*i,-1);line(0,-4,2*i,-1,t);line(2*i,-1,0,4,t)}
      p(-4,-1,9);break
    case 9: // bell
      disk(0,-1,3,3,t);p(-3,-1,7,3,t);p(-4,2,9,2);p(-1,5,3);p(0,-5);p(-2,-2,1,3);break
    case 10: // leaf
      for(let i=-3;i<=3;i++)line(-4+abs(i),4-abs(i)+i,4-abs(i),-4+abs(i)+i,i?a:c)
      line(-5,5,4,-4);line(-2,2,-3,-1);line(1,-1,4,0);break
    case 11: // mirror
      disk(0,-1,4,4);disk(0,-1,3,3,a);line(-2,0,1,-3);p(-1,3,3,2,t);p(-3,5,7);break
    case 12: // crown
      for(let i=-1;i<=1;i++)line(i*4,-3+abs(i),i*3,3)
      p(-3,0,7,4,t);p(-3,4,7);p(0,1,1,2,a);p(0,-5);break
    case 13: // antlers
      for(const i of [-1,1]){line(0,2,4*i,-1);p(4*i,-5,1,5);p(i*2,-3,1,4);line(0,5,2*i,2,t)}
      break
    case 14: // sun
      disk(0,0,3,3,t);disk(0,0,1,1)
      for(const s of [-1,1])for(let i=-1;i<=1;i++){p(5*s,i*4);p(i*4,5*s)}
      break
    case 15: // anchor
      disk(0,-4,1,1);p(0,-3,1,9);p(-3,-1,7,1,t)
      for(const i of [-1,1]){line(0,5,i*4,2);p(i*4,0,1,3)}
      break
    case 16: // lantern
      p(0,-5);p(-3,-3,7);p(-3,3,7);p(0,4,1,2)
      for(const s of [-1,1])p(s*3,-2,1,5,t)
      disk(0,0,1,2);break
    case 17: // loom
      for(let i=-3;i<=3;i+=3){p(i,-5,1,11,t);p(-5,i,11)}
      p(0,-3,1,7,t);p(-4,0,9);break
    case 18: // moon
      disk(0,0,5,5);disk(2,-2,4,4,d);p(3,-3,1,5,t);p(1,-1,5,1,t);break
    case 19: // circuit
      p(-3,-3,7,7,t);p(-2,-2,5,5,d);p(-1,-1,3,3,a);p(0,0)
      for(const i of [-2,0,2]){p(-5,i,2,1,a);p(4,i,2);p(i,-5,1,2);p(i,4,1,2,a)}
      break
  }
}
export function heraldry(id){
  const g=surface(25,31),{box:b,oval:o}=g
  const s=styles[id]
  for(let j=0;j<26;j++){
    const r=10-round(Math.max(0,j-15)**2*.08)
    const y=j+2
    b(s.trim,12-r,y,2*r+1)
    if(j>1&&j<24){b(s.ink,13-r,y,r*2-1);b(s.shade,14-r,y,r-1)}
    if(j<3)b(s.glow,12-r,y,r)
  }
  b(s.wall,5,5,15,1);b(s.wall,5,21,15,1)
  for(const x of [3,21]){o(ink,x,3,2,2);o(s.trim,x,3,1,1);b(s.glow,x,2)}
  seal(g,12,14,id)
  const image=g.finish()
  image.style.imageRendering='pixelated'
  image.setAttribute('aria-hidden','true')
  return image
}

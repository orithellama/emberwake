import {features,headdress,livery} from './citizens.js'
import {folkBust,folkStyle} from './island-folk.js'

// Character busts use the same dark faces, glowing eyes and cloth colors
// as the field sprites. Draw at native resolution in whole pixels.
const size = 42
const ink = 0x19122c, shadow = 0x292041, white = 0xfffce0
const ochre = [0x5e304c, 0x93424a, 0xc76841, 0xf2984e, 0xffcd72, 0xffefb4]
const jade = [0x19365a, 0x205372, 0x217c81, 0x32b5a2, 0x68edce, 0xc2ffe1]
const iris = [0x382453, 0x59327c, 0x8341a9, 0xbb64d5, 0xfa98eb, 0xffddfe]
const rose = [0x511f43, 0x8e2648, 0xbb3656, 0xee534e, 0xff9673, 0xffdab1]
const linen = [0x653759, 0x9c5c71, 0xcb8d89, 0xf1bc99, 0xffe6b9, white]
const steel = [0x292348, 0x464276, 0x65659c, 0x9898cc, 0xcccffc, 0xf8f8ff]
const gold = [0x75314c, 0xbc4933, 0xef822a, 0xffbf39, 0xffeb78, white]
const cloth = [ochre, jade, iris, rose]
const uniforms = {market:jade, bakery:ochre, inn:ochre, library:jade, forge:jade,
  chapel:iris, tower:rose, guild:jade, king:rose, angel:linen, guard:steel,
  watch:steel, lunar:steel, navigator:steel}

function bust({name = '', role = 'villager', variant, citizen,folk}) {
  const localFolk=folkStyle(folk||citizen?.folk)
  if(localFolk)return folkBust(localFolk,citizen?.variant??variant,size)
  let seed = 0
  for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  const pixels = new Uint32Array(size * size)
  function box(x, y, w, h, color) {
    for (let j = Math.max(y,0); j < Math.min(y+h,size); j++) {
      pixels.fill(color, j*size + Math.max(x,0), j*size + Math.min(x+w,size))
    }
  }
  function oval(x,y,rx,ry,c) {
    for (let j = -ry; j <= ry; j++) {
      const r = Math.round(rx * Math.sqrt(1 - (j/(ry+.35))**2))
      box(x-r,y+j,2*r+1,1,c)
    }
  }
  function stroke(c, x,y, ...points) {
    for (let k=0;k<points.length;k+=2) {
      const u=points[k],v=points[k+1],n=Math.max(1,Math.abs(x-u),Math.abs(y-v))
      for(let j=0;j<=n;j++)box(x+Math.round((u-x)*j/n),y+Math.round((v-y)*j/n),1,1,c)
      x=u;y=v
    }
  }
  function gem(x,y,pal) {
    oval(x,y,3,3,ink)
    oval(x,y,2,2,gold[3])
    box(x-1,y-1,3,3,pal[2])
    box(x,y,2,1,pal[4])
    box(x-1,y-1,1,1,white)
  }
  function tuft(x,y,r,p) {
    oval(x,y,r,r,p[0])
    oval(x,y-1,r-1,r-1,p[2])
    oval(x-1,y-2,r-2,r-2,p[4])
    box(x-2,y-r+1,2,1,p[5])
  }
  const hero=role==='hero', king=role==='king', angel=role==='angel'
  const guard=role==='guard'||role==='watch', pilot=role==='lunar'||role==='navigator'
  const pet=role==='pet', beast=variant||({Pip:'fox',Juniper:'elk',Soot:'lynx'})[name]
  const n=(Number.isInteger(variant)?variant:seed)&3
  const local=citizen&&livery(citizen)
  const pigment=color=>parseInt(color.slice(1),16)
  const coat=local?[local.ink,local.shade,local.wall,local.fabric,local.sash,local.glow].map(pigment):
    hero?steel:pet?beast==='elk'?jade:beast==='lynx'?iris:ochre:uniforms[role]||cloth[n]
  const hair=king?steel:[ochre,linen,rose,steel][seed%4]
  const trim=hero?(name && !['Courier','You'].includes(name)?cloth[seed%4]:gold):
    pet?jade:role==='bakery'||role==='inn'||guard?rose:king?linen:coat

  // Two overlapping shoulders, turn-down collar and a four-point pin.
  for (const d of [-1,1]) {
    const x=20+d*10
    oval(x,42,10,9,ink)
    oval(x,42,9,8,coat[1])
    oval(x-1,41,7,7,coat[3])
    stroke(coat[4],x-8,39,x-5,35,x,34,x+3,35)
    stroke(coat[2],x-3,41,x-1,38,x+3,37)
    stroke(gold[3],x+d*6,39,x+d*3,40,x,41)
  }
  oval(20,40,11,8,ink)
  oval(20,40,10,7,coat[0])
  if (hero) {
    stroke(trim[1],1,31,9,32,14,35)
    stroke(trim[3],1,30,9,31,16,34)
    stroke(trim[4],2,29,9,30,16,33)
  }
  if (angel) {
    for (const d of [-1,1]) for(let i=0;i<3;i++) {
      const x=20+d*(18-i), y=22+4*i
      stroke(linen[2],x,y,x+d,y+5,x-6*d,y+11)
      stroke(linen[4],x,y+1,x,y+5,x-6*d,y+10)
      stroke(white,x,y,x-d,y+4,x-6*d,y+9)
    }
  }
  const hood=hero||angel||king||role==='bakery'?linen:coat
  oval(20,21,15,14,ink)
  oval(20,21,14,13,hood[1])
  oval(19,20,13,13,hood[3])
  oval(18,19,12,12,hood[4])
  stroke(hood[5],7,22,7,17,11,11,15,9)
  stroke(hood[2],9,26,14,31,20,32,29,29,32,25)
  oval(21,23,12,10,hood[0])
  oval(21,22,11,10,hood[2])
  oval(22,22,11,9,ink)
  oval(22,25,9,6,shadow)

  // The hooded merchants wear folded silk. The bakery staff wear toques.
  function band(p) {
    for(let i=-13;i<=13;i++) {
      const x=20+i, y=12+Math.floor(i*i/48)
      box(x,y,1,5,ink)
      box(x,y,1,4,p[i<6?2:1])
      box(x,y,1,2,p[i<6?4:3])
      if (i<0 && i>-9) box(x,y,1,1,p[5])
    }
    gem(22,14,rose)
  }
  function ears(p) {
    for(const d of [-1,1]) {
      const x=20+d*13
      for(let j=0;j<12;j++) {
        const a=Math.floor(j*.65)
        box(x-(d>0?a:1),5+j,a+2,1,ink)
        if(j>0)box(x-(d>0?a-1:0),5+j,a+1,1,p[d<0?5:3])
        if(j>=4 && j<10)box(x-(d>0?a-2:1),5+j,a-1,1,rose[d>0?2:4])
      }
      stroke(p[4],x,13,x,15,x-3*d,12)
    }
  }
  function pointedHat() {
    for(let j=0;j<12;j++){
      const left=23-j+Math.floor((j-7)**2/12), right=j<3?33-j:26+Math.floor(j*.4)
      box(left-1,3+j,right-left+2,1,ink)
      box(left,3+j,right-left,1,coat[1])
      box(left,3+j,Math.max(1,Math.floor((right-left)*.62)),1,coat[3])
      box(left,3+j,2,1,coat[4])
    }
    band(coat)
    for (let i=-18;i<=18;i++) {
      const y=15+Math.floor(i*i/74)
      box(20+i,y,1,3,ink)
      box(20+i,y,1,2,coat[i>6?1:2])
      box(20+i,y,1,1,coat[i>6?3:4])
    }
    stroke(gold[4],10,14,15,12,29,12,33,14)
    gem(22,13,jade)
  }
  if (pet) {
    const fur=beast==='lynx'?rose:coat
    ears(fur)
    oval(20,23,14,11,fur[1]);oval(20,21,14,10,fur[3]);oval(19,18,11,6,fur[4])
    for(const d of [-1,1]) {
      oval(20+d*7,27,6,4,linen[4])
      stroke(linen[4],20+d*8,26,20+d*15,23,20+d*11,29)
      stroke(fur[2],20+d*8,17,20+d*6,18)
      if(beast==='elk'){
        const x=20+d*9
        stroke(ochre[2],x,13,x+2*d,7,x,3)
        stroke(gold[4],x-d,13,x+d,7,x-d,3)
        stroke(gold[3],x+d,8,x+6*d,5,x+6*d,3)
      }
    }
    oval(21,29,5,4,linen[4]);box(20,26,4,2,ink);box(21,28,2,1,ink)
  } else if (hero) {
    ears(linen)
    stroke(gold[2],18,11,21,14,24,11)
    stroke(gold[3],18,10,21,13,24,10)
    box(21,11,1,1,white)
  } else if (king) {
    for(const d of [-1,1]){
      tuft(20+d*13,23,3,steel)
      stroke(steel[4],20+d,20,20+6*d,18,20+d*9,18)
    }
    for(let j=0;j<9;j++){
      const r=9-j
      box(21-r,28+j,2*r+1,1,steel[2])
      box(21-r,28+j,r+1,1,steel[4])
    }
    for(let i=-2;i<=2;i++){
      const x=20+6*i,y=2+Math.abs(i)*2
      for(let j=y;j<=13;j++){
        const w=Math.min(3,Math.floor((j-y)/2))
        box(x-w,j,w*2+1,1,gold[2])
        box(x-w,j,w+1,1,gold[4])
      }
      oval(x,y,1,1,i===0?rose[3]:gold[4])
    }
    band(gold)
  } else if (guard||pilot) {
    if (guard) {
      oval(16,6,8,4,rose[1]);oval(14,6,7,3,rose[3])
      stroke(rose[4],5,10,9,5,13,4,17,4)
      stroke(gold[2],21,4,21,8)
    } else {
      stroke(steel[5],29,12,31,6)
      gem(31,5,jade)
    }
    for (const d of [-1,1]) {
      oval(20+d*14,22,3,6,steel[0])
      oval(20+d*14,21,2,5,steel[3])
      box(20+d*15,18,1,6,(pilot?jade:gold)[4])
    }
    if(guard){
      band(gold)
      box(21,15,3,16,gold[2]);box(21,16,1,13,gold[4])
    } else {
      box(15,13,12,2,steel[1]);box(16,13,8,1,jade[4])
    }
  } else if (angel) {
    oval(20,5,11,3,gold[2]);oval(20,4,11,3,gold[4])
    oval(20,4,8,1,ink);box(13,2,8,1,white)
    band(gold)
  } else {
    // Fringe and curls under the brim, with a different part for each face.
    const flip=seed%2?1:-1
    for(const d of [-1,1]) {
      tuft(20+d*12,20,3,hair)
      if(role==='bakery'||role==='inn'||seed%3===0) {
        for(let i=0;i<3;i++)tuft(20+d*(13-i),25+i*4,3,hair)
        box(20+d*11-1,34,3,2,gold[3])
      }
    }
    for(let i=0;i<4;i++)tuft(20+flip*(i*5-8),16-(i%3),3,hair)
    if(role==='bakery') {
      tuft(11,10,6,linen);tuft(29,10,6,linen);tuft(20,8,7,linen)
      box(11,9,17,4,linen[4])
      for(const x of [13,17,24,28])box(x,9,1,4,linen[3])
      band(rose)
    } else if(local) {
      band(coat)
    } else if(role==='chapel') {
      oval(20,12,12,7,iris[1])
      oval(19,12,11,6,iris[3])
      stroke(iris[4],10,10,16,6,23,6)
      stroke(gold[4],8,12,21,15,32,12)
      box(21,8,2,7,gold[3]);box(19,10,6,2,gold[3]);box(21,10,2,2,white)
      gem(22,16,jade)
    } else if(role==='market'||role==='library'||role==='guild'||n===1) {
      oval(20,11,13,7,linen[2]);oval(19,10,12,6,linen[4])
      stroke(white,10,9,15,6,22,5)
      stroke(linen[2],12,14,25,10,31,8)
      stroke(white,12,13,25,9,30,7)
      band(coat)
      if(role==='market'){
        oval(12,9,2,5,rose[2]);oval(10,6,3,3,rose[3])
        stroke(gold[4],9,5,14,13);gem(14,14,jade)
      } else if(role==='guild') {
        stroke(gold[2],13,12,10,10,8,5,14,9)
        stroke(gold[4],10,8,12,11,16,13,16,10)
        gem(15,13,rose)
      }
    } else if(n===0||role==='inn'||role==='forge'){
      ears(coat)
      band(coat)
    } else pointedHat()
    if(role==='forge') {
      box(8,12,25,4,ochre[0])
      for (const x of [16,26]) {
        oval(x,13,5,4,ink);oval(x,13,4,3,gold[2]);oval(x,13,3,2,steel[0])
        stroke(jade[3],x-2,14,x+1,11);stroke(white,x-1,12,x,11)
      }
    }
    if(role==='library') {
      for (const x of [17,27]) {
        oval(x,23,5,4,gold[2]);oval(x,23,4,3,shadow)
        stroke(gold[4],x-4,21,x-2,19,x+1,19)
      }
    }
  }

  oval(20,35,11,4,ink);oval(20,35,10,3,trim[1]);oval(21,34,9,2,trim[3])
  stroke(trim[4],11,34,17,36,22,36,29,33)
  stroke(trim[5],12,34,17,35)
  gem(24,38,trim===jade?rose:jade)
  if(local){
    const X=x=>Math.round(20+x*1.7),Y=y=>Math.round(2+y*1.55)
    const draw=(color,x,y,w=1,h=1)=>box(X(x),Y(y),X(x+w)-X(x),Y(y+h)-Y(y),pigment(color))
    if(!king&&!guard&&!angel&&!pilot&&role!=='bakery'&&role!=='forge')headdress(local,draw)
    features(local,draw,0,citizen.variant)
  }
  const light=local?[ink,coat[1],coat[2],pigment(local.glass),coat[5],white]:
    hero||angel||pilot||king?jade:guard?rose:gold
  const base=pixels.slice()
  return function frame(blink,talk) {
    pixels.set(base)
    for(const d of [-1,1]) {
      const x=(pet?21:22)+d*(pet?6:5)
      const y=pet?21:22
      if(blink){
        box(x-2,y+2,4,1,pet?ink:light[4])
      } else {
        const h=guard?2:pet?4:5
        box(x-2,y-1,4,h,pet?ink:light[1])
        if(!pet)box(x-1,y-1,3,h-1,talk&&(hero||pilot)?light[5]:light[4])
        box(x-1,y-1,2,2,white)
        if(!pet)box(x,y+h-2,2,1,light[3])
      }
      if(!pet&&!king&&!guard&&!pilot&&!hero) {
        box(x+d*2-1,26,2,1,rose[2]);box(x+d*2+2,26,1,1,rose[1])
      }
    }
    if(!guard&&!hero&&!pilot) {
      const y=pet?30:28
      if(talk){
        box(20,y-1,4,3,ink);box(21,y+1,2,1,rose[4])
      }else stroke(pet||king?ink:linen[2],20,y-1,21,y,22,y,23,y-1)
    }
    return pixels
  }
}

// A tiny three-frame atlas. The browser owns the animation, so closing the
// panel drops the portrait without any update loop or retained game state.
export function portrait(speaker, animated=true) {
  const root=document.createElement('span')
  root.className='portrait'
  root.setAttribute('aria-hidden','true')
  root.style.cssText='display:block;background:none;box-shadow:none;overflow:hidden'
  const canvas=document.createElement('canvas')
  const moving=animated&&typeof canvas.animate==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  canvas.width=size*(moving?3:1)
  canvas.height=size
  canvas.style.cssText='height:100%;width:100%;object-fit:cover;object-position:0 0;image-rendering:pixelated'
  const g=canvas.getContext('2d')
  const frame=bust(speaker)
  for(let i=0;i<canvas.width/size;i++){
    const image=g.createImageData(size,size),data=image.data
    const px=frame(i===2,i===1)
    for(let j=0;j<px.length;j++){
      let color=px[j]
      if(!color&&(px[j-size]||px[j+size]||(j%size&&px[j-1])||(j%size<size-1&&px[j+1])))color=ink
      if(!color)continue
      data[j*4]=color>>16;data[j*4+1]=(color>>8)&255;data[j*4+2]=color&255;data[j*4+3]=255
    }
    g.putImageData(image,size*i,0)
  }
  root.append(canvas)
  if(moving){
    const sequence=[[0,0],[.04,1],[.08,0],[.12,1],[.15,0],[.2,1],[.23,0],[.58,2],[.61,0],[1,0]]
    canvas.animate(sequence.map(([offset,index])=>({offset,objectPosition:index*50+'% 0%',easing:'steps(1,end)'})),
      {duration:4200,iterations:Infinity})
  }
  return root
}

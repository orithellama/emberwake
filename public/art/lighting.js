import {weather} from '../climate.js'
import {W,H} from '../world.js'

const {sin,cos,abs,round,max,min,PI}=Math
const clamp=x=>max(0,min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')

// Solar angles are in world space. The cast of a shadow reverses across
// midday, while the northward component keeps it anchored behind the feet.
export function daylight(s){
  const m=s.minutes%1440,sky=weather(s)
  const p=clamp((m-324)/816),elevation=sin(p*PI)
  const sun=s.inside?0:smooth((m-324)/73)*smooth((1140-m)/72)
  const clear=sky==='clear'||sky==='wind'
  const edge=max(0,1-elevation)
  const golden=sun*(clear?1:.34)*smooth((.78-elevation)/.6)
  const dusk=m<720?1-smooth((m-311)/71):smooth((m-1055)/68)
  return {m,sky,sun,golden,dusk,clear,angle:cos(p*PI),
    strength:sun*(clear?.32:.13),
    dx:cos(p*PI)*(.43+.58*edge),dy:.25+.21*edge}
}

export function lampPower(day,o){
  // Offset each switch in the street by up to 23 game minutes.
  const delay=(Math.imul(o.x|0,31)^Math.imul(o.y|0,73))&31
  const minute=day.m<720?1440-day.m+6:day.m
  return smooth((minute-1066-delay*.75)/5)
}

// Build a silhouette mask once per frame, then tint the whole mask in one
// pass. Overlapping roofs and tree canopies cannot darken the street twice.
export function castShadows(g,mask,list,day,w,h,t){
  if(!day.strength)return
  mask.clearRect(0,0,w,h)
  for(const {image,x,y,o} of list){
    if(!image||image.height<14||o.kind==='fire'||o.kind==='letter'||o.kind==='flower')continue
    const scale=o.doorway||o.kind==='palace'||o.kind==='peak'?.7:1
    const bend=day.dx*scale,depth=day.dy*scale
    if(x+image.width/2+max(0,bend*image.height)<0||x-image.width/2+min(0,bend*image.height)>w||y<0||y-depth*image.height>h)continue
    mask.setTransform(1,0,-bend,depth,x,y)
    mask.drawImage(image,-(image.width>>1),-image.height)
  }
  mask.resetTransform()
  mask.globalCompositeOperation='source-in'
  mask.fillStyle=day.golden>.45?'#471c50':'#221539'
  mask.fillRect(0,0,w,h)
  mask.globalCompositeOperation='source-over'
  g.globalAlpha=day.strength
  g.drawImage(mask.canvas,0,0)
  g.globalAlpha=1
}

// Use narrow gradient wedges and intermittent gaps to suggest sunlight
// filtering through the canopy. Nothing here changes visibility or combat.
export function atmosphere(g,game,day,w,h,q){
  const {s}=game
  if(s.inside)return
  const t=reduced?.matches?0:game.time
  g.save()
  if(day.golden>.01){
    const west=day.angle>0
    const c=g.createLinearGradient(west?0:w,0,west?w:0,h)
    c.addColorStop(0,'#ffc962');c.addColorStop(.48,'#ff8d50');c.addColorStop(1,'#a94385')
    g.fillStyle=c;g.globalAlpha=day.golden*.21
    g.fillRect(0,0,w,h)
  }
  if(q>1&&day.clear&&day.sun){
    const dir=day.angle*.72
    const x0=(s.x+s.i*W)*.27+(s.y+s.j*H)*.04
    const offset=((x0%361)+361)%361
    const light=g.createLinearGradient(0,0,0,h*.87)
    light.addColorStop(0,'#fff4bc');light.addColorStop(.56,'#ffe39aa6');light.addColorStop(1,'#ffefa200')
    g.fillStyle=light
    g.globalCompositeOperation='lighter'
    for(let i=-1;i<w/361+2;i++){
      const x=round(i*361-offset+24*sin(t*.14))
      for(const [start,width,strength] of [[6,9,.68],[20,3,.36],[36,36,.52],[70,4,.45],[87,11,.37],[245,22,.39],[272,3,.54]]){
        const a=x+start+round(sin(t*.49+start)*3)
        const d=round(dir*h)
        if(a+width+max(0,d)<-35||a+min(0,d)>w)continue
        g.globalAlpha=day.sun*(.065+.118*day.golden)*strength*(.8+.2*sin(t*.6+start))
        g.beginPath();g.moveTo(a,0);g.lineTo(a+width,0)
        g.lineTo(a+width*1.8+d,h);g.lineTo(a+d-6,h);g.fill()
      }
    }
    if(q===3){
      for(let i=0;i<31;i++){
        const x=((i*151+sin(t*.22+i)*19-offset)%w+w)%w
        const y=(i*89+t*4)%h
        g.globalAlpha=max(0,sin(t*.9+i))*.8*day.sun
        g.fillRect(round(x),round(y),1,1)
      }
    }
  }
  g.restore()
}

const smokeSockets={inn:[[24,78]],forge:[[-12,65],[23,65]],bakery:[[-24,62]]}
export function streetLight(g,item,day,time,night,glow,q){
  const {o,x,y}=item
  const lamp=o.kind==='lantern',on=lampPower(day,o)
  const t=reduced?.matches?0:time
  g.save()
  if(on){
    const lx=x+(lamp?4:0),ly=y-(lamp?27:16)
    const flicker=2*sin(t*4+o.x)+sin(t*7)
    g.globalCompositeOperation='lighter'
    g.globalAlpha=on*(.68+.32*night)
    glow(lx,ly,(lamp?36:42)+flicker,'#ff923c78')
    glow(lx,ly,11+flicker*.45,'#ffbb547b')
    if(q>1){
      g.save()
      g.translate(x,y);g.scale(1,.44)
      glow(0,0,lamp?26:36,'#ffad5e63')
      g.restore()
      if(lamp){
        g.fillStyle='#fffcc4'
        g.fillRect(lx-1,ly-1,3,3)
        if(q>2)g.fillRect(lx-5,ly,11,1)
      }
    }
    g.globalCompositeOperation='source-over'
  }
  if(q>1&&smokeSockets[o.kind]){
    const gust=day.sky==='wind'?32:day.sky==='rain'?21:10
    for(const [dx,dy] of smokeSockets[o.kind]){
      for(let k=0;k<6;k++){
        const p=(t*.31+k/6+abs(o.x*.1))%1
        const u=round(x+dx+p*p*gust+sin(p*7+t*.74)*p*6)
        const v=round(y-dy-p*32)
        const r=round(1+p*4)
        g.globalAlpha=.49*(1-p)
        g.fillStyle='#c0a3b0';g.fillRect(u-r,v-r,2*r,r+2)
        g.fillStyle='#f4e0c8';g.fillRect(u-r+1,v-r-1,r+2,2)
      }
    }
  }
  g.restore()
}

const bentTrees=new WeakMap()
// Trunk and roots stay still. Cache the stepped crown offsets, including
// progressively deeper pale axe cuts for partially harvested trees.
export function movingTree(src,o,time,sky,q){
  const phase=o.x*.022+o.y*.032
  const kick=clamp((o.shake-time)/.23)||0
  const wind=sky==='wind'||sky==='rain'
  const swing=kick?sin(kick*PI*2)*3:sin(time*1.4+phase)+sin(time*2.2+phase*.4)*.58
  const lean=reduced?.matches||q===1?0:round(clamp((swing*(wind?1.5:1)+3)/6)*6)-3
  const cuts=o.cuts||0
  if(!lean&&!cuts)return src
  let frames=bentTrees.get(src)
  if(!frames)bentTrees.set(src,frames=new Map())
  const key=lean+cuts*8
  if(frames.has(key))return frames.get(key)
  const {width:w,height:h}=src
  const c=Object.assign(document.createElement('canvas'),{width:w,height:h})
  const g=c.getContext('2d')
  for(let y=0;y<h;y+=3){
    const dx=round(lean*smooth((h-y-12)/(h-12)))
    g.drawImage(src,0,y,w,3,dx,y,w,3)
  }
  if(cuts){
    g.globalCompositeOperation='source-atop'
    const x=(w>>1)-6,y=h-10
    g.fillStyle='#291834';g.fillRect(x,y,3+cuts*2,2)
    g.fillStyle='#ffb269';g.fillRect(x,y-1,2+cuts*2,1)
    g.fillRect(x+1,y+2,cuts+2,1)
    g.fillStyle='#ffe1a2';g.fillRect(x+2,y,1+cuts,1)
  }
  frames.set(key,c)
  return c
}

export function shakingLeaves(g,x,y,item,time){
  if(reduced?.matches)return
  const {o,image}=item
  const p=(time-o.shake+.23)/.55
  if(!(p>=0&&p<1))return
  g.save()
  g.globalAlpha=1-p*p
  for(let i=0;i<7;i++){
    const u=x+sin(i*2.7)*(9+p*17)+cos(p*7+i)*3
    const v=y-image.height*(.5+(i%3)*.09)+p*p*26-7*sin(p*PI)
    g.fillStyle=i%2?'#89e1b4':'#ffb474'
    g.fillRect(round(u),round(v),2,1)
    g.fillStyle='#fff5b1';g.fillRect(round(u+cos(i+p*9)),round(v+1),1,1)
  }
  g.restore()
}

const dampFrames=new WeakMap()
export function fireSprite(image,power){
  const step=round((1-power)*15)
  if(!step)return image
  let frames=dampFrames.get(image)
  if(!frames)dampFrames.set(image,frames=new Map())
  if(frames.has(step))return frames.get(step)
  const {width,height}=image
  const c=Object.assign(document.createElement('canvas'),{width,height})
  const g=c.getContext('2d')
  g.imageSmoothingEnabled=false
  // Keep the ring of stones at its original size, shrink just the flames.
  const edge=16,shrink=min(step,11)
  g.drawImage(image,0,edge,width,height-edge,0,edge,width,height-edge)
  g.drawImage(image,0,0,width,edge,round(shrink*.36),shrink,width-round(shrink*.72),edge-shrink)
  g.globalCompositeOperation='source-atop'
  g.fillStyle='rgba(65,22,46,'+step*.04+')'
  g.fillRect(0,0,width,height)
  frames.set(step,c)
  return c
}
export function hearth(g,item,t,q,glow,rect){
  const {x,y,heat}=item
  const a=reduced?.matches?0:t
  g.save()
  g.globalCompositeOperation='lighter'
  g.globalAlpha=heat
  glow(x,y-5-4*heat,(32+3*sin(a*10))*(.26+.74*heat),'#ff70167b')
  g.globalCompositeOperation='source-over'
  for(let i=0;i<round((q===1?4:8)*heat);i++){
    const h=(a*18+i*5)%39
    rect(x+sin(h*.32+i)*5,y-6-(6+h)*heat,1,2,i%2?'#ffffa3':'#ffb247')
  }
  if(heat<.97&&q>1)for(let k=0;k<5;k++){
    const p=(a*.67+k*.2)%1
    g.globalAlpha=(1-heat)*(1-p)*.66
    rect(x-6+4*(k%4)-p*7+sin(a*2+k)*2,y-9-p*22,2+round(p*4),2,'#e1ecfb')
  }
  g.restore()
}

import {weatherLayers} from '../forecast.js'
import {W,H} from '../world.js'
import {nightRules} from '../night.js'
import {treeColors} from './surface-style.js'

const {sin,cos,abs,round,max,min,PI}=Math
const clamp=x=>max(0,min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const neonLights=new Set(['house','bank','inn','forge','chapel','library','guild','market','tower','palace','bakery'])

// The sun crosses the northern sky. Shadows swing across the south-facing
// ground, where they stay visible below the canopies, even near noon.
export function daylight(s){
  const m=s.frontier===9||s.frontier===12||s.frontier===14?0:s.minutes%1440
  const layers=weatherLayers(s),sky=layers[0].sky
  let exposure=0,breeze=0,rain=0
  for(const layer of layers){
    const {sky,wind,direction,opacity,intensity,surge,effect}=layer
    breeze+=opacity*direction*wind
    const cover=sky==='clear'?0:sky==='wind'?(effect==='solar'?0:surge):1
    exposure+=opacity*(1-cover*(.34+intensity*.43))
    if(sky==='rain')rain+=opacity*intensity
  }
  const p=clamp((m-324)/816),elevation=sin(p*PI)
  const sun=s.inside?0:smooth((m-324)/73)*smooth((1140-m)/72)
  const clear=exposure>.66
  const edge=max(0,1-elevation)
  const golden=sun*exposure*smooth((.78-elevation)/.6)
  const dusk=m<720?1-smooth((m-311)/71):smooth((m-1055)/68)
  return {m,sky,sun,golden,dusk,clear,exposure,breeze,rain,inside:!!s.inside,neon:s.frontier===15,angle:cos(p*PI),
    strength:sun*(.055+.235*exposure),
    dx:cos(p*PI)*(.43+.58*edge),dy:.25+.21*edge}
}

// Ambient exposure is set by the clock. Shelter affects the hunt, never the
// whole frame. Even the centre of a camp retains a little cool moonlight.
export function nightfall(g,game,light,list,w,h,cx,cy,glow,day){
  const {s}=game,phase=light.phase
  if(!phase&&!s.inside)return
  const carried=s.adventure?.light==='lantern'?1:s.adventure?.torch>0?.55:0
  const t=reduced?.matches?0:game.time
  g.save()
  const neon=s.frontier===15&&!s.inside
  g.fillStyle=(light.blood?'rgba(47,9,39,':'rgba(13,14,49,')+(s.inside?.18:(neon?.63:.82)*phase)+')'
  g.fillRect(0,0,w,h)
  g.globalCompositeOperation='destination-out'
  glow(cx,cy-10,s.inside?95:56+carried*49,s.inside?'#fff':'#ffffffa3')
  for(const {x,y,power=1} of light.lights){
    const radius=nightRules.campGlow*(.28+.72*power)
    const flicker=1.7*sin(t*7+x*.003)+1.2*cos(t*14)
    glow(cx+x,cy+y-7,radius-3+flicker,'#ffffffb4')
  }
  for(const {o,x,y} of list){
    if(x< -74||x>w+74||y< -74||y>h+115)continue
    if(neon&&neonLights.has(o.kind))glow(x,y-39,68,'#ffffffc6')
    else if(day&&!s.inside&&(o.kind==='lantern'||o.doorway)&&lampPower(day,o)>.5){
      // Let lamplight reach people, paving and the sides of buildings.
      // Keep the surrounding night dark between the pools.
      if(o.kind==='lantern')glow(x+4,y-13,49+sin(t*4+o.x),'#ffffff87')
      else glow(x,y-9,39,'#ffffff57')
    }
    // Underground areas have a separate ambient mask and no outdoor lights.
    if(o.kind==='fire'&&s.inside)glow(x,y-7,58,'#ffffffbf')
    if(o.nightborn)glow(x,y-12,o.crawler?36:26,'#ffffff6e')
    if(o.burn?.remaining>0)glow(x,y-10,24,'#ffffff5c')
  }
  g.globalCompositeOperation='source-over'
  g.globalAlpha=phase
  if(carried&&!s.inside)glow(cx,cy-12,41+carried*16+sin(t*8),carried===1?'#a7f6f83b':'#ff953137')
  for(const {x,y,power=1} of light.lights){
    const radius=(49+2*sin(t*6))*(.28+.72*power)
    glow(cx+x,cy+y-6,radius,'#ff862d57')
  }
  g.restore()
}

export function lampPower(day,o){
  // Offset each switch in the street by up to 23 game minutes.
  const delay=(Math.imul(o.x|0,31)^Math.imul(o.y|0,73))&31
  const minute=day.m<720?1440-day.m+6:day.m
  return smooth((minute-1066-delay*.75)/5)
}

// Two contact silhouettes share one tiny texture. Architecture has a
// squared-off footprint, and roots and feet get a narrower, darker core.
let contacts
function contactSheet(){
  if(contacts)return contacts
  contacts=document.createElement('canvas')
  contacts.width=128;contacts.height=48
  const c=contacts.getContext('2d')
  const ink=['#48305517','#3b285032','#2b1d434f','#24133574','#1e103994']
  for(let shape=0;shape<2;shape++)for(let y=0;y<24;y++){
    for(let i=0;i<ink.length;i++){
      const r=1-i*.17,v=abs(y-11.5)/(12*r)
      if(v>=1)continue
      const half=round(64*r*(shape?(1-v**4)**.25:Math.sqrt(1-v*v)))
      c.fillStyle=ink[i]
      c.fillRect(64-half,shape*24+y,half*2,1)
    }
  }
  return contacts
}

function contact(g,o,image,x,y){
  const building=o.doorway||o.kind==='palace'||o.kind==='market'||o.kind==='gate'
  const actor=o.kind==='hero'||o.kind==='peer'||o.kind==='villager'
  const lantern=o.kind==='lantern',tree=o.kind==='tree'
  const width=actor?18:lantern?14:round(image.width*(building?1:tree?.69:.79))
  const height=max(4,min(building?14:10,round(width*(building?.17:.32))))
  const floating=o.kind==='angel'||o.kind==='letter'||o.kind==='bat'||o.kind==='wraith'||o.kind==='duskwing'
  g.globalAlpha=floating?.34:building?.58:.69
  g.drawImage(contactSheet(),0,building?24:0,128,24,round(x-width/2)-(lantern?4:0),round(y-height/2)-1,width,height)
}

// Warm spill belongs on the street below anyone walking through it. Keep
// only the light source and a smaller halo on the foreground effects layer.
function pool(g,x,y,r,power){
  g.save()
  g.translate(x,y)
  g.scale(1,.52)
  const c=g.createRadialGradient(0,0,0,0,0,r)
  c.addColorStop(0,'#ffcb71a0')
  c.addColorStop(.44,'#ffa3455e')
  c.addColorStop(1,'#ff812400')
  g.fillStyle=c
  g.globalAlpha=power
  g.fillRect(-r,-r,r*2,r*2)
  g.restore()
}

function project(mask,image,x,y,bend,depth,scale){
  mask.setTransform(scale,0,-bend,-depth,x,y)
  mask.drawImage(image,-(image.width>>1),-image.height)
}

// Project once into a common alpha mask. A single-pixel fringe softens
// the sunward edge without a blur filter or a shadow pass per sprite.
export function castShadows(g,mask,list,day,w,h,time,q=2){
  mask.resetTransform()
  mask.globalCompositeOperation='source-over'
  mask.globalAlpha=1
  mask.clearRect(0,0,w,h)
  g.save()
  g.imageSmoothingEnabled=false
  const local=!day.inside&&day.dusk>.01,lights=[]
  let strength=day.inside?0:day.strength
  if(local){
    const t=reduced?.matches?0:time
    for(const {o,x,y,heat=1} of list){
      if(x< -66||x>w+66||y< -38||y>h+38)continue
      const lamp=o.kind==='lantern',fire=o.kind==='fire'
      if(!lamp&&!fire&&!o.doorway)continue
      const power=day.dusk*(fire?heat:lampPower(day,o))
      if(power<=0)continue
      const lx=lamp?x+4:x,r=fire?45:lamp?39:31
      pool(g,lx,y+1,r,power*(.89+.05*sin(t*4+o.x)))
      if(q>1)lights.push({x:lx,y,r,power})
    }
    if(lights.length)strength=max(strength,day.dusk*.19)
  }
  if(strength){
    mask.imageSmoothingEnabled=false
    for(const {image,o,x:baseX,y:baseY,footX:x=baseX,footY:y=baseY} of list){
      if(!image||image.height<14||o.kind==='fire'||o.kind==='letter'||o.kind==='flower')continue
      if(q===1&&image.height<31&&o.kind!=='hero')continue
      const fixed=o.doorway||o.kind==='palace'||o.kind==='peak'
      const scale=fixed?.65:o.kind==='tree'?.98:.78
      const bend=day.dx*scale,depth=day.dy*scale
      if(day.strength&&x+image.width/2+max(0,bend*image.height)>=0&&x-image.width/2+min(0,bend*image.height)<=w&&y+depth*image.height>=0&&y<=h){
        mask.globalAlpha=day.strength/strength
        project(mask,image,x,y,bend,depth,fixed?.86:.93)
      }
      if(!lights.length||fixed||o.kind==='lantern'||image.height>49)continue
      let brightest=0,dx=0,dy=0
      for(const light of lights){
        const u=(x-light.x)/light.r,v=(y-light.y)/(light.r*.64)
        const amount=light.power*(1-u*u-v*v)
        if(amount>brightest){brightest=amount;dx=u;dy=v}
      }
      if(brightest>.03){
        mask.globalAlpha=brightest*.18/strength
        project(mask,image,x,y,dx*.79,dy*.54,.86)
      }
    }
    mask.resetTransform()
    mask.globalAlpha=1
    mask.globalCompositeOperation='source-in'
    mask.fillStyle='rgb('+round(32+37*day.golden)+',21,'+round(58+21*day.golden)+')'
    mask.fillRect(0,0,w,h)
    mask.globalCompositeOperation='source-over'
    if(q>1){
      const d=day.angle<0?-1:1
      g.globalAlpha=strength*.19
      g.drawImage(mask.canvas,d,1)
      if(q===3)g.drawImage(mask.canvas,-d,0)
    }
    g.globalAlpha=strength*(q===3?.69:q===2?.84:1)
    g.drawImage(mask.canvas,0,0)
  }
  for(const {image,o,x:baseX,y:baseY,footX:x=baseX,footY:y=baseY} of list){
    if(!image||x+image.width/2<0||x-image.width/2>w||y< -7||y>h+9)continue
    if(q>1&&o.kind==='tree'&&day.clear&&day.strength){
      // Sun flecks follow the projected canopy instead of the camera.
      const phase=(reduced?.matches?0:time*1.4)+o.x
      const u=round(x+image.height*day.dx*.71),v=round(y+image.height*day.dy*.71)
      const drift=round(sin(phase)*(1+2*abs(day.breeze)))
      g.globalAlpha=.48*day.strength
      g.fillStyle=day.golden>.15?'#ffd68a':'#fff5c2'
      for(let i=0;i<(q===3?12:7);i++){
        const dx=(i*11+(o.v&3)*7)%29-14,dy=(i*17)%9-4
        g.fillRect(u+dx+drift,v+dy,i%3+2,1)
        if(i%2)g.fillRect(u+dx+drift-1,v+dy+1,2,1)
      }
    }
    contact(g,o,image,x,y)
  }
  g.restore()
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
        g.globalAlpha=day.sun*smooth((day.exposure-.66)/.34)*(.065+.118*day.golden)*strength*(.8+.2*sin(t*.6+start))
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

const smokeSockets={inn:[[24,78]],forge:[[-12,65],[23,70]],bakery:[[-24,71]],house:[[13,68]]}
// Each fixture is [offset, height above pavement, radius of luminous glass].
// Keep the pools on the ground separate from the lit windows upstairs.
const fixtures={
  bank:[[0,18],[-18,16],[18,16],[-26,18,4],[26,18,4],[0,33,12,3]],
  lantern:[[4,23,4]],inn:[[11,18,4],[-22,17,7],[22,17,7],[-10,56],[20,57]],
  bakery:[[0,17],[-21,17],[21,17],[-31,18,4],[31,18,4]],
  forge:[[24,14,10],[-3,17],[-5,39],[23,54]],
  guild:[[0,21],[-13,15,4],[13,15,4],[-27,20],[27,20],[-27,44],[27,44],[0,63,8]],
  chapel:[[0,39,11],[-15,17],[15,17],[-27,28],[27,28]],
  library:[[0,17],[-14,42],[14,42],[-30,14],[30,14]],
  gate:[[-28,14,4],[28,14,4],[-28,30],[28,30]],
  house:[[0,22,4],[14,20],[-12,41],[13,43]],
  tower:[[0,19],[-13,24],[13,24],[0,49],[-22,23],[22,23]],
  market:[[-23,25,4],[22,25,4]],
  palace:[[-26,20],[26,20],[-48,37],[48,37],[-58,37],[58,37],[-18,61],[18,61],[0,53]]
}
const beacons=[[0,61],[0,81],[-5,93],[0,42]].map(point=>[[0,21],point])
const doorway=[[0,15]]
const litPanes=new WeakMap()
// Extract only bright glass around the fixtures, once per cached sprite.
// The window bars, shaded masonry and see-through roofs must stay dark.
function windowLight(sprite,sockets){
  if(litPanes.has(sprite))return litPanes.get(sprite)
  const {width:w,height:h}=sprite
  const source=sprite.getContext('2d').getImageData(0,0,w,h).data
  const mask=document.createElement('canvas')
  mask.width=w;mask.height=h
  const ctx=mask.getContext('2d'),image=ctx.createImageData(w,h),out=image.data
  for(const [dx,dy,r=6,halfHeight=r] of sockets){
    for(let j=-halfHeight;j<=halfHeight;j++)for(let i=-r;i<=r;i++){
      const u=(w>>1)+dx+i,v=h-dy+j
      if(i*i+j*j>r*r||u<0||v<0||u>=w||v>=h)continue
      const k=(v*w+u)*4
      if(source[k+3]<230)continue
      const red=source[k],green=source[k+1],blue=source[k+2]
      const warm=red>235&&green>111,cool=blue>199&&(green>180||red>186)
      if(!warm&&!cool)continue
      out[k]=red+28;out[k+1]=green+25;out[k+2]=blue+6;out[k+3]=218
    }
  }
  ctx.putImageData(image,0,0)
  litPanes.set(sprite,mask)
  return mask
}
export function streetLight(g,item,day,time,night,glow,q){
  const {o,x,y,image}=item,spire=o.kind==='spire'
  if(day.inside&&!spire||o.camp)return
  const lamp=o.kind==='lantern',on=spire?1:lampPower(day,o)
  const t=reduced?.matches?0:time
  g.save()
  if(on){
    const sockets=spire?beacons[o.v&3]:fixtures[o.kind]||doorway
    const lx=x+sockets[0][0],ly=y-sockets[0][1]
    const flicker=2*sin(t*4+o.x)+sin(t*7)
    const cold=day.neon||spire||o.kind==='chapel'
    if(image){
      const panes=windowLight(image,sockets)
      g.globalAlpha=on*(spire?.7:.46+.54*night)
      g.drawImage(panes,x-(image.width>>1),y-image.height)
    }
    g.globalCompositeOperation='lighter'
    g.globalAlpha=on*(.65+.35*night)*(lamp?1:.72)
    glow(lx,ly,(lamp?34:23)+flicker,cold?'#86befc6c':'#ff923c67')
    glow(lx,ly,11+flicker*.45,cold?'#72e3fd68':'#ffbb547c')
    if(lamp){
      g.fillStyle='#fffcc4'
      g.fillRect(lx-1,ly-1,2,3)
      if(q>2){
        g.globalAlpha*=.38
        g.fillRect(lx-4,ly,9,1)
      }
    }else if(q>1){
      for(let i=1;i<sockets.length;i++){
        const [u,v]=sockets[i]
        glow(x+u,y-v,15+flicker*.33,day.neon?'#ea5efd57':spire?'#74efff85':'#ffb75769')
      }
    }
    g.globalCompositeOperation='source-over'
  }
  // A sheet of rain hits the pitched roof, then runs off the two eaves.
  // Anchor each stream to the actual sprite rather than the screen.
  if(q>1&&day.rain>.01&&o.doorway&&image&&!reduced?.matches){
    const rise=round(image.height*.54)
    g.fillStyle=day.neon?'#82f6ff':'#c5edff'
    for(let i=0;i<q*3;i++){
      const phase=(t*2.8+i*.377+abs(o.x*.31))%1
      if(phase>.65)continue
      const dx=((i*37+abs(o.x))%63-31)*.01
      const u=x+round(dx*image.width),v=y-rise-round((.24-.48*abs(dx))*image.height)
      g.globalAlpha=(.83-phase)*day.rain
      for(const d of [-1,1])g.fillRect(u+d*round(4*phase),v-round(19*phase*(.65-phase)),1,1)
    }
    for(const d of [-1,1]){
      const k=(t*1.86+abs(o.y*.31)+d*.23+1)%1
      const u=x+d*round(image.width*.39)
      if(k<.8){
        g.globalAlpha=.7*day.rain
        g.fillRect(u,y-rise+round(k*k*rise/.64),1,3)
      }else{
        g.globalAlpha=3*(1-k)*day.rain
        const w=round((k-.8)*21)
        g.fillRect(u-w,y,2,1);g.fillRect(u+w,y,2,1)
      }
    }
  }
  if(q>1&&!day.neon&&smokeSockets[o.kind]){
    const gust=reduced?.matches?0:40*day.breeze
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
const rigid=new Set(['metal','copper','synth','opal','ivory','salt','mirror','frost'])
// A passing gust first tips the crown, then lifts the lower boughs.
// Keep a bounded set of cels for each silhouette, anchoring the roots.
export function movingTree(src,o,time,sky,q,cell={},breeze){
  const cuts=o.cuts||0,side=o.chopSide||1
  let lean=0,flutter=0
  if(q>1&&!reduced?.matches){
    const phase=(o.x+(cell.i||0)*W)*.023+(o.y+(cell.j||0)*H)*.016
    const kick=clamp((o.shake-time)/.23)||0
    const wind=breeze??(sky==='wind'||sky==='rain'?.7:.16)
    const gust=sin(time*.91-phase)+.46*sin(time*2.51-phase*.7)+.22*sin(time*4.5-phase*1.4)
    const hard=rigid.has(treeColors(o,cell).tree)
    const swing=kick?-side*sin(kick*PI*2)*3:hard?0:wind*1.65+gust*(.83+abs(wind)*1.16)
    lean=round(max(-3,min(3,swing)))
    if(!hard&&!cuts&&q===3)flutter=round(sin(time*3.4-phase)*.84)
  }
  if(!lean&&!cuts&&!flutter)return src
  let frames=bentTrees.get(src)
  if(!frames)bentTrees.set(src,frames=new Map())
  const key=lean+8*flutter+32*side*cuts
  if(frames.has(key))return frames.get(key)
  const {width:w,height:h}=src
  const c=Object.assign(document.createElement('canvas'),{width:w,height:h})
  const g=c.getContext('2d')
  const end=h-13
  // Batch rows with the same displacement. This also keeps fine one-pixel
  // branches continuous where a bough rejoins the trunk.
  let start=0,prev=lean
  for(let y=1;y<=end;y++){
    const t=1-y/end
    const dx=round(lean*smooth(t)+flutter*sin(2*PI*t))
    if(dx===prev)continue
    g.drawImage(src,0,start,w,y-start,prev,start,w,y-start)
    start=y;prev=dx
  }
  g.drawImage(src,0,start,w,h-start,prev,start,w,h-start)
  if(cuts){
    const wood=treeColors(o,cell)
    g.globalCompositeOperation='source-atop'
    if(side<0){g.translate(w,0);g.scale(-1,1)}
    const x=(w>>1)-6,y=h-10
    g.fillStyle='#291834';g.fillRect(x,y,3+cuts*2,2)
    g.fillStyle=wood.trim;g.fillRect(x,y-1,2+cuts*2,1)
    g.fillRect(x+1,y+2,cuts+2,1)
    g.fillStyle=wood.glow;g.fillRect(x+2,y,1+cuts,1)
    g.fillStyle=wood.wall;g.fillRect(x+3,y-2,cuts,1)
    if(cuts>=2){
      g.fillStyle='#291834'
      g.fillRect(x+4,y-3,1,2);g.fillRect(x+5,y-5,1,2)
    }
  }
  frames.set(key,c)
  return c
}

export function shakingLeaves(g,x,y,item,time,q=2,day={}){
  if(reduced?.matches)return
  const {o,image,cell}=item
  const p=(time-o.shake+.23)/.58
  const struck=p>=0&&p<1
  if(!struck&&q===1)return
  const wood=treeColors(o,cell)
  const hot=wood.tree==='char'||wood.tree==='lantern'
  const reef=wood.tree==='coral'||wood.tree==='abyss'
  const frost=wood.tree==='frost'||(!wood.id&&(o.habitat||cell?.biome)==='tundra')
  const phase=(o.x*13+o.y*5&255)/256
  const drift=(time*.3+phase)%1
  if(!struck&&drift>=.65)return
  g.save()
  if(struck){
    g.globalAlpha=1-p*p
    for(let i=0;i<(q===1?4:9);i++){
      const u=x+sin(i*2.7)*(9+p*17)+cos(p*7+i)*3
      const v=y-image.height*(.5+(i%3)*.09)+p*p*26-7*sin(p*PI)
      g.fillStyle=i%2?wood.glass:wood.trim
      g.fillRect(round(u),round(v),2,frost?2:1)
      g.fillStyle=wood.glow;g.fillRect(round(u+cos(i+p*9)),round(v+1),1,1)
    }
  }else{
    // Wind carries petals and snow out from under the canopy. Reef bubbles
    // and the embers caught in coalpine bark travel in the other direction.
    const d=drift/.65,side=phase<.5?1:-1
    const u=round(x+image.width*.23*side+d*(day.breeze??.15)*34+7*sin(d*7+phase*PI))
    const v=round(y-image.height*.58+d*image.height*(hot||reef?-.55:.61)+2*cos(d*13))
    g.globalAlpha=.88*sin(PI*d)
    if(rigid.has(wood.tree)&&!frost){
      const sy=round(y-image.height*.7)
      g.fillStyle=wood.glow
      g.fillRect(u-1,sy,3,1);g.fillRect(u,sy-1,1,3)
    }else if(reef){
      g.fillStyle=wood.glass;g.fillRect(u-1,v,1,2);g.fillRect(u+1,v,1,2)
      g.fillStyle=wood.glow;g.fillRect(u,v-1,1,1)
    }else{
      const twist=round(sin(d*15))
      g.fillStyle=hot?'#ff843c':frost?wood.glow:wood.glass
      g.fillRect(u,v,twist?2:1,2)
      g.fillStyle=hot?'#ffe993':wood.trim
      g.fillRect(u+twist,v-1,2,1)
      if(q===3){
        g.fillRect(u+5*twist,v-5,1,1)
        if(frost||hot)g.fillRect(u-4,v-8,1,1)
      }
    }
  }
  g.restore()
}

// Hinge at the axe cut instead of rotating a duplicate set of roots.
// The crown accelerates, bounces once on impact, then sheds its last leaves.
export function fallingTree(g,x,y,sprite,o,p,q,behind=false){
  const {width:w,height:h}=sprite,wood=treeColors(o.tree,o.tree)
  const reducedMotion=reduced?.matches
  const fall=clamp((p-.08)/.60),hit=clamp((p-.68)/.32)
  const theta=reducedMotion?0:o.side*(fall*fall*1.45-.105*sin(hit*PI*2)*(1-hit))
  const lean=sin(theta),rise=cos(theta)
  const cut=h-10
  g.save()
  const fade=reducedMotion?1-p:1-smooth(hit)
  g.globalAlpha=fade*(behind?.44+.56*smooth(fall*2):1)
  g.imageSmoothingEnabled=false
  g.translate(round(x),round(y)-10)
  g.rotate(theta)
  g.drawImage(sprite,0,0,w,cut,-(w>>1),-cut,w,cut)
  g.restore()
  if(reducedMotion)return
  g.save()
  if(hit>0&&q>1){
    // Boughs kick up low puffs of dust; chips fly out from the leading edge.
    const spread=sin(hit*PI)
    g.globalAlpha=.52*(1-hit)
    for(let k=0;k<10;k++){
      const u=round(x+o.side*cut*.72+cos(k*5.2)*(13+hit*21))
      const v=round(y+sin(k*.7)*4-10*hit)
      const r=1+round((2+k%4)*spread)
      g.fillStyle=k%3?wood.trim:wood.glow
      g.fillRect(u-r,v,r*2,2);g.fillRect(u-r+1,v-1,r*2-1,1)
    }
  }
  g.globalAlpha=1-hit*hit
  for(let k=0;k<(q>1?19:8);k++){
    const age=clamp((p-k*.029)*2.2)
    if(!age||age===1)continue
    const radius=cut*(.55+.09*(k%4))
    const u=x+lean*radius+cos(k*4.8)*(9+age*13)
    const v=y-10-rise*radius+sin(k*2.1)*7+age*(age*18-10)
    g.fillStyle=k%2?wood.glass:wood.trim
    g.fillRect(round(u),round(v),2,2)
    g.fillStyle=wood.glow;g.fillRect(round(u+1),round(v-1),1,1)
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

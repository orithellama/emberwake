import {currentChapter} from './kingdoms.js'
import {vessel,shipNames} from './flight.js'
import {icon} from './art/icons.js'
import {extent} from './starfields.js'
import {biomes} from './frontier.js'
import {drawPlanet} from './art/planet.js'
import {cargoRoute} from './imports.js'

const {abs,cos,floor,hypot,max,min,round,sin}=Math
const clamp=(n,lo,hi)=>min(hi,max(lo,n))
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const number=n=>round(n).toLocaleString('en-US')
const gold='#ffdc78',mint='#79efda',cream='#fff3d2',ink='#130f28',coral='#ff9780'
const node=(type,cls,text='')=>{
  const n=document.createElement(type)
  n.className=cls;n.textContent=text
  return n
}
function button(label,text,click,cls='chartButton'){
  const b=node('button',cls,text)
  b.type='button';b.title=label;b.setAttribute('aria-label',label)
  b.onclick=click
  return b
}
function select(label,items,change){
  const field=node('select','chartSelect')
  field.setAttribute('aria-label',label)
  for(const [id,text] of items)field.append(new Option(text,id))
  field.onchange=()=>change(field.value)
  return field
}
function canvas(w,h,cls=''){
  const c=node('canvas',cls)
  c.width=w;c.height=h
  return c
}
const isWorld=o=>o.kind==='planet'||o.kind==='realm'
const categories={
  all:'Destinations',worlds:'All planets',unlocked:'Unlocked planets',locked:'Locked planets',realm:'Story worlds',port:'Ports',
  planet:'Survey worlds',trade:'Trade routes',wreck:'Wrecks',rock:'Mining',other:'Trade & yards',
}
const status=open=>open?'Unlocked':'Locked'
// These same two small silhouettes serve as the legend and the map keys.
// The padlock has a solid body so it differs from the tick even in grayscale.
export function seal(open){
  const c=canvas(15,15,'chartSeal'),g=c.getContext('2d')
  c.setAttribute('aria-hidden','true')
  const fill=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  const color=open?mint:coral
  fill(1,0,13,15,ink);fill(0,1,15,13,ink)
  fill(2,1,11,13,color);fill(1,2,13,11,color)
  if(open){
    for(let i=0;i<4;i++)fill(3+i,7+i,2,2,ink)
    for(let i=0;i<6;i++)fill(6+i,10-i,2,2,ink)
  }else{
    fill(5,4,5,5,ink);fill(6,3,3,2,ink);fill(6,5,3,2,color)
    fill(4,7,7,5,ink);fill(7,8,1,2,color)
  }
  return c
}

function chartInput(c,zoom,pick,pan,home){
  const fingers=new Map()
  let start
  function point(e){
    const r=c.getBoundingClientRect()
    const rotate=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    return rotate?{x:e.clientY-r.top,y:r.right-e.clientX}:{x:e.clientX-r.left,y:e.clientY-r.top}
  }
  c.onkeydown=e=>{
    const delta={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowDown:[0,-60],ArrowUp:[0,60]}[e.key]
    if(delta)pan(...delta)
    else if(e.key==='+'||e.key==='=')zoom(1.5)
    else if(e.key==='-')zoom(1/1.5)
    else if(e.key==='Home')home()
    else return
    e.preventDefault()
  }
  c.onwheel=e=>{
    e.preventDefault()
    const {x,y}=point(e)
    zoom(Math.exp(clamp(-e.deltaY*.002,-1,1)),x,y)
  }
  c.onpointerdown=e=>{
    if(e.button||fingers.size>=2)return
    c.setPointerCapture(e.pointerId)
    start=fingers.size?null:point(e)
    fingers.set(e.pointerId,point(e))
  }
  c.onpointermove=e=>{
    const old=fingers.get(e.pointerId)
    if(!old)return
    const now=point(e)
    if(start&&distance(start,now)<5)return
    start=null
    if(fingers.size===2){
      const fixed=[...fingers.values()].find(p=>p!==old)
      zoom(max(5,distance(now,fixed))/max(5,distance(old,fixed)),fixed.x,fixed.y)
    }else pan(now.x-old.x,now.y-old.y)
    fingers.set(e.pointerId,now)
  }
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{
    if(!fingers.delete(e.pointerId))return
    if(e.type==='pointerup'&&start)pick(start.x,start.y)
    start=null
  }
}

function paint(g,{p,points,sectors,selected,craft,project,span,sprite,filter,player,access,seals}){
  const {width:w,height:h}=g.canvas
  const unit=min(w,h)/span
  const compact=h<340,overview=span>5000
  const [ox,oy]=project({x:0,y:0})
  const [px,py]=project(p),[tx,ty]=project(selected)
  const inside=(x,y,r=0)=>x>=-r&&y>=-r&&x<w+r&&y<h+r
  const box=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(round(x),round(y),a,b)}
  const hits=[],occupied=[],labels=[]
  const intersects=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
  const step=[100,250,500,1000,2000,5000,10000,20000].find(n=>n*unit>=58)*unit
  for(let x=(ox%step+step)%step;x<w;x+=step)box(x,0,1,h,'#c6b9ff0e')
  for(let y=(oy%step+step)%step;y<h;y+=step)box(0,y,w,1,'#c6b9ff0e')
  // Fine ticks give a visible distance reference even between sectors.
  const marker=compact?2:3
  for(const port of sectors){
    const [x,y]=project(port)
    if(!inside(x,y,1900*unit))continue
    g.strokeStyle=overview?'#8dc9ec4c':'#aaa0ef47'
    g.setLineDash([3,5])
    for(const n of overview?[1670]:[360,690,1030,1520]){
      g.beginPath();g.arc(x,y,n*unit,0,2*Math.PI);g.stroke()
    }
    g.setLineDash([])
    if(overview)continue
    for(const d of [-1,1]){
      for(let i=100;i<=1500;i+=100){
        const r=i%500===0?marker+1:1
        box(x+i*d*unit,y-r,1,r*2+1,'#b0a5fa55')
        box(x-r,y+i*d*unit,r*2+1,1,'#b0a5fa55')
      }
    }
  }
  g.strokeStyle=gold;g.setLineDash([5,6]);g.lineWidth=1.5
  g.beginPath();g.moveTo(px,py);g.lineTo(tx,ty);g.stroke()
  g.setLineDash([]);g.lineWidth=1
  function mark(o,x,y,size,showLabel=true){
    const image=sprite(o)
    const a=round(size/2),b=round(size*image.height/image.width/2)
    const active=o.id===selected.id||overview&&o.kind==='port'&&o.index===selected.sector
    g.drawImage(image,x-a,y-b,2*a,2*b)
    const touch=compact&&overview?6:12
    const u=max(touch,a+2),v=max(touch,b+2)
    if(active)for(const d of [-1,1])for(const e of [-1,1]){
      box(x+d*u-(d>0?6:0),y+e*v,8,2,gold)
      box(x+d*u,y+e*v-(e>0?6:0),2,8,gold)
    }
    if(isWorld(o)){
      const size=compact?15:20
      g.drawImage(seals.get(access.get(o).open),x-u,y+v-size,size,size)
    }
    const spot={x:x-u,y:y-v,w:u*2,h:v*2,o}
    hits.unshift(spot)
    if(!showLabel&&!active)return
    occupied.push(spot)
    const color=isWorld(o)?access.get(o).open?mint:coral:hue(o)
    labels.push({x,y,a:u,b:v,o,title:o.name,tint:active?gold:color})
  }
  if(overview){
    for(const o of points){
      if(o.kind==='rock')continue
      const [x,y]=project(o)
      if(inside(x,y))box(x-1,y-1,3,3,hue(o))
    }
    for(const o of sectors){
      const [x,y]=project(o)
      if(!inside(x,y,32))continue
      // A sector can contain both open and sealed worlds. Never give the
      // entire sector a single landing status. Zoom into it for each orbit.
      const planets=points.filter(v=>v.sector===o.index&&isWorld(v)&&matches(v,filter,access))
      if(!planets.length&&['worlds','unlocked','locked','planet','realm'].includes(filter))continue
      if(planets.length){
        const r=h<235?11:compact?16:22
        // One tick and/or padlock per sector, never four identical marks.
        const shown=[...new Map(planets.map(v=>[access.get(v).open,v])).values()]
        for(let i=0;i<shown.length;i++){
          const globe=shown[i]
          const u=x+round((i-(shown.length-1)/2)*r),v=h<235?y:round(clamp(y-(compact?20:30),r/2,h-r/2))
          const spot={x:u-r/2,y:v-r/2,w:r,h:r,o:globe}
          g.drawImage(seals.get(access.get(globe).open),spot.x,spot.y,r,r)
          hits.push(spot);occupied.push(spot)
        }
        if(h<235){
          labels.push({x,y,a:r,b:r/2,o,title:o.name,tint:mint})
          continue
        }
      }
      mark(o,x,y,h<235?clamp(h*.08,11,17):compact?19:32)
    }
  }else{
    const visible=points.filter(o=>inside(...project(o),48))
    // Let small ore icons sit beneath ports, planets and the active target.
    const priority=o=>o.id===selected.id?4:o.kind==='rock'?0:o.kind==='port'?3:isWorld(o)?2:1
    visible.sort((a,b)=>priority(a)-priority(b))
    for(const o of visible){
      const [x,y]=project(o)
      const active=selected.id===o.id,lit=matches(o,filter,access)||active
      if(o.kind==='rock'&&!active&&filter!=='rock'&&span>1280){
        const color=o.name==='Glass seam'?'#f5bf7a':o.name==='Aether seam'?'#68dfed':'#aa97c5'
        if(lit){
          box(x-2,y-2,5,5,'#211736');box(x-1,y-1,4,4,'#66517b');box(x-1,y-1,3,2,color)
          hits.push({x:x-6,y:y-6,w:12,h:12,o})
        }
        continue
      }
      g.globalAlpha=lit?1:.32
      const base=o.kind==='rock'?13:isWorld(o)?67:o.kind==='port'?50:32
      const size=clamp(base*clamp(min(w,h)/540,.54,1.24)*Math.sqrt(2550/span),o.kind==='rock'?10:17,base*1.6)
      mark(o,x,y,round(size),lit&&o.kind!=='rock')
      g.globalAlpha=1
    }
  }
  if(compact&&overview){
    box(px-3,py-1,7,3,mint);box(px-1,py-3,3,7,mint)
  }else if(inside(px,py,20)){
    const a=compact?11:17
    const crowded=occupied.some(o=>intersects(o,{x:px-a,y:py-a,w:2*a,h:2*a}))
    const x=round(px+(crowded?a+14:0)),y=round(py-(crowded?a+9:0))
    box(px-3,py-1,7,3,mint);box(px-1,py-3,3,7,mint)
    if(crowded){
      g.strokeStyle=mint;g.beginPath();g.moveTo(px,py);g.lineTo(x,y);g.stroke()
    }
    g.drawImage(craft,x-a,y-a,2*a,2*a)
    labels.push({x,y,a,b:a,title:player,tint:mint})
    occupied.push({x:x-a,y:y-a,w:2*a,h:2*a})
  }
  const font=compact?overview?13:15:clamp(round(h*.033),17,23)
  g.font=font+'px Jersey, monospace';g.textAlign='center';g.textBaseline='middle'
  occupied.push({x:w-45,y:0,w:45,h:100},{x:0,y:h-33,w:130,h:33})
  for(const {x,y,a,b,o,title,tint} of labels.reverse()){
    const full=round(g.measureText(title).width)+10
    for(const [dx,dy] of [[0,b+4+font/2],[0,-b-5-font/2],[a+6+full/2,0],[-a-6-full/2,0]]){
      const tag={x:round(x+dx-full/2),y:round(y+dy-font/2),w:full,h:font+2,o}
      if(tag.x<1||tag.y<1||tag.x+full>w-1||tag.y+font>h-1||occupied.some(q=>intersects(q,tag)))continue
      occupied.push(tag)
      box(tag.x,tag.y,full,font+2,'#130f28dc')
      g.fillStyle=tint;g.fillText(title,round(x+dx),round(y+dy)+1)
      if(o)hits.push(tag)
      break
    }
  }
  return hits
}
function matches(o,filter,access){
  if(filter==='unlocked'||filter==='locked')return isWorld(o)&&access.get(o).open===(filter==='unlocked')
  if(filter==='worlds'||filter==='trade')return isWorld(o)
  if(filter==='other')return ['market','beacon','yard'].includes(o.kind)
  return filter==='all'||o.kind===filter
}
const hue=o=>({realm:gold,planet:'#c6a7ff',wreck:coral,pirate:'#ff587e',port:mint,market:'#ff89d1',rock:'#b8adcd'})[o.kind]||'#9ecaff'

// Draw the starfield once per viewport size. Its fine stars and broad bands
// stay behind the moving grid so zooming never magnifies them into planets.
export function deepSky(w,h,seed){
  const c=canvas(max(1,round(w/2)),max(1,round(h/2))),g=c.getContext('2d')
  const image=g.createImageData(c.width,c.height)
  let s=seed>>>0
  const rng=()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
  for(let x=0;x<c.width;x++){
    const u=x/c.width,drift=sin(12*u)*.06+cos(24*u)*.035
    for(let y=0;y<c.height;y++){
      const v=y/c.height
      const a=abs(v+.65*u-.82+drift+sin(x*.08+y*.07)*.028)
      const clouds=max(0,1-3*a)*(1+.16*sin(x*.1-y*.14)+.13*sin(x*.22+y*.2))
      const n=floor(max(0,clouds+(.5-rng())*.19)*6)
      const i=4*(y*c.width+x)
      image.data[i]=16+n*round(5-u*4)
      image.data[i+1]=14+n*round(1+u*3)
      image.data[i+2]=39+n*6
      image.data[i+3]=255
    }
  }
  g.putImageData(image,0,0)
  for(let i=0;i<c.width*c.height/90;i++){
    const x=floor(rng()*c.width),y=floor(rng()*c.height)
    g.fillStyle=['#36365f','#53619b','#434d7c','#5d5185','#7f6793'][i%5]
    g.fillRect(x,y,1,1)
    if(i%57)continue
    g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3)
    g.fillStyle=i%2?'#aec8ff':'#ffccae';g.fillRect(x,y,1,1)
  }
  return c
}

const paints=[
  ['#17284a','#23466a','#266986','#3599a9','#75be84','#b1df99','#ffe7a8','#fff7d6'],
  ['#441b40','#71263c','#a33638','#cd4c39','#f47d3e','#ffb453','#ffe39b','#fff3d2'],
  ['#2c2d64','#394c9a','#477bc2','#71a9d9','#94cde2','#afecf7','#cfffef','#ffffff'],
  ['#291939','#442556','#5d3982','#8953b1','#b869ce','#e297db','#ffccdf','#ffedee'],
]
export function planet(o,seed){
  const c=canvas(57,43),g=c.getContext('2d'),i=o.index
  if(o.kind==='realm'&&i===0){
    drawPlanet(g,28,21,18,0,0,seed)
    return c
  }
  let palette=paints[o.kind==='realm'?i:o.palette??(i+2)%4]||paints[0]
  if(o.kind==='planet'){
    const rgb=biomes[i].tint.match(/[\da-f]{2}/gi).map(hex=>parseInt(hex,16))
    palette=palette.map((color,j)=>{
      const channels=rgb.map((v,k)=>{
        const light=j<4?v*(.25+j*.19):v+(255-v)*(j-4)/3
        return round(light*.76+parseInt(color.slice(k*2+1,k*2+3),16)*.24)
      })
      return 'rgb('+channels.join(',')+')'
    })
  }
  const r=o.kind==='realm'?17:14+i%3
  const phase=i*27+seed%73,ringed=o.kind==='realm'||i%3===1
  function ring(front){
    if(!ringed)return
    for(let j=0;j<=150;j++){
      const t=Math.PI*(j/150+(front?0:1)),dx=round(26*cos(t)),dy=round(7*sin(t)-dx*.27)
      g.fillStyle=palette[front?5:2];g.fillRect(28+dx,21+dy,1,3)
      g.fillStyle=palette[front?7:4];g.fillRect(28+dx,21+dy,1,1)
    }
  }
  ring(false)
  for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++){
    const q=1-(x*x+y*y)/(r*r)
    if(q<0)continue
    const z=Math.sqrt(q),u=x/r,v=y/r
    const relief=sin(9*u+phase+cos(7*v))+cos(v*13+z*8)+sin(x*.7-y*.6+phase)
    const bands=cos((v+.07*sin(6*u)+.24*z)*19+phase)
    const detail=i%3===1?bands:relief>1.2?1.6:relief*.37
    const rim=q<.09
    const shade=rim?(u+v<0?6:1):round(2.2+z*2.4-2.8*u-2*v+detail)
    const rail=i===15&&!rim&&(round(y+z*3+x*.14)%5===0||round(x-z*4)%6===0)
    g.fillStyle=rail?((x+y)%4?'#54f7f2':'#ff93ee'):palette[clamp(shade-(i===15?2:0),0,7)]
    g.fillRect(28+x,21+y,1,1)
  }
  ring(true)
  return c
}
function station(o){
  const c=canvas(29,25),g=c.getContext('2d'),color=hue(o)
  const block=(x,y,w,h,tint)=>{g.fillStyle=tint;g.fillRect(x,y,w,h)}
  for(const x of [1,23]){
    block(x,5,5,14,ink);block(x+1,6,3,12,'#596c9e')
    for(let j=7;j<18;j+=3)block(x+1,j,3,1,'#93c4e2')
  }
  block(5,10,19,5,ink);block(5,11,19,2,'#9a89bf')
  for(const front of [false,true]){
    if(front){
      block(11,4,7,18,ink);block(12,5,5,15,'#60538c');block(12,5,2,14,'#b198c0')
      block(14,0,1,5,color);block(13,1,3,2,cream)
      block(9,7,11,6,ink);block(10,8,9,3,color);block(11,8,4,1,cream)
    }
    for(let i=0;i<=48;i++){
      const a=Math.PI*(i/48+(front?0:1)),x=round(14+10*cos(a)),y=round(12+6*sin(a))
      block(x,y-1,2,6,ink);block(x,y,1,4,front?'#856078':'#5b4872')
      block(x,y,1,2,color);if(i%8<3)block(x,y+3,1,1,cream)
    }
  }
  return c
}

// An exposed, broken hull and detached engine, distinct from working ports.
function wreck(){
  const c=canvas(28,22),g=c.getContext('2d')
  const block=(x,y,w,h,tint)=>{g.fillStyle=tint;g.fillRect(x,y,w,h)}
  block(3,5,13,8,ink);block(8,3,6,13,ink)
  block(4,6,11,6,'#673b56');block(6,6,7,4,'#bb7070')
  block(9,4,3,11,'#904859');block(11,4,2,7,'#e99c75')
  block(4,6,3,1,cream);block(9,5,2,1,cream)
  block(15,10,5,2,coral);block(15,14,2,2,coral)
  block(19,12,7,7,ink);block(20,13,4,5,'#9b5d62')
  block(21,13,3,2,'#eead88');block(24,15,1,3,'#695877')
  block(1,4,2,2,coral);block(4,15,3,1,'#a4737c')
  block(17,4,2,2,'#a4737c');block(23,9,3,1,coral)
  return c
}

function bearing(){
  const c=canvas(17,17),g=c.getContext('2d')
  for(let i=0;i<11;i++){
    const x=14-i,y=2+i
    g.fillStyle='#241a38';g.fillRect(x-i*.35|0,y-i*.35|0,2,2)
    g.fillStyle=i<7?mint:'#3089a1'
    g.fillRect(x,y,1,Math.ceil((i+1)*.65))
    g.fillRect(x-Math.floor(i*.65),y,Math.ceil((i+1)*.65),1)
    g.fillStyle=cream;g.fillRect(x,y,1,1)
  }
  return c
}

// The bridge and chart pause the same clock. Return to the planet that
// prompted a kit purchase, but discard that focus once flight resumes.
const kitFocus=new WeakMap()
export function spaceChart(run,body,{course,warp,kit}){
  const {p,s}=run
  const points=run.targets.slice()
  if(run.pirate)points.push(run.pirate)
  const {sectors,sector}=run
  const distances=new Map(points.map(o=>[o.id,distance(o,p)]))
  const dist=o=>distances.get(o.id)??distance(o,p)
  points.sort((a,b)=>dist(a)-dist(b))
  // The chart pauses flight. Re-read the actual landing rules each time
  // it opens, including after a purchase in the ship's kit.
  const planets=points.filter(isWorld)
  const mission=currentChapter(s)
  const quest=mission&&planets.find(o=>mission.world===o.index+(o.kind==='planet'?4:0))
  const access=new Map(planets.map(o=>[o,run.access(o)]))
  const routes=new Map(planets.map(o=>[o,cargoRoute(s,o)]))
  const score=o=>routes.get(o).carried*routes.get(o).price*Number(access.get(o).open)
  const seals=new Map([true,false].map(open=>[open,seal(open)]))
  const art=new Map()
  function sprite(o){
    const key=isWorld(o)?o.id:o.kind==='rock'?o.name:o.kind
    if(!art.has(key)){
      const symbol={pirate:'sword',yard:'hammer',rock:o.name==='Iron drift'?'ore':o.name==='Glass seam'?'gem':'crystal'}[o.kind]
      art.set(key,isWorld(o)?planet(o,s.seed):o.kind==='wreck'?wreck():symbol?icon(symbol):station(o))
    }
    return art.get(key)
  }
  function thumb(o){
    const source=sprite(o),c=canvas(source.width,source.height,'chartThumb')
    c.getContext('2d').drawImage(source,0,0)
    c.setAttribute('aria-hidden','true')
    return c
  }
  const info=o=>{
    if(o.kind==='realm')return 'Story world'
    if(o.kind==='planet'){
      const colony=p.planets[o.index],data=run.planetInfo(o)
      return (o.name===data.type?biomes[o.index].theme:data.type)+(colony.level?' · Colony '+colony.level:'')
    }
    if(o.kind==='port')return p.reports&(1<<o.index)?'Free service':p.visited&(1<<o.index)?'Visited port':'Outpost'
    if(o.kind==='yard')return p.yards[o.index]?'Station':'Build site'
    return ({wreck:'Wreck',beacon:'Silk buyer',market:'Black market',pirate:'Wanted',rock:'Mining'})[o.kind]||o.kind
  }
  const route=node('div','chartRoute')
  route.setAttribute('aria-live','polite')
  const index=node('div','chartIndex')
  const list=node('div','chartList')
  const filters=select('Filter destinations',Object.entries(categories),filterBy)
  const legend=node('div','chartLegend')
  for(const open of [true,false]){
    const key=open?'unlocked':'locked'
    const count=planets.filter(o=>access.get(o).open===open).length
    const toggle=button('Show '+key+' planets',count+' '+key,()=>filterBy(filters.value===key?'all':key),'chartToggle')
    toggle.prepend(seal(open));toggle.dataset.filter=key;toggle.disabled=!count
    toggle.setAttribute('aria-pressed','false')
    legend.append(toggle)
  }
  const count=node('span','chartCount')
  const strip=node('div','chartFilter')
  strip.append(filters,count)
  index.append(strip,list)
  const map=node('div','chartMap')
  const stage=node('div','chartStage')
  const c=canvas(1,1,'chartCanvas'),g=c.getContext('2d')
  c.tabIndex=0
  c.setAttribute('aria-label','Star chart. A check means landing is unlocked. A lock means orbit only. Drag to pan, pinch to zoom or choose a destination from the list.')
  const nav=node('div','chartNav')
  const overview=button('Show all sectors','Galaxy',()=>{fit();rows()})
  const selector=select('Focus sector',[['','All sectors'],...sectors.map(o=>[o.id,o.name])],id=>{
    if(!id){fit();rows();return}
    focus(sectors.find(o=>o.id===id),true)
  })
  const locate=button('Center on ship','My ship',()=>{local(p);selector.value=sector.id;rows()})
  nav.append(overview,selector,locate)
  const controls=node('div','chartZoom')
  controls.append(button('Zoom in','+',()=>zoom(1.5)),button('Zoom out','−',()=>zoom(1/1.5)))
  const scale=node('span','chartScale')
  stage.append(c,controls,scale)
  map.append(nav,stage,route)
  body.replaceChildren(map,index)
  const craft=vessel(s.shipIndex,2,0),player=shipNames[s.shipIndex||0]
  const fuel=node('span','chartFuel',Math.ceil(p.fuel)+'% fuel')
  fuel.prepend(node('span','chartPilot',player+' · '))
  requestAnimationFrame(()=>body.previousElementSibling?.querySelector('.close')?.before(legend,fuel))
  let selected=points.find(o=>o.id===run.course?.id)||points.find(o=>isWorld(o)&&dist(o)<o.r+40)||sector
  let cx=0,cy=0,span=2400,bg,pending=false,hits=[]
  const meters=()=>min(c.width,c.height)/span
  const project=o=>[round(c.width/2+(o.x-cx)*meters()),round(c.height/2+(o.y-cy)*meters())]
  function local(o){
    // Bloomreach's orbit extends far to the east of the central starport.
    // Keep the landing approach and the old survey worlds in the same frame.
    const core=o===p?sector.index===0:o.sector===0
    cx=o.x+(o.id==='port'?300:0)
    cy=o.y
    span=core?2350:3000
    refresh()
  }
  function fit(){
    selector.value=''
    const x=max(...sectors.map(o=>abs(o.x))),y=max(...sectors.map(o=>abs(o.y)))
    cx=cy=0
    span=clamp(max(1.2*y,1.2*x*c.height/c.width)*2,2600,56000)
    refresh()
  }
  function zoom(factor,x=c.width/2,y=c.height/2){
    const before=meters()
    span=clamp(span/factor,340,56000)
    cx=clamp(cx+(x-c.width/2)*(1/before-1/meters()),-extent,extent)
    cy=clamp(cy+(y-c.height/2)*(1/before-1/meters()),-extent,extent)
    refresh()
  }
  function filterBy(value){
    filters.value=value
    if(value==='trade'){
      const best=planets.slice().sort((a,b)=>score(b)-score(a))[0]
      if(score(best))focus(best)
    }
    for(const toggle of legend.children)toggle.setAttribute('aria-pressed',String(toggle.dataset.filter===value))
    if(!matches(selected,value,access)){
      const next=points.find(o=>matches(o,value,access)&&sectors[o.sector]?.id===selector.value)||
        points.find(o=>matches(o,value,access))
      if(next)focus(next)
    }
    rows();inspect(selected);refresh()
  }
  function rows(){
    const prior=selector.value,near=sectors.find(o=>o.id===prior)
    list.classList.toggle('tradeRoutes',filters.value==='trade')
    const seen=new Set()
    const entries=points.filter(o=>{
      if(!matches(o,filters.value,access))return false
      if(o.kind!=='rock'||filters.value!=='all')return true
      // Keep quick routes to the closest seam of each ore. The mining
      // filter expands the full list, without depleted nodes.
      if(seen.has(o.name))return false
      seen.add(o.name);return true
    })
    if(near)entries.sort((a,b)=>Number(b.sector===near.index)-Number(a.sector===near.index))
    if(filters.value==='trade')entries.sort((a,b)=>score(b)-score(a))
    else if(quest)entries.sort((a,b)=>Number(b===quest)-Number(a===quest))
    count.textContent=String(entries.length)
    const fragment=document.createDocumentFragment()
    if(!entries.length)fragment.append(node('div','chartEmpty',filters.value==='locked'?'Every planet is unlocked.':'No matching destinations.'))
    for(const o of entries){
      const row=node('div','chartEntry')
      const gate=access.get(o)
      const inspect=button('Focus '+o.name+(gate?' · '+status(gate.open):''),'',()=>focus(o),'chartFocus')
      inspect.setAttribute('aria-pressed',String(selected.id===o.id))
      inspect.dataset.focus=o.id
      const copy=node('span','chartLabel')
      copy.append(node('span','',(quest===o?'★ ':'')+o.name))
      if(gate){
        row.dataset.access=gate.open?'unlocked':'locked'
        const badge=node('span','chartAccess',status(gate.open))
        badge.prepend(seal(gate.open));copy.append(badge)
      }
      if(filters.value==='trade'){
        const {item,demand,price,carried}=routes.get(o)
        copy.append(node('small',carried?'chartOrder':'',item.name+' · '+(demand?price+' each':'Filled')))
      }else copy.append(node('small',quest===o?'chartOrder':'',(quest===o?'Quest · ':'')+info(o)+' · '+number(dist(o))+' px'))
      inspect.append(thumb(o),copy)
      const locked=gate&&!gate.open
      const go=button('Fly to '+o.name+(locked?' · Orbit only':''),'',()=>course(o.id),'chartLaunch')
      if(locked)go.textContent='Orbit'
      else go.append(bearing())
      go.dataset.destination=o.id
      row.append(inspect,go);fragment.append(row)
    }
    list.replaceChildren(fragment)
    list.scrollTop=0
  }
  function inspect(o){
    const data=node('div','chartData')
    const gate=access.get(o)
    const title=node('strong','',o.name+(gate?.current?' · Home':''))
    const cost=run.estimate(o)
    const detail=node('span','',number(dist(o))+' px · ~'+cost+'% fuel')
    if(cost>p.fuel)detail.classList.add('chartShort')
    const notes=node('small','',info(o))
    const go=button('Set course for '+o.name,'Set course',()=>course(o.id),'action primary')
    data.append(title,detail,notes)
    const actions=node('div','chartActions')
    actions.append(go)
    if(gate){
      data.dataset.access=gate.open?'unlocked':'locked'
      const badge=node('span','chartAccess',status(gate.open))
      badge.prepend(seal(gate.open));title.append(badge)
      notes.textContent=[gate.theme,gate.hazard].filter(Boolean).join(' · ')
      if(o.kind==='planet'){
        const site=run.planetInfo(o),survey=p.planets[o.index].survey
        const scanned=(survey&1)+((survey>>1)&1)+((survey>>2)&1)
        detail.textContent+=' · '+site.gravity+' g · '+scanned+'/3'
        if(gate.open)notes.textContent+=' · '+site.signal
        notes.title=site.description
      }
      const label=gate.open?'Fly to orbit':'Orbit only'
      if(filters.value==='trade'){
        const {home,item,price,demand}=routes.get(o)
        detail.textContent='Sells '+home.name+' · '+home.base+' crowns · ~'+cost+'% fuel'
        notes.textContent=demand?'Buys '+demand+' '+item.name+' · '+price+' each':'Orders filled today'
      }
      go.textContent=label;go.title=label+' · '+o.name;go.setAttribute('aria-label',go.title)
      if(!gate.open){
        data.append(node('small','chartReason',gate.reason))
        go.classList.remove('primary')
        if(gate.gear==='mask')actions.append(button('Open ship kit','Kit',()=>{
          kitFocus.set(run,{id:o.id,clock:p.clock})
          kit(o.id)
        },'action primary'))
      }else if(o.kind==='realm'&&!gate.current){
        actions.append(button('Warp to '+o.name,'Warp',()=>warp(o.index),'action chartWarp'))
      }
    }else if(o.kind==='port')notes.textContent=info(o)+' · Refuel & repair'
    route.replaceChildren(thumb(o),data,actions)
  }
  function focus(o,changeSector=false){
    selected=o
    const [x,y]=project(o)
    if(changeSector||span>5000||x<40||x>c.width-40||y<40||y>c.height-40)local(o)
    if(sectors[o.sector])selector.value=sectors[o.sector].id
    if(changeSector)rows()
    else for(const cell of list.querySelectorAll('[data-focus]'))cell.setAttribute('aria-pressed',String(cell.dataset.focus===o.id))
    inspect(o);refresh()
  }
  function refresh(){
    if(pending)return
    pending=true
    requestAnimationFrame(()=>{
      pending=false
      if(!c.isConnected)return
      if(c.width!==c.clientWidth||c.height!==c.clientHeight){
        c.width=max(1,c.clientWidth);c.height=max(1,c.clientHeight)
        bg=deepSky(c.width,c.height,s.seed)
      }
      if(!bg)bg=deepSky(c.width,c.height,s.seed)
      g.imageSmoothingEnabled=false
      g.drawImage(bg,0,0,c.width,c.height)
      hits=paint(g,{p,points,sectors,selected,craft,project,span,sprite,filter:filters.value,player,access,seals})
      const units=10**floor(Math.log10(115/meters()))
      const tick=units*([5,2,1].find(n=>units*n*meters()<115)||1)
      scale.style.width=round(tick*meters())+'px'
      scale.textContent=number(tick)+' px'
      overview.setAttribute('aria-pressed',String(span>5000))
    })
  }
  function pick(x,y){
    const hit=hits.find(hit=>x>=hit.x&&x<hit.x+hit.w&&y>=hit.y&&y<hit.y+hit.h)
    if(!hit)return
    focus(hit.o,span>5000)
  }
  chartInput(c,zoom,pick,(dx,dy)=>{
    cx=clamp(cx-dx/meters(),-extent,extent)
    cy=clamp(cy-dy/meters(),-extent,extent)
    refresh()
  },()=>local(p))
  const previous=kitFocus.get(run)
  kitFocus.delete(run)
  const returning=previous?.clock===p.clock&&planets.find(o=>o.id===previous.id)
  if(returning)focus(returning,true)
  else{
    selector.value=sector.id
    const near=abs(sector.y-p.y)<960&&abs(sector.x-p.x)<1800
    local(near?sector:p)
    rows();inspect(selected)
  }
  const observer=new ResizeObserver(()=>{
    if(!c.isConnected){observer.disconnect();return}
    refresh()
  })
  observer.observe(c)
}

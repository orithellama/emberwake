import {W,H,hash,random} from './world.js'
import {riverDepth} from './art/continents.js'
import {paintSeafloor,skiffSprite} from './art/ocean.js'
import {dissolve} from './art/transition.js'
export {skiffSprite}

const {round,max,min,hypot,floor,cos,sin}=Math
const clamp=(n,a,b)=>max(a,min(b,n))
const kit=s=>s.space?.kit||{}
export const canSail=({s},block)=>block==='water'&&!s.inside&&(s.frontier===0||s.frontier===14)&&kit(s).skiff!==false
export const afloat=g=>canSail(g,'water')&&g.ground==='water'
const canDive=(g,mode)=>afloat(g)&&riverDepth(g.zone,g.s.x,g.s.y)===2&&
  (mode==='dive'||mode==='sub')&&kit(g.s).dive===true&&kit(g.s)[mode]===true

export function skiffMenu(game,fish){
  if(!afloat(game))return
  const s=game.s,deep=riverDepth(game.zone,s.x,s.y)===2
  const actions=[]
  const copy=[deep?'There are city lights below the keel. Your skiff will tow you back when you surface.':'Sail past the pale shallows into dark blue water to dive.']
  for(const [mode,label,task] of [['dive','Diving suit','Swim into flooded archives.'],['sub','Submarine','Drill deep mineral seams.']]){
    if(!kit(s)[mode])copy.push(label+' locked · Buy in orbit from Ship → Kit.')
    else if(deep){
      actions.push([label,()=>{if(canDive(game,mode))game.emit('dive',mode)}])
      copy.push(label+' · '+task)
    }
  }
  actions.push(['Fishing',fish],['Keep sailing',()=>{}])
  game.dialog('Reef skiff',copy.join('\n\n'),actions)
}

// The undersea world and the surface share an origin. Every sector contains
// an independent sea city, a reserve of air and a two-part recovery job.
const roots=['Manta','Clamshell','Nacre','Nautilus','Arca','Pearl','Coral','Siren','Brine','Lucent','Orca','Gull']
const ends=['Watch','Bay','Gardens','Reef','Gate','Haven','Sound','Reach']
export function seabed(seed,i,j){
  const key=i+','+j
  const rng=random(hash(seed,1601,i,j))
  const name=roots[floor(rng()*roots.length)]+' '+ends[floor(rng()*ends.length)]
  const cx=i*W,cy=j*H
  const dx=round(rng()*64-32),dy=round(rng()*40-20)
  const flip=i||j?rng()>.5?1:-1:1
  const south=i||j?rng()>.5?1:-1:1
  const point=(kind,label,x,y)=>({kind,key,name,label,x:cx+x*flip,y:cy+y*south})
  const sites=[
    point('city',name,dx,116+dy),
    point('air','Oxygen garden',dx+99+round(rng()*35),126+dy),
    point('archive','Flooded archive',dx-104-round(rng()*71),47+dy+round(rng()*51)),
    point('seam','Abyssal seam',dx+108+round(rng()*74),-61+dy-round(rng()*60))
  ]
  const hazard=point('eel','Voltaic eel',dx-60,-55+dy)
  hazard.phase=rng()*6.28
  return {i,j,key,name,sites,hazard,seed:hash(seed,i,j,624)}
}

const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
export class Dive{
  constructor(game,mode){
    this.game=game
    this.s=game.s
    this.sub=mode==='sub'
    this.night=this.s.frontier===14
    this.x=this.s.i*W+this.s.x
    this.y=this.s.j*H+this.s.y
    this.dir=1
    this.cache=new Map()
    this.clock=0;this.air=100;this.hit=0;this.pulse=-10
    this.until=0
    const records=this.s.ocean
    if(!records||typeof records!=='object'||Array.isArray(records))this.s.ocean={}
    this.city=this.nearest
    this.note(this.sub?'Drill the seam · Avoid electric eels':'Find the archive · Visit gardens for air')
  }
  sector(i,j){
    const key=i+','+j
    if(!this.cache.has(key)){
      if(this.cache.size>30)this.cache.delete(this.cache.keys().next().value)
      this.cache.set(key,seabed(this.s.seed,i,j))
    }
    return this.cache.get(key)
  }
  get nearest(){return this.sector(round(this.x/W),round(this.y/H))}
  get cells(){
    const near=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)near.push(this.sector(round(this.x/W)+i,round(this.y/H)+j))
    return near
  }
  get nearby(){return this.cells.flatMap(c=>c.sites).find(o=>dist(this,o)<36)}
  get guide(){
    const c=this.city,record=this.progress(c)
    const kind=this.air<23?'air':this.sub&&!(record&2)?'seam':!this.sub&&!(record&1)?'archive':'city'
    return c.sites.find(o=>o.kind===kind)
  }
  progress({key}){return this.s.ocean[key]&7}
  note(message){
    this.notice=message
    this.until=this.clock+2.6
  }
  eel(cell){
    const {x,y,phase}=cell.hazard,t=this.clock*.95+phase
    return {x:x+cos(t)*113,y:y+sin(t*2)*72,facing:sin(t)>0?-1:1}
  }
  sonar(){
    if(this.clock-this.pulse<5)return false
    this.pulse=this.clock
    for(const c of this.cells)if(dist(this,this.eel(c))<116)c.stunned=this.clock+3
    this.game.sound('warp')
    return true
  }
  tick(dt,x,y){
    this.clock+=dt
    this.hit=max(0,this.hit-dt)
    const m=hypot(x,y)
    this.moving=m>.01
    if(this.moving){
      const speed=(this.sub?145:76)*dt/max(1,m)
      this.x+=x*speed;this.y+=y*speed
      if(x)this.dir=Math.sign(x)
    }
    this.city=this.nearest
    this.air=max(0,this.air-dt*(this.sub?.51:1.32)*(this.night?1.32:1))
    if(!this.hit&&!(this.city.stunned>this.clock)&&dist(this,this.eel(this.city))<23){
      this.air=max(0,this.air-(this.sub?9:23))
      this.hit=2.5
      this.game.sound('hurt')
      this.note('Eel shock · Use sonar to stun it')
    }
  }
  use(){
    const o=this.nearby
    if(!o)return
    const g=this.game,record=this.progress(o)
    if(o.kind==='air'){
      this.air=100
      g.sound('heal')
      return this.note('Oxygen restored')
    }
    if(o.kind==='archive'&&this.sub)return this.note('Hatch too narrow · Bring a diving suit')
    if(o.kind==='seam'&&!this.sub)return this.note('High pressure · Bring a submarine')
    const flag={archive:1,seam:2,city:4}[o.kind]
    if(record&flag)return this.note(o.kind==='city'?'City restored · Find another settlement':'Already recovered')
    if(o.kind==='city'&&(record&3)!==3){
      const need=['archive seal','seam crystal'].filter((_,i)=>!(record&1<<i))
      return this.note('Restore '+o.name+' · Missing '+need.join(' and '))
    }
    this.s.ocean[o.key]=record|flag
    if(o.kind==='city'){
      g.gain('coin',26)
      g.gain('crystal',1)
      g.train('engineering',28)
      g.sound('level')
      this.note(o.name+' restored · 26 crowns + 1 aether')
    }else if(o.kind==='archive'){
      g.train('archaeology',18)
      g.sound('loot')
      this.note('Archive seal recovered · '+o.name)
    }else{
      g.gain('ore',2)
      g.train('mining',18)
      g.sound('mine')
      this.note('Seam crystal recovered · 2 star ore')
    }
    g.emit('save')
  }
}

export function dive(game,mode,done){
  if(!canDive(game,mode))return done()
  const run=new Dive(game,mode)
  const node=(tag,cls,label='')=>{
    const n=document.createElement(tag)
    n.className=cls;n.textContent=label
    return n
  }
  const world=document.querySelector('#world')
  const root=node('section','voyage underwater')
  root.setAttribute('role','dialog')
  root.setAttribute('aria-label',run.sub?'Submarine':'Diving suit')
  root.tabIndex=-1
  const canvas=node('canvas','voyageScene'),g=canvas.getContext('2d')
  const bar=node('div','voyageBar'),vitals=node('div','voyageVitals'),city=node('div','voyageTitle')
  const commands=node('div','voyageCommands'),ping=node('button','action','Sonar'),back=node('button','action','Surface')
  const use=node('button','action primary voyageUse'),notice=node('div','voyageMsg')
  const hints=node('div','voyageHelp','WASD · Move     E · Use     Space · Sonar     Esc · Surface')
  const pad=node('div','flight-pad'),stick=node('div','flight-stick')
  stick.append(node('span',''));pad.append(stick)
  commands.append(ping,back)
  bar.append(vitals,city,commands)
  root.append(canvas,bar,pad,use,notice,hints)
  const dimmed=[...world.children].filter(o=>!o.inert)
  dimmed.forEach(o=>o.inert=true)
  world.append(root)
  root.focus({preventScroll:true})
  const keys=new Set(),events=new AbortController()
  const on=(target,type,fn)=>target.addEventListener(type,fn,{capture:true,signal:events.signal})
  let last=performance.now(),frame,goal,finger,dx=0,dy=0,finished=false
  function resize(){
    const ratio=canvas.clientWidth/max(1,canvas.clientHeight)
    canvas.height=round(clamp(475/ratio,246,400))
    canvas.width=round(canvas.height*ratio)
    g.imageSmoothingEnabled=false
  }
  function finish(){
    if(finished)return
    finished=true
    dissolve(canvas)
    events.abort()
    cancelAnimationFrame(frame)
    root.remove()
    dimmed.forEach(o=>o.inert=false)
    done()
    if(run.air<=0)game.emit('toast','Out of air · Towed back to the skiff')
  }
  function reset(){
    goal=null;dx=dy=0;keys.clear();finger=null
    stick.firstChild.style.transform=''
  }
  const delta=(e,element)=>{
    const b=element.getBoundingClientRect()
    const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
    return matchMedia('(orientation:portrait) and (pointer:coarse)').matches?[y,-x]:[x,y]
  }
  on(window,'resize',resize)
  on(window,'blur',event=>{if(event.target===window)reset()})
  on(document,'visibilitychange',()=>{last=performance.now();reset()})
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    e.stopPropagation()
    if(e.key==='Tab'||e.key==='Enter')return
    e.preventDefault()
    if(e.repeat)return
    const key=e.key.toLowerCase()
    if(key==='escape')return finish()
    if(key==='e')return run.use()
    if(key===' ')return run.sonar()
    keys.add(key)
  })
  on(window,'keyup',e=>{e.stopPropagation();keys.delete(e.key.toLowerCase())})
  canvas.onpointerdown=e=>{
    const [x,y]=delta(e,canvas)
    const dest={x:run.x+x*canvas.width/canvas.clientWidth,y:run.y+y*canvas.height/canvas.clientHeight-canvas.height*.04}
    const site=run.cells.flatMap(c=>c.sites).find(o=>dist(dest,{x:o.x,y:o.y-12})<(o.kind==='city'?35:20))
    goal=site||dest
  }
  stick.onpointerdown=e=>{
    finger=e.pointerId
    stick.setPointerCapture(finger)
    stick.onpointermove(e)
  }
  stick.onpointermove=e=>{
    if(e.pointerId!==finger)return
    const [x,y]=delta(e,stick),m=max(hypot(x,y),stick.clientWidth*.31)
    dx=x/m;dy=y/m
    stick.firstChild.style.transform='translate('+dx*22+'px,'+dy*22+'px)'
  }
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=reset
  back.onclick=finish
  use.onclick=()=>run.use()
  ping.onclick=()=>run.sonar()
  const press=(k,j)=>Number(keys.has(k)||keys.has(j))
  function tick(now){
    const dt=document.hidden?0:clamp((now-last)/1000,0,.06)
    last=now
    let x=dx+press('d','arrowright')-press('a','arrowleft'),y=dy+press('s','arrowdown')-press('w','arrowup')
    if(x||y)goal=null
    if(goal){
      if(dist(run,goal)<(goal.kind?26:max(3,dt*150))){
        if(goal.kind)run.use()
        goal=null
      }else{x=goal.x-run.x;y=goal.y-run.y}
    }
    run.tick(dt,x,y)
    if(!run.air)return finish()
    const o=run.nearby,remaining=Math.ceil(5-(run.clock-run.pulse))
    const update=(node,name)=>{if(node.textContent!==name)node.textContent=name}
    update(vitals,(run.sub?'Sub':'Diver')+' · Air '+Math.ceil(run.air)+'%')
    const flags=run.progress(run.city)
    update(city,run.city.name+' · '+(flags&4?'Restored':(flags&1)+(flags>>1&1)+'/2'))
    ping.disabled=remaining>0
    update(ping,remaining>0?remaining+'s':'Sonar')
    use.hidden=!o
    if(o)update(use,({air:'Refill oxygen',city:'Visit '+o.name,archive:'Search archive',seam:'Drill seam'})[o.kind])
    notice.hidden=run.clock>run.until
    if(!notice.hidden)update(notice,run.notice)
    paintSeafloor(g,run,goal)
    frame=requestAnimationFrame(tick)
  }
  resize()
  tick(last)
}

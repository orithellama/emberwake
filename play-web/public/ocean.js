import {planetBounds,coastAt} from './planet-bounds.js'
import {gameKey} from './game-keys.js'
import {seaSite} from './encounter-land.js'
import {localIngredient,recordHarvest} from './harvests.js'
import {harvestMinutes} from './regrowth.js'
import {W,H,hash,random} from './world.js'
import {riverDepth} from './art/continents.js'
import {paintSeafloor,skiffSprite,siteArt} from './art/ocean.js'
import {dissolve} from './art/transition.js'
export {skiffSprite}

const {round,max,min,hypot,floor,cos,sin,abs}=Math
const clamp=(n,a,b)=>max(a,min(b,n))
const kit=s=>s.space?.kit||{}
const fitted=(s,mode)=>kit(s)[mode]===true||mode==='dive'&&kit(s).sub===true
const openSea=s=>s.frontier===0||s.frontier===14
export const canSail=({s,zone},block,cell=zone)=>block==='water'&&!s.inside&&(openSea(s)||seaSite(cell)||cell?.continent&&coastAt(cell)<850)&&kit(s).skiff!==false
export const afloat=g=>canSail(g,'water')&&g.ground==='water'
const canDive=(g,mode)=>openSea(g.s)&&afloat(g)&&riverDepth(g.zone,g.s.x,g.s.y)===2&&
  (mode==='dive'||mode==='sub')&&fitted(g.s,mode)

export function skiffMenu(game,fish){
  if(!afloat(game))return
  const s=game.s,deep=riverDepth(game.zone,s.x,s.y)===2
  if(!openSea(s))return game.dialog('Coastal skiff',seaSite(game.zone)?
    'The village lies west and the island east. Sail onto either beach to step ashore. Diving equipment needs an open-ocean planet.':
    'Sail onto a beach to step ashore. Open Map → Planet to find the islands. Diving equipment needs an open-ocean planet.',
    [['Fishing',fish],['Keep sailing',()=>{}]])
  const actions=[]
  const copy=[deep?'There are city lights below the keel. Your skiff will tow you back when you surface.':'Sail past the pale shallows into dark blue water to dive.']
  for(const [mode,label,task] of [['dive','Diving suit','Swim into archives and wrecks.'],['sub','Submarine','Drill seams. Leave the hatch in your built-in suit.']]){
    if(!fitted(s,mode))copy.push(label+' locked · Buy in orbit from Ship → Kit.')
    else if(deep){
      actions.push([label,()=>{if(canDive(game,mode))game.emit('dive',mode)}])
      copy.push(label+' · '+task)
    }
  }
  actions.push(['Fishing',fish],['Keep sailing',()=>{}])
  game.dialog('Reef skiff',copy.join('\n\n'),actions)
}

// The undersea world and the surface share an origin. Every sector contains
// an independent city, air garden, restoration, salvage and escort sites.
const roots=['Manta','Clamshell','Nacre','Nautilus','Arca','Pearl','Coral','Siren','Brine','Lucent','Orca','Gull']
const ends=['Watch','Bay','Gardens','Reef','Gate','Haven','Sound','Reach']
const flags={archive:1,seam:2,city:4,wreck:8,vault:16,rescue:32,home:32}
const titles={archive:'Search archive',air:'Refill oxygen',wreck:'Enter wreck',vault:'Open vault'}
const seamKey=site=>'ocean:'+site.key
export function seabed(seed,i,j,night=(seed>>>24)===0xde){
  const key=i+','+j
  const rng=random(hash(seed,1601,i,j))
  const prefix=night?['Umbra','Ink','Phantom','Twilight','Quiet','Ash','Veil','Lunar','Onyx','Mirror','Echo','Storm']:roots
  const name=prefix[floor(rng()*prefix.length)]+' '+ends[floor(rng()*ends.length)]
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
  // Preserve the old landmarks and eel patrol. Spread the new ones apart
  // by choosing the widest of several gaps, even at sector boundaries.
  const extras=[['wreck',night?'Ghost frigate':'Lost mailship'],['vault',night?'Prism vault':'Pearl vault'],
    ['rescue',night?'Tidal dynamo':'Tangled hatchling'],['home',night?'Dark lighthouse':'Turtle nursery']]
  for(const [kind,label] of extras){
    let best,score=-Infinity
    for(let k=0;k<32;k++){
      const p=point(kind,label,round(rng()*430-215),round(rng()*314-157))
      let gap=Infinity
      for(const o of sites)gap=min(gap,dist(p,o)-(o.kind==='city'?23:0))
      if(kind==='home')gap=min(gap,dist(p,sites[6])*.4)
      if(abs(p.x-cx)<58&&p.y>cy+42)gap-=120
      if(gap>score){best=p;score=gap}
    }
    sites.push(best)
  }
  return {i,j,key,name,sites,hazard,seed:hash(seed,i,j,624)}
}

const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
export class Dive{
  constructor(game,mode){
    this.game=game
    this.s=game.s
    this.half=planetBounds(this.s.seed,this.s.r,this.s.frontier).half
    this.sub=mode==='sub'
    this.parked=null;this.suitAir=100
    this.job=null;this.paused=false
    this.night=this.s.frontier===14
    this.ore=localIngredient(this.s,'ore')
    this.seamDelay=60*harvestMinutes('ore',this.ore)
    this.x=this.s.i*W+this.s.x
    this.y=this.s.j*H+this.s.y
    this.dir=1
    this.cache=new Map()
    this.clock=0;this.air=100;this.hit=0;this.pulse=-10
    this.until=0
    const records=this.s.ocean
    if(!records||typeof records!=='object'||Array.isArray(records))this.s.ocean={}
    this.city=this.nearest
    this.note(this.sub?'Suit aboard · Leave sub to swim':'Chart your course · Refill at oxygen gardens')
  }
  sector(i,j){
    const key=i+','+j
    if(!this.cache.has(key)){
      if(this.cache.size>30)this.cache.delete(this.cache.keys().next().value)
      const area=seabed(this.s.seed,i,j,this.night)
      const seam=this.s.changes[seamKey(area)]
      if(seam?.returnAt>this.s.huntTime+this.seamDelay)seam.returnAt=this.s.huntTime+this.seamDelay
      this.cache.set(key,area)
    }
    return this.cache.get(key)
  }
  get nearest(){return this.sector(round(this.x/W),round(this.y/H))}
  get cells(){
    const near=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)near.push(this.sector(round(this.x/W)+i,round(this.y/H)+j))
    return near
  }
  revealed(o){return o.kind!=='vault'||this.progress(o)&16||this.scanned===o.key}
  get nearby(){
    // All interaction ranges fit within their district's boundary.
    let nearest,distance=36
    for(const site of this.city.sites){
      const d=dist(this,site)
      if(d<distance&&this.revealed(site)){nearest=site;distance=d}
    }
    return nearest
  }
  get canBoard(){return this.parked&&dist(this,this.parked)<45}
  limit(){
    this.x=clamp(this.x,-this.half,this.half-1)
    this.y=clamp(this.y,-this.half,this.half-1)
  }
  hatch(){
    if(this.sub){
      this.parked={x:this.x,y:this.y,dir:this.dir,air:this.air,kind:'sub',label:'Parked sub'}
      // Emerge alongside the hull. At a hatch, swim toward the doorway so
      // the site remains in reach and cycling modes never moves the sub.
      const site=this.nearby,d=site&&dist(site,this)
      if(d){
        this.x+=(site.x-this.x)*35/d;this.y+=(site.y-this.y)*35/d
      }else this.x+=this.dir*(site?35:42)
      this.limit()
      this.city=this.nearest
      this.sub=false;this.air=this.suitAir
      this.note('Diving suit · Return to the hatch to board')
    }else if(this.canBoard){
      this.suitAir=this.air;this.air=this.parked.air
      this.x=this.parked.x;this.y=this.parked.y;this.dir=this.parked.dir
      this.city=this.nearest
      this.sub=true;this.parked=null
      this.note('Aboard · Cabin air online')
    }else return false
    this.game.sound('hatch')
    return true
  }
  action(o){
    if(o.kind==='seam'){
      const t=this.seamWait(o)
      return t?'Refills in '+floor(t/60)+':'+String(t%60).padStart(2,'0'):'Drill '+this.game.itemName(this.ore)
    }
    if(o.kind==='rescue')return this.night?'Charge the lamp':'Free turtle'
    if(o.kind==='home')return this.night?'Light the beacon':'Release turtle'
    if(o.kind==='city')return 'Visit '+o.name
    return titles[o.kind]
  }
  get guide(){
    const c=this.city,record=this.progress(c)
    if(this.air<23)return c.sites[1]
    if(this.job)return this.job.goal
    if(!(record&1)&&(!this.sub||record&2))return c.sites[2]
    if(!(record&2)&&this.sub)return c.sites[3]
    if(!(record&2)&&this.parked)return this.parked
    const kind=(record&3)===3&&!(record&4)?'city':!(record&8)?'wreck':!(record&16)?'vault':!(record&32)?'rescue':'city'
    return c.sites.find(o=>o.kind===kind)
  }
  progress({key}){return this.s.ocean[key]&63}
  // City progression keeps the first drill forever. Only the seam itself
  // has a cooldown, stored with this planet's other depleted nodes.
  seamWait(o){
    const due=this.s.changes[seamKey(o)]?.returnAt
    return Number.isFinite(due)?max(0,Math.ceil(due-this.s.huntTime)):0
  }
  complete(o){return o.kind==='seam'?this.seamWait(o)>0:!!(this.progress(o)&flags[o.kind])}
  note(message){
    this.notice=message
    this.until=this.clock+2.6
  }
  eel(cell){
    const {x,y,phase}=cell.hazard,t=this.clock*.95+phase
    return {x:x+cos(t)*113,y:y+sin(t*2)*72,facing:sin(t)>0?-1:1}
  }
  predator(cell){
    const t=this.clock*(this.night?.64:.37)+cell.hazard.phase
    return {x:cell.i*W+cos(t)*172,y:cell.j*H+sin(t)*111,facing:sin(t)>0?-1:1}
  }
  sonar(){
    if(this.clock-this.pulse<5)return false
    this.pulse=this.clock
    for(const c of this.cells){
      if(dist(this,this.eel(c))<116)c.stunned=this.clock+3
      if(dist(this,this.predator(c))<116){
        c.sleep=this.clock+3
        c.target=null
      }
      if(this.progress(c)&8&&!this.complete(c.sites[5])&&dist(this,c.sites[5])<=116){
        this.scanned=c.key
        this.note('Signal locked · Open the vault')
      }
    }
    this.game.sound('sonar')
    return true
  }
  tick(dt,x,y){
    this.clock+=dt
    // Surface simulation is suspended during a dive.
    this.s.huntTime+=dt
    this.hit=max(0,this.hit-dt)
    const m=hypot(x,y)
    this.moving=m>.01
    if(this.moving){
      const speed=(this.sub?145:76)*dt/max(1,m)
      this.x+=x*speed;this.y+=y*speed
      this.limit()
      if(x)this.dir=Math.sign(x)
    }
    this.city=this.nearest
    this.air=max(0,this.air-dt*(this.sub?.51:1.32)*(this.night?1.32:1))
    if(this.job){
      if(this.night){
        if(this.clock>this.job.end){this.job=null;this.note('Lamp faded · Recharge at the dynamo')}
      }else{
        const p=this.job,d=dist(this,p),q=min(1,max(0,d-22)*dt*5/max(1,d))
        p.x+=(this.x-p.x)*q;p.y+=(this.y-p.y)*q
      }
    }
    const c=this.city,e=this.predator(c)
    if(!this.hit&&!(c.stunned>this.clock)&&dist(this,this.eel(c))<23)
      this.shock('Eel shock',23)
    // A visible warning locks onto the old position. Move out of the
    // ring or interrupt the discharge with a close sonar pulse.
    if(c.target){
      const a=c.target
      if(this.clock>=a.end){
        if(this.clock-a.end<.3&&!this.hit&&dist(this,a)<a.r)this.shock(this.night?'Ink blast':'Jelly sting',this.night?29:18)
        c.target=null
      }
    }else if(!(c.sleep>this.clock)&&!(c.ready>this.clock)&&dist(this,e)<(this.night?93:68)){
      c.target={x:this.x,y:this.y,r:this.night?35:27,end:this.clock+1.15}
      c.ready=this.clock+4.5
    }
  }
  shock(name,loss){
    this.air=max(0,this.air-(this.sub?round(loss*.4):loss))
    this.hit=2.5
    this.game.sound('hurt')
    this.note(name+' · Sonar stuns predators')
  }
  use(){
    const o=this.nearby
    if(!o)return
    const g=this.game,record=this.progress(o)
    if(o.kind==='air'){
      this.air=100
      if(this.sub)this.suitAir=100
      g.sound('heal')
      return this.note('Oxygen restored')
    }
    if((o.kind==='archive'||o.kind==='wreck')&&this.sub)return this.note('Narrow hatch · Leave sub to swim inside')
    if(o.kind==='seam'&&!this.sub)return this.note('High pressure · Bring a submarine')
    const flag=flags[o.kind]
    if(this.complete(o)){
      if(o.kind==='seam')return this.note(this.action(o))
      return this.note(o.kind==='city'?'City restored · Find another settlement':'Already completed')
    }
    if(o.kind==='city'&&(record&3)!==3){
      const need=['archive seal','seam crystal'].filter((_,i)=>!(record&1<<i))
      return this.note('Restore '+o.name+' · Missing '+need.join(' and '))
    }
    if(o.kind==='rescue'){
      if(!this.night&&this.sub)return this.note('Leave sub to cut the net')
      const goal=this.city.sites.find(a=>a.kind==='home')
      this.job={x:o.x,y:o.y,key:o.key,goal,end:this.clock+14}
      g.sound('reef')
      return this.note(this.night?'Lamp charged · Light the lighthouse in 14s':'Swim with the turtle to the nursery')
    }
    if(o.kind==='home'){
      if(this.job?.key!==o.key)return this.note(this.night?'Collect a charge from the tidal dynamo':'Free the turtle caught in the net')
      if(!this.night&&(this.sub||dist(this.job,o)>61))return this.note('Swim the turtle to the nursery')
      this.job=null
      g.gain(this.night?'abysspearl':'reefpearl',1)
      g.train(this.night?'engineering':'fishing',24)
      g.sound('level')
      this.note(this.night?'Beacon lit · 1 abyss pearl':'Turtle safe · 1 reef pearl')
    }else if(o.kind==='wreck'){
      g.train('archaeology',12);g.sound('reef')
      this.note('Vault chart found · Follow it and ping sonar')
    }else if(o.kind==='vault'){
      if(!(record&8)||this.scanned!==o.key)return
      g.gain('coin',14);g.gain('crystal',1);g.train('archaeology',28);g.sound('reef')
      this.note('Vault opened · 14 crowns + 1 aether')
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
    }else if(o.kind==='seam'){
      this.s.changes[seamKey(o)]={returnAt:this.s.huntTime+this.seamDelay}
      g.gain(this.ore,1)
      recordHarvest(this.s,this.ore)
      g.train('mining',18)
      g.sound('mine')
      this.note((record&flag?'':'Seam crystal recovered · ')+'+1 '+g.itemName(this.ore))
    }
    g.emit('save')
  }
}

export function dive(game,mode,done){
  if(!canDive(game,mode))return done()
  const run=new Dive(game,mode)
  game.diving=run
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
  const tank=node('div','diveTank'),level=node('span','')
  tank.append(vitals,level)
  const commands=node('div','voyageCommands'),ping=node('button','action','Sonar'),back=node('button','action','Surface')
  const chart=node('button','action','Chart'),hatch=node('button','action')
  hatch.hidden=!run.sub
  const use=node('button','action primary voyageUse'),notice=node('div','voyageMsg')
  const hints=node('div','voyageHelp','WASD · Move    E · Use    Space · Sonar    M · Chart    '+(run.sub?'Q · Hatch    ':'')+'Esc · Surface')
  const pad=node('div','flight-pad'),stick=node('div','flight-stick')
  stick.append(node('span',''));pad.append(stick)
  commands.append(hatch,chart,ping,back)
  bar.append(tank,city,commands)
  root.append(canvas,bar,pad,use,notice,hints)
  const dimmed=[...world.children].filter(o=>!o.inert)
  dimmed.forEach(o=>o.inert=true)
  world.append(root)
  root.focus({preventScroll:true})
  const keys=new Set(),events=new AbortController()
  const on=(target,type,fn)=>target.addEventListener(type,fn,{capture:true,signal:events.signal})
  let last=performance.now(),frame,goal,finger,dx=0,dy=0,finished=false
  const shade=node('div','voyageShade')
  function toggleHatch(){
    reset()
    if(!run.hatch())goal=run.parked
    root.setAttribute('aria-label',run.sub?'Submarine':'Diving suit')
  }
  function toggleChart(){
    if(run.paused){
      shade.remove()
      for(const n of root.children)n.inert=false
      run.paused=false
      root.focus({preventScroll:true})
      return
    }
    reset()
    run.paused=true
    for(const n of root.children)n.inert=true
    const panel=node('section','frame voyagePanel'),head=node('div','voyageHead',run.city.name)
    const close=node('button','action','Resume'),body=node('div','voyageBody'),grid=node('div','voyageRoutes')
    close.onclick=toggleChart
    head.append(close)
    const legend=run.night?'Night Reef':'Coral Sea'
    body.append(node('div','voyageInfo',legend+' · Dive paused · Choose a destination'),grid)
    const hints={
      city:'Restore with seal + crystal',air:'Refill air tanks',archive:'Suit · Recover seal',seam:'Sub · 1 '+game.itemName(run.ore),
      wreck:'Suit · Recover vault chart',vault:run.revealed(run.city.sites[5])?'Claim treasure':'Ping sonar nearby',
      rescue:run.night?'Charge a lamp':'Suit · Cut the net',home:run.night?'Carry light here in 14s':'Guide the hatchling here'
    }
    for(const site of run.city.sites){
      const done=run.complete(site),locked=site.kind==='vault'&&!(run.progress(site)&8)
      const opt=node('button','voyageRoute')
      const img=siteArt(site,done,run.night),pic=node('canvas','')
      pic.width=img.width;pic.height=img.height
      pic.getContext('2d').drawImage(img,0,0)
      const status=done?(site.kind==='seam'?run.action(site):'Completed'):locked?'Find chart in wreck':hints[site.kind]
      opt.append(pic,node('span','',site.label),node('small','',status))
      opt.disabled=locked
      if(done)opt.classList.add('restored')
      opt.onclick=()=>{toggleChart();goal=site}
      grid.append(opt)
    }
    panel.append(head,body)
    shade.replaceChildren(panel)
    root.append(shade)
    close.focus({preventScroll:true})
  }
  function resize(){
    const ratio=canvas.clientWidth/max(1,canvas.clientHeight)
    canvas.height=round(clamp(475/ratio,246,400))
    canvas.width=round(canvas.height*ratio)
    g.imageSmoothingEnabled=false
  }
  function finish(){
    if(finished)return
    finished=true
    delete game.diving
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
    const key=gameKey(e).toLowerCase()
    if(!key||key==='tab'||key==='enter')return
    e.preventDefault()
    if(e.repeat)return
    if(key==='m'||run.paused&&key==='escape')return toggleChart()
    if(run.paused)return
    if(key==='escape')return finish()
    if(key==='q'&&!hatch.hidden)return toggleHatch()
    if(key==='e')return run.use()
    if(key===' ')return run.sonar()
    keys.add(key)
  })
  on(window,'keyup',e=>{e.stopPropagation();keys.delete(gameKey(e).toLowerCase())})
  canvas.onpointerdown=e=>{
    const [x,y]=delta(e,canvas)
    const dest={x:run.x+x*canvas.width/canvas.clientWidth,y:run.y+y*canvas.height/canvas.clientHeight-canvas.height*.04}
    const site=run.cells.flatMap(c=>c.sites).find(o=>run.revealed(o)&&dist(dest,{x:o.x,y:o.y-12})<(o.kind==='city'?35:20))
    goal=run.parked&&dist(dest,run.parked)<20?run.parked:site||dest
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
  hatch.onclick=toggleHatch
  chart.onclick=toggleChart
  use.onclick=()=>run.use()
  ping.onclick=()=>run.sonar()
  const press=(k,j)=>Number(keys.has(k)||keys.has(j))
  function tick(now){
    const dt=document.hidden?0:clamp((now-last)/1000,0,.06)
    last=now
    if(run.paused){frame=requestAnimationFrame(tick);return}
    let x=dx+press('d','arrowright')-press('a','arrowleft'),y=dy+press('s','arrowdown')-press('w','arrowup')
    if(x||y)goal=null
    if(goal){
      if(dist(run,goal)<(goal.kind?26:max(3,dt*150))){
        if(goal.kind==='sub')toggleHatch()
        else if(goal.kind==='vault'&&!run.revealed(goal))run.note('Use sonar here to reveal the vault')
        else if(goal.kind)run.use()
        goal=null
      }else{x=goal.x-run.x;y=goal.y-run.y}
    }
    run.tick(dt,x,y)
    if(!run.air)return finish()
    const o=run.nearby,remaining=Math.ceil(5-(run.clock-run.pulse))
    const update=(node,name)=>{if(node.textContent!==name)node.textContent=name}
    update(vitals,(run.sub?'Sub':'Diver')+' · Air '+Math.ceil(run.air)+'%')
    level.style.setProperty('--oxygen',Math.ceil(run.air)+'%')
    tank.classList.toggle('low',run.air<23)
    const flags=run.progress(run.city)
    update(city,run.job?(run.night?'Beacon · '+Math.ceil(run.job.end-run.clock)+'s':'Guide the turtle'):run.city.name+' · '+(flags&4?'Restored':(flags&1)+(flags>>1&1)+'/2'))
    if(!hatch.hidden)update(hatch,run.sub?'Leave sub':run.canBoard?'Board sub':'Return to sub')
    ping.disabled=remaining>0
    update(ping,remaining>0?remaining+'s':'Sonar')
    use.hidden=!o
    if(o)update(use,run.action(o))
    notice.hidden=run.clock>run.until
    if(!notice.hidden)update(notice,run.notice)
    paintSeafloor(g,run,goal)
    frame=requestAnimationFrame(tick)
  }
  resize()
  tick(last)
}

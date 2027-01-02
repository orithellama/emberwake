import {planetBounds,insidePlanet} from './planet-bounds.js'
import {flightLoop,pilotInput} from './flight-input.js'
import {gameKey} from './game-keys.js'
import {dissolve} from './art/transition.js'
import {W,H,areaName} from './world.js'
import {pad,coordinate,touchdown,park,ready} from './airfield.js'
import {drawAscent} from './art/ascent.js'
import {surveyOffset} from './art/planet.js'
import {shipNames,shipModels} from './flight.js'

const {round,hypot,min,max,exp}=Math
const clamp=n=>min(1,max(0,n))
const ease=n=>n*n*(3-2*n)
const el=(tag,cls='',label='')=>{
  const n=document.createElement(tag)
  n.className=cls;n.textContent=label
  return n
}
const point=p=>({x:p.i*W+p.x,y:p.j*H+p.y})
const delta=(e,node)=>{
  const b=node.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
  return matchMedia('(orientation:portrait) and (pointer:coarse)').matches?[y,-x]:[x,y]
}

// A separate camera streams the real map without walking the player, earning
// exploration rewards, triggering encounters, or saving a position in water.
export function surfaceFlight(game,view,{descending=false,auto=false,done,pilot}){
  const {s}=game
  if(!ready(s))return false
  const home=point(pad(s)),start=point(s)
  const {half}=planetBounds(s.seed,s.r,s.frontier)
  const saved=descending&&s.overflight?.r===s.r&&point(s.overflight)
  const origin=saved&&insidePlanet(s.seed,s.r,s.frontier,saved.x,saved.y)?saved:home
  const camera=Object.create(game)
  camera.s={...s,inside:''}
  camera.zones=new Map(game.zones)
  camera.fx=[]
  const root=el('section','voyage hoverFlight'),world=document.querySelector('#world')
  const canvas=el('canvas','voyageScene'),ctx=canvas.getContext('2d')
  const ground=el('canvas'),terrain=ground.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const events=new AbortController(),on=(target,type,fn)=>target.addEventListener(type,fn,{capture:true,signal:events.signal})
  const bar=el('div','voyageBar'),status=el('div','voyageVitals'),location=el('div','voyageTitle'),commands=el('div','voyageCommands')
  const ascend=el('button','action primary','Ascend'),land=el('button','action','Land'),returnPad=el('button','action','Home')
  const help=el('div','voyageHelp','WASD  ·  Fly     Shift  ·  Boost     Space  ·  Ascend     E  ·  Land')
  const banner=el('div','voyageMsg'),controls=el('div','flight-pad'),stick=el('div','flight-stick'),boost=el('button','flight-fire','Boost')
  stick.dataset.localControl=canvas.dataset.localControl=''
  stick.append(el('span'));controls.append(stick,boost)
  commands.append(returnPad,land,ascend);bar.append(status,location,commands)
  root.append(canvas,bar,banner,controls,help)
  root.tabIndex=-1;root.setAttribute('aria-label','Atmospheric flight')
  const dimmed=[...world.children].filter(e=>!e.inert)
  for(const n of dimmed)n.inert=true
  world.append(root);world.classList.add('airborne')
  root.focus({preventScroll:true})
  const keys=new Set()
  let finger=null,ax=0,ay=0,fast=false,aim=null
  let x=origin.x,y=origin.y,vx=0,vy=0,heading=0,clock=0
  let phase='',elapsed=0,snapshot=false,until=0,valid=true
  function phaseTo(next){
    phase=next;root.dataset.phase=next;elapsed=0
    commands.hidden=help.hidden=controls.hidden=next!=='hover'
    banner.hidden=next==='hover'
    banner.textContent=({lift:'Taking off',ascend:'Leaving the atmosphere',descend:'Entering the atmosphere',land:'Touching down'})[next]||''
    aim=null;ax=ay=0;keys.clear();fast=false;until=0
    if(next!=='hover')game.sound(next==='ascend'||next==='descend'?'warp':'door')
  }
  phaseTo(descending?'descend':'lift')
  function finish(orbit){
    events.abort();stop()
    if(orbit){
      s.overflight={r:s.r,...coordinate(x,y)}
      if(!pilot?.headless)dissolve(canvas)
    }
    root.remove();world.classList.remove('airborne')
    for(const n of dimmed)n.inert=false
    if(!orbit)park(game,coordinate(x,y))
    done(orbit)
  }
  function message(text){
    banner.textContent=text;banner.hidden=false;until=clock+1.7
  }
  function touchDown(){
    if(phase!=='hover')return
    if(!touchdown(camera,x,y))return message('Find open, dry ground away from enemies.')
    vx=vy=0
    phaseTo('land')
  }
  function climb(){
    if(phase!=='hover')return
    phaseTo('ascend')
  }
  function returnHome(){
    aim={...home,home:true}
    message('Returning to your launch site · Steer to cancel')
  }
  ascend.onclick=climb;land.onclick=touchDown;returnPad.onclick=returnHome
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const k=gameKey(e).toLowerCase()
    if(!k||k==='tab'||k==='enter')return
    e.preventDefault();e.stopPropagation()
    if(phase!=='hover'||e.repeat)return
    if(k===' ')return climb()
    if(k==='e'||k==='escape')return touchDown()
    if(k==='h')return returnHome()
    keys.add(k)
  })
  on(window,'keyup',e=>keys.delete(gameKey(e).toLowerCase()))
  function release(){
    keys.clear();ax=ay=0;fast=false;finger=null;stick.firstChild.style.transform=''
  }
  function steer(dx,dy){
    ax=dx;ay=dy
    stick.firstChild.style.transform='translate('+ax*22+'px,'+ay*22+'px)'
  }
  function target(dx,dy){
    if(phase==='hover')aim={x:x+dx,y:y+dy}
  }
  on(window,'blur',release)
  on(document,'visibilitychange',release)
  stick.onpointerdown=e=>{finger=e.pointerId;stick.setPointerCapture(finger);stick.onpointermove(e)}
  stick.onpointermove=e=>{
    if(finger!==e.pointerId)return
    const [dx,dy]=delta(e,stick),scale=max(stick.clientWidth*.32,hypot(dx,dy))
    pilotInput(pilot,'stick',steer,dx/scale,dy/scale)
  }
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=()=>{
    if(finger!==null)pilotInput(pilot,'stick',steer,0,0)
    finger=null
  }
  boost.onpointerdown=e=>{fast=true;boost.setPointerCapture(e.pointerId)}
  boost.onpointerup=boost.onpointercancel=boost.onlostpointercapture=()=>{fast=false}
  canvas.onpointerdown=e=>{
    if(phase!=='hover')return
    const [dx,dy]=delta(e,canvas)
    pilotInput(pilot,'aim',target,dx*view.w/canvas.clientWidth,dy*view.h/canvas.clientHeight)
  }
  function move(dt){
    const down=(k,a)=>Number(keys.has(k)||keys.has(a))
    let dx=ax+down('d','arrowright')-down('a','arrowleft'),dy=ay+down('s','arrowdown')-down('w','arrowup')
    if(dx||dy)aim=null
    const speed=(fast||keys.has('shift')||aim?.home?335:180)*(1+(game.s.upgrades.thrusters||0)*.1+(shipModels[s.shipIndex].bonus.thrust||0)/100)
    if(aim){
      dx=aim.x-x;dy=aim.y-y
      if(hypot(dx,dy)<max(3,dt*speed)){
        x=aim.x;y=aim.y;vx=vy=dx=dy=0
        if(aim.home)message('Launch site · Land when ready')
        aim=null
      }
    }
    const factor=speed/max(1,hypot(dx,dy)),blend=aim?1:1-exp(-dt*10)
    vx+=(dx*factor-vx)*blend;vy+=(dy*factor-vy)*blend
    if(dx||dy)heading=Math.atan2(dy,dx)
    x+=vx*dt;y+=vy*dt
    if(s.continent){
      if(x< -half||x>=half||y< -half||y>=half){
        x=min(half-1,max(-half,x));y=min(half-1,max(-half,y))
        aim=null
        if(clock>until)message('Edge of the chart · Turn back or enter orbit')
      }
      if(!insidePlanet(s.seed,s.r,s.frontier,x,y)&&clock>until)message('Gullwake Isle · Landing closed')
    }else{
      x=min(W/2-2,max(-W/2+2,x))
      y=min(H/2-2,max(-H/2+2,y))
    }
    valid=touchdown(camera,x,y)
    land.classList.toggle('clearPad',valid)
    if(clock>until)banner.hidden=true
  }
  function render(altitude,focus){
    if(!pilot?.headless&&(canvas.width!==view.w||canvas.height!==view.h)){
      canvas.width=ground.width=view.w;canvas.height=ground.height=view.h
      terrain.imageSmoothingEnabled=ctx.imageSmoothingEnabled=false
      snapshot=false
    }
    const cx=x+(start.x-x)*focus,cy=y+(start.y-y)*focus
    const p=coordinate(cx,cy),z=camera.at(p.i,p.j)
    Object.assign(camera.s,p);camera.current=z;camera.time=game.time+clock
    if(camera.zones.size>30)for(const [key,cell] of camera.zones)if(cell.inside||Math.abs(cell.i-p.i)>2||Math.abs(cell.j-p.j)>2)camera.zones.delete(key)
    if(pilot?.headless)return
    const elevated=phase==='descend'||phase==='ascend'
    if(!elevated||!snapshot){
      view.render(camera,false,true)
      if(elevated){
        terrain.drawImage(view.stage.canvas,0,0,view.w,view.h)
        terrain.drawImage(view.layer,0,0)
      }
      snapshot=elevated
    }
    ctx.clearRect(0,0,view.w,view.h)
    const globe=Number.isInteger(s.frontier)?surveyOffset+s.frontier:s.r
    drawAscent(ctx,{r:globe,seed:s.seed,time:clock,altitude,shipIndex:s.shipIndex,heading,
      x:view.w/2+x-cx,y:view.h*.53+y-cy,ground:elevated?ground:null,dx:vx,dy:vy,descending:phase==='descend'||phase==='land',quality:view.quality,reduced})
    const site=areaName(z),readout=phase==='hover'?site+' · '+p.i+', '+(-p.j):game.w.name
    const label=shipNames[s.shipIndex]+' · '+(phase==='hover'?valid?'Clear to land':'No landing':altitude<.12?'Low altitude':'Atmosphere')
    if(status.textContent!==label)status.textContent=label
    if(location.textContent!==readout)location.textContent=readout
  }
  function frame(dt){
    clock+=dt;elapsed+=dt
    if(phase==='hover'){
      move(dt);render(.12,0)
    }else{
      const duration=reduced&&!pilot ? .4 : phase==='lift'||phase==='land'?1.05:3.6
      const t=clamp(elapsed/duration),v=ease(t)
      if(phase==='lift')render(.12*v,s.inside||Math.abs(start.x-x)+Math.abs(start.y-y)>150?0:1-v)
      if(phase==='land')render(.12*(1-v),0)
      if(phase==='ascend'||phase==='descend')render(.12+.88*(phase==='ascend'?v:1-v),0)
      if(t>=1){
        if(phase==='land')return finish(false)
        if(phase==='ascend')return finish(true)
        phaseTo(auto?'ascend':'hover')
      }
    }
  }
  const stop=flightLoop(pilot,frame,release,{stick:steer,aim:target},.07)
  return true
}

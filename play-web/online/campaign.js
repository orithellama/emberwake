// Official campaign authority. Only the server's copy of Game is ever saved.
// The browser runs the same controls speculatively to keep input responsive.
import {parseHTML} from 'linkedom'
import {setTimeout as sleep} from 'node:timers/promises'
import {stepMs,stepsPerSecond,checkInterval,controlGroups,controlTypes,allowedKey} from '../public/campaign-input.js'
import {campaignCheckpoint,predictionCheck} from '../public/encounter.js'
import {observeBoss,bossReset} from './boss-watch.js'
import {fail} from './auth.js'
import {nextXP} from '../public/progression.js'
import {validPilotInput} from '../public/flight-input.js'
import {validAtlasCommand} from '../public/atlas-input.js'

const noop=()=>{}
const invalid=()=>fail(400,'Invalid player input.')
const between=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const unit=n=>Number.isFinite(n)&&Math.abs(n)<=1
const bool=v=>typeof v==='boolean'
const actionsPerMs=55/1000
const events=new Set(['click','contextmenu','input','change','pointerdown','pointermove','pointerup','pointercancel'])
function validateAction(a){
  if(!Array.isArray(a))return false
  switch(a[0]){
    case 'pilot':return validPilotInput(a)
    case 'atlas':return validAtlasCommand(a)
    case 'release': case 'dismiss': case 'cancelPath':return a.length===1
    case 'viewport':return a.length===3&&between(a[1],32,2048)&&between(a[2],32,2048)
    case 'step':return a.length===4&&unit(a[1])&&unit(a[2])&&bool(a[3])
    case 'key':return a.length===4&&bool(a[1])&&typeof a[2]==='string'&&allowedKey.test(a[2])&&bool(a[3])
    case 'point':return a.length===7&&Number.isFinite(a[1])&&Number.isFinite(a[2])&&
      Math.abs(a[1])<=640&&Math.abs(a[2])<=360&&Number.isSafeInteger(a[3])&&Number.isSafeInteger(a[4])&&between(a[5],-1,2000)&&bool(a[6])
    case 'control':return a.length===11&&between(a[1],0,controlGroups.length-1)&&between(a[2],-1,controlTypes.length-1)&&
      between(a[3],0,9999)&&events.has(a[4])&&(a[5]===null||between(a[5],-1,9999)||typeof a[5]==='string'&&a[5].length<=100)&&
      between(a[6],-1,5)&&Number.isSafeInteger(a[7])&&Number.isSafeInteger(a[8])&&between(a[9],0,100)&&bool(a[10])
  }
}

// Menu logic has been shared with the single-player game since launch.
// Render only the controls and run their existing callbacks. The wire can
// choose an enabled control but cannot supply selectors, HTML or functions.
function controls(template){
  const dom=parseHTML(template),{document,Event}=dom
  const window=document.createElement('main')
  // The headless event adapter supports AbortSignal so leaving flight or a
  // building session also tears down its keyboard and pointer listeners.
  for(const scope of [window,document]){
    const add=scope.addEventListener.bind(scope)
    scope.addEventListener=(type,listener,options)=>{
      const signal=options?.signal
      if(signal?.aborted)return
      add(type,listener,options)
      signal?.addEventListener('abort',()=>scope.removeEventListener(type,listener),{once:true})
    }
  }
  const buttonTarget=document.createElement('button')
  window.append(buttonTarget)
  const media=()=>({matches:false,addEventListener:noop})
  const frames=new Map(),timers=new Map(),prefs=new Map()
  let now=0,id=0
  const later=(fn,ms=0,repeat=false)=>{
    timers.set(++id,{fn,at:now+ms,period:repeat?Math.max(ms,1):0})
    return id
  }
  const cancel=k=>timers.delete(k)
  const gradient={addColorStop:noop}
  const pixels=()=>({data:{length:0,set:noop}})
  const ctx=new Proxy({measureText:()=>({width:1}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    getImageData:pixels,createImageData:pixels,getTransform:()=>({a:1,d:1})},{get:(o,k)=>o[k]??noop})
  const create=document.createElement.bind(document)
  document.createElement=(tag,...args)=>{
    const node=create(tag,...args)
    if(tag==='canvas')node.getContext=()=>ctx
    if(tag==='select'){
      Object.defineProperties(node,{
        selectedIndex:{get(){return Array.from(this.options).findIndex(o=>o.selected)},set(i){
          if(this.options[i])this.options[i].selected=true
        }},
        value:{get(){return this.options[this.selectedIndex<0?0:this.selectedIndex]?.value||''},
          set(v){const o=Array.from(this.options).find(o=>o.value===String(v));if(o)o.selected=true}}
      })
    }
    return node
  }
  const localStorage={getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,String(v)),removeItem:k=>prefs.delete(k)}
  const env={Option:function(label,value){const o=create('option');o.textContent=label;o.value=value;return o},window,document,localStorage,location:new URL('https://game.invalid/?world=1'),
    navigator:{platform:'Linux',userAgent:'Emberwake'},matchMedia:media,
    requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:k=>frames.delete(k),
    performance:{now:()=>now},setTimeout:later,clearTimeout:cancel,setInterval:(fn,ms)=>later(fn,ms,true),clearInterval:cancel,
    Event,CustomEvent:dom.CustomEvent,HTMLElement:dom.HTMLElement,HTMLInputElement:dom.HTMLInputElement,
    HTMLSelectElement:dom.HTMLSelectElement,Node:dom.Node,Image:dom.Image,MutationObserver:dom.MutationObserver,
    Worker:class {postMessage(){} terminate(){}},
    ResizeObserver:class {observe(){}disconnect(){}},devicePixelRatio:1,innerWidth:640,innerHeight:360,
    getComputedStyle:()=>({gridTemplateColumns:'1fr '.repeat(7).trim(),height:'48px',rowGap:'4px',getPropertyValue:()=>''})}
  // linkedom doesn't provide layout or pointer capture. Input is normalized
  // to the chosen control, independent of the client's screen resolution.
  Object.assign(dom.HTMLElement.prototype,{scrollIntoView:noop,scrollTo:noop,setPointerCapture:noop,releasePointerCapture:noop,
    getBoundingClientRect(){return {x:0,y:0,left:0,top:0,right:640,bottom:360,width:640,height:360}}})
  Object.assign(window,{innerWidth:640,innerHeight:360,matchMedia:media})
  return {
    env,
    tick(){
      now+=stepMs
      for(const [k,t] of [...timers])if(t.at<=now){
        if(t.period)t.at=now+t.period
        else timers.delete(k)
        t.fn()
      }
      if(frames.size){
        const ready=[...frames.values()]
        frames.clear()
        for(const fn of ready)fn(now)
      }
    },
    key(down,key,button){
      const event=new Event(down?'keydown':'keyup',{bubbles:true,cancelable:true})
      event.key=key
      const target=button?buttonTarget:window
      target.dispatchEvent(event)
    },
    control(group,kind,index,type,value,button,x,y,detail,touch){
      const root=document.querySelector(controlGroups[group])
      if(!root||root.hidden||root.inert||group===3&&!document.getElementById('modal').hidden)return
      const node=kind<0?root:root.querySelectorAll(controlTypes[kind])[index]
      if(!node||node.disabled||node.closest('[hidden],[disabled],[inert],.atlas [data-local-control]'))return
      // linkedom stores inert as a property. A chart or ship panel blocks
      // the underlying flight controls just as it does in the browser.
      if(group===2){
        if(node.closest('[data-local-control]'))return
        for(let n=node;n;n=n.parentElement)if(n.inert)return
      }
      if(type==='input'||type==='change'){
        if(kind===2){
          const option=node.options[value]
          if(!Number.isInteger(value)||!option||option.disabled||option.hidden)return
          node.selectedIndex=value
        }else if((kind===1||kind===3)&&typeof value==='string'){
          if(node.type==='number'||node.type==='range'){
            const n=Number(value)
            if(!Number.isSafeInteger(n)||Math.abs(n)>1e8||node.min&&n<+node.min||node.max&&n>+node.max)return
          }
          node.value=value
        }else return
      }
      const e=new Event(type,{bubbles:true,cancelable:true})
      const clamp=n=>Math.min(1,Math.max(0,n/1000))
      Object.assign(e,{button,clientX:640*clamp(x),clientY:360*clamp(y),detail,isPrimary:true,pointerType:touch?'touch':'mouse',pointerId:1})
      node.dispatchEvent(e)
    }
  }
}

// Only immutable terrain samples are shared between isolated pilot engines.
// Keys contain every input to the terrain generator, never player data.
const streetTiles=new Map()
const tradeRoutes=new Map()
function streetTerrain(z,size){
  if(!z.continent||z.inside||z.worldSeed==null)return
  const key=[z.worldSeed,z.r,z.frontier,z.i,z.j].join('/')
  if(!streetTiles.has(key)){
    if(streetTiles.size>=128)streetTiles.delete(streetTiles.keys().next().value)
    streetTiles.set(key,new Int32Array(size))
  }
  return streetTiles.get(key)
}

export function campaignHost({template,engine},state,clock=()=>performance.now(),wait=sleep){
  const ui=controls(template),sim=engine(ui.env,{state,streetTerrain,tradeRoutes})
  let last=clock(),credit=350,actions=60,sequence=0,recheck=false
  return {
    get game(){return sim.game},
    get state(){return sim.game.s},
    checkpoint(correction=false){return campaignCheckpoint(sim.game,correction)},
    reward(n){sim.game.xp(n)},
    get position(){
      const g=sim.game,{x,y,i,j,r,frontier,inside,dir,slot,style}=g.s
      return {x,y,i,j,r,frontier,inside,dir,style:slot===1?'axe':slot===2?'pick':slot===6?'bow':style,
        skullUntil:g.s.skullUntil,walking:g.walking,swing:!!g.swing&&g.time-g.swing.start<g.swing.ttl}
    },
    async play(body,onXP=noop,checkSeat=noop,metrics,surface){
      const {seq,inputs}=body
      if(Object.keys(body).some(k=>!['op','requestId','seq','inputs','check'].includes(k))||
         body.check!==undefined&&!Number.isSafeInteger(body.check)||!Number.isSafeInteger(seq))invalid()
      if(!Array.isArray(inputs)||!inputs.length||inputs.length>60||!inputs.every(validateAction))invalid()
      if(seq!==sequence+1)fail(409,'Player inputs arrived out of order.')
      const ticks=inputs.filter(a=>a[0]==='step').length
      if(ticks>stepsPerSecond)fail(429,'Input batch exceeds one second of gameplay.')
      // Socket delivery can bunch several legitimate packets together. Pace
      // this seat's ordered queue against real elapsed time. Waiting grants no
      // extra credit, and neither the simulation nor the sequence moves early.
      const duration=ticks*stepMs,actionsNeeded=inputs.length-ticks,started=clock()
      let paced=false
      for(;;){
        const now=clock(),elapsed=Math.max(0,now-last)
        last=now
        credit=Math.min(1000,credit+elapsed)
        actions=Math.min(90,actions+elapsed*actionsPerMs)
        const delay=Math.max(duration-credit,(actionsNeeded-actions)/actionsPerMs)
        if(delay<=.001)break
        checkSeat()
        paced=true
        await wait(Math.ceil(delay))
        checkSeat()
      }
      if(paced)metrics?.record('inputWait',started)
      credit=Math.max(0,credit-duration)
      actions=Math.max(0,actions-actionsNeeded)
      const replayStart=clock()
      const {level,xp}=sim.game.s
      // Re-read the shared area *after* pacing. From here to after() there
      // is no await: a second pilot cannot collect the same final hit.
      surface?.before(sim.game)
      const startZone=sim.game.zone
      const combat=metrics&&observeBoss(sim.game)
      for(const [op,...a] of inputs){
        switch(op){
          case 'pilot':sim.pilot(...a);break
          case 'viewport':sim.viewport(...a);break
          case 'atlas':sim.atlas(['atlas',...a]);break
          case 'key':ui.key(...a);break
          case 'control':ui.control(...a);break
          case 'point':sim.point(...a);break
          case 'cancelPath':sim.cancelPath();break
          case 'step':ui.tick();sim.step(...a);break
          case 'release':sim.release();break
          case 'dismiss':sim.dismiss();break
        }
      }
      surface?.after(sim.game)
      if(combat){
        metrics.record('bossActivity',replayStart)
        if(bossReset(sim.game,combat,duration))metrics.record('bossReset',replayStart)
      }
      metrics?.record('simulation',replayStart)
      let earned=sim.game.s.xp-xp
      for(let n=level;n<sim.game.s.level;n++)earned+=nextXP({level:n})
      if(Number.isSafeInteger(earned)&&earned>0)onXP(earned)
      sequence=seq
      const reply={seq}
      // Allow one early comparison after a mismatch. A late reply can
      // already be behind the client by the time it reaches the browser.
      const regular=seq%checkInterval===0
      if(regular || (recheck && Number.isInteger(body.check))){
        reply.check=predictionCheck(sim.game)
        if(Number.isInteger(body.check)){
          metrics?.record('predictionCheck',replayStart)
          if(body.check!==reply.check){
            reply.state=campaignCheckpoint(sim.game,true)
            // Keep the remaining hit protection across a mid-fight correction.
            reply.hurt=sim.game.hurt
            const area=surface?.sync(true)
            if(area)reply.area=area
            metrics?.record('predictionMismatch',replayStart)
            if(combat)metrics.record('bossCorrection',replayStart)
          }
        }
        recheck=regular && !!reply.state
      }
      // Cover a walk, teleport or landing in the same ordered reply, even
      // if the next roster poll is delayed by a slow connection.
      if(surface&&!reply.area&&startZone!==sim.game.zone)reply.area=surface.sync(true)
      return reply
    }
  }
}

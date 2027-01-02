import {stations,currentTask,supplies} from './island-lessons.js'
import {combatField,fight} from './island-combat.js'
import {weaponStyles} from './gear.js'
import {strikeNode} from './harvest-levels.js'

export const tickMs=50,reach=26
const dt=tickMs/1000
export const speed=s=>s.flying?147:s.sailing?91:s.sneak?62:100
export const near=(s,o,r=reach)=>!o||Math.hypot(o.x-s.x,o.y-s.y)<=r
export const firstLanding=()=>({version:2,station:0,step:0,x:66,y:334,dir:1,bag:{},bank:0,
  hp:32,mp:40,weapon:'sword',removed:[],cd:0,age:0})
const nodes=stations.flatMap(site=>site.steps.filter(t=>t.hits&&t.gain))
const same=(a,b)=>a.x===b.x&&a.y===b.y

// Either tree and any remaining copper seam can be worked first. A partially
// cut node keeps its own progress when the player backs away or changes target.
export function objective(s){
  const task=currentTask(s)
  if(!task)return
  if(task.loot)return {...s.drop,kind:'drop',icon:task.icon}
  if(task.fight)return combatField(s,task.id).focus
  if(task.hits&&task.focus.kind!=='house'){
    const resource=Object.keys(task.gain)[0]
    const available=nodes.filter(t=>t.gain[resource]).map(t=>t.focus).filter(o=>!s.removed.some(a=>same(a,o)))
    const dist=o=>Math.hypot(s.x-o.x,s.y-o.y)
    return available.sort((a,b)=>dist(a)-dist(b))[0]||task.focus
  }
  return task.focus
}
const nodeKey=o=>o.x+','+o.y
export const cutsAt=(s,o)=>s.cutsByNode?.[nodeKey(o)]||0

export function islandField(s){
  const task=currentTask(s),focus=objective(s)
  const {objects,shots,alert,windup}=combatField(s,task.id)
  if(focus&&!task.fight&&['drop','chest','ring','pad','pilot','flower'].includes(focus.kind))
    objects.push({...focus,icon:task.icon})
  if(task.id==='starOre')objects.push(focus)
  if(task.id==='eight')objects.push({...focus,kind:'drop',icon:'coin'})
  if(s.bag.bed)objects.push({x:483,y:302,kind:s.age>=task.wait?'crop':'seed'})
  const removed=[...s.removed]
  if(task.id==='hunt'||s.bag.cowhide||s.vest||task.id==='hide'||task.id==='vest')removed.push({x:510,y:294})
  if(s.bag.cowhide||s.vest||task.id==='hide2'||task.id==='vest')removed.push({x:559,y:278})
  if(s.station===6)removed.push({x:288,y:175},{x:260,y:156})
  return {objects,shots,alert,windup,removed,fire:s.fire,line:!!s.bag.line,lit:!!s.bag.beacon,
    flying:s.flying,sailing:s.sailing,weapon:s.tool||s.weapon,vest:s.vest,companion:s.companion,
    buckler:s.buckler,sneak:s.sneak,hits:task.hits,cuts:task.hits?cutsAt(s,focus):0}
}

function apply(s,t,focus,drop){
  for(const [id,n] of Object.entries(t.cost||{})){
    if((s.bag[id]||0)<n)return {hint:'Need '+n+' × '+supplies[id].label}
  }
  for(const [id,n] of Object.entries(t.cost||{}))if(!(s.bag[id]-=n))delete s.bag[id]
  for(const [id,n] of Object.entries(t.gain||{}))s.bag[id]=(s.bag[id]||0)+n
  if(t.loot)delete s.drop
  if(drop)s.drop=drop
  if(focus&&['tree','ore','flower'].includes(focus.kind))s.removed.push(focus)
  switch(t.id){
    case 'fire':s.fire=true;break
    case 'eat':s.hp=Math.min(50,s.hp+18);break
    case 'wear':s.vest=true;break
    case 'herb':s.hp=Math.max(1,s.hp-16);break
    case 'wrap':s.hp=Math.min(50,s.hp+16);break
    case 'equip':s.buckler=true;break
    case 'beetle':s.companion='beetle';break
    case 'pin':s.pinned=true;break
    case 'volley':delete s.bag.quiver;break
    case 'drink':s.mp=Math.min(40,s.mp+16);break
    case 'vow':s.blessed=true;break
    case 'claim':s.blessed=false;break
    case 'bank':s.bank+=36;break
    case 'eight':s.bank-=8;break
    case 'leave':s.x=174;s.y=95;break
    case 'summon':s.companion='wisp';break
    case 'invite':s.party=true;break
    case 'quay':s.x=210;s.y=125;break
    case 'launch':s.flying=true;break
    case 'land':s.flying=false;break
    case 'board':s.sailing=true;break
  }
  delete s.tool
  s.step++
  if(s.step===stations[s.station].steps.length){s.station++;s.step=0}
  s.age=s.cd=0
  delete s.combat
  if(s.station===stations.length)s.complete=true
  return {done:true}
}

// Old quiz checkpoints are remapped to the beginning of their current stop.
// Rebuild supplies by replaying earlier stops. No practice item can reach the
// mainland. Graduated saves never enter this path.
export function resumeIsland(previous){
  if(previous?.complete||previous?.version===2)return previous
  const s=firstLanding()
  if(!Number.isInteger(previous?.station)||!stations[previous.station])return s
  while(s.station<previous.station){
    const t=currentTask(s)
    apply(s,t,t.focus)
  }
  if(s.station)Object.assign(s,{x:stations[s.station].x,y:stations[s.station].y})
  return s
}

export const bits={use:1,attack:2,dodge:4,guard:8}
const controls=new Set(['','q','v','1','2','3','4','5','6','7','8'])
export function validFrame(frame){
  if(!Array.isArray(frame)||frame.length!==5)return false
  const [u,v,keys,op,n]=frame
  return [u,v].every(v=>Number.isInteger(v)&&Math.abs(v)<=100)&&
    Number.isInteger(keys)&&keys>=0&&keys<=15&&typeof op==='string'&&
    (controls.has(op)||/^menu:[a-zA-Z0-9]+$/.test(op)&&op.length<=32)&&
    Number.isSafeInteger(n)&&n>=0&&n<=999
}

function move(s,u,v){
  const length=Math.hypot(u,v)
  if(!length)return
  s.dir=Math.abs(u)>Math.abs(v)?u>0?1:3:v>0?0:2
  const d=speed(s)*dt/Math.max(length,100)
  s.x=Math.min(s.sailing?728:578,Math.max(s.sailing?575:62,s.x+u*d))
  s.y=Math.min(s.sailing?175:350,Math.max(66,s.y+v*d))
}

// Browser prediction and server replay both consume fixed-size control
// samples. No position, hit, item count or elapsed time comes from the wire.
export function tickIsland(s,[u,v,keys,op,quantity]){
  const t=currentTask(s)
  if(!t)return {}
  const id=t.id
  s.age=Math.min(3600,s.age+dt)
  s.cd=Math.max(0,s.cd-dt)
  move(s,u,v)
  const focus=objective(s)
  if(op==='2'||op==='3')s.tool=op==='2'?'axe':'pick'
  if(['q','1','7','8'].includes(op)||keys&bits.attack)delete s.tool
  if(op==='q'){
    const styles=s.bag.bow?weaponStyles:weaponStyles.filter(k=>k!=='bow')
    s.weapon=styles[(styles.indexOf(s.weapon)+1)%styles.length]
  }
  if(op==='v')s.sneak=!s.sneak
  if(op==='1')s.weapon='sword'
  if(op==='7'&&s.bag.bow)s.weapon='bow'
  if(op==='8')s.weapon='staff'
  if(t.fight){
    const event=fight(s,id,{attack:!!(keys&bits.attack)||op==='8',guard:!!(keys&bits.guard),
      dodge:!!(keys&bits.dodge),u,v},dt)
    if(event.done)apply(s,t,focus,event.drop)
    return event
  }
  if(t.move)return near(s,focus,13)?apply(s,t,focus):{}
  if(id==='vault'){
    if(!(keys&bits.dodge))return {}
    if(!near(s,focus,54))return {hint:'Move closer to the marker.'}
    const dx=focus.x-s.x,dy=focus.y-s.y
    const f=Math.min(1,42/(Math.hypot(dx,dy)||1))
    s.x+=dx*f;s.y+=dy*f
    return {...apply(s,t,focus),action:'boots'}
  }
  if(t.menu){
    if(!op.startsWith('menu:'))return {}
    if(op!=='menu:'+id)return {hint:'Check your current objective.'}
    if(id==='bank'&&quantity!==36||id==='eight'&&(quantity!==8||s.bank<quantity))
      return {hint:id==='bank'?'Deposit all 36 Crowns.':'Withdraw exactly 8 Crowns.'}
  }else if(t.slot){
    if(op!==String(t.slot))return {}
    if(id==='drink'&&!s.pinned)return {}
  }else if(!(keys&bits.use))return {}
  if(!near(s,focus))return {hint:'Move closer to the marker.'}
  if(id==='cook'&&!s.fire)return {hint:'Light the campfire before cooking.'}
  if(t.wait&&s.age<t.wait)return {hint:id==='reel'?'Wait for a bite.':'Let the flowers grow.'}
  if(focus){
    const x=focus.x-s.x,y=focus.y-s.y
    s.dir=Math.abs(x)>Math.abs(y)?x>0?1:3:y>0?0:2
  }
  if(t.hits){
    const node={cuts:cutsAt(s,focus)}
    if(!strikeNode(s,node))return {}
    s.cutsByNode??={}
    s.cutsByNode[nodeKey(focus)]=node.cuts
    if(node.cuts<t.hits)return {action:t.icon}
  }
  return {...apply(s,t,focus),action:t.icon}
}

export function resolveLesson(progress,command,elapsed){
  const {station,step,frames,seq}=command
  if(station!==progress.station||step!==progress.step||seq!==(progress.seq||0)+1||
    !Array.isArray(frames)||!frames.length||frames.length>100||!frames.every(validFrame)||
    frames.length*tickMs>elapsed+150)return {ok:false,message:'Check your connection and try again.'}
  const s=structuredClone(progress)
  let event
  for(let i=0;i<frames.length;i++){
    event=tickIsland(s,frames[i])
    if(event.done&&i!==frames.length-1)return {ok:false,message:'A new objective has started.'}
  }
  s.seq=seq
  return {ok:true,checkpoint:!!event.done,progress:s.complete?{complete:true}:s}
}

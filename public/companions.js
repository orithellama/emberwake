import {hash,distance,monsters,solid} from './world.js'
import {afford,transfer,describe,rank} from './professions.js'
import {surfaceAt,walkable} from './art/terrain.js'
import {actor} from './art/actors.js'
import {icon} from './art/icons.js'
import {wards} from './districts.js'
import {weather} from './climate.js'
import {bridgeHeight} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {harvestId} from './botany.js'
import {fitsPack} from './pack.js'

// Only the stable, travel orders, care and egg timers are saved. The sprite
// follows in local space and can safely respawn next to a pilot on arrival.
const kinds={
  fox:{title:'Orchard fox',name:'Pip',cost:{bait:2},skill:'hunting',level:2,
    trait:'Curious',work:'Fetches nearby sunleaf, berries, caps and fallen logs when the path is safe.',
    source:'Search the wild forests, wetlands and coasts outside Cinderdeep.'},
  elk:{title:'Crown elk',name:'Juniper',cost:{bait:4},skill:'hunting',level:3,speed:1.55,
    trait:'Steady',work:'Ride on open land for 55% more speed. Recovers your stamina on long journeys.',
    source:'Search the wild meadows, highlands and tundra outside Cinderdeep.'},
  lynx:{title:'Coal lynx',name:'Soot',cost:{bait:5},skill:'hunting',level:4,
    trait:'Fierce',work:'Pounces on nearby attackers. Leaves the final blow for you.',
    source:'Search desert, badlands and the wilderness of Cinderdeep.'},
  wisp:{title:'Bell spirit',name:'Ting',cost:{essence:1,flower:2},skill:'summoning',
    trait:'Gentle',work:'Heals the courier by 4 HP every 24 seconds when injured. Bond raises healing.',
    source:'Bind a spirit in the Summoning workshop and call it in Companions.'},
  drake:{title:'Sky drake',name:'Skipper',cost:{essence:2,hide:1,crystal:1},skill:'summoning',speed:1.8,
    trait:'Restless',work:'Flies over trees, rocks and rooftops. Land in open space to dismount.',
    source:'Warm a sky egg in Companions. The egg hatches after 75 seconds of play.'},
  beetle:{title:'Tinker beetle',name:'Bolt',cost:{parts:3,ore:2},skill:'robotics',
    trait:'Methodical',work:'Scans for nearby ore. Restores 4 condition to the most worn weapon every 45 seconds.',
    source:'Refine spare parts in Engineering, then assemble the beetle in Companions.'},
  recruit:{title:'Trail partner',name:'Scout',cost:{coin:32},skill:'diplomacy',
    trait:'Loyal',work:'Protects you by striking enemies who give chase. Protecting your flank builds trust.',
    source:'Help a resident on two separate days and offer 32 crowns during conversation. Three trail partners can join the roster.'}
}
const species=Object.keys(kinds)
const wild=['fox','elk','lynx']
const traits={
  Curious:'Stops to sniff at fallen twigs.',
  Steady:'Lowers a shoulder so you can climb up.',
  Fierce:'Keeps one eye on the treeline.',
  Gentle:'Rings one soft note when you are hurt.',
  Restless:'Stretches both wings to catch the breeze.',
  Methodical:'Files every tooth on your pickaxe in order.',
  Loyal:'Checks the trail for footprints.'
}
const value=(n,fallback=0,max=100)=>Number.isFinite(n)?Math.min(max,Math.max(0,n)):fallback
const cleanName=(n,fallback)=>typeof n==='string'&&n.trim()?n.trim().slice(0,30):fallback
const active=s=>s.companions.roster.find(o=>o.id===s.companions.active)
const owns=(s,kind)=>s.companions.roster.some(o=>o.kind===kind)
const fed=o=>o.energy>0
const save=(g,text,sound='ui')=>{
  if(text)g.emit('toast',text)
  if(sound)g.sound(sound)
  g.emit('save')
  return true
}
const fail=(g,text)=>{g.emit('toast',text);return false}
export function initCompanions(s){
  const old=s.companions||{}
  const c=s.companions={roster:[],active:null,riding:false,egg:null}
  const roster=Array.isArray(old.roster)?old.roster.slice(0,9):[]
  for(const item of roster){
    if(!item||!species.includes(item.kind))continue
    const {kind}=item,id=kind==='recruit'?item.id:kind
    if(kind==='recruit'&&(typeof id!=='string'||!/^npc-.{1,100}$/.test(id)||c.roster.filter(o=>o.kind==='recruit').length>=3))continue
    if(c.roster.some(o=>o.id===id))continue
    c.roster.push({kind,id,name:cleanName(item.name,kinds[kind].name),bond:value(item.bond,10),energy:value(item.energy,80),
      order:item.order!=='follow'?'help':'follow',cooldown:value(item.cooldown),variant:Math.floor(value(item.variant,0,3))})
  }
  if(c.roster.some(o=>o.id===old.active))c.active=old.active
  c.riding=!!(old.riding===true&&kinds[active(s)?.kind]?.speed&&!s.inside)
  if(!owns(s,'drake')&&Number.isFinite(old.egg)&&old.egg>0)c.egg=value(old.egg,75,75)
  return c
}

const sightings=new WeakMap()
// Each region competes with its eight neighbors. A low score alone is
// insufficient, so adjacent areas can never both have a wild companion.
function habitat(z){
  if(z.inside||z.estateName||z.type==='harbor'||wards.includes(z.type)||z.biome&&z.type!==z.biome)return false
  const score=(i,j)=>hash(z.worldSeed,z.r,i,j,586)
  const here=score(z.i,z.j)
  if(here/2**32>=.15)return false
  for(let i=z.i-1;i<=z.i+1;i++)for(let j=z.j-1;j<=z.j+1;j++){
    if((i!==z.i||j!==z.j)&&score(i,j)<=here)return false
  }
  return true
}
function sighting(z){
  if(sightings.has(z))return sightings.get(z)
  if(!habitat(z)){sightings.set(z,null);return null}
  let kind='fox'
  if(z.r===1||['badlands','desert'].includes(z.biome))kind='lynx'
  else if(['tundra','meadow','highlands'].includes(z.biome))kind='elk'
  for(let n=0;n<90;n++){
    const x=hash(z.seed,n,1)%383-191,y=hash(z.seed,n,2)%291-145
    if(Math.abs(x)<34||Math.abs(y)<26)continue
    if(!walkable(x,y,z.seed,'',z)||['water','wood','dirt'].includes(surfaceAt(x,y,z.seed,z.r,'',false,z)))continue
    if(z.objects.some(o=>!o.gone&&Math.hypot(x-o.x,y-o.y)<38+(solid[o.kind]||0)))continue
    const found={kind,x,y}
    sightings.set(z,found)
    return found
  }
  sightings.set(z,null)
  return null
}
export function wildlifeNear(g){
  const place=sighting(g.zone)
  if(!place||owns(g.s,place.kind))return null
  const t=g.time*.58+g.zone.seed%7
  return {kind:place.kind,x:place.x+Math.round(Math.cos(t)*6),y:place.y+Math.round(Math.sin(t*.7)*4),left:Math.sin(t)>0}
}
function approaching(g){
  const w=wildlifeNear(g)
  return w&&distance(g.s,w)<=24?w:null
}
export function companionPrompt(g){
  const w=approaching(g)
  return w?'Befriend '+kinds[w.kind].title.toLowerCase():''
}
const tameCost=spec=>'Hunting Lv. '+spec.level+' · '+describe(spec.cost)
const readyToTame=(s,spec)=>rank(s,'hunting')>=spec.level&&afford(s,spec.cost)
export function meetCompanion(g){
  const w=approaching(g)
  if(!w)return false
  const spec=kinds[w.kind],options=[]
  if(readyToTame(g.s,spec))options.push(['Offer bait',()=>tame(g,w.kind)])
  options.push(['Companions',()=>g.emit('panel','companions')],['Leave',()=>{}])
  g.dialog(spec.title,spec.name+' · '+spec.trait+'\n'+spec.work+'\n\n'+tameCost(spec)+'. Defeat foes to train Hunting. Mix bait in Companions or scout tracks with Stealth.',options,
    {speaker:{name:spec.name,role:'pet',variant:w.kind}})
  return true
}
function recruit(g,kind,id=kind,name=kinds[kind].name,v=0){
  const c=g.s.companions,spec=kinds[kind]
  const member={id,kind,name,bond:10,energy:100,cooldown:0,order:'help',variant:v}
  c.roster.push(member)
  if(!c.riding)c.active=id
  g.train(spec.skill,16)
  return save(g,name+' joined your party','level')
}
export function hire(g,npc){
  const c=g.s.companions
  if(!npc||!['string','number'].includes(typeof npc.id))return false
  const id='npc-'+String(npc.id).slice(0,100)
  if(!/^npc-.{1,100}$/.test(id))return false
  if(c.roster.some(o=>o.id===id))return fail(g,'Already recruited')
  if(c.roster.filter(o=>o.kind==='recruit').length>=3)return fail(g,'Three residents already joined')
  if(!transfer(g.s,kinds.recruit.cost))return fail(g,'Hiring costs 32 crowns')
  return recruit(g,'recruit',id,cleanName(npc.name,'Scout'),hash(g.zone.seed,npc.id)%4)
}
export function tame(g,kind){
  const spec=kinds[kind]
  if(!wild.includes(kind)||approaching(g)?.kind!==kind)return fail(g,'Move closer to the animal')
  if(rank(g.s,'hunting')<spec.level)return fail(g,'Requires Hunting Lv. '+spec.level)
  if(!transfer(g.s,spec.cost))return fail(g,'Need '+describe(spec.cost))
  return recruit(g,kind)
}
export function createCompanion(g,kind){
  if(!['drake','beetle','wisp'].includes(kind))return false
  const spec=kinds[kind],s=g.s
  if(owns(s,kind)||kind==='drake'&&s.companions.egg)return false
  if(!transfer(s,spec.cost))return fail(g,'Need '+describe(spec.cost))
  if(kind==='drake'){
    s.companions.egg=75
    return save(g,'The sky egg is warming · 75s')
  }
  return recruit(g,kind)
}
export function mixBait(g){
  if(!transfer(g.s,{shroom:1,flower:1},{bait:1}))return fail(g,'Need one glowshroom and one sunleaf')
  g.train('hunting',3)
  return save(g,'Mixed one trail bait')
}
export function care(g,id,train=false){
  const o=g.s.companions.roster.find(o=>o.id===id)
  if(!o)return false
  if(train){
    if(o.energy<12||o.bond>=100||!transfer(g.s,{rations:1}))return fail(g,'Training needs one ration and 12 energy')
    o.energy-=12;o.bond=value(o.bond+14)
    g.train(o.kind==='beetle'?'robotics':o.kind==='recruit'?'diplomacy':'summoning',7)
    return save(g,o.name+' · Bond '+Math.floor(o.bond)+'%','level')
  }
  const cost=o.kind==='beetle'?{parts:1}:{rations:1}
  if(o.energy===100||!transfer(g.s,cost))return fail(g,'Need '+describe(cost))
  o.energy=value(o.energy+55);o.bond=value(o.bond+3)
  return save(g,o.name+' · Energy '+Math.ceil(o.energy)+'%')
}
export function flying(g){
  return !g.s.inside&&g.s.companions.riding&&active(g.s)?.kind==='drake'
}
export function rideSpeed(g){
  const s=g.s
  if(!s.companions.riding||s.inside)return 1
  const o=active(s)
  if(!o||!fed(o))return 1
  return (kinds[o.kind].speed||1)+Math.floor(o.bond/25)*.04
}
const canLand=g=>!flying(g)||(walkable(g.s.x,g.s.y,g.zone.seed,'',g.zone)&&
  !occupiedBase(g.zone,g.s.x,g.s.y,4))
export function ride(g){
  const s=g.s,c=s.companions,o=active(s)
  if(c.riding){
    if(!canLand(g))
      return fail(g,'Move to open ground to land')
    c.riding=false
    return save(g,'Back on foot')
  }
  if(s.inside)return fail(g,'Ride outdoors')
  if(!o||!kinds[o.kind].speed)return fail(g,'Bring an elk or a sky drake to ride')
  if(!fed(o))return fail(g,'Feed your mount first')
  c.riding=true
  s.adventure.stealth=false
  return save(g,(flying(g)?'Flying with ':'Riding ')+o.name)
}
export function selectCompanion(g,id){
  const c=g.s.companions
  if(id!==null&&!c.roster.some(o=>o.id===id))return false
  if(c.riding&&!ride(g))return false
  c.active=id
  return save(g,id?active(g.s).name+' follows you':'Your companions are resting')
}

function help(g,o){
  const s=g.s
  if(o.kind==='fox'){
    const item=g.zone.objects.find(obj=>['log','flower','shroom','bush'].includes(obj.kind)&&!obj.gone&&!obj.story&&
      distance(obj,s)<38&&fitsPack(s,{[harvestId(obj.kind,s.r)]:1}))
    if(!item||!g.canRest())return false
    o.cooldown=10
    g.gather(item)
    if(!item.gone)return false
  }else if(o.kind==='wisp'){
    if(s.hp>=g.max)return false
    g.heal(Math.min(g.max-s.hp,4+Math.floor(o.bond/25)))
    o.cooldown=24
  }else if(o.kind==='beetle'){
    const [tool,n]=Object.entries(s.adventure.condition).sort((a,b)=>a[1]-b[1])[0]
    if(n>=100)return false
    s.adventure.condition[tool]=value(n+4)
    g.pop(s,'Repair','#9cffe2')
    o.cooldown=45
  }else if(o.kind==='elk'){
    if(s.adventure.stamina>=80)return false
    s.adventure.stamina=value(s.adventure.stamina+12)
    g.pop(s,'+12 stamina','#9cffe2')
    o.cooldown=15
  }else if(o.kind==='lynx'||o.kind==='recruit'){
    const enemy=g.zone.objects.find(e=>monsters.includes(e.kind)&&!e.gone&&!e.boss&&!e.champion&&e.hp>1&&distance(e,s)<64&&(e.alert>g.time||e.state==='windup'))
    if(!enemy||s.adventure.stealth)return false
    const damage=Math.min(enemy.hp-1,(o.kind==='lynx'?6:4)+Math.floor(o.bond/20))
    enemy.hp-=damage;enemy.hit=.16
    g.pop(enemy,'−'+damage,'#93ffda')
    g.fx.push({x:enemy.x,y:enemy.y-5,nova:13,ttl:.32,life:.32,color:'#afffe2'})
    o.cooldown=o.kind==='lynx'?3.8:3
    if(g.trailPet)g.trailPet.leap={x:enemy.x,y:enemy.y,until:g.time+.45}
  }else return false
  o.energy=value(o.energy-1.5)
  o.bond=value(o.bond+.6)
  return true
}

// Keep a little space off the courier's shoulder. The two large sprites
// need more room for their wings and antlers when walking alongside.
function follow(g,o,dt){
  const {s,zone,time}=g
  const gap=kinds[o.kind].speed?37:30
  const heading=Math.atan2(g.face[1],g.face[0])+Math.PI-.38
  const tx=s.x+Math.cos(heading)*gap,ty=s.y+Math.sin(heading)*gap
  if(g.trailPet?.id!==o.id||g.trailPet.key!==zone.key)
    g.trailPet={id:o.id,key:zone.key,x:tx,y:ty,left:tx>s.x}
  const p=g.trailPet
  // Ease around a turn in an arc so reversing never pulls a pet through
  // the player. Keep the normal trailing lag as the courier moves away.
  const x=p.x-s.x,y=p.y-s.y,angle=Math.atan2(y,x)
  const delta=Math.atan2(Math.sin(heading-angle),Math.cos(heading-angle))
  const ease=1-Math.exp(-9*dt)
  const direction=angle+Math.max(-8*dt,Math.min(8*dt,delta*ease))
  const radius=gap+Math.max(0,Math.hypot(x,y)-gap)*(1-ease)
  const nextX=s.x+Math.cos(direction)*radius
  p.moving=Math.hypot(tx-p.x,ty-p.y)>3
  if(Math.abs(nextX-p.x)>.15)p.left=nextX<p.x
  p.x=nextX
  p.y=s.y+Math.sin(direction)*radius
  if(p.leap?.until<=time)p.leap=null
}

export function tickCompanions(g,dt){
  const {s,time}=g,c=s.companions
  if(c.egg){
    c.egg=Math.max(0,c.egg-dt)
    if(!c.egg){c.egg=null;recruit(g,'drake')}
  }
  if(s.inside)c.riding=false
  const o=active(s)
  if(!o){g.trailPet=null;return}
  follow(g,o,dt)
  const p=g.trailPet
  if(g.walking&&fed(o)){
    const before=o.energy
    o.energy=value(o.energy-dt*(c.riding?.16:.085))
    o.bond=value(o.bond+dt*.028)
    if(before&&!fed(o))g.emit('toast',o.name+' needs care · Companions')
  }
  if(c.riding&&!fed(o)&&canLand(g))c.riding=false
  if(o.cooldown>0)o.cooldown=Math.max(0,o.cooldown-dt)
  if(!o.cooldown&&fed(o)&&o.order==='help'&&o.kind!=='drake'&&time>=(p.check||0)){
    p.check=time+.5;help(g,o)
  }
  // The pose belongs to the trail sprite. Care, orders and cooldowns
  // continue as usual, and walking or a defensive leap wakes it at once.
  p.animation=''
  if(g.walking||p.moving||p.leap||c.riding||o.kind==='recruit'){
    p.restedAt=time
    return
  }
  p.restedAt??=time
  const idle=time-p.restedAt,minute=s.minutes%1440
  if(idle<1)return
  const watch=Math.floor(s.minutes/90)
  if(p.watch!==watch){
    p.watch=watch
    p.wet=weather(s)==='rain'
  }
  if(p.wet){
    if((idle-1)%8<1)p.animation='shake'
    return
  }
  const night=minute<300||minute>=1260
  if(idle>(night?5:22)||!fed(o))p.animation='sleep'
  else if(idle%11>6&&idle%11<8)p.animation='play'
  else if(idle%11>2&&idle%11<4&&o.kind!=='wisp'&&o.kind!=='beetle')p.animation='scratch'
}

const noMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const sprites=new Map()
const tones={
  fox:['#733653','#c45949','#fa9550','#ffdd8a','#fff2c3'],
  elk:['#284358','#47748a','#6eb5b2','#acf0ca','#ffef9f'],
  lynx:['#483055','#8a4877','#e07977','#ffba7d','#fff8b7'],
  drake:['#4c3573','#8256b0','#d989cf','#8bf9df','#ffffb0'],
  beetle:['#443261','#485b9c','#7fa1d8','#82f3f5','#f2ffc2'],
  wisp:['#5c408a','#725ab1','#59b8c8','#97f5e1','#fffbc5']
}
function sprite(kind,frame=0,left=false,variant=0,pose=''){
  if(!species.includes(kind))kind='fox'
  const f=frame&3,key=kind+'-'+f+'-'+left+'-'+(variant&3)+'-'+pose
  if(sprites.has(key))return sprites.get(key)
  if(kind==='recruit'){
    const c=actor('villager',variant&3,f,left?3:1,'walk')
    sprites.set(key,c)
    return c
  }
  const mount=kind==='elk'||kind==='drake',saddled=pose==='saddle'
  const c=document.createElement('canvas')
  c.width=saddled?54:mount?48:32;c.height=saddled?38:mount?36:24
  const g=c.getContext('2d')
  const [A,B,C,D,E]=tones[kind],N='#24172f',gold='#ffbb53'
  const {floor,round,sqrt}=Math
  const dot=(x,y,w,h,tint)=>{
    g.fillStyle=tint
    g.fillRect(left?c.width-round(x)-w:round(x),c.height-1-round(y),w,h)
  }
  const line=(x,y,a,b,tint)=>{
    const d=Math.max(1,Math.abs(a-x),Math.abs(y-b))
    for(let i=0;i<=d;i++)dot(x+(a-x)*i/d,y+(b-y)*i/d,1,1,tint)
  }
  const oval=(x,y,w,h,tint)=>{
    for(let i=-h;i<=h;i++){
      const n=floor(w*sqrt(Math.max(0,1-i*i/(h*h+.2))))
      dot(x-n,y+i,n*2+1,1,tint)
    }
  }
  const asleep=pose==='sleep',itch=pose==='scratch',shake=pose==='shake'
  const up=[0,1,0,-1][f],walk=asleep||itch||shake?0:up
  if(kind==='wisp'){
    const y=asleep?8:11+up
    for(const dir of [-1,1]){
      const x=16+dir*6
      for(let i=0;i<6;i++)line(x,y-2+i,x+dir*(8-i),y+up*2+5-i%2,i===0?N:i<3?C:D)
      dot(x+dir*6,y+7,1,2,E)
    }
    oval(16,y,7,7,N);oval(16,y,6,6,A);oval(16,y+1,5,5,C)
    oval(15,y+2,4,4,D);oval(16,y,4,3,N)
    dot(14,y+1,1,asleep?1:2,E);dot(18,y+1,1,asleep?1:2,E);dot(14,y+5,2,1,E)
    dot(10,y-4,13,2,gold);dot(12,y-4,6,1,E)
    dot(15,y-6,3,3,N);dot(16,y-6,1,2,gold)
    oval(16,y+9,5,1,gold);dot(13,y+9,7,1,A);dot(14,y+10,4,1,E)
  }else if(kind==='beetle'){
    const y=asleep?7:9+up
    for(let j=0;j<3;j++){
      const x=9+j*6
      line(x,y,x-4+walk,1,N);line(x+1,y,x-3+walk,1,A)
      dot(x-5+walk,1,5,2,N);dot(x-4+walk,2,2,1,gold)
    }
    oval(15,y,11,7,N);oval(15,y,10,6,A);oval(14,y+2,9,4,C)
    oval(14,y+3,7,3,B);dot(10,y+5,7,1,D);dot(9,y+4,4,1,E)
    line(15,y+6,10,y+1,N);line(10,y+1,10,y-3,N)
    dot(5,y+1,19,2,gold);dot(6,y+1,7,1,E)
    oval(24,y+1,5,4,N);dot(21,y+3,7,2,C);dot(22,y,6,1,D)
    if(!asleep)dot(23+f,y,1,1,E)
    dot(17,y+2,2,3,D)
    line(24,y+6,27,y+10,N);dot(26,y+11,3,3,N);dot(27,y+10,1,1,D)
  }else{
    const dragon=kind==='drake',cat=kind==='lynx'
    const x=mount?22:14,y=asleep?(mount?6:4):(mount?10:6)+Math.abs(up)
    const head=(saddled?42:mount?36:23)+(shake?up*2:itch?-2:0)
    const cy=asleep?y+1:y+(mount?5:3)+(itch?up-1:0)
    const wing=dragon?(asleep?-6:up*4):0
    // A curled tail, two sets of legs and a layered flank.
    if(dragon){
      for(let i=0;i<14;i++){
        const a=y-1+Math.round(Math.sin(i*.29+1.6)*2)+Math.round(up*i/8)
        dot(14-i,a+2,2,5,N);dot(14-i,a+1,2,3,B);dot(14-i,a+1,2,1,D)
      }
      dot(1,y+2*up,3,2,D)
    }else if(mount){
      line(11,y+1,6,y+5+up,N);line(11,y,6,y+4+up,C);line(11,y,7,y+3+up,D)
    }else{
      oval(5,y+1+up,4,cat?2:4,N);oval(5,y+2+up,3,cat?1:3,B)
      oval(4,y+3+up,3,2,C);dot(2,y+5+up,3,2,E)
      dot(1,y+7+up,2,2,D)
    }
    for(let i=0;i<4&&!asleep;i++){
      const lx=x+(i%2?1:-1)*(mount?7:4)+(i<2?2:0)
      const step=i%3?-walk:walk
      const end=(i+f)%2?1:2
      for(let k=0;k<=y-2-end;k++){
        const dx=lx+round(k*step*.37),dy=y-2-k
        dot(dx-1,dy,4,1,N);dot(dx,dy,2,1,i<2?A:B)
        if(k===1||k===2)dot(dx,dy,2,1,C)
      }
      const foot=lx+round((y-2-end)*step*.37)
      dot(foot-1,end,5,2,N);dot(foot,end,2,1,dragon?D:gold)
    }
    const w=mount?12:8,h=mount?6:4
    oval(x,y,w,h,N);oval(x,y,w-1,h-1,A);oval(x-1,y+1,w-2,h-2,C)
    oval(x-2,y+2,w-4,h-3,B);dot(x-4,y+h-1,5,1,D)
    if(dragon){
      for(let j=0;j<12;j++){
        const bottom=y+4-Math.abs(j%6-3),top=Math.max(bottom+4,y+16+wing-j)
        dot(11+j,top,1,top-bottom+1,N)
        dot(11+j,top-2,1,top-bottom-3,j%6===0?C:B)
        dot(11+j,top-1,1,1,D)
      }
      line(12,y+11+wing,19,y+6,C)
    }
    if(mount){
      if(saddled){
        oval(x+13,y+3,6,6,N);oval(x+13,y+3,5,5,B)
        oval(x+13,y+4,4,4,C)
      }
      oval(x+8,y+3,5,6,N);oval(x+8,y+3,4,5,B);oval(x+9,y+4,3,4,C)
      dot(x-5,y+4,11,3,'#7c3c4d');dot(x-5,y+4,11,1,gold)
      dot(x-3,y+1,7,3,'#a24d50');dot(x,y,1,2,E)
      if(!dragon)for(const d of [0,5]){
        const ax=head-(saddled?4:7)+d
        line(ax,cy+4,ax-3,cy+10,N);line(ax-3,cy+10,ax-1,cy+15,N)
        line(ax-3,cy+10,ax-8,cy+13,N);line(ax-8,cy+13,ax-8,cy+17,N)
        line(ax+1,cy+4,ax-2,cy+10,gold);line(ax-2,cy+10,ax,cy+15,E)
        line(ax-2,cy+10,ax-7,cy+13,gold);line(ax-7,cy+13,ax-7,cy+17,E)
      }
    }
    const r=mount?6:5
    for(const ear of [head-4,head+2])for(let n=0;n<5;n++){
      dot(ear-1,cy+r+3-n,n+1,1,N)
      if(n>0)dot(ear,cy+r+3-n,n,1,dragon?D:cat?A:C)
    }
    oval(head,cy,r,r,N);oval(head,cy,r-1,r-1,C)
    dot(head-3,cy+3,5,1,D);dot(head-4,cy+2,3,1,D)
    if(cat){line(head-4,cy+3,head-2,cy+2,A);line(head-4,cy+1,head-3,cy,A)}
    oval(head+r-1,cy-2,mount?4:3,2,N)
    dot(head+2,cy-1,mount?6:4,2,dragon?D:E)
    dot(head+r+1,cy,2,2,N)
    if(asleep||itch)dot(head+1,cy,3,1,N)
    else{dot(head+1,cy+1,3,3,N);dot(head+2,cy+1,1,1,E)}
    dot(head-3,cy-3,4,2,A);dot(head-4,cy-3,4,1,gold);dot(head-2,cy-4,1,1,E)
    if(saddled){
      line(head-3,cy+1,head-2,cy-4,N)
      line(head-2,cy-4,x+12,cy-3,N);line(x+12,cy-3,x+7,cy+5,N)
      line(head-2,cy-3,x+12,cy-2,gold);line(x+12,cy-2,x+7,cy+6,gold)
      dot(head-3,cy-2,2,2,E)
    }
    if(itch){
      const paw=head-5,high=cy+up*2
      for(let i=-2;i<=2;i++)line(x+i,y-2,paw+i,high,Math.abs(i)===2?N:B)
      oval(paw,high,3,2,N);oval(paw,high+1,2,1,D)
      dot(paw+1,high+2,1,2,E)
    }
    if(asleep){
      oval(x-1,3,mount?10:7,3,N);oval(x,3,mount?9:6,2,B)
      dot(x+3,4,4,2,D);dot(head-3,1,5,2,E)
    }
  }
  if(asleep){
    const y=(mount?23:18)+up
    dot(3,y,5,1,E);dot(6,y-1,1,1,E);dot(5,y-2,1,1,E)
    dot(4,y-3,1,1,E);dot(3,y-4,5,1,E)
  }else if(shake){
    for(let i=0;i<5;i++){
      const k=(i+f)%4
      dot(2+i*(mount?10:6),c.height-5-k*2+(i%2?1:-2),2,2,'#7ddff7')
      dot(2+i*(mount?10:6),c.height-4-k*2+(i%2?1:-2),1,1,E)
    }
  }else if(pose==='play'){
    const x=c.width-5-f,y=c.height-3-Math.abs(up)*3
    dot(x-2,y,5,1,gold);dot(x,y+2,1,5,gold);dot(x,y,1,1,E)
  }
  sprites.set(key,c)
  return c
}

// The gallery may show the same portrait twice. Return an independent
// element to DOM callers while the game loop keeps using the cached sprite.
export function companionArt(kind,frame=0,left=false,variant=0){
  const pic=sprite(kind,frame,left,variant)
  const copy=document.createElement('canvas')
  copy.width=pic.width;copy.height=pic.height
  copy.getContext('2d').drawImage(pic,0,0)
  return copy
}
const seats=new WeakMap()
// Seat the rider and mount in one depth-sorted sprite. Reusing both frames
// keeps equipment changes, bridge height, occlusion and shadows in sync.
export function ridingSprite(game,item,f,dir,pose,art){
  const {s}=game,o=active(s),left=dir===3,fly=o.kind==='drake'
  const t=noMotion?.matches?0:game.time
  const stride=fly||game.walking?Math.floor(t*(game.running?11:8))%4:0
  const mount=sprite(o.kind,stride,left,o.variant,'saddle')
  const [action,...parts]=pose.split('|')
  const attack=/^(strike|return|special|thrust|brace|parry|hurt|cast|reel|teleport):/.test(action)
  const key=[attack?action+':ride':'ride:hands:ride',...parts].join('|')
  const rider=art('hero',s.gear.blade,attack?f:Math.floor(t*4)%12,left?3:1,s.r,key)
  const lift=(stride&1)+(fly?4:0)
  item.riderLift=12+lift
  let poses=seats.get(rider)
  if(!poses){poses=new Map();seats.set(rider,poses)}
  if(poses.has(mount))return poses.get(mount)
  const image=document.createElement('canvas')
  image.width=65;image.height=64
  const brush=image.getContext('2d')
  brush.drawImage(mount,left?1:10,64-mount.height-(fly?4:0))
  brush.drawImage(rider,32-Math.floor(rider.width/2),64-rider.height-item.riderLift)
  poses.set(mount,image)
  return image
}
export function paintCompanions(g,game,ox,oy){
  const {s,time}=game,c=s.companions,o=active(s)
  const t=noMotion?.matches?0:time,frame=Math.floor(t*4)%4
  const dot=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h)}
  function show(kind,x,y,left,f,variant=0,pose=''){
    const pic=sprite(kind,f,left,variant,pose)
    y-=bridgeHeight(game.zone,x-ox,y-oy)
    const float=pose!=='sleep'&&(kind==='wisp'||kind==='drake')
    dot(x-8,y-1,17,2,'#24173060')
    if(pose==='play')y-=[0,4,6,4][f]
    if(pose==='shake')x+=[0,1,0,-1][f]
    g.drawImage(pic,Math.round(x-pic.width/2),Math.round(y-pic.height-(float?2+Math.sin(4*t):0)))
  }
  g.save()
  const w=wildlifeNear(game)
  if(w){
    const x=ox+w.x,y=oy+w.y
    show(w.kind,x,y,w.left,frame)
    if(distance(w,s)<95){
      const h=y-(w.kind==='elk'?40:26)+Math.sin(t*3)
      dot(x-3,h,7,2,'#fdaea2');dot(x-2,h+2,5,2,'#f48692')
      dot(x-1,h+4,3,1,'#e56078');dot(x-2,h,2,1,'#fff6ce')
    }
  }
  if(o&&!game.fallen&&!c.riding){
    const p=game.trailPet
    if(p&&p.id===o.id&&p.key===game.zone.key){
      const leap=p.leap?.until>time?Math.sin((p.leap.until-time)/.45*Math.PI):0
      const x=leap?p.x+(p.leap.x-p.x)*leap:p.x
      const y=leap?p.y+(p.leap.y-p.y-9)*leap:p.y
      const pose=leap||noMotion?.matches?'':p.animation
      const rate=p.moving||pose==='shake'||pose==='scratch'?8:pose==='sleep'?1.5:4
      show(o.kind,x+ox,y+oy,leap?x<p.x:p.left,Math.floor(t*rate)%4,o.variant,pose)
    }
    if(o.kind==='beetle'&&o.order==='help'&&fed(o)){
      for(const ore of game.zone.objects)if(ore.kind==='ore'&&!ore.gone&&distance(s,ore)<115){
        const x=ox+ore.x,y=oy+ore.y-25+2*Math.sin(t*5)
        dot(x-2,y,5,1,'#9bffef');dot(x,y-2,1,5,'#cffffc')
      }
    }
  }
  g.restore()
}

function element(tag,text='',cls=''){
  const n=document.createElement(tag);n.className=cls;n.textContent=text
  return n
}
export function companionPanel(g,body,show,close){
  const s=g.s,c=s.companions
  const head=text=>body.append(element('h3',text))
  const note=text=>body.append(element('p',text,'desc'))
  const btn=(name,action,disabled=false,primary=false)=>{
    const b=element('button',name,'action'+(primary?' primary':''))
    b.disabled=disabled
    b.onclick=()=>{if(!b.disabled&&g.s===s&&b.isConnected)action()}
    return b
  }
  function card(pic,title,detail,buttons=[]){
    const row=element('div','','row'),info=element('div',title,'info')
    info.append(element('div',detail,'desc'))
    if(buttons.length){
      const controls=element('div','','actions')
      controls.append(...buttons);info.append(controls)
    }
    pic.style.imageRendering='pixelated'
    row.append(pic,info);body.append(row)
  }
  const pages=['Party','Tame','Hatch & build']
  function draw(tab,scroll=0){
    body.replaceChildren()
    const nav=element('div','','tabs')
    for(const name of pages){
      const b=btn(name,()=>draw(name))
      if(name===tab)b.className='current'
      nav.append(b)
    }
    body.append(nav)
    const update=action=>()=>{const scroll=body.scrollTop;action();draw(tab,scroll)}
    if(tab==='Party'){
      const partner=active(s)
      head(partner?partner.name+' · '+(c.riding?flying(g)?'Flying':'Riding':partner.order==='help'?'Helping':'Following'):'Your traveling party')
      if(!c.roster.length)note('Look for the rose heart above a wild animal. Bring bait and approach slowly. Ask residents about hiring a traveling partner.')
      note('Workshop · '+s.workshop.rations+' rations · '+s.workshop.parts+' parts. Switch companions to rest one at home. Bond improves their skills.')
      for(const o of [...c.roster].sort((a,b)=>(b===partner)-(a===partner))){
        const spec=kinds[o.kind],withYou=o===partner
        const ability=spec.speed&&withYou
        const actions=[btn(withYou?'Send home':'Bring along',update(()=>selectCompanion(g,withYou?null:o.id)),false,!withYou)]
        if(ability)actions.unshift(btn(c.riding?'Dismount':o.kind==='drake'?'Fly':'Ride',()=>{
          if(ride(g))close()
        },!c.riding&&(!fed(o)||!!s.inside),true))
        if(withYou&&o.kind!=='drake')actions.push(btn(o.order==='help'?'Follow only':'Help me',update(()=>{
          o.order=o.order==='help'?'follow':'help';save(g)
        })))
        const bot=o.kind==='beetle'
        actions.push(btn(bot?'Service · 1 part':'Feed · 1 ration',update(()=>care(g,o.id)),o.energy>=100||!(bot?s.workshop.parts:s.workshop.rations)))
        actions.push(btn('Train · 1 ration',update(()=>care(g,o.id,true)),o.energy<12||o.bond>=100||!s.workshop.rations))
        card(companionArt(o.kind,0,false,o.variant),o.name+' · '+spec.title,
          'Bond '+Math.floor(o.bond)+'% · Energy '+Math.ceil(o.energy)+'% · '+spec.trait+'. '+traits[spec.trait]+' '+spec.work,actions)
      }
      if(!c.roster.length)body.append(btn('Find an animal',()=>draw('Tame'),false,true))
    }else if(tab==='Tame'){
      const animal=wildlifeNear(g)
      head('Hunting Lv. '+rank(s,'hunting')+' · Trail bait · '+s.workshop.bait)
      card(icon('shroom'),'Mix bait','One glowshroom and one sunleaf. You can also scout tracks in Stealth training.',[
        btn('Mix one',update(()=>mixBait(g)),!s.bag.shroom||!s.bag.flower)])
      if(animal){
        const d=Math.round(distance(animal,s))
        note(kinds[animal.kind].title+' nearby · '+d+' px · '+(animal.y<s.y?'north':'south')+(animal.x<s.x?'west':'east'))
      }else note('No wild companions nearby. Search open country away from towns and landing sites. Defeat foes to train Hunting.')
      for(const kind of wild){
        const spec=kinds[kind],found=animal?.kind===kind
        const state=owns(s,kind)?'In party':found?'Offer bait':'Search'
        card(companionArt(kind),spec.title,spec.source+' '+spec.work+' '+tameCost(spec),[
          btn(state,()=>{if(tame(g,kind))draw('Party')},!found||!approaching(g)||!readyToTame(s,spec),found)])
      }
    }else{
      head('Workshop')
      note('Parts from Engineering · Essence from Summoning · Hides from Hunting. Use the level 2 workshop actions in Professions.')
      for(const kind of ['drake','beetle','wisp']){
        const spec=kinds[kind],waiting=kind==='drake'&&c.egg,owned=owns(s,kind)
        const label=owned?'In party':waiting?Math.ceil(c.egg)+'s':kind==='beetle'?'Build':kind==='drake'?'Warm egg':'Summon'
        card(companionArt(kind),spec.title,spec.work+' '+describe(spec.cost),[
          btn(label,()=>{if(createCompanion(g,kind))draw(kind==='drake'?tab:'Party')},!!waiting||owned||!afford(s,spec.cost))])
      }
      card(companionArt('recruit'),'Trail partner','Hire a willing resident for 32 crowns in conversation. You can recruit three different people.')
    }
    body.scrollTop=scroll
  }
  draw(c.roster.length?'Party':c.egg?'Hatch & build':'Tame')
}

export function companionPages(){
  return species.map(kind=>{
    const spec=kinds[kind]
    const stats={Personality:spec.trait,Cost:describe(spec.cost),Care:kind==='beetle'?'1 part':'1 workshop ration'}
    if(wild.includes(kind)){
      stats.Hunting='Level '+spec.level+' · Defeat enemies or mix bait to train'
      stats.Sightings='Rare · Search separate wilderness regions for a rose heart'
    }
    if(spec.speed)stats.Speed=Math.round((spec.speed-1)*100)+'% faster, plus 4% per 25 bond'
    return {id:'companion-'+kind,name:spec.title,category:kind==='recruit'?'People':'Creatures',
      art:['entity','companion-'+kind,0,0],description:traits[spec.trait]+' '+spec.work+' Energy falls while exploring. Feed or service your companion to restore it.',
      stats,source:spec.source+' Open Companions to bring one partner at a time.'}
  })
}

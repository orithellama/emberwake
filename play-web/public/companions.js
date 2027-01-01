import {hash,distance,monsters,solid} from './world.js'
import {afford,transfer,describe,rank} from './professions.js'
import {surfaceAt,walkable} from './art/terrain.js'
import {actor} from './art/actors.js'
import {icon} from './art/icons.js'
import {wards} from './districts.js'
import {weather,forecastWatch} from './climate.js'
import {bridgeHeight} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {harvestStack,raw,costPlan,ingredientPlan} from './harvests.js'
import {cargoArt} from './cargo.js'
import {adjustStack,capacity,fitsPack,knownStack,packFull,stacks} from './pack.js'
import {itemArt} from './pack-art.js'
import {pets} from './lodge-data.js'

// New arrivals use town stables rather than increasing wild encounter rates.
const stable={
  dog:{title:'Trail dog',name:'Tucker',cost:{coin:22},trait:'Loyal',
    finds:['log','bush'],reach:65,delay:8,work:'Sniffs out fallen wood and berries.'},
  cat:{title:'Lantern cat',name:'Miso',cost:{coin:32},trait:'Curious',
    finds:['shroom','flower'],reach:48,delay:6,work:'Picks mushrooms and flowers in quick succession.'},
  horse:{title:'Chestnut horse',name:'Sorrel',cost:{coin:360},trait:'Steady',slots:7,speed:1.68,
    work:'Ride 68% faster. Seven saddlebag slots for the road.'},
  donkey:{title:'Pack donkey',name:'Thistle',cost:{coin:480},trait:'Patient',slots:14,speed:1.28,
    work:'Ride 28% faster. Carries fourteen stacks of supplies or spare gear.'},
  dragonfly:{title:'Prism dragonfly',name:'Glint',cost:{coin:80},trait:'Restless',flies:true,
    finds:['flower','cactus'],reach:74,delay:7,work:'Skims the ground for flowers and cactus fruit.'},
  eagle:{title:'Suncrest eagle',name:'Talon',cost:{coin:180},trait:'Keen',flies:true,
    finds:['log','bush','cactus'],reach:116,delay:13,work:'Spots fallen wood, berries and cactus fruit from high above.'},
  hare:{title:'Frost hare',name:'Clover',cost:{coin:55},trait:'Curious',
    finds:['bush','shroom','cactus'],reach:53,delay:7,work:'Forages for berries, mushrooms and cactus fruit.'},
  owl:{title:'Dusk owl',name:'Nyx',cost:{coin:125},trait:'Keen',flies:true,
    finds:['shroom','flower','bush'],reach:65,delay:10,work:'Finds mushrooms, flowers and berries. Doubles its reach at night.'}
}
for(const spec of Object.values(stable)){
  spec.skill='hunting'
  spec.source='Adopt outdoors in town or at your homestead from Companions → Stable.'
}
const kinds={
  ...stable,
  fox:{title:'Orchard fox',name:'Pip',cost:{bait:2},skill:'hunting',level:2,
    finds:['log','flower','shroom','bush'],reach:38,delay:10,
    trait:'Curious',work:'Fetches nearby flowers, berries, caps and fallen logs when the path is safe.',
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
for(const pet of pets)kinds[pet.kind]={...pet,skill:'summoning',cost:{},flies:true,bossPet:true,
  source:'Defeat guardians or lair chiefs. Check Hunter lodge → Trophies for the planets that drop this egg.'}
kinds.starling={title:'Comet starling',name:'Nova',trait:'Restless',skill:'summoning',cost:{},flies:true,bossPet:true,
  work:'Restores up to 8 stamina every 12 seconds while winded.',
  source:'One chance in 32 per personal guardian or lair victory. Guaranteed on the 32nd hunt.'}
const species=Object.keys(kinds)
const wild=['fox','elk','lynx']
const traits={
  Curious:'Stops to sniff at fallen twigs.',
  Steady:'Lowers a shoulder so you can climb up.',
  Patient:'Waits by the packs until the last strap is tied.',
  Keen:'Watches for movement below.',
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
  c.hunts=Number.isInteger(old.hunts)?Math.max(0,Math.min(32,old.hunts)):0
  const roster=Array.isArray(old.roster)?old.roster.slice(0,species.length+2):[]
  for(const item of roster){
    if(!item||!species.includes(item.kind))continue
    const {kind}=item,id=kind==='recruit'?item.id:kind
    if(kind==='recruit'&&(typeof id!=='string'||!/^npc-.{1,100}$/.test(id)||c.roster.filter(o=>o.kind==='recruit').length>=3))continue
    if(c.roster.some(o=>o.id===id))continue
    const member={kind,id,name:cleanName(item.name,kinds[kind].name),bond:value(item.bond,10),energy:value(item.energy,80),
      order:item.order!=='follow'?'help':'follow',cooldown:value(item.cooldown),variant:Math.floor(value(item.variant,0,3))}
    if(kinds[kind].slots){
      member.saddle={}
      for(const [key,n] of Object.entries(item.saddle||{})){
        if(Object.keys(member.saddle).length>=kinds[kind].slots)break
        if(knownStack(s,key)&&Number.isSafeInteger(n)&&n>0&&n<=1e9)member.saddle[key]=n
      }
    }
    c.roster.push(member)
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
// Roll exactly once in the credited defeat, without force-selecting a pet,
// dismounting a rider or saving an unfinished kill.
export function rareCompanion(g){
  const s=g.s,c=s.companions
  if(owns(s,'starling'))return false
  c.hunts++
  if(c.hunts<32&&hash(s.seed,s.r,s.i,s.j,s.kills,c.hunts,807)%32)return false
  c.roster.push({id:'starling',kind:'starling',name:'Nova',bond:10,energy:100,cooldown:0,order:'help',variant:0})
  g.emit('toast','A comet starling joined you! Open Companions to call Nova.')
  return true
}
function recruit(g,kind,id=kind,name=kinds[kind].name,v=0){
  const c=g.s.companions,spec=kinds[kind]
  const member={id,kind,name,bond:10,energy:100,cooldown:0,order:'help',variant:v}
  if(spec.slots)member.saddle={}
  c.roster.push(member)
  if(!c.riding)c.active=id
  g.train(spec.skill,16)
  return save(g,name+' joined your party','level')
}
const inTown=g=>!g.s.inside&&(g.zone.type==='harbor'||wards.includes(g.zone.type)||!!g.zone.estateName)
export function hatchTrophy(g,kind){
  const i=pets.findIndex(p=>p.kind===kind)
  if(i<0||g.s.ledger?.scales[i]!==28||owns(g.s,kind))return false
  return recruit(g,kind)
}
export function adopt(g,kind){
  if(!Object.hasOwn(stable,kind)||owns(g.s,kind))return false
  if(!inTown(g))return fail(g,'Visit a town or village to adopt')
  if(!transfer(g.s,stable[kind].cost))return fail(g,'Need '+describe(stable[kind].cost))
  return recruit(g,kind)
}

// Only the active mount's bags are in reach. Pack debits reserve worn gear,
// and withdrawals check the backpack limit before touching the mount.
function saddleError(s,o,id,withdraw,count){
  const held=o.saddle[id]||0
  if(withdraw){
    if(count>held)return 'Not enough in saddlebags'
    if(!fitsPack(s,{[id]:count}))return packFull
  }else{
    if(!held&&Object.keys(o.saddle).length>=kinds[o.kind].slots)return 'Saddlebags full'
    if(held+count>1e9)return 'Stack full'
  }
  return ''
}
export function moveSaddle(g,id,withdraw=false,count=1){
  const s=g.s,o=active(s)
  if(!o?.saddle||!knownStack(s,id)||!Number.isSafeInteger(count)||count<=0)return false
  const error=saddleError(s,o,id,withdraw,count)
  if(error)return fail(g,error)
  const delta=withdraw?count:-count
  if(!adjustStack(s,id,delta))return false
  o.saddle[id]=(o.saddle[id]||0)-delta
  if(!o.saddle[id])delete o.saddle[id]
  return save(g,(withdraw?'Took ':'Stowed ')+count+' × '+g.itemName(id))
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
  if(!transfer(s,spec.cost))return fail(g,'Need '+describe(ingredientPlan(s,spec.cost)))
  if(kind==='drake'){
    s.companions.egg=75
    return save(g,'The sky egg is warming · 75s')
  }
  return recruit(g,kind)
}
const baitCost={shroom:1,flower:1}
function baitError(s){
  if(!afford(s,baitCost))return 'Need '+describe(ingredientPlan(s,baitCost))
  return fitsPack(s,{bait:1},costPlan(s,baitCost))?'':packFull
}
export function mixBait(g){
  const error=baitError(g.s)
  if(error)return fail(g,error)
  if(!transfer(g.s,baitCost,{bait:1}))return false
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
  if(!o||!kinds[o.kind].speed)return fail(g,'Bring a horse, donkey, elk or sky drake to ride')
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

function exert(o){
  o.energy=value(o.energy-1.5)
  o.bond=value(o.bond+.6)
}
function help(g,o){
  const s=g.s,spec=kinds[o.kind]
  if(spec.finds){
    const minute=s.minutes%1440,night=minute<300||minute>=1260
    let closest=spec.reach*(o.kind==='owl'&&night?2:1),item
    for(const obj of g.zone.objects){
      if(obj.gone||obj.story||obj.relief||obj.saga||!spec.finds.includes(obj.kind))continue
      const d=distance(obj,s)
      if(d<closest&&fitsPack(s,{[harvestStack(s,obj)]:1})){item=obj;closest=d}
    }
    if(!item||!g.canRest()||!g.canRest(g.zone,item))return false
    // Gathering immediately saves the harvest. Save the helper's expense in
    // the same snapshot, rolling it back if a cavern wall blocks the path.
    const {bond,energy}=o
    o.cooldown=spec.delay
    exert(o)
    g.gather(item,true)
    if(!item.gone){o.bond=bond;o.energy=energy;o.cooldown=0;return false}
    const duration=.45+distance(g.trailPet,item)/180
    g.trailPet.leap={x:item.x,y:item.y,until:g.time+duration,duration}
    return true
  }else if(o.kind==='briarling'){
    if(s.hp>=g.max)return false
    g.heal(Math.min(g.max-s.hp,6))
    o.cooldown=25
  }else if(o.kind==='nimbusling'||o.kind==='starling'){
    if(s.adventure.stamina>=80)return false
    s.adventure.stamina=value(s.adventure.stamina+8)
    g.pop(s,'+8 stamina','#9cffe2')
    o.cooldown=12
  }else if(o.kind==='veilling'){
    if(s.adventure.mana>=g.maxMana)return false
    const n=Math.min(6,g.maxMana-s.adventure.mana)
    s.adventure.mana+=n
    g.pop(s,'+'+Math.floor(n)+' mana','#8fbaff')
    o.cooldown=20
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
  }else if(o.kind==='lynx'||o.kind==='recruit'||o.kind==='furnaceling'){
    const enemy=g.zone.objects.find(e=>monsters.includes(e.kind)&&!e.gone&&!e.boss&&!e.champion&&e.hp>1&&distance(e,s)<64&&(e.alert>g.time||e.state==='windup'))
    if(!enemy||s.adventure.stealth)return false
    const damage=Math.min(enemy.hp-1,(o.kind==='furnaceling'?8:o.kind==='lynx'?6:4)+Math.floor(o.bond/20))
    enemy.hp-=damage;enemy.hit=.16
    g.living?.hit?.(g,enemy)
    g.pop(enemy,'−'+damage,'#93ffda')
    g.fx.push({x:enemy.x,y:enemy.y-5,nova:13,ttl:.32,life:.32,color:'#afffe2'})
    o.cooldown=o.kind==='lynx'?3.8:3
    if(g.trailPet)g.trailPet.leap={x:enemy.x,y:enemy.y,until:g.time+.45}
  }else return false
  exert(o)
  return true
}

function follow(g,o,dt){
  const {s,zone,time}=g
  const gap=kinds[o.kind].speed?37:30
  // Facing sets the initial side only. Steering or aiming in place
  // should never send the companion around the courier.
  if(g.trailPet?.id!==o.id||g.trailPet.key!==zone.key){
    const heading=Math.atan2(g.face[1],g.face[0])+Math.PI-.38
    const x=s.x+Math.cos(heading)*gap,y=s.y+Math.sin(heading)*gap
    g.trailPet={id:o.id,key:zone.key,x,y,left:x>s.x,lastX:s.x,lastY:s.y}
  }
  const p=g.trailPet
  const x=p.x-s.x,y=p.y-s.y,d=Math.hypot(x,y)
  const vx=s.x-p.lastX,vy=s.y-p.lastY
  p.lastX=s.x;p.lastY=s.y
  let dx=0,dy=0
  if(d>gap){
    const pull=(1-gap/d)*(1-Math.exp(-9*dt))
    dx=-x*pull;dy=-y*pull
    p.aside=null
  }else if(x*vx+y*vy>0){
    // Step to the nearer side when the courier doubles back. Keep
    // that choice through the pass, even if the thumbstick wobbles.
    const step=Math.hypot(vx,vy)
    if(!p.aside){
      const sign=y*vx<x*vy?-1:1
      p.aside={x:-vy/step*sign,y:vx/step*sign}
    }
    const room=gap*.8-(x*p.aside.x+y*p.aside.y)
    const slide=Math.min(step,Math.max(0,room))
    dx=p.aside.x*slide;dy=p.aside.y*slide
  }else p.aside=null
  p.moving=Math.hypot(dx,dy)>8*dt
  if(Math.abs(dx)>8*dt)p.left=dx<0
  p.x+=dx;p.y+=dy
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
  if(!o.cooldown&&fed(o)&&o.order==='help'&&o.kind!=='drake'&&!o.saddle&&time>=(p.check||0)){
    p.check=time+.5;help(g,o)
  }
  // The pose belongs to the trail sprite. Care, orders and cooldowns
  // continue as usual, and walking or a defensive leap wakes it at once.
  p.animation=''
  if(g.walking||p.moving||p.leap||c.riding||o.kind==='recruit'){
    p.watch=null
    p.restedAt=time
    return
  }
  p.restedAt??=time
  const idle=time-p.restedAt,minute=s.minutes%1440
  if(idle<1)return
  const watch=forecastWatch(s)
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
  starling:['#23307d','#664bd6','#ea73e1','#99f0ff','#fff6a8'],
  ...Object.fromEntries(pets.map(p=>[p.kind,p.colors])),
  dog:['#66313f','#a75035','#df863c','#ffbf61','#fff1c2'],
  cat:['#413267','#635b91','#9c91c7','#d1c5ee','#fff5e6'],
  hare:['#775484','#977fa8','#e5cff1','#fff8ed','#ffb6c3'],
  horse:['#57213a','#994234','#c7603c','#ff994c','#ffe1a5'],
  donkey:['#3e324d','#675877','#988999','#cfbdb9','#ffebc9'],
  dragonfly:['#314480','#347a9a','#54e5da','#91f5ed','#fffac2'],
  eagle:['#632c42','#994136','#dd7840','#ffba65','#fff2c7'],
  owl:['#422552','#685180','#ac86aa','#e4acc1','#ffecae'],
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
  const mount=!!kinds[kind].speed,saddled=pose==='saddle'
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
  if(kind==='dragonfly'){
    const y=asleep?5:10+up
    // Linked iridescent tail and two pairs of separately hinged wings.
    for(let i=0;i<7;i++){
      const a=y-2+round(i*i*.09)+round(up*i/6)
      dot(15-i*2,a+2,4,5,N);dot(15-i*2,a+1,3,3,i%2?B:A);dot(16-i*2,a+1,1,2,C)
    }
    for(let i=0;i<4;i++){
      const lift=asleep?0:[6,10,5,-3][f]
      const dx=[-11,8,-12,-6][i],dy=i<2?lift:lift-4
      const tint=i<2?'#8177ce':D
      for(let j=0;j<=10;j++){
        const x=16+dx*j/10,b=y+1+dy*j/10,r=j===10?1:j>4?2:1
        dot(x,b+r+1,2,r*2+3,N);dot(x,b+r,2,r*2+1,tint);dot(x,b+r,2,1,E)
      }
    }
    oval(17,y,5,4,N);oval(17,y,4,3,B);dot(15,y+2,4,1,D)
    oval(23,y+2,5,5,N);oval(23,y+2,4,4,C)
    oval(25,y+2,3,3,N);if(!asleep)dot(25,y+4,2,2,E)
    dot(20,y+4,2,2,D);dot(20,y,2,2,gold)
  }else if(kind==='eagle'||kind==='owl'){
    const owl=kind==='owl',y=asleep?7:9+up
    const lift=asleep?-4:[8,10,4,-4][f]
    // Fan out the flight feathers from the shoulder on each beat.
    for(let i=0;i<4;i++){
      const x=8+i*2,h=y+lift-i*2+3
      line(x,h,14,y+3,N);line(x,h-1,14,y+2,C)
      line(x,h-2,14,y+1,B);line(x,h-3,14,y,N)
      dot(x,h-1,3,1,D)
    }
    for(const x of [13,18]){dot(x,y-4,4,3,N);dot(x+1,y-5,2,1,gold)}
    oval(15,y,9,6,N);oval(15,y,8,5,B);oval(18,y-1,5,3,D)
    for(const x of [14,17,20])dot(x,y-2,1,2,A)
    for(let i=0;i<5;i++){
      const x=3+i*2,h=y+lift+2-i*2
      line(x,h,15,y+4,N);line(x,h-1,15,y+3,C)
      line(x,h-2,15,y+2,B);line(x,h-3,15,y+1,A)
      dot(x,h-1,2,2,i%2?D:E)
    }
    const h=y+3+(shake?up:0)
    if(owl){
      for(let i=0;i<6;i++){
        dot(14,h+8-i,i+1,1,N);dot(28-i,h+8-i,i+1,1,N)
        if(i>1){dot(15,h+8-i,i-1,1,C);dot(28-i,h+8-i,i-1,1,C)}
      }
      oval(21,h,8,7,N);oval(21,h,7,6,C)
      for(const x of [18,24]){
        oval(x,h,3,4,E);oval(x,h,2,asleep?1:3,N)
        if(!asleep)dot(x,h+1,2,2,gold)
      }
      dot(21,h-1,2,2,gold);dot(21,h-3,1,1,A)
    }else{
      oval(22,h,6,6,N);oval(22,h,5,5,E)
      dot(18,h,4,4,D);dot(24,h+1,3,asleep?1:3,N)
      if(!asleep)dot(25,h+1,1,1,E)
      line(22,h+2,27,h+3,B)
      dot(26,h-1,5,3,N);dot(27,h-1,3,2,gold);dot(29,h-3,2,2,N);dot(29,h-3,1,1,D)
    }
  }else if(kinds[kind].bossPet){
    const y=asleep?7:10+up,h=asleep?0:[2,0,-2,0][f]
    if(kind==='starling'&&!asleep)for(const [x,t] of [[4,0],[11,2],[26,3]]){
      const a=y+((t+f)%4)*3-5
      dot(x,a,1,3,E);dot(x-1,a+1,3,1,D)
    }
    for(const dir of [-1,1]){
      const x=16+dir*6
      for(let i=0;i<6;i++)line(x,y-3+i,x+dir*(8-i),y+5+h-i,i===0?N:i<3?B:D)
      dot(x+dir*8,y+8+h,1,2,E)
      for(let i=0;i<7;i++)dot(x+Math.floor(dir*i/2)-1,y+3+i,3,1,N)
      for(let i=0;i<6;i++)dot(x+Math.floor(dir*i/2),y+3+i,1,1,i<2?B:gold)
    }
    oval(16,y,7,7,N);oval(16,y,6,6,A);oval(16,y+1,6,5,C)
    oval(16,y+1,5,3,N)
    for(const x of [13,18])dot(x,y+1,2,asleep?1:3,D)
    dot(11,y-3,11,2,B);dot(14,y-4,5,2,gold);dot(16,y-4,1,3,E)
    for(let i=-1;i<=1;i++)dot(15+i*3,y+6,2,3-Math.abs(i),gold)
    dot(12,y+5,8,2,gold);dot(15,y+6,2,2,E)
  }else if(kind==='wisp'){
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
    const dragon=kind==='drake',cat=kind==='lynx'||kind==='cat',pack=!!kinds[kind].slots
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
    }else if(pack){
      for(let i=0;i<10;i++){
        const tx=12-round(Math.sqrt(i)*2)+round(i*up*.22)
        dot(tx-2,y+3-i,kind==='horse'?6:3,3,N)
        dot(tx-1,y+3-i,kind==='horse'?4:1,2,B)
        dot(tx-1,y+3-i,1,1,D)
      }
      if(kind==='donkey')oval(6+2*up,y-7,2,2,A)
    }else if(mount){
      line(11,y+1,6,y+5+up,N);line(11,y,6,y+4+up,C);line(11,y,7,y+3+up,D)
    }else if(kind==='hare'){
      oval(6,y+1,3,3,N);oval(6,y+1,2,2,D)
    }else if(kind==='dog'||kind==='cat'){
      const tail=kind==='cat'?10:6
      for(let j=0;j<=tail;j++){
        const a=round(8-j*.9+Math.max(0,j-7)*2+up*j*.2)
        dot(a,y+j,4,4,N);dot(a+1,y+j-1,2,2,j>tail-2?E:j%3?C:A)
      }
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
      if(pack){
        for(let i=0;i<8;i++){
          const mx=head-6-round(i*(saddled?.66:.42))
          dot(mx-2,cy+4-i,5,5,N);dot(mx-1,cy+4-i,4,4,A);dot(mx-1,cy+4-i,1,2,B)
        }
        const width=kind==='horse'?8:11
        dot(11,y+5,width+2,10,N);dot(12,y+4,width,8,'#a95349')
        dot(12,y+4,width,3,'#e38243');dot(12,y+2,width,1,gold)
        dot(15,y+2,3,4,A);dot(16,y+1,1,2,E)
      }
      if(kind==='elk')for(const d of [0,5]){
        const ax=head-(saddled?4:7)+d
        line(ax,cy+4,ax-3,cy+10,N);line(ax-3,cy+10,ax-1,cy+15,N)
        line(ax-3,cy+10,ax-8,cy+13,N);line(ax-8,cy+13,ax-8,cy+17,N)
        line(ax+1,cy+4,ax-2,cy+10,gold);line(ax-2,cy+10,ax,cy+15,E)
        line(ax-2,cy+10,ax-7,cy+13,gold);line(ax-7,cy+13,ax-7,cy+17,E)
      }
    }
    const r=mount?6:5
    if(kind==='donkey'||kind==='hare')for(const ear of [head-4,head+1]){
      const e=cy+r+2
      for(let i=0;i<7;i++){
        const tx=ear-round(i*(ear<head?.62:.2))
        dot(tx-1,e+i-2,4,4,N);dot(tx,e+i-3,2,3,C);dot(tx,e+i-4,1,1,'#eb98a0')
      }
    }
    if(kind!=='dog')for(const ear of [head-4,head+2])for(let n=0;n<5;n++){
      dot(ear-1,cy+r+3-n,n+1,1,N)
      if(n>0)dot(ear,cy+r+3-n,n,1,dragon?D:cat?A:C)
    }
    oval(head,cy,r,r,N);oval(head,cy,r-1,r-1,C)
    dot(head-3,cy+3,5,1,D);dot(head-4,cy+2,3,1,D)
    if(kind==='dog'){
      oval(head-4,cy+up,3,5,N);oval(head-4,cy+up,2,4,A);dot(head-5,cy+2+up,2,3,B)
      dot(head,cy+3,2,4,E);if(!asleep)dot(head+4,cy-4,2,2,'#ff7687')
    }
    if(kind==='hare'){oval(12,y+1,5,5,N);oval(12,y+1,4,4,D);dot(9,y+1,3,3,C)}
    if(pack){dot(head,cy+4,2,4,E);dot(head-1,cy+2,3,1,E)}
    if(cat){line(head-4,cy+3,head-2,cy+2,A);line(head-4,cy+1,head-3,cy,A)}
    oval(head+r-1,cy-2,mount?4:3,2,N)
    dot(head+2,cy-1,mount?6:4,2,dragon?D:E)
    dot(head+r+1,cy,2,2,N)
    if(asleep||itch)dot(head+1,cy,3,1,N)
    else{dot(head+1,cy+1,3,3,N);dot(head+2,cy+1,1,1,E)}
    if(kind==='cat'){
      for(const i of [11,14,17])dot(i,y+3,1,3,A)
      if(!asleep)dot(head+2,cy,1,1,'#5fffb3')
      dot(head-1,cy-1,3,1,E);dot(head-2,cy-3,3,1,E)
    }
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
    const float=pose!=='sleep'&&(kind==='wisp'||kind==='drake'||kinds[kind].flies)
    dot(x-8,y-1,17,2,'#24173060')
    if(float&&kinds[kind].flies)y-=8+2*Math.sin(3*t)
    if(kind==='hare'&&game.trailPet?.moving)y-=[0,3,4,1][f]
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
      const remaining=p.leap?.until>time&&!noMotion?.matches?(p.leap.until-time)/(p.leap.duration||.45):0
      const leap=Math.sin(remaining*Math.PI)
      const x=leap?p.x+(p.leap.x-p.x)*leap:p.x
      const height=kinds[o.kind].flies?-8:kinds[o.kind].finds?2:9
      const y=leap?p.y+(p.leap.y-p.y-height)*leap:p.y
      const pose=leap||noMotion?.matches?'':p.animation
      const rate=pose==='sleep'?1.5:o.kind==='dragonfly'?15:leap||p.moving||pose==='shake'||pose==='scratch'?8:4
      const facing=leap?(remaining>.5?x<p.x:x>p.x):p.left
      show(o.kind,x+ox,y+oy,facing,Math.floor(t*rate)%4,o.variant,pose)
      if(leap&&remaining<.5&&kinds[o.kind].finds){
        const sx=x+ox+(facing?-12:12),sy=y+oy-12-(kinds[o.kind].flies?8:0)
        dot(sx-2,sy,5,1,'#ffce58');dot(sx,sy-2,1,5,'#ffce58');dot(sx,sy,1,1,'#fffed7')
      }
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
  function stableCards(){
    const here=inTown(g)
    const title=element('div','','stableTitle')
    title.append(element('span',here?'Town stable':'Visit a town or village to adopt outdoors'),element('b',s.bag.coin+' crowns'))
    const list=element('div','','stableList')
    body.append(title,list)
    for(const [kind,spec] of Object.entries(stable)){
      const owned=owns(s,kind),cost=spec.cost.coin
      const row=element('div','','stableCard')
      const info=element('div',spec.title)
      info.append(element('div',spec.work,'desc'))
      const action=btn(owned?'In party':'Adopt · '+cost,()=>{if(adopt(g,kind))draw('Party')},owned||!here||!afford(s,spec.cost),!owned)
      action.setAttribute('aria-label',owned?spec.title+' in party':'Adopt '+spec.title+' for '+cost+' crowns')
      const portrait=element('div','','stablePortrait')
      portrait.append(companionArt(kind),element('span',spec.name))
      const stats=element('div','','stableStats')
      stats.append(element('b',spec.slots?spec.slots+' slots':'Forages · '+spec.delay+'s'),action)
      info.append(stats)
      row.append(portrait,info)
      list.append(row)
    }
  }
  function bags(mount){
    const layout=element('div','','saddleLayout')
    body.append(layout)
    let withdraw=false,filter='All',selected
    function refresh(scroll=0){
      const backpack=stacks(s),stored=Object.entries(mount.saddle).map(([id,count])=>({id,count}))
      const list=(withdraw?stored:backpack).filter(item=>filter==='All'||item.id.startsWith('gear:')===(filter==='Gear'))
      const chosen=list.find(({id})=>id===selected)||list[0]
      selected=chosen?.id
      layout.replaceChildren()
      function tabs(labels,current,action){
        const bar=element('div','','tabs')
        labels.forEach((label,i)=>{
          const b=btn(label,()=>action(i))
          if(i===current)b.className='current'
          bar.append(b)
        })
        return bar
      }
      const dir=tabs(['Backpack '+backpack.length+'/'+capacity(s),mount.name+' '+stored.length+'/'+kinds[mount.kind].slots],Number(withdraw),i=>{
        withdraw=i===1;selected=null;refresh()
      })
      const filters=['All','Goods','Gear']
      const choices=tabs(filters,filters.indexOf(filter),i=>{filter=filters[i];selected=null;refresh()})
      const grid=element('div','','saddleSlots'),details=element('div','','saddleDetails')
      layout.append(dir,choices,grid,details)
      for(const {id,count} of list){
        const b=btn('',()=>{selected=id;refresh(grid.scrollTop)})
        b.className='saddleSlot'
        b.title=g.itemName(id)+' × '+count
        b.setAttribute('aria-label',b.title)
        b.setAttribute('aria-pressed',id===selected)
        b.append(itemArt(id),element('span',String(count)))
        grid.append(b)
      }
      if(!chosen){
        grid.append(element('div',filter==='All'?'Empty':'No '+filter.toLowerCase(),'desc'))
        details.append(companionArt(mount.kind),element('span',withdraw?'Select Backpack to stow items.':'Select '+mount.name+' to take items.','desc'))
        return
      }
      const {id,count}=chosen
      const move=n=>()=>{
        if(active(s)===mount&&moveSaddle(g,id,withdraw,n))refresh(grid.scrollTop)
      }
      const verb=withdraw?'Take':'Store'
      const error=saddleError(s,mount,id,withdraw,1)
      const actions=element('div','','actions')
      actions.append(btn(verb+' 1',move(1),!!error,true),btn(verb+' all',move(count),count===1||!!saddleError(s,mount,id,withdraw,count)))
      details.append(itemArt(id),element('span',g.itemName(id)+' × '+count),
        element('div',error||(withdraw?'To backpack':'To '+mount.name+'’s saddlebags'),'desc'),actions)
      grid.scrollTop=scroll
    }
    refresh()
  }
  function draw(tab,scroll=0){
    body.replaceChildren()
    const nav=element('div','','tabs petTabs')
    const pages=['Party','Stable','Tame','Hatch & build']
    if(active(s)?.saddle)pages.splice(1,0,'Bags')
    for(const name of pages){
      const b=btn(name,()=>draw(name))
      if(name===tab)b.className='current'
      nav.append(b)
    }
    body.append(nav)
    const update=action=>()=>{const scroll=body.scrollTop;action();draw(tab,scroll)}
    if(tab==='Bags')bags(active(s))
    else if(tab==='Stable')stableCards()
    else if(tab==='Party'){
      const partner=active(s)
      head(partner?partner.name+' · '+(c.riding?flying(g)?'Flying':'Riding':partner.saddle||partner.order==='follow'?'Following':'Helping'):'Your traveling party')
      if(!c.roster.length)note('Adopt from the Stable in town or look for a rose heart above a wild animal. Ask residents about hiring a traveling partner.')
      note('Workshop · '+s.workshop.rations+' rations · '+s.workshop.parts+' parts. Switch companions to rest one at home. Bond improves their skills.')
      for(const o of [...c.roster].sort((a,b)=>(b===partner)-(a===partner))){
        const spec=kinds[o.kind],withYou=o===partner
        const ability=spec.speed&&withYou
        const actions=[btn(withYou?'Send home':'Bring along',update(()=>selectCompanion(g,withYou?null:o.id)),false,!withYou)]
        if(ability)actions.unshift(btn(c.riding?'Dismount':o.kind==='drake'?'Fly':'Ride',()=>{
          if(ride(g))close()
        },!c.riding&&(!fed(o)||!!s.inside),true))
        if(withYou&&o.saddle)actions.unshift(btn('Saddlebags · '+Object.keys(o.saddle).length+'/'+spec.slots,()=>draw('Bags'),false,true))
        if(withYou&&!o.saddle&&o.kind!=='drake')actions.push(btn(o.order==='help'?'Follow only':'Help me',update(()=>{
          o.order=o.order==='help'?'follow':'help';save(g)
        })))
        const bot=o.kind==='beetle'
        actions.push(btn(bot?'Service · 1 part':'Feed · 1 ration',update(()=>care(g,o.id)),o.energy>=100||!(bot?s.workshop.parts:s.workshop.rations)))
        actions.push(btn('Train · 1 ration',update(()=>care(g,o.id,true)),o.energy<12||o.bond>=100||!s.workshop.rations))
        const status=o.saddle&&!withYou?' '+Object.keys(o.saddle).length+' stacks stored. Bring along to open bags.':
          spec.finds?' Collects when safe every '+spec.delay+'s.':''
        card(companionArt(o.kind,0,false,o.variant),o.name+' · '+spec.title,
          'Bond '+Math.floor(o.bond)+'% · Energy '+Math.ceil(o.energy)+'% · '+spec.trait+'. '+traits[spec.trait]+' '+spec.work+status,actions)
      }
      if(!c.roster.length)body.append(btn('Find an animal',()=>draw('Tame'),false,true))
    }else if(tab==='Tame'){
      const animal=wildlifeNear(g)
      head('Hunting Lv. '+rank(s,'hunting')+' · Trail bait · '+s.workshop.bait)
      const plan=ingredientPlan(s,baitCost),cap=Object.keys(plan).find(id=>raw[id]?.base==='shroom')
      const error=baitError(s)
      card(cap?cargoArt(cap,raw):icon('shroom'),'Mix bait',describe(plan)+'. '+(error===packFull?error:'Scout tracks in Stealth training for more bait.'),[
        btn('Mix one',update(()=>mixBait(g)),!!error)])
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
        card(companionArt(kind),spec.title,spec.work+' '+describe(ingredientPlan(s,spec.cost)),[
          btn(label,()=>{if(createCompanion(g,kind))draw(kind==='drake'?tab:'Party')},!!waiting||owned||!afford(s,spec.cost))])
      }
      card(companionArt('recruit'),'Trail partner','Hire a willing resident for 32 crowns in conversation. You can recruit three different people.')
    }
    body.scrollTop=scroll
  }
  draw(c.roster.length?'Party':c.egg?'Hatch & build':inTown(g)?'Stable':'Tame')
}

export function companionPages(){
  return species.map(kind=>{
    const spec=kinds[kind]
    const stats={Personality:spec.trait,Cost:kind==='starling'?'Rare boss reward':spec.bossPet?'Guardian egg':describe(spec.cost),Care:kind==='beetle'?'1 part':'1 workshop ration'}
    if(wild.includes(kind)){
      stats.Hunting='Level '+spec.level+' · Defeat enemies or mix bait to train'
      stats.Sightings='Rare · Search separate wilderness regions for a rose heart'
    }
    if(spec.speed)stats.Speed=Math.round((spec.speed-1)*100)+'% faster, plus 4% per 25 bond'
    if(spec.slots)stats.Saddlebags=spec.slots+' stacks. Bring along and open Bags to move backpack items and spare gear. Each mount keeps its cargo when sent home.'
    if(spec.finds)stats.Foraging='One harvest every '+spec.delay+' seconds within '+spec.reach+' px. Keep energy and pack space available. Follow only pauses collection. Helpers wait while enemies are close.'
    return {id:'companion-'+kind,name:spec.title,category:kind==='recruit'?'People':'Creatures',
      art:['entity','companion-'+kind,0,0],description:traits[spec.trait]+' '+spec.work+' Energy falls while exploring. Feed or service your companion to restore it.',
      stats,source:spec.source+' Open Companions to bring one partner at a time.'}
  })
}

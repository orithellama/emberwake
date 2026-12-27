import {available,costPlan,ingredientPlan,raw,localYield} from './harvests.js'
import {cargoArt} from './cargo.js'
import { W, H, distance, monsters, solid, zoneKey, fixedBox } from './world.js'
import { walkable, surfaceAt } from './art/terrain.js'
import { landscape, onRoute } from './art/continents.js'
import { footprint } from './art/footprints.js'
import { actor } from './art/actors.js'
import { icon } from './art/icons.js'
import { paving } from './districts.js'
import { rest, nourish } from './adventure.js'
import { updateNight, nightRules } from './night.js'
import { fitsPack, packFull } from './pack.js'

const plans={
  fire:{name:'Campfire',size:10,cost:{wood:2},icon:'fire',prompt:'Rest',help:'Light a fire, set a checkpoint and shelter from night hunters. Rest beside it to cook your catch.'},
  tent:{name:'Trail tent',size:20,cost:{wood:5,flower:2},icon:'moon',prompt:'Enter tent',help:'Sleep from nightfall until dawn for one glowshroom, or bind your checkpoint to the tent.'},
  chest:{name:'Supply chest',size:13,cost:{wood:4,ore:2},icon:'bag',prompt:'Open supplies',help:'Leave up to 40 supplies here. Retrieve them at this chest, or pack it up to reclaim its contents.'},
  rack:{name:'Drying rack',size:16,cost:{wood:3,flower:2},icon:'shroom',prompt:'Dry provisions',help:'Dry two glowshrooms for two hours. Eat the ration on site to ease hunger and restore 22 HP.'},
  bench:{name:'Work bench',size:18,cost:{wood:6,ore:3},icon:'hammer',prompt:'Work at bench',help:'Open crafting, or hone your weapon for one star ore. Honing adds two attack for one game hour and replaces a blessing.'},
  snare:{name:'Briar snare',size:11,cost:{wood:2,ore:1,flower:1},icon:'skull',prompt:'Check snare',help:'Stun a passing monster for four seconds. Reset with a sunleaf. Champions and guardians are immune.'}
}
const types=Object.keys(plans)
// Quick camp is a layout, not a seventh kind of saved structure. Each piece
// keeps its own interactions, animation, checkpoint and packing rules.
const catalog={...plans,camp:{
  name:'Quick camp',help:'Pitch a tent beside a fire, set your checkpoint and return to play.',
  cost:{wood:plans.fire.cost.wood+plans.tent.cost.wood,flower:plans.tent.cost.flower}
}}
const choices=Object.keys(catalog)
function layout(type,x,y,flip){
  return type==='camp'?[{type:'tent',x:x+(flip?32:-32),y:y-24},{type:'fire',x,y}]:[{type,x,y}]
}
const goods={wood:'Heartwood',ore:'Star ore',flower:'Sunleaf',shroom:'Glowshroom',crystal:'Aether',potion:'Tonic'}
const supplyNames={...goods,...Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v.name]))}
const costText=cost=>Object.entries(cost).map(([k,n])=>n+' '+supplyNames[k].toLowerCase()).join(' · ')
const validType=type=>typeof type==='string' && Object.hasOwn(plans,type)
const integer=(n,max)=>Number.isInteger(n)&&Math.abs(n)<=max
const clamp=(n,max)=>Math.max(0,Math.min(max,n))
const sameArea=(z,p)=>p.r===z.r&&p.i===z.i&&p.j===z.j&&!z.inside
const here=(game,o)=>!!o?.camp&&game.zone.objects.includes(o)&&records(game.s).includes(o.camp)&&distance(game.s,o)<36
const total=p=>Object.values(p.stash).reduce((n,v)=>n+v,0)
const tile=p=>zoneKey(p.r,p.i,p.j)
const tag=p=>tile(p)+'@outpost-'+p.x+'-'+p.y
const saved=new WeakMap()

export function buildPages(){
  return [{id:'outdoor-building',name:'Build mode',category:'Guides',art:['icon','hammer'],
    description:'Press Z outdoors. Quick camp pitches a tent and lights a fire for 7 timber and 2 flowers. Quick camp sets a checkpoint and exits placement. Pack the pieces separately. Choose Village for permanent buildings and villagers.',
    source:'Use Find spot or aim on open ground. Mint means ready. Click or tap Place to build. Dismantle a structure to recover half its timber and ore, rounded down.',
    stats:{Move:'WASD or arrows',Plan:'1–7',Turn:'R','Find spot':'F',Confirm:'Enter or Place',Dismantle:'X',Exit:'Done, Esc or Z'}},
    ...types.map(type=>{
      const p=plans[type]
      return {id:'outpost-'+type,name:p.name+' · Camp',category:'Crafting',art:['icon',p.icon],description:p.help,
        source:'Choose '+p.name+' in Build mode. Use the finished structure up close.',stats:{Cost:costText(p.cost),Range:'128 px'}}
    })]
}

// Retain only validated construction data. Runtime objects, art and action
// handlers are rebuilt from the plan, never copied from an imported file.
function records(s){
  if(saved.has(s)&&saved.get(s)===s.outposts)return s.outposts
  const list=[],known=new Set()
  for(const p of Array.isArray(s.outposts)?s.outposts.slice(0,256):[]){
    if(!validType(p?.type)||!integer(p.r,3)||p.r<0||!integer(p.i,1e7)||!integer(p.j,1e7)||
       !integer(p.x,W/2-plans[p.type].size-3)||!integer(p.y,H/2-18)||known.has(tag(p)))continue
    known.add(tag(p))
    const entry={r:p.r,i:p.i,j:p.j,x:p.x,y:p.y,type:p.type,flip:p.flip===true}
    if(p.type==='chest'){
      entry.stash={}
      for(const k of Object.keys(supplyNames))entry.stash[k]=integer(p.stash?.[k],40)?clamp(p.stash[k],40-total(entry)):0
    }
    if(p.type==='fire'&&Number.isFinite(p.litAt)&&p.litAt>=0&&p.litAt<=s.minutes)entry.litAt=p.litAt
    if(p.type==='rack')entry.ready=Number.isFinite(p.ready)&&p.ready>0&&p.ready<=s.minutes+120?p.ready:0
    if(p.type==='snare')entry.armed=p.armed===true
    list.push(entry)
  }
  s.outposts=list
  saved.set(s,list)
  return list
}
function model(p){
  return {x:p.x,y:p.y,id:tag(p),kind:p.type==='fire'?'fire':'camp',camp:p,prompt:plans[p.type].prompt}
}
export function populateCamp(s,z){
  if(z.inside)return
  const entries=records(s).filter(p=>sameArea(z,p))
  // Legacy saves allow a single quick-craft fire per zone. The newest
  // outpost fire appears there too so it can be chosen in the respawn menu.
  const fire=s.camps?.[z.key]
  if(fire?.outpost===true)z.objects=z.objects.filter(o=>!o.placed||o.id!==z.key+'@camp')
  function restore(p,type){
    // A new building, route, cliff face or channel can cover an existing camp.
    // Move the existing record intact, preserving stash, timers and fuel.
    const size=plans[type].size
    const blocked=z.objects.some(o=>!o.gone&&(o.doorway||o.role==='archive')&&
      Math.hypot(o.x-p.x,(o.y-p.y)*1.24)<(solid[o.kind]||6)+size+20)
    if(z.continent&&(blocked||!walkable(p.x,p.y,z.seed,'',z)||onRoute(z,p.x,p.y))){
      for(let n=1;n<=480;n++){
        const x=Math.round(p.x+Math.cos(n*2.4)*n),y=Math.round(p.y+Math.sin(n*2.4)*n)
        if(!integer(x,W/2-size-3)||!integer(y,H/2-18))continue
        if(!walkable(x,y,z.seed,'',z)||clearance(z,type,x,y,p===fire))continue
        if(entries.some(o=>o!==p&&distance(o,{x,y})<size+plans[o.type].size+5))continue
        if(type==='fire'&&fire?.outpost&&fire.x===p.x&&fire.y===p.y)Object.assign(fire,{x,y})
        const respawn=s.respawn
        if(respawn&&sameArea(z,respawn)&&!respawn.inside&&distance(p,respawn)<=7){
          Object.assign(respawn,{x,y:y+(p===fire?3:6)})
        }
        Object.assign(p,{x,y})
        return true
      }
    }
    return false
  }
  if(fire&&!fire.outpost&&Number.isFinite(fire.x)&&Number.isFinite(fire.y)&&restore(fire,'fire')){
    const placed=z.objects.find(o=>o.placed&&o.id===z.key+'@camp')
    if(placed)Object.assign(placed,{x:fire.x,y:fire.y})
  }
  for(const p of entries){
    if(z.objects.some(o=>o.id===tag(p)))continue
    restore(p,p.type)
    z.objects.push(model(p))
  }
}

function site(game,type,x,y){
  const {s,zone:z}=game
  if(!validType(type))return 'Unknown plan'
  if(z.inside||z.moon||z.shop||z.cabin||s.inside)return 'Find open ground outdoors'
  if(!sameArea(z,s)||game.fallen||game.victory)return 'Cannot build now'
  const {size}=plans[type], p={x,y}
  if(!integer(x,W/2-size-3)||!integer(y,H/2-18))return 'Keep inside this area'
  if(distance(s,p)>128)return 'Move closer to the site'
  if(distance(s,p)<size+6)return 'Leave room to stand'
  if(records(s).length>=256)return 'Pack up an old camp first'
  return clearance(z,type,x,y)
}
function clearance(z,type,x,y,replacing=false){
  const {size}=plans[type]
  // Match the entire 26×27 sprite, including the flame above the logs.
  if(type==='fire'&&z.continent){
    if(!landscape.clearBase(z,x,y,size,[13,27]))return 'Find level, dry land off paths and bridges'
    if(y<27-H/2)return 'Keep inside this area'
    if(!walkable(x,y+6,z.seed,'',z))return 'Leave room for a checkpoint'
  }
  for(const o of z.objects){
    if(o.gone||replacing&&o.placed)continue
    const radius=o.camp?plans[o.camp.type].size:solid[o.kind]||6
    const npc=o.resident||['angel','villager','king','guard'].includes(o.kind)
    const gap=npc||monsters.includes(o.kind)?26:o.doorway||o.role==='archive'?20:5
    if(Math.hypot(o.x-x,(o.y-y)*1.24)<radius+size+gap)return npc?'Leave room for people':'Site occupied'
    if(o.doorway&&Math.abs(o.x-x)<size+20&&y>=o.y&&y<o.y+45)return 'Keep doorways clear'
    if(type==='fire'){
      const box=footprint(o)||fixedBox(o)
      if(box&&Math.abs(o.x-x)<box[0]+13&&y-27<o.y&&o.y-box[1]<y+6)return 'Site occupied'
    }
  }
  for(const dx of [-size,-size/2,0,size/2,size])for(const dy of [-12,-5,0,2,11]){
    const a=Math.round(x+dx),b=y+dy
    if(!walkable(a,b,z.seed,'',z))return 'Find level, dry land'
    if(z.plaza&&paving(z,a,b))return 'Keep public paths clear'
    const ground=surfaceAt(a,b,z.seed,z.r,'',z.type==='harbor',z)
    if(ground==='water')return 'Find dry land'
    if(ground==='wood'||ground==='dirt'||ground==='stone'&&onRoute(z,a,b))return 'Keep paths and bridges clear'
  }
  return ''
}

// The shortcut has no placement preview. Test the closest ring first,
// reserving the full 26×27 flame and a clear spot to return to below it.
export function quickFire(game){
  const {s,zone:z}=game
  if(!z.continent||s.inside)return {x:s.x,y:Math.max(-H/2,s.y-3)}
  function sameBank(x,y,d){
    for(let i=1;i<d;i++){
      const u=s.x+(x-s.x)*i/d,v=s.y+(y-s.y)*i/d
      if(!walkable(u,v,z.seed,'',z)||landscape(z,u,v)==='water')return false
    }
    return true
  }
  // The royal plaza is wider than a fire's protective radius. Towns
  // already shelter the player, wilderness fires must shelter immediately.
  const reach=z.type==='city'?100:nightRules.shelter
  for(let d=24;d<=reach;d+=4)for(let k=0;k<d;k++){
    const angle=k*2*Math.PI/d
    const x=Math.round(s.x+d*Math.cos(angle)),y=Math.round(s.y+d*Math.sin(angle))
    if(Math.abs(x)>W/2-13||Math.abs(y)>H/2-18||Math.hypot(x-s.x,y-s.y)>reach)continue
    if(clearance(z,'fire',x,y,true)||!sameBank(x,y,d))continue
    return {x,y}
  }
}
function siteIssue(game,type,x,y,flip){
  if(type!=='camp')return site(game,type,x,y)
  if(records(game.s).length>254)return 'Pack up old structures to make room for two'
  for(const part of layout(type,x,y,flip)){
    const reason=site(game,part.type,part.x,part.y)
    if(reason)return reason
  }
  return ''
}
export function buildIssue(game,type,x,y,flip=false){
  const reason=siteIssue(game,type,x,y,flip)
  if(reason)return reason
  const missing=Object.entries(ingredientPlan(game.s,catalog[type].cost)).filter(([k,n])=>!(game.s.bag[k]>=n))
  return missing.length?'Need '+missing.map(([k,n])=>(n-(game.s.bag[k]||0))+' '+supplyNames[k].toLowerCase()).join(' · '):''
}
const checkpoint=p=>({r:p.r,i:p.i,j:p.j,x:p.x,y:p.y+6,inside:''})
function mirrorFire(s,z){
  s.camps??={}
  if(s.camps[z.key]&&!s.camps[z.key].outpost)return
  const p=records(s).findLast(p=>p.type==='fire'&&sameArea(z,p))
  if(p)s.camps[z.key]={x:p.x,y:p.y,outpost:true}
  else delete s.camps[z.key]
}
function changed(game,message,sound='mine'){
  game.sound(sound);game.emit('save');game.emit('toast',message)
}
export function placeCamp(game,type,x,y,flip=false){
  const reason=buildIssue(game,type,x,y,flip)
  if(reason)return reason
  const {s,zone:z}=game,plan=catalog[type]
  const parts=layout(type,x,y,flip).map(part=>({r:s.r,i:s.i,j:s.j,...part,flip:flip===true}))
  const fire=parts.find(p=>p.type==='fire')
  for(const [k,n] of Object.entries(costPlan(s,plan.cost)))game.gain(k,-n)
  for(const p of parts){
    if(p.type==='fire')p.litAt=s.minutes
    if(p.type==='chest')p.stash=Object.fromEntries(Object.keys(supplyNames).map(k=>[k,0]))
    if(p.type==='rack')p.ready=0
    if(p.type==='snare')p.armed=true
    records(s).push(p)
    z.objects.push({...model(p),built:game.time})
  }
  if(fire){
    mirrorFire(s,z)
    s.respawn=checkpoint(fire)
    s.hp=game.max
    updateNight(game,0)
  }
  for(const p of parts){
    game.xp(p.type==='fire'?15:9,p.type==='fire'?'fire':'craft')
    game.train?.('construction',p.type==='fire'?3:10)
    game.pop(p,plans[p.type].name,'#91ffcf')
  }
  changed(game,plan.name+(fire?' ready · Checkpoint set':' built'))
  return ''
}
function salvage(p){
  return Object.fromEntries(['wood','ore'].map(k=>[k,Math.floor((plans[p.type].cost[k]||0)/2)]).filter(([,n])=>n))
}
export function packCamp(game,o){
  const {s,zone:z}=game, p=o?.camp, list=records(s)
  if(!p||!list.includes(p)||!sameArea(z,p)||!z.objects.includes(o)||distance(s,o)>128)return 'Select a nearby camp structure'
  const refunds=localYield(s,salvage(p))
  if(p.type==='chest')for(const [k,n] of Object.entries(p.stash)){
    if(n)refunds[k]=(refunds[k]||0)+n
  }
  if(!fitsPack(s,refunds))return packFull
  list.splice(list.indexOf(p),1)
  z.objects.splice(z.objects.indexOf(o),1)
  if(p.type==='fire'){
    mirrorFire(s,z)
    updateNight(game,0)
  }
  // Quick-camp entries in the town ledger use a three-pixel doorstep.
  if((p.type==='fire'||p.type==='tent')&&s.respawn&&sameArea(s.respawn,p)&&distance(s.respawn,checkpoint(p))<4)s.respawn=null
  for(const [k,n] of Object.entries(refunds))game.gain(k,n)
  changed(game,'Packed up · '+costText(refunds))
  return ''
}

export function tickCamp(game){
  const objects=game.zone.objects
  for(const o of objects){
    if(!o.camp?.armed)continue
    const hit=objects.find(e=>!e.gone&&!e.boss&&!e.champion&&!(e.stunned>0)&&monsters.includes(e.kind)&&distance(e,o)<21)
    if(!hit)continue
    o.camp.armed=false
    hit.stunned=4;hit.state=hit.pose=''
    game.pop(hit,'Snared!','#95ffe6')
    game.sound('mine');game.emit('save')
  }
}
function supplies(game,o,item){
  const p=o.camp, bag=game.s.bag, amount=total(p)
  const show=()=>supplies(game,o)
  if(!item){
    const choices=Object.entries(supplyNames).filter(([k])=>p.stash[k]||bag[k]).map(([k,name])=>[name+' · '+p.stash[k],()=>supplies(game,o,k)])
    game.dialog('Supply chest · '+amount+'/40','Choose a supply. Numbers show what you left in this chest.',[...choices,['Close',()=>{}]])
    return
  }
  const transfer=n=>()=>{
    if(!here(game,o)||!n||bag[item]<n||p.stash[item]+n<0||total(p)+n>40)return
    if(n<0&&!fitsPack(game.s,{[item]:-n}))return game.emit('toast',packFull)
    p.stash[item]+=n
    game.gain(item,-n)
    game.sound('loot');game.emit('save')
    show()
  }
  const choices=[],cap=Math.min(40-amount,bag[item])
  if(cap>0)choices.push(['Store 1',transfer(1)])
  if(cap>1)choices.push(['Store '+cap,transfer(cap)])
  if(p.stash[item])choices.push(['Take 1',transfer(-1)])
  if(p.stash[item]>1)choices.push(['Take all',transfer(-p.stash[item])])
  game.dialog(supplyNames[item],bag[item]+' in your pack · '+p.stash[item]+' in this chest',[...choices,['Back',show]])
}
export function useCamp(game,o){
  if(!here(game,o))return
  const {s}=game,p=o.camp
  const spend=(k,n)=>{
    if(!here(game,o)||!(available(s,k)>=n)){game.emit('toast','Need '+n+' '+goods[k].toLowerCase());return false}
    for(const [id,count] of Object.entries(costPlan(s,{[k]:n})))game.gain(id,-count)
    return true
  }
  if(p.type==='chest')return supplies(game,o)
  if(p.type==='bench')return game.dialog('Work bench','Hone a weapon for +2 attack for one hour. Replaces your current blessing.',[
    ['Craft',()=>game.emit('panel','craft')],['Hone · 1 star ore',()=>{
      if(!spend('ore',1))return
      s.blessing={name:'Keen edge',until:s.minutes+60,attack:2}
      changed(game,'Keen edge · +2 attack')
    }],['Leave',()=>{}]])
  if(p.type==='tent'){
    const buttons=[['Set checkpoint',()=>{
      if(!here(game,o))return
      s.respawn=checkpoint(p);changed(game,'Tent checkpoint set','heal')
    }]]
    const night=()=>s.minutes%1440>=1200||s.minutes%1440<360
    if(night())buttons.push(['Sleep · 1 glowshroom',()=>{
      if(!night()||!game.canRest())return game.emit('toast','Wait until night and clear nearby threats')
      if(!spend('shroom',1))return
      s.minutes+=((360-s.minutes%1440)+1440)%1440
      rest(game);nourish(game,12);s.hp=game.max;s.respawn=checkpoint(p)
      updateNight(game,0)
      changed(game,'Dawn · Rested and set checkpoint','heal')
    }])
    return game.dialog('Trail tent','Sleep safely from 20:00 until dawn. A hot supper costs one glowshroom.',[...buttons,['Leave',()=>{}]])
  }
  if(p.type==='rack'){
    if(p.ready>s.minutes)return game.emit('toast','Drying · '+Math.ceil(p.ready-s.minutes)+' min left')
    if(p.ready)return game.dialog('Dried provisions','Eat a ration to restore up to 22 HP and ease hunger.',[['Eat ration',()=>{
      if(!here(game,o)||!p.ready||p.ready>s.minutes)return
      p.ready=0;nourish(game,34);game.heal(22);game.emit('save')
    }],['Leave it',()=>{}]])
    return game.dialog('Drying rack','Dry a ration over two game hours. Come back here to eat it.',[['Dry 2 glowshrooms',()=>{
      if(p.ready||!spend('shroom',2))return
      p.ready=s.minutes+120;changed(game,'Provisions hung to dry')
    }],['Leave',()=>{}]])
  }
  if(p.type==='snare'){
    if(p.armed)return game.emit('toast','Armed · Lure a monster across it')
    return game.dialog('Briar snare','Reset the spring to stun the next passing monster.',[['Arm · 1 sunleaf',()=>{
      if(p.armed||!spend('flower',1))return
      p.armed=true;changed(game,'Snare armed')
    }],['Leave',()=>{}]])
  }
}

export function startBuild(game,view){return begin(game,view)}
export function drawBuild(game,view){if(game.building)preview(game,view)}
export function endBuild(){finish()}
export function campArt(o,f=0,t=0){return sprite(o,f,t)}

// Cache the four idle frames and five construction stages per orientation.
// Three.js uses canvas identity for its texture pool.
const art=new Map()
function sprite(o,f,t){
  const p=o.camp, type=p.type, lit=p.armed||!!p.ready
  const stage=Number.isFinite(o.built)?clamp(Math.floor((t-o.built)*8),5):5
  const frame=stage===5?(f&3):0
  const id=[type,!!p.flip,!!lit,stage,frame].join(':')
  if(art.has(id))return art.get(id)
  const base=type==='fire'?actor('fire',0,frame):drawPlan(type,frame,lit)
  const out=document.createElement('canvas')
  out.width=base.width;out.height=base.height
  const g=out.getContext('2d')
  g.imageSmoothingEnabled=false
  if(p.flip){g.translate(out.width,0);g.scale(-1,1)}
  const h=stage===5?base.height:Math.ceil(base.height*(stage+1)/6)
  g.drawImage(base,0,base.height-h,base.width,h,0,out.height-h,base.width,h)
  if(stage<5){
    for(let i=0;i<5;i++){
      const x=(stage*7+i*13)%out.width,y=out.height-h+((i*3)%11)-7
      g.fillStyle=i%2?'#ffde70':'#fffad0'
      g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3)
    }
  }
  art.set(id,out)
  return out
}
function drawPlan(type,f,lit){
  const c=document.createElement('canvas')
  c.width=plans[type].size*2+5;c.height={tent:44,chest:24,snare:16,bench:32,rack:30}[type]
  const g=c.getContext('2d'),mid=c.width>>1,wave=[0,1,0,-1][f]
  const ink='#21142e',dark='#51273f',brown='#955052',rust='#c66a52',wood='#ffa366',light='#ffe49c',cream='#fff5d5'
  const mint='#7ff5cc',sea='#2fa69a',deep='#216679',red='#f14954',rose='#ff8790',gold='#ffcc52'
  function b(x,y,w,h,color){g.fillStyle=color;g.fillRect(mid+x,c.height-y-h,w,h)}
  function line(x,y,x1,y1,color){
    const steps=Math.max(1,Math.abs(x1-x),Math.abs(y1-y))
    for(let i=0;i<=steps;i++)b(Math.round(x+(x1-x)*i/steps),Math.round(y+(y1-y)*i/steps),1,1,color)
  }
  function beam(x,y,n){
    b(x,y,n,5,ink);b(x+1,y+1,n-2,3,brown);b(x+1,y+3,n-2,1,wood)
    for(let i=2;i<n-1;i+=7)b(x+i,y+2,1,1,light)
  }
  function post(x,y,h){
    b(x-2,y,5,h,ink);b(x-1,y+1,3,h-2,brown);b(x-1,y+1,1,h-2,wood)
    b(x-2,y+2,5,1,rust);b(x-1,y+h-2,3,1,light)
  }
  function glint(x,y){
    if(f===3)return
    b(x-f,y,2*f+1,1,cream);b(x,y-f,1,2*f+1,cream)
  }
  if(type==='tent'){
    // A ridge tent with scalloped trim, pitched guy lines and a pennant.
    for(let i=0;i<2;i++)line(-21+i,2,-6+i,32,ink)
    line(-20,4,-6,32,light)
    for(let j=0;j<=29;j++){
      const a=Math.round(j*.45),x=-19+a,right=20-Math.round(j*.51)
      b(x,2+j,right-x+1,1,ink)
      if(j===0||j===29)continue
      b(x+1,2+j,right-x-1,1,deep)
      b(x+1,2+j,25-a,1,sea)
      b(x+2,2+j,Math.max(1,11-a),1,mint)
      b(x+1,2+j,1,1,cream)
      const door=12-a
      if(door>0){
        b(-6-door,2+j,2*door+1,1,wood)
        b(-6-door+1,2+j,2*door-1,1,light)
        b(-6+Math.floor(door*.35),2+j,Math.floor(door*.65),1,rust)
      }
      if(door>2)b(-6-Math.floor(door*.6),2+j,Math.floor(door*.9),1,ink)
      if(j%6<3)b(right-4,2+j,2,1,sea)
    }
    b(-20,1,40,2,ink);b(-19,2,38,1,brown);b(-11,1,10,2,wood)
    for(let i=5;i<18;i+=4){b(i,4,3,3,deep);b(i+1,5,1,2,gold)}
    b(-7,27,3,14,ink);b(-6,29,1,12,wood)
    b(-7,40,3,2,gold)
    for(let x=0;x<11;x++){
      const h=7-Math.floor(x*.5),y=32+Math.floor(x/4)+Math.round(Math.sin(x*.48+f*1.57))
      b(-5+x,y,1,h,ink);b(-5+x,y+1,1,h-2,red);b(-5+x,y+h-2,1,1,rose)
    }
    b(-3,35,3,2,gold)
    line(6,29,21,2,ink);line(7,29,22,2,light)
    for(const x of [-21,20])b(x,0,2,5,dark)
  }
  if(type==='chest'){
    b(-13,1,27,16,ink);b(-11,16,23,4,ink);b(-9,20,19,1,ink)
    b(-12,3,25,11,brown);b(-11,11,23,5,rust);b(-10,16,21,3,wood)
    b(-8,18,17,1,light)
    b(-12,6,25,1,dark);b(-12,9,25,2,ink)
    for(const x of [-10,7]){
      b(x,2,4,17,ink);b(x+1,2,2,17,deep);b(x+1,11,1,8,mint)
      for(const y of [4,12,16])b(x+1,y,2,1,light)
    }
    b(-4,6,9,8,ink);b(-3,7,7,6,gold);b(-3,12,7,1,cream);b(-1,9,3,2,dark);b(0,8,1,2,dark)
    glint(7,18)
  }
  if(type==='snare'){
    for(let i=-8;i<=8;i++){
      const a=Math.round(4*Math.sqrt(1-i*i/64))
      for(const side of [-1,1]){
        b(i,4+a*side,1,3,ink)
        b(i,5+a*side,1,1,lit?gold:brown)
      }
    }
    for(const x of [-11,8]){
      b(x,3,4,9,ink);b(x+1,5,2,5,lit?sea:dark);b(x+1,9,2,2,lit?mint:wood)
    }
    if(lit){
      line(-9,9,9,6,cream);line(-9,6,9,9,cream)
      b(-1,6,4,4,red);b(-1,9,3,1,rose);glint(6,9)
    }else b(-8,4,15,2,dark)
  }
  if(type==='rack'){
    for(const x of [-14,14])post(x,0,27)
    beam(-17,20,35)
    line(-13,18,0,15,ink);line(13,18,0,15,ink)
    for(const x of [-9,-3,3,9]){
      const dx=x+(x<0?wave:-wave)
      line(x,21,dx,15,light)
      if(!lit){b(dx,14,2,3,ink);continue}
      b(dx-1,7,3,9,ink);b(dx,8,1,7,light)
      b(dx-3,6,7,5,ink);b(dx-2,5,5,7,ink);b(dx-2,7,5,3,red);b(dx-1,6,3,5,rose)
      b(dx-1,9,1,1,cream)
    }
  }
  if(type==='bench'){
    for(const x of [-14,-9,10,14])post(x,0,14)
    beam(-16,4,33);beam(-19,11,39);beam(-17,15,35)
    b(6,18,8,10,ink);b(7,19,6,8,deep);b(7,20,5,6,sea)
    b(5,26,10,3,ink);b(6,27,8,1,wood);b(8,21,1,4,mint)
    b(-16,19,12,6,ink);b(-15,20,10,4,light);b(-16,22,10,2,cream)
    for(let i=0;i<3;i++)line(-7+i,15,0+i,26,i===1?wood:ink)
    b(-4,25,10,5,ink);b(-3,26,8,3,deep);b(-3,28,8,1,mint)
    glint(5,28)
  }
  return c
}

let current
const el=(tag,cls,text='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
}
function control(label,onclick,cls=''){
  const b=el('button',cls,label)
  b.type='button';b.onclick=onclick
  return b
}
function finish(){
  if(!current)return
  const {game,root,abort}=current
  abort.abort()
  root.remove()
  delete game.building
  current=null
  game.emit('freeze')
}
function pointAtCursor(mode){
  return mode.game.zone.objects.filter(o=>o.camp&&distance(o,mode.game.s)<=128&&
    Math.abs(o.x-mode.x)<plans[o.camp.type].size+8&&mode.y>o.y-(o.camp.type==='tent'?40:26)&&mode.y<o.y+12)
    .sort((a,b)=>distance(a,mode)-distance(b,mode))[0]
}
// Search only on demand. Prefer nearby, visible sites, away from the
// character and the top and bottom controls on short screens.
const offsets=[]
function selectSpot(mode,next=false){
  const {game,type}=mode,s=game.s
  mode.lastTap=null
  mode.noSpot=false
  if(mode.remove){
    const targets=game.zone.objects.filter(o=>o.camp&&distance(o,s)<=128).sort((a,b)=>distance(a,s)-distance(b,s))
    if(!targets.length)return
    const index=next?targets.indexOf(pointAtCursor(mode))+1:0
    const {x,y}=targets[index%targets.length]
    Object.assign(mode,{x,y})
    return
  }
  if(!offsets.length){
    for(let dx=-128;dx<=128;dx+=8)for(let dy=-128;dy<=128;dy+=8){
      const d=Math.hypot(dx,dy)
      if(d>=24&&d<=128)offsets.push({dx,dy,score:d+Math.abs(dy)*.4+Math.max(0,Math.abs(dy)-48)*3})
    }
    offsets.sort((a,b)=>a.score-b.score)
  }
  const start=next?(mode.spot??-1)+1:0
  let fallback
  for(let n=0;n<offsets.length;n++){
    const spot=(start+n)%offsets.length,{dx,dy}=offsets[spot]
    const x=Math.round(s.x+dx),y=Math.round(s.y+dy)
    for(const flip of type==='camp'?[mode.flip,!mode.flip]:[mode.flip]){
      if(siteIssue(game,type,x,y,flip))continue
      if(next&&Math.hypot(x-mode.x,y-mode.y)<24){fallback??={x,y,spot,flip};continue}
      Object.assign(mode,{x,y,spot,flip})
      return
    }
  }
  if(fallback)Object.assign(mode,fallback)
  else mode.noSpot=true
}
function begin(game,view){
  finish()
  if(game.s.inside||game.fallen||game.victory)return game.emit('toast','Find open ground outdoors')
  game.emit('freeze')
  if(!document.getElementById('camp-style')){
    const link=el('link','')
    link.id='camp-style';link.rel='stylesheet';link.href='./build.css'
    document.head.append(link)
  }
  const root=el('section','buildMode'), abort=new AbortController()
  const touch=matchMedia('(pointer:coarse)').matches
  const mode={game,root,abort,x:Math.round(game.s.x)+40,y:Math.round(game.s.y),type:'fire',flip:false,remove:false}
  current=mode
  game.building=true
  root.setAttribute('aria-label','Camp building')
  const header=el('div','campHeader'), plansBar=el('div','campPlans frame')
  const tray=el('div','campTray'),title=el('span','campTitle'),cost=el('span','campCost')
  const turn=()=>{mode.flip=!mode.flip;mode.lastTap=null;mode.noSpot=false}
  function select(type){
    mode.type=type
    mode.remove=false
    mode.lastTap=null
    mode.noSpot=false
    if(siteIssue(game,type,mode.x,mode.y,mode.flip))selectSpot(mode)
    game.sound('ui')
  }
  function toggle(){
    mode.remove=!mode.remove
    selectSpot(mode)
    game.sound('ui')
  }
  function apply(){
    const err=mode.remove?packCamp(game,pointAtCursor(mode)):placeCamp(game,mode.type,mode.x,mode.y,mode.flip)
    if(err)return game.emit('toast',err)
    if(!mode.remove&&mode.type==='camp')return finish()
    selectSpot(mode)
  }
  const options=[]
  const labels={camp:'Quick camp',fire:'Fire',tent:'Tent',chest:'Chest',rack:'Rack',bench:'Bench',snare:'Snare'}
  for(const [type,label] of Object.entries(labels)){
    const number=choices.indexOf(type)+1
    const b=control('',()=>select(type),'campPlan')
    b.title=catalog[type].name+' ('+number+') · '+catalog[type].help
    b.setAttribute('aria-label',catalog[type].name)
    b.dataset.plan=type
    const art=el('span','campMini')
    for(const part of layout(type,0,0,false)){
      const mini=campArt({camp:{type:part.type,armed:type==='snare',ready:type==='rack'}},1)
      // Keep the Three.js texture detached.
      const picture=mini.cloneNode()
      picture.getContext('2d').drawImage(mini,0,0)
      art.append(picture)
    }
    b.append(art,el('span','campLabel',label),el('small','',number))
    options.push(b)
    plansBar.append(b)
  }
  const rotate=control('Turn',turn),remove=control('Dismantle',toggle),place=control('Place',apply,'campPlace')
  const find=control('Find spot',()=>selectSpot(mode,true),'campFind')
  find.title='Select the next clear site (F)'
  const village=control('Village',()=>{finish();game.emit('panel','estate')},'campVillage')
  village.title='Manage permanent buildings and villagers'
  const exit=control('Done',finish,'campDone')
  const close=el('span','','×')
  close.setAttribute('aria-hidden','true')
  exit.prepend(close)
  exit.title='Exit build mode (Esc or Z)'
  const status=el('div','campStatus')
  status.setAttribute('role','status')
  mode.ui={title,cost,options,rotate,remove,place,status,touch,find}
  const materials=el('div','campMaterials frame'),actions=el('div','campActions'),tools=el('div','campTools')
  materials.append(icon('hammer'),title,cost)
  actions.append(village,exit)
  header.append(materials,actions)
  tools.append(rotate,remove,find)
  plansBar.append(tools,place)
  tray.append(status,plansBar)
  root.append(header,tray)
  document.getElementById('world').append(root)
  root.tabIndex=-1
  root.focus({preventScroll:true})
  selectSpot(mode)
  function point(e){
    const box=root.getBoundingClientRect()
    const spun=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    const px=spun?(e.clientY-box.top)/box.height:(e.clientX-box.left)/box.width
    const py=spun?(box.right-e.clientX)/box.width:(e.clientY-box.top)/box.height
    mode.x=Math.round(px*view.w-view.ox)
    mode.y=Math.round(py*view.h-view.oy)
    mode.noSpot=false
  }
  root.onpointermove=e=>{
    if(e.target!==root||e.pointerType==='touch'||mode.lastTap)return
    point(e)
  }
  root.onpointerdown=e=>{
    if(e.target!==root)return
    if(e.button===2){if(!mode.remove)turn();return}
    if(e.button!==0)return
    point(e)
    if(e.pointerType==='touch'||mode.remove){
      if(mode.lastTap&&distance(mode,mode.lastTap)<10){apply();return}
      mode.lastTap={x:mode.x,y:mode.y}
    }else apply()
  }
  root.oncontextmenu=e=>e.preventDefault()
  const keys={a:[-1,0],d:[1,0],w:[0,-1],s:[0,1],arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const k=e.key.toLowerCase()
    e.stopPropagation()
    if(k==='tab'||(k==='enter'||k===' ')&&e.target.matches('button:focus-visible')&&root.contains(e.target))return
    e.preventDefault()
    if(Object.hasOwn(keys,k)){
      const [x,y]=keys[k],step=e.shiftKey?1:6
      mode.lastTap=null
      mode.noSpot=false
      mode.x=Math.round(game.s.x+clamp(mode.x-game.s.x+128+step*x,256)-128)
      mode.y=Math.round(game.s.y+clamp(mode.y-game.s.y+128+step*y,256)-128)
    }else if(!e.repeat){
      if(['enter',' ','e'].includes(k))apply()
      else if(k==='escape'||k==='z')finish()
      else if(k==='r'&&!mode.remove)turn()
      else if(k==='f')selectSpot(mode,true)
      else if(k==='x')toggle()
      else if(/^[1-7]$/.test(k))select(choices[Number(k)-1])
    }
  },{capture:true,signal:abort.signal})
  preview(game,view)
}

function preview(game,view){
  const m=current
  if(!m||m.game!==game)return
  if(game.s.inside||game.fallen||game.victory||!m.root.isConnected)return finish()
  const {g,ox,oy}=view, time=game.time
  const target=m.remove?pointAtCursor(m):null
  let issue=m.remove?target?'':'Select a camp structure':buildIssue(game,m.type,m.x,m.y,m.flip)
  if(m.noSpot&&issue)issue='No clear spot nearby · Move to open ground'
  const type=target?.camp.type||m.type
  const x=(target?.x??m.x)+ox,y=(target?.y??m.y)+oy
  const color=issue?'#ff8b89':m.remove?'#ffd36c':'#80ffd0'
  const {title,cost,options,rotate,remove,place,status,touch,find}=m.ui
  const key=[issue,type,m.remove,!!target,m.flip,...['wood','ore','flower'].map(k=>available(game.s,k))].join()
  if(m.last!==key){
    m.last=key
    for(const b of options)b.setAttribute('aria-pressed',String(b.dataset.plan===type&&!m.remove))
    title.textContent=m.remove&&!target?'Dismantle':catalog[type].name
    cost.replaceChildren()
    const bill=m.remove?target?localYield(game.s,salvage(target.camp)):{}:ingredientPlan(game.s,catalog[type].cost)
    cost.title=(m.remove?'Recover ':'Cost · ')+costText(bill)
    cost.classList.toggle('compact',Object.keys(bill).length>=3)
    for(const [k,n] of Object.entries(bill)){
      const held=game.s.bag[k]||0,price=el('span',held<n&&!m.remove?'short':'')
      price.append(raw[k]?cargoArt(k,raw):icon(k),el('small','',supplyNames[k]),m.remove?'+'+n:held+'/'+n)
      price.title=supplyNames[k]
      cost.append(price)
    }
    rotate.disabled=m.remove
    rotate.setAttribute('aria-pressed',String(!m.remove&&m.flip))
    find.textContent=m.remove?'Next target':'Find spot'
    find.title=m.remove?'Select the next nearby camp structure (F)':'Select the next clear site (F)'
    remove.setAttribute('aria-pressed',String(m.remove))
    place.disabled=!!issue;place.textContent=m.remove?'Pack up':'Place'
    status.style.color=color
    status.textContent=issue||(m.remove?'Pack up to reclaim supplies':type==='camp'?'Tent + fire · Place to set your checkpoint and exit':
      touch?'Tap to aim · Tap again or Place':'Click to build · WASD aim · R turn · F find spot · Esc or Z exit')
  }
  if(m.remove)marker(g,target?.camp.type||'fire',x,y,color,issue,m,time)
  else for(const part of layout(type,x,y,m.flip))marker(g,part.type,part.x,part.y,color,issue,m,time)
}
function marker(g,type,x,y,color,issue,m,time){
  const a=plans[type].size+3
  g.save()
  g.fillStyle=issue?'#ff485a55':m.remove?'#ffbd4266':'#75ffe377'
  g.beginPath();g.ellipse(x,y,a,8,0,0,2*Math.PI);g.fill()
  g.strokeStyle=color;g.lineWidth=1.5;g.stroke()
  if(!m.remove){
    const image=campArt({camp:{type,flip:m.flip,armed:type==='snare'}},Math.floor(time*5)%4,time)
    g.globalAlpha=.72+.13*Math.sin(time*5)
    g.drawImage(image,x-Math.floor(image.width/2),y-image.height-2)
    g.globalAlpha=1
  }
  for(const dx of [-1,1])for(const dy of [-1,1]){
    const u=x+dx*(a+2),v=y+dy*10
    g.fillStyle='#21142e';g.fillRect(u-1,v-1,3,3)
    g.fillStyle=color;g.fillRect(u,v,-dx*6,2);g.fillRect(u,v,2,-dy*5)
  }
  g.restore()
}

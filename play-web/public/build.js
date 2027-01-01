import {available,costPlan,ingredientPlan,raw,localYield} from './harvests.js'
import { W, H, distance, monsters, solid, zoneKey, fixedBox } from './world.js'
import { walkable, surfaceAt } from './art/terrain.js'
import { landscape, onRoute } from './art/continents.js'
import { footprint } from './art/footprints.js'
import { actor } from './art/actors.js'
import { paving } from './districts.js'
import { rest, nourish } from './adventure.js'
import { updateNight, nightRules } from './night.js'
import { fitsPack, packFull } from './pack.js'
import { invalidateStreets } from './town.js'
import { campLock,construction,campingHint } from './charters.js'

const plans={
  fire:{name:'Campfire',size:10,cost:{wood:2},icon:'fire',prompt:'Rest',help:'Light a fire, set a checkpoint and shelter from night hunters. Rest beside it to cook your catch.'},
  tent:{name:'Trail tent',size:20,cost:{wood:5,flower:2},icon:'moon',prompt:'Enter tent',help:'Sleep from nightfall until dawn for one mushroom, or bind your checkpoint to the tent.'},
  chest:{name:'Supply chest',size:13,cost:{wood:4,ore:2},icon:'bag',prompt:'Open supplies',help:'Leave up to 40 supplies here. Retrieve them at this chest, or pack it up to reclaim its contents.'},
  rack:{name:'Drying rack',size:16,cost:{wood:3,flower:2},icon:'shroom',prompt:'Dry provisions',help:'Dry two mushrooms for two hours. Eat the ration on site to ease hunger and restore 22 HP.'},
  bench:{name:'Work bench',size:18,cost:{wood:6,ore:3},icon:'hammer',prompt:'Work at bench',help:'Open crafting, or hone your weapon for one ore. Honing adds two attack for one game hour and replaces a blessing.'},
  snare:{name:'Briar snare',size:11,cost:{wood:2,ore:1,flower:1},icon:'skull',prompt:'Check snare',help:'Stun a passing monster for four seconds. Reset with a flower. Champions and guardians are immune.'}
}
const types=Object.keys(plans)
// Quick camp is a layout, not a seventh kind of saved structure. Each piece
// keeps its own interactions, animation, checkpoint and packing rules.
const catalog={...plans,camp:{
  name:'Quick camp',help:'Pitch a tent beside a fire, set your checkpoint and return to play.',
  cost:{wood:plans.fire.cost.wood+plans.tent.cost.wood,flower:plans.tent.cost.flower}
}}
function layout(type,x,y,flip){
  return type==='camp'?[{type:'tent',x:x+(flip?32:-32),y:y-24},{type:'fire',x,y}]:[{type,x,y}]
}
const goods={wood:'Heartwood',ore:'Star ore',flower:'Sunleaf',shroom:'Glowshroom',crystal:'Aether',potion:'Tonic',manaPotion:'Mana potion'}
const supplyNames={...goods,...Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,v.name]))}
const categories={wood:'timber',ore:'ore',shroom:'mushrooms',flower:'flowers'}
const costText=(cost,names=supplyNames)=>Object.entries(cost).map(([k,n])=>n+' '+(names[k]||supplyNames[k]).toLowerCase()).join(' · ')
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
    description:'Press Z outdoors. Pick Camp for travel gear or Settlement for permanent buildings. Quick camp pitches a tent and lights a fire for 7 timber and 2 flowers. In the campaign, campfires are always available. Tents and snares need Survival 5. Chests, racks and benches also need Construction 10. '+campingHint,
    source:'Tap a site or use Find spot, then confirm with Place. Drag to pan in Settlement. Choose Move, select a structure and tap a destination. Move here is free. Dismantle returns half the timber and ore, rounded down. Check the refund before confirming.',
    stats:{Aim:'WASD or arrows',Plan:'Number keys',Mode:'V',Move:'M',Turn:'R','Find spot':'F',Confirm:'Enter or Place',Dismantle:'X','Clear land':'C',Exit:'Done, Esc or Z'},
    related:['clear-land','guide-housing']},
    {id:'clear-land',name:'Clear land · Stumps, stones & logs',category:'Guides',art:['entity','rock',0,0],
      description:'Open Build mode outdoors with Z and choose Clear land. Tap a marked obstacle or use Next target to cycle. Check the price and choose Pay to permanently free the spot. Pick a building plan to use the cleared ground.',
      source:'Chop down live trees first. To keep the materials, gather logs or mine ore outside Build mode for free. Paid clearing gives no loot or XP. Cliffs, vents, buildings and special deposits stay in place. Paths and water still block construction.',
      stats:{...Object.fromEntries(Object.values(obstacles).map(o=>[o.name,o.price+' crowns'])),Range:'128 px',Controls:'C · Clear land, F · Next target, Enter · Pay'},
      related:['outdoor-building','guide-housing']},
    ...types.map(type=>{
      const p=plans[type]
      return {id:'outpost-'+type,name:p.name+' · Camp',category:'Crafting',art:['icon',p.icon],description:p.help,
        source:'Choose '+p.name+' in Build mode. Use the finished structure up close.',stats:{Cost:costText(p.cost,categories),Range:'128 px',
          Training:type==='fire'?'15 Firemaking XP':'18 × Construction level in Construction XP',
          Campaign:type==='fire'?'Available immediately':['tent','snare'].includes(type)?'Survival 5':'Survival 5 · Construction 10'}}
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

function site(game,type,x,y,moving){
  const {s,zone:z}=game
  if(!validType(type))return 'Unknown plan'
  if(z.inside||z.moon||z.shop||z.cabin||s.inside)return 'Find open ground outdoors'
  if(!sameArea(z,s)||game.fallen||game.victory)return 'Cannot build now'
  const {size}=plans[type], p={x,y}
  if(!integer(x,W/2-size-3)||!integer(y,H/2-18))return 'Keep inside this area'
  if(distance(s,p)>128)return 'Move closer to the site'
  if(distance(s,p)<size+6)return 'Leave room to stand'
  if(!moving&&records(s).length>=256)return 'Pack up an old camp first'
  return clearance(z,type,x,y,false,moving)
}
// The walking radius alone allows a small chest to vanish behind a tent
// or the roof of a village house. Reserve the visible sprite as well.
const campBoxes={tent:[22,44],fire:[13,27],chest:[15,24],rack:[18,30],bench:[20,32],snare:[13,16]}
function clearance(z,type,x,y,replacing=false,moving){
  const {size}=plans[type]
  const [w,h]=campBoxes[type]
  // Match the entire 26×27 sprite, including the flame above the logs.
  if(type==='fire'&&z.continent){
    if(!landscape.clearBase(z,x,y,size,[13,27]))return 'Find level, dry land off paths and bridges'
    if(y<27-H/2)return 'Keep inside this area'
    if(!walkable(x,y+6,z.seed,'',z))return 'Leave room for a checkpoint'
  }
  for(const o of z.objects){
    if(o.gone||o===moving||replacing&&o.placed)continue
    const radius=o.camp?plans[o.camp.type].size:solid[o.kind]||6
    const npc=o.resident||['angel','villager','king','guard'].includes(o.kind)
    const gap=npc||monsters.includes(o.kind)?26:o.doorway||o.role==='archive'?20:5
    if(Math.hypot(o.x-x,(o.y-y)*1.24)<radius+size+gap)return npc?'Leave room for people':'Site occupied'
    if(o.doorway&&Math.abs(o.x-x)<size+20&&y>=o.y&&y<o.y+45)return 'Keep doorways clear'
    if(type==='fire'||o.camp||o.placed||o.doorway||o.estate){
      const box=campBoxes[campType(o)]||footprint(o)||fixedBox(o)
      if(box&&Math.abs(o.x-x)<box[0]+w&&y-h<o.y&&o.y-box[1]<y+6)return 'Site occupied'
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
  const gate=campLock(game.s,type)
  if(gate)return gate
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
  return missing.length?'Need '+missing.map(([k,n])=>{
    const type=categories[raw[k]?.base||k]
    return (n-(game.s.bag[k]||0))+' '+supplyNames[k].toLowerCase()+(type?' or other '+type:'')
  }).join(' · '):''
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
// Paid clearance overwrites the harvest timer and permanently removes
// the base, without changing any procedural object IDs.
export const CLEARED=2
const obstacles={
  log:{name:'Fallen log',price:2,wood:true},
  stump:{name:'Stump',price:3,wood:true},
  rock:{name:'Rock',price:5},
  ore:{name:'Ore deposit',price:6}
}
function clearable(z,o){
  return !o.gone&&Object.hasOwn(obstacles,o.kind)&&o.id?.startsWith(z.key+'#')&&
    !o.vent&&!o.native&&!o.ruin&&!o.incident&&!o.story&&!o.saga&&!o.relief&&!o.camp&&!o.estate
}
function clearingIssue(g,o){
  const {zone:z,s}=g
  if(!g.building||s.inside||!sameArea(z,s)||g.fallen||g.victory)return 'Open Build mode outdoors'
  if(!o||!z.objects.includes(o)||!clearable(z,o))return 'Choose a nearby stump, rock, ore deposit or log'
  if(distance(s,o)>128)return 'Move closer to clear this spot'
  const {price}=obstacles[o.kind]
  if(!Number.isSafeInteger(s.bag.coin)||s.bag.coin<price)return 'Need '+price+' crowns to clear this spot'
  return ''
}
export function clearObstacle(game,o){
  const error=clearingIssue(game,o)
  if(error)return error
  const {s,zone:z}=game,{name,price,wood}=obstacles[o.kind]
  game.gain('coin',-price)
  s.changes[o.id]=CLEARED
  delete s.chops[o.id]
  o.gone=true
  invalidateStreets(z)
  game.fx.push({x:o.x,y:o.y-4,life:.38,ttl:.38,...(wood?{chips:true}:{nova:19,color:'#bfcbea'})})
  game.pop(o,'−'+price+' crowns','#ffcf73')
  changed(game,name+' cleared',wood?'chop':'mine')
  return ''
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
    if(!s.revival)s.respawn=checkpoint(fire)
    s.hp=game.max
    updateNight(game,0)
  }
  for(const p of parts){
    if(p.type==='fire')game.xp(15,'fire')
    else{
      game.train('construction',18*construction(s))
      game.xp(9)
    }
    game.pop(p,plans[p.type].name,'#91ffcf')
  }
  invalidateStreets(z)
  changed(game,plan.name+(fire?' ready · Checkpoint set':' built'))
  return ''
}
function salvage(p){
  return Object.fromEntries(['wood','ore'].map(k=>[k,Math.floor((plans[p.type].cost[k]||0)/2)]).filter(([,n])=>n))
}
// Fires crafted with the shortcut live in the checkpoint ledger rather
// than the outpost list. Never treat a town's permanent hearth as ours.
export function campType(o){
  return o?.placed&&o.kind==='fire'?'fire':o?.camp?.type
}
function campTargetIssue({s,zone:z,fallen,victory},o){
  if(s.inside||!sameArea(z,s)||fallen||victory)return 'Cannot edit camp now'
  const error='Select a nearby camp structure'
  if(!validType(campType(o))||o.gone||!z.objects.includes(o)||distance(s,o)>128)return error
  const p=o.placed?s.camps?.[z.key]:o.camp
  if(!p||p.x!==o.x||p.y!==o.y)return error
  if(o.placed){
    if(o.kind!=='fire'||p.outpost||o.id!==z.key+'@camp')return error
  }else if(!records(s).includes(p)||!sameArea(z,p)||o.id!==tag(p))return error
  return ''
}
function boundHere(s,z,o){
  const r=s.respawn
  // The town ledger uses a three-pixel doorstep, resting uses six.
  return ['tent','fire'].includes(campType(o))&&r&&!r.inside&&sameArea(z,r)&&
    r.x===o.x&&(r.y===o.y+3||r.y===o.y+6)
}
export function moveCampIssue(game,o,x,y,flip=false){
  const error=campTargetIssue(game,o)
  if(error)return error
  if(o.x===x&&o.y===y&&(o.placed||!!o.camp.flip===flip))return 'Choose a different spot'
  return site(game,campType(o),x,y,o)
}
export function moveCamp(game,o,x,y,flip=false){
  const error=moveCampIssue(game,o,x,y,flip)
  if(error)return error
  const {s,zone:z}=game,type=campType(o)
  if(boundHere(s,z,o))Object.assign(s.respawn,{x,y:y+(s.respawn.y-o.y)})
  if(o.placed)Object.assign(s.camps[z.key],{x,y})
  else {
    Object.assign(o.camp,{x,y,flip:flip===true})
    o.id=tag(o.camp)
  }
  Object.assign(o,{x,y,built:game.time})
  if(type==='fire'){
    mirrorFire(s,z)
    updateNight(game,0)
  }
  invalidateStreets(z)
  changed(game,plans[type].name+' moved')
  return ''
}
export function campRefund(game,o){
  const type=campType(o)
  if(!validType(type))return {}
  const refunds=localYield(game.s,salvage({type}))
  if(type==='chest')for(const [k,n] of Object.entries(o.camp.stash)){
    if(n)refunds[k]=(refunds[k]||0)+n
  }
  return refunds
}
export function packCampIssue(game,o){
  return campTargetIssue(game,o)||(!fitsPack(game.s,campRefund(game,o))?packFull:'')
}
export function packCamp(game,o){
  const error=packCampIssue(game,o)
  if(error)return error
  const {s,zone:z}=game,refunds=campRefund(game,o)
  if(boundHere(s,z,o))s.respawn=null
  if(o.placed)delete s.camps[z.key]
  else {
    const list=records(s)
    list.splice(list.indexOf(o.camp),1)
  }
  z.objects.splice(z.objects.indexOf(o),1)
  if(campType(o)==='fire'){
    mirrorFire(s,z)
    updateNight(game,0)
  }
  for(const [k,n] of Object.entries(refunds))game.gain(k,n)
  invalidateStreets(z)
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
  const price=(k,n)=>costText(ingredientPlan(s,{[k]:n}))
  const spend=(k,n)=>{
    if(!here(game,o)||!(available(s,k)>=n)){game.emit('toast','Need '+price(k,n));return false}
    for(const [id,count] of Object.entries(costPlan(s,{[k]:n})))game.gain(id,-count)
    return true
  }
  if(p.type==='chest')return supplies(game,o)
  if(p.type==='bench')return game.dialog('Work bench','Hone a weapon for +2 attack for one hour. Replaces your current blessing.',[
    ['Craft',()=>game.emit('panel','craft')],['Hone · '+price('ore',1),()=>{
      if(!spend('ore',1))return
      s.blessing={name:'Keen edge',until:s.minutes+60,attack:2}
      changed(game,'Keen edge · +2 attack')
    }],['Leave',()=>{}]])
  if(p.type==='tent'){
    const buttons=[['Set checkpoint',()=>{
      if(!here(game,o))return
      delete s.revival
      s.respawn=checkpoint(p);changed(game,'Tent checkpoint set','heal')
    }]]
    const night=()=>s.minutes%1440>=1200||s.minutes%1440<360
    if(night())buttons.push(['Sleep · '+price('shroom',1),()=>{
      if(!night()||!game.canRest())return game.emit('toast','Wait until night and clear nearby threats')
      if(!spend('shroom',1))return
      s.minutes+=((360-s.minutes%1440)+1440)%1440
      rest(game);nourish(game,12);s.hp=game.max
      if(!s.revival)s.respawn=checkpoint(p)
      updateNight(game,0)
      changed(game,s.revival?'Dawn · Respawn unchanged':'Dawn · Rested and set checkpoint','heal')
    }])
    return game.dialog('Trail tent','Sleep safely from 20:00 until dawn. A hot supper costs one mushroom.',[...buttons,['Leave',()=>{}]])
  }
  if(p.type==='rack'){
    if(p.ready>s.minutes)return game.emit('toast','Drying · '+Math.ceil(p.ready-s.minutes)+' min left')
    if(p.ready)return game.dialog('Dried provisions','Eat a ration to restore up to 22 HP and ease hunger.',[['Eat ration',()=>{
      if(!here(game,o)||!p.ready||p.ready>s.minutes)return
      p.ready=0;nourish(game,34);game.heal(22);game.emit('save')
    }],['Leave it',()=>{}]])
    return game.dialog('Drying rack','Dry a ration over two game hours. Come back here to eat it.',[['Dry '+price('shroom',2),()=>{
      if(p.ready||!spend('shroom',2))return
      p.ready=s.minutes+120;changed(game,'Provisions hung to dry')
    }],['Leave',()=>{}]])
  }
  if(p.type==='snare'){
    if(p.armed)return game.emit('toast','Armed · Lure a monster across it')
    return game.dialog('Briar snare','Reset the spring to stun the next passing monster.',[['Arm · '+price('flower',1),()=>{
      if(p.armed||!spend('flower',1))return
      p.armed=true;changed(game,'Snare armed')
    }],['Leave',()=>{}]])
  }
}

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

export {catalog,layout,campBoxes,supplyNames,siteIssue,obstacles,clearable,clearingIssue}

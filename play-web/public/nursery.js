import {skillLevel} from './progression.js'
import {raw,rawId,harvestCatalogue,planetIndex,recordHarvest} from './harvests.js'
import {woodBlock} from './harvest-levels.js'
import {groves,orchard} from './timber.js'
import {plants} from './botany.js'
import {regions} from './regions.js'
import {localBiome,weather} from './climate.js'
import {rank} from './professions.js'
import {adjustStack,fitsPack,packFull} from './pack.js'
import {distance,W,H} from './world.js'
import {landscape,onRoute,waterKind} from './art/continents.js'

// Cuttings retain their exact identity. A planet's palette is shared by
// several worlds and is not a reliable indication of what can live there.
const grovesById=new Map(Object.entries(groves).map(([area,[id]])=>[id,area]))
export const growingZones=[
  'Temperate','Volcanic','Alpine','Twilight','Reef','Glacial','Dry steppe',
  'Caldera','Crystal shelf','Rainforest','Monsoon','Acid fen','High plateau',
  'Eternal dusk','Solar salt','River delta','Moorland','Dry savanna','Abyssal reef','Synthetic'
]
const stockByWorld=growingZones.map((zone,index)=>{
  const flora=harvestCatalogue.filter(m=>m.index===index&&m.node==='tree').map(m=>{
    const habitat=index===0?(grovesById.get(m.id)||'meadow'):m.id==='cloudfir'?'tundra':null
    const v=index===0?Math.max(0,orchard.findIndex(([id])=>id===m.id)):
      m.id.endsWith('tree1')?2:m.id.endsWith('tree2')?3:0
    return {...m,habitat,v,color:m.color||'#87c858',minutes:720,zone:regions[habitat]?.name||zone}
  })
  const state=index<4?{r:index}:{frontier:index-4}
  const colors={flower:'#ffda68',shroom:'#fa806b',bush:'#db6c98',cactus:'#79cba6'}
  for(const node of ['flower','shroom','bush','cactus']){
    // Highmere has no native succulent. Never reuse a Bloomreach plant
    // just because the fallback palette knows how to draw one.
    if(index===2&&node==='cactus')continue
    const id=rawId(state,node),m=raw[id]||plants[id]
    flora.push({id,index,node,zone,name:m?.name||(node==='flower'?'Sunleaf':'Glowshroom'),
      color:m?.color||colors[node],minutes:node==='bush'?480:360,v:0})
  }
  return new Map(flora.map(c=>[c.id,c]))
})
export const nativeCrops=s=>stockByWorld[planetIndex(s)]||new Map()
export const plotLimit=s=>2+Math.min(4,Math.floor(rank(s,'farming')/5))+(s.realms?.[s.r]?.d?.farm?2:0)
export const plots=s=>s.nurseries?.[planetIndex(s)]||[]
export function initNurseries(s){
  const saved=s.nurseries
  s.nurseries={}
  stockByWorld.forEach((flora,index)=>{
    if(!Array.isArray(saved?.[index]))return
    const beds=[]
    for(const bed of saved[index]){
      if(!flora.has(bed?.id)||!Number.isSafeInteger(bed.i)||!Number.isSafeInteger(bed.j)||
        !Number.isSafeInteger(bed.x)||Math.abs(bed.x)>W/2-8||!Number.isSafeInteger(bed.y)||Math.abs(bed.y)>H/2-8||
        !Number.isSafeInteger(bed.due)||bed.due<0||beds.some(b=>b.i===bed.i&&b.j===bed.j&&distance(b,bed)<18))continue
      const {i,j,x,y,id,due}=bed
      beds.push({i,j,x,y,id,due})
      if(beds.length===8)break
    }
    if(beds.length)s.nurseries[index]=beds
  })
}
export function waterCost(s){
  if(weather(s)==='rain')return 0
  return [1,6,7,14,17].includes(planetIndex(s))?2:1
}
export function stage(s,bed){
  if(!bed.due)return 'dry'
  if(s.minutes>=bed.due)return 'ready'
  return bed.due-s.minutes>nativeCrops(s).get(bed.id).minutes/2?'shoot':'growing'
}
export function plotLabel(s,bed){
  const state=stage(s,bed)
  if(state==='dry')return 'Needs water'
  if(state==='ready')return 'Ready to harvest'
  const left=Math.ceil(bed.due-s.minutes)
  return Math.floor(left/60)+'h '+left%60+'m to harvest'
}
function attach(s,z,bed){
  const crop=nativeCrops(s).get(bed.id)
  z.objects.push({kind:'seedbed',id:z.key+'@bed:'+bed.x+':'+bed.y,x:bed.x,y:bed.y,bed,crop,
    get prompt(){return crop.name+' · '+plotLabel(s,bed)}})
}
export function populateNursery(s,z){
  if(z.inside||z.r!==s.r)return
  for(const bed of plots(s))if(bed.i===z.i&&bed.j===z.j)attach(s,z,bed)
}
// Sheltered banks in the temperate lowlands support marsh willow.
// The same small-scale habitat check governs wild and cultivated trees.
export function treeHabitat(z,x,y,area){
  if(z.r===0&&!Number.isInteger(z.frontier)&&area==='forest'&&
    (waterKind(z,x+32,y)||waterKind(z,x-32,y)||waterKind(z,x,y+32)||waterKind(z,x,y-32)))return 'wetlands'
  return area
}
function gardenSpot(g,crop){
  const {zone:z,s}=g
  for(const [dx,dy] of [[20,0],[-20,0],[0,-20],[0,20],[17,-17],[-17,-17],[17,17],[-17,17],[32,0],[-32,0],[0,32],[0,-32]]){
    const x=Math.round(s.x+dx),y=Math.round(s.y+dy)
    if(Math.abs(x)>W/2-12||Math.abs(y)>H/2-12||!g.clearDropSpot(x,y))continue
    if(crop.habitat&&treeHabitat(z,x,y,localBiome({...s,x,y},z))!==crop.habitat)continue
    if(z.continent&&[-12,0,12].some(dx=>[-4,4].some(dy=>
      onRoute(z,x+dx,y+dy)||['water','wood','dirt'].includes(landscape(z,x+dx,y+dy)))))continue
    if(z.objects.some(o=>!o.gone&&distance(o,{x,y})<22))continue
    return {x,y,i:s.i,j:s.j}
  }
}
export function plantIssue(g,id){
  const {s}=g,crop=nativeCrops(s).get(id)
  if(s.inside||s.overflight||s.inOrbit||s.companions?.riding)return 'Plant outdoors on foot'
  if(!crop)return 'This species cannot take root on this planet'
  if(crop.habitat&&treeHabitat(g.zone,s.x,s.y,localBiome(s,g.zone))!==crop.habitat)
    return crop.habitat==='wetlands'?'Plant on a forest riverbank':'Plant in '+crop.zone
  if(plots(s).length>=plotLimit(s))return 'No free beds on this planet'
  if(!s.bag[id])return 'Gather one '+crop.name
  if(s.adventure.water<waterCost(s))return 'Refill the water flask'
  if(!g.canRest())return 'Move away from combat'
  if(!gardenSpot(g,crop))return 'Find open ground off the road'
  return ''
}
export function plant(g,id){
  const error=plantIssue(g,id)
  if(error)return error
  const {s}=g,crop=nativeCrops(s).get(id)
  const bed={id,...gardenSpot(g,crop),due:Math.floor(s.minutes)+crop.minutes}
  s.bag[id]--
  s.adventure.water-=waterCost(s)
  ;(s.nurseries[planetIndex(s)]??=[]).push(bed)
  attach(s,g.zone,bed)
  g.sound('loot')
  g.emit('save')
  return ''
}
export function tend(g,bed,action){
  const {s,zone:z}=g,crop=nativeCrops(s).get(bed.id),list=plots(s)
  const obj=z.objects.find(o=>o.bed===bed&&!o.gone)
  if(!crop||!list.includes(bed)||!obj||distance(s,bed)>35)return 'Stand beside the bed'
  if(!g.canRest())return 'Move away from combat'
  if(action==='clear'){
    obj.gone=true
    z.objects.splice(z.objects.indexOf(obj),1)
    list.splice(list.indexOf(bed),1)
  }else if(action==='water'){
    if(bed.due)return 'Already watered'
    const water=waterCost(s)
    if(s.adventure.water<water)return 'Refill the water flask'
    s.adventure.water-=water
    bed.due=Math.floor(s.minutes)+crop.minutes
  }else if(action==='harvest'){
    if(stage(s,bed)!=='ready')return plotLabel(s,bed)
    if(crop.node==='tree'&&woodBlock(s,bed.id))return woodBlock(s,bed.id)
    const n=crop.node==='tree'?1:2
    if(!adjustStack(s,bed.id,n))return packFull
    bed.due=0
    recordHarvest(s,bed.id)
    g.train('farming',crop.node==='tree'?24:12)
    g.pop(bed,'+'+n+' '+crop.name)
  }else return 'Choose a garden task'
  g.sound('loot')
  g.emit('save')
  return ''
}
export function inspectBed(g,obj){
  const {bed,crop}=obj,phase=stage(g.s,bed),water=waterCost(g.s)
  function apply(action){
    const message=tend(g,bed,action)
    if(message)g.emit('toast',message)
  }
  const options=[]
  if(phase==='ready')options.push(['Harvest × '+(crop.node==='tree'?1:2),()=>apply('harvest')])
  if(phase==='dry')options.push([water?'Water · '+water+' flask':'Collect rain',()=>apply('water')])
  options.push(['Clear bed',()=>g.dialog(crop.name,'Remove this bed and its crop? The cutting will be lost.',[
    ['Clear bed',()=>apply('clear')],['Cancel',()=>{}]])],['Leave',()=>{}])
  g.dialog(crop.name,plotLabel(g.s,bed)+'. Water after each harvest for another crop. Rain supplies free water.',options)
}

// Exact species recipes are deliberately separate from generic timber costs.
const traits={
  sturdy:['Structural timber','Saw planks','planks',4,2],
  supple:['Springy grain','Fletch arrows','quiver',1,3],
  luminous:['Living sap','Distil essence','essence',1,5],
  mineral:['Mineral fibre','Shape fittings','parts',1,4],
  flower:['Seed heads','Collect seeds','seed',4,2],
  shroom:['Edible caps','Dry rations','rations',3,2],
  bush:['Sweet fruit','Mix bait','bait',2,2],
  cactus:['Juicy pulp','Dry rations','rations',2,2]
}
const grain={
  wood:'sturdy',ironbark:'sturdy',gloamwood:'luminous',rainvine:'supple',riverbirch:'supple',marshwillow:'supple',
  tidepalm:'supple',duneacacia:'sturdy',copperbeech:'sturdy',honeyoak:'luminous',ridgefir:'sturdy',frostsap:'luminous',cloudfir:'luminous'
}
export function cropRecipe(crop){
  const trait=crop.node!=='tree'?crop.node:grain[crop.id]||
    ([1,7,8,12,14,19].includes(crop.index)?['mineral','luminous','sturdy']:
      [3,4,11,13,16,18].includes(crop.index)?['luminous','supple','mineral']:['sturdy','supple','luminous'])[crop.v?crop.v-1:0]
  const [property,name,output,quantity,level]=traits[trait]
  return {property,name,output,quantity,level,amount:trait==='supple'||trait==='luminous'?2:1}
}
export function processCrop(g,id){
  const {s}=g,crop=nativeCrops(s).get(id)
  if(!crop)return 'Visit the native planet'
  const r=cropRecipe(crop)
  if(skillLevel(s.skill.craft)<r.level)return 'Requires Crafting Lv. '+r.level
  if(s.bag[id]<r.amount)return 'Need '+r.amount+' × '+crop.name
  if(!fitsPack(s,{[r.output]:r.quantity},{[id]:r.amount}))return packFull
  s.bag[id]-=r.amount
  s.workshop[r.output]+=r.quantity
  g.xp(12,'craft')
  g.sound('mine')
  g.emit('save')
  return ''
}

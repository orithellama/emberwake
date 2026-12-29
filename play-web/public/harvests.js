import {harvestId} from './botany.js'
import {cargo} from './cargo.js'
import {fieldMaterials} from './regions.js'
import {guildSupplies} from './guild-supplies.js'
import {groves,orchard,timberId,companionTrees} from './timber.js'

// Order follows the permanent planet indices. A stack never changes identity
// on takeoff, including when the next planet uses the same terrain palette.
const flora=[
  null,
  ['Coalpine','Furnace basalt','Torch lily','Cinder morel'],
  ['Nimbus cedar','Levite','Halo orchid','Mist bonnet'],
  ['Veil ebony','Grave shale','Widow iris','Shade ear'],
  ['Fan coral','Tide quartz','Foam anemone','Kelp cup','Brine grape','Sea fig'],
  ['Rime spruce','Hoarfrost iron','Glacier star','Snow truffle','Floe cherry','Thaw gel'],
  ['Siege oak','Flint brass','Banner poppy','Fuse cap','Rust date','Flare melon'],
  ['Copper thorn','Clinker','Sulphur bell','Crucible puff','Forge nut','Char aloe'],
  ['Prism birch','Opal slate','Shimmer rose','Facet bolete','Lilac fig','Opal sap'],
  ['Chime willow','Resonant tin','Belflower','Echo fan','Song plum','Reed milk'],
  ['Cloud teak','Torrent jade','Monsoon lotus','Rain parasol','Storm guava','Mist lime'],
  ['Mirror root','Quicksilver clay','Filter reed','Spore lung','Bog apple','Acid pear'],
  ['Ivory ash','Chalk crystal','Feather crocus','Balloon cap','Sky peach','Dawn pod'],
  ['Hollow yew','Dusk flint','Gloam violet','Moth shelf','Moon cherry','Blind melon'],
  ['Salt palm','Sun halite','Solar marigold','Brine button','Salt berry','Glass aloe'],
  ['Delta mangrove','Scarlet hematite','Truce lily','Red chanterelle','Blood orange','Marsh pad'],
  ['Lantern elm','Wisp coal','Beacon rose','Wax cap','Candle fruit','Wick sap'],
  ['Caravan acacia','Ochre copper','Silk crocus','Steppe puff','Spice fig','Saddle pear'],
  ['Abyss kelp','Trench cobalt','Star polyp','Violet gill','Ink berry','Pearl pod'],
  ['Wirewood','Circuit ferrite','Laser orchid','Pixel cap','Prism lychee','Volt pear'],
  ['Vesper lattice','Lunar nickel','Vacuum iris','Orbit mould','Dome grape','Crater fig']
]
const nodes=['tree','ore','flower','shroom','bush','cactus']
const shapes=['timber','ore','bloom','cap','fruit','sap']
const sources=['Chop a tree or collect a log','Mine a vein','Gather wildflowers','Pick a mushroom','Forage a bush','Harvest a succulent']
const planets=Object.values(cargo)
export const raw={}
const variants={}
for(const [index,row] of flora.entries()){
  row?.forEach((name,k)=>{
    const id='raw'+index+nodes[k],base=harvestId(nodes[k],index<4?index:0)
    const origin=planets[index]?.origin||'Vesper'
    const tint=planets[index]?.color||'#61ffdd'
    const color='#'+[1,3,5].map(pos=>Math.round(parseInt(tint.slice(pos,pos+2),16)*.68+
      parseInt(['bd7949','7092ab','f878ce','ff9f53','f44060','74df92'][k].slice(pos-1,pos+1),16)*.32).toString(16).padStart(2,'0')).join('')
    raw[id]={id,index,name,node:nodes[k],base,shape:shapes[k],origin,color,source:sources[k]+' on '+origin+'.'}
    ;(variants[base]??=[]).push(id)
  })
}
// Keep the field-kit IDs for Ironbark, Rainvine and Frostpine. These
// species also work in recipes that accept any wood.
function timber([id,name,color,area],index=0){
  const origin=planets[index].origin
  const source='Chop trees or pick up logs '+(area?'in '+area+' ':index?'':'in Petal meadows ')+'on '+origin+'.'
  raw[id]={id,index,name,color,origin,source,node:'tree',base:'wood',shape:'timber'}
  variants.wood.push(id)
}
for(const grove of Object.values(groves))timber(grove)
for(const tree of orchard.slice(1))timber(tree)
timber(['cloudfir','Cloud fir','#97a8f3','snowy groves'],2)

for(const [world,trees] of Object.entries(companionTrees)){
  trees.forEach(([name,color],i)=>timber(['raw'+world+'tree'+(i+1),name,color],Number(world)))
}

const basic=[
  {id:'wood',node:'tree',name:orchard[0][1],source:'Chop Heartwood trees or gather Heartwood logs in Petal meadows.'},
  {id:'ore',node:'ore',name:'Star ore',source:'Mine blue crystal deposits in the hills and caves.'},
  ...['copperOre','ironOre'].map(id=>({id,node:'ore',name:guildSupplies[id][0],source:guildSupplies[id][3]}))
].map(item=>({...item,index:0,origin:planets[0].origin}))
export const harvestCatalogue=[
  ...basic,...Object.values(raw).filter(m=>m.node==='tree'||m.node==='ore'),
  ...Object.values(fieldMaterials).filter(m=>m.node==='ore')
]
const specimens=new Map(harvestCatalogue.map(m=>[m.id,m]))
export function recordHarvest(s,id){
  if(specimens.has(id))s.harvestLog[id]=Math.min(1e9,(s.harvestLog[id]||0)+1)
}

raw.raw20tree.source='Collect lattice logs near the north spires of Vesper.'
export const planetIndex=s=>s.inside==='moon'?20:Number.isInteger(s.frontier)?4+s.frontier:s.r
export function rawId(s,node){
  const id='raw'+planetIndex(s)+(node==='log'?'tree':node)
  return raw[id]?id:harvestId(node,s.r)
}
export function harvestStack(s,o){
  if(o.guildOre)return o.guildOre+'Ore'
  if(o.kind==='tree'||o.kind==='log')return timberId(planetIndex(s),o.habitat||o.biome,o.v)
  return o.specialty||rawId(s,o.kind)
}
export function localIngredient(s,base){
  return ['wood','ore','flower','shroom'].includes(base)?rawId(s,base==='wood'?'tree':base):base
}
export const localYield=(s,goods)=>Object.fromEntries(Object.entries(goods).map(([key,n])=>[localIngredient(s,key),n]))
export function initHarvests(s){
  // Old mixed stacks cannot tell us how many of each species were cut.
  const log=s.harvestLog
  s.harvestLog={}
  for(const id of specimens.keys()){
    const n=log?.[id]
    if(Number.isSafeInteger(n)&&n>0)s.harvestLog[id]=Math.min(n,1e9)
  }
  for(const id in raw){
    const n=s.bag[id]
    s.bag[id]=Number.isSafeInteger(n)&&n>0?Math.min(n,1e9):0
  }
}
export const available=(s,key)=>(variants[key]||[]).reduce((n,id)=>n+(s.bag[id]||0),s.bag[key]||0)
// Keep exact ingredients for named orders. Only general recipes allow
// substitution. Plan once per action so pack checks and deductions agree.
export function ingredientsFor(s,key){
  return [key,...(variants[key]||[])].filter(id=>s.bag[id]>0)
}
export function costPlan(s,cost,choice={}){
  const plan={}
  for(const [key,n] of Object.entries(cost)){
    const chosen=choice[key]
    if(chosen&&variants[key]&&(chosen===key||variants[key].includes(chosen))){
      plan[chosen]=(plan[chosen]||0)+n
      continue
    }
    let left=n
    if(variants[key]&&left>(s.bag[key]||0)){
      left-=s.bag[key]||0
      for(const id of variants[key]){
        // An upgrade may require both specific lumber and generic timber.
        const spare=(s.bag[id]||0)-(cost[id]||0)
        if(spare<=0)continue
        const qty=Math.min(left,spare)
        plan[id]=(plan[id]||0)+qty
        left-=qty
        if(!left)break
      }
      left+=s.bag[key]||0
    }
    if(left)plan[key]=(plan[key]||0)+left
  }
  return plan
}

// Preview the exact stacks a recipe will spend. If a staple is short, show
// the remaining quantity under the name the player can harvest here.
export function ingredientPlan(s,cost,choice={}){
  const plan=costPlan(s,cost,choice)
  for(const [id,qty] of Object.entries(plan)){
    const local=localIngredient(s,id),held=s.bag[id]||0
    if(choice[id]===id||local===id||held>=qty)continue
    if(held)plan[id]=held
    else delete plan[id]
    plan[local]=(plan[local]||0)+qty-held
  }
  return plan
}

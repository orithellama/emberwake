import {biomes} from './frontier.js'
import {localCargo} from './cargo.js'

// One field guide shared by the map, world painter, resource nodes and workshop.
// The item names and the order of existing world IDs are part of the save.
const climates=[
  ['meadow','Petal meadows','Temperate','#ee7a86','rosehoney','Rose honey','bush','Berry hedges shelter wild bees.','sap'],
  ['forest','Deep forest','Woodland','#51b499','ironbark','Ironbark','tree','Chop the deep green trees for Ironbark.','timber'],
  ['rainforest','Orchid jungle','Rainforest','#78c849','rainvine','Rainvine','tree','Rain refills the flask. Look for vines under the broad leaves.','timber'],
  ['elfwood','Court of Thorns','Dark elf forest','#a17be1','nightlace','Nightlace','shroom','The elves spin silk from the glowing caps. Bring light.','fiber'],
  ['tundra','Whitepine Reach','Snow','#b6ecff','frostsap','Frostpine','tree','Cut frozen pines. A cloak slows heat loss.','timber'],
  ['desert','Sunspoke dunes','Desert','#ffc65a','sunglass','Sun glass','ore','Mine the glass left by lightning. Carry extra water.','gem'],
  ['wetlands','Reed beds','Marsh','#6db688','mirecap','Mire spores','shroom','Collect the yellow spores beneath the caps.','sap'],
  ['highlands','Skysplit ridge','Alpine','#c69587','skyflint','Sky flint','ore','Follow the bases of the cliffs for exposed seams.','ore'],
  ['coast','Pearl strand','Coastal','#67cdd3','seaglass','Sea glass','ore','Mine salt-worn rocks along the coast.','pearl'],
  ['badlands','Furnace wastes','Volcanic','#e96043','coalheart','Ember coal','ore','Cut into the cooled crust. A mantle protects against heat.','ore'],
  ['obsidian','Glass spires','Obsidian rift','#987ada','riftstone','Rift obsidian','ore','The violet fissures mark the hardest black glass.','gem'],
  ['sulfur','Brimstone flats','Sulfur vents','#d7bb3c','ventsalt','Vent salt','ore','Watch for a bubbling vent. Move before the steam bursts.','ingot']
]
export const regions=Object.fromEntries(climates.map(([id,name,climate,color,key,material,node,tip,shape])=>
  [id,{id,name,climate,color,key,material,node,tip,shape}]))
export const fieldMaterials=Object.fromEntries(Object.values(regions).map(b=>[b.key,{
  id:b.key,name:b.material,color:b.color,shape:b.shape,biome:b.id,node:b.node,origin:b.climate,
  source:({ore:'Mine ore',tree:'Fell trees',shroom:'Pick mushrooms',bush:'Gather berries'})[b.node]+' · '+b.climate
}]))
export const regionInfo=z=>regions[z.biome]||regions[z.type]||regions.meadow
export const province=s=>Number.isInteger(s.frontier)?s.frontier+4:s.r
export const localMint=s=>Number.isInteger(s.frontier)?'mint'+s.frontier:['bloom','hellfire','halo','darkGold'][s.r]
export const mints=['Tide scales','Frost pence','Siege marks','Bell rivets','Opal tears','Chimes','Rain beads','Fen seals','Quarry chips','Hush tokens','Sun discs','Red pennants','Lantern oil','Spice rings','Abyss eyes','Pulse credits']
export function fieldYield(z,o){
  if(!z.continent||z.inside||!z.biome||Number.isInteger(z.frontier))return
  const b=regions[o.habitat]||regionInfo(z)
  if(b.node!==o.kind)return
  // A tree's canopy is its species. Off-world groves have their own timber.
  if(o.kind==='tree')return !z.r&&!Number.isInteger(z.frontier)?fieldMaterials[b.key]:null
  // Show scarce nodes before harvesting. Never reroll by leaving the tile.
  let n=z.seed
  for(const c of String(o.id))n=Math.imul(n^c.charCodeAt(0),16777619)
  return (n>>>0)%5<2?fieldMaterials[b.key]:null
}

const work=[
  ['meadow','Waxed canteen','potion','Thirst builds 25% slower.'],
  ['forest','Bark splitter','axe','Gain 1 extra Woodcutting XP per tree.'],
  ['rainforest','Vine sling','bow','Bows and crossbows deal 4 extra damage.'],
  ['elfwood','Nightlace focus','staff','Magic attacks deal 5 extra damage.'],
  ['tundra','Frostpine lining','fire','Raise your target temperature by 22 in the snow.'],
  ['desert','Sun glass veil','shield','Lower your target temperature by 20 in the desert.'],
  ['wetlands','Spore filter','potion','Recover 2 HP when you pick mushrooms.'],
  ['highlands','Flint edge','sword','Melee attacks deal 4 extra damage.'],
  ['coast','Tide regulator','fish','Oxygen consumption drops by 30% in deep caves and on Vesper.'],
  ['badlands','Ember bearing','pick','Gain 1 extra Mining XP per vein.'],
  ['obsidian','Rift sights','gun','Guns deal 4 extra damage.'],
  ['sulfur','Vent baffles','shield','Halve vent damage and cool down in sulfur flats.']
]
export const fieldRecipes=work.map(([biome,title,icon,desc],i)=>{
  const b=regions[biome]
  return {id:'kit_'+biome,title,icon,desc,biome,group:'Field gear',cost:{[b.key]:2,wood:i%2?6:3,ore:i%2?3:5}}
})
const names=['Orchard clasp','Bellows core','Storm gyre','Voidsilk lens','Reef compass','Glacier prism','Sand standard','Kiln piston','Prism mirror','Resonant bowstring','Cloud siphon','Fume valve','Gravity pin','Mute bell','Salt condenser','Flotilla badge','Ghostwick','Brigade crest','Midnight sextant','Static halo']
export const planetRecipes=names.map((title,i)=>{
  const s=i<4?{r:i}:{frontier:i-4},good=localCargo(s)
  const theme=biomes[s.frontier]?.theme
  const icon=({Cyberpunk:'gear',Ocean:'fish',Green:'flower',Gas:'potion',Ice:'crystal',Dark:'portal',Mining:'pick',War:'sword'})[theme]||['flower','fire','crystal','portal'][i]
  return {id:'resonator_'+i,title,icon,group:'Planet relics',planet:i,mint:localMint(s),fee:12,craft:4,
    desc:'Attune to '+good.origin+'. Deal 5 more damage and take 2 less on that world.',
    cost:{[good.id]:6,crystal:6,ore:12}}
})
export const attuned=s=>!!s.gear?.['resonator_'+province(s)]

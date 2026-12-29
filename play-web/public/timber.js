// Both the sprite painter and the harvest resolver use this key. Climate is
// sampled at the trunk, so trees across a boundary can share the same cell.
export const groves={
  forest:['ironbark','Ironbark','#65ba73','Deep forest'],
  rainforest:['rainvine','Rainvine','#91ce52','Orchid jungle'],
  elfwood:['gloamwood','Gloamwood','#c16bdc','Court of Thorns'],
  wetlands:['marshwillow','Marsh willow','#64c09e','reed beds along forest riverbanks'],
  desert:['duneacacia','Dune acacia','#f49338','Sunspoke dunes'],
  coast:['tidepalm','Tide palm','#35c8bc','Pearl strand'],
  highlands:['ridgefir','Ridge fir','#538b86','Skysplit ridge'],
  tundra:['frostsap','Frostpine','#acdeff','Whitepine Reach']
}
export const orchard=[
  ['wood','Heartwood','#be7854'],
  ['riverbirch','River birch','#a2d7cb'],
  ['honeyoak','Honey oak','#e6ba55'],
  ['copperbeech','Copper beech','#cc6546']
]
export function canopy(index,biome){
  if(index>=3)return 'grove'
  if(index===2)return biome==='tundra'?'tundra':'highlands'
  if(index===1)return 'char'
  return Object.hasOwn(groves,biome)?biome:''
}
export function timberId(index,biome,v){
  const style=canopy(index,biome)
  if(index===2&&style==='tundra')return 'cloudfir'
  const variant=timberVariant(index,biome,v)
  if(index!==0)return 'raw'+index+'tree'+(variant||'')
  return groves[style]?.[0]||orchard[v&3][0]
}

// Two native companion species per world. The original planetary stock is
// still common, so contracts for a specific kind of wood remain obtainable.
export const companionTrees={
  1:[['Cinder spine','#ff6536'],['Slagwood','#df995f']],
  3:[['Shroud willow','#9d7ae1'],['Wraith thorn','#71cfd2']],
  4:[['Brain coral','#de8670'],['Pearl kelp','#87dbcd']],
  5:[['Ice juniper','#b6d6fe'],['Glacier larch','#68bddf']],
  6:[['Arrow thorn','#d78652'],['Iron date','#dfa139']],
  7:[['Brass spindle','#e9b246'],['Kiln spine','#ff603e']],
  8:[['Geode ash','#c486ff'],['Quartz bough','#a2edff']],
  9:[['Bell maple','#d49148'],['Song cedar','#67bd82']],
  10:[['Rain bamboo','#aece51'],['Orchid fig','#ef7f9e']],
  11:[['Mercury reed','#9ee4e1'],['Fume cypress','#d6e64f']],
  12:[['Chalk fir','#e6ebff'],['Marble pine','#bfaeda']],
  13:[['Hollow thorn','#8282c4'],['Shade root','#4ebba6']],
  14:[['Flare spine','#f97c2c'],['Sunstone stalk','#ffdc80']],
  15:[['Vermilion reed','#dc514b'],['Delta ironwood','#c98961']],
  16:[['Beacon yew','#ffbc54'],['Moon lantern','#bd84e6']],
  17:[['Saffron gum','#d66745'],['Steppe thorn','#e3b546']],
  18:[['Trench fan','#8388ff'],['Glow coral','#61e1f2']],
  19:[['Neon fibre','#ff56b6'],['Optic willow','#73eeff']]
}
export function timberVariant(index,biome,v){
  if(index===2)return biome==='tundra'?1:0
  return companionTrees[index]?Math.max(0,(v&3)-1):0
}
export function timberAccent(index,biome,v){
  if(index===2&&biome==='tundra')return '#97a8f3'
  return companionTrees[index]?.[timberVariant(index,biome,v)-1]?.[1]
}

import {legacyRegion,hash} from './world.js'

// Four anchors per realm. Each guardian uses its own species palette,
// independent of its combat role, the other inhabitants and the seed.
export const nests=[
  [['Gallows Wood','Murk the Unburied','troll','forest','#b8f77f','#35696b'],
   ['Court of Broken Glass','The Widow Queen','spider','elfwood','#ff99cf','#80235c'],
   ['The Velvet Maw','Thornwing','dragon','rainforest','#d0ff88','#258563'],
   ['White Hollow','Aldren the Pale','deer','tundra','#bbffff','#536baa']],
  [['Cinderwatch','Rivetjaw','goblin','badlands','#ffe081','#b9572e'],
   ['Kiln of Offerings','Soot Titan','troll','sulfur','#ff9d45','#863536'],
   ['The Copper Vault','Crown of Embers','fiend','desert','#ff945e','#7a2951'],
   ['Blackglass Throne','The Furnace King','dragon','obsidian','#ffa273','#982c58']],
  [['Moonlit Ravine','Winter Fang','wolf','forest','#97eeff','#456692'],
   ['Pale Stair','Sol the Farrier','knight','meadow','#ffed84','#5959ab'],
   ['Spire of Echoes','The Astral Bell','ghost','highlands','#dd9fff','#3a61c5'],
   ['The Last Snow','Cloudbreaker','mammoth','tundra','#c6fbff','#716bc5']],
  [['Deadwater','The Mourning Duke','ghost','wetlands','#bcfff1','#4971ab'],
   ['The Sunken Choir','Griefspinner','spider','forest','#ff8fe1','#82298d'],
   ['Bitter Hollow','The Dream Eater','dragon','highlands','#c298ff','#603496'],
   ['The Quiet Rift','Final Silence','fiend','badlands','#ff876d','#792568']]
]

const distances=[16,26,38,52]
const sites=new Map()
// Do not ask the new terrain for a legacy lair address. Its position
// determines where a small outcrop has to rise above the new coastline.
export function lairSites(worldSeed,r){
  const key=worldSeed+'/'+r
  if(sites.has(key))return sites.get(key)
  const result=nests[r].map((boss,tier)=>{
    const radius=distances[tier],start=hash(worldSeed,r,tier,2027)/4294967296*Math.PI*2
    let location
    // Keep the original coordinates, including permanent kill IDs and
    // saved pins, even as the terrain and settlement distribution evolve.
    for(let k=0;k<240;k++){
      const a=start+k*2.399963,t=radius+k%5-2
      const i=Math.round(Math.cos(a)*t),j=Math.round(Math.sin(a)*t)
      const z=legacyRegion(worldSeed,r,i,j)
      if(z.type!==z.biome)continue
      location??=z
      if(z.biome===boss[3]){location=z;break}
    }
    return location
  })
  if(sites.size>=32)sites.clear()
  sites.set(key,result)
  return result
}

import {hash,areaAt,region} from './world.js'

// The fieldbook can give bearings without generating terrain, spawning a
// monster or revealing anything on the atlas. Keep locations across reloads.
const legends=[
  ['castle','The hollow keep','house','city',4,'Find the loose stone in the ruined gatehouse. A royal vault lies below the floor.'],
  ['wreck','The Copper Gull','ship','shipwreck',3,'A broken mailship carries half a century of lost deliveries. Search its brass prow for a chart.'],
  ['cache','The missing payroll','coin','shipwreck',6,'Read the chart on the Copper Gull, then hunt for the red pennant. Bring a pickaxe.'],
  ['temple','Temple of the tide','relic','sanctuary',5,'Read the order on the arch. Touch the three standing stones in that order. A wrong step resets the lamps.'],
  ['pilgrim','Signal in the dark','potion','camp',2,'Look for a stranded traveller with a torn red scarf. Bring a tonic or three mushrooms.'],
  ['moon','The lantern broker','moon','fair',4,'The broker arrives at 18:00 and vanishes at 06:00. Trade stormglass for crowns or rare forging supplies.'],
  ['glass','Stormglass','crystal','observatory',3,'A stormglass vein grows during rain, wind, mist, snow or falling ash. Mine once per 90 game minutes. Clear skies hide the crystals.'],
  ['rift','The red frontier','sword','graveyard',12,'Extreme danger. Stay away until you can defeat elite packs. Slay the marked hunters and claim their bounty at the red standard.']
]
export const fields=new Set(['forest','meadow','coast','rainforest','elfwood','tundra','highlands','wetlands','badlands','obsidian','desert','sulfur'])
const chartCache=new WeakMap()
export function expeditionSites(s){
  const key=Number.isInteger(s.frontier)?4+s.frontier:s.r
  const cache=chartCache.get(s)
  if(cache?.seed===s.seed&&cache.key===key)return cache.sites
  const sites=[]
  for(const [kind,title,art,backdrop,radius,detail] of legends){
    const seed=hash(s.seed,s.r,291,sites.length)
    for(let n=0;n<256;n++){
      const angle=seed*.001+n*2.399963,r=radius+Math.floor(n/12)
      const i=Math.round(Math.cos(angle)*r),j=Math.round(Math.sin(angle)*r)
      if(!fields.has(areaAt(s.seed,s.r,i,j,true,s.frontier))||sites.some(p=>p.i===i&&p.j===j))continue
      sites.push({i,j,kind,title,detail,art,backdrop})
      break
    }
  }
  chartCache.set(s,{key,seed:s.seed,sites})
  return sites
}

const sites=new Map()
// Use the same quiet clearing every time. The scheduled guardian is
// independent of the story vault and all sixteen permanent lair flags.
export function eventSite(seed){
  if(sites.has(seed))return sites.get(seed)
  for(let d=4;d<=8;d++)for(let j=-d;j<=d;j++)for(let i=-d;i<=d;i++){
    if(Math.max(Math.abs(i),Math.abs(j))!==d)continue
    const z=region(seed,0,i,j)
    if(z.type!==z.biome)continue
    const site={i,j,r:0}
    if(sites.size>=32)sites.clear()
    sites.set(seed,site)
    return site
  }
}

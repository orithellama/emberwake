import {hash,region,W,H} from './world.js'
import {expeditionSites,eventSite} from './expedition-chart.js'

// Each planetary palette has its own bandit camp, pirate port, burial
// grounds and island. The last sixteen rows follow permanent survey IDs.
const names=[
  ['Briar Toll','Gullhook','Thorn Chapel','Lantern Cay'],
  ['Ashknife','Boiler Bay','Kiln Graves','Sulfur Crown'],
  ['Snowblind','Rime Anchorage','Winter Barrows','Whitecap Isle'],
  ['Black Ribbon','Veil Quay','Hollow Choir','Wraith Rock'],
  ['Coral Cutters','Shell Cove','Sailors’ Rest','Turtle Cay'],
  ['Rime Knives','Glassfjord','Ice Sepulchre','Seal Rock'],
  ['Dune Levy','Brass Harbour','The Red Mounds','Salt Spire'],
  ['Cinder Dogs','Furnace Quay','Ash Urns','Obsidian Reef'],
  ['Prism Gang','Opal Reach','Quartz Tombs','Glass Key'],
  ['Chime Raiders','Bell Bay','Moss Crypts','Kingfisher Isle'],
  ['Rain Knives','Pomelo Wharf','Flooded Shrine','Orchid Cay'],
  ['Blight Camp','Violet Narrows','Fen Memorial','Ghost Reed Isle'],
  ['Scree Runners','Sky Quay','Cairn Field','Pillar Rock'],
  ['Dusk Outlaws','Hush Harbour','Night Bells','Eclipse Cay'],
  ['Brimstone Camp','Helio Port','Salt Catacombs','Sunspot Isle'],
  ['Ford Cutters','Delta Spit','The Fallen Levy','Broken Oar'],
  ['Wick Robbers','Lamp Dock','The Pale Yard','Moonless Key'],
  ['Goldgrass Gang','Saffron Haven','Banner Hill','Lion Rock'],
  ['Pearl Poachers','Blackwater Port','Drowned Court','Ink Reef'],
  ['Wire Rats','Static Wharf','Signal Cemetery','Relay Cay']
]
const charts=new Map()
function chart(seed,r,frontier){
  const index=Number.isInteger(frontier)?4+frontier:r
  const key=[seed,r,index].join('/')
  if(charts.has(key))return charts.get(key)
  const forbidden=expeditionSites({seed,r,frontier}),land=new Map(),sites=[]
  const event=index===0?eventSite(seed):null
  // Inside the protected ring of the gateway, no house can be founded.
  // Skip every established district, dungeon, lair and expedition.
  for(let i=-7;i<=7;i++)for(let j=-9;j<=7;j++){
    const d=Math.hypot(i*W,(j+1)*H)
    if(d>4070||d<1920||Math.hypot(i,j)<4||forbidden.some(p=>p.i===i&&p.j===j))continue
    if(event?.i===i&&event.j===j)continue
    const z=region(seed,r,i,j,frontier)
    if(z.type!==z.biome)continue
    land.set(i+','+j,{i,j,biome:z.biome,roll:hash(seed,r,i,j,872)})
  }
  const candidates=[...land.values()].sort((a,b)=>a.roll-b.roll)
  const coast=p=>['coast','wetlands'].includes(p.biome)
  const pair=candidates.filter(p=>land.has((p.i+1)+','+p.j))
  const port=pair.find(coast)||pair[0]
  function add(p,kind,n){
    if(!p)return
    const {i,j,biome}=p
    sites[n]={i,j,r,kind,biome,x:0,y:0,name:names[index][n],id:'raid-'+index+'-'+kind}
    land.delete(i+','+j)
  }
  if(port){
    add(port,'pirates',1)
    add(land.get((port.i+1)+','+port.j),'island',3)
  }
  for(const [kind,n] of [['bandits',0],['graveyard',2]]){
    const valid=candidates.filter(p=>land.has(p.i+','+p.j))
    add(valid.find(p=>sites.every(q=>Math.hypot(q.i-p.i,q.j-p.j)>=4))||valid[0],kind,n)
  }
  if(charts.size>=128)charts.delete(charts.keys().next().value)
  charts.set(key,sites)
  return sites
}
export function encounterSites(s){
  return s.continent===false?[]:chart(s.seed,s.r,s.frontier)
}
export function encounterSite(z){
  if(!z||z.inside||z.estateName||z.continent===false||!Number.isInteger(z.r)||!Number.isInteger(z.worldSeed)||Math.abs(z.i)>7||Math.abs(z.j+1)>8)return null
  return chart(z.worldSeed,z.r,z.frontier).find(p=>p.i===z.i&&p.j===z.j)||null
}
export const seaSite=z=>{
  const p=z?.encounterSite||encounterSite(z)
  return p?.kind==='pirates'||p?.kind==='island'
}

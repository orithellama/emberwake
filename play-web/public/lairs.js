import {region,legacyRegion,hash} from './world.js'
import {wildlife} from './wildlife.js'

// Four anchors per realm. Each guardian uses its own species palette,
// independent of its combat role, the other inhabitants and the seed.
const nests=[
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
const [b,c,h,n]=wildlife
const guards=[
  [[b[13],b[16]],[b[3],b[4],b[11]],[b[18],b[2]],[b[5],b[6],b[14]]],
  [[c[9],c[13]],[c[5],c[12]],[c[10],c[11]],[c[1],c[2],c[10]]],
  [[h[1],h[4]],[h[3],h[5]],[h[1],h[2],h[3]],[h[0],h[4]]],
  [[n[1],n[3]],[n[3],n[4]],[n[0],n[2]],[n[2],n[3],n[4]]]
]
// All attacks draw their actual warning pattern, including both casts.
// The last tier hits for 94–100 after the existing realm adjustment.
const patterns=[
  {kind:'reedstalker',hp:2000,damage:50,attack:'Double cleave',speed:269,range:144,radius:36,delay:1,followUp:.86,rest:1.7,
    hint:'Dodge two leaps, then a third below half health. Duck behind a tree to stop the charge.'},
  {kind:'mossguard',hp:4000,damage:65,attack:'Fault cross',range:148,radius:36,delay:1.22,followUp:.99,rest:1.81,cross:true,flanks:{offset:62,radius:30},
    hint:'Escape between the arms of each cross. Below half health the second cross turns 45°.'},
  {kind:'duskwing',hp:6500,damage:80,attack:'Starfall',range:162,radial:12,bolt:184,reach:243,delay:1.05,followUp:.91,rest:1.62,
    hint:'Step between two waves of twelve bolts. Below half health the second wave fires through the gaps.'},
  {kind:'mossguard',hp:10000,damage:94,attack:'Crownfall',range:174,radius:44,delay:1.24,followUp:1.11,rest:1.48,cross:true,flanks:{offset:72,radius:38},
    hint:'Dodge two huge crosses. Below half health the arms turn 45° after the first hit and a third strike follows.'}
]
export const champions=nests.map((places,r)=>places.map(([home,name,shape,biome,color,shade],tier)=>{
  const pattern=patterns[tier]
  return {...pattern,id:'lair-'+r+'-'+tier,name,home,shape,biome,color,shade,tier:tier+1,
    pulse:pattern.kind==='mossguard',sight:201,pace:41+2*tier,flies:tier===2,wild:true,lair:true,element:['spark','fire','frost','spark'][r]}
}))

// These are fixed bands of wilderness. Changing gear or levelling in a
// fight never changes the enemy's health or the value of that fight.
export const ranks=[
  {name:'I',distance:8,hp:300,damage:7},
  {name:'II',distance:12,hp:575,damage:14},
  {name:'III',distance:18,hp:925,damage:22},
  {name:'IV',distance:26,hp:1500,damage:31}
]
const veterans=new WeakMap()
export function strengthen(pack,z){
  if(!pack.length||z.inside)return pack
  const d=Math.hypot(z.i,z.j)
  const tier=ranks.findLastIndex(rank=>d>=rank.distance)
  if(tier<0)return pack
  let decks=veterans.get(pack)
  if(!decks){decks=[];veterans.set(pack,decks)}
  const bonus=ranks[tier]
  return decks[tier]??=pack.map(e=>({...e,skin:e,veteran:tier+1,hp:e.hp+bonus.hp,damage:e.damage+bonus.damage}))
}

const cache=new Map()
const distances=[16,26,38,52]
export function lairs(worldSeed,r,frontier){
  if(Number.isInteger(frontier)||!champions[r]||!Number.isInteger(worldSeed))return []
  const id=worldSeed+'/'+r
  if(cache.has(id))return cache.get(id)
  const result=champions[r].map((boss,tier)=>{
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
      if(z.biome===boss.biome){location=z;break}
    }
    const site=region(worldSeed,r,location.i,location.j)
    return {...site,id:site.key+'#lair',name:boss.home,boss,pack:[boss,...strengthen(guards[r][tier],site)]}
  })
  if(cache.size>12)cache.clear()
  cache.set(id,result)
  return result
}

export function lairAt(z){
  if(z.inside||z.continent===false||z.estateName||Math.hypot(z.i,z.j)<13)return
  return lairs(z.worldSeed,z.r,z.frontier).find(o=>o.i===z.i&&o.j===z.j)
}

// The atlas and travel list use the same personal state as streamed zones.
// Existing homesteads shelter their occupants and suppress wild encounters.
export function lairState(s,site){
  const town=s.estates?.[site.r]
  if(s.changes[site.id])return 'Defeated'
  if(town?.i===site.i&&town.j===site.j&&!town.pending)return 'Settled'
  return ''
}

import {planetBounds,coastDistance,shoreZone,isGullwake,islandTown} from './planet-bounds.js'
import {shoreEnemy} from './shore-life.js'
import {charterCity,charterName} from './city-charters.js'
import {encounterSite} from './encounter-land.js'
import {terrains,climateSample,originalClimate} from './geography.js'
import {footprint} from './art/footprints.js'
import {palace,orbitLayout} from './orbit.js'
import {settle,landing,makeRoom,roomKind,titles,wards} from './districts.js'
import { worlds } from './lore.js'
import {biomes} from './frontier.js'
import {bloomEnemies,bloomPack} from './bloomreach-enemies.js'
import {realmBosses,guardianStats} from './boss-roster.js'

import {hash,W,H,relayLot} from './world-grid.js'
export {hash,W,H}
export const cardinal=[[0,-1],[1,0],[0,1],[-1,0]]
export const kinds=['village','city','cave','dungeon']
export function random(seed){
  return ()=>{ seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296 }
}
const journeys=new Map()
export function layout(seed,realm,continent=false){
  if(continent){
    const key=seed*4+realm
    if(journeys.has(key))return journeys.get(key)
    const rng=random(hash(seed,realm,1489))
    const angle=rng()*Math.PI*2,sign=rng()<.5?1:-1
    const point=(turn,radius)=>{
      const a=angle+turn*sign+(rng()-.5)*.49
      return [Math.round(Math.cos(a)*radius),Math.round(Math.sin(a)*radius*1.16)]
    }
    const result={village:point(0,3+rng()*1.7),city:point(1.05,4+rng()*2.2),
      cave:point(2.03,5+rng()*2.8),dungeon:point(3.55,7+rng()*3.5)}
    if(journeys.size>24)journeys.clear()
    journeys.set(key,result)
    return result
  }
  const paths=cardinal.slice()
  const rng=random(hash(seed,realm,944))
  return Object.fromEntries(kinds.map(kind=>[kind,paths.splice(Math.floor(rng()*paths.length),1)[0]]))
}
const climates=[
  ['forest','meadow','rainforest','coast','tundra','elfwood','desert','highlands'],
  ['badlands','obsidian','desert','badlands','obsidian','highlands','sulfur','sulfur'],
  ['tundra','meadow','highlands','tundra','forest','wetlands','coast','highlands'],
  ['wetlands','forest','badlands','highlands','coast','tundra','forest','wetlands']
]
// Scatter climate centres through the world. The cells used for streaming do
// not determine the size of a landscape or how far apart settlements are.
const belts=[
  'coast forest wetlands', 'tundra tundra highlands forest', 'desert desert badlands coast',
  'badlands highlands badlands desert','tundra highlands tundra coast','forest forest meadow wetlands',
  'wetlands forest meadow forest','wetlands coast highlands wetlands','highlands tundra highlands coast',
  'forest forest wetlands badlands','desert badlands highlands desert','badlands wetlands highlands coast',
  'wetlands forest coast wetlands','meadow desert highlands meadow','coast wetlands highlands',
  'obsidian wetlands highlands forest'
].map(row=>row.split(' '))
// Drainage and saved foundations predate the new vegetation. Keep the
// original elevation band for the water and cliff simulation.
const geology=[
  ['forest','meadow','wetlands','coast','highlands','forest','desert','meadow'],
  ['badlands','highlands','desert','badlands','forest','desert','coast','wetlands']
]
export function biomeAt(seed,r,i,j,frontier,rock=false){
  if(!rock&&!Number.isInteger(frontier))return terrains[climateSample(seed,r,i,j)&15]
  const survey=Number.isInteger(frontier)&&i*i+j*j>64
  const u=i/(survey?7.2:3.3),v=j/(survey?8.4:3.7)
  let best=Infinity,biome
  for(let a=Math.floor(u)-1;a<=Math.floor(u)+1;a++)for(let b=Math.floor(v)-1;b<=Math.floor(v)+1;b++){
    const n=hash(seed,r,a,b,1853+(survey?31*(frontier+1):0))
    const dx=u-a-(n&1023)/1024,dy=v-b-(n>>10&1023)/1024
    const d=dx*dx+dy*dy
    if(d<best){best=d;biome=belts[frontier]?.[(n>>>20)%belts[frontier].length]??(rock&&geology[r]||climates[r])[n>>>29]}
  }
  if(Math.abs(i)+Math.abs(j)<=1)return belts[frontier]?.[0]??['meadow','badlands','tundra','wetlands'][r]
  return biome
}
const sites=['caravan','observatory','shipwreck','sanctuary','graveyard','oasis','watchpost','fair']
// Only these four sites join the three campaign towns in the realm ledger.
// Reuse historical town lots so wilderness lairs and player homes stay clear.
const seats=new Map()
const borderBiomes=[
  ['desert','tundra','forest','rainforest'],['desert','obsidian','sulfur','highlands'],
  ['tundra','forest','coast','highlands'],['wetlands','highlands','forest','badlands']
]
const seatNames=[
  ['Qasra','Rimeholt','Aldermere','Tamara'],
  ['Saruk','Glasskeep','Orsan','Drak Tor'],
  ['Skeld','Wolfsden','Ternhaven','Caer Vey'],
  ['Mireholt','Greywatch','Yewmere','Black Cairn']
]
export function borderSeats(seed,r,frontier){
  const id=seed+'/'+r+'/'+(frontier??'')
  if(seats.has(id))return seats.get(id)
  const options=[],towns=[]
  for(let i=-21;i<=21;i++)for(let j=-21;j<=21;j++){
    const d=i*i+j*j
    if(d<100||d>441||hash(seed,r,i,j,166)%100<94)continue
    options.push({i,j,d,biome:biomeAt(seed,r,i,j,frontier)})
  }
  const targets=belts[frontier]||borderBiomes[r]
  for(let k=0;k<4;k++){
    let best=-Infinity,chosen
    for(const p of options){
      let distance=p.d
      for(const t of towns)distance=Math.min(distance,(t.i-p.i)**2+(t.j-p.j)**2)
      if(!distance)continue
      const score=(p.biome===targets[k%targets.length]?100:0)+Math.min(140,distance)-p.d*.12
      if(score>best){chosen=p;best=score}
    }
    if(chosen)towns.push({...chosen,name:seatNames[r][k],type:k<2?'borough':'hamlet'})
  }
  if(seats.size>=128)seats.clear()
  seats.set(id,towns)
  return towns
}
// Chart the permanent relay lots around any point on the surface. Match
// the generation roll before computing local climate or a settlement plan.
export function charterTowns(s,radius=64){
  const {seed,r,i,j,frontier}=s,towns=[]
  if(!s.continent)return towns
  for(let a=i-radius;a<=i+radius;a++)for(let b=j-radius;b<=j+radius;b++){
    if((a-i)**2+(b-j)**2>radius**2||!relayLot(hash(seed,r,a,b,166)))continue
    const z=region(seed,r,a,b,frontier)
    if(charterCity(z))towns.push(z)
  }
  return towns
}
export function areaAt(seed,r,i,j,continent=false,frontier,legacy=false){
  if(!i&&!j)return 'harbor'
  const route=layout(seed,r,continent)
  for(const kind of kinds)if(i===route[kind][0]&&j===route[kind][1])return kind
  if(continent){
    if(i===0&&j===-1)return 'haven'
    const [cx,cy]=route.city,[vx,vy]=route.village
    if(i===cx&&j===cy-1)return 'fort'
    if(i===cx&&j===cy+1)return 'quays'
    if(j===cy&&i===cx+1)return 'arts'
    if(j===cy&&i===cx-1)return 'ward'
    if(j===vy&&i===vx+1)return 'fields'
    if(j===vy&&i===vx-1)return 'orchards'
    if(!legacy&&j===cy-1&&Math.abs(i-cx)===1)return i<cx?'garrison':'abbey'
    if(!legacy&&(Math.abs(i)>24||Math.abs(j)>30)){
      const chart=planetBounds(seed,r,frontier)
      if(islandTown(seed,r,frontier,i,j))return 'borough'
      if(isGullwake(seed,r,frontier,i,j))return 'gullwake'
      const gap=coastDistance(chart,i*W,j*H)
      if(gap< -840)return 'sea'
      if(gap<840)return 'coast'
      if(Math.hypot(i*W,j*H)>chart.half*.72&&!chart.outcrops.some(p=>p.relay&&p.x===i*W&&p.y===j*H))return biomeAt(seed,r,i,j,frontier)
    }
    const n=hash(seed,r,i,j,166),p=n%100
    if(legacy&&Math.hypot(i,j)>8){
      if(p>97)return 'borough'
      if(p>93)return 'hamlet'
    }
    if(!legacy&&p>=94&&Math.abs(i)<=21&&Math.abs(j)<=21){
      const site=borderSeats(seed,r,frontier).find(p=>p.i===i&&p.j===j)
      if(site)return site.type
    }
    const local=legacy||i*i+j*j<=144
    if(p<18&&(local||n%3===0))return sites[(n>>9)&7]
    if(legacy?p>=18&&p<23:relayLot(n))return 'outpost'
    if(p>=23&&p<33&&(local||n%3===0))return p<28?'ruins':'quarry'
    if(p>=33&&p<38){
      if(legacy||n%17===0&&i*i+j*j>=100)return 'waystone'
      if(local)return 'campsite'
    }
    if(legacy)return terrains[originalClimate(seed,r,i,j)&15]
    return biomeAt(seed,r,i,j,frontier)
  }
  return ['orchard','quarry','ruins','grove','outpost','marsh'][hash(seed,r,i,j)%6]
}
// The lair search uses the original wilderness mask. A changed search
// order would move a defeated guardian and invalidate its saved kill ID.
export function legacyRegion(seed,r,i,j){
  return {i,j,r,type:areaAt(seed,r,i,j,true,undefined,true),biome:terrains[originalClimate(seed,r,i,j)&15]}
}
export function region(seed,r,i,j,frontier){
  const port=islandTown(seed,r,frontier,i,j)
  return {...(port&&{folk:port.folk,placeName:port.name}),r,i,j,frontier,worldSeed:seed,seed:hash(seed,r,i,j,30),key:zoneKey(r,i,j),inside:'',depth:0,
    biome:biomeAt(seed,r,i,j,frontier),type:areaAt(seed,r,i,j,true,frontier),continent:true}
}
const neonDistricts={
  cave:'Line Zero',dungeon:'Switchyard',harbor:'Relay Terminal',quays:'Night Exchange',fort:'Grid Command',
  arts:'Radio Quarter',ward:'Battery Park',orchards:'Sky Gardens',fields:'Roof Farms',obsidian:'Glass Towers'
}
// A woodland has a stable name across its streaming boundaries.
const countryNames=[
  {meadow:'Clover Downs',forest:'Alderwood',rainforest:'Orchid Jungle',elfwood:'Court of Thorns',coast:'Shell Bay',desert:'Qasra Dunes',tundra:'Rimefell',highlands:'West Crags'},
  {highlands:'Anvil Ridge',desert:'Saruk Sands',badlands:'The Cinderfields',obsidian:'Glass Spires',sulfur:'Brimstone Flats'},
  {highlands:'Crown Peaks',meadow:'Brightmoor',forest:'Wolfpine',coast:'Tern Sound',tundra:'Whitepine Reach'},
  {wetlands:'The Sunken March',forest:'Yewwood',highlands:'The Barrows',tundra:'The Pale Waste',badlands:'Sable Cut'}
]
export function areaName(zone){
  const {type,r,i,j,inside}=zone, w=biomes[zone.frontier]??worlds[r]
  if(zone.placeName)return zone.placeName
  if(!inside&&type==='gullwake')return 'Gullwake Isle'
  if(!inside&&type==='sea')return 'Outer Sea'
  if(!inside&&zone.continent&&(Math.abs(i)>24||Math.abs(j)>30)){
    const chart=planetBounds(zone.worldSeed,r,zone.frontier)
    const isle=chart.islands.find(p=>Math.hypot((i*W-p.x)/p.rx,(j*H-p.y)/p.ry)<1.28)
    if(isle)return isle.name
    if(type==='coast'&&coastDistance(chart,i*W,j*H)<840)return 'Saltwind Beach'
  }
  if(inside==='moon')return 'Vesper · Moon City'
  if(inside==='cabin')return 'Crew deck'
  if(zone.estateName&&!inside)return zone.estateName
  const raid=encounterSite(zone)
  if(raid)return raid.name
  if(roomKind(inside))return titles[roomKind(inside)]
  if(!inside&&zone.frontier===15&&neonDistricts[type])return neonDistricts[type]
  const districts={quays:'Merchant Row',fort:'Northgate',arts:'Bell Quarter',ward:'Hearth Ward',haven:['Rosegate','Ashgate','Frostgate','Dusk Gate'][r],orchards:'West Orchard',fields:'East Farmlands'}
  if(districts[type]&&!inside)return districts[type]
  if(inside?.startsWith('deep'))return ['Underbloom','Furnace Pit','Cloud Crypt','Moonless Mine'][r]+'  ·  B'+inside.slice(4)
  if(inside) return inside==='cave'?'Echo Cavern':'The Sealed Vault'
  if(charterCity(zone))return charterName(zone.biome?zone:{...zone,biome:biomeAt(zone.worldSeed,r,i,j,zone.frontier)})
  if(type==='village')return w.village
  if(type==='city')return w.town
  if(type==='harbor')return w.name||'Landing pad'
  if(type==='cave')return 'Crystal Hollow'
  if(type==='dungeon')return 'Warden’s Gate'
  if((type==='borough'||type==='hamlet')&&zone.worldSeed!=null){
    const town=borderSeats(zone.worldSeed,r,zone.frontier).find(p=>p.i===i&&p.j===j)
    if(town)return town.name
  }
  if(type==='garrison'||type==='abbey')return w.town+(type==='garrison'?' Garrison':' Abbey')
  if(zone.continent&&terrains.includes(type)){
    if(!Number.isInteger(zone.frontier)&&countryNames[r][type])return countryNames[r][type]
    return w.town+' '+type[0].toUpperCase()+type.slice(1)
  }
  if(type==='elfwood')return 'Court of Thorns'
  if(type==='rainforest')return 'Orchid Jungle'
  if(type==='obsidian')return 'Glass Spires'
  if(type==='sulfur')return 'Brimstone Flats'
  const first=['Windfall','Drifting','Stillwater','Broken','Hollow','Silver','Dewdrop','Lost','Starfall','Violet','Raven','Honey','Cobalt','Ghost','Amber','Wildrose','Bleak','Dawn','Saffron','Bell','Ivory','Salt','Ruby','Copper','Sunlit','Fern','Quiet','Ashen','Fox','Verdant','Wolf','Thorn'][hash(zone.seed,i,j)%32]
  return first+' '+type[0].toUpperCase()+type.slice(1)
}
export const zoneKey=(r,i,j,inside='')=>[r,i,j,inside].join(':')
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const monsters=['slime','bat','demon','wraith','guardian','cow',...Object.keys(bloomEnemies)]
// All animals can be targeted. Grazing cattle never threaten travel or rest.
export const isThreat=o=>!o.gone&&o.kind!=='cow'&&monsters.includes(o.kind)
// Distance, expedition depth and blood moon bonuses stack on this base.
const baseHP={cow:36,slime:30,bat:48,demon:82,wraith:70}
export const monsterHP=(kind,r)=>kind==='guardian'?realmBosses[r].hp:bloomEnemies[kind]?.hp??(baseHP[kind]+13*r)
export const resources=['tree','ore','shroom','bush','log','cactus','flower']
export const solid={spire:24,relay:15,shuttle:22,palace:21,tree:9,rock:10,ore:10,house:27,tower:23,market:23,ship:29,cave:23,dungeon:27,shrine:9,chest:8,sign:6,cactus:6,stump:6,peak:32,inn:32,forge:33,chapel:30,library:34,bakery:31,guild:33,bank:27,well:14,fountain:22,statue:13,lantern:4,wagon:13,bench:9,crates:8,awning:16}
export function generate(seed,r,i=0,j=0,inside='',continent=false,ground,chops,frontier){
  const type=areaAt(seed,r,i,j,continent,frontier), key=zoneKey(r,i,j,inside)
  const depth=inside.startsWith('deep')?Number(inside.slice(4)):0
  const n=hash(seed,r,i,j,depth?100+depth:inside==='cave'?31:inside?32:30), rng=random(n)
  const objects=[]
  let pack
  function add(kind,x,y,v=0,extra={}){
    if(r===0&&continent&&type!=='harbor'&&kind!=='guardian'&&monsters.includes(kind)){
      pack??=bloomPack(type,biomeAt(seed,r,i,j,frontier),inside,depth,Math.hypot(i,j),random(hash(n,795)))
      kind=pack.shift()??kind
    }
    const e={kind,x,y,v,id:key+'#'+objects.length,...extra}
    if(monsters.includes(kind)){
      e.homeX=x;e.homeY=y
      e.hp=e.max=monsterHP(kind,r)
      if(kind==='guardian'){
        e.profile=guardianStats(r,frontier,!!depth)
        e.hp=e.max=e.profile.hp
        e.element=e.profile.element
      }
      if(bloomEnemies[kind]?.element)e.element=bloomEnemies[kind].element
      e.phase=rng()*6
    }
    objects.push(e)
    return e
  }
  const scatter=(k,count,pad)=>{
    for(let a=0;a<90&&count>0;a++){
      const x=Math.round(rng()*414-207), y=Math.round(rng()*244-122)
      if(Math.abs(x)<20||Math.abs(y)<17||x*x/(209*209)+y*y/(127*127)>1) continue
      if(type==='harbor'&&x>18&&x<108&&y>24&&y<91)continue
      if(objects.some(o=>Math.hypot(o.x-x,(o.y-y)*1.24)<pad+(solid[o.kind]||6)))continue
      const kind=Array.isArray(k)?k[Math.floor(rng()*k.length)]:k
      add(kind,x,y,monsters.includes(kind)?r:Math.floor(rng()*4))
      count--
    }
  }
  if(inside==='moon'||inside==='cabin'){
    orbitLayout(inside,r,add)
    return {r,i,j,inside,depth:0,type,key,seed:n,objects,worldSeed:seed,continent:true,moon:inside==='moon',cabin:inside==='cabin'}
  }
  if(roomKind(inside)){
    const shop=roomKind(inside)
    makeRoom(shop,add,r)
    const port=continent&&islandTown(seed,r,frontier,i,j)
    if(port)for(const o of objects)o.folk=port.folk
    return {r,i,j,inside,depth:0,type,key,seed:n,objects,shop,worldSeed:seed,continent:true,...(port&&{folk:port.folk})}
  }
  if(depth){
    add('cave',0,120,0,{exit:true})
    if(depth<5)add('dungeon',0,-93,r,{deeper:true})
    else add('chest',0,-78,0,{vault:true})
    const side=rng()<.5?1:-1
    add('chest',side*128,-46)
    if(depth%2===0)add('fire',-side*126,-52)
    for(let k=0;k<4;k++){
      const x=-126+84*k,y=Math.floor(80*rng()-40)
      for(let m=-1;m<=1;m++)add(m===0?'ore':'rock',x+m*7,y+m*24)
    }
    scatter(['bat','demon','wraith'],2+depth,26)
    scatter(['ore','shroom','rock'],9,17)
    if(depth===5)add('guardian',0,-18,r,{champion:true})
    for(const o of objects)if(o.hp&&!o.champion)o.max=o.hp+=depth*5
  }else if(inside){
    add('cave',0,125,0,{exit:true})
    add('shrine',0,-73,r,{puzzle:inside})
    add('chest',inside==='cave'?-136:136,-38,0,{relic:r*3+(inside==='cave'?1:2)})
    if(inside==='dungeon')add('guardian',0,-20,r,{boss:true})
    for(const x of [-95,95]){
      add('ore',x,-75);add('rock',x,60);add('shroom',x+26,70)
    }
    scatter(['bat','wraith','demon'],inside==='cave'?3:4,42)
    scatter(['rock','ore','shroom'],9,23)
  }else if(continent && type!=='harbor'){
    const z=region(seed,r,i,j,frontier)
    if(type==='sea'||type==='gullwake')return {...z,objects}
    if(wards.includes(type)){
      settle(z,objects,rng,add,dx=>wards.includes(areaAt(seed,r,i+dx,j,true,frontier)))
      if(z.folk)for(const o of objects)o.folk=z.folk
      if(type==='city')palace({...z,objects},add)
      fitGardens(z,objects,ground)
    }else{
      placeRegion(z,objects,rng,add,ground)
      clearScenery(z,objects,ground,chops)
      const raid=encounterSite(z)
      if(ground&&(raid?.kind==='island'||shoreZone(z)))placeShoreLife(z,objects,ground,raid)
      if(r===1&&!Number.isInteger(frontier)&&type===z.biome){
        const vents=objects.filter(o=>!o.gone&&o.kind==='rock').slice(0,z.biome==='sulfur'?4:2)
        for(const o of vents)o.vent=true
      }
    }
    return {...z,objects}
  }else if(type==='harbor'){
    // The safe landing is composed around the ship. The orchard around it grows from the seed.
    add('ship',-94,-62,r)
    add('fire',-38,-25)
    add('sign',36,-23)
    add('chest',92,-47,0,{relic:r*3})
    add('tree',152,-54,rng()>.5?0:3)
    add('tree',-165,-35,0)
    add('tree',-123,69,3)
    add('tree',195,24,1)
    add('tree',-195,29,1)
    add('shroom',-142,-26)
    add('shroom',133,-35)
    add('shroom',-63,38)
    add('shroom',153,69)
    add('ore',-80,80)
    add('ore',193,-24)
    add('rock',-175,53)
    add('rock',68,-95)
    add('rock',116,80)
    add('bush',-114,-92)
    add('bush',126,-69)
    add('bush',-148,52)
    add('flower',-52,-62)
    add('flower',52,-67)
    add('flower',117,32)
    add('flower',-96,24)
    add('slime',92,21,r)
    add('slime',-60,103,r)
    add('angel',-39,-94,r)
    scatter(['flower','bush','rock','shroom'],11,18)
    if(continent){
      const z=region(seed,r,i,j,frontier)
      add('shrine',-149,-70,0,{waystone:true})
      add('villager',-6,76,r,{resident:6,homeX:-6,homeY:76})
      const baker=add('villager',126,100,(r+1)%4,{resident:2})
      const first=scatterWild(z,objects,rng,add,ground,true)
      // Move onto the new southern walk after preserving the old scatter.
      baker.homeX=baker.x=102;baker.homeY=baker.y=134
      landing(z,objects,add)
      fitGardens(z,objects,ground)
      clearScenery(z,objects,ground,chops,first)
      landingLogs(z,objects,ground,add)
      return {...z,objects}
    }
  }else if(['city','village','outpost'].includes(type)){
    const city=type==='city'
    add(city?'tower':'house',-59,-44,r%3)
    add('house',63,-58,1)
    add('market',-123,37,0)
    add('villager',-92,38,1,{merchant:true})
    add('villager',36,-22,r%3)
    add('fire',47,40)
    add('angel',109,28,r)
    if(city){
      add('tower',145,-24,2);add('house',-146,-38,1);add('market',98,78,2)
      add('villager',65,70,2,{smith:true})
    }else{
      add('tree',137,-35,r%3);add('tree',-138,-29,3)
      if(type==='village')add('letter',81,-26)
    }
    scatter('tree',4,31)
    scatter(['flower','bush','shroom','ore'],12,20)
    const homes=[[-53,-7],[-34,41],[79,11],[-113,-5],[130,55],[-6,-66],[-64,82]]
    homes.slice(0,city?7:type==='village'?4:2).forEach(([x,y],index)=>{
      add('villager',x,y,(index+r)%4,{resident:1+(index+2*r)%7,homeX:x,homeY:y})
    })
  }else{
    if(type==='cave'||type==='dungeon'){
      add(type,0,-55,r);add('sign',-42,-26)
      add('fire',57,-37)
    }else if(type==='ruins'||type==='quarry'){
      add(type==='ruins'?'dungeon':'cave',0,-56,r,{expedition:true})
      add('sign',42,-30)
    }else add('chest',rng()>.5?58:-58,-42)
    scatter(type==='quarry'?'ore':'tree',type==='orchard'?10:6,31)
    scatter(['rock','ore','bush','shroom',r===1?'cactus':'log','flower'],18,16)
    scatter(['slime','bat',r===1?'demon':'wraith'],4+Math.min(4,Math.abs(i)+Math.abs(j)),28)
  }
  return {r,i,j,inside,depth,seed:n,type,key,objects,continent,worldSeed:seed}
}

// Trail planning can reserve a camp before its objects are streamed in.
export const encounterPosition=rng=>[Math.round(rng()*210-105),Math.round(rng()*140-70)]

// The coast has its own random stream so a new animal never shifts a
// chest, harvested tree or resident in existing saves. Prefer the tideline.
function placeShoreLife(z,objects,ground,raid){
  const rng=random(hash(z.seed,18202))
  const chart=planetBounds(z.worldSeed,z.r,z.frontier)
  const spots=[]
  for(let k=0;k<114;k++){
    const x=Math.round((rng()-.5)*(W-2*enemyInset)),y=Math.round((rng()-.5)*(H-2*enemyInset))
    const gap=raid?144-Math.hypot(.79*x,y):coastDistance(chart,z.i*W+x,z.j*H+y)
    if(gap<5||gap>310)continue
    spots.push({x,y,score:Math.abs(gap-29)})
  }
  let slot=0
  for(const {x,y} of spots.sort((a,b)=>a.score-b.score)){
    if(objects.some(o=>!o.gone&&Math.hypot(o.x-x,o.y-y)<(o.native?.shore?65:15)+(solid[o.kind]||7)))continue
    if(['water','wood','stone'].includes(ground(z,x,y)))continue
    if(ground.clearBase&&!ground.clearBase(z,x,y,7))continue
    objects.push(shoreEnemy(z,x,y,slot++))
    if(slot===2)break
  }
}

function placeRegion(z,objects,rng,add,ground){
  const {r,type}=z
  const range=(a,b)=>Math.round(a+(b-a)*rng())
  // Keep the doorway and return point together, even in a distant wilderness.
  const gate=['cave','dungeon','quarry','ruins'].includes(type)
  const [x,y]=encounterPosition(rng)
  const side=rng()<.5?1:-1
  const resident=(a,b,k)=>add('villager',a,b,k%4,{resident:k%7+1,homeX:a,homeY:b})
  const stone=(a,b)=>add('shrine',a,b,r,{waystone:true})
  if(gate){
    const expedition=type==='quarry'||type==='ruins'
    add(expedition?type==='quarry'?'cave':'dungeon':type,0,-55,r,{expedition})
    add('fire',54*side,-51)
    add('lantern',-54*side,-51,r)
    for(let k=0;k<8;k++)add(k%3?'rock':'ore',range(-90,90),range(-120,-96))
  }else if(sites.includes(type)){
    const gateKind={caravan:'villager',observatory:'tower',shipwreck:'ship',sanctuary:'angel',graveyard:'shrine',oasis:'sign',watchpost:'tower',fair:'market'}[type]
    add(gateKind,x,y,r%3,{encounter:type})
    if(type==='graveyard')for(let k=-2;k<=2;k++)add('shrine',x+k*45,y-52,r,{encounter:type,memorial:true})
    if(type==='observatory'||type==='sanctuary'||type==='watchpost')add('lantern',x-68,y+17,r)
    if(type==='fair'||type==='caravan'){
      add('market',x+side*80,y-30,2)
      add('market',x-side*73,y-25,1)
      add('fire',x+15,y+40)
      for(let k=0;k<5;k++)resident(x+range(-70,70),y+range(26,62),k+r)
    }else if(type==='oasis'||type==='sanctuary'){
      for(let k=0;k<9;k++)add(k%2?'flower':'tree',x+range(-87,87),y+range(-65,-25),k%4)
      add('fire',x+50,y+30)
    }else if(type==='shipwreck'){
      for(let k=0;k<10;k++)add(k%2?'ore':'log',x+range(-70,70),y+range(35,71))
    }
  }else if(type==='waystone'||type==='campsite'){
    if(type==='waystone')stone(x,y)
    else add('sign',x,y,r)
    add('fire',x+side*41,y+18)
    resident(x-side*42,y,range(0,6))
  }else if(rng()<.25)add('chest',x,y)
  scatterWild(z,objects,rng,add,ground,false)
  // Visitors gather around the fire. Use the original random offsets for
  // variation within separate spots, after the seeded scatter has run.
  if(type==='fair'||type==='caravan'){
    const spots=[[-66,29],[-39,57],[-10,31],[32,61],[65,28]]
    for(const [k,o] of objects.filter(p=>p.resident).entries()){
      const [a,b]=spots[k]
      o.homeX=o.x=x+a+Math.round((o.x-x)/14)
      o.homeY=o.y=y+b+Math.round((o.y-y-44)/5)
    }
  }
}

const forage={
  rainforest:['tree','tree','tree','flower','bush','shroom','ore','log'],
  elfwood:['tree','tree','tree','tree','shroom','shroom','shroom','ore'],
  obsidian:['peak','peak','rock','ore','ore','tree','shroom'],
  sulfur:['rock','rock','ore','ore','peak','shroom','tree'],
  forest:['tree','tree','tree','tree','log','bush','shroom','shroom','flower'],
  meadow:['tree','bush','flower','flower','shroom','log','ore'],
  coast:['rock','bush','ore','log','flower','tree'],
  highlands:['peak','rock','tree','rock','ore','flower','ore'],
  desert:['rock','cactus','cactus','ore','bush','log'],
  badlands:['rock','peak','cactus','ore','ore','shroom','tree'],
  wetlands:['shroom','shroom','tree','log','bush','flower'],
  tundra:['peak','tree','shroom','ore','rock','tree','flower']
}
export const enemyInset=46
function scatterWild(z,objects,rng,add,ground,outer){
  const {r,type,biome}=z
  // Preserve both staple resources and the local export in every climate.
  const choices=Number.isInteger(z.frontier)?[...forage[biome],'tree','ore']:forage[biome]
  const first=objects.length,placement=ground?.placement||ground
  const pick=pool=>pool[Math.floor(rng()*pool.length)]
  const town=['outpost','village','city','fair','caravan','sanctuary','waystone','campsite','oasis'].includes(type)
  const danger=Math.min(5,Math.floor(Math.hypot(z.i,z.j)/4))
  const tidal=type==='coast'&&shoreZone(z)
  const crowd=outer?0:town?0:3+Math.floor(rng()*4)+danger
  const count=outer?36:town?38:['rainforest','forest','elfwood'].includes(biome)?99:biome==='meadow'?42:58
  const clusters=Array.from({length:6},()=>[rng()*460-230,rng()*340-170])
  let placed=0
  for(let tries=0;tries<(count+crowd)*7&&placed<count+crowd;tries++){
    const enemy=placed<crowd
    let kind=enemy?pick(['slime','bat','slime',r===1?'demon':'wraith',r>0?'demon':'bat']):pick(choices)
    if(type==='quarry'&&!enemy&&rng()<.35)kind='ore'
    if(kind==='peak'&&(town||outer))kind='rock'
    const size=solid[kind]||6,edge=enemy?enemyInset:size+4
    const cluster=!outer&&!enemy&&rng()<.49?pick(clusters):null
    const x=Math.round(cluster?cluster[0]+rng()*145-73:rng()*W-W/2)
    const y=Math.round(cluster?cluster[1]+rng()*108-54:rng()*H-H/2)
    if(Math.abs(x)>W/2-edge||Math.abs(y)>H/2-edge)continue
    if(outer&&Math.abs(x)<210&&Math.abs(y)<126)continue
    if(Math.abs(x)<20&&Math.abs(y)<42)continue
    if(placement){
      const land=placement(z,x,y)
      if(enemy&&tidal&&land==='water')continue
      if(!enemy&&(land==='water'||land==='wood'||land==='dirt'&&size>6))continue
    }
    const gap=enemy?41:kind==='peak'?38:size+4
    if(objects.some(o=>Math.hypot(x-o.x,(y-o.y)*1.25)<gap+(solid[o.kind]||7)))continue
    const e=add(kind,x,y,enemy?r:Math.floor(rng()*4))
    if(enemy)e.hp=e.max+=danger*3
    placed++
  }
  return first
}

// Keep harvest IDs (including those of depleted nodes) by thinning after
// the original scatter. The same seed always leaves the same pockets open.
// The hand-placed starter supplies and scenery at discoveries come first.
function thinWild(z,objects,chops){
  const {biome,type}=z
  const limit={tree:7,ore:4,log:1,shroom:4,bush:4,flower:5,cactus:5,rock:6,peak:3}
  if(['rainforest','forest','elfwood'].includes(biome))Object.assign(limit,{tree:18,shroom:6,log:3})
  if(biome==='wetlands')Object.assign(limit,{shroom:8,log:2})
  if(biome==='coast')limit.log=3
  if(biome==='highlands'||biome==='badlands')limit.ore=7
  if(biome==='desert')Object.assign(limit,{bush:3,ore:3,rock:5,log:0,cactus:6})
  if(type==='quarry')limit.ore=10
  if(type==='shipwreck')limit.log=4
  if(type==='harbor')Object.assign(limit,{tree:6,ore:3,log:1,shroom:4,bush:3,flower:4,cactus:2,rock:4})
  else{
    const abundance=.65+(hash(z.seed,182)%36)/100
    for(const k of Object.keys(limit))limit[k]=Math.round(limit[k]*abundance)
  }
  for(const o of objects){
    if(o.gone||!(o.kind in limit))continue
    // Let an existing player finish a partly cut trunk or vein. Other
    // slots do not refill when the last chop removes this exception.
    if(--limit[o.kind]<0&&!chops?.[o.id])o.gone=true
  }
}

const decor=['crates','flowers','garden','fence','hay']
const overlaps=(x,y,[w,h],p,other)=>Math.abs(x-p.x)<w+other[0]+2&&y-h<p.y+2&&p.y-other[1]<y+2
const lots={
  ship:[43,72],wagon:[23,34],market:[31,53],tower:[32,98],cave:[34,45],dungeon:[37,75],relay:[31,81],
  fire:[12,20],shrine:[10,24],lantern:[10,39],sign:[9,17],chest:[13,22],bench:[17,17]
}
export const fixedBox=o=>lots[o.kind]||(o.doorway?[solid[o.kind]+12,90]:
  monsters.includes(o.kind)||o.kind==='villager'||o.kind==='angel'?[9,15]:undefined)

// Two fallen logs let a new visitor light a fire even when every native
// tree is locked. Append after thinning to preserve all saved harvest IDs.
function landingLogs(z,objects,ground,add){
  let need=2-objects.filter(o=>o.kind==='log'&&!o.gone).length
  const box=footprint({kind:'log'})
  // On ocean planets only a narrow strip of shore can be dry. Sweep
  // outward in small steps, leaving the center open for the first camp.
  for(let r=140;r<=260&&need>0;r+=8){
    for(let a=0;a<Math.PI*2&&need>0;a+=8/r){
      const x=Math.round(r*Math.cos(a)),y=Math.round(r*Math.sin(a))
      if(Math.abs(y)>190||Math.hypot(x,y+42)<128)continue
      if(ground?.clearBase&&!ground.clearBase(z,x,y,10,box,'log'))continue
      if(objects.some(o=>!o.gone&&(Math.hypot(x-o.x,y-o.y)<(o.kind==='log'?80:23)||
          overlaps(x,y,box,o,footprint(o)||fixedBox(o)||[7,12]))))continue
      add('log',x,y)
      need--
    }
  }
}

// Keep props in their own lot. Search along planted rows first so an
// obstructed fence does not jump to the opposite side of the district.
function fitGardens(z,objects,ground){
  if(!ground?.clearBase)return
  const taken=[]
  for(const o of objects){
    const b=fixedBox(o)
    if(b&&!o.gone)taken.push([o,b])
  }
  // Fit fences and fixtures before the plants that grow around them.
  const props=objects.filter(o=>decor.includes(o.kind))
  if(z.type!=='harbor')props.push(...objects.filter(o=>resources.includes(o.kind)))
  for(const o of props){
    if(o.gone)continue
    const box=footprint(o)
    if(!box)continue
    // Keep saved plot IDs. Leave a full canopy between orchard rows
    // and put their sunleaf along the outside edge of the fence.
    if(z.type==='orchards'){
      if(o.kind==='tree')o.y=o.v===1?92:157
      if(o.kind==='flower')o.y=200
    }else if(z.type==='fields'&&o.kind==='flower')o.y=73
    const [w,h]=box
    o.x=Math.sign(o.x)*Math.min(Math.abs(o.x),W/2-w-2)
    const fits=(x,y)=>{
      if(Math.abs(x)>W/2-w-2||y-h< -H/2||y>H/2-3)return false
      if(taken.some(([p,b])=>overlaps(x,y,box,p,b)))return false
      if(!ground.clearBase(z,x,y,solid[o.kind]||5,box,o.kind))return false
      o.x=x;o.y=y
      taken.push([o,box])
      return true
    }
    if(fits(o.x,o.y))continue
    let found=false
    for(let d=6;d<=72&&!found;d+=6){
      for(const dx of [0,-d,d]){
        if(dx&&fits(o.x+dx,o.y)||fits(o.x+dx,o.y-d)||fits(o.x+dx,o.y+d)){
          found=true
          break
        }
      }
    }
    if(!found)o.gone=true
  }
}

function clearScenery(z,objects,ground,chops,first=Infinity){
  // Preserve saved harvest IDs and the random stream. Move only affected
  // objects after the original scatter has finished, including home anchors.
  thinWild(z,objects,chops)
  if(!ground?.placement)return
  const boxes=objects.map(footprint)
  const fixed=objects.map(fixedBox)
  for(let i=0;i<objects.length;i++){
    const o=objects[i],size=solid[o.kind]||6,box=boxes[i]
    if(o.gone||!box&&!monsters.includes(o.kind)||decor.includes(o.kind))continue
    const blocked=(x,y)=>{
      if(box){
        if(Math.abs(x)>W/2-box[0]||y-box[1]< -H/2)return true
        for(let k=0;k<objects.length;k++){
          const p=objects[k],other=boxes[k]
          if(p.gone||p===o)continue
          if(!other){
            if(fixed[k]&&overlaps(x,y,box,p,fixed[k]))return true
            continue
          }
          if(k>i&&!decor.includes(p.kind))continue
          if(overlaps(x,y,box,p,other))return true
          if(o.kind===p.kind&&Math.hypot(x-p.x,y-p.y)<(o.kind==='cactus'||o.kind==='log'?80:46))return true
        }
      }
      return ground.clearBase?
        !ground.clearBase(z,x,y,size,box,o.kind):['water','wood'].includes(ground(z,x,y))
    }
    if(!blocked(o.x,o.y))continue
    let moved=false
    for(let n=1;n<=480;n++){
      const a=n*2.39996+i,d=6+n*.98
      // Search the nearest bank first, then wider dry patches on the far
      // shore if a very broad basin surrounds the original spawn.
      const x=n<=176?o.x+Math.round(Math.sin(a)*d):(n*157+i*31)%W-W/2
      const y=n<=176?o.y+Math.round(Math.cos(a)*d*.81):(n*107+i*13)%H-H/2
      if(Math.abs(x)>W/2-size-4||Math.abs(y)>H/2-size-4||Math.abs(x)<20&&Math.abs(y)<42)continue
      if(i>=first&&Math.abs(x)<210&&Math.abs(y)<126||blocked(x,y))continue
      if(objects.some(p=>p!==o&&!p.gone&&Math.hypot(x-p.x,(y-p.y)*1.25)<size+4+(solid[p.kind]||7)))continue
      o.x=x;o.y=y
      if(o.homeX!==undefined){o.homeX=x;o.homeY=y}
      moved=true
      break
    }
    if(!moved)o.gone=true
  }
}

import {roamingPack} from './roaming-species.js'
import {raw,rawId} from './harvests.js'
import {distance,hash,monsters,region,W,H} from './world.js'
import {moves} from './enemies.js'
import {wards} from './districts.js'
import {localPack,surveySpecies} from './wildlife.js'
import {shorePack,shoreHP} from './shore-life.js'
import {coastAt,shoreZone} from './planet-bounds.js'
import {lairAt,strengthen,ranks} from './lairs.js'
import {landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {raiderGroup} from './raiders.js'
export {lairs,lairAt} from './lairs.js'

// Each species uses an existing combat skeleton so that parries, spells,
// warning footprints, auto-targeting and loot all work as they do at home.
function species(name,shape,kind,color,shade,hp,damage,attack,stats){
  return {...moves[kind],name,shape,kind,color,shade,hp,damage,attack,...stats}
}
const soldier=(name,shape,color,shade,hp,damage,attack,faction,stats)=>
  species(name,shape,'thornling',color,shade,hp,damage,attack,{
    faction,range:148,sight:110,reach:191,pace:43,bolt:185,wideFan:false,spread:0,...stats
  })

// One local specialist patrols each vault and every expedition floor.
// Ordinary survey caves still introduce the pair found on the surface.
export const cavePacks=[
  ['Rootbinder','sporecap','bulb','#ffc95d','#217067','Briar snare',118,15,{radius:36}],
  ['Crucible hound','demon','hound','#ff8e37','#863343','Cinder trail',185,23,{aftershock:48,element:'fire'}],
  ['Chorus shard','duskwing','kite','#c6ffff','#418ac7','Fracture hymn',132,18,{followSpread:.56,element:'frost'}],
  ['Veil widow','wraith','widow','#c28eff','#5455b6','Eclipse web',228,22,{radial:8,element:'shade'}],
  ['Polyp shepherd','thornling','bulb','#ff997d','#127d8b','Anemone darts',133,14,{spread:.43}],
  ['Hoarfang','reedstalker','hound','#91f8ff','#4766ba','Glacial pounce',159,20,{radius:31}],
  ['Banner spider','mossguard','widow','#ffca5b','#b84c38','Buried spears',199,23,{radius:26,flanks:{offset:44,radius:17},cross:true}],
  ['Piston scarab','tuskboar','beetle','#ffa442','#687083','Ramjet',218,26,{speed:299}],
  ['Spectral splitter','wraith','kite','#ffc7ff','#7351c0','Sixfold light',148,19,{radial:6,bolt:147}],
  ['Bronze cicada','duskwing','beetle','#fdce72','#397563','Resonance',156,16,{followSpread:.53}],
  ['Dewbell','sporecap','bulb','#fc7bc4','#4c9356','Seed shower',129,16,{flanks:{offset:49,radius:23}}],
  ['Silver mimic','reedstalker','widow','#dbff92','#735fac','Mercury leap',158,20,{radius:35,delay:.68}],
  ['Halo moth','duskwing','kite','#fff39b','#6573ca','Falling stars',149,20,{bolt:183}],
  ['Hollow jaw','demon','hound','#81facf','#553a8a','Howling rush',190,24,{followUp:.51,aftershock:40}],
  ['Sun driller','thornling','beetle','#fff697','#dc7735','Salt needles',163,20,{spread:.39,element:'fire'}],
  ['Tunnel crawler','tuskboar','widow','#efb271','#98314a','Iron skewer',207,27,{overshoot:54}],
  ['Candle wisp','wraith','bulb','#ff82a9','#593f98','Wick flare',127,15,{spread:.55,bolt:176,element:'fire'}],
  ['Silk jackal','reedstalker','hound','#ffcc36','#a14365','Thread cutter',184,19,{speed:285}],
  ['Abyssal sail','wraith','kite','#83ffe6','#9b50b6','Deep current',178,19,{radial:10,bolt:99}],
  ['Packet widow','mossguard','widow','#65ffeb','#9120b7','Circuit breaker',210,26,{element:'spark',cross:true,flanks:{offset:46,radius:20}}]
].map(([name,kind,form,color,shade,attack,hp,damage,stats])=>species(name,'cavern',kind,color,shade,hp,damage,attack,{form,...stats}))

// Survey order is permanent. The two regiments on each contested world
// fight one another and can also catch a passing pilot in the crossfire.
export const frontierPacks=[
  [
    species('Sailfin','ray','duskwing','#61f8ed','#2461ad',78,13,'Double wake',{crest:'sail',element:'frost',followSpread:.29,bolt:125}),
    species('Reefclaw','crab','mossguard','#ff9469','#913457',137,18,'Pincer break',{range:75,pace:40,radius:24,delay:.76,flanks:{offset:36,radius:15}})
  ],[
    species('Rime fox','fox','reedstalker','#c2fcff','#5377d3',112,18,'Ice leap',{crest:'shards',range:123,radius:24,speed:260}),
    species('Aurora moth','moth','thornling','#a6ffdd','#218da2',80,15,'Frost fan',{flies:true,element:'frost',spread:.43,bolt:120})
  ],[
    soldier('Dune lancer','lancer','#ffe280','#c3752e',125,16,'Sunstroke',1,{delay:.58,bolt:208,element:'fire'}),
    soldier('Cobalt guard','guard','#8ddfff','#4554ac',148,17,'Split salvo',2,{spread:.2,delay:.91,element:'frost'})
  ],[
    species('Furnace mite','crab','sporecap','#ffaf4b','#9d353b',126,21,'Boiling rock',{crest:'embers',element:'fire',radius:48,rest:1.25}),
    species('Bellows ram','ram','tuskboar','#ff805a','#733255',162,24,'Foundry charge',{crest:'smoke',element:'fire',speed:284,delay:.81})
  ],[
    species('Opal golem','golem','mossguard','#bac8ff','#6353b9',204,25,'Splinter field',{element:'frost',flanks:{offset:49,radius:23}}),
    species('Needlewing','moth','duskwing','#87f8ff','#285994',95,16,'Brittle volley',{crest:'spikes',element:'frost',followSpread:.24,bolt:173})
  ],[
    species('Fern stag','ram','tuskboar','#afe95f','#238777',157,20,'Antler rush',{speed:240,overshoot:53}),
    species('Chimecap','fungus','sporecap','#ffde80','#998139',116,19,'Bell spores',{flanks:{offset:40,radius:22},delay:.77})
  ],[
    species('Budtail','fox','reedstalker','#f9bce3','#ca4376',124,18,'Petal strike',{crest:'bloom',speed:224,radius:31,delay:.57}),
    species('Orchard asp','eel','thornling','#caff84','#32835d',105,16,'Seed scatter',{crest:'leaves',bolt:160,spread:.22})
  ],[
    species('Bog lantern','jelly','wraith','#9aff90','#288c65',128,19,'Vapor fan',{element:'spark',spread:.47,bolt:107}),
    species('Mire blister','fungus','sporecap','#e2fa4f','#73962b',140,23,'Acid bloom',{crest:'vapour',radius:54,pace:44,delay:.96})
  ],[
    species('Ivory drill','ram','tuskboar','#fff9c4','#8581ae',182,26,'Drill charge',{crest:'drill',speed:326,overshoot:48,delay:.9}),
    species('Shard keeper','golem','mossguard','#86edff','#424b85',226,27,'Fault line',{crest:'shards',element:'frost',flanks:{offset:46,radius:25},radius:38})
  ],[
    species('Hushwing','moth','duskwing','#e8a2ff','#83438f',112,18,'Silent fork',{crest:'streamers',element:'spark',bolt:146,followUp:.46}),
    species('Hollow hound','fox','reedstalker','#ff8276','#8e2a5e',144,22,'Night pounce',{crest:'flame',element:'fire',pace:58,range:117,radius:28})
  ],[
    species('Solar bladder','jelly','wraith','#ffdd7a','#dc603d',120,19,'Salt needles',{crest:'corona',element:'fire',spread:.25,bolt:165}),
    species('Brine drake','eel','demon','#eaf581','#708761',154,23,'Scalding dash',{crest:'spines',element:'fire',aftershock:42,followUp:.81})
  ],[
    soldier('Red flotilla','guard','#ff805f','#aa3353',165,21,'Gunpowder burst',1,{crest:'visor',spread:.28,bolt:195,element:'fire'}),
    soldier('Tide marshal','drone','#71faff','#3268bd',147,17,'Twin currents',2,{flies:true,followUp:.64,followSpread:.28,element:'frost'})
  ],[
    species('Lantern thief','jelly','wraith','#ffb644','#c14646',145,20,'Ghostfire',{crest:'candle',element:'fire',bolt:108,spread:.32,wideFan:true}),
    species('Grave tender','golem','mossguard','#c0a2ff','#65499a',238,28,'Burial stones',{crest:'crypt',element:'spark',pace:36,delay:1.02})
  ],[
    soldier('Sun banner','lancer','#ffd95a','#b55327',190,25,'Ray lance',1,{crest:'flag',bolt:260,delay:.61,element:'fire'}),
    soldier('Violet fleet','drone','#fa9aff','#843ba8',174,19,'Arc storm',2,{crest:'wings',flies:true,spread:.36,wideFan:true,delay:.94})
  ],[
    species('Abyssal ray','ray','duskwing','#95b1ff','#473284',142,21,'Black tide',{crest:'angler',element:'frost',followUp:.56,followSpread:.26}),
    species('Beacon eel','eel','demon','#78ffee','#258686',198,27,'Current surge',{element:'spark',speed:271,aftershock:40})
  ],[
    species('Ticker drone','drone','duskwing','#61faff','#5836aa',150,24,'Flash sale',{crest:'circuit',element:'spark',followUp:.63,followSpread:.31}),
    species('Neon enforcer','guard','thornling','#ff4fea','#384d91',211,27,'Power surge',{crest:'circuit',element:'spark',brace:.25})
  ]
]

for(const [i,pack] of frontierPacks.entries())for(const [j,species] of pack.entries()){
  species.id='survey-'+i+'-'+j
  species.world=i+4
  species.damage=Math.round(species.damage*1.12)
}

// Reuse preview and live profiles. A cave or mission landmark keeps its
// original pair, including both armies on contested worlds.
const patrols=surveySpecies.map((zones,i)=>Object.fromEntries(
  Object.entries(zones).map(([biome,resident])=>[biome,[...frontierPacks[i],resident]])))
function surveyPack(z){
  if(!z.inside&&z.type===z.biome&&patrols[z.frontier]?.[z.biome])return patrols[z.frontier][z.biome]
  return frontierPacks[z.frontier]||[]
}

function seam(frontier,color,shade){
  const mineral=raw[rawId({frontier},'ore')].name
  return {name:mineral+' vein',mineral,color,shade,yield:1}
}
export const seams={
  3:seam(3,'#ffbb58','#bc492c'),
  4:seam(4,'#ecb2ff','#9347ba'),
  8:seam(8,'#bafdff','#2e88d1')
}

// Resolve rich rocks before applying saved harvests so they reload as ore.
export function richVein(s,z,o){
  const seam=seams[s.frontier]
  if(!seam||z.cabin||z.moon||z.shop||o.story||o.incident||o.nightborn)return
  // Rock and ore have the same collision base. These compact deposits
  // fit even the shorter rock art, preserving the road and shore margins.
  if(o.kind==='rock'&&hash(z.seed,o.x,o.y,90)%3===0)return
  o.kind='ore'
  o.native=seam
  o.hardness=4
  o.cuts=Math.min(3,Math.max(0,Number(s.chops[o.id])||0))
}

function inlandPack(z){
  if(!Number.isInteger(z.frontier)&&z.inside==='dungeon')return []
  if(z.cabin||z.moon||z.shop||!z.inside&&(z.type==='harbor'||wards.includes(z.type)||z.estateName||
    ['sea','gullwake','fair','caravan','sanctuary','waystone','campsite','oasis'].includes(z.type)))return []
  const lair=lairAt(z)
  if(lair)return lair.pack
  const base=Number.isInteger(z.frontier)?surveyPack(z):localPack(z)
  return strengthen(roamingPack(z,base),z)
}

// The map shows both packs. Shore residents have dedicated placement slots,
// so they must never displace a survey faction, a lair boss or a roamer.
export function habitat(z){
  const inland=inlandPack(z)
  if(z.estateName||z.estateSize||wards.includes(z.type)||!shoreZone(z))return inland
  return [...inland,...shorePack(z)]
}

export function speciesHP(z,native){
  if(native.shore)return shoreHP(z,native)
  // Roamers already scale by distance through species replacement and
  // veteran bonuses. Their posted HP is independent of the terrain palette.
  if(native.lair||native.shape==='roamer')return native.hp
  const danger=Math.floor(Math.hypot(z.i,z.j)/4)
  const bonus=Number.isInteger(z.frontier)?(z.i||z.j||z.inside?64:0)+Math.min(112,danger*16)+(z.depth||0)*32:
    Math.min(72,danger*9)+(z.depth||0)*45+z.r*100
  const outer=z.inside?0:Math.min(360,Math.max(0,danger-6)*18)
  return native.hp+bonus+outer
}

// Find ordinary packs without generating objects, waking distant fights
// or revealing unexplored regions. Favour the near side of each belt.
export function trainingGrounds(s){
  const angle=Math.atan2(s.j,s.i),radiusHere=Math.hypot(s.i,s.j),estate=s.estates?.[s.r]
  function nearest(name,tier,radius){
    let best
    for(let k=0;k<48;k++){
      const a=angle+Math.ceil(k/2)*(k%2?1:-1)*Math.PI/24
      const i=Math.round(radius*Math.cos(a)),j=Math.round(radius*Math.sin(a))
      if(i===s.i&&j===s.j||estate?.i===i&&estate.j===j)continue
      const d=Math.hypot((s.i-i)*W,(s.j-j)*H)
      if(best&&d>=best.d)continue
      const z=region(s.seed,s.r,i,j,s.frontier)
      if(z.biome!==z.type||raiderGroup(z)||z.type==='coast'&&coastAt(z)<0)continue
      const pack=habitat(z)
      if(!pack.length||pack.some(e=>e.veteran!==tier+1))continue
      const hp=pack.map(e=>speciesHP(z,e))
      best={name,z,d,pack,low:Math.min(...hp),high:Math.max(...hp)}
    }
    return best
  }
  return ranks.map(({name,distance:start},tier)=>{
    const radius=Math.max(start+1,Math.min(radiusHere,(ranks[tier+1]?.distance??Infinity)-1))
    // Far offshore the player's entire search ring can be open water.
    // Try the same rank's inner belt before omitting a training route.
    return nearest(name,tier,radius)??(radius>start+1?nearest(name,tier,start+1):null)
  }).filter(Boolean)
}

function lairSpawn(z,lair){
  // Reuse a patrol slot so old spawns and resource IDs stay stable. A
  // crowded or flooded scatter can leave no usable patrol in this cell.
  let chief
  for(const o of z.objects){
    if(!monsters.includes(o.kind)||o.incident||o.boss||o.champion||o.story||o.nightborn||o.native?.shore)continue
    if(occupiedBase(z,o.x,o.y,4,o)||!landscape.clearBase(z,o.x,o.y,6))continue
    if(!chief||Math.hypot(o.x,o.y)<Math.hypot(chief.x,chief.y))chief=o
  }
  if(chief)return chief
  for(let d=0;d<W/2-8;d+=8)for(let k=-d;k<=d;k+=8){
    for(const [x,y] of [[k,-d],[d,k],[k,d],[-d,k]]){
      if(Math.abs(y)>H/2-8||occupiedBase(z,x,y,6)||!landscape.clearBase(z,x,y,6))continue
      const spawn={kind:lair.boss.kind,x,y,homeX:x,homeY:y,v:z.r,phase:0}
      z.objects.push(spawn)
      return spawn
    }
  }
}

export function populateEcology(game,z){
  const survey=Number.isInteger(game.s.frontier)
  if(z.cabin||z.moon||z.shop)return
  const residents=inlandPack(z)
  const lair=residents[0]?.lair&&lairAt(z)
  const pack=lair?residents.slice(1):residents
  if(!lair&&pack[0]?.veteran)z.veteran=ranks[pack[0].veteran-1].name
  const specialist=z.cavern&&(z.depth||z.cavern.vault)?cavePacks[z.cavern.style.id]:null
  if(!pack.length&&!survey&&!specialist)return
  let chief
  if(lair){
    z.placeName=lair.name
    chief=lairSpawn(z,lair)
  }
  const roamer=pack[0]?.shape==='roamer'?pack[0]:null
  let ordinary=roamer?pack.slice(1):pack
  const contested=ordinary[0]?.faction
  let member=hash(z.seed,319)
  if(ordinary.at(-1)?.biome){
    // In short patrols give both armies a slot before the local wildlife.
    const [a,b,local]=ordinary,pair=member%2?[a,b]:[b,a]
    ordinary=contested?[...pair,local]:[local,...pair]
    member=0
  }
  let index=0
  for(const o of z.objects){
    if(o.incident||o.boss||o.champion||o.story||o.nightborn||o.native?.shore)continue
    if(!monsters.includes(o.kind))continue
    if(specialist&&!index){
      index++
      const hp=speciesHP(z,specialist)
      Object.assign(o,{kind:specialist.kind,native:specialist,element:specialist.element,hp,max:hp})
      continue
    }
    if(!pack.length){if(survey)o.gone=true;continue}
    if(o===chief){
      const native=lair.boss
      Object.assign(o,{id:lair.id,kind:native.kind,native,element:native.element,hp:native.hp,max:native.hp,gone:!!game.s.changes[lair.id]})
      continue
    }
    // Keep some familiar early encounters in inner Bloomreach. Later
    // worlds, deep floors and veteran belts use the full native pack.
    index++
    if(!survey&&z.r===0&&!z.depth&&!pack[0].veteran&&index>pack.length&&index%3!==1)continue
    // Count dead enemies too. Killing the first member must never change
    // the species, faction or maximum health of later spawns after reload.
    const native=roamer&&index===(contested?3:2)?roamer:ordinary[member++%ordinary.length]
    const hp=speciesHP(z,native)
    Object.assign(o,{kind:native.kind,native,element:native.element,hp,max:hp})
  }
}

export function tickEcology(game){
  if(!frontierPacks[game.s.frontier]?.[0].faction)return
  const {s,zone,time}=game
  for(const e of zone.objects){
    const faction=e.native?.faction
    if(!faction||e.gone)continue
    // Shooting a soldier draws their attention. A sneaking player can
    // slip through a firefight without both sides abandoning their lines.
    e.rival=null
    if(e.alert>time||distance(e,s)<(s.adventure?.stealth?24:94))continue
    let best=Infinity,target
    for(const other of zone.objects){
      if(other.gone||!other.native?.faction||other.native.faction===faction)continue
      const d=distance(e,other)
      if(d<best){best=d;target=other}
    }
    if(target)e.rival={x:target.x,y:target.y}
  }
}

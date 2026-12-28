import {driveLock,routeLock} from './kingdoms.js'
import {worlds} from './lore.js'
import {surveys} from './starfields.js'

// Each row owns a permanent survey index. The existing four realm palettes
// supply the building sets. Ground colors, weather and wildlife vary by planet.
export const biomes=[
  ['Ocean','Reef channels','Brinehaven','Shell Bell','The Keelbreaker','#1392a7','Ride your skiff across deep water. Dive at the reef to find a flooded city.'],
  ['Ice','Blizzards','Rimehold','Cold Wick','The White Hart','#92ddff','Shelter in the thermal gardens when the ice wind rises.'],
  ['War','Siege lines','Red Gate','Cairn','The Sand Marshal','#f89643','The brass army is pressing north. Cross behind its lines to reach the vault.'],
  ['Mining','Volcanic heat','Foundry Nine','Crucible','The Bellows','#ac4130','Follow the black shelves for rich deposits. Pack a heat mantle for the vents.'],
  ['Mining','Thin ice','Prism Bay','Glass Hill','The Fracture','#ac96ef','Violet veins cut across the shelf. Bring a pick and warm clothing.'],
  ['Green','Living forest','Verdant Hall','Leafsong','The Root King','#33864b','Listen for the bells under the canopy. Each grove has its own pitch.'],
  ['Green','Monsoon','Orchard Quay','Pomelo','The Rainmaker','#76ac43','Refill your flask in the rain and pick Monsoon lotus between the fruit terraces.'],
  ['Gas','Toxic vapour','Violet Stack','Filter Row','The Undertow','#77af3b','Refineries float over a caustic sea of gas. A sealed mask filters the green mist.'],
  ['Mining','Low gravity','High Quarry','Chalk','The Pale Drill','#bae1e7','The light gravity carries a dodge a long way. Prospect the mineral spires.'],
  ['Dark','Eternal dusk','Hushwall','Hollow Oak','The Mute','#30285c','Carry a lantern. The trees remember every voice that went silent here.'],
  ['Gas','Sulfur clouds','Helio Spire','Sunblind','The Salt Eater','#dfb42b','Sulfur rolls across the high salt platforms. Keep your mask sealed.'],
  ['War','River ambushes','Copper Keep','Sluice','The Red Standard','#af393b','The river patrols are exchanging fire. Watch both banks before crossing.'],
  ['Dark','Endless night','Wickspire','Last Light','The Lamplighter','#5b317a','Campfires hold back the hunters on the moor. Carry spare Lantern elm.'],
  ['War','Open warfare','Saffron Wall','Pennant','The Iron Banner','#c88733','Two armies are fighting for the timber road. Their volleys reach beyond the front.'],
  ['Ocean','Abyssal dark','Nacre','Low Tide','The Black Sail','#124765','Sail the night sea. A submarine can explore deeper than a diver.'],
  ['Cyberpunk','Ion rain','Gridspire','Low Circuit','The Blackout','#b643dc','Scan the feeder cable at the harbor. Trace the hidden train line to the cave and tune in from the capital.']
].map(([theme,hazard,town,village,boss,tint,tip])=>({theme,hazard,town,village,boss,tint,tip}))

biomes[15].findings=[
  'This feeder cable still draws power for a station erased from the map.',
  'The subway recorded a million fares after the last train ran. Every ticket bears a voiceprint.',
  'Relay Zero hears the missing passengers. File the readings at the relay so their families can answer.'
]

export const kit=[
  {id:'skiff',name:'Reef skiff',desc:'Standard issue. Walk into the sea on an ocean planet to launch it.',cost:{}},
  {id:'mask',name:'Gas mask',desc:'Seals automatically on Mirror fen and Solar salt. Required for landing.',cost:{coin:32,ore:3}},
  {id:'dive',name:'Diving suit',desc:'Dive from the skiff and explore submerged structures.',cost:{coin:45,ore:4,crystal:1}},
  {id:'sub',name:'Submarine',desc:'Drill the trench and leave the hatch to swim. Includes a diving suit.',cost:{coin:160,ore:12,crystal:4,glass:1}}
]
export function equipment(data){
  return {skiff:true,mask:data?.mask===true,dive:data?.dive===true||data?.sub===true,sub:data?.sub===true}
}

export function access(s,o){
  let reason='',theme='',hazard='',gear='',current=false
  if(o.kind==='realm'){
    const prev=worlds[o.index-1]
    current=o.index===s.r
    theme=['Orchards','Inferno','Sky realm','Abyss'][o.index]
    hazard=worlds[o.index].subtitle
    if(prev&&!s.progress[o.index-1].boss)reason='Defeat '+prev.boss+' for the '+prev.sigil+'.'
  }else if(o.kind==='planet'){
    const info=biomes[o.index]
    theme=info.theme+(o.name===surveys[o.index].type?'':' · '+surveys[o.index].type)
    hazard=info.hazard
    if(info.theme==='Gas'&&!s.space?.kit?.mask){
      gear='mask'
      reason='Buy a gas mask in Ship → Kit.'
    }
  }
  const gate=routeLock(s,o.kind==='planet'?o.index+4:o.index)
  if(gate){reason=gate;gear=''}
  if(driveLock(s))reason=driveLock(s)
  else if(!s.gear.warp)reason='Repair your warp drive.'
  else if(!s.fleet?.includes(s.shipIndex))reason='Select a ship you own.'
  return {open:!reason,reason,theme,hazard,current,gear}
}
export const onFrontier=s=>Number.isInteger(s.frontier)&&!!surveys[s.frontier]
export const planetSeed=(seed,index)=>(Math.imul(seed^0x19b2c151,0x27d4eb2d)&0xffffff)+(0xd0+index)*0x1000000

// These fields describe a place. The player, bank, backpack, ship, clock,
// skills, cooldowns and campaign sigils stay with the courier.
const localFields=('seed r i j x y inside continent changes seen chops camps waystones waypoints estates outposts realms services '+
  'discoveries respawn pin threshold parking overflight berth fieldRecord ocean planetName').split(' ')
function snapshot(s){
  const data={floor:s.pack.floor,generator:s.adventure.generator}
  for(const k of localFields)if(Object.hasOwn(s,k))data[k]=s[k]
  return data
}
function restore(s,data){
  for(const k of localFields){
    if(Object.hasOwn(data,k))s[k]=data[k]
    else delete s[k]
  }
  s.respawn??=null
  s.pack.floor=data.floor||{}
  s.adventure.generator=data.generator||null
}
export function enterPlanet(s,o){
  if(onFrontier(s)||!s.inOrbit||o?.kind!=='planet'||!surveys[o.index]||!access(s,o).open)return false
  const i=o.index
  s.campaign=snapshot(s)
  s.frontier=i
  s.surfaces??={}
  const data=s.surfaces[i]||{changes:{},seen:{},camps:{},fieldRecord:{}}
  delete s.surfaces[i]
  restore(s,data)
  const berth=s.parking
  Object.assign(s,{seed:planetSeed(s.campaign.seed,i),planetName:o.name,r:surveys[i].palette,continent:true,
    i:berth?.i??0,j:berth?.j??0,x:berth?.x??-94,y:(berth?.y??-62)+24,inside:''})
  s.space.location=''
  delete s.inOrbit
  return true
}

export function returnToOrbit(s){
  if(!onFrontier(s)||!s.campaign)return false
  s.surfaces??={}
  s.surfaces[s.frontier]=snapshot(s)
  restore(s,s.campaign)
  delete s.frontier
  delete s.campaign
  s.inOrbit=true
  return true
}

export function planetStory(s){
  const b=biomes[s.frontier],spec=surveys[s.frontier],w=worlds[s.r]
  const name=s.planetName||spec.type
  if(s.frontier===15)return {...w,...b,name,subtitle:spec.description,sigil:'Transit key',
    villager:'My brother still calls from Line Zero. The trains stopped running before he was born.',
    merchant:'Need a fresh face? The clinics sell one on credit. Keep your own memories. They cost twice as much to buy back.',
    angel:'Find the letter in Low Circuit. Open the gates in the cave, then silence The Blackout in the vault.',
    letter:{from:'Vee, last conductor of Line Zero',title:'One last passenger',
      body:'The ticket gates have started speaking. Each one holds a passenger who could no longer afford a body. I promised everyone a ride home.\n\nThe gate in the cave listens for a voice. The vault listens for silence. Stop The Blackout before it erases the line.'},
    cave:{prompt:'I answer in your voice, but only after you speak. What am I?',options:['A shadow','An echo','A memory'],answer:1,hint:'Shout into the tunnel. Listen for what comes back.'},
    dungeon:{prompt:'A train passes every four minutes from midnight. The lights fail every six. When can a second train pass unseen after midnight?',options:['00:08','00:12','00:24'],answer:2,hint:'The first train in darkness after midnight passes at 00:12. Count another twelve minutes.'},
    victory:'The Blackout falls. The next train arrives with its doors wide open. On every platform, the ticket gates sing.'}
  return {...w,...b,name,subtitle:spec.description,sigil:b.town+' seal',
    villager:b.tip,merchant:spec.description,angel:'Recover the log in '+b.village+'. Read the cave seal, then open the vault.',
    letter:{from:'The last surveyor of '+b.town,title:'An undelivered survey · '+name,body:spec.description+'\n\n'+b.tip+'\n\nI hid the first coordinate at the cave shrine. The vault will only listen once the cave answers.'},
    victory:'The signal from '+b.boss+' falls silent. '+b.town+' sends an all-clear on the old survey frequency.'}
}

// A scan uses the same contact IDs, bit flags and payouts as legacy survey
// stations. Scanning is possible from the actual places shown on the map.
const standardReadings=['Sample the soil','Read the fossil','Align the telescope']
const transitReadings=['Trace the feeder cable','Read the subway archive','Tune the aerial']
export const readings=i=>i===15?transitReadings:standardReadings
export function scanSites(game){
  const {s,goals}=game
  return [['soil',[0,0]],['fossil',goals.cave],['sky',goals.city]].map(([id,[i,j]],index)=>({
    id,name:readings(s.frontier)[index],index,i,j,done:!!(s.space.planets[s.frontier].survey&1<<index),here:!s.inside&&s.i===i&&s.j===j
  }))
}

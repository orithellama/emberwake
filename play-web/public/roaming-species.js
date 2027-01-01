import {moves} from './enemies.js'

// Unique local predators beyond the landing belt. The first four rows are
// story worlds. Survey worlds follow in their permanent chart order.
const fauna=[
  ['9cef78','29705e','spark','leaf',
    ['Honey thief','wasp','Needle dive'],['Burroot hare','hare','Briar kick'],['Hedge bastion','turtle','Seedquake'],['Orchard colossus','titan','Splinter cross']],
  ['ffb73d','a53d48','fire','cinder',
    ['Clinker imp','eye','Molten beads'],['Slag weevil','horn','Furnace ram'],['Kiln deserter','sentry','Hot rivets'],['Chainscale','wyrm','Iron rain']],
  ['c9fbff','5f72be','frost','prism',
    ['Gale skipper','hare','Slipstream'],['Choir hornet','wasp','Pitch dive'],['Nimbus kite','ray','Fork lightning'],['Gilded bell knight','titan','Anthem of hail']],
  ['ef96ff','624997','spark','mist',
    ['Whisper orb','eye','Lost voices'],['Crypt prowler','cat','Velvet leap'],['Tomb barge','turtle','Hollow knock'],['Gravetide','ray','Black hymn']],
  ['65eadd','3164a7','frost','fin',
    ['Bubble eye','eye','Bubble ring'],['Breakwater beetle','horn','Shell breaker'],['Harpoon poacher','sentry','Tether spray'],['Storm nautilus','wyrm','Maelstrom']],
  ['b7ffff','375eb5','frost','prism',
    ['Floe hopper','hare','Snowshoe kick'],['Tundra lynx','cat','Sleet pounce'],['Permafrost shell','turtle','Ice heave'],['Glacier engine','titan','Pressure ridge']],
  ['ffbf58','924444','fire','pennant',
    ['Signal wasp','wasp','Banner dive'],['Amber skirmisher','sentry','Bronze shrapnel'],['Siege stag beetle','horn','Gate splinter'],['Scarlet siege rig','titan','Battery fire']],
  ['ffcc55','ad4929','fire','cinder',
    ['Gauge spirit','eye','Pressure release'],['Rivet crawler','horn','Piston charge'],['Ingot hauler','turtle','Steam vent'],['Smelter serpent','wyrm','Cinder crown']],
  ['f6baff','6d57c2','spark','prism',
    ['Glasswing wasp','wasp','Facet sting'],['Iridescent stalker','cat','Shatterstep'],['Refraction ray','ray','Split spectrum'],['Opal juggernaut','titan','Crystal fault']],
  ['fcde6e','43816a','spark','leaf',
    ['Chime hare','hare','Bell kick'],['Branch cutter','horn','Pruning charge'],['Grove poacher','sentry','Hollow reeds'],['Belfry serpent','wyrm','Resonance wheel']],
  ['98f47b','137b75','spark','leaf',
    ['Dew drone','wasp','Monsoon sting'],['Pomelo cat','cat','Terrace leap'],['Rootback','turtle','Flood pulse'],['Thunder canopy','ray','Storm split']],
  ['e1b8ff','81409f','spark','mist',
    ['Lens mite','eye','Mirror flash'],['Mirror marshal','sentry','False horizon'],['Sump beetle','horn','Filter breach'],['Fume leviathan','wyrm','Violet vortex']],
  ['fff2b5','688ab4','frost','prism',
    ['Chalk hare','hare','Float kick'],['Quarry hornet','wasp','Chisel sting'],['Drift ray','ray','Feather burst'],['Pillar breaker','titan','Falling vault']],
  ['91ffd5','48568e','frost','mist',
    ['Memory eater','eye','Echoes'],['Knothole cat','cat','Silent bound'],['Bark sentinel','sentry','Brittle darts'],['Oak revenant','titan','Old roots']],
  ['ffec63','af5946','fire','cinder',
    ['Sunspot wasp','wasp','Daylight dive'],['Salt sprinter','hare','Whiteout kick'],['Reflector shell','turtle','Solar bloom'],['Noon serpent','wyrm','Corona wheel']],
  ['ff9168','8e3d56','fire','pennant',
    ['Sluice watcher','eye','Lock shot'],['Rust corsair','sentry','Deck guns'],['Ironclad beetle','horn','Ramming speed'],['Broadside glider','ray','Crossfire']],
  ['ffde9d','814f9e','fire','mist',
    ['Wick hopper','hare','Flash kick'],['Candle hunter','cat','Smoke leap'],['Lantern shell','turtle','Oil blast'],['Wandering beacon','titan','Night flare']],
  ['ffc948','ae5650','spark','pennant',
    ['Whistling drone','wasp','Pennant dive'],['Banner archer','sentry','Ribbon knives'],['Saddle beetle','horn','Lance charge'],['Silk glider','ray','Scissor volley']],
  ['7ec6ff','5747ad','frost','fin',
    ['Glow polyp','eye','Blackwater pulse'],['Reef lynx','cat','Riptide leap'],['Anchor shell','turtle','Tidal slam'],['Abyss ribbon','wyrm','Midnight spiral']],
  ['6cfffb','a939b0','spark','circuit',
    ['Spy lens','eye','Laser sweep'],['Grid bailiff','sentry','Voltage knives'],['Riot carrier','turtle','Capacitor slam'],['Rail serpent','wyrm','Induction coil']]
]

// These use the ordinary windup, snapshot, dodge and recovery systems. An
// armored species trades some attack strength for a brief visible guard.
const patterns={
  eye:['wraith',{radial:6,bolt:136,delay:.81,range:103},'Six sparks travel outward. Back away until you can slip between them.'],
  wasp:['bat',{delay:.55,followUp:.54,speed:226,range:92},'Dodge the first dive and keep moving until the wings fold.'],
  hare:['reedstalker',{speed:249,radius:23,delay:.59,followUp:.68},'Its ears drop before a leap. Leave both circles, then strike.'],
  cat:['demon',{speed:288,aftershock:44,delay:.68,followUp:.68},'Sidestep the charge and move away from the landing before the shock.'],
  horn:['tuskboar',{speed:308,overshoot:62,delay:.85,brace:.25},'Lead the lowered horn into a tree to stun it.'],
  sentry:['thornling',{range:145,reach:202,spread:.24,bolt:198,delay:.82,brace:.3},'Stay outside the fan. Alternate volleys have five darts.'],
  turtle:['sporecap',{radius:50,flanks:{offset:59,radius:27},brace:.35,delay:1.05,range:43},'Move backward. Every second burst catches a sideways dodge.'],
  ray:['duskwing',{range:146,reach:211,bolt:182,delay:.86,spread:.22,followUp:.71,followSpread:.42},'The second fan is wider. Change direction once it takes aim.'],
  titan:['mossguard',{range:130,radius:31,cross:true,flanks:{offset:51,radius:23},delay:1.16,rest:1.89,brace:.4},'Run diagonally between the hammer marks and strike while its fists are down.'],
  wyrm:['wraith',{radial:10,delay:1.05,range:149,reach:223,bolt:168,followUp:.92,rest:1.85},'Ten rays spread out twice. Keep your distance and step between them after each warning.']
}
export const roaming=fauna.map(([light,dark,element,ornament,...entries],world)=>entries.map(([name,form,attack],tier)=>{
  const [kind,stats,tactic]=patterns[form]
  const hint=tactic+(stats.brace?' The shield reduces physical damage while charging. Use magic or wait for the shield to drop.':'')
  const damage=[15,26,34,48][tier]+(stats.brace?0:4)
  return {...moves[kind],...stats,id:'roamer-'+world+'-'+tier,world,tier,name,attack,kind,shape:'roamer',form,ornament,
    wild:true,color:'#'+light,shade:'#'+dark,element,damage,hint,hp:[100,300,300,625][tier]}
}))

// Habitat changes the approach to a fight. A hunter in thick cover sees
// less but closes quickly. Open ground gives both sides a longer approach.
// Keep the planet's silhouette, dark markings, affinity and attack tells.
const adaptations={
  forest:    ['leaf',  '#ace965', 98,10],
  rainforest:['leaf',  '#45ffc1', 88,14],
  elfwood:   ['mist',  '#efaaff',106, 9],
  meadow:    ['leaf',  '#ffe889',146, 3],
  wetlands:  ['mist',  '#95eac3', 92, 6],
  coast:     ['fin',   '#65ecff',134, 7],
  desert:    ['cinder','#ffcf69',156, 4],
  badlands:  ['cinder','#ff9668',122, 8],
  highlands: ['prism', '#e4caff',164, 2],
  tundra:    ['prism', '#a8faff',111, 5],
  obsidian:  ['prism', '#ff748e',130,11],
  sulfur:    ['cinder','#e7fe66',102,12]
}
const mixed=new WeakMap()
export function roamingPack(z,base){
  if(z.inside||z.type!==z.biome||z.continent===false||!base.length)return base
  const d=Math.hypot(z.i,z.j)
  if(d<3)return base
  const world=Number.isInteger(z.frontier)?4+z.frontier:z.r
  const species=roaming[world][d<5?0:d<8?1:d<12?2:3]
  let packs=mixed.get(base)
  if(!packs){packs=new Map();mixed.set(base,packs)}
  const key=species.id+'-'+z.biome
  if(!packs.has(key)){
    const [growth,color,sight,pace]=adaptations[z.biome]||[species.ornament,species.color,species.sight,0]
    const ornament=['pennant','circuit'].includes(species.ornament)?species.ornament:growth
    const local={...species,ornament,color,sight,pace:(species.pace??34)+pace+species.tier*2}
    packs.set(key,[local,...base])
  }
  return packs.get(key)
}

// The simulator and bestiary share these timings. Range is the distance at
// which a move starts. Circle attacks and darts lock their aim at wind-up.
export const bloomEnemies={
  thornling:{
    name:'Thornling',hp:82,damage:13,element:'spark',range:128,sight:144,pace:35,
    delay:.72,rest:1.42,bolt:148,reach:172,spread:.29,wideFan:true,color:'#b7ed51',
    attack:'Thorn fan',habitat:'Forests and meadows',
    hint:'Thornlings alternate fans of three and five darts. Watch the dotted lanes and step between the darts at a distance. Close in while it grows new thorns.'
  },
  tuskboar:{
    name:'Tuskboar',hp:134,damage:21,range:112,sight:132,pace:41,
    delay:.75,rest:1.24,speed:260,overshoot:34,hitRadius:19,
    attack:'Tusk charge',habitat:'Meadows and highlands',
    hint:'Wait for the charge line and sidestep. A tuskboar that hits a tree or wall stuns itself, giving you time to strike.'
  },
  sporecap:{
    name:'Sporecap',hp:100,damage:18,element:'spark',range:39,sight:112,pace:42,
    delay:.88,rest:1.44,pulse:true,radius:48,flanks:{offset:59,radius:19},color:'#f8bf49',
    attack:'Spore burst',habitat:'Forests, wetlands and caves',
    hint:'The puff erupts around the cap itself. Every other burst adds two smaller clouds to the sides. Back straight out of the circle before it fills.'
  },
  reedstalker:{
    name:'Reedstalker',hp:104,damage:17,element:'frost',range:99,sight:124,pace:50,
    delay:.47,rest:.96,speed:240,radius:26,
    attack:'Pouncing leap',habitat:'Forest pools, wetlands and coasts',
    hint:'The lizard lands where you stood when the ring appeared. Pass under it or step outside that ring. Only the landing hurts.'
  },
  duskwing:{
    name:'Duskwing',hp:77,damage:14,element:'fire',range:111,sight:128,pace:51,
    delay:.56,rest:1.42,bolt:153,reach:162,followUp:.61,followSpread:.41,flies:true,color:'#ef8aff',
    attack:'Forked rays',habitat:'Forests, ruins and underground vaults',
    hint:'Keep moving after the first ray. This moth aims three more shots at your new position before circling away.'
  },
  mossguard:{
    name:'Mossguard',hp:206,damage:24,range:108,sight:136,pace:31,
    delay:1.14,rest:1.83,pulse:true,radius:35,flanks:{offset:51,radius:21},color:'#b7dd86',
    attack:'Stone rupture',habitat:'Quarries, ruins, distant highlands and lower expedition floors',
    hint:'Move off the marked ground before the stone fists fall. Every second strike also fractures the ground on either side of the target. Run toward the giant and punish its recovery.'
  }
}

const habitats={
  rainforest:['reedstalker','thornling','duskwing','sporecap','bat'],
  elfwood:['duskwing','reedstalker','wraith','thornling','bat'],
  tundra:['tuskboar','duskwing','wraith','reedstalker','bat'],
  forest:['thornling','sporecap','duskwing','reedstalker','slime'],
  meadow:['tuskboar','thornling','slime','sporecap','bat'],
  highlands:['tuskboar','thornling','duskwing','bat','slime'],
  desert:['tuskboar','duskwing','thornling','wraith','bat'],
  wetlands:['reedstalker','sporecap','slime','duskwing','thornling'],
  coast:['reedstalker','duskwing','bat','tuskboar','wraith'],
  ruins:['mossguard','duskwing','thornling','wraith','bat'],
  quarry:['mossguard','tuskboar','sporecap','bat','wraith'],
  cave:['sporecap','bat','thornling','wraith','demon'],
  dungeon:['duskwing','demon','wraith','thornling','bat'],
}

// Draw without replacement so one species cannot fill a whole screen.
// A dedicated random stream preserves the positions and IDs of every
// harvest, chest, monster and door on existing seeds.
export function bloomPack(type,biome,inside,depth,distance,rng){
  const habitat=depth?'cave':inside||(['quarry','ruins'].includes(type)?type:biome)
  const deck=[...(habitats[habitat]||habitats.meadow)]
  const elite=depth>=3||habitat==='highlands'&&distance>=8&&rng()<.5
  if(elite)deck[1]='mossguard'
  if(depth)deck[4]='duskwing'
  // Lead with the habitat's signature creature. Never deal two elites.
  const pack=[deck.shift()]
  if(elite)pack.push(deck.shift())
  while(deck.length)pack.push(...deck.splice(Math.floor(rng()*deck.length),1))
  for(let i=0;pack.length<11;i++){
    if(pack[i]!=='mossguard')pack.push(pack[i])
  }
  return pack
}

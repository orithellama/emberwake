import {mythicFor} from './mythics.js'
import {capMana,drawnStyle,drawStyle,equippedWeapon,attackInterval} from './gear.js'
import {gravityAt} from './orbit.js'
import {rank} from './professions.js'

// Attack intervals are seconds, distances are world pixels. Power scales the
// equipped weapon's damage. Specials multiply that result by mult per target.
const art=(id,name,level,stats)=>({id,name,level,icon:id,element:'',...stats})
const round=n=>Math.round(n*100)/100
// Introductory casts stay available early. The four advanced ranks span
// the rest of the skill, ending with Paradise at Magic 99.
const masteryOffsets=[0,2,14,34,59,89]
const powerScale=[1,1.18,1.38,1.6,1.84,2.1]
const manaIncrease=[0,2,4,6,9,12]

// The first ID of each school and Firewave are also keys in older saves.
// Keep IDs separate from display names so a rename never breaks a binding.
function school(name,level,base,spells,traits){
  return spells.map(([id,title,special],i)=>{
    const rank=i+1
    return art(id,title,level+masteryOffsets[i],{
      school:name,rank,icon:'spell-'+name+'-'+rank,element:name,special,
      power:round(base.power*powerScale[i]),cost:base.cost+manaIncrease[i],
      delay:base.delay,speed:Math.round(base.speed*(1+i*.04)),range:base.range+5*i,
      mult:base.mult,radius:base.radius+6*i,limit:base.limit,...traits(i)
    })
  })
}

const spellbook=[
  ...school('arc',1,{range:133,delay:.63,speed:575,power:1,cost:7,radius:149,limit:12,mult:2.5},[
    ['staff','Arc staff','Starfall'],
    ['prism','Prism ray','Meteor veil'],
    ['orbit','Orbit shard','Comet trail'],
    ['equinox','Equinox','Crossing stars'],
    ['supernova','Supernova','Stellar collapse'],
    ['cosmos','Cosmic rift','Shattered sky']
  ],i=>{
    const chain=1+Math.floor(i/2),specialStun=round(1.6+.12*i)
    return {element:'cycle',chain,specialStun,detail:'Cycle elements. Hit '+(chain+1)+' foes, secondary hits at half power.',
      effect:'Stun nearby foes for '+specialStun+' s.'}
  }),
  ...school('air',1,{range:162,delay:.39,speed:710,power:.65,cost:4,radius:190,limit:6,mult:3.4},[
    ['air','Air dart','Gale force'],
    ['gust','Cutting gust','Wind tunnel'],
    ['squall','Squall','Tailwind'],
    ['windblade','Wind blade','Razor gust'],
    ['cyclone','Cyclone','Vortex'],
    ['typhoon','Typhoon','Eye of the storm']
  ],i=>({limit:6+i,range:162+9*i,speed:710+60*i,detail:'Strike one distant foe with a swift blade of wind.',
    effect:'Send cutting winds at up to '+(6+i)+' foes.'})),
  ...school('water',2,{range:139,delay:.54,speed:460,power:.9,cost:6,radius:154,limit:5,mult:2.2},[
    ['water','Water lash','Spring tide'],
    ['torrent','Torrent','Undertow'],
    ['deluge','Deluge','High water'],
    ['maelstrom','Maelstrom','King tide'],
    ['abyss','Abyssal surge','Floodgate'],
    ['leviathan','Leviathan','World tide']
  ],i=>{
    const chill=2+.5*i,specialHeal=12+2*i
    return {chill,specialHeal,detail:'Slow your target for '+chill+' s.',
      effect:'Wash over 5 foes and recover '+specialHeal+' HP.'}
  }),
  ...school('earth',3,{range:114,delay:.78,speed:320,power:1.35,cost:9,radius:130,limit:6,mult:2},[
    ['earth','Earth spike','Fault line'],
    ['flint','Flint shard','Rock slide'],
    ['basalt','Basalt fist','Deep tremor'],
    ['monolith','Monolith','Stone circle'],
    ['bedrock','Bedrock spear','Breaking ground'],
    ['mountain','Mountain fall','Continental drift']
  ],i=>{
    const stun=round(.3+.06*i),specialStun=round(2+.12*i)
    return {stun,specialStun,detail:'Stone spikes stun for '+stun+' s.',
      effect:'Stun up to 6 foes for '+specialStun+' s.'}
  }),
  ...school('lightning',4,{range:139,delay:.6,speed:760,power:.92,cost:9,radius:167,limit:8,mult:3},[
    ['spark','Spark','Thunderhead'],
    ['lightning','Lightning','Sheet lightning'],
    ['thunder','Thunder','Thunderclap'],
    ['fork','Forked bolt','Chain lightning'],
    ['tempest','Tempest','Storm front'],
    ['skybreaker','Skybreaker','Rolling thunder']
  ],i=>{
    const chain=2+i,chainRadius=55+8*i,stun=round(.07*i),specialStun=round(.25*i)
    return {element:'spark',chain,chainRadius,stun,specialStun,speed:760+50*i,
      detail:'Arc to '+chain+' more foes within '+chainRadius+' px at half power.'+(i?' Stun for '+stun+' s.':''),
      effect:'Strike up to 8 foes with lightning.'+(i?' Stun for '+specialStun+' s.':'')}
  }),
  ...school('fire',5,{range:151,delay:.59,speed:500,power:1.2,cost:9,radius:168,limit:3,mult:3.5},[
    ['fire','Fire bolt','Solar flare'],
    ['firewave','Firewave','Heat surge'],
    ['bonfire','Bonfire','Ring of fire'],
    ['wildfire','Wildfire','Firestorm'],
    ['sunstrike','Sunstrike','White heat'],
    ['phoenix','Phoenix','Blazing wings']
  ],i=>{
    if(!i)return {detail:'A concentrated bolt for a single target.',effect:'Scorch up to 3 foes with searing heat.'}
    const chain=3+Math.floor((i-1)/2)
    // A slower wave needs a larger hit than a bolt to improve single-target DPS.
    return {element:'firewave',power:round(1.8+.24*(i-1)),cost:12+2*i,delay:.85,speed:350+35*(i-1),
      range:140+6*(i-1),chain,radius:184+5*(i-1),limit:12,mult:2.4,
      detail:'Flames spread to '+chain+' more foes at half power.',effect:'Flood the battlefield with flame.'}
  }),
  ...school('ice',6,{range:164,delay:.68,speed:670,power:1.22,cost:10,radius:169,limit:7,mult:2},[
    ['ice','Ice lance','Winter lock'],
    ['sleet','Sleet shard','Whiteout'],
    ['hail','Hailstone','Hailstorm'],
    ['iceberg','Iceberg','Frost cage'],
    ['glacier','Glacier','Deep freeze'],
    ['permafrost','Permafrost','Eternal winter']
  ],i=>{
    const chill=3+.5*i,specialStun=round(2.4+.14*i)
    return {chill,specialStun,detail:'Slow your target for '+chill+' s.',effect:'Freeze up to 7 foes for '+specialStun+' s.'}
  }),
  ...school('death',8,{range:146,delay:.74,speed:410,power:1.31,cost:12,radius:163,limit:1,mult:3.8},[
    ['death','Death toll','Last rites'],
    ['wither','Wither','Soul tap'],
    ['dirge','Dirge','Grave pact'],
    ['requiem','Requiem','Final bell'],
    ['harvest','Soul harvest','Tomb seal'],
    ['oblivion','Oblivion','End of days']
  ],i=>{
    const heal=3+2*i,specialHeal=18+4*i
    return {heal,specialHeal,detail:'Drain '+heal+' HP on a hit.',effect:'Drain one foe and recover '+specialHeal+' HP.'}
  }),
  ...school('hell',9,{range:133,delay:.94,speed:450,power:2.12,cost:17,radius:151,limit:4,mult:2.8},[
    ['hell','Hellfire','Rift furnace'],
    ['brimstone','Brimstone','Molten core'],
    ['hellgate','Hellgate','Cinder prison'],
    ['pitfire','Pit flame','Infernal rain'],
    ['inferno','Inferno','Sulfur tide'],
    ['cataclysm','Cataclysm','Crown of ash']
  ],i=>({burn:i>=2,limit:4+i,detail:i>=2?'Ignite each target for 5 damage per second for 4 s.':'A slow, devastating blast of infernal fire.',
    effect:'Engulf up to '+(4+i)+' foes in molten rock.'})),
  ...school('heaven',10,{range:173,delay:.82,speed:790,power:1.53,cost:15,radius:183,limit:8,mult:2.2},[
    ['heaven','Heaven’s light','Dawn chorus'],
    ['halo','Halo','First light'],
    ['radiance','Radiance','Golden hour'],
    ['seraph','Seraph ray','Celestial choir'],
    ['ascension','Ascension','Pearly gates'],
    ['paradise','Paradise','Eternal dawn']
  ],i=>{
    const heal=4+i,specialHeal=24+4*i
    return {heal,specialHeal,detail:'Restore '+heal+' HP on a hit.',effect:'Strike up to 8 foes and recover '+specialHeal+' HP.'}
  })
]
export const schools=[...new Set(spellbook.map(spell=>spell.school))]

export const disciplines={
  sword:[
    art('sword','Courier blade',1,{
      range:39,delay:.31,speed:0,power:1,cost:4,detail:'Balanced cuts at close range.',
      special:'Whirlwind',effect:'Sweep a circle around you.',radius:69,limit:12,mult:2.5
    }),
    art('saber','Tide saber',3,{
      range:51,delay:.43,speed:0,power:1.48,cost:6,detail:'Long, heavy swings reach past a short blade.',
      special:'Crescent arc',effect:'Cut a broad arc through up to 5 foes.',radius:84,limit:5,mult:2.1
    }),
    art('dagger','Thorn dagger',6,{
      range:27,delay:.18,speed:0,power:.68,cost:3,detail:'Quick thrusts at point-blank range.',
      special:'Heartseeker',effect:'Drive both blades into one nearby foe.',radius:40,limit:1,mult:7
    })
  ],
  staff:spellbook,
  bow:[
    art('bow','Comet bow',1,{
      range:146,delay:.55,speed:640,power:1,cost:4,detail:'A steady draw with endless star arrows.',
      special:'Meteor rain',effect:'Rain arrows on up to 8 foes.',radius:166,limit:8,mult:2.6
    }),
    art('longbow','Kite longbow',3,{
      range:198,delay:.76,speed:740,power:1.47,cost:6,detail:'Draw slowly to reach distant foes.',
      special:'Twin stars',effect:'Snipe two foes from afar.',radius:214,limit:2,mult:3.1
    }),
    art('crossbow','Iron crossbow',6,{
      range:163,delay:.91,speed:840,power:1.94,cost:8,detail:'Fire a heavy bolt, then wind the crank.',
      special:'Pinning shot',effect:'Pin one target in place for 2 s.',radius:178,limit:1,mult:3.3,specialStun:2
    })
  ],
  gun:[
    art('gun','Pulse pistol',1,{
      range:163,delay:.24,speed:730,power:1,cost:2,detail:'Fast shots with little recoil.',
      special:'Barrage',effect:'Unload on up to 4 foes.',radius:182,limit:4,mult:5
    }),
    art('rifle','Rail rifle',3,{
      range:207,delay:.65,speed:960,power:2.8,cost:6,detail:'Fire a heavy round at extreme range.',
      special:'Deadeye',effect:'Concentrate the charge on one foe.',radius:224,limit:1,mult:3.6
    }),
    art('scattergun','Scattergun',6,{
      range:106,delay:.53,speed:540,power:1.85,cost:6,chain:2,detail:'Hit 2 more nearby foes at half power.',
      special:'Powder burst',effect:'Blast up to 9 foes at close range.',radius:123,limit:9,mult:3.2
    })
  ]
}

const skills={sword:'swordsmanship',staff:'magic',bow:'archery',gun:'archery'}
export function artLevel(s,tool){
  return Object.hasOwn(skills,tool)?rank(s,skills[tool]):0
}
export const hasRangedWeapon=s=>!!s.gear?.bow||s.armory?.equipped?.crossbow!=null
export function activeTool(s){
  if(s.slot===6&&hasRangedWeapon(s))return 'bow'
  if(s.slot===0&&(s.style==='staff'||s.style==='gun'))return s.style
  return 'sword'
}
// A forged crossbow comes with its own crank. Archery 6 lets any bow
// use the same technique, even after the physical crossbow is put away.
export function learned(s,tool,entry){
  if(tool==='bow'){
    if(entry.id==='crossbow'&&s.armory?.equipped?.crossbow!=null)return true
    if(!s.gear?.bow)return false
  }
  return artLevel(s,tool)>=entry.level
}
export function unlocked(s,tool,id){
  if(typeof tool!=='string'||!Object.hasOwn(disciplines,tool))return
  const entry=byTool[tool].get(id)
  if(entry&&learned(s,tool,entry))return entry
}
export function selected(s,tool=activeTool(s)){
  if(!Object.hasOwn(disciplines,tool))return disciplines.sword[0]
  if(tool==='bow'&&!s.gear?.bow&&s.armory?.equipped?.crossbow!=null)return byTool.bow.get('crossbow')
  return unlocked(s,tool,s.arts?.[tool])||disciplines[tool][0]
}
export function initDisciplines(s){
  // Persist only known, unlocked IDs. Older saves inherit the original kit.
  s.arts=Object.fromEntries(Object.keys(disciplines).map(tool=>[tool,selected(s,tool).id]))
  if(s.slot===6&&!hasRangedWeapon(s)){s.slot=0;capMana(s)}
  const saved=s.fighting
  s.fighting={spell:'',special:'',skill:'teleport'}
  for(const slot of Object.keys(s.fighting))bindMove(s,slot,saved?.[slot])
}

export const movementSkills={
  teleport:{name:'Teleport',icon:'portal',detail:'Blink to clear ground ahead. Engine upgrades extend your reach.'},
  roll:{name:'Roll',icon:'boots',detail:'Spend 20 stamina on a long roll. Evade hits for 0.55 seconds.'},
  jump:{name:'Jump',icon:'air',detail:'Spend 24 stamina to leap forward. Low gravity extends airtime. Land with a stunning shockwave.'}
}
const byTool=Object.fromEntries(Object.entries(disciplines).map(([tool,entries])=>[tool,new Map(entries.map(e=>[e.id,e]))]))
const origins=new Map(Object.entries(disciplines).flatMap(([tool,entries])=>entries.map(e=>[e.id,tool])))
export function bindMove(s,slot,id){
  if(typeof id!=='string')return false
  if(slot==='skill'){
    if(!Object.hasOwn(movementSkills,id))return false
  }else if(slot==='spell'||slot==='special'){
    if(id&&!unlocked(s,slot==='spell'?'staff':origins.get(id),id))return false
  }else return false
  s.fighting[slot]=id
  return true
}
export function specialMove(s){
  const id=s.fighting?.special, tool=origins.get(id)
  const art=unlocked(s,tool,id)
  if(art)return {tool,art}
  const active=s.slot===6&&hasRangedWeapon(s)?'bow':s.style
  const base=selected(s,active),weapon=drawnStyle(s)===active&&mythicFor(s,active)
  if(!weapon)return {tool:active,art:base}
  // An explicitly bound special still wins. Auto follows the held relic.
  const i=weapon.id-7204
  const [radius,limit,mult,stun]=[
    [96,12,3.5,3],[98,6,1.35],[190,12,3.8,5],[196,8,4],[113,12,4.2],
    [225,10,4.5],[180,6,4],[172,1,6],[230,6,5],[190,1,2.2],[129,10,5],[236,12,4,6],[232,1,2.6]
  ][i]
  return {tool:active,art:{...base,special:weapon.special,effect:weapon.effect,relic:i,radius,limit,mult,specialStun:stun}}
}
export const preparedSpell=s=>unlocked(s,'staff',s.fighting?.spell)
// The staff’s normal attack and the prepared spell are independent choices.
// Only explicitly binding the spell slot changes what the quick cast fires.
export function equipArt(s,tool,id){
  if(!unlocked(s,tool,id))return false
  if(!s.arts)initDisciplines(s)
  s.arts[tool]=id
  // A bow uses its own quick slot. Switching back restores the main weapon.
  drawStyle(s,tool)
  return true
}
export const wandPower=.85
export const wandWindup=.8
export function tempo(s,entry){
  const gravity=gravityAt(s)??1
  const tool=origins.get(entry.id)
  const windup=tool&&drawnStyle(s)===tool?attackInterval(equippedWeapon(s,tool)):1
  return {delay:Math.round(1000*entry.delay*windup/gravity**.08)/1000,speed:Math.round(entry.speed*gravity**.2)}
}

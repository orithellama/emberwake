import {gravityAt} from './orbit.js'
import {rank} from './professions.js'

// Attack intervals are seconds, distances are world pixels. Power scales the
// equipped weapon's damage. Specials multiply that result by mult per target.
const art=(id,name,level,stats)=>({id,name,level,icon:id,element:'',...stats})
const spell=(id,name,level,stats)=>art(id,name,level,{element:id==='staff'?'cycle':id,...stats})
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
  staff:[
    spell('staff','Arc staff',1,{
      range:109,delay:.63,speed:575,power:1,cost:7,chain:1,detail:'Cycle elements and arc to a second foe.',
      special:'Starfall',effect:'Stun nearby foes for 1.6 s.',radius:125,limit:12,mult:2.5,specialStun:1.6
    }),
    spell('air','Air dart',1,{
      range:138,delay:.39,speed:710,power:.65,cost:4,detail:'A swift dart with a long reach.',
      special:'Gale force',effect:'Send cutting winds at up to 6 foes.',radius:166,limit:6,mult:3.4
    }),
    spell('water','Water lash',2,{
      range:115,delay:.54,speed:460,power:.9,cost:6,chill:2,detail:'Slow your target for 2 s.',
      special:'Spring tide',effect:'Wash over 5 foes and recover 12 HP.',radius:130,limit:5,mult:2.2,specialHeal:12
    }),
    spell('earth','Earth spike',3,{
      range:90,delay:.78,speed:320,power:1.35,cost:9,stun:.3,detail:'Stone spikes stun for 0.3 s.',
      special:'Fault line',effect:'Stun up to 6 foes for 2 s.',radius:106,limit:6,mult:2,specialStun:2
    }),
    spell('spark','Spark',4,{
      range:115,delay:.6,speed:760,power:.92,cost:9,chain:2,detail:'Lightning leaps to 2 more foes at half power.',
      special:'Thunderhead',effect:'Call lightning on up to 8 foes.',radius:143,limit:8,mult:3
    }),
    spell('fire','Fire bolt',5,{
      range:127,delay:.59,speed:500,power:1.2,cost:9,detail:'A concentrated bolt for a single target.',
      special:'Solar flare',effect:'Scorch up to 3 foes with searing heat.',radius:144,limit:3,mult:3.5
    }),
    spell('ice','Ice lance',6,{
      range:140,delay:.68,speed:670,power:1.22,cost:10,chill:3,detail:'A frozen lance slows its target for 3 s.',
      special:'Winter lock',effect:'Freeze up to 7 foes for 2.4 s.',radius:145,limit:7,mult:2,specialStun:2.4
    }),
    spell('firewave','Firewave',7,{
      range:116,delay:.85,speed:350,power:1.36,cost:14,chain:3,detail:'Flames spread to 3 more foes at half power.',
      special:'Heat surge',effect:'Flood the battlefield with flame.',radius:160,limit:12,mult:2.4
    }),
    spell('death','Death toll',8,{
      range:122,delay:.74,speed:410,power:1.31,cost:12,heal:3,detail:'Drain 3 HP on a hit.',
      special:'Last rites',effect:'Drain one foe and recover 18 HP.',radius:139,limit:1,mult:3.8,specialHeal:18
    }),
    spell('hell','Hellfire',9,{
      range:109,delay:.94,speed:450,power:2.12,cost:17,detail:'A slow, devastating blast of infernal fire.',
      special:'Rift furnace',effect:'Engulf up to 4 foes in molten rock.',radius:127,limit:4,mult:2.8
    }),
    spell('heaven','Heaven’s light',10,{
      range:149,delay:.82,speed:790,power:1.53,cost:15,heal:4,detail:'A ray of light restores 4 HP on a hit.',
      special:'Dawn chorus',effect:'Strike up to 8 foes and recover 24 HP.',radius:159,limit:8,mult:2.2,specialHeal:24
    })
  ],
  bow:[
    art('bow','Comet bow',1,{
      range:122,delay:.55,speed:640,power:1,cost:4,detail:'A steady draw with endless star arrows.',
      special:'Meteor rain',effect:'Rain arrows on up to 8 foes.',radius:142,limit:8,mult:2.6
    }),
    art('longbow','Kite longbow',3,{
      range:174,delay:.76,speed:740,power:1.47,cost:6,detail:'Draw slowly to reach distant foes.',
      special:'Twin stars',effect:'Snipe two foes from afar.',radius:190,limit:2,mult:3.1
    }),
    art('crossbow','Iron crossbow',6,{
      range:139,delay:.91,speed:840,power:1.94,cost:8,detail:'Fire a heavy bolt, then wind the crank.',
      special:'Pinning shot',effect:'Pin one target in place for 2 s.',radius:154,limit:1,mult:3.3,specialStun:2
    })
  ],
  gun:[
    art('gun','Pulse pistol',1,{
      range:139,delay:.24,speed:730,power:1,cost:2,detail:'Fast shots with little recoil.',
      special:'Barrage',effect:'Unload on up to 4 foes.',radius:158,limit:4,mult:5
    }),
    art('rifle','Rail rifle',3,{
      range:183,delay:.65,speed:960,power:2.8,cost:6,detail:'Fire a heavy round at extreme range.',
      special:'Deadeye',effect:'Concentrate the charge on one foe.',radius:200,limit:1,mult:3.6
    }),
    art('scattergun','Scattergun',6,{
      range:82,delay:.53,speed:540,power:1.85,cost:6,chain:2,detail:'Hit 2 more nearby foes at half power.',
      special:'Powder burst',effect:'Blast up to 9 foes at close range.',radius:99,limit:9,mult:3.2
    })
  ]
}

const skills={sword:'swordsmanship',staff:'magic',bow:'archery',gun:'archery'}
export function artLevel(s,tool){
  return Object.hasOwn(skills,tool)?rank(s,skills[tool]):0
}
export function activeTool(s){
  if(s.slot===6&&s.gear?.bow)return 'bow'
  if(s.slot===0&&(s.style==='staff'||s.style==='gun'))return s.style
  return 'sword'
}
function unlocked(s,tool,id){
  if(typeof tool!=='string'||!Object.hasOwn(disciplines,tool)||tool==='bow'&&!s.gear?.bow)return
  const entry=disciplines[tool].find(a=>a.id===id)
  if(entry&&artLevel(s,tool)>=entry.level)return entry
}
export function selected(s,tool=activeTool(s)){
  if(!Object.hasOwn(disciplines,tool))return disciplines.sword[0]
  return unlocked(s,tool,s.arts?.[tool])||disciplines[tool][0]
}
export function initDisciplines(s){
  // Persist only known, unlocked IDs. Older saves inherit the original kit.
  s.arts=Object.fromEntries(Object.keys(disciplines).map(tool=>[tool,selected(s,tool).id]))
  if(s.slot===6&&!s.gear?.bow)s.slot=0
}
export function equipArt(s,tool,id){
  if(!unlocked(s,tool,id))return false
  if(!s.arts)initDisciplines(s)
  s.arts[tool]=id
  // A bow uses its own quick slot. Switching back restores the main weapon.
  s.slot=tool==='bow'?6:0
  if(tool!=='bow')s.style=tool
  return true
}
export function tempo(s,entry){
  const gravity=gravityAt(s)??1
  return {delay:Math.round(1000*entry.delay/gravity**.08)/1000,speed:Math.round(entry.speed*gravity**.2)}
}

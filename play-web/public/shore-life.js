import {fishingGround} from './fish-species.js'

// Permanent chart order. Each pair shares the mineral colours and markings
// of its home planet. Names and colours are independent of the world seed.
const coasts=[
  ['ff854e','a9394e','fff598','spark','flower',  'Orchard fiddler crab','fiddler','Apple tern','tern'],
  ['ffbb43','a93432','f8e893','fire','vent',     'Coal hermit crab','hermit','Caldera shrimp','shrimp'],
  ['8ee7ff','5468bd','fff0ac','frost','crown',   'Cloud king crab','king','Halo jelly','jelly'],
  ['d2afff','704794','a1ffef','spark','lamp',    'Pallid ghost crab','ghost','Mourning cuttlefish','cuttle'],
  ['5de8ce','297ea0','ff916a','frost','coral',   'Reef swimmer crab','swimmer','Coral mudskipper','skipper'],
  ['a3fffc','4270bf','f9ffff','frost','crystal', 'Ice floe hermit crab','hermit','Rime tern','tern'],
  ['ffc56e','af4f3a','ff6754','fire','fan',      'Siege king crab','king','Banner cuttlefish','cuttle'],
  ['ff974f','8d413a','ffe192','fire','vent',      'Furnace fiddler crab','fiddler','Boiler mudskipper','skipper'],
  ['edacff','6649ae','9cffff','spark','crystal', 'Opal ghost crab','ghost','Glass shrimp','shrimp'],
  ['fae275','337269','a3ffb9','spark','flower',  'Chime hermit crab','hermit','Belfry jelly','jelly'],
  ['85ec9a','145e64','ffb299','spark','flower',  'Lotus swimmer crab','swimmer','Rain shrimp','shrimp'],
  ['dec1ff','685493','90fcdc','spark','lamp',    'Mirror fiddler crab','fiddler','Mirage jelly','jelly'],
  ['fff3bd','608cbb','adf9ff','frost','crown',   'Chalk swimmer crab','swimmer','Ivory tern','tern'],
  ['99f6c9','525682','ffe3af','frost','lamp',    'Hollow hermit crab','hermit','Echo cuttlefish','cuttle'],
  ['ffea85','bf5739','fffdeb','fire','crystal',  'Sun king crab','king','Brine mudskipper','skipper'],
  ['ff9472','8e3650','f9e58d','fire','fan',      'Delta swimmer crab','swimmer','Cinnabar cuttlefish','cuttle'],
  ['ffd494','8a4691','ffffb6','fire','lamp',     'Lantern ghost crab','ghost','Wick tern','tern'],
  ['ffc947','b65156','aaf3ff','spark','fan',     'Saffron fiddler crab','fiddler','Silk shrimp','shrimp'],
  ['7caaff','493884','9cffdb','frost','coral',   'Trench king crab','king','Starlit jelly','jelly'],
  ['65ffff','a23db8','ff9cb3','spark','circuit', 'Signal ghost crab','ghost','Relay mudskipper','skipper']
]

// Combat uses the mainland movement and warning shapes. A crab that lifts
// its shell blocks some weapon damage for the duration of that warning.
const styles={
  fiddler:{kind:'sporecap',attack:'Claw clap',hp:98,damage:16,pace:42,range:40,
    delay:.84,rest:1.45,pulse:true,radius:46,flanks:{offset:51,radius:19},
    hint:'Back away when the large claw rises. Every second clap catches both flanks.'},
  hermit:{kind:'tuskboar',attack:'Shell roll',hp:126,damage:19,pace:31,range:93,
    delay:.89,rest:1.51,speed:235,overshoot:41,hitRadius:17,brace:.35,
    hint:'The hermit retreats into its shell, then rolls past you. Sidestep near cover to stun it.'},
  king:{kind:'mossguard',attack:'Royal pincer',hp:146,damage:20,pace:34,range:86,
    delay:.98,rest:1.82,pulse:true,radius:25,flanks:{offset:44,radius:19},cross:true,brace:.25,
    hint:'The two pincers mark a cross underfoot. Slip out diagonally before the circles fill.'},
  ghost:{kind:'thornling',attack:'Bubble wheel',hp:96,damage:13,pace:37,range:97,
    delay:.81,rest:1.61,bolt:121,reach:151,radial:6,followUp:.86,rotate:true,
    hint:'Six bubbles fly out in a ring. The next ring turns through the gaps, so move again.'},
  swimmer:{kind:'reedstalker',attack:'Foam leap',hp:102,damage:17,pace:48,range:87,
    delay:.52,rest:1.21,speed:227,radius:27,
    hint:'Look for flared paddles. Step outside the landing circle and strike after the splash.'},
  tern:{kind:'bat',attack:'Fishing dive',hp:86,damage:13,pace:46,range:108,
    delay:.61,rest:1.26,speed:242,followUp:.53,flies:true,
    hint:'The tern folds its wings and dives. Keep moving until it has swooped back a second time.'},
  shrimp:{kind:'tuskboar',attack:'Spring punch',hp:108,damage:22,pace:41,range:97,
    delay:.72,rest:1.37,speed:315,overshoot:24,hitRadius:14,
    hint:'The clubs fold under its chin before a fast, narrow charge. A collision with cover stuns it.'},
  jelly:{kind:'duskwing',attack:'Bell pulse',hp:91,damage:14,pace:28,range:107,
    delay:.95,rest:1.6,bolt:118,reach:174,radial:10,flies:true,
    hint:'Its bell swells before firing ten slow sparks. Keep your distance to open up gaps in the ring.'},
  skipper:{kind:'reedstalker',attack:'Skipping stones',hp:104,damage:15,pace:52,range:95,
    delay:.59,rest:1.54,speed:244,radius:22,followUp:.67,
    hint:'Watch both landing rings. The second leap aims at the spot you moved to after the first.'},
  cuttle:{kind:'thornling',attack:'Ink spray',hp:116,damage:16,pace:33,range:113,
    delay:.74,rest:1.35,bolt:183,reach:163,spread:.28,wideFan:true,
    hint:'Three ink jets fan out from the arms. Every second spray adds a jet to each side.'}
}

export const shoreSpecies=coasts.map(([light,dark,trim,element,motif,crab,shell,hunter,form],world)=>{
  const shoal=world<4?world:fishingGround({frontier:world-4})
  return [[crab,shell],[hunter,form]].map(([name,style],slot)=>{
    const stats=styles[style]
    const drop=slot?'fish:'+shoal*4:world?'raw'+world+'ore':'ore'
    const hint=stats.hint+(stats.brace?' Magic bypasses the raised shell.':'')
    return {...stats,id:'shore-'+world+'-'+slot,world,shore:true,wild:true,name,form:style,
      shape:slot?style:'crab',color:'#'+light,shade:'#'+dark,trim:'#'+trim,motif,element,
      sight:stats.range+19,drop,hint}
  })
})

export const shorePack=z=>shoreSpecies[Number.isInteger(z.frontier)?z.frontier+4:z.r]
export const shoreHP=(z,native)=>native.hp+20*Math.min(30,Math.floor(Math.hypot(z.i,z.j)/4))

// Append after ordinary scatter. Shore IDs remain stable when inland objects
// are depleted, and idle phases never consume the region's random stream.
export function shoreEnemy(z,x,y,slot=0){
  const native=shorePack(z)[slot%2],hp=shoreHP(z,native)
  return {id:z.key+'#shore'+slot,kind:native.kind,native,element:native.element,
    x,y,homeX:x,homeY:y,v:z.r,hp,max:hp,phase:((z.seed+slot*373)%600)/100}
}

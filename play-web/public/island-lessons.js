// These are practice supplies. No action on Gullwake reads or changes a courier save.
export const supplies={
  lens:{label:'Beacon lens',icon:'gem'},
  wood:{label:'Heartwood',icon:'wood'},
  flower:{label:'Sunleaf',icon:'flower'},
  quiver:{label:'Quiver',icon:'quiver'},
  line:{label:'Set line',icon:'bait'},
  fish:{label:'Pollen minnow',icon:'fish'},
  fillet:{label:'Grilled fillet',icon:'stew'},
  bed:{label:'Sunleaf bed',icon:'seed'},
  cowhide:{label:'Cowhide',icon:'hide'},
  leather:{label:'Leather',icon:'hide'},
  vest:{label:'Ranger’s hide vest',icon:'armor'},
  copperOre:{label:'Copper ore',icon:'ore'},
  ironOre:{label:'Iron ore',icon:'ore'},
  copperBar:{label:'Copper bar',icon:'ore'},
  ironBar:{label:'Iron bar',icon:'ore'},
  parts:{label:'Clockwork parts',icon:'parts'},
  ore:{label:'Star ore',icon:'ore'},
  metal:{label:'Rose iron',icon:'ore'},
  crystal:{label:'Aether',icon:'crystal'},
  planks:{label:'Planks',icon:'planks'},
  frame:{label:'Lens frame',icon:'hammer'},
  bow:{label:'Comet bow',icon:'bow'},
  manaPotion:{label:'Mana potion',icon:'manaPotion'},
  contract:{label:'Road patrol',icon:'book'},
  soul:{label:'Soul fragment',icon:'moon'},
  shade:{label:'Shade',icon:'death'},
  sword:{label:'Spare sword',icon:'sword'},
  coin:{label:'Crowns',icon:'coin'},
  essence:{label:'Essence',icon:'essence'},
  ember:{label:'Pilot flame',icon:'fire'},
  fuel:{label:'Flight fuel',icon:'warp'},
  beacon:{label:'Lit beacon',icon:'sun'},
  buckler:{label:'Copperwood buckler',icon:'shield'},
}

// Each objective describes a target on the island or an operation in a
// working panel. Movement, strikes, equipment and material use live in the
// shared simulation. There are no answer keys.
const at=(x,y,kind)=>({x,y,kind})
const task=(id,title,icon,options={})=>({id,title,icon,...options})
const use=(id,title,icon,focus,gain,options={})=>task(id,title,icon,{focus,gain,...options})
const panel=(id,title,icon,menu,tab,cost,gain,extra={})=>task(id,title,icon,{menu,tab,cost,gain,...extra})
const fight=(id,title,icon)=>task(id,title,icon,{fight:true})
const log=(id,n,x,y)=>use(id,'Chop two trees · '+n+'/2','axe',at(x,y,'tree'),{wood:1},{hits:4,verb:'Chop'})
const vein=(id,n,x,y)=>use(id,'Mine copper · '+n+'/4','pick',at(x,y,'ore'),{copperOre:1},{hits:3,verb:'Mine'})
const take=(id,title,item)=>task(id,title,supplies[item].icon,{loot:item,gain:{[item]:1},verb:'Pick up'})
const fire=at(363,303,'fire'),water=at(365,269,'fish'),forge=at(557,167,'forge'),bed=at(483,302,'garden'),bank=at(80,57,'bank')
const work=(id,title,icon,tab,cost,gain,focus)=>panel(id,title,icon,'Workshop',tab,cost,gain,{focus})
const spot=(id,title,x,y,kind='ring')=>task(id,title,'compass',{focus:at(x,y,kind),move:true})
const station=(x,y,title,mentor,icon,skills,steps)=>({x,y,title,mentor,icon,skills,steps})

export const stations=[
  station(106,322,'Wreck Cove','Mina','compass',['agility','archaeology'],[
    use('start','Talk to Mina','compass',at(106,293,'mentor'),null,{verb:'Talk',note:'Mina · The beacon is dark. Help me get the ferry home!'}),
    task('vault','Dodge roll to the wreck','boots',{focus:at(141,328,'ring'),verb:'Roll'}),
    use('salvage','Recover the lost lens','gem',at(130,330,'chest'),{lens:1},{verb:'Search',note:'Mina · First, let’s get you fed.'})
  ]),
  station(254,322,'Sunleaf Grove','Alder','axe',['woodcutting'],[
    log('chop',0,208,276),log('timber',1,236,284)
  ]),
  station(396,322,'Tide Pools','Pip','fish',['fishing','fire','cooking'],[
    task('fire','Light the campfire','fire',{focus:fire,slot:6,cost:{wood:2}}),
    use('cast','Cast a line in the pool','bait',water,{line:1},{verb:'Cast'}),
    use('reel','Reel in your catch','fish',water,{fish:1},{verb:'Reel',cost:{line:1},wait:2}),
    panel('cook','Grill your minnow','fire','Bag','Fish',{fish:1},{fillet:1},{focus:fire,item:'fish'}),
    panel('eat','Eat the grilled fillet','stew','Bag','Items',{fillet:1},null,{item:'fillet',note:'Pip · A hot meal restores health.'}),
  ]),
  station(534,322,'East Pasture','Bea','seed',['farming','hunting','tailoring','herbalism','medicine'],[
    use('pick','Pick a Sunleaf','flower',at(452,309,'flower'),{flower:1},{verb:'Pick'}),
    panel('soil','Plant a Sunleaf cutting','seed','Craft','Nature',{flower:1},{bed:1},{focus:bed}),
    use('harvest','Harvest ripe Sunleaf','flower',bed,{flower:2},{verb:'Harvest',cost:{bed:1},wait:2}),
    fight('hunt','Hunt a cow','sword'),take('hide','Collect the hide','cowhide'),
    fight('hunt','Hunt a second cow','sword'),take('hide2','Collect the other hide','cowhide'),
    work('tan','Tan both hides','hide','Tailoring',{cowhide:2,flower:2},{leather:2}),
    work('vest','Sew a hide vest','armor','Tailoring',{leather:2},{vest:1}),
    panel('wear','Equip the hide vest','armor','Gear','Pack',{vest:1},null,{item:'vest'}),
    use('herb','Pick a medicinal herb','flower',at(552,247,'flower'),{flower:1},{verb:'Pick'}),
    panel('wrap','Bandage your wound','heart','Skills','Medicine',{flower:1})
  ]),
  station(534,200,'Copper Cut','Tor','pick',['mining','smithing','engineering','enchanting'],[
    vein('mine',0,568,211),vein('seam2',1,578,193),vein('seam3',2,492,181),vein('seam4',3,471,175),
    use('stock','Collect forge timber','wood',at(578,172,'crates'),{wood:4},{verb:'Unpack'}),
    work('smelt','Smelt two copper bars','ore','Smithing',{copperOre:4,wood:2},{copperBar:2},forge),
    work('buckler','Forge a buckler','shield','Smithing',{copperBar:2,wood:2},{buckler:1},forge),
    panel('equip','Equip your buckler','shield','Gear','Pack',{buckler:1},null,{item:'buckler'}),
    use('starOre','Mine a Star ore vein','pick',at(520,162,'ore'),{ore:1},{hits:3,verb:'Mine'}),
    panel('refine','Refine Rose iron','hammer','Bag','Items',{ore:1},{metal:1},{item:'ore'})
  ]),
  station(396,200,'Gear Shed','Kit','hammer',['construction','robotics','craft','alchemy','fletching'],[
    use('crate','Open Kit’s supply crate','parts',at(433,210,'chest'),{wood:8,ore:4,ironBar:1,copperBar:1,crystal:1},{verb:'Unpack'}),
    work('parts','File clockwork parts','parts','Engineering',{copperBar:1,ironBar:1},{parts:3}),
    panel('beetle','Build a Tinker beetle','parts','Companions','Hatch & build',{parts:3,ore:2}),
    work('braces','Saw four planks','planks','Construction',{wood:3},{planks:4}),
    use('forge','Build the lens frame','hammer',at(395,159,'house'),{frame:1},{hits:3,verb:'Build',cost:{metal:1,planks:4}}),
    panel('arrows','Cut arrow shafts','quiver','Skills','Fletching',{wood:1},{quiver:1}),
    panel('bow','Craft a Comet bow','bow','Craft','Equipment',{wood:4,ore:2,crystal:1},{bow:1}),
    use('petal','Pick Sunleaf · 0/2','flower',at(370,209,'flower'),{flower:1},{verb:'Pick'}),
    use('petal2','Pick Sunleaf · 1/2','flower',at(340,221,'flower'),{flower:1},{verb:'Pick'}),
    use('aether','Gather Aether','crystal',at(317,206,'drop'),{crystal:1},{verb:'Pick up'}),
    panel('mana','Brew a mana potion','manaPotion','Craft','Camp',{crystal:1,flower:2},{manaPotion:1}),
    panel('pin','Bind mana to slot 5','manaPotion','Hotbar','Items',null,null,{item:'manaPotion'})
  ]),
  station(254,200,'Sparring Yard','Rook','sword',['archery','marksmanship','defense','magic'],[
    fight('volley','Shoot three targets','bow'),fight('pistol','Shoot with your pistol','gun'),
    fight('dodge','Dodge the charge','boots'),fight('guard','Block the strike','shield'),
    fight('air','Cast Air dart','air'),
    task('drink','Restore your mana','manaPotion',{slot:5,cost:{manaPotion:1}})
  ]),
  station(106,200,'Night Watch','Vale','moon',['slayer','prayer','stealth','swordsmanship','combat','necromancy'],[
    panel('patrol','Take Road patrol','book','Skills','Slayer',null,{contract:1},{focus:at(106,171,'mentor')}),
    use('offering','Gather a Sunleaf','flower',at(158,214,'flower'),{flower:1},{verb:'Pick'}),
    panel('vow','Light a prayer candle','sun','Skills','Prayer',{flower:1},null,{focus:at(128,168,'shrine')}),
    fight('ambush','Sneak up and slash','sword'),take('fragment','Take the soul fragment','soul'),
    panel('shade','Bind a shade','moon','Skills','Necromancy',{soul:1},{shade:1}),
    fight('counter','Defeat the patrol · 1/3','sword'),take('sword','Take the spare sword','sword'),
    panel('claim','Claim patrol pay · 3/3','coin','Skills','Slayer',{contract:1,shade:1},{coin:24})
  ]),
  station(106,84,'Crown Bank','Els','coin',['thieving','diplomacy'],[
    panel('purse','Lift a practice purse','coin','Skills','Thieving',null,{coin:4},{focus:at(106,55,'mentor')}),
    panel('smith','Sell the spare sword','sword','Shop','Sell',{sword:1},{coin:8},{focus:at(148,62,'market'),item:'sword'}),
    panel('bank','Bank all 36 Crowns','coin','Bank','Deposit',{coin:36},null,{focus:bank}),
    spot('retreat','Reach the safe ring',130,112),
    panel('leave','Return to the village','house','Map','Teleports')
  ]),
  station(254,84,'Town Hall','Jun','house',['summoning'],[
    panel('eight','Withdraw 8 Crowns','coin','Bank','Withdraw',null,{coin:8},{focus:at(224,75,'bank')}),
    panel('grower','Hire a grower','seed','Settlement','People',{coin:8},{essence:1,flower:2}),
    panel('summon','Summon a Bell spirit','charm','Companions','Hatch & build',{essence:1,flower:2}),
    panel('invite','Invite Mina to party','pilot','Party','Nearby',null,null,{focus:at(292,93,'pilot')}),
    panel('quay','Travel to Lantern Quay','portal','Map','Teleports'),
    fight('sentries','Break the guardian’s ward','sword'),take('flame','Collect the pilot flame','ember')
  ]),
  station(396,84,'Flight Deck','Sol','warp',['astronomy','piloting'],[
    use('fuelOre','Collect flight Aether','crystal',at(359,87,'drop'),{crystal:1},{verb:'Pick up'}),
    panel('fuel','Refine flight fuel','crystal','Ship','Fuel',{crystal:1},{fuel:35},{focus:at(396,51,'ship')}),
    use('launch','Launch the trainer','warp',at(396,51,'ship'),null,{verb:'Take off'}),
    spot('star','Fly through the star gate',426,121),spot('east','Fly through the east gate',496,115),
    use('land','Land on the pad','pilot',at(530,97,'pad'),null,{verb:'Land',cost:{fuel:35}})
  ]),
  station(534,84,'Beacon Pier','Fenn','sun',['sailing'],[
    use('mount','Fit the frame and lens','hammer',at(561,57,'beacon'),null,{verb:'Fit',cost:{lens:1,frame:1}}),
    use('light','Light the beacon','fire',at(561,57,'beacon'),{beacon:1},{verb:'Light',cost:{ember:1}}),
    use('board','Board the ferry','compass',at(578,75,'ferry'),null,{verb:'Board'}),
    spot('steer','Sail through the channel',659,124),
    use('sail','Sail to Bloomreach','compass',at(700,86,'ring'),null,{verb:'Sail',cost:{beacon:1}})
  ])
]
export const currentTask=s=>stations[s.station]?.steps[s.step]

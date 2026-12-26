import {rares} from './scarcity.js'
import {disciplines,tempo} from './disciplines.js'
import { worlds } from './lore.js'
import { trophies } from './bosses.js'
import { areaName } from './world.js'
import { titles } from './districts.js'
import { shipNames } from './flight.js'
import { currencyNames } from './currency.js'
import { stations } from './orbit.js'
import { upgradePaths } from './upgrades.js'
import { items, skills } from './game.js'
import { nightRules } from './night.js'

const sprite=(kind,v=0,r=0)=>['entity',kind,v,r]
const icon=name=>['icon',name]
const mine=r=>areaName({inside:'deep5',r}).split('  ·  ')[0]
const regions=worlds.map(w=>w.name).join(' / ')
const clock=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
const huntingHours=clock(nightRules.hunt)+'–'+clock(nightRules.dawn)

function creatures(add){
  // Base values are before equipment, realm and depth adjustments.
  const species=[
    ['slime','Slime',24,'Low','Harbor and open country',40,0.29,0.68,
      'Slimes compress before leaping. Back away during the crouch and hit them where they land. Harbor slimes only notice you within 56 pixels.'],
    ['bat','Bat',22,'Moderate','Wilds, caves and underground expeditions',94,0.42,1.04,
      'A bat can swoop over a tree and will sail past your old position. Step sideways and turn toward its new orbit before firing.'],
    ['demon','Demon',46,'High','Caves and expeditions in every realm. Outdoors from Cinderdeep onward.',114,0.69,1.13,
      'The longest warning precedes the fastest rush. Put a solid obstacle between you and the demon, or cross its path after it takes aim. Ordinary demons can charge straight through firelight.'],
    ['wraith','Wraith',38,'High','Caves, expeditions and wilds outside Cinderdeep',120,0.66,1.48,
      'A wraith circles between shots. Its bolt flies straight for 1.65 seconds at 105 pixels per second. Keep moving across the line of fire.'],
  ]
  for(const [kind,name,base,difficulty,source,range,delay,rest,text] of species){
    const stats={Difficulty:difficulty,HP:worlds.map((_,r)=>base+11*r).join(' / '),Realms:regions,
      Attack:kind==='wraith'?'Bolt':'Rush',Range:range+' px',Warning:delay+' s',Recovery:rest+' s',
      Contact:kind==='demon'?8:5,Hit:kind==='demon'?11:8,Reward:'18 Combat XP and 2 crowns'}
    add('creature-'+kind,name,'Creatures',sprite(kind),source,text,stats)
  }
  add('creature-night-demon','Night demon','Creatures',sprite('demon',3,3),'Exposed wilderness in every realm · '+huntingHours,
    'A violet flash marks a hunter rising in the dark. Dodge its rush or step within '+nightRules.shelter+' pixels of a campfire to dispel the pack. Towns, landing sites, homesteads and interiors also end the hunt. A deployed generator also provides shelter. Every fourth night the blood moon calls up to five faster hunters with 16 extra HP.',
    {Difficulty:'High',HP:worlds.map((_,r)=>46+11*r).join(' / '),Realms:regions,
      Dusk:clock(nightRules.dusk),Hunt:huntingHours,Sunrise:clock(nightRules.sunrise),
      'First hunter':nightRules.grace+' seconds of exposure',Interval:nightRules.interval+' seconds',Limit:nightRules.limit,
      Attack:'114 px rush after a 0.69 s warning',Contact:8,Hit:11})
  add('creature-danger','Wilderness difficulty','Creatures',icon('skull'),'Open country and the buried roads',
    'A startled monster alerts others within 68 pixels. Pursuers can cross into the next wilderness region. Lose them by reaching a settled district. An attack targets the position you occupied when its warning began.',
    {'Wild HP':'+3 per four zones from landing, up to +15','Depth HP':'+5 per floor for regular monsters','Damage':'+2 per realm after Bloomreach, plus 1 per two floors','Hit protection':'1.05 s','Starplate':'30% less incoming damage'})
  const attacks=[
    'A circle of roots bursts outward to 57 pixels from the marked center.',
    'Two intersecting bands of fire cut the floor into four safe corners.',
    'The largest star marks your feet. Two smaller stars land northwest and southeast.',
    'A dark wave fills the space between radii 36 and 125 pixels.',
  ]
  worlds.forEach((world,r)=>{
    const t=trophies[r]
    for(const sentinel of [false,true]){
      const location=sentinel?mine(r)+' · B5':'The Sealed Vault'
      const name=sentinel?mine(r)+' Sentinel':world.boss
      const strategy=sentinel?'Clear the final expedition floor to claim its cache.':'Find the letter in '+world.village+' and solve both seals to wake this guardian.'
      const bonus=r*2+(sentinel?2:0)
      const stats={Difficulty:sentinel?'Elite sentinel':'Realm guardian',HP:116+72*r+(sentinel?90:0),
        Attack:t.attack,Contact:10+bonus,Blast:18+bonus,Warning:'1.15 s, then 0.92 s in phase III',
        Interval:'3.75 s, then 2.9 s below 68% HP and 2.25 s below 33% HP',
        Reward:sentinel?'2 crowns and 18 Combat XP. The vault cache pays separately.':world.sigil+' and '+t.name}
      if(!sentinel)stats.Power=t.power
      add((sentinel?'sentinel-':'guardian-')+r,name,'Creatures',sprite('guardian',r,r),world.name+' · '+location,
        strategy+' '+attacks[r]+' '+t.cue+' Shatter armor with a parry counter or combine a frost spell with fire.',stats)
    }
  })
}

function people(add){
  const resident=(id,name,art,location,detail,stats)=>add('person-'+id,name,'People',art,location,detail,stats)
  const workers=[
    ['Glassblower','Elm or Wren','Campfires and markets','Watch for sparks at the furnace. Ask about salvaging spare gear or turning a fresh catch into a meal.'],
    ['Ferryman','Luma or Reed','Ships and markets','The last load of the day is usually fruit. Ask which rod makes a lost catch easier to recover.'],
    ['Gardener','Jun or Sorrel','Flowers, bushes and trees','Follow the gardener to a patch of sunleaf. Ask about herbs and tools that increase your harvest.'],
    ['Trail guard','Hedda or Finch','Shrines, towers and signs','The patrol remembers the road even in fog. Ask how to read a guardian’s warnings or open the next stair.'],
    ['Tinkerer','Ori or Puck','Markets, ships and houses','The tinkerer knows Moth by her uneven landing. Ask about engravings and where to find forge materials.'],
    ['Cartographer','Ivo or Dot','Towers, signs and shrines','A pencil line means the river might move. Ask about chart markers or how to fill out the fieldbook.'],
    ['Bellsmith','Bram or Aster','Towers, fires and ore deposits','A bellsmith listens for mail through the anvil. Ask about monster drops and campfire checkpoints.'],
  ]
  workers.forEach(([trade,names,sites,detail],i)=>resident(trade.toLowerCase().replaceAll(' ','-'),trade,sprite('villager',i%4),sites,detail,{Residents:names,Activity:'Walking routes and local conversation'}))
  resident('nell','Nell',sprite('letter'),'Village letters and the fieldbook',
    'Your sister flew after Lowbell seven years ago. Her scarf, the bell and a trail of letters are your best clues to what happened.',{Letters:worlds.length,'Fieldbook fragments':8})
  resident('angel','Keeper of the gate',sprite('angel'),'Landing sites and town squares',
    'A winged keeper recalls the last time Nell came through each realm. Ask for directions when the route through the shrines is unclear.',{Service:'Local story and hints'})
  resident('merchant','Market trader',sprite('villager',2),'Outdoor market stalls',
    'Stop at a stall before entering the vault to trade supplies. The nearest market is a short walk from the landing site.',{Service:'Trade',Currency:'Crowns'})
  resident('smith','Street smith',sprite('villager',2),'Urban forge fronts',
    'The outdoor smith opens the crafting kit. Step inside the forge for a temporary weapon blessing and the armory.',{Service:'Crafting'})
  resident('king','King Orren',sprite('king'),'Palace on the north road of each capital',
    'A parcel of empty bottles has landed on the royal desk. Ask for the seal to carry out the king’s inquiry.',{Case:'The Black Post',Position:'North of the square'})
  resident('guard','Captain Ives',sprite('guard'),'Right of the palace',
    'The captain knows whose signature appears on the medicine receipts. Bring the royal seal to learn how to read the ledger.',{Case:'The Black Post',Clue:'Archive key'})
  resident('lunar','Oona',sprite('lunar'),'West of the Vesper plaza',
    'The lunar printer knows which orders passed through the relay. Return with the recording before presenting it at court.',{Profession:'Printer',Case:'The Black Post'})
  resident('watch','Flight marshal',sprite('guard',3),'Vesper · North of the shuttle',
    'This guard patrols the landing apron and knows which machine produces the rarest currency.',{Hint:'Vacuum still'})
  resident('navigator','Dockmaster',sprite('lunar',1),'Vesper · Northeast skyline',
    'Ask the dockmaster why a dodge roll carries you so far above the capital. The south shuttle will take you home.',{Gravity:'0.22 g'})
  resident('broker','Curio merchant',sprite('lunar',2),'Vesper · Southwest side',
    'A trader keeps a stall on the lunar concourse. Visit before returning to the shuttle if you need supplies.',{Service:'Trade'})
}

const buildings=[
  ['inn','Innkeeper','Warm up over supper, ask for local gossip or sleep until six in the morning.','4 crowns for 22 HP, 8 for a bed and full health'],
  ['forge','Blacksmith','Temper your weapon for a two-hour attack bonus. You can also forge gear or craft supplies.','7 crowns and 1 star ore for +3 attack'],
  ['chapel','Bell keeper','Ask for a protective ward or hand over fresh leaves for healing. A ward replaces any current blessing.','1 aether for 10% defense, 1 sunleaf for full HP'],
  ['library','Librarian','Read Nell’s letters and your fieldbook. A correct answer to the daily riddle earns a reading prize.','1 aether and 10 Crafting XP per realm each day'],
  ['bakery','Baker','Moon buns boost speed by 15% for two hours. You can also pack glow stew or fill a kitchen order.','7 crowns for a bun, 12 for stew'],
  ['guild','Guild captain','Sign a patrol before hunting, or choose one weapon style for a daily sparring lesson.','18 crowns for 24 mastery XP'],
  ['house','Householder','Knock at each door to hear a different request. The address identifies the family you helped.','20 crowns, a tonic and 12 Herbalism XP per address'],
  ['tower','Lookout scout','Ask the scout to mark a village, capital, cave or vault on the map. Follow the pointer when you step outside.','Free chart pin'],
  ['well','','Match the tapping sound from the bucket. A miner below pays you for the lift.','1 star ore per realm each day'],
  ['statue','','Read the inscription before the guardian fight, then bring the sigil back to honor the courier.','12 mastery XP in every style once per realm'],
  ['fountain','','Drink to restore all health or throw in a crown for a wish. The cup and the wish renew separately.','Free healing and a 1-crown wish each day'],
]

function buildingsAndFacilities(add){
  for(const [key,job,text,reward] of buildings){
    const name=titles[key]
    add('place-'+key,name,'Places',sprite(key),job?'Settlements · '+job:'Town squares',text,{Service:reward})
    if(job)add('person-'+key,job,'People',sprite('villager',1),name,text,{Service:reward})
  }
  const facilities=[
    ['market','Market','market','Town stalls, fairs and caravans','Buy supplies or sell surplus before heading back into open country.','Crowns'],
    ['palace','Royal palace','palace','North side of the capital','The king holds court at the end of the north road. Look left for the archive and right for Captain Ives.','The Black Post'],
    ['archive','Royal archive','relay','Left of the palace','Bring the captain’s key. Mix a solvent over the ledger to reveal the accounts hidden under its ink.','2 glowshrooms and 1 sunleaf'],
    ['shuttle','Lunar shuttle','shuttle','East of the capital square','Take the public shuttle to Vesper. A return flight leaves from the southern platform.','No sigil required'],
    ['relay','Signal relay','relay','Vesper · Northeast of the plaza','After speaking to Oona, inspect the brass plate and play its three porcelain keys in order. Lit keys stay lit between visits.','3 signals'],
    ['still','Vacuum still','relay','Vesper · Northwest of the plaza','Draw a vial of Dark Matter from the still. Each realm has its own collection day.','1 Dark Matter per day'],
    ['spire','Vesper skyline','spire','Edges of the lunar plaza','Read the transmission reflected in the windows. The towers surround the still, relay and dock.','6 viewing points'],
    ['exchange','Lunar exchange','shrine','Vesper · Southeast plaza','Compare exchange rates, order forge stock or sign up for better prices. Your ship also has an exchange.','Regional currencies and Dark Matter'],
    ['fire','Campfire','fire','Settlements, landing sites and expedition floors 2 and 4','Stand within '+nightRules.shelter+' pixels to dispel night demons. Ordinary monsters still attack. Rest for two hours to restore health, stamina and mana and set your checkpoint. Bring a fresh fish to cook.','2 heartwood · Firelight reaches '+nightRules.reach+' pixels'],
    ['waystone','Waystone','shrine','Town squares and wilderness shrines','Light a stone to register it on the map. Travel between discovered locations in the same realm from a safe spot outdoors.','28 XP on discovery'],
    ['seal','Shrine seal','shrine','Echo Cavern and the Sealed Vault','Read the village letter before trying the first lock. Each wrong answer reveals a hint.','25 XP per seal'],
    ['chest','Treasure chest','chest','Wilderness, dungeons and landing sites','Inspect a chest to collect supplies and gear. A ship scanner improves each future haul. The three story chests in each realm also hold keepsakes.','7 crowns, 1 tonic, 1 aether and 12 XP before bonuses'],
    ['homestead','Homestead','house','Open, dry wilderness','Start with a house to set a return point and a waystone. Add shops and facilities until your settlement reaches ten plots.','6 heartwood, 2 star ore and 10 crowns'],
    ['garden','Homestead garden','garden','Home plot after building a well','Return to your settlement to gather produce. Each plot accrues one harvest every three minutes of active play and stores up to four.','2 sunleaf and 2 glowshrooms per harvest'],
  ]
  for(const [id,name,kind,where,text,note] of facilities)add('place-'+id,name,'Places',sprite(kind,id==='still'?1:0),where,text,{Details:note})
}

const discoveries=[
  ['caravan','Caravan','wagon','Balance the parcels on the broken wagon.','wood','4 heartwood and 14 crowns'],
  ['observatory','Observatory','tower','Follow quarter turns on a brass telescope to point the lens.','craft','2 aether and 8 crowns'],
  ['shipwreck','Shipwreck','ship','Check the hatches against the ship’s log before opening the engine room.','ore','3 star ore and 1 aether'],
  ['sanctuary','Sanctuary','angel','Read the order of three candles and help the keeper light the first flame.','fire','2 tonics and full health'],
  ['graveyard','Graveyard','shrine','Listen to a ghost’s lullaby to recover the name on the stone.','gather','5 sunleaf and 1 aether'],
  ['oasis','Oasis','well','Continue the pattern on the wheel to open a spring for the glass minnows.','fish','4 glowshrooms, 1 tonic and full health'],
  ['watchpost','Watchpost','tower','Count the flashes and guide a lost mailboat through the fog.','combat','20 crowns and 2 star ore'],
  ['fair','Fair','market','Track a bell as the child in the paper crown swaps cups.','craft','26 crowns and 2 glowshrooms'],
]

function geography(add){
  const place=(id,name,kind,where,text,stats,r=0)=>add('place-'+id,name,'Places',sprite(kind,r,r),where,text,stats)
  place('harbor','Landing site','ship','Center of each chart',
    'Moth sits northwest of the crossing. Look northeast for the keepsake chest and south for the inn and bakery. The road north reaches the nearest town.',{Coordinates:'0, 0',Waystone:'Already lit'})
  worlds.forEach((world,r)=>{
    const gate=areaName({type:'haven',r})
    place('haven-'+r,gate,'gate',world.name+' · One zone north of landing',
      'Follow the road through the gate for your first forge, library and guild. Light the plaza waystone before heading into the wilds.',
      {Facilities:'Inn, bakery, forge, library and guild'},r)
    place('capital-'+r,world.town,'palace',world.name+' · Capital',
      'From the fountain walk north for an audience with King Orren. The shuttle on the east side carries passengers to Vesper.',
      {Districts:'Northgate, Merchant Row, Bell Quarter and Hearth Ward',Waystone:'Plaza'},r)
    place('village-'+r,world.village,'house',world.name+' · Story village',
      'Find Nell’s letter by a house off the main road. The post opens the first shrine. A neighbor also needs your help.',
      {Letter:world.letter.title,Contract:['Pip','Orra','Kit','Rue'][r],Nearby:'West Orchard and East Farmlands'},r)
    place('expedition-'+r,mine(r),'dungeon',world.name+' · Quarries and ruins',
      'Descend five floors, clearing the monsters on each landing. Check the sides for a chest on every level. Look for an extra cache behind the sentinel.',
      {Sentinel:mine(r)+' Sentinel',Campfires:'B2 and B4',Cache:'60 bonus crowns and 135 Combat XP'},r)
  })
  const districts=[
    ['fort','Northgate','gate','North of the capital','Train at the guild, take the sigil to the statue or ask a scout for a map pin.'],
    ['quays','Merchant Row','market','South of the capital','Visit the stalls along the quay and take supplies to the forge. An inn and a library serve travelers.'],
    ['arts','Bell Quarter','statue','East of the capital','Try the library riddle or bakery order on the way to the founders’ memorial.'],
    ['ward','Hearth Ward','house','West of the capital','Knock on neighboring doors to find household requests. An inn and bakery serve this residential district.'],
    ['orchards','West Orchard','tree','West of the story village','Follow the western road out of the village to find a quiet inn and a household to help.'],
    ['fields','East Farmlands','garden','East of the story village','Stop by the farm bakery for a packed meal or deliver mushrooms for the day’s soup.'],
    ['outpost','Outpost','tower','Scattered through the wilds','A scout can guide you back to a story landmark. Rest at the inn or prepare for the next stretch at the forge.'],
    ['hamlet','Hamlet','chapel','Beyond eight zones from landing','A small rural settlement with an inn, a chapel and houses. Look for a tapping bucket in the square.'],
    ['borough','Borough','guild','Beyond eight zones from landing','A distant town with training, repairs and a lookout. Its safe streets are a place to break a chase.'],
  ]
  for(const [id,name,kind,source,text] of districts)place(id,name,kind,source,text,{Travel:'Light the plaza waystone',Shelter:'Safe streets'})
  for(const [id,name,kind,text,skill,loot] of discoveries){
    const label=skills[skill]||'Fishing'
    place(id,name,kind,'Wilderness encounter',text+' Solve the puzzle or use your training to earn another 10 crowns.',
      {Shortcut:label+' level 2',Reward:loot,Experience:'16 '+label+' XP',Fieldbook:'One stamp per type'})
  }
  place('cave','Crystal Hollow','cave','First shrine on each story route',
    'The arch opens into Echo Cavern. Visit after reading Nell’s village letter and look along the west wall for the keepsake chest.',{Interior:'Echo Cavern',Seal:'First'})
  place('dungeon','Warden’s Gate','dungeon','Second shrine on each story route',
    'The gateway leads to the Sealed Vault. The guardian waits by the second shrine. Before waking it, open the chest on the east side.',{Interior:'The Sealed Vault',Seal:'Second'})
  place('ruins','Ruins','dungeon','Wild country',
    'The broken gate hides a five-floor expedition. The stairs ahead unlock when the last enemy on the floor falls.',{Depth:'B1 to B5',Surface:'Campfire and waystone'})
  place('quarry','Quarry','cave','Wild country',
    'Look through a quarry for extra star ore before exploring the mine. A second ore seam runs along each underground floor.',{Depth:'B1 to B5',Surface:'Campfire and waystone'})
  for(const [kind,name,art,goods,hint] of [
    ['forest','Forest','tree','Trees, glowshrooms and fallen logs','The densest tree cover provides a barrier against charging demons.'],
    ['meadow','Meadow','flower','Sunleaf, trees, mushrooms and ore','An easy place to gather tonic ingredients and fuel for the next camp.'],
    ['highlands','Highlands','peak','Ore, flowers and trees','Look for ore among the rocky peaks. Bring your own mushrooms.'],
    ['wetlands','Wetlands','shroom','Glowshrooms, bushes and logs','Gather glowing caps between pools, then step into the water to fish.'],
    ['coast','Coast','log','Logs, ore, flowers and bushes','Pick up driftwood for a fire before cooking your catch.'],
    ['tundra','Tundra','tree','Trees, mushrooms, ore and sunleaf','Snow covers the ground, but there is still a full range of gathering work.'],
    ['desert','Desert','cactus','Cacti, ore and bushes','Gather sunleaf from cacti and bushes. Bring timber and mushrooms. Desert wrecks are the only local source of loose logs.'],
    ['badlands','Badlands','rock','Ore, cacti and glowshrooms','Ore is plentiful among the peaks. Stock up on heartwood before leaving town.'],
  ])place(kind,name,art,'Wilderness biome',hint,{Gathering:goods,Building:'Homestead on a dry, clear plot'})
}

function gathering(add){
  const nodes=[
    ['tree','Heartwood tree','wood','3 heartwood','Forest, landing sites and rural streets','Chop four or five times to bring the tree down. Your cuts persist if you step away.'],
    ['log','Fallen log','wood','1 heartwood','Forest, coasts and wrecks','Pick up loose timber in one action. Two logs are enough for a campfire.'],
    ['ore','Star ore deposit','ore','2 star ore and a 25% chance of aether','Quarries, caves, Vesper and highlands','Use the pickaxe on a bright vein. Three strikes break the vein.'],
    ['shroom','Glowshroom patch','gather','1 glowshroom','Forest, wetlands and caves','Collect a luminous cap. Eat one to recover 14 HP or brew a tonic with sunleaf.'],
    ['bush','Sunleaf bush','gather','1 sunleaf','Forest, coast and wetlands','Gather the low brush when the nearby flowers have already been picked.'],
    ['cactus','Cactus','gather','1 sunleaf','Desert and badlands','Break off a fleshy leaf for the chapel or a tonic. One plant supplies the base of either remedy.'],
    ['flower','Sunleaf flower','gather','1 sunleaf','Meadow, forest and landing sites','The bright petals mark a useful herb. Keep one for the bakery’s kitchen order or the royal archive.'],
  ]
  for(const [key,name,skill,yieldText,source,detail] of nodes){
    add('node-'+key,name,'Gathering',sprite(key),source,detail,{Harvest:yieldText,Skill:skills[skill],Experience:'8 XP',Bonus:'Bonus yield starts at level 6'})
  }
  add('node-water','Fishing water','Gathering',icon('fish'),'Shallow pools and shorelines',
    'Cast up to three lines from shore or in water. Track them in Backpack → Fish → Lines while you explore. Press E or tap the action prompt near a ready rod or float to collect.',
    {Species:'4 per realm',Catch:'1 fish per successful cast',Movement:'72% walking speed'})
}

function skillsAndMoves(add){
  const methods={
    combat:['sword','Defeat monsters and finish guild patrols. Combat skill and individual weapon mastery increase separately.','18 per regular foe, 100 per guardian','Signal the patrol at a watchpost'],
    wood:['axe','Chop trees or collect fallen logs. Higher levels yield more timber.','8 per harvest','Replace the broken axle at a caravan'],
    ore:['pick','Break a star ore vein to collect metal and aether. Additional ore starts at level six.','8 per deposit','Open the shipwreck hatch'],
    fire:['fire','Craft a campfire from two heartwood before the nightly hunt begins at '+clock(nightRules.hunt)+'. Stay within '+nightRules.shelter+' pixels of the fire to keep night demons away.','15 per new fire','Light the sanctuary hearth'],
    craft:['hammer','Brew tonics, repair Moth and build a settlement. The library’s daily reading prize also grants experience.','15 per kit recipe, 20 per building','Repair observatory gears or inspect the fair cups'],
    gather:['shroom','Pick flowers and glowshrooms or gather from bushes and cacti. Level six adds one extra resource each time.','8 per harvest','Read the flowers at a graveyard'],
    fish:['fish','Tap water or use E by the shore. Set up to three lines and return after a bite. Experience, bait and a spring rod attract rarer fish.','8 to 20 per fish','Follow the shoal at an oasis'],
    cooking:['fire','Prepare a fresh catch at a campfire. Rare fish make more filling meals. Practice with the bakery’s daily kitchen order.','12 to 24 per meal','Add one glowshroom and one sunleaf for glow stew'],
  }
  for(const [id,[image,detail,xp,perk]] of Object.entries(methods)){
    const name=skills[id]||{fish:'Fishing',cooking:'Cooking'}[id]
    add('skill-'+id,name,'Skills',icon(image),'Backpack · Skills',detail,{Training:xp,'Level 2':perk,'XP thresholds':'24, 96, 216, 384 for levels 2–5'})
  }
  const styles=[
    ['sword','Swordsmanship','Whirlwind',39,0.31,69,12,'Face the target before you swing. Sneak up behind an unaware foe for a backstab, or time a guard to parry and counter. Sharpen the blade with one ore for 20 empowered hits.'],
    ['gun','Archery','Barrage',139,0.24,158,4,'Bow and pistol hits train Archery. Both gain one damage per mastery level above first. The pistol fires quickly. Barrage prioritizes the nearest four targets.'],
    ['staff','Magic','Starfall',109,0.63,125,12,'Arc staff hits can jump to a second enemy within 55 pixels for half damage. Starfall also stuns regular foes for 1.6 seconds.'],
  ]
  for(const [id,name,special,range,cd,radius,n,detail] of styles){
    add('skill-'+id,name,'Skills',icon(id),'Starting weapon at 1 g · Book of Magic',detail,{
      Mastery:'3 XP per damaging hit',Cost:id==='staff'?'7 mana':id==='gun'?'2 stamina':'4 stamina',Reach:range+' px',Interval:cd+' s',Special:special,
      Radius:radius+' px',Targets:n,Damage:id==='gun'?'5× on special':'2.5× on special',Cooldown:'5 seconds, 2.5 with a tier 3 warp core'})
  }
  for(const [tool,arts] of Object.entries(disciplines)){
    const skill={sword:'Swordsmanship',staff:'Magic',gun:'Archery',bow:'Archery'}[tool]
    const resource=tool==='staff'?' mana':' stamina'
    for(const entry of arts){
      const source='Book of Magic · '+skill+' Lv. '+entry.level+(tool==='bow'?' · Craft a Comet bow first':'')
      const travel={}
      for(const [r,w] of [...worlds,{name:'Vesper'}].entries()){
        const {speed,delay}=tempo(r===worlds.length?{r:0,inside:'moon'}:{r},entry)
        travel[w.name]=delay+' s per attack'+(speed?' · '+speed+' px/s':'')
      }
      add('art-'+entry.id,entry.name,'Skills',icon(entry.icon),source,entry.detail+' '+entry.special+' · '+entry.effect,{
        Unlock:24*(entry.level-1)**2+' '+skill+' XP',Cost:entry.cost+resource,Reach:entry.range+' px',Power:entry.power+'× base',
        Special:entry.special+' · '+(tool==='staff'?24:20)+resource,'Special damage':entry.mult+'× normal per target',
        'Special reach':entry.radius+' px · '+entry.limit+' targets',...travel})
    }
  }
  add('skill-blink','Blink','Skills',icon('portal'),'Movement ability',
    'Face the direction you want to go. Blink tries to find a clear landing, starting from the farthest point. Upgrade the engine for more reach.',
    {Distance:'72–108 px',Protection:'0.5 s',Recovery:'4 s or 2 s with Heron Plume'})
  add('skill-dodge','Dodge roll','Skills',icon('boots'),'Movement ability',
    'Move across the warning line just before an enemy rushes. Low gravity extends a roll, so leave room on the other side.',
    {Cost:'16 stamina',Recovery:'1.1 s',Protection:'At least 0.35 s',Duration:'0.16 s at normal gravity'})
  add('skill-heal','Healing pulse','Skills',icon('heart'),'Friends · Heal pair',
    'Send a healing pulse to a nearby online friend. Both pilots recover missing health if still standing.',
    {Healing:'Up to 12 HP each',Mode:'Cooperative play',Range:'90 steps in the same area',Cooldown:'30 s'})
  add('skill-level','Courier level','Skills',sprite('hero'),'Character progression',
    'Explore new areas, gather supplies and solve puzzles to gain XP. Each level restores health and raises the damage of your attacks.',
    {'First level':'50 HP','HP growth':'+5 each level','Next level':'55 + 25 × current level XP',Medbay:'Up to +45 HP'})
}

function ships(add){
  const hulls=[
    ['Postal shuttle','Your starting ship','Nell’s red mailship came home carrying a cracked bell. Repair the drive after earning the Seed Sigil to fly between worlds.'],
    ['Sky racer','155 crowns and 4 aether','Long teal vanes sweep above a compact cockpit. The racer retains your cabin, cargo and engineering upgrades.'],
    ['Solar clipper','365 crowns and 9 aether','A brass collector curls around the violet hull. Switching to this ship changes your silhouette on the ground and in flight.'],
  ]
  shipNames.forEach((name,i)=>{
    const [type,price,description]=hulls[i]
    add('ship-'+name.toLowerCase(),name,'Ships',sprite('ship',i),'Ship hangar',description,{Class:type,Cost:price,Upgrades:'Shared across the fleet'})
  })
  const stationGuides={
    helm:['compass','Chart a course through the Galaxy. Unlock routes with the repaired drive and the previous realm’s sigil.'],
    upgrades:['hammer','Fit modules for blink range, maximum health, chest rewards or field travel. Every module has three tiers.'],
    money:['coin','Exchange crowns for regional money and Dark Matter. Compare buying and selling rates before placing an order.'],
    bunk:['heart','Sleep for four hours to recover all HP and make the cabin your return point on this planet.'],
    inventory:['bag','Open your backpack to manage gear, supplies and the fleet without leaving the ship.'],
    exit:['boots','Leave through the southern hatch. When boarding remotely, the hatch returns you to the spot you left.'],
  }
  for(const [id,name,x,y] of stations){
    const [image,detail]=stationGuides[id]
    add('station-'+id,name,'Ships',icon(image),'Ship cabin',detail,{Station:(y<0?'North':'South')+(x<0?'west':x>0?'east':''),Fleet:shipNames.join(', ')})
  }
  for(const [key,path] of Object.entries(upgradePaths)){
    const stats={}
    path.costs.forEach(({money,parts,rare},index)=>{
      const price=Object.entries({...money,...parts,...rare}).map(([id,n])=>n+' '+(currencyNames[id]||items[id]||rares[id].name)).join(' · ')
      stats['Tier '+(index+1)]=path.effect(index+1)+' '+price
    })
    add('upgrade-'+key,path.name,'Ships',icon(path.icon),'Cabin · Engineering',
      'Install tiers in order. '+path.effect(1)+' The listed costs apply to each step and the final tier requires Dark Matter.',stats)
  }
}

function quests(add){
  const quest=(key,name,art,location,detail,stats,spoiler)=>add('quest-'+key,name,'Quests',art,location,detail,stats,spoiler)
  quest('letters','The Lost Letters',sprite('letter'),'Moth’s landing site',
    'Trace Nell’s route through each realm. Start at the village, read her letter and follow the two seals to a guardian. Bring each sigil back to the ship.',
    {Letters:worlds.length,Seals:2*worlds.length,Guardians:worlds.length,Journal:'Postbag'})
  quest('drive','Repair the warp drive',icon('warp'),'Bloomreach · Crafting kit',
    'Earn the first sigil in the Sealed Vault. Bring wood and ore to the crafting kit, then use the helm to open the next route.',
    {Requires:worlds[0].sigil,Materials:'3 heartwood, 2 star ore and 1 aether',Destination:worlds[1].name})
  const jobs=[
    ['Pip','The fading address','Gather four glowshrooms and two sunleaf so Pip can read a waterlogged mailbag.','18 crowns and 2 star ore','Herbalism'],
    ['Orra','The spark patrol','After signing up, defeat four foes in any realm and return to report.','24 crowns and 2 tonics','Combat'],
    ['Kit','A hearth on each stair','Craft a campfire in both Highmere story interiors. Previously built campfires count.','30 crowns and 2 aether','Firemaking'],
    ['Rue','The locksmith’s mark','Recover the spare key from the Hush dungeon chest. Show it to Rue to learn who made it. You keep the key.','40 crowns and 3 tonics','Crafting'],
  ]
  worlds.forEach((w,r)=>{
    const [patron,title,request,reward,skill]=jobs[r]
    quest('job-'+r,title,sprite('villager',r,r),patron+' in '+w.village,request,{Reward:reward,Experience:'24 '+skill+' XP',Type:'Village contract'})
    quest('seals-'+r,w.sigil+' route',sprite('shrine',r,r),w.name+' · '+w.village,
      'Read “'+w.letter.title+'” before approaching Echo Cavern. Solve the vault seal second, then face '+w.boss+'.',
      {Guardian:w.boss,Prize:trophies[r].name,Clue:w.cave.hint},
      'Cave answer — '+w.cave.options[w.cave.answer]+'. Vault answer — '+w.dungeon.options[w.dungeon.answer]+'.')
  })
  quest('black-post','The Black Post',sprite('king'),'Capital · North road',
    'Accept King Orren’s seal. Ask Ives about the missing medicine and examine the archive. Follow the printer’s trail to Vesper. A witness decision changes which choices are available at court.',
    {Evidence:'2 glowshrooms and 1 sunleaf',Puzzle:'3 signals',Endings:3,Reward:'A daily privilege and 60 Crafting XP at the verdict'},
    'Protect Oona to keep the broadcast route open. Broadcast earns 2 aether and 18 Crafting XP each day. A trial grants daily training and a tonic. Selling the cylinder grants 30 crowns a day.')
  quest('fieldbook','The fieldbook letter',icon('book'),'The Reading Room · Fieldbook',
    'Solve one encounter of each kind. Each new stamp restores another passage of Nell’s letter. Additional sites still pay for solving the puzzle.',
    {Stamps:discoveries.length,Sites:discoveries.map(d=>d[1]).join(', '),Reward:'24 XP in each weapon mastery'})
  quest('expedition','The buried roads',sprite('dungeon'),'Quarries and ruins',
    'Descend five floors, defeating the patrol on each level. The final cache stays shut until the sentinel and its host are gone.',
    {Floors:5,Reward:'135 Combat XP, 60 extra crowns and a second gear drop',Difficulty:'High'})
  quest('patrol','Guild patrol',sprite('guild'),'Couriers’ Guild',
    'Sign before hunting. All realms count toward the total, so you can also complete Orra’s patrol on the same journey.',
    {Quota:'4, 5, 6 or 7 by realm',Reward:'30, 38, 46 or 54 crowns and 24 Combat XP',Limit:'One payment per realm a day'})
  quest('kitchen','Kitchen order',sprite('bakery'),'Honeyloaf',
    'Supply the kitchen with two glowshrooms and one sunleaf for the day’s soup. Set them aside before using your tonic recipe.',
    {Reward:'14 crowns and 12 Cooking XP',Limit:'Once per realm a day'})
  quest('reading','The reading prize',sprite('library'),'The Reading Room',
    'Ask the librarian for today’s riddle. Try again after a clue if the answer escapes you. Another realm may have a different question.',
    {Reward:'1 aether and 10 Crafting XP',Limit:'Once per realm a day'})
  quest('neighbors','Household requests',sprite('house'),'Residential streets',
    'Visit each family with the supplies they need. The same building may look familiar, but every address keeps a separate record of your visit.',
    {Reward:'20 crowns, 1 tonic and 12 Herbalism XP',Limit:'Once per address'})
}

export function worldPages(){
  const pages=[]
  const add=(id,name,category,art,source,description,stats,spoiler)=>{
    const page={id,name,category,art,source,description,stats}
    if(spoiler)page.spoiler=spoiler
    pages.push(page)
  }
  for(const populate of [creatures,people,buildingsAndFacilities,geography,gathering,skillsAndMoves,ships,quests])populate(add)
  return pages
}

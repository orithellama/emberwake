import {islandTowns} from './island-towns.js'
import {planetBounds} from './planet-bounds.js'
import {rares} from './scarcity.js'
import {refinement} from './refining.js'
import {townPlans} from './homestead.js'
import {charters,plotStages} from './charters.js'
import {disciplines,tempo,wandPower} from './disciplines.js'
import {nextXP,skillThreshold} from './progression.js'
import { worlds } from './lore.js'
import {campaign,engineStep,placeName} from './kingdoms.js'
import { trophies } from './bosses.js'
import { guardianStats } from './boss-roster.js'
import {guardianTactics} from './boss-guide.js'
import { areaName, monsterHP, borderSeats } from './world.js'
import {cityOrder} from './cultures.js'
import { titles } from './districts.js'
import { shipNames, shipModels, hullBonusText } from './flight.js'
import { currencyNames } from './currency.js'
import { stations } from './orbit.js'
import { upgradePaths } from './upgrades.js'
import { items, recipes, skills } from './game.js'
import { nightRules, hunterStats } from './night.js'
import { crawlerAttack, nightDemonAttack, hellBeastAttack, moves } from './enemies.js'
import { bloomEnemies } from './bloomreach-enemies.js'
import { frontierPacks, seams, cavePacks } from './frontier-ecology.js'
import {bestiary,ranges} from './wildlife.js'
import {raw} from './harvests.js'
import {fishGuide} from './fish-species.js'
import {raiders} from './raider-roster.js'
import {champions,ranks} from './lairs.js'
import {huntDelay} from './respawn.js'
import {harvestMinutes,harvestRange} from './regrowth.js'
import { surveys } from './starfields.js'
import {raidQuests} from './encounter-sites.js'

const sprite=(kind,v=0,r=0)=>['entity',kind,v,r]
const icon=name=>['icon',name]
const mine=r=>areaName({inside:'deep5',r}).split('  ·  ')[0]
const regions=worlds.map(w=>w.name).join(' / ')
const clock=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
const huntingHours=clock(nightRules.hunt)+'–'+clock(nightRules.dawn)

function surveyWildlife(add){
  const plunder={
    bandit:['Bandit camps','Heartwood, star ore or tonic','Amberheart resin'],
    pirate:['Pirate villages and islands','Star ore, mana potion or aether','Starheart'],
    skeleton:['Graveyards and islands','Star ore, aether or mana potion','Eclipse pearl'],
    zombie:['Graveyards','Glowshroom, sunleaf or tonic','Eclipse pearl'],
    wolfZombie:['Graveyards and islands','Sunleaf, aether or tonic'],
    dragonZombie:['Islands','Aether, mana potion or tonic','Eclipse pearl']
  }
  for(const [i,e] of Object.values(raiders).entries()){
    const [site,loot,prize]=plunder[e.family]
    const stats={Rank:e.rank,'Base HP':e.hp,Attack:e.attack,'Base hit':e.damage,
      Range:e.range+' px',Warning:e.delay+' s',Recovery:e.rest+' s',Spoils:loot,Respawn:'5 minutes',
      Scaling:'48 HP per realm after Bloomreach, plus 76 HP on survey planets.'}
    if(e.rank>=3&&prize)stats['As site leader']='Two supplies, '+e.rank*4+' extra crowns and a 1 in 6 chance of '+prize+'.'
    if(e.followUp)stats['Next warning']=e.followUp+' s'
    if(e.brace)stats.Guard=Math.round(e.brace*100)+'% physical reduction while winding up'
    add('creature-'+e.id,e.name,'Creatures',sprite('raider',i),site+' · Check the local quests on each planet.',
      e.hint+(e.bolt&&!e.flies?' Trees and rocks can block the volley.':'')+
      ' Site leaders rally the pack below 65% health. Other pack members drop an extra supply on one kill in three.',stats)
  }
  const tactics={
    tuskboar:'Let it line up the horns. Step sideways near a rock or tree. If the charge hits cover, you have a moment to strike.',
    reedstalker:'Wait for the ring to settle and leave the landing zone. The leap only hurts when it touches down.',
    sporecap:'Back away from the cap before it opens. Every other burst also blooms to the left and right.',
    mossguard:'Leave the marked ground before the slam. On alternate attacks, a smaller circle on either side punishes a short sidestep.',
    demon:'Sidestep the rush and keep moving. After a clean charge it sends out a second shock from its new position.',
    duskwing:'Dodge the first ray, then change direction. The second volley splits into three rays aimed at your new position.',
    thornling:'Watch for the dotted firing lanes. Stand between the outer darts and close in while it reloads.',
    wraith:'This floating creature slips past cover. Keep your distance so you have room to weave between its bolts.'
  }
  for(const [i,e] of cavePacks.entries()){
    const home=i<4?worlds[i].name:surveys[i-4].type
    const advice=e.radial?'The bolts spread in a full circle. Back away to open up a gap, then slip between them.':tactics[e.kind]
    add('creature-cavern-'+i,e.name,'Creatures',sprite('cavern',i),home+' · Sealed vault and deep expeditions',advice,
      {'Base HP':e.hp,Hit:e.damage,Attack:e.attack,Range:e.range+' px',Warning:e.delay+' s',Recovery:e.rest+' s'})
  }
  for(const [i,pack] of frontierPacks.entries()){
    const spec=surveys[i],seam=seams[i]
    if(seam){
      const id='raw'+(i+4)+'ore',plan=refinement(id)
      add('node-seam-'+i,seam.name,'Gathering',sprite('seam',i),spec.type+' · Look for bright seams among the rocks.',
        'Strike four times with your pick. You can return to finish an exposed seam later. To make forge stock, select the ore in Backpack → Refine → Refine one.',
        {'Base yield':seam.yield+' '+seam.mineral,'Pick strikes':4,'Refine one':'1 '+plan.name,
          ...(plan.cargo?{'Cargo when refined':plan.chance+'% · '+plan.cargo.name}:{}),Refill:harvestMinutes('ore',id)+' min'})
    }
    for(const [j,e] of pack.entries()){
      const stats={'Base HP':e.hp,Hit:e.damage,Attack:e.attack,Range:e.range+' px',Warning:e.delay+' s',Recovery:e.rest+' s'}
      if(e.radius)stats.Radius=e.radius+' px'
      if(e.aftershock)stats.Aftershock=e.aftershock+' px'
      if(e.bolt){
        stats.Volley=e.wideFan?'3 or 5 bolts':e.followSpread?'1 then 3 bolts':e.spread?'3 bolts':'1 bolt'
        stats.Speed=Math.round(e.bolt*spec.gravity**.2)+' px/s'
      }
      if(e.followUp)stats['Second warning']=e.followUp+' s'
      if(e.element)stats.Element=e.element
      const hint=e.faction?'Trades fire with the '+pack[1-j].name+'. Sneak around the firing lines. A stray shot can hit you, and a kill by the other side earns you no loot.':tactics[e.kind]
      add('creature-survey-'+i+'-'+j,e.name,'Creatures',sprite('native',i,j),spec.type+' · Wilderness and caves',hint,stats)
    }
  }
}

function creatures(add){
  for(const [r,entries] of champions.entries())for(const [i,e] of entries.entries()){
    add('creature-'+e.id,e.name,'Creatures',sprite('lair',i,r),worlds[r].name+' · '+e.home,e.hint,
      {Difficulty:'Lair guardian',HP:e.hp,Hit:e.damage+2*r,Attack:e.attack,Range:e.range+' px',
        Warning:e.delay+' s','Second warning':e.followUp+' s',Recovery:e.rest+' s',Respawn:'None'})
  }
  for(const [r,pack] of bestiary.entries())for(const [i,e] of pack.entries()){
    const stats={Difficulty:e.hp>=250?'Elite':'High','Base HP':e.hp,Hit:e.damage,Attack:e.attack,
      Range:e.range+' px',Warning:e.delay+' s',Recovery:e.rest+' s',Scaling:'+'+(r*100)+' HP for this world, +9 every four regions (max +72), +45 per expedition floor'}
    if(e.biome)stats.Scaling='+64 HP in the field, +16 every four regions (max +112)'
    if(e.shore){
      stats.Difficulty='Shore hunter'
      stats.Scaling='+20 HP every four regions from landing (max +600)'
      stats.Drop=e.shape==='crab'?(raw[e.drop]?.name||items[e.drop]):fishGuide[Number(e.drop.slice(5))][0]
      stats.Respawn=huntDelay/60+' minutes'
      if(e.brace)stats.Guard=Math.round(e.brace*100)+'% physical reduction during windup'
    }else if(e.shape==='roamer'){
      stats.Habitat='Open ground gives more sight. Forest hunters close faster.'
      const floor=e.tier<2?null:ranks[e.tier-2]
      const palette=r<4?r:surveys[r-4].palette
      stats.Difficulty=['Scout','Hunter','Veteran I','Veteran II–IV'][e.tier]
      stats.HP=e.hp+(floor?.hp||0)
      stats['First encounter hit']=e.damage+(floor?.damage||0)+palette*2
      stats.Scaling=e.tier===3?'1,550 HP from 18 regions, 2,125 from 26.':'Fixed within this belt'
      if(e.brace)stats.Guard=Math.round(e.brace*100)+'% physical reduction during windup'
    }else stats['Outer wilderness']='+18 HP every four regions from 28 (max +360), in addition to veteran ranks'
    if(e.radius)stats.Radius=e.radius+' px'
    if(e.aftershock)stats.Aftershock=e.aftershock+' px'
    if(e.followUp)stats['Second warning']=e.followUp+' s'
    if(e.flanks)stats['Side bursts']=e.cross?'4 per cast':'2 on even attacks'
    if(e.bolt){
      stats.Projectiles=e.radial?e.radial+' in a ring':e.wideFan?'3 or 5 darts':e.spread?'3 darts':'1 dart'
      if(e.followUp)stats.Projectiles+=' then '+(e.radial||(e.followSpread?3:1))
      stats['Base speed']=e.bolt+' px/s'
    }
    if(e.element)stats.Weakness={frost:'Spark',fire:'Frost',spark:'Fire'}[e.element]
    add('creature-'+e.id,e.name,'Creatures',sprite('wild',i,r),(r<4?worlds[r].name:surveys[r-4].type)+' · '+ranges(r,e),e.hint,stats)
  }
  // Base values are before equipment, realm and depth adjustments.
  const species=[
    ['slime','Slime','Low','Harbor and open country',
      'Slimes compress before leaping. Back away during the crouch and hit them where they land. Harbor slimes only notice you within 56 pixels.'],
    ['bat','Bat','Moderate','Wilds, caves and underground expeditions',
      'A bat can swoop over a tree. Sidestep the dive, then turn around. A second pink line warns you when it banks for another pass.'],
    ['demon','Demon','High','Caves and expeditions in every realm. Outdoors from Cinderdeep onward.',
      'Sidestep the charge, then leave the circle around the demon before the ground ruptures. A tree or wall stops the charge and cancels the blast. Ordinary demons can charge straight through firelight.'],
    ['wraith','Wraith','High','Caves, expeditions and wilds outside Cinderdeep',
      'A wraith circles between volleys. Stay back so you can slip between its three purple rays, or roll across them as they pass.'],
  ]
  const health=kind=>worlds.map((_,r)=>monsterHP(kind,r)).join(' / ')
  add('creature-cow','Pasture cow','Creatures',sprite('cow'),'Bloomreach · East Pasture (1, 0), one region east of the landing',
    'Attack with Space, then pick up the hide with E or tap it. Tan the hide with one Sunleaf at the Guild workshop to make ranged armor. Cattle do not count as ordinary enemies for guild hunting tasks.',
    {HP:String(monsterHP('cow',0)),Drop:'1 cowhide',Experience:'8 Hunting XP · 6 Combat XP',Respawn:'5 minutes of active play'})
  for(const [kind,name,difficulty,source,text] of species){
    const e=moves[kind]
    const stats={Difficulty:difficulty,HP:health(kind),Realms:regions,
      Attack:e.attack,Range:e.range+' px',Warning:e.delay+' s',Recovery:e.rest+' s',
      Contact:e.contact||0,Hit:e.damage,Reward:'18 Combat XP and 2 crowns'}
    if(e.bolt)stats.Projectiles='3 bolts · '+e.bolt+' px/s · '+e.reach+' px'
    if(e.followUp)stats['Second warning']=e.followUp+' s'
    if(e.aftershock)stats['Blast radius']=e.aftershock+' px'
    add('creature-'+kind,name,'Creatures',sprite(kind),source,text,stats)
  }
  for(const [kind,e] of Object.entries(bloomEnemies)){
    const extra={}
    if(e.radius)extra.Radius=e.radius+' px'
    if(e.flanks)extra['Side bursts']='2 × '+e.flanks.radius+' px radius on even attacks'
    if(e.bolt)extra.Projectiles=(e.wideFan?'3 or 5':e.followSpread?'1 then 3':'1')+' darts · '+e.bolt+' px/s · '+e.reach+' px'
    if(e.followUp)extra['Second warning']=e.followUp+' s'
    if(e.element)extra.Weakness={frost:'Spark',fire:'Frost',spark:'Fire'}[e.element]
    add('creature-'+kind,e.name,'Creatures',sprite(kind),'Bloomreach · '+e.habitat,e.hint,{
      Difficulty:kind==='mossguard'?'Elite':e.damage>=15?'High':'Moderate',
      HP:String(e.hp),Realms:worlds[0].name,Attack:e.attack,Range:e.range+' px',
      Warning:e.delay+' s',Recovery:e.rest+' s',Contact:0,Hit:e.damage,...extra,Reward:'18 Combat XP and 2 crowns'})
  }
  const hunt='Exposed wilderness in every realm · '+huntingHours
  const nightStats=p=>({
    HP:worlds.map((_,r)=>hunterStats(p,r).hp).join(' / '),Realms:regions,
    Scaling:'Per courier level above 1 at spawn · +'+p.levelHP+' HP and +'+p.levelHit+' damage, rounded',
    Attack:p.attack,Range:p.range+' px',Warning:(p.windup??p.delay)+' s',Contact:0,Hit:p.damage,
    ...(p.mark?{'Follow-up':p.mark,'Second warning':p.followUp+' s','Blast radius':p.aftershock+' px',Recovery:p.rest+' s'}:{})
  })
  add('creature-night-demon','Night demon','Creatures',sprite('demon',3,3),hunt,
    'Sidestep the marked lane. When the demon lands, it marks your new position for a blast. Walk out of the ring and counter while it recovers. Cover stops the charge and cancels the blast. A fire or generator within '+nightRules.shelter+' pixels dispels the pack. Every fourth night the blood moon calls up to five faster hunters with 16 extra HP.',
    {Difficulty:'High',...nightStats(nightDemonAttack),
      Dusk:clock(nightRules.dusk),Hunt:huntingHours,Sunrise:clock(nightRules.sunrise),
      'First hunter':nightRules.grace+' seconds of exposure',Interval:nightRules.interval+' seconds',Limit:nightRules.limit,
      Drops:'Mana potion and Pyrestone · 1 in 8 each'}).related=['creature-hell-beast','creature-night-crawler','guide-shelter']
  const slam=crawlerAttack
  add('creature-night-crawler','Night crawler','Creatures',sprite('crawler'),hunt,
    'The third hunter is a crawler, or the second during a blood moon. Only one hunts at a time. Its slam marks your position and strikes once. Step outside the circle or face the crawler and parry just before impact. Watch for the next warning because the pause changes after each strike. Campfire shelter and dawn dispel it.',
    {Difficulty:'Elite',...nightStats(slam),Radius:slam.radius+' px',
      Recovery:slam.minRest+'–'+slam.maxRest+' s, random',
      Reward:'65 Combat XP, 25 Hunting XP and 2 crowns',
      Legendary:'1 in 1,000 per kill · Fire of the Night Sword, Staff, Gun or Bow'})
  add('creature-hell-beast','Hell Beast','Creatures',sprite('hellBeast'),hunt,
    'A horned beast with a burning heart can replace a night demon. Sidestep its charge, then leave the center ring through a gap between the four smaller circles. Below half health it marks another cross at your new position. Wait for the second blast before attacking. A perfect parry interrupts the sequence.',
    {Difficulty:'Rare',...nightStats(hellBeastAttack),
      Chance:'1 in '+nightRules.hellBeastOdds.toLocaleString('en-US')+' per ordinary night demon spawn',
      'Outer rings':'4 × '+hellBeastAttack.flanks.radius+' px radius',
      Drops:'3 Pyrestone, 1 mana potion and 1 Eclipse pearl',
      Infernal:'Staff of Hell and Hellgun · independent 1 in 1,000 chance each'})
    .related=['gear-7296','gear-7297','creature-night-demon','guide-shelter']
  add('creature-danger','Wilderness difficulty','Creatures',icon('skull'),'Open country and the buried roads',
    'Use M → Train to compare the four veteran ranks and pin a hunting ground. A startled monster alerts others within 68 pixels. Pursuers can follow you into town. An attack targets the position you occupied when its warning began.',
    {'Wild HP':'+3 per four zones from landing, up to +15','Depth HP':'+5 per floor for regular monsters','Damage':'+2 per realm after Bloomreach, plus 1 per two floors',
      'Veteran ranks':ranks.map(rank=>rank.distance).join(', ')+' regions from landing',
      'Veteran HP':ranks.map(rank=>'+'+rank.hp).join(', '),'Veteran hit':ranks.map(rank=>'+'+rank.damage).join(', '),
      Respawn:huntDelay/60+' active minutes for ordinary hunting packs. Step away from their spawn.',
      'Hit protection':'1.05 s','Starplate':'30% less incoming damage'})
  worlds.forEach((world,r)=>{
    const t=trophies[r]
    for(const sentinel of [false,true]){
      const boss=guardianStats(r,undefined,sentinel)
      const location=sentinel?mine(r)+' · B5':'The Sealed Vault'
      const strategy=sentinel?'Clear the final expedition floor to claim its cache.':'Follow the story in the quest book to wake this guardian.'
      const bonus=r*2+(sentinel?2:0)
      const stats={Difficulty:sentinel?'Elite sentinel':'Realm guardian',HP:boss.hp,...guardianTactics(boss),
        Attack:boss.moves.join(' → '),Contact:0,Blast:boss.damage+bonus,Warning:'1.15 s, then 1.05 s in phase II and 0.92 s in phase III',
        Interval:'3.75 s, then 2.9 s below 68% HP and 2.25 s below 33% HP',
        Loot:'An Eclipse pearl, three units of forging material and one Rare or better gear drop.',
        Reward:Math.floor(boss.hp/25)+' crowns, 180 Hunting XP and '+Math.round(boss.hp/10)+' Combat XP. '+(sentinel?'The vault cache pays separately.':'First victory also earns '+world.sigil+', three aether and '+t.name+'.')}
      if(!sentinel)stats.Power=t.power
      const page=add((sentinel?'sentinel-':'guardian-')+r,boss.name,'Creatures',sprite(sentinel?'sentinel':'guardian',r,r),world.name+' · '+location,
        strategy+' '+boss.cue,stats)
      page.related=['planet-'+r,'adventure-guard','guide-reactions','guide-dungeons','treasure-scroll-escape','guide-elites']
    }
  })
}

function people(add){
  const resident=(id,name,art,location,detail,stats)=>add('person-'+id,name,'People',art,location,detail,stats)
  resident('fair','Festival council',icon('crown'),'Realm → Reports · Pin the host town',
    'A village and the capital take turns hosting a three-day festival. Bring three of the requested local resource to the host outdoors. Open Reports again to choose a feast or a night watch. A later pledge replaces the old one. Residents gather from 14:00 to 17:00 on the last day unless a raid or bad weather sends them home.',
    {Calendar:'Sowing → High sun → Harvest → Long night',Supplies:'Flower → Ore → Mushroom → Aether',Feast:'5 standing, 12 food and 3 extra food every three hours',Watch:'3 standing, 10 repairs and 10 less road raid damage',Benefits:'Friendly settlements for three days',Reward:'30 Diplomacy XP per pledge'})
  resident('hamper','Seasonal merchant',sprite('villager',1),'Realm → Reports · Pin the moving merchant caravan',
    'Catch the wagon on foot and choose Hamper at the shop. The merchant and contents change once every three days on each planet. Blockades suspend the coach. You can still take the separate Caravan contract after shopping.',
    {Cost:'18 crowns',Limit:'One hamper per season per planet',Sowing:'2 health potions','High sun':'3 aether',Harvest:'2 mana potions','Long night':'1 health potion and 1 mana potion'})
  const workers=[
    ['Glassblower','Elm or Wren','Campfires and markets','Watch for sparks at the furnace. Ask about storing spare gear or turning a fresh catch into a meal.'],
    ['Ferryman','Luma or Reed','Ships and markets','The last load of the day is usually fruit. Ask which rod makes a lost catch easier to recover.'],
    ['Gardener','Jun or Sorrel','Flowers, bushes and trees','Follow the gardener to a patch of sunleaf. Ask about herbs and gathering plants.'],
    ['Trail guard','Hedda or Finch','Shrines, towers and signs','The patrol remembers the road even in fog. Ask how to read a guardian’s warnings or open the next stair.'],
    ['Tinkerer','Ori or Puck','Markets, ships and houses','The tinkerer knows Moth by her uneven landing. Ask about engravings and where to find forge materials.'],
    ['Cartographer','Ivo or Dot','Towers, signs and shrines','A pencil line means the river might move. Ask about chart markers or how to fill out the fieldbook.'],
    ['Bellsmith','Bram or Aster','Towers, fires and ore deposits','A bellsmith listens for mail through the anvil. Ask about monster drops and campfire checkpoints.'],
  ]
  workers.forEach(([trade,names,sites,detail],i)=>resident(trade.toLowerCase().replaceAll(' ','-'),trade,sprite('villager',i%4),sites,detail,{Residents:names,Activity:'Walking routes and local conversation'}))
  resident('nell','Nell',sprite('letter'),'Village letters and the fieldbook',
    'Your sister flew after Lowbell seven years ago. Her scarf, the bell and a trail of letters are your best clues to what happened.',{Letters:worlds.length,'Fieldbook fragments':8})
  resident('angel','Keeper of the gate',sprite('angel'),'Landing sites and town squares',
    'A winged keeper recalls the last time Nell came through each realm. Talk to the keeper for local history and check J → Story for your next destination.',{Service:'Local story and hints'})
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
  ['guild','Guild captain','Sign a patrol before hunting. Return after the required kills to claim the daily bounty.','30–54 crowns and 24 Combat XP'],
  ['house','Householder','Knock at each door to hear a different request. The address identifies the family you helped.','20 crowns, a tonic and 12 Herbalism XP per address'],
  ['tower','Lookout scout','Ask the scout to mark a village, capital, cave or vault on the map. Follow the pointer when you step outside.','Free chart pin'],
  ['bank','Bank teller','Look for a gold coin on the local map and the BANK sign along the southern street. Enter Crown Bank and talk to the teller or tap either wall vault. You can deposit and withdraw items only inside a branch.','One shared vault across all realms'],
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
    ['market','General store','market','Town stalls, fairs and caravans','Use Sell to trade any carried stack, including spare weapons. Unequip a worn piece first. Compare offers at specialist shops. Choose Negotiate to ask for a better price. Each trader’s purse and specialist stock refresh at midnight.','Crowns'],
    ['starwire','Starwire Exchange','market','Realm → Starwire','Place a buy or sell order in a settlement. Local traders check offers every three game hours. Collect here within the same world to receive goods, proceeds and refunds. Unfilled offers expire after one game day.','Six orders per world · Crowns'],
    ['settlements','Village ledger','house','Realm → Local villages','Learn the history of the local kingdom. Check each settlement’s food, trade needs and walls. Protect the villagers from bandits or raid an outlying hamlet.','Local currency and standing'],
    ['palace','Royal palace','palace','North side of the capital','The king holds court at the end of the north road. Look left for the archive and right for Captain Ives.','The Black Post'],
    ['archive','Royal archive','relay','Left of the palace','Bring the captain’s key. Mix a solvent over the ledger to reveal the accounts hidden under its ink.','2 glowshrooms and 1 sunleaf'],
    ['shuttle','Lunar shuttle','shuttle','East of the capital square','Take the public shuttle to Vesper after repairing your ship. A return flight leaves from the southern platform.','Warp drive repaired'],
    ['relay','Signal relay','relay','Vesper · Northeast of the plaza','After speaking to Oona, inspect the brass plate and play its three porcelain keys in order. Lit keys stay lit between visits.','3 signals'],
    ['still','Vacuum still','relay','Vesper · Northwest of the plaza','Draw a vial of Dark Matter from the still. Each realm has its own collection day.','1 Dark Matter per day'],
    ['spire','Vesper skyline','spire','Edges of the lunar plaza','Read the transmission reflected in the windows. The towers surround the still, relay and dock.','6 viewing points'],
    ['exchange','Lunar exchange','shrine','Vesper · Southeast plaza','Compare exchange rates, order forge stock or sign up for better prices. Your ship also has an exchange.','Regional currencies and Dark Matter'],
    ['fire','Campfire','fire','Settlements, landing sites and expedition floors 2 and 4','Stand within '+nightRules.shelter+' pixels to dispel night demons, crawlers and Hell Beasts. Ordinary monsters still attack. Rest for two hours to restore health, stamina and mana and set your checkpoint. Bring a fresh fish to cook.','2 heartwood · Firelight reaches up to '+nightRules.campGlow+' pixels'],
    ['waystone','Waystone','shrine','Town squares and wilderness shrines','Light a stone to set the landing point for its region. From safe ground outdoors, teleport only to lit stones or Recall to your parked ship. Both share a 24 real minute recharge. Find paid caravans, sailing links and Agility shortcuts in Map → Places → Routes.','28 XP on discovery'],
    ['seal','Survey shrine seal','shrine','Survey planets · Caves and vaults','On a survey planet, find the local survey log in the village. Solve the cave shrine first and then the vault shrine to wake the local guardian. A wrong answer reveals a hint.','25 XP per seal'],
    ['chest','Treasure chest','chest','Wilderness, dungeons and landing sites','Inspect a chest to collect supplies and gear. A ship scanner improves each future haul. The three story chests in each realm also hold keepsakes.','7 crowns, 1 tonic, 1 aether and 12 XP before bonuses'],
    ['homestead','Homestead','house','Open, dry wilderness','Reach Construction 15 and use My settlement → Pin land to find wilderness at least 4,500 world pixels from town centers. Press U there to buy a deed for 500 crowns and name your settlement. A house sets a return point and waystone. Each of the eleven plots supports two hires, up to twenty villagers.','6 local timber, 2 local ore and 10 crowns'],
    ['garden','Homestead garden','garden','Home plot after building a well','Return to your settlement to gather produce. Each plot accrues one harvest every three minutes of active play and stores up to four.','2 sunleaf and 2 glowshrooms per harvest'],
  ]
  for(const [kind,plan] of Object.entries(townPlans)){
    const [timber,ore,crowns]=plan.cost
    const requires=kind==='house'?'Dry wilderness':townPlans[plan.needs||'house'].name
    const yieldText=Object.entries(plan.yield||{}).map(([k,n])=>n+' '+({coin:n===1?'crown':'crowns',flower:n===1?'local flower':'local flowers',shroom:n===1?'local mushroom':'local mushrooms',ore:'local ore',potion:n===1?'tonic':'tonics',crystal:'aether'})[k]).join(' · ')
    add('town-plot-'+kind,plan.name+' · Town plot','Places',sprite(kind),'Build mode → Settlement · Requires '+requires,
      plan.help+(yieldText?' Collect up to four deliveries in My settlement → Ledger.':''),
      {Campaign:plotStages[kind]===1?'Land deed':charters[plotStages[kind]].name+' charter',Timber:timber,Ore:ore,Crowns:crowns,...(yieldText?{'Every 3 minutes':yieldText}:{})})
  }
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
  add('place-buried-record','Buried record','Places',sprite('echo'),'Caves, sealed vaults and expedition floors',
    'Follow a lower side passage to a floating gem. Read it to uncover local history and collect a trade good. A red ring around a crack warns of an eruption. Use solid walls for cover from projectiles.',
    {Reward:'One local export, two per deep floor',Limit:'Once per record'})
  add('place-dive','Sunken districts','Places',sprite('submerged',3),'Coral Sea and Night Reef · Dark blue water',
    'In orbit, fit a submarine under Ship → Kit. It includes a diving suit. Launch the skiff from shore and dive in deep blue water. Recover a seal from the flooded archive in your suit and a crystal from the seam in your sub. Take both to the city.',
    {Chart:'M · Pause and choose a site',Hatch:'Q · Leave or board at the hull',
      Seam:'Drill for 1 local ore. It refills after '+harvestMinutes('ore','raw4ore')+' minutes of play in Coral Sea or '+harvestMinutes('ore','raw18ore')+' in Night Reef. City progress stays saved.',
      Air:'Visit an oxygen garden',Reward:'26 crowns, 1 aether and 28 Engineering XP'}).related=['guide-ocean','space-kit','place-submerged-vault']
  add('place-submerged-vault','Sunken vault','Places',sprite('submerged',0),'Coral Sea and Night Reef · Wrecks',
    'Leave the submarine and enter the wreck in your suit. Read the chart, swim to the hidden vault and use sonar nearby. Open it before surfacing. The chart stays with you between dives.',
    {Sonar:'Space · Stun predators or reveal the vault',Reward:'14 crowns, 1 aether and 28 Archaeology XP'}).related=['guide-ocean','place-dive']
  add('place-turtle','Turtle nursery','Places',sprite('submerged',1),'Coral Sea · Turtle rescue',
    'Cut the net in your diving suit. Swim slowly to the nursery and wait for the hatchling before releasing it. Stay in the water until the escort is complete.',
    {Reward:'1 reef pearl',Skill:'24 Fishing XP'}).related=['guide-ocean','space-survey-0','space-cargo-reefpearl']
  add('place-beacon','Dark lighthouse','Places',sprite('submerged',2),'Night Reef · Tidal dynamo',
    'Locate the lighthouse on the dive chart before taking a charge from the tidal dynamo. Carry the light to the tower. If the lamp goes out, return to the dynamo for a fresh charge.',
    {Timer:'14 seconds',Reward:'1 abyss pearl',Skill:'24 Engineering XP'}).related=['guide-ocean','space-survey-14','space-cargo-abysspearl']
  const place=(id,name,kind,where,text,stats,r=0)=>add('place-'+id,name,'Places',sprite(kind,r,r),where,text,stats)
  place('charter','Charter cities','city','Map → Places → Routes',
    'Some old relay sites now have a council, regional guard and local trade. Talk to a guard to learn the ruler, law and daily request. Bring relief supplies and ask for directions to a landmark. Shortages and occupation can change your plans.',
    {Travel:'Caravan, Agility or Sailing',Construction:'Build at least 4,500 pixels from cities and outside boss lairs. Check town news for any moved home',Trade:'Check local duties before buying'})
  const chart=planetBounds(413,0)
  place('planet-chart','Seas and islands','compass','Map → Planet',
    'Select Planet to see the whole coast and the island directory. Pin a destination to find its bearing. Step into the outer sea to launch your skiff, or buy a ticket under Places → Routes at a harbor. Fly over the water once your ship is repaired.',
    {Bloomreach:chart.size.toLocaleString('en-US')+' × '+chart.size.toLocaleString('en-US')+' pixels',
      Islands:'12 named destinations on each planet, plus one-way Gullwake on Bloomreach',Ticket:'Sailing 12 and a fare in crowns',Fishing:'Use the skiff menu in open water',Edge:'Turn back at the chart edge or enter orbit in your ship'})
  const requests={goblin:'Defeat two shore crabs and bring two local ore.',elf:'Forage four wild plants.',troll:'Defeat three shore hunters.',tidekin:'Land two fish.'}
  for(const p of chart.islands.filter(p=>p.folk)){
    const town=islandTowns[p.folk]
    place('port-'+p.folk,p.name,town.store,'Bloomreach · '+p.people,
      town.story+' Speak to a resident and take the port job. '+requests[p.folk]+' Check Field jobs and return to a resident to collect your reward. Each sister city on another planet keeps its own job.',
      {Coordinates:p.i+', '+(-p.j),Ruler:town.ruler,Watch:town.army,Faith:town.faith,Trade:town.shop,Custom:town.custom},0)
  }
  place('harbor','Landing site','ship','Center of each chart',
    'Moth starts northwest of the crossing. Look northeast for the keepsake chest and south for the inn and bakery. After landing elsewhere, use the Ship marker on your map to find your berth.',{Coordinates:'0, 0',Waystone:'Already lit'})
  worlds.forEach((world,r)=>{
    const gate=areaName({type:'haven',r})
    place('haven-'+r,gate,'gate',world.name+' · One zone north of landing',
      'Follow the road through the gate for your first forge, library and guild. Light the plaza waystone before heading into the wilds.',
      {Facilities:'Inn, bakery, forge, library and guild'},r)
    const order=cityOrder({r,type:'city'})
    for(const [n,seat] of borderSeats(413,r).entries()){
      const local=cityOrder({...seat,r})
      place('border-'+r+'-'+n,seat.name,seat.type==='borough'?'guild':'chapel',world.name+' · '+seat.biome,
        'On the official map, look for '+seat.name+' at '+seat.i+', '+(-seat.j)+'. Talk to a guard about the local faith. Open the map and choose Train → Works to check building projects.',
        {Army:local.army,Faith:local.faith,Custom:local.custom},r)
    }
    place('capital-'+r,world.town,'palace',world.name+' · Capital',
      'From the fountain walk north for an audience with King Orren. The shuttle on the east side carries passengers to Vesper.',
      {Districts:'Northgate, Merchant Row, Bell Quarter, Hearth Ward, Garrison and Abbey',Waystone:'Plaza',Army:order.army,Faith:order.faith},r)
    place('village-'+r,world.village,'house',world.name+' · Story village',
      'Look beside a house off the main road for a letter from Nell. Open J → Letters to read it again. A neighbor also needs your help.',
      {Letter:world.letter.title,Contract:['Pip','Orra','Kit','Rue'][r],Nearby:'West Orchard and East Farmlands'},r)
    place('expedition-'+r,mine(r),'dungeon',world.name+' · Quarries and ruins',
      'Descend five floors, clearing the monsters on each landing. Check the sides for a chest on every level. Look for an extra cache behind the sentinel.',
      {Sentinel:mine(r)+' Sentinel',Campfires:'B2 and B4',Cache:'60 bonus crowns and 135 Combat XP'},r)
  })
  const districts=[
    ['garrison','Garrison','tower','Northwest of the capital','The army patrols from the twin towers. Visit the forge before leaving for a hunt.'],
    ['abbey','Abbey','chapel','Northeast of the capital','Look for the chapel and library. Local guards can tell you about the customs of their faith.'],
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
  for(const [id,name,kind,source,text] of districts)place(id,name,kind,source,text,{Travel:'Follow the road or the town marker',Shelter:'Safe streets'})
  for(const [id,name,kind,text,skill,loot] of discoveries){
    const label=skills[skill]||'Fishing'
    place(id,name,kind,'Wilderness encounter',text+' Solve the puzzle or use your training to earn another 10 crowns.',
      {Shortcut:label+' level 2',Reward:loot,Experience:'16 '+label+' XP',Fieldbook:'One stamp per type'})
  }
  place('cave','Crystal Hollow','cave','Caves in the four realms',
    'The arch opens into Echo Cavern. Look along the west wall for the keepsake chest. Touch the shrine to check your current chapter.',{Interior:'Echo Cavern'})
  place('dungeon','Warden’s Gate','dungeon','Vaults in the four realms',
    'Follow J → Story until the chapter bearing the guardian’s name. Enter the vault to face it and look for the chest on the east side. Return for rematches through J → Dungeons.',{Interior:'The Sealed Vault'})
  place('ruins','Ruins','dungeon','Wild country',
    'The broken gate hides a five-floor expedition. The stairs ahead unlock when the last enemy on the floor falls.',{Depth:'B1 to B5',Surface:'Campfire'})
  place('quarry','Quarry','cave','Wild country',
    'Look through a quarry for local ore before exploring the mine. A second ore seam runs along each underground floor.',{Depth:'B1 to B5',Surface:'Campfire'})
  for(const [kind,name,art,goods,hint] of [
    ['forest','Forest','tree','Trees, glowshrooms and fallen logs','The densest tree cover provides a barrier against charging demons.'],
    ['meadow','Meadow','flower','Sunleaf, trees, mushrooms and ore','An easy place to gather tonic ingredients and fuel for the next camp.'],
    ['highlands','Highlands','peak','Ore, flowers and trees','Look for ore among the rocky peaks. Bring your own mushrooms.'],
    ['wetlands','Wetlands','shroom','Glowshrooms, bushes and logs','Gather glowing caps between pools, then step into the water to fish.'],
    ['coast','Coast','log','Logs, ore, flowers and bushes','Pick up driftwood for a fire before cooking your catch.'],
    ['tundra','Tundra','tree','Trees, mushrooms, ore and sunleaf','Snow covers the ground, but there is still a full range of gathering work.'],
    ['desert','Desert','cactus','Cacti, ore and bushes','Pick dewpears in Bloomreach and frostaloe in Cinderdeep to ease thirst. Bring timber and mushrooms. Desert wrecks are the only local source of loose logs.'],
    ['badlands','Badlands','rock','Ore, cacti and glowshrooms','Ore is plentiful among the peaks. Stock up on wood before leaving town.'],
  ])place(kind,name,art,'Wilderness biome',hint,{Gathering:goods,Building:'Homestead on a dry, clear plot'})
}

function gathering(add){
  const nodes=[
    ['tree','Tree','wood','1 piece of the named wood','Forest, landing sites and rural streets','Chop four or five times to bring the tree down. Your cuts persist if you step away.'],
    ['log','Fallen log','wood','1 piece of the named wood','Forest, coasts and wrecks','Pick up loose timber in one action. Two logs are enough for a campfire.'],
    ['ore','Ore deposit','ore','1 piece of the named ore','Quarries, caves, Vesper and highlands','Use the pickaxe on a bright vein. Three strikes break a Star ore vein. Select the ore in Backpack → Refine to turn it into forge stock.'],
    ['shroom','Glowshroom patch','gather','1 glowshroom','Forest, wetlands and caves','Collect a luminous cap. Eat one to recover 14 HP or brew a tonic with sunleaf.'],
    ['bush','Berry bush','gather','1 local fruit','Forest, coast and wetlands','Pick roseberries in Bloomreach, emberplums in Cinderdeep, cloudberries in Highmere and nightcurrants in the Hush. Eat them from your backpack or brew tonics.'],
    ['cactus','Cactus','gather','1 local harvest','Desert and badlands','Look for dewpears in Bloomreach, frostaloe in Cinderdeep and dusknectar in the Hush. Use each directly or steep with local berries and a glowshroom for a tonic.'],
    ['flower','Sunleaf flower','gather','1 sunleaf','Meadow, forest and landing sites','The bright petals mark a useful herb. Keep one for the bakery’s kitchen order or the royal archive.'],
  ]
  for(const [key,name,skill,yieldText,source,detail] of nodes){
    add('node-'+key,name,'Gathering',sprite(key),source,detail,{
      'Bloomreach base':yieldText,Skill:skills[skill],Experience:'8 XP',
      ...(skill==='gather'?{Bonus:'One extra item at levels 6, 11 and 16'}:key==='log'?{}:{Bonus:'Up to 7 extra XP on the last strike from skill level, equipment and a kit'}),
      Material:'Check the name on the action prompt before gathering.',
      Return:harvestRange(key)+' minutes at the original spot. Check the material’s page for its exact time. Paid land clearance is permanent.'})
  }
  add('node-water','Fishing water','Gathering',icon('fish'),'Shallow pools and shorelines',
    'Press E in quick succession by the shore or tap open water to cast up to three lines. Tap the rod nearby to reel it in early. Ditch rod in Backpack → Fish → Lines sacrifices the rod and catch. A replacement costs 2 wood and 1 ore. After a bite, tap the rod or float or press E nearby to collect.',
    {Species:'4 per realm',Catch:'1 fish per successful cast',Movement:'72% walking speed'})
}

function skillsAndMoves(add){
  const thresholds=[2,3,4,5].map(skillThreshold).join(', ')+' for levels 2–5'
  const methods={
    combat:['sword','Defeat monsters and finish guild patrols. Combat skill and individual weapon mastery increase separately.','18 per regular foe, 65 per night crawler, 10% of maximum HP per guardian','Signal the patrol at a watchpost'],
    wood:['axe','Fell a tree or collect a log for one piece of its wood. Levels 6, 11 and 16 each add 1 XP per felled tree. Axes add up to 3 XP and Bark splitter adds 1.','8–15 per tree, 8 per log','Replace the broken axle at a caravan'],
    ore:['pick','Break a vein for one piece of the named ore. Levels 6, 11 and 16 each add 1 XP per vein. Picks add up to 3 XP and Ember bearing adds 1.','8–15 per vein, 12–19 for guild copper and iron','Open the shipwreck hatch'],
    fire:['fire','Craft a campfire from any two pieces of wood before the nightly hunt begins at '+clock(nightRules.hunt)+'. Stay within '+nightRules.shelter+' pixels of the fire to keep night demons away. Light a torch in Survival with one piece of wood.','15 per new campfire, 6 per torch','Light the sanctuary hearth'],
    craft:['hammer','Brew tonics, repair the warp drive or process crops in Craft → Nature. The library’s daily reading prize also grants experience.','15 per equipment recipe or brew, 12 per crop batch','Repair observatory gears or inspect the fair cups'],
    gather:['shroom','Pick flowers and glowshrooms or gather from bushes and cacti. Level six adds one extra resource each time.','8 per harvest','Read the flowers at a graveyard'],
    fish:['fish','Tap water or use E by the shore. Set up to three lines and return after a bite. Experience, bait and a spring rod attract rarer fish.','8 to 20 per fish','Follow the shoal at an oasis'],
    cooking:['fire','Prepare a fresh catch at a campfire. Rare fish make more filling meals. Practice with the bakery’s daily kitchen order.','12 to 24 per meal','Add one glowshroom and one sunleaf for glow stew'],
  }
  for(const [id,[image,detail,xp,perk]] of Object.entries(methods)){
    const name=skills[id]||{fish:'Fishing',cooking:'Cooking'}[id]
    const page=add('skill-'+id,name,'Skills',icon(image),'Menus → Skills · K',detail,{Training:xp,'Level 2':perk,'XP thresholds':thresholds})
    if(id==='combat')page.related=['guide-training','guide-elites','guide-combat','guide-courier']
  }
  const styles=[
    ['sword','Swordsmanship','Face the target before you swing. Press V or select Survival → Combat → Guard & stealth → Sneak. Strike an unaware ordinary enemy from behind for a 2.6× backstab and 8 Stealth XP, or time a guard to parry and counter. Sharpen the blade with one ore for 20 empowered hits.'],
    ['bow','Archery','Craft a bow or equip a crossbow and train Archery with each direct hit. Higher ranks unlock stronger weapons.'],
    ['gun','Marksmanship','Guns train Marksmanship. The pistol fires quickly. Barrage prioritizes the nearest four targets.'],
    ['staff','Magic','Cast with a staff or wand to train Magic. An arc can jump to a second enemy within 55 pixels for half damage. Starfall also stuns regular foes for 1.6 seconds.'],
  ]
  for(const [id,name,detail] of styles){
    const {special,range,delay,radius,limit,cost,mult}=disciplines[id][0]
    const page=add('skill-'+id,name,'Skills',icon(id),id==='bow'?'Craft → Equipment · Fighting book':'Starting weapon at 1 g · Fighting book',detail,{
      Mastery:'3 XP per direct hit. Bonus XP depends on HP removed and target type. See Combat training.','XP thresholds':thresholds,Cost:cost+(id==='staff'?' mana':' stamina'),Reach:range+' px',Interval:delay+' s',Special:special,
      Radius:radius+' px',Targets:limit,Damage:mult+'× on special',Cooldown:'5 seconds, 2.5 with a tier 3 warp core'})
    page.related=['guide-training','guide-techniques','guide-loadout','art-'+id,...(id==='bow'?['art-crossbow']:[])]
  }
  for(const [tool,arts] of Object.entries(disciplines)){
    const skill={sword:'Swordsmanship',staff:'Magic',gun:'Marksmanship',bow:'Archery'}[tool]
    const resource=tool==='staff'?' mana':' stamina'
    for(const entry of arts){
      const crossbow=entry.id==='crossbow'
      const source='Fighting book · '+(crossbow?'Equip a crossbow or reach ':'')+skill+' Lv. '+entry.level+
        (entry.school?' · '+entry.school[0].toUpperCase()+entry.school.slice(1)+' rank '+entry.rank+'/6':'')+
        (tool==='bow'?' with a bow':'')
      const power=entry.school?{'Staff power':entry.power+'× base','Wand power':Math.round(entry.power*wandPower*10000)/10000+'× base'}:{Power:entry.power+'× base'}
      const travel={}
      for(const [r,w] of [...worlds,{name:'Vesper'}].entries()){
        const location=r===worlds.length?{r:0,inside:'moon'}:{r}
        const {speed,delay}=tempo(location,entry)
        const timing=entry.school?delay+' s staff · '+tempo({...location,style:'staff',slot:0,armory:{equipped:{wand:6244}}},entry).delay+' s wand':delay+' s per attack'
        travel[w.name]=timing+(speed?' · '+speed+' px/s':'')
      }
      const page=add('art-'+entry.id,entry.name,'Skills',icon(entry.icon),source,entry.detail+' '+entry.special+' · '+entry.effect,{
        Unlock:(crossbow?'Crossbow equipped or ':'')+skillThreshold(entry.level)+' '+skill+' XP',Cost:entry.cost+resource,Reach:entry.range+' px',...power,
        Special:entry.special+' · '+(tool==='staff'?24:20)+resource,'Special damage':entry.mult+'× normal per target',
        'Special reach':entry.radius+' px · '+entry.limit+' targets',...travel})
      page.related=['guide-techniques','guide-hotbar','skill-'+tool]
      if(entry.school)page.related.push('guide-casting','guide-reactions','guide-potions')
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
  const first=nextXP({level:1}),step=nextXP({level:2})-first
  add('skill-level','Courier level','Skills',sprite('hero'),'Character progression',
    'Explore new areas, gather supplies and solve puzzles to gain XP. Each level restores health and raises the damage of your attacks.',
    {'First level':'50 HP','HP growth':'+5 each level','Next level':first+' XP for level 2, then '+step+' more per level. Above level 8 add 4 × (level − 8)² XP.',Medbay:'Up to +45 HP'})
}

function ships(add){
  add('ship-launch','Take off and land','Ships',sprite('ship',0),'Repaired ship · E → Take off or Menus → Take off',
    'Finish Act I, recover the Seed Sigil and craft the warp drive. Select a ship you own and leave combat. Choose Board for the cabin or Take off to fly over the terrain. The Ship marker on the map follows your parking spot.',
    {Steer:'WASD, arrows or stick',Land:'E or Land',Ascend:'Space or Ascend',
      'Blocked landing':'Find a dry clearing with room for the hull and a path out of the hatch to the south. Keep enemies at least 70 px away.',
      'Remote launch':'Fit the first warp core upgrade. Step outdoors and leave combat.'})
    .related=['quest-drive','upgrade-core','ship-orbits','guide-travel','guide-maps']
  add('ship-orbits','Campaign orbits','Ships',icon('warp'),'Take off → Ascend → Chart',
    'Select Warp to travel directly to another unlocked story world. To choose your landing site, select Fly to orbit and press E to descend at the planet. Survey worlds use Land. Check Chart → Locked for chapters, sigils and equipment.',
    {Worlds:worlds.map(o=>o.name).join(', '),'First route':'Bloomreach to Cinderdeep',Chart:'M in orbit',Home:'Autopilot to your current story world'})
    .related=['guide-travel','guide-survey','space-kit','space-cruise','space-engine']
  shipModels.forEach(({name,role,coin,crystal,description},i)=>{
    const price=i?coin.toLocaleString('en-US')+' crowns and '+crystal+' aether':'Your starting ship'
    add('ship-'+name.toLowerCase(),name,'Ships',sprite('ship',i),'Menus → Ships · Select a hull, then View cabin to look inside. You can switch between owned ships for free.',description,
      {Class:role,Cost:price,'Hull bonus':hullBonusText(shipModels[i]),Upgrades:'Shared across the fleet. Hull and module percentages add together.'})
  })
  const stationGuides={
    helm:['compass','Choose a destination on the Galaxy chart or take off and ascend to orbit. Repair the drive first. Follow J → Story to open new routes and check the chart for landing requirements.'],
    upgrades:['hammer','Fit eight shared modules, each with three tiers. Improve blink range, health, chest loot and field travel, or tune hull plating, pulse cannons, ion thrusters and the mining laser.'],
    money:['coin','Exchange crowns for regional money and Dark Matter. Compare buying and selling rates before placing an order.'],
    bunk:['heart','Sleep for four hours to recover all HP and make the cabin your return point on this planet.'],
    inventory:['bag','Open your backpack to manage gear and supplies. Choose Menus → Ships to change hulls.'],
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
    add('upgrade-'+key,path.name,'Ships',icon(path.icon),'Menus → Ship upgrades or Engineering in the cabin',
      'Install tiers in order. Each listed effect replaces the previous tier across your whole fleet. The final tier requires Dark Matter.',stats)
  }
}

function quests(add){
  const quest=(key,name,art,location,detail,stats,spoiler)=>add('quest-'+key,name,'Quests',art,location,detail,stats,spoiler)
  for(const [kind,q] of Object.entries(raidQuests)){
    quest('raid-'+kind,q.title,icon(q.art),q.type+' · Atlas → Layers → Raids',q.detail,
      {Objective:q.task,Guard:q.leader,Reward:q.coin+' crowns and '+q.xp+' XP',Limit:'Once on each of the 20 planets'})
  }
  quest('investigations','Letters from the Abbey',sprite('letter'),'J → Quest log · Four home planets',
    'Visit the Abbey northeast of the capital. Read the sealed letter, then head northwest of the capital to the Garrison to solve the cipher. Follow the hidden passage to the village. You can retry a puzzle. Your final choice on each planet is permanent.',
    {Aid:'Village supplies and 120 Diplomacy XP',Profit:'150 crowns and 120 Thieving XP',Shortcut:'Walk between the Garrison and village once solved'})
  quest('recovery','Lost purse',sprite('chest'),'J → Quest log · Lost purse',
    'From courier level 5, a campaign death leaves a purse outdoors in the same region. Pin it and recover it for free. A second loss moves the full amount to the latest grave. Inside a bank, open Lost purse to recover it from anywhere for a fee.',
    {Loss:'10% of carried crowns, at most 250 per death',Protected:'Bank deposits and equipment',Fee:'20% of the purse, rounded up',Wilderness:'Separate Quay loss of 10%, or 25% with a skull, without a grave'})
  const letters=quest('letters','Nell’s village letters',sprite('letter'),'Optional collection · J → Letters',
    'Nell left a letter beside a house in each of the four villages. Open your postbag to read her messages. Follow J → Story to awaken each realm’s guardian.',
    {Letters:worlds.length,Villages:worlds.map(w=>w.village).join(' · ')})
  letters.related=worlds.map((_,r)=>'letter-'+r)
  const loop=campaign.slice(0,engineStep).find(e=>e.cost).cost
  const drive=recipes.find(r=>r.id==='warp').cost
  quest('drive','Repair the warp drive',icon('warp'),'Bloomreach · Backpack → Craft',
    'Fit the cooling loop beside Moth. Finish Act I by defeating the Briar Stag for the Seed Sigil. Craft Moth’s warp drive. Choose Take off beside the ship, ascend to orbit and select Warp to Cinderdeep on the chart.',
    {Requires:'Chapter '+engineStep+' · '+worlds[0].sigil,'Cooling loop':loop.wood+' timber, '+loop.ore+' ore and '+loop.crystal+' aether',
      'Warp drive':drive.wood+' wood, '+drive.ore+' ordinary ore and '+drive.crystal+' aether',Destination:worlds[1].name})
    .related=['kingdoms-chapter-'+engineStep,'recipe-warp','ship-launch','guide-travel','planet-1']
  const jobs=[
    ['Pip','The fading address','Gather four glowshrooms and two sunleaf so Pip can read a waterlogged mailbag.','18 crowns and 2 star ore','Herbalism'],
    ['Orra','The spark patrol','After signing up, defeat four foes in any realm and return to report.','24 crowns and 2 tonics','Combat'],
    ['Kit','A hearth on each stair','Craft a campfire in both Highmere story interiors. Previously built campfires count.','30 crowns and 2 aether','Firemaking'],
    ['Rue','The locksmith’s mark','Recover the spare key from the Hush dungeon chest. Show it to Rue to learn who made it. You keep the key.','40 crowns and 3 tonics','Crafting'],
  ]
  worlds.forEach((w,r)=>{
    const [patron,title,request,reward,skill]=jobs[r]
    quest('job-'+r,title,sprite('villager',r,r),patron+' in '+w.village,request,{Reward:reward,Experience:'24 '+skill+' XP',Type:'Village contract'})
    const i=campaign.findIndex(e=>e.guardian&&e.world===r)
    const next=campaign[i+1]
    const route=quest('guardian-'+r,w.sigil+' route',sprite('guardian',r,r),w.name+' · Warden’s Gate',
      'Complete “'+campaign[i-1].name+'” to awaken '+w.boss+'. Enter the Sealed Vault and defeat the guardian to claim the '+w.sigil+'. '+(r===0?'Craft the warp drive before you leave Bloomreach.':'Open J → Story for the next destination.'),
      {Chapter:i+1,Guardian:w.boss,Prize:trophies[r].name,Next:placeName(next.world)+' · '+next.name})
    route.related=['kingdoms-chapter-'+i,'kingdoms-chapter-'+(i+1),'guardian-'+r,'sigil-'+r,'kingdoms-chapter-'+(i+2)]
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
    return page
  }
  for(const populate of [creatures,surveyWildlife,people,buildingsAndFacilities,geography,gathering,skillsAndMoves,ships,quests])populate(add)
  for(const p of pages){
    if(p.id==='creature-cow')p.related=['workshop-cowhide','guild-quest-hide','guild-recipe-tan']
    if(['quest-expedition','place-dungeon','place-quarry','place-ruins'].includes(p.id))
      p.related=['guide-dungeons','treasure-scroll-escape']
  }
  return pages
}

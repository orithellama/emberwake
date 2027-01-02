import {rarityOrder} from './heirlooms.js'
import {regalia} from './regalia.js'
import {campaignGuide} from './campaign-guide.js'
import {campaign,firstVisit,placeName} from './kingdoms.js'
import {weatherPages} from './wiki-weather.js'
import {bossGuide} from './boss-guide.js'
import {combatPages,outfitBonus} from './wiki-combat.js'
import {companionPages} from './companions.js'
import {disciplines,tempo} from './disciplines.js'
import {professionPages,trades} from './professions.js'
import {skillThreshold,manaGrowth} from './progression.js'
import {realmPages} from './realm-panel.js'
import {travelPages} from './wiki-travel.js'
import {sharedPages} from './shared.js'
import {adventurePages} from './adventure.js'
import {buildPages} from './build.js'
import {rares,rareCost,rarePages} from './scarcity.js'
import { worlds } from './lore.js'
import { culture, relayHistory } from './cultures.js'
import { cargo } from './cargo.js'
import { gravityAt, walkingSpeed, dodgeTime } from './orbit.js'
import { currencyNames } from './currency.js'
import { gearCount, gearInfo, gearSkill, materials, tiers, forgeSkills, wearable, rightHand, handNotes, salvageYield, attackInterval, weaponTool } from './gear.js'
import { itemPages } from './wiki-items.js'
import { harvestMinutes } from './regrowth.js'
import { worldPages } from './wiki-world.js'
import { flightPages } from './dogfight.js'
import { nightRules } from './night.js'
import {packUpgrades} from './pack.js'
import {challengePages,mythicPage} from './wiki-challenges.js'
import {guildPages,guildGearPage} from './wiki-guild.js'
import {islandGuide} from './wiki-island.js'
import {shoreSpecies} from './shore-life.js'

const notes = [
  'Moth lands in a green coastal meadow between flowering orchards and a blue sea. Follow the gold arrow to the child beside the wreck. The road north leads to your first forge.',
  'Fire runs between the foundries of Hell. Strong gravity cuts each roll short. Set a campfire near the vault and dodge the Iron Maw’s blazing cross on a diagonal.',
  'Heaven’s pools hang high above the old forges. The thin pull of the ground carries you farther with each dodge. Leave room to roll clear of the Heron’s falling stars.',
  'Beyond the last bright gate, the inhabitants of the Hush read their coins by touch. Watch for lamps in the dark. After the Lantern Eater falls, return to the landing for the last bell.',
]
const flightStats = state => {
  const g = gravityAt(state)
  return {Gravity:g+' g','Walking speed':Math.round(walkingSpeed(g))+' px/s','Dodge time':dodgeTime(g).toFixed(2)+' s',
    'Pistol velocity':tempo(state,disciplines.gun[0]).speed+' px/s'}
}

function chapterGate(step) {
  const gate=campaign[step-1]
  return 'Finish chapter '+step+' · '+gate.name+' on '+placeName(gate.world)+'. '
}
function realmRoute(r) {
  if(!r)return 'Begin at the wreck in the landing meadow at 0, 0.'
  const requirement=r===1?'Craft the warp drive with the Seed Sigil. ':'Bring the '+worlds[r-1].sigil+' from '+worlds[r-1].name+'. '
  return chapterGate(firstVisit(r))+requirement+'Ascend to orbit and select Warp to '+worlds[r].name+' on the chart.'
}

export function planetPages() {
  const pages = worlds.map((world,r) => ({
    id:'planet-'+r, name:world.name, category:'Planets', art:['planet',r],
    description:notes[r],
    stats:{Type:'Planet',Capital:world.town,Village:world.village,Guardian:world.boss,Currency:currencyNames[['bloom','hellfire','halo','darkGold'][r]],...flightStats({r})},
    source:realmRoute(r),
    refs:{'Shore wildlife':shoreSpecies[r].map(e=>[e.name,'creature-'+e.id])},
    related:['kingdoms-chapter-'+(firstVisit(r)+1),'place-capital-'+r,'place-village-'+r,'guardian-'+r,'weather-'+r,'guide-travel'],
  }))
  pages.push({
    id:'planet-vesper', name:'Vesper', category:'Planets', art:['planet',4],
    description:'A city of glass spires on a low-gravity moon. Find Oona west of the plaza, collect Dark Matter at the northwest still and tune the signal relay in the northeast.',
    stats:{Type:'Moon',Currency:currencyNames.darkMatter,'Vacuum still':'1 vial per game day per realm',...flightStats({r:0,inside:'moon'})},
    source:'Repair your warp drive, then take the lunar shuttle east of the square in a story world’s capital. The shuttle south of the plaza returns to that capital.',
    related:['person-lunar','place-relay','currency-darkMatter'],
  })
  return pages
}

const stats = {attack:'Melee',magic:'Magic',gun:'Gun damage',bow:'Bow damage',defense:'Defense',wood:'Woodcutting points',ore:'Mining points'}
const handGuides = {staff:'guide-casting',wand:'guide-casting',shield:'recipe-shield',crossbow:'art-crossbow'}
function gearPage(id) {
  const g = gearInfo(id), mat = materials[g.material], realm = worlds[g.realm].name
  const lines = {}
  if(rightHand.includes(g.slot)){
    const req=gearSkill(g)
    if(req)lines[req.name+' level']=req.level
    lines.Hand='Right'
    lines['Weapon slot']={sword:'Melee',gun:'Gun',staff:'Magic',bow:'Ranged'}[weaponTool(g.slot)]
    lines['Attack interval']=Math.round(100*attackInterval(g))+'% of technique time'
  }
  if(g.slot==='shield')lines.Hand='Left'
  for (const [k,v] of Object.entries(g.bonus)) lines[stats[k]] = '+'+(k==='defense'? Math.round(v*100)+'%' : v)
  if(g.bonus.magic)lines['Max mana']='+'+g.bonus.magic*manaGrowth.gear
  if(g.mythic||g.guild){
    const unique={Slot:g.type,Rarity:g.rarity,Level:g.level,Material:mat.name,Salvage:salvageYield(g)+' '+mat.name,...lines}
    return g.mythic?mythicPage(g,unique):guildGearPage(g,unique)
  }
  if(g.heirloom)return {
    id:'gear-'+id,name:g.name,category:'Gear',art:['gear',id],description:g.passive,tint:g.color,
    stats:{Slot:g.type,Rarity:g.rarity,Level:g.level,Material:mat.name,Salvage:salvageYield(g)+' '+mat.name,...lines,
      [g.skill+' level']:g.need,Source:'Drop only'},
    source:g.source+(g.infernal?'':' Each design has equal odds.')+' Take the glowing drop to record it in your Collection.',
    related:g.infernal?['creature-hell-beast','creature-night-demon','guide-night','guide-loadout','guide-loot']:
      ['guide-elites','guide-training','guide-gear','guide-loot']
  }
  if(g.nightfire)return {
    id:'gear-'+id,name:g.name,category:'Gear',art:['gear',id],
    description:'Embers shine through a lattice of nightglass. Each hit sets the target alight for four seconds. Another hit refreshes the same flame.',
    stats:{Slot:g.type,Rarity:g.rarity,Level:g.level,Material:mat.name,Salvage:salvageYield(g)+' '+mat.name,...lines,Burn:'5 damage per second for 4 seconds',Source:'Drop only'},
    source:'Defeat a night crawler. One kill in 1,000 yields a Fire of the Night weapon. Each of the four designs has equal odds.'+
      (g.slot==='bow'?' Equipping it unlocks bow techniques.':''),
    related:['creature-night-crawler','guide-combat','guide-gear','guide-loot']
  }
  const {cost:stock,coin:coins,crystal:aether}=tiers[g.tier]
  lines['Smithing XP']=16+g.tier*8
  const bill = stock+' '+mat.name+' · '+coins+' crowns'+(aether ? ' · '+aether+' aether' : '')+Object.entries(rareCost(g.tier)).map(([id,n])=>' · '+n+' '+rares[id].name).join('')
  const set=regalia[g.uniform]
  if(set){
    const oxygen=set.style==='space'&&g.slot==='armor'?' Slows air consumption on Vesper and floors B3–B5. The pressure suit gives the same air bonus and the two do not stack.':''
    return {id:'gear-'+id,name:g.name,category:'Gear',art:['gear',id],
      description:set.lore+oxygen+(handNotes[g.slot]?' '+handNotes[g.slot]:''),
      stats:{Outfit:set.name,'Helmet + torso + legs':outfitBonus(set.style),Slot:g.slot==='pick'?'Pickaxe':g.type,Rarity:g.rarity,Level:g.level,
        [g.skill+' level']:g.need,Material:mat.name,...lines,Forge:bill,'Forge levels':forgeSkills(tiers[g.tier])||'Courier '+g.level,
        Salvage:salvageYield(g)+' '+mat.name,'Crafting XP':12+g.tier*6},
      source:'G → Forge → Outfits → '+set.label+' → '+set.name+' → '+g.type+'. Each piece is forged separately. Wear at Courier '+g.level+' and '+g.skill+' '+g.need+'.',
      related:[...set.pieces.map((_,i)=>'gear-'+(id-id%4+i)).filter(key=>key!=='gear-'+id),'guide-outfits','guide-gear','profession-'+g.skill.toLowerCase(),'material-'+g.material]}
  }
  const use=handNotes[g.slot]
  const related=['material-'+g.material,'planet-'+g.realm,'place-forge']
  if(handGuides[g.slot])related.unshift(handGuides[g.slot])
  if(rightHand.includes(g.slot))related.push('guide-loadout','guide-techniques')
  if(g.bonus.wood||g.bonus.ore)related.push('guide-harvesting')
  if(g.slot==='shield')related.unshift('adventure-guard')
  return {
    id:'gear-'+id, name:g.name, category:'Gear', art:['gear',id], description:use?use+' '+mat.lore:mat.lore,
    stats:{...(tiers[g.tier].smith?{'Forge levels':forgeSkills(tiers[g.tier])}:{}),Slot:g.slot==='pick'?'Pickaxe':g.type,Rarity:g.rarity,Level:g.level,Material:mat.name,Salvage:salvageYield(g)+' '+mat.name,...lines,Forge:bill,'Crafting XP':12+g.tier*6},
    source:'Choose '+mat.name+' in Menus → Forge. Also found in chests'+(g.material%3===2?' and enemy drops':'')+' on '+realm+'.',
    related,
  }
}

export const gearIcons = Object.fromEntries(wearable.map(slot=>[slot.id==='pick'?'Pickaxe':slot.label,slot.id]))
export const slots = Object.keys(gearIcons)
// Group by the slot on the design, since names like "Cutlass" and "Signet"
// don't contain the slot name. Keep the original slot values for shared links.
export const gearGroups = [
  {name:'Weapons',icon:'sword',types:{Sword:'Swords',Bow:'Bows',Crossbow:'Crossbows',Gun:'Guns',Staff:'Staffs',Wand:'Wands'}},
  {name:'Armor',icon:'shield',types:{Helmet:'Helmets',Torso:'Torso',Legs:'Legs',Boots:'Boots',Shield:'Shields'}},
  {name:'Accessories',icon:'ring',types:{Ring:'Rings',Necklace:'Necklaces',Band:'Arm bands'}},
  {name:'Tools',icon:'pick',types:{Axe:'Axes',Pickaxe:'Pickaxes'}},
]
export const gearLabels = Object.assign({},...gearGroups.map(group=>group.types))
export const rarities = rarityOrder
export const categories = ['Guides','Quests','Minigames','Planets','Peoples & history','Places','Creatures','People','Ships','Gear','Supplies','Materials','Currency','Treasures','Gathering','Crafting','Fishing','Skills']
export const questSeries = {Guild:'Guild quests',Thrones:'Twelve Thrones',Story:'Story chapters',Orders:'Orders',Other:'Other quests'}
export const pageSize = 12

// Resolve survey cultures by their permanent slot, never the palette or
// the order in which the player happened to visit these worlds.
function culturePages() {
  return Object.values(cargo).map(item=>{
    const id=item.index, slot=id-worlds.length
    const c=culture(slot<0?{r:id}:{frontier:slot})
    const home=slot<0?'planet-'+id:'space-survey-'+slot
    return {
      id:'culture-'+id, name:c.species, category:'Peoples & history', art:['entity','culture',id,0],
      description:c.history, stats:{Home:item.origin,Kingdom:c.kingdom,Rival:c.rival,Faith:c.faith,
        Technology:c.era,Emblem:c.emblem,Offering:item.name},
      source:c.custom, rumor:c.rumor, history:relayHistory,
      related:[home,'space-cargo-'+item.id,'quest-letters']
    }
  })
}

export function guidePages() {
  const pages = []
  function add(id,name,art,description,stats,source,related) {
    pages.push({id:'guide-'+id,name,category:'Guides',art,description,stats,source,related})
  }
  const n=nightRules
  const time=minutes=>String(minutes/60).padStart(2,'0')+':00'
  add('start','Getting started & controls',['entity','hero',0,0],
    'New official couriers start on Gullwake Isle. Walk to Mina at Wreck Cove and press E or tap Talk. Follow the gold markers to recover the lens, build its frame and light the beacon. Rejoin with the same courier to resume your last task. The one-time graduation reward brings your balance to 100 Crowns and raises your courier and all 36 skills to level 2.',
    {Move:'WASD, arrows or left stick. Click or tap the gold marker on Gullwake to walk there.',Interact:'E or tap the prompt. Hold to chop or mine.',Attack:'Space or Attack',Roll:'Shift',Guard:'R',Sneak:'V',Weapons:'Q to cycle',Backpack:'B',Journal:'J · opens the Guild workshop during island workshop tasks',Skills:'K',Menus:'N or grid',Realm:'L',Construction:'Z',Survival:'X',Pause:'Esc or cog'},
    'On Bloomreach, click or tap the ground to walk or a target to approach and act. Follow the gold arrow to the child at Moth’s wreck. Press J for your orders and H for the field guide. The road north leads to town. Gather two pieces of wood before nightfall.',
    ['guide-gullwake','guide-kingdoms','guide-menus','guide-skills','guide-harvesting','guide-night','guide-combat','quest-letters'])
  pages.push(islandGuide)
  add('courier','My courier',['icon','helmet'],
    'Tap your portrait or choose K → Courier. Turn your character, change your name and colors, inspect your active weapon and kingdom standing, or open Collection to track your gear and lifetime harvests.',
    {'Combat level':'Average Combat twice, Defense once and the highest weapon skill once. Round down.',Paths:'At combat level 10, switch while safe. Only the drawn weapon activates its path.',
      Necromancer:'Magic restores 4% of direct damage as HP.',Paladin:'Sword grants 6% resistance.',Assassin:'Sword grants 5% critical and 3% dodge.',Gunslinger:'Gun grants 6% accuracy and 4 damage.',Hawkeye:'Bow grants 4% accuracy and 5% critical.',
      'Matching helmet, torso and legs':'Mage +6 damage · Knight +5% resistance · Ranger +5% accuracy and +2% dodge · Gunner +5% critical · Astronaut +3% resistance and +3% dodge'},
    'Wear a title under Awards. Each of the 36 skills grants a cape at level 99 (9,999,999 XP). Your cape and colors stay with you across worlds.',
    ['guide-skills','guide-gear','guide-outfits','guide-training','guide-combat','guide-harvesting'])
  add('harvesting','Wood, ore & the harvest log',['icon','axe'],
    'Begin with Heartwood in the meadows. Open Skills → Woodcutting to see the trees you can cut, including trees grown in a bed. Each tree, fallen log or ore vein gives one piece of that material. Look for Ironbark in the Deep forest, Rainvine in the Orchid jungle and Frostpine in Whitepine Reach. Pick up loose logs for quick campfire fuel.',
    {'Tree or vein':'Heartwood and ordinary veins start at 8 XP. Harder trees award more Woodcutting XP. Guild copper and iron start at 12 XP.',Log:'8 Woodcutting XP',
      'Tree regrowth':'Heartwood takes '+harvestMinutes('tree','wood')+' minutes, Ironbark '+harvestMinutes('tree','ironbark')+' and Rainvine '+harvestMinutes('tree','rainvine')+'. Look up a material to see its return time.',
      Trade:'Species, local stock and import demand affect timber offers. Merchants can run out of money.',Clock:'Shared resources keep growing while you’re offline. Personal timers count active play.',
      'Skill bonus':'+1 XP at each of levels 6, 11 and 16 in Woodcutting or Mining.',
      Equipment:'+1 XP per matching tool point, up to 3 XP. Bark splitter adds 1 XP for trees and Ember bearing adds 1 XP for veins.',
      Plants:'Herbalism adds an extra item at each of levels 6, 11 and 16.'},
    'Open My courier → Collection → Harvests. Choose Wood or Ore and select an entry to see its location, return time and lifetime harvest count. Buying, selling and refining leave your count unchanged. Bonuses apply when you finish a tree or vein. Strike timing stays the same.',
    ['guide-refining','guide-nature','guide-courier','node-tree','node-log','node-ore','field-ironbark','field-rainvine','field-frostsap','skill-wood','skill-ore'])
  add('nature','Nature · Growing & processing crops',['icon','flower'],
    'Open Craft → Nature on a crop’s home planet. For a first bed, take one Sunleaf to open ground off the road on Bloomreach. Stand outdoors on foot, away from combat. Select Sunleaf and choose Plant here. This spends one specimen and waters the bed. Keep your seeds for Cropland. Check the habitat before planting trees. Beds cannot grow on Vesper.',
    {Beds:'2 per planet. Gain another at Farming levels 5, 10, 15 and 20. Cropland adds 2 more, up to 8.',
      Water:'1 flask drink per cycle, or 2 on arid worlds. In rain choose Collect rain for free water.',
      'Flowers, mushrooms & cacti':'6 game hours · 2 pieces · 12 Farming XP',
      'Fruit bushes':'8 game hours · 2 fruit · 12 Farming XP',
      Trees:'12 game hours · 1 piece of timber · 24 Farming XP',
      Processing:'Crafting levels 2–5 · 12 Crafting XP per batch'},
    'Select a distant bed in Nature and choose Pin bed to mark it on the map. Press E beside it to harvest. Water it again to regrow the crop. Clear bed frees the space and destroys the cutting. To process a harvest, choose its species in Craft → Nature. At Crafting 2, one Ironbark makes four planks. At 3, two Rainvine make a quiver. Check each species page for the exact recipe.',
    ['guide-harvesting','guide-processing','profession-farming','domain-farm','item-flower','field-ironbark','field-rainvine'])
  add('processing','Nature recipes by species',['icon','hammer'],
    'Choose a local species in Craft → Nature to turn it into workshop supplies. Gather it in the wild or grow it in a bed. Each recipe uses the exact species you select. The grain of a tree determines what you can make.',
    {'Structural timber':'Crafting 2 · 1 wood → 4 planks',
      'Springy grain':'Crafting 3 · 2 wood → 1 quiver',
      'Mineral fibre':'Crafting 4 · 1 wood → 1 part',
      'Living sap':'Crafting 5 · 2 wood → 1 essence',
      Flowers:'Crafting 2 · 1 flower → 4 seeds',
      Mushrooms:'Crafting 2 · 1 mushroom → 3 rations',
      Fruit:'Crafting 2 · 1 fruit → 2 bait',
      Succulents:'Crafting 2 · 1 succulent → 2 rations'},
    'Each batch grants 12 Crafting XP. Visit the species’ home planet for processing. If you need forge stock, use Backpack → Refine instead.',
    ['guide-nature','skill-craft','guide-refining','field-ironbark','field-rainvine','native-raw1tree','field-frostsap'])
  add('refining','Refining timber & ore',['icon','hammer'],
    'Select a stack of timber or ordinary ore in Backpack. Choose Refine to preview the output, then Refine one to spend a single piece. The material’s home world determines the forge stock, even if you refine it on another planet.',
    {Timber:'1 forge material · 1.8% chance of an axe · 7% chance of Amberheart resin',
      Ore:'1 forge material · 2.6% chance of a pickaxe · 4% chance of a Starheart',
      Aether:'25% chance when refining ore. Finding aether this way grants 12 Enchanting XP.',
      'Trade cargo':'27% when the planet exports that resource type, or 66% for Clinker, Opal slate and Chalk crystal.'},
    'Keep copper and iron for the Guild workshop and specialty ores for field kits. Save any timber needed for named orders before refining it. Make room for the forge material first. Extra finds fall to the ground if the pack fills up.',
    ['guide-harvesting','guide-processing','guide-gear','guide-guilds','guide-pack','item-crystal','rare-resin','rare-starheart','material-0','material-1'])
  add('expeditions','Wild expeditions',['icon','compass'],
    'Open J → Fieldbook → Wild expeditions to track each landmark. Every world has its own chart and rewards. Follow the pin and look for a golden glint.',
    {'The hollow keep':'Descend into the cistern. Read the carving on the left to choose the vault key on the right. Earn 65 crowns and 4 aether.',
      'The Copper Gull':'Search the wreck for a chart. Dig at the red pennant for 75 crowns and a Starheart.',
      'Temple of the tide':'Read the arch and activate the three standing stones in its order. A mistake extinguishes all the lamps. Earn 45 crowns and an Eclipse pearl.',
      'Lost couriers':'Give one tonic or three local mushrooms for 15 crowns and 2 standing.',
      Stormglass:'Mine in bad weather, then wait 90 game minutes. The lantern broker trades between 18:00 and 06:00. One crystal buys 22 crowns, two buy resin and three buy a pearl.',
      'Red frontier':'Dangerous elite hunters. Defeat three and return to the standard for 120 crowns and a Starheart. Bounty resets at midnight.',
      'Highway ambush':'Catch a travelling merchant on open ground. Choose Caravan in their shop. Fight the attackers for 42 crowns and 4 standing, or the escorts for 85 crowns and −9 standing. One contract per day.'},
    'Keep an eye out for extra lost couriers in the wilderness. The coach moves while you travel. Reopen the Fieldbook for its latest position.',
    ['guide-night','rare-resin','rare-pearl','rare-starheart'])
  add('menus','Menus & shortcuts',['icon','menus'],
    'Press N or tap the grid to open Menus. You can jump from one panel to another or choose Back to return. Press Esc to close a panel.',
    {Inventory:'B Items · G Gear · C Craft · Wallet',Character:'K Skills · Y Fighting book · X Survival · Companions',
      Journal:'J Quest log · Story · Guild quests · Dungeons · Twelve Thrones · Starfall Trials · Letters · Fieldbook',Activities:'Professions · Fish · Forge · Z Build mode',
      Realm:'L Realm overview · U My settlement · Growth · War & aid',Travel:'M World map · Ships · Ship upgrades · Take off',
      System:'H Guide · P Friends · Esc Settings'},
    'Open Menus → Hotbar to customize all eight shortcuts. Right-click a slot or press and hold it on a touchscreen to edit it directly. To trade at a shop or use Crown Bank, visit the building in person.',
    ['guide-hotbar','guide-skills','guide-pack','guide-gear','guide-housing','ship-moth','guide-coop'])
  const refs={Combat:[],Gathering:[],Artisan:[],Advanced:[]}
  for(const t of trades)refs[t.group].push([t.name,'profession-'+t.id])
  refs.Combat.push(['Combat','skill-combat'])
  refs.Artisan.push(['Crafting','skill-craft'],['Firemaking','skill-fire'])
  pages.push({
    id:'guide-skills',name:'Skills and training',category:'Guides',art:['icon','book'],
    description:'Press K or tap your health bar. Open a skill to see levels 1–99, XP thresholds and rewards. Select Unlocks only to skip levels without a new reward. Open Activities to take Slayer contracts, launch fishing boats, bind shades or make offerings. Each of the nine activity challenges awards a field tool. Equip one at a time. Fell trees for Woodcutting, mine veins for Mining and light fires for Firemaking. For Construction, saw braces in the Guild workshop, put up a tent or repair a district in War & aid → Public works.',
    stats:{Skills:Object.values(refs).flat().length,Levels:'1–99','Level 2':skillThreshold(2)+' XP','Level 99':'9,999,999 XP','Courier level':'Advances separately'},
    refs,source:'At level 2 each of the '+trades.length+' professions unlocks a supply recipe in Menus → Professions. These recipes give no XP. For crafting XP use J → Guild quests → Workshop. At levels 10, 25, 50, 75 and 99, most professions unlock batches of 2, 3, 5, 10 and 25. Tailoring and Enchanting raise the lining and rune limits. Combat increases damage, Crafting yields more tonics and Firemaking shortens camp rests.',
    related:['guide-courier','skill-level','guide-guilds','guide-trials','guide-combat','guide-menus']
  })
  add('night','Day and night',['icon','moon'],
    'Watch the clock under the region name. After sunset, keep a fire close or head for the lights of a settlement. The first light of dawn banishes the night hunters.',
    {Sunset:time(n.dusk)+'–'+time(n.hunt),Danger:time(n.hunt)+'–'+time(n.dawn),Dawn:time(n.dawn)+'–'+time(n.sunrise),Clock:'2 game minutes per second','Full day':'12 minutes of play'},
    'Landing sites, settlements and player towns prevent new night spawns. A hunter already chasing you can follow you through the gates. Go indoors or reach firelight to end the chase.',
    ['guide-shelter','creature-night-demon','creature-hell-beast','place-inn','station-bunk'])
  add('shelter','Campfires & night demons',['entity','fire',0,0],
    'Tap the fire shortcut (6 by default) to light a campfire. Return to its shelter to banish night demons, crawlers and Hell Beasts and reset exposure. A nearby fire across a region boundary still counts.',
    {Fuel:'2 pieces of any wood',Protection:n.shelter+' px','Maximum glow':n.campGlow+' px','First hunter':n.grace+' seconds','Next hunter':'Every '+n.interval+' seconds',Limit:n.limit+' at once'},
    'Rain dims a fresh campfire over 18 seconds. The coals still protect you and brighten within 12 seconds of dry weather. Rest to heal and advance two hours. A selected respawn region takes priority over the fire. Your next quick fire in this area replaces the last one.',
    ['recipe-fire','creature-night-demon','creature-night-crawler','creature-hell-beast','guide-respawn'])
  pages.push(...combatPages())
  add('counter','Buying and selling',['icon','coin'],
    'Select a square to inspect its price and quantity. General stores buy any spare stack. Specialists pay more for their trade. Compare a sword at the weaponsmith or a wand at the arcane shop. Each trader has a separate purse. Buying refills it, selling spends it and midnight resets it.',
    {Max:'Largest trade both sides can afford',Prices:'Stock, local conditions, reputation and Diplomacy',Payment:'Crowns',Bargaining:'Trade routes at Diplomacy 5, Guild contacts at 25 and Royal broker at 60'},
    'Sell → Negotiate. Set a price for the whole lot and choose a reason. Try workmanship for a sword worth 5 crowns and ask for 7. The trader can accept, counter or refuse. Accept a better deal to earn bonus Diplomacy XP. Back keeps your items. Planet cargo has separate daily quotas.')
  add('powers','Trophy powers & blessings',['specimen','trophy',2],
    'Each guardian grants a permanent power. For a temporary advantage, buy a blessing from a town merchant. Taking a new blessing replaces the previous one.',
    {'Keen edge':'+3 attack at the forge','Bell ward':'+10% defense at the chapel','Moon bun':'+15% speed at the bakery',Duration:'2 game hours'},
    'Check the timer beneath the clock. Find the four guardian powers in Menus → Relics.',
    ['trophy-0','trophy-1','trophy-2','trophy-3'])
  add('potions','Health tonics, mana potions & food',['icon','potion'],
    'Brew drinks in Craft → Camp or buy them at a general store. Drink from the backpack or open Menus → Hotbar, select a slot and choose Items → Mana potion to keep a refill ready.',
    {'Health tonic':'36 HP · 2 mushrooms + 1 flower · default key 4','Mana potion':'40% of max MP, rounded up · 1 aether + 2 flowers',
      'Ion fizz':'35 MP and −80 thirst · 1 flask drink + 1 aether · requires thirst',
      Mushroom:'14 HP and −20 hunger · default key 5','Fish meals':'18–48 HP',Campfire:'Full health',Chapel:'Full health for 1 flower',
      Recovery:'After 5 minutes out of combat, regain 1% of max HP every 10 seconds, rounded to at least 1 HP. Hits and pursuit reset the wait.'},
    'Native flowers and mushrooms can share a recipe. Equip your magic weapon before drinking a mana potion if it raises your maximum MP. A full mana bar leaves the bottle untouched.',
    ['guide-hotbar','guide-casting','item-manaPotion','recipe-manaPotion','adventure-ionFizz','item-potion','recipe-potion','item-shroom','meal-4'])
  add('pack','Backpack & bank',['icon','bag'],
    'Open the backpack with B. Each distinct design or ingredient takes one slot. Equipped gear stays on your character. Only spare copies stack in the bag. Wallet balances and permanent upgrades use no slots. Choose Upgrade to expand your pack.',
    {Start:'28 slots',...Object.fromEntries(packUpgrades.map(({level,coin,name},i)=>
      ['Level '+level,name+' · '+(35+7*i)+' slots · '+coin+' crowns']))},
    'Deposit and withdraw inside a bank. Enemy drops land on the ground. Press E nearby or tap a drop to pick it up. Right-click or touch and hold to inspect it.',
    ['guide-loot','guide-gear','guide-combat','guide-refining'])
  add('gear','Gear, forging & drops',['gear',1999],
    'Open G → Forge and choose a material, equipment type, rarity and engraving. The preview compares the design with your current gear. Green shows gains and red shows losses. Check your Courier level, required skills and total cost before forging. Epic and Legendary designs need rare components.',
    {Designs:gearCount,'Gear types':slots.length,Materials:materials.length,Engravings:8,Rarities:rarities.length,Outfits:regalia.length,'Gear defense cap':'45%'},
    'In G → Equipped, tap the courier to rotate the preview. Select a slot to equip or remove gear. Inspect a spare in your pack to see exactly what salvaging one copy returns. You can also drop it intact or deposit it at a bank.',
    ['guide-loadout','guide-outfits','guide-elites','guide-thrones','guide-guilds','guide-refining','guide-loot','place-forge','guide-money','guide-combat'])
  add('money','Wallet & exchange',['specimen','currency','bloom'],
    'Earn local currency every fourth time you fell a tree or mine a vein outside the guild. Every fourth kill pays too. Chests and guardians also pay out. Choose a lot size in Wallet to buy or sell for crowns. The displayed price covers the entire lot.',
    {Mints:5,'Lot sizes':'1, 5 or 10','Trader seal':'Better selling rates','Crate bonus':'+50% with a seal'},
    'Check the wallet in a backpack, market or ship. Guardians, expedition caches and the Vesper still yield Dark Matter.',
    ['place-still','currency-darkMatter','station-money'])
  add('housing','Housing & town building',['entity','house',1,0],
    'Train Construction at the Guild workshop by sawing braces, or open the map and select Train → Works to find a public project. Reach Construction 15. Open My settlement (U) and choose Pin land. Follow the marker to open wilderness. Both the deed purchase and the house site must be at least 4,500 world pixels from every registered settlement and market borough. Clear threats and press U there to buy a deed and name your home. Press Z and select Settlement for permanent buildings. Preview a house on dry ground and confirm with Place. Move keeps your waystone and active home checkpoint at the new door.',
    {Deed:'500 crowns','Minimum distance':'4,500 px from town centers',House:'6 timber · 2 ore · 10 crowns',Limit:'1 town per world','Town size':'Up to 11 plots',Income:'Every 3 minutes of active play',Storage:'4 deliveries per business'},
    'A well unlocks the garden and inn. A market unlocks the forge and Crown Bank. Use the teller to move items. Collect earnings in Ledger and dismantle dependent buildings before removing a parent plot. Walls follow the village perimeter. Removing the last house clears its waystone and pauses hires until you rebuild.',
    ['place-homestead','town-plot-bank','guide-villagers','guide-respawn','outdoor-building','guide-stable'])
  add('stable','Stable, foraging & saddlebags',['entity','companion-horse',0,0],
    'Open Menus → Companions → Stable outdoors in a settlement, including your own. A dog fetches logs and berries. Cats pick flowers and mushrooms. Eagles scout far ahead. Owls double their reach from 21:00 to 05:00. Hares and dragonflies can gather cactus fruit. Bring one partner along and choose Help me or Follow only.',
    {Horse:'7 stacks',Donkey:'14 stacks',Feeding:'1 workshop ration restores up to 55 energy',Training:'1 ration and 12 energy for up to 14 bond'},
    'Choose your active horse or donkey in Party and open Saddlebags. Select Backpack to store items or the mount’s name to take them back. Equipped gear stays on you. Each mount keeps its own cargo while at home. A helper needs energy, a safe path and backpack room.',
    ['companion-horse','companion-donkey','companion-dog','companion-cat','companion-eagle','companion-owl','companion-hare','companion-dragonfly'])
  add('villagers','Hiring villagers & assigning jobs',['entity','villager',2,0],
    'Build a house. At home, open My settlement → People to hire your first miner. Select a job beside a name, or interact with a hired villager in the street. Jobs persist across trips and saves. Each pair or unpaired gatherer delivers one unit of their local material per shift.',
    {Hiring:'8 crowns once','Crew limit':'2 per plot, up to 20',Shift:'90 seconds of active play',Miner:'Local ore',Woodcutter:'Local timber',Herbalist:'Local flowers',Grower:'2 meals for the pantry',Sentry:'+3 defense against raids'},
    'Collect in My settlement → Ledger. Each material stops accumulating at 40. Business income follows a separate three-minute clock. Sleeping advances neither clock.',
    ['guide-housing','guide-happiness','domain-wall','town-plot-bank'])
  add('happiness','Happiness, food & defense',['icon','shield'],
    'Villagers share one meal per three workers each shift, rounded up. Growers cook before everyone eats. Trade two mushrooms for four meals in People. A well, garden and inn each give one extra happiness point after a meal. At less than 30% happiness, only growers and sentries keep working.',
    {Pantry:'60 meals',Fed:'+2 happiness plus amenities',Hungry:'−9 happiness',Walls:'+12 defense','Low taxes':'0–10% improves morale','High taxes':'Above 20% hurts morale'},
    'Build City walls from My settlement or Growth → Projects. Wall sections leave gates and paths clear. A raid that breaches your defenses costs ten happiness points and can drain your treasury. Post sentries or hire guards from the barracks.',
    ['guide-villagers','domain-wall','domain-barracks','civic-civic'])
  add('respawn','Respawn & checkpoints',['entity','shrine',0,0],
    'Open Map → Places → Explored and choose Set respawn. In My settlement → Respawn you can also pick a region on another planet, your house, camp or ship landing. A fall restores health. Check your journal for any dropped purse.',
    {Settlement:'U',Camp:'Quick slot 6 by default',Bunk:'4 hours of rest',Home:'8 hours of rest'},
    'One region stays selected across planets until you replace it. You wake on clear ground near its stone or center. A region must be visited on foot or by ship before you can choose it.',
    ['station-bunk','guide-housing','guide-shelter'])
  add('maps','Maps, gravity & fast travel',['icon','map'],
    'Use M or tap the minimap. Set a temporary pin to follow a mint arrow. Places → Cities and Teleports show the same public towns for everyone. Pin an unvisited city for directions. Choose Places → Save here to mark an outdoor spot. Teleport requires a lit waystone. Saved spots take you to that stone, except for exact harbor arrivals. Recall returns to your parked ship. Map → Places → Routes lists paid caravans, sailing links and free Agility passes. Depart from cities, towns and harbors.',
    {Teleport:'Lit waystone · Outdoors and out of combat',Supplies:'Guards → City hall · Taxed daily specialty bundles and provincial aid',Recharge:'24 real minutes shared by Teleport, Recall and waystones, even across reloads',Recall:'Return to your ship',Galaxy:'Take off → Ascend → Chart → Warp',Gravity:'Lower gravity lengthens dodges',Vesper:'Shuttle from the capital'},
    'Find waystones at the main settlements and a few remote crossings. A retired stone keeps its visit and your bookmarks. Travel to that spot on foot. A roadside fire sets a local checkpoint unless you have selected a region. Zoom in to find gold bridges over dark channels. You can wade in pale shallows. Cross deep water by bridge or sky drake. Listen for bubbling streams, quiet green lakes and waves at sea. Rain puddles dry up. Tap the bank to walk or tap water to fish. Leave combat and step outdoors to travel between waystones.',
    ['place-waystone','planet-vesper','quest-drive','ship-launch','ship-orbits','space-cruise','flight-pirate'])
  add('coop','Friends & co-op',['icon','portal'],
    'On World 1 press P and choose Trade beside a name to send a private offer. Review trade shows both sides before you accept. Select a pilot and choose Challenge to duel, or open Duel Arena → Quick match. Choose Wilderness for open PvP. Map → Teleports → Trade & raids takes you to the guild bank at Lantern Quay. For self-hosted co-op, run npm run friends and share the private invitation.',
    {Menu:'P or Menus → Friends','Heal pair':'Up to 12 HP each',Range:'90 steps in the same area',Cooldown:'30 seconds',Chat:'Nearby players, party or private messages between friends','Lantern Quay':'Each tree gives one Quay oak and each vein one Tide iron.'},
    'The host can read chat. Messages clear on disconnect. You follow the same story as in solo play. Your chapters, decisions and gear stay in your own Friends save. Leave the session to return to solo play.',
    ['shared-frontier','shared-market','shared-guild','shared-wilderness','shared-bank','guide-trials','skill-heal','guide-saves'])
  add('saves','Settings & local saves',['icon','gear'],
    'Open the cog or press Esc to change sound, zoom or graphics. Progress saves locally in the current browser. Different devices, browsers, hosts and ports keep separate voyages.',
    {Low:'30 FPS cap',High:'2× with sun shadows',Ultra:'3× with bloom',Auto:'Adjusts to frame rate',Fixed:'Hold your selected quality',Zoom:'85%, 100% or 120%'},
    'Use Settings → Export before a new game or clearing browser data. Import the JSON in solo play to restore it. Record the World number when reporting map issues.',
    ['guide-mobile','guide-coop'])
  add('mobile','Move to mobile',['icon','compass'],
    'On the computer, run npm start and open its local solo address. Connect both devices to the same trusted Wi-Fi. In Settings choose Move to mobile, tick Include a copy of world and choose Create link.',
    {Transfer:'One-time save copy','Claim window':'5 minutes',Network:'Local Wi-Fi over HTTP needs the computer running',Progress:'Separate after copying',Offline:'Install from trusted HTTPS and open the Home Screen app online. Wait for Bring a save to confirm that the solo game and wiki are ready offline.'},
    'Scan the QR code. On iPhone, tap Copy for app if you included a save. In Safari, use Share → Add to Home Screen and leave Open as Web App on. Launch Emberwake and paste the link in Bring a save. Choose Load here to play in Safari instead. Keep the link private and the computer running. Choose Stop sharing when finished.',
    ['guide-saves','guide-start'])
  return pages
}

// A few illustrated entries introduce different parts of the game before
// the full index. The order of the forge's numeric IDs stays stable.
const featured = [
  'guide-gullwake','guide-guilds','guide-trials','guide-thrones',
  'guide-harvesting','guide-combat','guide-travel','guide-weather','guide-hotbar',
  'guide-kingdoms','guide-five-orders','guide-skills','guide-landing-weather',
  'planet-0','guardian-0','place-palace','ship-moth','gear-1999','person-angel',
  'fish-11','place-inn','currency-darkMatter','planet-vesper','creature-slime','place-homestead',
]
function createCatalogue() {
  const pages = [...planetPages(),...guidePages(),...campaignGuide(),...bossGuide,...flightPages(),...worldPages(),...itemPages(),...rarePages(),...realmPages(),...professionPages(),...travelPages(),...weatherPages(),...adventurePages(),...buildPages(),...sharedPages(),...companionPages(),...Array.from({length:gearCount},(_,i)=>gearPage(i))]
  const lookup = new Map(pages.map(page=>[page.id,page]))
  const adventures=[...guildPages(),...challengePages(lookup)]
  for(const p of adventures)lookup.set(p.id,p)
  pages.unshift(...adventures)
  for(const p of culturePages()){
    const home=lookup.get(p.related[0])
    home.related=[p.id,...(home.related||[])]
    lookup.set(p.id,p)
    pages.push(p)
  }
  const highlights = featured.map(id=>lookup.get(id)).filter(Boolean)
  const first = new Set(highlights)
  return [...highlights,...pages.filter(page=>!first.has(page))]
}
export const catalogue = createCatalogue()
export const byId = new Map(catalogue.map(p=>[p.id,p]))
export const questTiers = [...new Set(catalogue.filter(p=>p.series==='Guild').map(p=>p.tier).filter(Boolean))]
export function seriesOf(p) {
  return p.series || (p.id.startsWith('kingdoms-')?'Story':p.id.startsWith('order-case-')?'Orders':'Other')
}
const normalize = text => String(text).normalize('NFKD').toLowerCase()
  .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
  .replace(/\bcow ?hides?\b/g,'cowhide').replace(/\barmour\b/g,'armor').replace(/\bhigh scores?\b/g,'highscore')
// Keep browsing independent of the full text index. On smaller devices
// normalizing thousands of recipes can otherwise hold up the first paint.
const index = new WeakMap()
function indexed(p){
  if(index.has(p))return index.get(p)
  const record={title:normalize(p.name),body:normalize([p.name,p.category,p.category==='Gear'?gearLabels[p.stats.Slot]:'',
    p.description,p.source,p.rumor,p.history,p.caption,...Object.entries(p.stats).flat(),questSeries[p.series],
    ...Object.entries(p.refs||{}).flatMap(([label,rows])=>[label,...rows.map(([text])=>text)]),
    ...(p.steps||[]).flatMap(step=>[step.text,step.guide])].join(' '))}
  index.set(p,record)
  return record
}
export function warmIndex(start,limit){
  const end=Math.min(start+limit,catalogue.length)
  for(let i=start;i<end;i++)indexed(catalogue[i])
  return end
}
const number = n => Number.isSafeInteger(Number(n)) && +n>0 ? Number(n) : 1

export function matchingEntries({q='',category='',slot='',rarity='',material='',series='',tier='',saved}={}) {
  const text = normalize(String(q).slice(0,100)), tokens = text.split(' ').filter(Boolean)
  const all = !category || category==='All'
  if(!tokens.length&&all)return catalogue
  const exact=[],prefix=[],names=[],others=[]
  for (const p of catalogue) {
    if (!all && (category==='Saved' ? !saved?.has(p.id) : p.category!==category)) continue
    if (category==='Gear' && ((slot && p.stats.Slot!==slot) || (rarity && p.stats.Rarity!==rarity) || (material && p.stats.Material!==material))) continue
    if (category==='Quests' && ((series && seriesOf(p)!==series) || (series==='Guild' && tier && tier!==p.tier))) continue
    if (!tokens.length) { others.push(p);continue }
    const {title,body}=indexed(p)
    if (title===text) exact.push(p)
    else if (title.startsWith(text)) prefix.push(p)
    else if (tokens.every(t=>title.includes(t))) names.push(p)
    else if (tokens.every(t=>body.includes(t))) others.push(p)
  }
  return [...exact,...prefix,...names,...others]
}
export function searchCatalogue({page=1,...filters}={}) {
  const matches=matchingEntries(filters)
  const count = matches.length, pages = Math.ceil(count/pageSize)
  const current = Math.min(number(page),pages || 1), start = (current-1)*pageSize
  return {entries:matches.slice(start,start+pageSize), count, page:current, pages}
}

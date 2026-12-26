import {companionPages} from './companions.js'
import {disciplines,tempo} from './disciplines.js'
import {professionPages} from './professions.js'
import {realmPages} from './realm-panel.js'
import {spacePages} from './space.js'
import {sharedPages} from './shared.js'
import {adventurePages} from './adventure.js'
import {buildPages} from './build.js'
import {rares,rareCost,rarePages} from './scarcity.js'
import { worlds } from './lore.js'
import { gravityAt, walkingSpeed, dodgeTime } from './orbit.js'
import { currencyNames } from './currency.js'
import { gearCount, gearInfo, materials, tiers } from './gear.js'
import { itemPages } from './wiki-items.js'
import { worldPages } from './wiki-world.js'
import { flightPages } from './dogfight.js'
import { nightRules } from './night.js'

const notes = [
  'Moth lands beside the rose meadows of an orchard world. Follow the road north for your first forge, or take the gold arrow to the village and look for Nell’s envelope.',
  'Fire runs between the foundries of Hell. Strong gravity cuts each roll short. Set a campfire near the vault and dodge the Iron Maw’s blazing cross on a diagonal.',
  'Heaven’s pools hang high above the old forges. The thin pull of the ground carries you farther with each dodge. Leave room to roll clear of the Heron’s falling stars.',
  'Beyond the last bright gate, the inhabitants of the Hush read their coins by touch. Watch for lamps in the dark and bring the fourth sigil back to Moth.',
]
const flightStats = state => {
  const g = gravityAt(state)
  return {Gravity:g+' g','Walking speed':Math.round(walkingSpeed(g))+' px/s','Dodge time':dodgeTime(g).toFixed(2)+' s',
    'Pistol velocity':tempo(state,disciplines.gun[0]).speed+' px/s'}
}

export function planetPages() {
  const pages = worlds.map((world,r) => ({
    id:'planet-'+r, name:world.name, category:'Planets', art:['planet',r],
    description:notes[r],
    stats:{Type:'Planet',Capital:world.town,Village:world.village,Guardian:world.boss,Currency:currencyNames[['bloom','hellfire','halo','darkGold'][r]],...flightStats({r})},
    source:r ? 'Recover the '+worlds[r-1].sigil+' in '+worlds[r-1].name+'. Use the warp drive and choose '+world.name+' in Galaxy.' :
      'Start a new voyage here. The first landing site is at 0, 0.',
    related:['place-capital-'+r,'place-village-'+r,'guardian-'+r],
  }))
  pages.push({
    id:'planet-vesper', name:'Vesper', category:'Planets', art:['planet',4],
    description:'A city of glass spires on a low-gravity moon. Find Oona west of the plaza, collect Dark Matter at the northwest still and tune the signal relay in the northeast.',
    stats:{Type:'Moon',Currency:currencyNames.darkMatter,'Vacuum still':'1 vial per game day per realm',...flightStats({r:0,inside:'moon'})},
    source:'Take the lunar shuttle east of the square in any capital. The shuttle south of the plaza returns to that capital.',
    related:['person-lunar','place-relay','currency-darkMatter'],
  })
  return pages
}

const stats = {attack:'Melee',magic:'Magic',gun:'Gun damage',defense:'Defense',wood:'Heartwood',ore:'Star ore'}
function gearPage(id) {
  const g = gearInfo(id), mat = materials[g.material], realm = worlds[g.realm].name
  const lines = {}
  for (const [k,v] of Object.entries(g.bonus)) lines[stats[k]] = '+'+(k==='defense'? Math.round(v*100)+'%' : v)
  const {cost:stock,coin:coins,crystal:aether}=tiers[g.tier]
  const bill = stock+' '+mat.name+' · '+coins+' crowns'+(aether ? ' · '+aether+' aether' : '')+Object.entries(rareCost(g.tier)).map(([id,n])=>' · '+n+' '+rares[id].name).join('')
  return {
    id:'gear-'+id, name:g.name, category:'Gear', art:['gear',id], description:mat.lore,
    stats:{Slot:g.slot==='pick'?'Pickaxe':g.type,Rarity:g.rarity,Level:g.level,Material:mat.name,...lines,Forge:bill,'Crafting XP':12+g.tier*6,Salvage:Math.max(1,Math.floor(stock/2))+' '+mat.name},
    source:'Choose '+mat.name+' in the Armory forge. Equipment from '+realm+' can also drop from enemies or chests there.',
    related:['material-'+g.material,'planet-'+g.realm,'place-forge'],
  }
}

export const slots = ['Sword','Gun','Staff','Armor','Charm','Pickaxe','Axe']
export const rarities = ['Common','Fine','Rare','Epic','Legendary']
export const categories = ['Guides','Planets','Places','Creatures','People','Quests','Ships','Gear','Supplies','Materials','Currency','Treasures','Gathering','Crafting','Fishing','Skills']
export const pageSize = 12

export function guidePages() {
  const pages = []
  function add(id,name,art,description,stats,source,related) {
    pages.push({id:'guide-'+id,name,category:'Guides',art,description,stats,source,related})
  }
  const n=nightRules
  const time=minutes=>String(minutes/60).padStart(2,'0')+':00'
  add('start','Getting started & controls',['entity','hero',0,0],
    'Walk north from Moth to find a town. Approach a door and interact to go inside. The shopkeeper waits at the back. Leave by the south door. Follow the gold arrow to Nell’s first letter.',
    {Move:'Click or tap ground, WASD, arrows or left stick',Interact:'Click a target, E or tap the prompt',Attack:'Click an enemy, Space or sword',Realm:'L',Construction:'Z',Survival:'X',Guard:'R',Sneak:'V',Backpack:'B',Journal:'J',Skills:'K',Pause:'Esc or cog'},
    'Hold the action button by a tree to keep chopping. Gather two heartwood before nightfall.',
    ['guide-night','guide-combat','quest-letters'])
  add('night','Day and night',['icon','moon'],
    'Watch the clock under the region name. After sunset, keep a fire close or head for the lights of a settlement. The first light of dawn banishes the night hunters.',
    {Sunset:time(n.dusk)+'–'+time(n.hunt),Danger:time(n.hunt)+'–'+time(n.dawn),Dawn:time(n.dawn)+'–'+time(n.sunrise),Clock:'2 game minutes per second','Full day':'12 minutes of play'},
    'Landing sites, settlements, player towns and interiors are safe from night spawns. Ordinary monsters can still guard a cave or a chest.',
    ['guide-shelter','place-inn','station-bunk'])
  add('shelter','Campfires & night demons',['entity','fire',0,0],
    'Press 6 or tap the fire slot to light a campfire. Return to full firelight to banish the demons and reset exposure. A nearby fire across a region boundary still counts.',
    {Fuel:'2 heartwood',Protection:n.shelter+' px','Light fades by':n.reach+' px','First hunter':n.grace+' seconds','Next hunter':'Every '+n.interval+' seconds',Limit:n.limit+' at once'},
    'Rain dims a fresh campfire over 18 seconds. The coals still protect you and brighten within 12 seconds of dry weather. Rest to heal, advance two hours and set a checkpoint. Your next quick fire in this area replaces the last one.',
    ['recipe-fire','creature-demon','guide-respawn'])
  add('combat','Weapons & special powers',['icon','sword'],
    'Open the Book of Magic with Y or its purple book icon. Inspect any spell or weapon, then equip one you have unlocked. Q cycles melee, shooting and magic. Use slot 7 for a crafted bow. F activates your special. Lower gravity slows attacks and projectiles. Ranged damage lands on impact.',
    {Blade:'Whirlwind · 69 px',Pistol:'Barrage · 158 px',Staff:'Starfall · 125 px','Special recharge':'5 s, or 2.5 s with tier 3 warp core',Dodge:'Shift or boots',Blink:'T or portal'},
    'Land hits to gain mastery in that style. A guardian trophy stays active after you leave its realm.',
    ['skill-sword','skill-gun','skill-staff','art-firewave','art-bow','guide-powers'])
  add('counter','Buying and selling',['icon','coin'],
    'Select a listing to inspect it before paying. At a striped market stall, switch to Sell to see the merchant’s offer for items in your backpack. The total updates as each unit changes local supply.',
    {Max:'Largest trade you can afford or supply',Prices:'Stock, local conditions, reputation and Diplomacy',Payment:'Crowns or the ingredients shown at the counter'},
    'Visit town stalls, a caravan or the Vesper broker. Bakers, smiths, innkeepers, healers and captains have specialty counters.')
  add('powers','Trophy powers & blessings',['specimen','trophy',2],
    'Each guardian grants a permanent power. For a temporary advantage, buy a blessing from a town merchant. Taking a new blessing replaces the previous one.',
    {'Keen edge':'+3 attack at the forge','Bell ward':'+10% defense at the chapel','Moon bun':'+15% speed at the bakery',Duration:'2 game hours'},
    'Check the timer beneath the clock. Find the four guardian powers in the Keepsakes tab.',
    ['trophy-0','trophy-1','trophy-2','trophy-3'])
  add('potions','Potions, food & healing',['icon','potion'],
    'Brew a tonic in Craft with two glowshrooms and one sunleaf. Drink it from quick slot 4. In a hurry, eat a raw glowshroom with slot 5. Tonics restore missing health. Meals can also relieve hunger at full health.',
    {Tonic:'36 HP',Glowshroom:'14 HP','Fish meals':'18–48 HP',Campfire:'Full health',Chapel:'Full health for 1 sunleaf'},
    'Bring a fresh catch to a fire, cook it and open Fish → Meals to eat. At Cooking level 2 add a leaf and a mushroom for glow stew.',
    ['item-potion','recipe-potion','item-shroom','meal-4'])
  add('gear','Gear, forging & salvage',['gear',1999],
    'Open Gear with G. In Forge, choose a material, slot, rarity and engraving. The preview shows bonuses and the minimum level. Forging spends your stock and crowns. Epic and Legendary designs need rare components. Check the preview for your exact bill.',
    {Designs:gearCount,Slots:slots.length,Materials:materials.length,Engravings:8,Rarities:rarities.length,'Gear defense cap':'45%'},
    'Equip one piece per slot. Salvage a spare copy for its original material. A trader’s seal increases the contents of matching forge crates.',
    ['place-forge','guide-money','guide-combat'])
  add('money','Wallet & exchange',['specimen','currency','bloom'],
    'Every fourth timber or ore harvest and every fourth kill earns local currency. Chests and guardians also pay out. Choose a lot size in Wallet to buy or sell for crowns. The displayed price covers the entire lot.',
    {Mints:5,'Lot sizes':'1, 5 or 10','Trader seal':'Better selling rates','Crate bonus':'+50% with a seal'},
    'Check the wallet in a backpack, market or ship. Guardians, expedition caches and the Vesper still yield Dark Matter.',
    ['place-still','currency-darkMatter','station-money'])
  add('housing','Housing & town building',['entity','house',1,0],
    'Find dry wilderness away from landmarks. Stand south of your plot, open Town with U and build a house. Your first home registers a waystone and a return point. Move to a fresh plot for each addition.',
    {House:'6 heartwood · 2 star ore · 10 crowns',Limit:'1 town per realm','Town size':'Up to 10 plots',Income:'Every 3 minutes of active play',Storage:'4 deliveries per business'},
    'Build a well to open the garden and inn. A market unlocks the forge. Return to town and open Ledger to collect supplies or sleep inside your house.',
    ['place-homestead','place-garden','guide-respawn'])
  add('respawn','Respawn & checkpoints',['entity','shrine',0,0],
    'A fall returns you to a safe point in your current realm with full health and your belongings. Use Town → Respawn to select home, a crafted camp or the ship landing.',
    {Town:'U',Camp:'Quick slot 6',Bunk:'4 hours of rest',Home:'8 hours of rest'},
    'Resting at a fire or sleeping in the cabin changes your checkpoint. A checkpoint in another realm defaults to the current landing site.',
    ['station-bunk','guide-housing','guide-shelter'])
  add('maps','Maps, gravity & fast travel',['icon','map'],
    'Use M or tap the minimap. Set a pin to follow a mint arrow in place of the gold story arrow. The pin clears on arrival. Light waystones in person to unlock fast travel.',
    {Recall:'Return to your ship',Galaxy:'Travel between worlds',Gravity:'Lower gravity lengthens dodges',Vesper:'Shuttle from the capital'},
    'Zoom in to find gold bridges over dark channels. You can wade in pale shallows. Cross deep water by bridge or sky drake. Listen for bubbling streams, quiet green lakes and waves at sea. Rain puddles dry up. Tap the bank to walk or tap water to fish. Leave combat and step outdoors to travel between waystones.',
    ['place-waystone','planet-vesper','quest-drive','flight-pirate'])
  add('coop','Friends & co-op',['icon','portal'],
    'Have the host start a friends server with npm run friends. Open the host’s address, enter a pilot name and the private invitation, then send another player a friend request.',
    {Menu:'P or Friends','Heal pair':'Up to 12 HP each',Range:'90 steps in the same area',Cooldown:'30 seconds',Chat:'Online friends only'},
    'The host can read chat. Messages clear on disconnect. Your co-op progress uses a separate local save. Leave the session to return to solo play.',
    ['skill-heal','guide-saves'])
  add('saves','Settings & local saves',['icon','gear'],
    'Open the cog or press Esc to change sound, zoom or graphics. Progress saves locally in the current browser. Different devices, browsers, hosts and ports keep separate voyages.',
    {Low:'30 FPS cap',High:'2× with sun shadows',Ultra:'3× with bloom',Auto:'Adjusts to frame rate',Fixed:'Hold your selected quality',Zoom:'85%, 100% or 120%'},
    'Use Settings → Export before a new game or clearing browser data. Import the JSON in solo play to restore it. Record the World number when reporting map issues.',
    ['guide-mobile','guide-coop'])
  add('mobile','Move to mobile',['icon','compass'],
    'On the computer, run npm start and open its local solo address. Connect both devices to the same trusted Wi-Fi. In Settings choose Move to mobile, tick Include a copy of world and choose Create link.',
    {Transfer:'One-time save copy','Claim window':'5 minutes',Network:'Local Wi-Fi over HTTP',Progress:'Separate after copying'},
    'Scan the QR code. On iPhone, tap Copy for app if you included a save. In Safari, use Share → Add to Home Screen and leave Open as Web App on. Launch Emberwake and paste the link in Bring a save. Choose Load here to play in Safari instead. Keep the link private and the computer running. Choose Stop sharing when finished.',
    ['guide-saves','guide-start'])
  return pages
}

// A few illustrated entries introduce different parts of the game before
// the full index. The order of the forge's numeric IDs stays stable.
const featured = [
  'planet-0','guardian-0','place-palace','ship-moth','gear-1999','person-angel',
  'fish-11','place-inn','currency-darkMatter','planet-vesper','creature-slime','place-homestead',
]
function createCatalogue() {
  const pages = [...planetPages(),...guidePages(),...flightPages(),...worldPages(),...itemPages(),...rarePages(),...realmPages(),...professionPages(),...spacePages(),...adventurePages(),...buildPages(),...sharedPages(),...companionPages(),...Array.from({length:gearCount},(_,i)=>gearPage(i))]
  const lookup = new Map(pages.map(page=>[page.id,page]))
  const highlights = featured.map(id=>lookup.get(id)).filter(Boolean)
  const first = new Set(highlights)
  return [...highlights,...pages.filter(page=>!first.has(page))]
}
export const catalogue = createCatalogue()
export const byId = new Map(catalogue.map(p=>[p.id,p]))
const normalize = text => String(text).normalize('NFKD').toLowerCase()
  .replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
const index = catalogue.map(p=>({
  page:p, title:normalize(p.name), body:normalize([p.name,p.category,p.description,p.source,...Object.entries(p.stats).flat()].join(' ')),
}))
const number = n => Number.isSafeInteger(Number(n)) && +n>0 ? Number(n) : 1

export function searchCatalogue({q='',category='',slot='',rarity='',material='',page=1,saved}={}) {
  const text = normalize(String(q).slice(0,100)), tokens = text.split(' ').filter(Boolean)
  const all = !category || category==='All'
  const exact=[],prefix=[],names=[],others=[]
  for (const {page:p,title,body} of index) {
    if (!all && (category==='Saved' ? !saved?.has(p.id) : p.category!==category)) continue
    if (category==='Gear' && ((slot && p.stats.Slot!==slot) || (rarity && p.stats.Rarity!==rarity) || (material && p.stats.Material!==material))) continue
    if (!tokens.length) others.push(p)
    else if (title===text) exact.push(p)
    else if (title.startsWith(text)) prefix.push(p)
    else if (tokens.every(t=>title.includes(t))) names.push(p)
    else if (tokens.every(t=>body.includes(t))) others.push(p)
  }
  const matches = [...exact,...prefix,...names,...others]
  const count = matches.length, pages = Math.ceil(count/pageSize)
  const current = Math.min(number(page),pages || 1), start = (current-1)*pageSize
  return {entries:matches.slice(start,start+pageSize), count, page:current, pages}
}

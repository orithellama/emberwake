import {fieldbookData} from './wilds.js'
import {areaAt,zoneKey} from './world.js'
import {skillLevel,skillThreshold} from './progression.js'
import {harvestMinutes,harvestRange} from './regrowth.js'

const illustrations=['bag','compass','warp','fire','flower','fish','sword','crown']

// Scan the seed, not the rendered zones. Opening a book must never count as
// visiting a region. Skip completed sites when suggesting another destination.
export function fieldEntries(game){
  const {s}=game,book=fieldbookData(game)
  const used=new Set(Object.keys(s.discoveries||{}).map(id=>id.split('#')[0]))
  const nearest=new Map()
  if(s.continent)for(let i=s.i-18;i<=s.i+18;i++)for(let j=s.j-18;j<=s.j+18;j++){
    const kind=areaAt(s.seed,s.r,i,j,true),d=(s.i-i)**2+(s.j-j)**2
    if((nearest.get(kind)?.d??Infinity)<=d||used.has(zoneKey(s.r,i,j)))continue
    nearest.set(kind,{d,point:[i,j]})
  }
  const route=book.sites.map((site,index)=>{
    const level=skillLevel(site.xp),found=!!site.fragment
    const target=nearest.get(site.kind)?.point
    const shortcut=level>=2?site.shortcut+' for 10 extra crowns.':
      'Reach '+site.skill+' Lv. 2 to skip the puzzle for 10 extra crowns. '+(skillThreshold(2)-site.xp)+' XP to go.'
    return {id:'field-'+site.kind,site:site.kind,title:site.name,status:found?'Stamped':'Missing stamp',
      art:illustrations[index],type:'Site '+(index+1)+' of 8',objective:site.name,target,
      detail:found?'You recovered this fragment of Nell’s letter.':'Find the mint question mark and solve the puzzle to collect this fragment.',
      facts:[['Scene',site.opening],['Shortcut',shortcut],['Rewards',site.rewards.join(' · ')]],
      signature:site.fragment}
  })
  return [{title:'Nell’s lost letter',art:'mail',picture:'letter',type:'Side quest',status:book.found+'/8 fragments',
    objective:book.found===8?'Letter restored':'Recover eight fragments',detail:book.note,
    stamps:book.sites,signature:book.found===8?book.text:''},...route]
}

const guides=[
  ['First steps','compass','hero','Meet the child at the wreck','Every journey begins beside Moth on Bloomreach. Follow the gold arrow to your next mission. Clear any mint pin to see it again.',[
    ['Move','Click or tap the ground. WASD, arrow keys or the left stick cancel the route. Select a person, enemy or resource to approach and act.'],
    ['Interact','Press E or tap the action prompt. Take the north road from your ship to reach town. Enter a shop at its door, talk to the keeper at the back and leave through the south door.'],
    ['Journal','Open J → Story to follow the six acts, review your choices or take a commission from one of the five orders. Look for optional letters in villages. Solve encounters marked with a mint question mark to fill the Fieldbook.'],
    ['Bloomreach','From the ship, head north through green forests to the snowy peaks. Look west for dark elf woods, east for the jungle and south for the dunes. M opens the map.'],
    ['Menus','Press N or tap the grid to see all menus. Back returns to your previous panel. Esc pauses or closes a menu. P opens Friends. H opens this guide.']
  ]],
  ['Combat','sword','guardian','Prepare your attacks','Open the fighting book with Y. Choose a weapon, a spell, a special and a movement skill.',[
    ['Hunting grounds','Use M → Train to find veteran packs. Ranks I to IV start at 8, 12, 18 and 26 regions. Ordinary enemies return after five minutes of play once you move clear. Lair bosses stay defeated.'],
    ['Attack','Hold Space or the attack button. Q cycles Melee, Gun, Magic and Ranged once you have a bow or crossbow. The default ranged slot is 7.'],
    ['Magic','Choose one of ten schools, then a rank. Set your main spell for Space and a separate Quick spell on the hotbar. Wands cast in 20% less time for 15% less damage per hit. Switching between wands and staves keeps both selections.'],
    ['Crossbows & shields','Forge a crossbow for heavy bolts and the Pinning shot special. At Archery 6 you can use this technique with any bow. Equip a shield in your left hand to reduce damage and guard for 10 stamina instead of 14.'],
    ['Abilities','Slot 8 casts your quick spell by default. F activates your special. T uses your movement skill. Shift or the boots button dodges independently.'],
    ['Defense','R guards and parries. V toggles sneaking. Low gravity slows projectile travel and attacks but lengthens dodges.']
  ]],
  ['Survival','heart','fire','Stay fed, hydrated and warm','Open Survival with X. Use Needs to drink water or prepare a restorative drink.',[
    ['Recovery','After five minutes out of combat, recover 1% of max HP every 10 seconds, at least 1 HP. Enemy pursuit, attacks and damage restart the wait. Gathering is safe.'],
    ['Drink','Choose Survival → Needs → Water flask → Refill flask in town, aboard ship, in shallow water, in rain or near a generator. Water lowers thirst by 55. Ion fizz uses one drink and one aether to lower thirst by 80 and restore 35 mana.'],
    ['Night','Hunters appear from 20:00 to 05:00 after 12 seconds of exposure, or 8 under a blood moon. Sidestep a night demon’s charge, then leave the marked circle.'],
    ['Hell Beast','A Hell Beast can replace a night demon. Escape between the blast circles. Below half health it can strike again. Look for the Staff of Hell and Hellgun in Collection → Night.'],
    ['Shelter','Towns prevent new spawns. Guards shoot ordinary pursuers, but a Hell Beast can follow you past them. Go indoors or approach a fire or generator to banish hunters. Light a campfire with two wood (default slot 6). Rest there to heal and save a checkpoint.']
  ]],
  ['Tools & fishing','fish','villager','Gather and cook supplies','Use quick slots 1–8 to change tools, heal or make camp.',[
    ['Edit hotbar','Open Menus → Hotbar and choose a slot, or edit it directly with a right-click or long press. Pick an action. Choosing one already on the bar swaps the two shortcuts.'],
    ['Mana potion','Brew 1 aether and 2 flowers in Craft → Camp or buy a potion at a general store. Drink from your backpack or put it on the hotbar to restore 40% of maximum mana.'],
    ['Harvest','Hold E or the action button for four or five chops to fell a tree. Each tree, log or vein gives one piece of the named material. Skill levels, tools and kits add XP when you finish a tree or vein.'],
    ['Refine','Select timber or ordinary ore in Backpack → Refine → Refine one. You spend one piece to make forge stock. Refined ore has a 25% chance to give aether.'],
    ['Harvest log','Open My courier → Collection → Harvests for wood and ore locations, return times and lifetime counts.'],
    ['Grow','Stand on open ground off the road. Choose a native specimen in Craft → Nature → Plant here. Use Pin bed to find it again. Water after harvesting. Plants take 6–8 game hours and trees take 12.'],
    ['Process','In Craft → Nature, use the exact species to make workshop supplies for 12 Crafting XP. Check the recipe before using your last cutting.'],
    ['Regrowth','Heartwood returns in '+harvestMinutes('tree','wood')+' minutes. Trees and veins take '+harvestRange('tree')+' minutes, loose logs and wild plants '+harvestRange('log')+'. Step off the spot to let them return. Paid land clearance is permanent.'],
    ['Fish','Tap water or press E repeatedly by the shore to set up to three lines. You can walk away while they fish.'],
    ['Collect','Tap a rod or float to reel in early. Backpack → Fish → Lines shows ready catches. Ditch rod sacrifices the rod and its catch. Rebuild it for 2 wood and 1 ore. After a bite, press E nearby and cook the catch by a campfire.']
  ]],
  ['Gear & skills','bag','chest','Manage your backpack','B opens Items, Gear, Craft, Fish and Wallet. C opens crafting directly.',[
    ['Pack','Identical items stack. Worn gear takes no space. Use Upgrade to expand from 28 to 70 slots in six steps. The first costs 260 crowns at level 3.'],
    ['Equip','Open G → Equipped. Tap the courier to rotate. Ready one weapon per style. Only the weapon marked by the mint diamond contributes stats and max mana. Menus → Relics shows your keepsakes and guardian powers.'],
    ['Outfits','G → Forge → Outfits previews 15 sets. Choose a role, set and piece. Check the green gains, red losses and skill level before forging. Wear pieces separately or combine sets.'],
    ['Storage','Salvage spare gear or drop it. To store items, find the gold coin on the map and visit Crown Bank in any city or village.'],
    ['Trade','Compare offers at striped market stalls. Specialists pay more for matching gear. Check the trader’s purse, then choose Sell → Negotiate to ask for more.'],
    ['Skills','Press K or choose Menus → Skills and open any skill for its level 1–99 guide. Choose Unlocks only to see rewards. Each profession unlocks a supply recipe at level 2.']
  ]],
  ['Map & towns','map','shrine','Find a route home','Open M to set a pin. In Places, name and save exact spots or search explored towns.',[
    ['Teleport','Light a waystone in person to teleport there. Saved points use that stone except in the landing harbor. Recall takes you to the ship. Both share a 24 minute recharge.'],
    ['Routes','From a town or harbor, open M → Places → Routes. Pay for a caravan, sail between ports or train Agility for free shortcuts. Trips advance the world clock.'],
    ['City hall','Ask a guard about local laws, specialty goods and daily relief. Aid a town to lower taxes and learn a local secret. War can shut a caravan road.'],
    ['Crossings','Wade in shallow water. Follow deep channels to a bridge.'],
    ['Building','Press L to build a camp or start a permanent settlement. Growth shows the path to a city. Press U to manage your land or choose where to respawn.'],
    ['Expeditions','Look for quarries and ruins outside the city. Defeat every foe on each of five floors. Collect the Scroll of Escape for a 100% clear and use it in J → Dungeons to return to the entrance.']
  ]],
  ['Spaceflight','warp','ship','Repair Moth and take off','Complete Act I and recover the Seed Sigil from the Briar Stag. Craft a warp drive with 3 wood, 2 ore and 1 aether. Press E near Moth and choose Board for the cabin or Take off for flight.',[
    ['Take off','Use Menus → Take off near your repaired ship. A warp core lets you launch remotely from safe ground. The Ship marker on your map shows where you parked.'],
    ['Hover','Fly over the terrain with WASD or the stick. Press E to land on open, dry ground away from enemies. Press Space or tap Ascend to enter orbit.'],
    ['Chart','Plot a flight to any orbit. Choose Warp to travel to an unlocked story world. Follow the star to your next story mission. Check Locked for the required chapter or kit.'],
    ['Cruise','Long routes accelerate automatically. For manual cruise, steer and hold Shift or Boost for 1.25 seconds. Check your fuel on the chart. Ship → Refine aether restores 35 fuel.'],
    ['Outposts','Register at an outpost, then survey the nearby planet. File all three readings at that outpost for crowns and permanently free fuel and repairs there.'],
    ['Return','Select Home in orbit to fly back to your campaign world. Choose Descend, then Land to continue on foot.'],
    ['Hangar','Open Menus → Ships. Select a hull and tap View cabin before buying. Moth is yours from the start. Switching between ships you own is free.'],
    ['Engineering','Menus → Ship upgrades shows eight modules with three tiers each. All ships share the upgrades you install.'],
    ['Pirates','Steer past comets with WASD. Hold Space to shoot and press Shift to dash. On mobile use the flight stick, Fire and Dash.'],
    ['Boarding','Disable all three ships, board the pirate vessel, cross both relays and reach the treasury.'],
    ['Gravity','Lower gravity makes you faster on foot and extends your dodge.']
  ]]
]
export const guideEntries=()=>guides.map(([title,art,picture,objective,detail,facts],i)=>({
  title,art,picture,objective,detail,facts,type:'Field guide',status:'Lesson '+(i+1)
}))

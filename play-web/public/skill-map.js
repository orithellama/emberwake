import {areaName,region,zoneKey,W,H} from './world.js'
import {surveyWorks} from './charters.js'
import {rank,trades,label} from './professions.js'
import {skillName} from './score-skills.js'
import {pad} from './airfield.js'
import {guildSites} from './guild.js'
import {rawId,harvestStack,available} from './harvests.js'
import {woodBlock,woodLevel} from './harvest-levels.js'
import {nativeCrops,plots,plotLabel} from './nursery.js'
import {habitat} from './frontier-ecology.js'
import {waterKind} from './art/continents.js'
import {rodWorld} from './fishing.js'
import {masterAt,slayerSites} from './slayer.js'
import {slayerTarget} from './slayer-data.js'

// Look up existing facilities and contracts. Opening the atlas must never
// generate a playable zone, reveal fog, or advance a trade or a quest.
export function publicWorks(s){
  return s.realms[s.r].sites.map((site,index)=>{
    const job=surveyWorks(s,index)
    const distance=Math.hypot((site.i-s.i)*W-s.x,(site.j-s.j)*H-s.y)
    return {...job,site,distance,index,open:!!site.health&&!job.wait}
  }).sort((a,b)=>Number(b.open)-Number(a.open)||a.distance-b.distance)
}

const art={...Object.fromEntries(trades.map(t=>[t.id,t.art])),fire:'fire',craft:'hammer',combat:'sword'}

// A rod is a saved catch location, not a region descriptor. Probe water
// only when the player has no local line and the map has no shore selected.
function waterIn(z){
  for(const x of [0,100,-100,200,-200])for(const y of [0,-84,84,-168,168]){
    if(waterKind(z,x,y))return true
  }
  return false
}

// Directions are relative to the center of the landing. Loose logs of
// any species need only level 1. Standing trees have individual gates.
function timberGuide(s,landing){
  const need=Math.max(0,2-available(s,'wood'))
  const ready='You have two timber.'
  if(!landing)return {
    wood:'Pick up fallen logs for 8 Woodcutting XP each, or chop a tree within your level.',
    fire:need?'Gather '+need+' fallen '+(need===1?'log.':'logs.'):ready
  }
  const logs=[],trees=[]
  for(const o of landing.objects){
    if(o.gone||o.story)continue
    if(o.kind==='log')logs.push(o)
    if(o.kind==='tree'){
      const id=harvestStack(s,o)
      if(!woodBlock(s,id))trees.push({x:o.x,y:o.y,id,level:woodLevel(id)})
    }
  }
  trees.sort((a,b)=>b.level-a.level)
  const where=o=>(Math.abs(o.y)<45?'':o.y<0?'north':'south')+(Math.abs(o.x)<45?'':o.x<0?'west':'east')||'center'
  const fallen=n=>'Pick up '+(n===1?'a fallen log':'fallen logs')+' ('+logs.slice(0,n).map(where).join(', ')+')'
  const chop=o=>'Chop '+label(o.id)+' ('+where(o)+')'
  const wait='Wait for fallen logs to return.'
  const wood=[]
  if(logs.length)wood.push(fallen(logs.length)+' for 8 Woodcutting XP each.')
  if(trees.length)wood.push(chop(trees[0])+' at Woodcutting '+trees[0].level+'. The last chop grants XP.')
  const fire=[]
  if(!need)fire.push(ready)
  if(need&&logs.length)fire.push(fallen(Math.min(need,logs.length))+'.')
  for(const tree of trees.slice(0,Math.max(0,need-logs.length)))fire.push(chop(tree)+'.')
  if(need>logs.length+trees.length)fire.push(wait)
  return {wood:wood.join(' ')||wait,fire:fire.join(' ')}
}

export function skillDestinations(game,hunt,water){
  const {s,goals}=game
  const here=(i,j)=>region(s.seed,s.r,i,j,s.frontier)
  function nearby(test,limit=12){
    for(let d=1;d<=limit;d++)for(let k=-d;k<d;k++){
      for(const [x,y] of [[k,-d],[d,k],[-k,d],[-d,-k]]){
        const z=here(s.i+x,s.j+y)
        if(test(z))return z
      }
    }
  }
  const harbor=here(0,0),city=here(...goals.city),ship=pad(s),cave=here(...goals.cave)
  const shipZone=here(ship.i,ship.j),haven=here(0,-1)
  const survey=Number.isInteger(s.frontier),guild=!s.r&&!survey
  const planet=s.inside==='moon'?{...s,inside:''}:s
  const resource=node=>label(rawId(planet,node))
  const bloom=resource('flower'),mushroom=resource('shroom'),ore=resource('ore')
  const estate=s.estates?.[s.r]
  const wild=z=>z.type===z.biome&&!(estate?.i===z.i&&estate.j===z.j)&&habitat(z).some(e=>!e.lair)
  const hunting=hunt&&wild(hunt)?hunt:nearby(wild)||cave
  const world=survey?'planet'+s.frontier:'realm'+s.r
  const rod=s.fishing.lines.find(l=>rodWorld(l)===world)
  const pond=rod?here(rod.i,rod.j):water&&waterIn(water)?water:nearby(waterIn)||harbor
  const fresh=z=>!s.seen[z.key]
  const sky=nearby(fresh,32)
  const exploreCave=fresh(cave)||!s.seen[zoneKey(s.r,cave.i,cave.j,'cave')]
  const ruins=exploreCave?cave:nearby(z=>fresh(z)&&['shipwreck','graveyard','dungeon'].includes(z.type),32)
  const list=[]
  function add(id,z,hint){
    const name=s.realms[s.r].sites.find(p=>p.i===z.i&&p.j===z.j)?.name||areaName(z)
    list.push({id,z,name,title:skillName(id),art:art[id],level:rank(s,id),hint})
  }
  for(const work of publicWorks(s)){
    const {site}=work
    const status=work.open?'':!site.health?'Relief needed. ':work.issue+'. '
    add('construction',here(site.i,site.j),status+work.name+' · '+work.detail+' · War & aid → Public works')
    list.at(-1).work=work
  }
  const timber=timberGuide(planet,game.zones?.get(harbor.key))
  add('woodcutting',harbor,timber.wood)
  add('fire',harbor,timber.fire+' On clear, dry ground choose Craft → Camp → Light a campfire for 15 Firemaking XP.')
  add('mining',guild?here(...guildSites.copper):harbor,guild?
    'Mine the guild copper seams west of the landing. The final strike gives 12 base Mining XP.':
    'Mine '+ore+' near the landing. The final strike gives 8 base Mining XP.')
  add('herbalism',harbor,'Gather wild '+bloom+' or '+mushroom+' around the landing for 8 Herbalism XP per harvest.')
  add('fishing',pond,rod?'Return to rod '+rod.n+(rod.inside?' inside the '+rod.inside:'')+'. Collect the catch after a bite for Fishing XP.':
    'Stand on the bank and cast into nearby water. Return after a bite to collect the fish and earn Fishing XP.')
  add('cooking',harbor,'Bring a fresh catch to the landing fire. Stand beside it and cook the fish for Cooking XP.')
  const beds=plots(planet)
  const bed=beds.find(b=>b.due&&b.due<=s.minutes)||beds[0]
  if(bed)add('farming',here(bed.i,bed.j),nativeCrops(planet).get(bed.id).name+' · '+plotLabel(planet,bed)+'. Harvest the ripe bed for Farming XP.')
  else add('farming',harbor,'Gather one '+bloom+'. On open ground off the road, plant it in Craft → Nature with a full flask. Harvest the bed for Farming XP.')
  add('smithing',city,'Visit the forge with refined metal and crowns. Forge a piece of equipment for Smithing XP.')
  add('craft',haven,'Solve the library’s Daily riddle for 10 Crafting XP. You can also make equipment in Craft → Equipment.')
  add('tailoring',harbor,'Gather three flowers and one timber. Sew a Fleece cloak in Survival → Kit. For more XP, tan cowhide in the Guild workshop.')
  add('alchemy',harbor,'Gather 2 × '+mushroom+' and 1 × '+bloom+'. Choose Craft → Camp → Brew a tonic for 15 Alchemy XP.')
  add('enchanting',harbor,'Mine '+ore+' here and refine it in Backpack → Refine. Each aether find grants 12 Enchanting XP.')
  add('diplomacy',city,'Buy or sell supplies at the market. Negotiate a higher selling price for extra Diplomacy XP.')
  add('stealth',hunting,'Press V or choose Survival → Combat → Guard & stealth. Sneak behind an unaware foe and strike with a sword for 8 Stealth XP.')
  add('hunting',hunting,'Defeat local monsters for Hunting XP. Report the local hunt outdoors in '+areaName(city)+' through Field jobs.')
  add('swordsmanship',hunting,'Land sword strikes on the local patrol. Hits train Swordsmanship even before the enemy falls.')
  add('archery',hunting,'Hit a patrol with a bow or crossbow. Each hit trains Archery.')
  add('marksmanship',hunting,'Draw your pistol in Skills → Marksmanship → Activities. Gun hits train Marksmanship.')
  const task=slayerTarget(s),contract=task?.id
  const master=task?.done&&task.master&&masterAt(s,task.master)
  const pinnedMaster=!task&&s.pin?.quest==='slayer'&&s.pin.r===s.r&&['harbor','village','city']
    .map(key=>masterAt(s,key)).find(m=>m.i===s.pin.i&&m.j===s.pin.j)
  const grounds=slayerSites(s,task)
  const target=grounds.find(p=>s.pin?.quest==='slayer'&&s.pin.i===p.i&&s.pin.j===p.j)||grounds[0]
  if(pinnedMaster)add('slayer',here(pinnedMaster.i,pinnedMaster.j),'Visit '+pinnedMaster.name+' near the main road. '+pinnedMaster.title+' · '+pinnedMaster.brief)
  else if(master)add('slayer',here(master.i,master.j),task.name+' complete. Talk to Slayer master '+master.name+' near the main road to collect your pay.')
  else if(target)add('slayer',here(target.i,target.j),task.name+' · '+task.count+' / '+task.need+' · '+target.name+' · '+target.targets+'. Open Skills → Slayer → Activities for more hunting grounds.')
  else add('slayer',hunting,task?.done?'Contract complete. Collect your pay in Skills → Slayer → Activities.':
    contract==='quarry'?'In Skills → Slayer → Activities, spend one bait to lure the Pale Collector in the wild.':
    contract==='night'?'Hunt night demons beyond the firelight. Collect your pay in Skills → Slayer → Activities.':
    contract==='elite'?'Hunt five veterans, elites or guardians. Use Train → Hunts to locate veterans. Collect your pay in Skills → Slayer → Activities.':
    'Accept Road patrol in Skills → Slayer → Activities and defeat three monsters. Visit Masters to track a landing, village or capital contract.')
  add('necromancy',hunting,'Defeat a monster for a soul fragment. In Skills → Necromancy → Activities, bind a shade to strike alongside you.')
  add('agility',haven,'Travel here on foot outdoors. Every 200 pixels earns Agility XP. See Map → Places → Routes for shortcuts.')
  const theft=rank(s,'thieving')
  add('thieving',theft>=3?city:harbor,theft>=8?'Stand near the city bank. In Skills → Thieving → Activities, crack a vault lock for 85 XP.':
    theft>=3?'Stand near the market. In Skills → Thieving → Activities, open a market till for 36 XP.':
    'Stand near a villager. In Skills → Thieving → Activities, lift a purse. Wait 15 seconds of play before trying again.')
  add('prayer',harbor,'Gather one '+bloom+'. Stand by the waystone west of the ship and light a candle in Skills → Prayer → Activities.')
  add('fletching',harbor,'Bring one timber from a fallen log or an unlocked tree. Choose Skills → Fletching → Activities → Cut arrows to make a quiver for 12 XP.')
  add('sailing',harbor,'Choose Skills → Sailing → Activities and launch a fishing boat for two timber. Return to unload your catch after 30 seconds of play.')
  add('medicine',harbor,'Gather one '+bloom+'. While hurt, choose Skills → Medicine → Activities → Apply bandage for 12 XP.')
  add('magic',hunting,'Equip a staff or wand and hit a patrol with spells. Each Magic level raises maximum mana.')
  add('defense',hunting,'Face an incoming attack and press R to guard it. Parry just before impact for extra Defense XP.')
  add('combat',hunting,'Defeat monsters to gain Combat XP. Follow the attack warnings and dodge before they strike.')
  add('summoning',hunting,'Defeat night demons beyond the firelight for 12 Summoning XP each. '+
    ([9,12,14].includes(s.frontier)?'Night lasts all day here.':'They hunt from 20:00 until 05:00.'))
  add('archaeology',ruins||cave,exploreCave?'Enter the cave. First visits to the entrance and the interior each grant 12 Archaeology XP.':
    ruins?'Visit this unexplored site for 12 Archaeology XP. New caves, vaults, shipwrecks and graveyards count.':
    'Look for unexplored caves, vaults, shipwrecks and graveyards. First visits grant 12 Archaeology XP.')
  add('engineering',shipZone,'Fit a module in Ships → Ship upgrades. In orbit, refine aether into fuel or patch the hull for Engineering XP.')
  add('piloting',shipZone,'Take off in a repaired ship and fly under power in orbit. Distance traveled with fuel and a working engine earns Piloting XP.')
  add('robotics',harbor,'Mine two ore. Bring three parts and assemble a Tinker beetle in Companions → Hatch & build. Explore new regions with it fed.')
  add('astronomy',sky||shipZone,sky?'Enter this unexplored outdoor region for 4 Astronomy XP. Each region counts once.':
    'Fly beyond the explored area and land in a new outdoor region. Each first visit grants 4 Astronomy XP.')
  return list
}

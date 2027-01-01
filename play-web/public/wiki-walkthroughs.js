// The wiki shares the campaign's inexpensive region lookups. No terrain,
// renderer, save or running game is needed to find a marker.
import {campaign,acts,placeName,orders,rewardText,firstVisit} from './kingdoms.js'
import {worlds} from './lore.js'
import {planetSeed} from './frontier.js'
import {surveys} from './starfields.js'
import {layout,region,areaName} from './world.js'
import {trail} from './trail.js'
import {storyBosses,realmBosses} from './boss-roster.js'
import {branches,duty,cacheSite} from './orders.js'
import {guildQuests,guildRecipes,guildLabel} from './guild-data.js'
import {stories} from './lodge-data.js'
import {thrones} from './mythics.js'
import {trophies} from './bosses.js'
import {raidQuests,encounterSites} from './encounter-sites.js'

const seed=413
function surface(world){
  if(world<4)return {seed,r:world,i:0,j:0}
  const frontier=world-4
  return {seed:planetSeed(seed,frontier),r:surveys[frontier].palette,frontier,i:0,j:0}
}

// Atlas coordinates increase northwards. Simulation rows increase southwards.
const coordinates=([i,j])=>'('+i+', '+(-j)+')'
function bearing([i,j]){
  const directions=[]
  const distance=n=>Math.abs(n)===1?'one region':Math.abs(n)+' regions'
  if(j)directions.push(distance(j)+(j<0?' north':' south'))
  if(i)directions.push(distance(i)+(i<0?' west':' east'))
  return directions.join(' and ')
}
function landmark(world,pos){
  const s=surface(world)
  const z=region(s.seed,s.r,...pos,s.frontier)
  const name=z.type==='harbor'&&world<4?'Landing pad':areaName(z)
  return name+' '+coordinates(pos)
}
function position(world,site){
  if(site==='harbor')return [0,0]
  const s=surface(world)
  return layout(s.seed,s.r,true)[site]||trail(s,site,64)
}
const at=(world,site)=>landmark(world,position(world,site))
const route=(world,location,steps,reward)=>({world,location,steps,reward})
function travel(world,gate=firstVisit(world)){
  if(!world)return 'Start beside Moth in Bloomreach. Clear any mint pin on M so the gold arrow follows J → Story.'
  const kit=[11,14].includes(world)?' Buy a gas mask in Ship → Kit for 32 crowns and 3 ore before landing.':''
  const chart=world<4?'choose Warp to '+placeName(world):'find '+placeName(world)+' by biome, fly to orbit and land on dry ground'
  const launch=gate===21?'Craft the warp drive in Backpack → Craft, then take off beside Moth':'Take off and ascend'
  return 'Finish chapter '+gate+'. '+launch+'.'+kit+' In Chart, '+chart+'.'
}
function approach(e,i,pos){
  const prev=campaign[i-1]
  if(!i)return travel(0)
  if(prev.world!==e.world)return travel(e.world,i)
  const from=position(prev.world,prev.place)
  const heading=bearing([pos[0]-from[0],pos[1]-from[1]])
  if(!heading){
    if(prev.depth&&e.depth>prev.depth)return 'Stay in the same expedition. Take the next staircase after clearing B'+prev.depth+'.'
    return 'Stay in the same region after “'+prev.name+'”. Look for the new gold objective.'
  }
  return (prev.depth||prev.guardian?'Return to the surface. ':'')+'From '+landmark(e.world,from)+', go '+heading+'. Follow the gold arrow to the marker.'
}
const gathering={
  tree:'Fell whole trees with E. Each tree counts once, regardless of how much timber drops.',
  ore:'Break ordinary ore veins with E. Count the veins you finish, even if a single one yields several pieces.',
  flower:'Pick wild flowers with E. Flowers already in your pack give no progress.',
  catch:'Wade into water and press E to cast. Wait for the float to bob, then use E beside it to land the fish. Leave space in your pack.',
  defeat:'Head beyond the settlement and defeat roaming enemies. Watch the counter in the story journal.'
}
const waterTasks={
  turtle:['At Tangled hatchling, leave the sub if you brought one. Swim to the net and choose Free turtle.',
    'Swim slowly to the Turtle nursery. Wait for the turtle to catch up, then choose Release turtle.'],
  beacon:['Use the dive chart to locate the Tidal dynamo and Dark lighthouse in the same district. Plan the crossing before collecting a charge.',
    'Charge the lamp at the dynamo and light the beacon within 14 seconds. Return to the dynamo for another charge if time runs out.'],
  vault:['Leave the submarine to enter the Ghost frigate. Recover its chart and head to the Prism vault in that same district.',
    'Ping sonar with Space close to the vault. When the signal locks, interact to claim the treasure.']
}
const choices={
  child:'Breaking the cordon adds a patrol to each village raid. Hide the child or hand her to Ives for an easier defence.',
  banner:'Request the royal escort to reduce the size of the next village raids.',
  siege:'Hold the wall to cut the size of the next attack in Furnace Row.',
  fleet:'Growing the fleet reduces the force at Aureole.',
  mercy:'Freeing the prisoners buys help in the final defence.'
}
// stageChapter places three labelled shrines around the district, rotating
// their labels by planet seed and chapter index. Allow for local obstacles.
function switchOrder(world,step){
  return [
    ['east','north','southwest'],
    ['north','southwest','east'],
    ['east','southwest','north']
  ][(surface(world).seed+step)%3]
}
function chapterRoute(i){
  const e=campaign[i],w=e.world,pos=position(w,e.place)
  const target=landmark(w,pos)+(e.depth?' · B'+e.depth:e.guardian?' · The Sealed Vault':'')
  const steps=[]
  const reward=[rewardText(e)]
  if(e.kit)steps.push('In orbit, open Ship → Kit. '+(e.kit==='dive'?'Buy the diving suit for 45 crowns, 4 ore and 1 aether. Owning the submarine also qualifies.':'Buy the submarine for 160 crowns, 12 ore, 4 aether and 1 star glass. File a distant outpost survey for the glass.'))
  if(!e.water||campaign[i-1]?.world!==w)steps.push(approach(e,i,pos))
  if(campaign[i-1]?.world!==w&&bearing(pos))steps.push('From the original pad at (0, 0), head '+bearing(pos)+' to '+landmark(w,pos)+'.')
  if(e.depth){
    if(e.depth>=3)steps.push('Bring air or a pressure suit. Oxygen starts draining on B3 outside shelter.')
    if(campaign[i-1]?.world!==w||campaign[i-1]?.place!==e.place||!campaign[i-1]?.depth)
      steps.push('Use the expedition entrance at '+landmark(w,pos)+' and choose Descend. Clear every patrol to open the stairs down to B'+e.depth+'.')
    steps.push('On B'+e.depth+', defeat every enemy before interacting with the chapter marker. Check J → Dungeons for stragglers.')
  }
  if(e.boss||e.guardian){
    const boss=e.guardian?realmBosses[w]:storyBosses[e.boss]
    if(e.guardian)steps.push('Enter Warden’s Gate with E. Completing “'+campaign[i-1].name+'” wakes the guardian. If it is asleep, check J → Story.')
    steps.push(boss.name+' has '+boss.hp.toLocaleString('en-US')+' HP. Watch for '+boss.moves.join(' → ')+'.')
    steps.push(boss.cue+' A successful parry gives you 1.4 seconds to land extra damage.')
    if(e.guardian){
      steps.push('The chapter advances on the killing blow. You receive the '+worlds[w].sigil+' and '+trophies[w].name+'. Collect the gear and 3 aether before leaving the vault.')
      reward.push(worlds[w].sigil,trophies[w].name+' · '+trophies[w].power)
      if(!w)steps.push('Open Backpack → Craft and spend 3 wood, 2 ordinary ore and 1 aether on the warp drive. Return to Moth to take off.')
    }else steps.push('Collect the drops, then follow the arrow back to the story marker. Press E and choose Search the fallen to finish.')
  }else if(e.waves){
    steps.push('Find the gold circle just southeast of the district centre. Each of the '+e.waves+' waves needs 8 seconds inside. You can step away to dodge and resume the timer by returning.')
    steps.push('Pick off archers first and sidestep the lancer’s rush. Every marked attacker must fall before the wave advances.')
    steps.push('After “Secured” appears, inspect the post with E and choose Continue.')
  }else if(e.sequence){
    steps.push('Look for three switches around the centre of the '+(e.depth?'floor':'district')+'. The arrow picks the nearest one, so check each label before pressing E.')
    const directions=switchOrder(w,i)
    for(const [index,name] of e.sequence.entries()){
      const end=[' first. A wrong switch resets the sequence.',' second.',' last to complete the circuit.'][index]
      steps.push('Activate “'+name+'” on the '+directions[index]+' side'+end)
    }
  }else if(e.stealth){
    steps.push('Stay outdoors and approach the Fuse box southwest of centre between sweeps of the two lamps. If spotted, move out of the beam and wait 3 seconds for the alarm to clear.')
    steps.push('Press E at the fuse box. Dash northeast to the Enter marker before the 12-second blackout ends. If it locks, cut the power again.')
    steps.push('Use E at the entrance and choose Continue.')
  }else if(e.options){
    steps.push(!i?'Walk west from the starting point to the child by Moth’s mail hold. Press E or tap the child.':'Find the person marked Decision just southeast of centre, outdoors. Press E and read the proposal before choosing.')
    if(choices[e.key])steps.push(choices[e.key])
    steps.push('Pick one reply. '+e.options.map(([name,,ally,rival])=>'“'+name+'” gives '+orders[ally]+' +12 and '+orders[rival]+' −6.').join(' '))
  }else if(e.treasure){
    steps.push('Follow the story marker to the chest labelled Treasury. Press E and choose Take treasure. Ordinary floor chests have separate loot.')
  }else if(e.cost){
    steps.push('Bring 18 timber, 12 ore and 4 aether to the wreck. Save a separate 3 wood, 2 ordinary ore and 1 aether for the drive after the guardian fight.')
    steps.push('Use the story marker beside Moth and select Fit parts. Check J → Story for the Briar Stag before setting out for '+at(w,'dungeon')+'.')
  }else if(e.final){
    steps.push('Before ringing the bell, check J → Story. The United Kingdoms requires 20 standing with each order, five buried blueprints, a restored submerged city and an allied kingdom on Bloomreach.')
    steps.push('Speak at the pad and choose The Emperor, The Liberator, The Sacrifice or the unlocked fourth ending. Choose Return later to finish outstanding requirements first.')
  }else{
    if(e.work)steps.push('While this chapter is active on '+placeName(w)+', reach '+e.count+'/'+e.count+'. '+gathering[e.work])
    if(e.water){
      steps.push('From the landing pad sail south on the skiff into dark blue water and dive with E. Use M for the dive chart and Q to exit or reboard the submarine.')
      steps.push(...waterTasks[e.water===16?'vault':w===4?'turtle':'beacon'])
    }
    steps.push((e.water?'Surface and return to ':'Go to ')+target+'. Use the gold marker outdoors and choose Continue.')
  }
  const next=campaign[i+1]
  if(next)reward.push('Next · '+next.name+(next.world!==w?' on '+placeName(next.world):''))
  return route(placeName(w),target,steps,reward.join(' · '))
}

function actRoute(act){
  const entries=campaign.filter(e=>e.act===act)
  const start=entries[0],last=entries.at(-1),i=campaign.indexOf(start)
  const steps=[travel(start.world)]
  // Group only consecutive visits. Cinderdeep's second visit in Act II is
  // a separate leg with a different objective from the first landing.
  for(let n=0;n<entries.length;){
    const from=n,w=entries[n].world
    while(entries[n]?.world===w&&n-from<5)n++
    const stops=entries.slice(from,n).map(e=>landmark(w,position(w,e.place))+(e.depth?' B'+e.depth:''))
    const path=stops.filter((stop,k)=>stop!==stops[k-1])
    const span=n-from===1?'Chapter '+(i+n):'Chapters '+(i+from+1)+'–'+(i+n)
    steps.push(span+' · '+placeName(w)+' · '+path.join(' → ')+'.')
  }
  steps.push(act===0?'After the Briar Stag, craft the warp drive with 3 wood, 2 ordinary ore and 1 aether.':
    last.final?'Check all four United Kingdoms conditions before you ring the bell.':'Finish “'+last.name+'” to open the next leg of the story.')
  return route(placeName(start.world),at(start.world,start.place),steps,
    acts[act+1]?'Unlocks '+acts[act+1][0]:'The ending you choose and continued exploration')
}

const workTips={
  tree:'Fell whole trees near (0, 0). Logs are a separate resource.',
  ore:'Break ordinary veins near the landing. Guild copper and iron have separate counters.',
  catch:'Wade into water, cast with E, then collect each bobbing float with E.',
  defeat:'Head into the wilds beyond the pad for roaming monsters.',
  flower:'Pick individual flowers around the pad and along the roads out.',
  explore:'Cross into unvisited regions. Re-entering a familiar area gives no credit.',
  chest:'Loot unopened chests. Check the landing, the cave and the vault.',
  shroom:'Look under trees around the original pad and gather the caps with E.',
  night:'Make the kills between 20:00 and 04:59 on the game clock.'
}
function orderRoute(i){
  const [w,title]=branches[i],s=surface(w)
  const steps=['On '+placeName(w)+', open J → Story → '+title+' and choose Accept job. Accept each new commission here after reporting the last one. Only one can be active.']
  for(let stage=0;stage<5;stage++){
    const d=duty({orders:{steps:{[i]:stage}}},i)
    const tip=d.type==='deep'?'Enter '+at(w,'cave')+' and hunt inside.':workTips[d.type]
    steps.push(d.action+' × '+d.count+'. '+tip+' Choose Report outdoors at '+at(w,d.place)+'.')
    if(stage===1||stage===4){
      const k=stage===1?0:1,id=2*i+k
      steps.push('Choose Track '+(k+1)+' and follow the pin to '+landmark(w,cacheSite(s,id))+'. Find the Buried cache outdoors and excavate it with E for a blueprint, '+(250+20*id)+' crowns, 4 aether and 125 Archaeology XP.')
    }
  }
  const faction=duty({orders:{steps:{[i]:0}}},i).faction
  return route(placeName(w),at(w,'harbor'),steps,
    'Each report grants +6 '+orders[faction]+' standing, 50 Diplomacy XP and '+(75+50*i)+' XP. The five jobs pay '+(675+100*Math.floor(i/5))+' crowns before caches.')
}

const guildSites={pasture:'East Pasture (1, 0)',copper:'West Cut (-1, 0)',iron:'South Cut (0, -1)'}
const guildNotes={
  cow:'The herd is east of the landing. A kill advances the counter immediately, but the hide stays on the grass until you pick it up.',
  copper:'Search the western side for orange seams. Each bar takes two pieces of copper ore and one wood.',
  iron:'Check the southern half for silver seams. Each bar takes two pieces of iron ore and one wood.'
}
function guildRoute(q){
  const {world:w,site}=q.turnIn
  const destination=at(w,site)
  const steps=[]
  if(w)steps.push(travel(w))
  for(const [index,s] of q.steps.entries()){
    if(s.event==='mine'||s.event==='cow'){
      const k=s.target.site
      steps.push(guildSites[k]+' · '+guildNotes[k==='pasture'?'cow':k])
      const batches=q.steps.find(step=>step.event==='make'&&step.key===s.key)
      if(batches&&2*batches.count>s.count)steps.push('Collect '+(2*batches.count)+' ore in total. The quest counter stops at '+s.count+', but you need enough for '+batches.count+' bars.')
    }else if(s.event==='make'&&q.steps[index-1]?.event!=='make'){
      const batches=[]
      for(let j=index;q.steps[j]?.event==='make';j++){
        const batch=q.steps[j]
        batches.push(batch.count+' × '+guildRecipes.find(r=>r.id===batch.key).title)
      }
      steps.push('Work somewhere safe. The batch order is '+batches.join(' → ')+'. Check the next objective before spending any finished goods.')
    }else if(s.event==='arrive'){
      const p=position(w,s.target.site)
      steps.push('From (0, 0), go '+bearing(p)+' to '+at(w,s.target.site)+'. '+(['dungeon','cave'].includes(s.target.site)?
        'Cross the threshold with E so the journal records the interior.':'The objective registers in the open district. Check the journal before entering a shop.'))
    }else if(s.event==='catch'){
      steps.push('Try the water beside the landing pad at (0, 0). Stay close to the float and leave room for the catch.')
    }else if(s.event==='harvest'){
      const resource={flower:'wildflowers',shroom:'mushrooms',bush:'berries',tree:'trees',ore:'ore'}[s.key]
      steps.push('Start looking for '+resource+' at (0, 0). '+(s.key==='ore'?
        'Check '+at(w,'cave')+' for extra veins. Keep the local ore unrefined for delivery.':
        'Search the edge of the pad before heading into the next region. Gather any extra supplies listed for delivery.'))
    }else if(s.event==='defeat'&&!s.key){
      steps.push('Use M → Hunts to locate a nearby pack. Keep fighting on '+placeName(w)+' until the guild counter fills.')
    }
  }
  const delivery=Object.entries(q.delivery).map(([id,count])=>count+' '+guildLabel(id))
  const heading=bearing(position(w,site))
  steps.push((heading?'The hand-in is '+heading+' from the pad at ':'Return to ')+destination+'. '+
    (delivery.length?'Keep '+delivery.join(' and ')+' in your pack for '+q.patron+'. ':'')+'Make space for the rewards before turning in.')
  const unlocks=guildRecipes.filter(r=>r.requires===q.id).map(r=>r.title)
  return route(placeName(w),destination,steps,q.points+' quest point'+(q.points===1?'':'s')+(unlocks.length?' · New recipes include '+unlocks.join(', '):''))
}

const wards=[
  'Let the shield drop before committing your special.',
  'Clear every summoned guard. As long as one survives, the seal stays closed.',
  'Move within 52 pixels before using F. Save a dodge for the charge.',
  'Pull away from the vortex, then close in between waves.',
  'Tag the seal with an ice or water staff hit, then press F within 6 seconds.',
  'Wait for the warning to fade. Use F during the gap before the next attack.',
  'Keep shooting during flight. Save F until the ruler lands.',
  'Hold your special through Mirror guard and attack as the guard drops.',
  'Cross both copies of the grid and avoid the pulse so your special stays available.',
  'Check Survival → Kit and light the lantern. Carrying it unlit leaves the seal intact.',
  'Close to within 52 pixels of the roots before pressing F.',
  'Remove the summoned guards and wait until the warning clears before pressing F.'
]
function throneRoute(id){
  const boss=thrones[id],steps=[]
  for(const {kind,value} of boss.steps){
    if(kind==='city'){
      const w=value===15?19:value
      steps.push('Go to '+at(w,'city')+' on '+placeName(w)+'. Open the quest while standing outside in the square.')
    }
    if(kind==='cave')steps.push('Enter '+at(value,'cave')+' on '+placeName(value)+' and choose Read inscription inside.')
    if(kind==='ocean')steps.push('Buy the diving suit in Ship → Kit. Land on Coral sea and go inside '+at(4,'cave')+' to read the inscription.')
    if(kind==='kit')steps.push('Bring '+({cloak:'3 sunleaf and 1 wood',mantle:'2 sunleaf and 2 ore',lantern:'2 ore and 1 aether'})[value]+' to Survival → Kit. Choose Inspect kit on your quest page after crafting.')
    if(kind==='hunt')steps.push('Try '+at(0,'cave')+' on Bloomreach or descend at '+at(0,'quarry')+'. Surface kills give no credit.')
    if(kind==='depth')steps.push('On Bloomreach, enter the expedition at '+at(0,'quarry')+'. Clear B1 through B5 including the sentinel. Choose Full run on rematches for fresh clear credit.')
    if(kind==='vault')steps.push('At a finished vault, use J → Dungeons → Full run. Each run must reach 100% to count.')
    if(kind==='seals')steps.push('Count different rulers with wins in J → Twelve Thrones. Repeat victories over one ruler only add shards.')
  }
  steps.push('A convenient arena is '+at(0,'dungeon')+' on Bloomreach. Finish chapter 21 and clear the remaining enemies. At 100%, collect any unused scroll before summoning here.')
  steps.push(wards[id]+' Look for “F · Break seal” on the boss bar.')
  return route('Bloomreach',at(0,'dungeon'),steps,'First victory · '+boss.name+' seal. Each victory adds one shard.')
}

function villageJob(w,p){
  const [patron,objective,action]=[
    ['Pip','Search around Moth at (0, 0) for 4 glowshrooms and 2 sunleaf. Supplies already in your pack count.','Hand over supplies'],
    ['Orra','Defeat 4 monsters after signing up. For a second payout, sign the daily patrol at a Couriers’ Guild before you begin hunting.','Report back'],
    ['Kit','Pack 4 wood. Build one campfire inside '+at(2,'cave')+' and another inside '+at(2,'dungeon')+'. Existing fires count.','Report both fires'],
    ['Rue','Enter '+at(3,'dungeon')+' and open the ordinary dungeon chest for the spare house key. It stays in your collection.','Show the key']
  ][w]
  return route(placeName(w),at(w,'village'),[
    'From the original pad go '+bearing(position(w,'village'))+'. Find '+patron+' close to the village well on its '+(w===1?'west':'east')+' side and choose Accept quest.',
    objective,'Return to '+patron+' and choose '+action+'.'
  ],p.stats.Reward+' · '+p.stats.Experience)
}

const fieldSites=[
  ['observatory','Turn the lens two quarter-turns from south. Choose North.'],
  ['graveyard','Read the first letter of each line. Choose Pip.'],
  ['caravan','The baskets hold 9 stones and 3 stones. Choose 6 stones.'],
  ['shipwreck','Exclude the iron hold and copper galley. Choose Brass.'],
  ['sanctuary','Find the candle between Rose and Gold. Choose Blue.'],
  ['watchpost','Count 4 short flashes and 3 long ones at 3 beats each. Choose 13.'],
  ['oasis','Double the last mark of 24. Choose 48.'],
  ['fair','Track the bell from Red to Gold. Choose Blue.']
]
function incidentRoute(i){
  // One sample realm. The roaming titan is assigned to a different
  // settlement each cycle and must be located from the live event panel.
  const places=[[1,0],position(0,'city'),[0,1],[1,-1],[-1,0],position(0,'village')]
  const location=i===6?'Settlement marked in Realm overview':landmark(0,places[i])
  const [task,action,payout]=[
    ['Find the fallen ore at the event marker, east of the pad. Ordinary mining seams give no event credit.','Excavate','5 ore and 3 aether'],
    ['Look for the guard in the capital and interact to protect the witness.','Escort witness','55 crowns and an end to the succession war'],
    ['Defeat the three marked raiders at the breach. Use the shrine after receiving “Site secure”.','Close portal','6 aether'],
    ['Clear the three raiders around the relay. The transmitter keeps the blockade active until you disable it.','Cut signal','70 crowns and 3 parts'],
    ['Use the shrine. Match roots, crown and trunk with the height of each tone. A wrong note resets all three.','Low → High → Middle','48 crowns and 2 charts'],
    ['Bring 15 crowns to the marked market and clear pack space for two types of reward.','Buy chest','1 rune and 3 essence'],
    ['Defeat the marked titan outside the threatened settlement. Then return to the event sign.','Save the town','90 crowns and 6 ore']
  ][i]
  return route('Bloomreach',location,[
    'Open L → Realm overview. Check the current event and time remaining. Pin this event when it appears and follow the marker before the next 12-hour change.',
    task,'At the marker, choose '+action+'.'
  ],payout+' · +9 standing · 28 XP · 42 '+([0,4].includes(i)?'Archaeology':'Diplomacy')+' XP')
}

function sideRoute(p){
  const rose=at(0,'haven')
  const service=(place,start,steps)=>route('Bloomreach',rose+' · '+place,[
    'Follow the road north from Moth by one region to '+rose+'. '+start,...steps
  ],p.stats.Reward)
  switch(p.id){
    case 'quest-drive':return route('Bloomreach','Moth (0, 0)',[
      'Complete Oath in rust on B2 below '+at(0,'ruins')+'. Search the fallen before leaving.',
      'At Moth, spend 18 timber, 12 ore and 4 aether on Fit parts. Reserve 3 wood, 2 ordinary ore and 1 aether for the drive itself.',
      'Enter '+at(0,'dungeon')+'. Escape the roots and hit the glowing heart during Green spring to stop the Briar Stag healing.',
      'Once you have the Seed Sigil, open Backpack → Craft and build the warp drive. At Moth choose Take off, ascend and choose Warp to Cinderdeep.'
    ],'Orbital travel and the route into Act II')
    case 'quest-investigations':return route('Four story worlds','Abbey → Garrison → village',[
      'Open J → Quest log and pin the investigation. Read the letter at the Abbey, one region north and one east of the capital.',
      'Go two regions west to the Garrison. Use the sign and solve the cipher. If you miss, open the letter again for another attempt.',
      'Use the newly revealed passage to reach the village. Decide between relief and profit. You can only choose once on each planet.'
    ],'Permanent shortcut and 120 Diplomacy or Thieving XP')
    case 'quest-recovery':return route('Campaign planets','Outside the region where you fell, or at any bank',[
      'Open Lost purse in J → Quest log. If you died underground, return to the surface in the same region. Track the purse and interact with its marker.',
      'To avoid the trip, go inside a bank, open Lost purse and choose Recover. The bank keeps a fifth, rounded up. A second death moves your existing purse to the latest grave.'
    ],'Your lost crowns, less any bank fee')
    case 'quest-letters':return route('Four story worlds','Village houses',[
      'Look for a letter on the ground by the house in the northwest of each village. Press E beside it. Read collected letters in J → Letters.',
      ...worlds.map((w,i)=>w.name+' · From the landing go '+bearing(position(i,'village'))+' to '+at(i,'village')+' for “'+w.letter.title+'”.')
    ],'Four letters from Nell')
    case 'quest-black-post':return route('Bloomreach',at(0,'city')+' → Vesper',[
      'Take the seal from King Orren north of the square. Speak to Captain Ives on the palace’s right.',
      'Bring 2 glowshrooms and 1 sunleaf to the archive on the left. Protect Oona to keep all three verdicts available. Naming her pays 25 crowns and closes the private line.',
      'With the warp drive repaired, board the shuttle east of the square. Find Oona west of the Vesper plaza and take the listening horn.',
      'Tune the northeast relay in this order on World 1. Tower → Bell → Gull. Return to Oona and choose Carry the evidence.',
      'Take the southern shuttle home. Speak to Orren. A trial gives daily weapon training and a tonic, selling the cylinder gives 30 crowns daily, and sending the clean copy lets Oona print 2 aether daily.',
      'Review the verdict before choosing Confirm. Return to Ives, Orren or Oona respectively to collect the daily benefit.'
    ],p.stats.Reward)
    case 'quest-fieldbook':return route('Bloomreach','Eight outdoor encounters',[
      'At each location, investigate the encounter and choose Take a look. The answers below apply to these exact World 1 sites. A level 2 skill shortcut also earns the stamp and 10 extra crowns.',
      ...fieldSites.map(([site,tip])=>at(0,site)+' · '+tip),
      'Open J → Fieldbook to read the completed letter. Each kind supplies one fragment.'
    ],p.stats.Reward)
    case 'quest-expedition':return route('Bloomreach',at(0,'quarry')+' or '+at(0,'ruins'),[
      'Choose Descend at either expedition opening. Before going below B2, pack air or equip a pressure suit to slow oxygen loss.',
      'Clear every enemy on B1 through B4 to open the next staircase. Use J → Dungeons to check how many remain.',
      'On B5, dodge diagonally through the Orchard Sentinel’s web and kill the hatchlings. Clear the rest of the room, then open the guarded chest.',
      'Use Find scroll in J → Dungeons at 100%. Collect your gear before using the Scroll of Escape to return to the entrance.'
    ],p.stats.Reward)
    case 'quest-kitchen':return service('Honeyloaf','Enter the bakery northwest of the fountain.',[
      'Talk to the baker and choose Kitchen order → Review order. Keep 2 glowshrooms and 1 sunleaf in your pack.',
      'Choose Deliver. A different bakery in the same realm shares the daily limit.'
    ])
    case 'quest-patrol':return service('Couriers’ Guild','Enter the guild southwest of the fountain.',[
      'Choose Sign patrol → Sign on before fighting. Defeat 4 monsters for Bloomreach. Other realms require one more per realm level.',
      'Return to the issuing realm and choose Report. A patrol can span several days.'
    ])
    case 'quest-reading':return service('The Reading Room','Enter the library southeast of the fountain.',[
      'Ask for the Daily riddle. For a spine with leaves choose A book, for travel in a corner choose A stamp, and for steps left behind choose Footprints.',
      'For a brass tongue choose A bell, for hot tears choose A candle, and for hands striking twelve choose A clock. Try again after a clue if needed.'
    ])
    case 'quest-neighbors':return route('Bloomreach',at(0,'ward'),[
      'From '+at(0,'city')+', go one region west. Look for houses along the northern edge of the district.',
      'Visit both homes. Bring 3 heartwood to the eastern house for a birdhouse and 2 star ore to the western house for a school bell.',
      'Select Give inside each house. You can also help the two households on the south side of Petalport.'
    ],p.stats.Reward)
    case 'quest-thirteenth':return route('Bloomreach',at(0,'dungeon'),[
      'Open J → Twelve Thrones in a cleared vault. Check the victory record for each ruler and summon one whose seal is missing.',
      'Defeat all twelve distinct rulers. Shards track repeat wins separately from seals.',
      'Open Nell’s letter in Twelve Thrones and claim the gun. Check the bank if your backpack was full.'
    ],'The Last Word')
    case 'flight-board':return route('Orbit','Red Pennant · Treasury deck',[
      'Disable the two escorts and flagship, then board. Hold Fire to track nearby drones and dodge their shots.',
      'Pass above the first wall through the upper relay, then below the second wall through the lower relay.',
      'When both lights are on, cross the right gate and walk onto the gold chest. Leaving early forfeits the payout.'
    ],'First raid of the day · 34–49 crowns and 1 Dark Matter. Repeat raids · 4 crowns.')
    case 'space-smuggle':return route('Orbit','Gloam Dock → Beacon Nine',[
      'Fly southwest of Copper Ring to Gloam Dock. Dock with E and buy the ghost silk for 14 crowns.',
      'Follow the course to Beacon Nine. Steer outside the red customs circle until suspicion falls. Hiring Poe halves the scan rate.',
      'Dock at Beacon Nine and select Deliver ghost silk before the scan reaches 100%.'
    ],'32 crowns gross · 18 crowns profit · 35 Stealth XP')
    case 'space-bounty':return route('Orbit','Public station bounty desk',[
      'Repair your ship and accept Hunt at a public station. Follow the red target marker.',
      'Close to within 198 pixels. Keep moving across incoming fire and hold Fire to attack.',
      'Defeat the pirate for immediate payment. Check the station again after the 12-minute flight cooldown.'
    ],'18–24 crowns and 34 Piloting XP')
    default:return null
  }
}

// Register IDs from the same data that generates the catalogue. Resolve the
// actual directions only when the player opens a page.
const routes=new Map()
for(const [kind,q] of Object.entries(raidQuests)){
  routes.set('quest-raid-'+kind,()=>{
    const site=encounterSites(surface(0)).find(p=>p.kind===kind)
    return route('All 20 planets',q.type+' · '+site.name+' '+coordinates([site.i,site.j])+' on Bloomreach',[
      'Open J → Quest log and track “'+q.title+'” on the current planet.',
      q.detail,q.leader+'. '+q.finish+'.'
    ],q.coin+' crowns and '+q.xp+' XP per planet')
  })
}
campaign.forEach((entry,i)=>{
  const build=()=>chapterRoute(i)
  routes.set('kingdoms-chapter-'+(i+1),build)
  if(entry.guardian)routes.set('quest-guardian-'+entry.world,build)
})
acts.forEach((_,i)=>routes.set('kingdoms-act-'+(i+1),()=>actRoute(i)))
branches.forEach((_,i)=>routes.set('order-case-'+i,()=>orderRoute(i)))
guildQuests.forEach(q=>routes.set('guild-quest-'+q.id,()=>guildRoute(q)))
stories.forEach(q=>routes.set('lodge-story-'+q.id,()=>{
  const w=q.world
  const steps=[travel(w),'Open J → Guild quests → Hunter lodge → Stories and begin the story.']
  for(const task of q.steps){
    if(task.site){
      const interior=['dungeon','cave'].includes(task.site)
      steps.push('Travel to '+at(w,task.site)+(interior?' and go inside with E.':' and stay outdoors.'))
    }else if(task.kind==='puzzle')steps.push('Return to Stories and choose “'+task.options[task.answer]+'”.')
    else steps.push(task.text)
  }
  return route(placeName(w),at(w,q.steps.find(t=>t.site).site),steps,q.reward)
}))
thrones.forEach(q=>routes.set('throne-quest-'+q.id,()=>throneRoute(q.id)))
worlds.forEach((_,i)=>routes.set('quest-job-'+i,page=>villageJob(i,page)))
for(let i=0;i<7;i++)routes.set('incident-'+i,()=>incidentRoute(i))

// Keep directions separate from existing checklists and their saved progress.
export function walkthroughFor(page){
  if(page?.category!=='Quests')return null
  return (routes.get(page.id)||sideRoute)(page)
}

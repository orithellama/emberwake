import {guildGear} from './guild-gear.js'
import {guildSupplies} from './guild-supplies.js'
import {raw,costPlan} from './harvests.js'
import {harvestMinutes} from './regrowth.js'
import {worlds} from './lore.js'
import {surveys} from './starfields.js'
import {biomes} from './frontier.js'
import {plants} from './botany.js'
import {label} from './professions.js'

export {guildSupplies}
export const guildSkill=id=>({craft:'Crafting',courier:'Courier',combat:'Combat'})[id]||label(id)
export const guildLabel=id=>id.startsWith('gear:')?guildGear[Number(id.slice(5))-7217].name:
  guildSupplies[id]?.[0]||plants[id]?.name||raw[id]?.name||label(id)
export const guildWorld=world=>world<4?worlds[world].name:surveys[world-4].type

// A guild smith accepts any timber for fuel or fittings. Named lumber,
// herbs, ores and quest hand-ins must still be supplied exactly.
export function guildIngredients(s,recipe){
  if(!s||!recipe.cost.wood)return recipe.cost
  const timber={},fixed={}
  for(const [id,n] of Object.entries(recipe.cost)){
    if(id==='wood'||raw[id]?.base==='wood')timber[id]=n
    else fixed[id]=n
  }
  return {...fixed,...costPlan(s,timber)}
}
export const ingredientName=(s,id,n)=>id==='wood'&&(!s||s.bag.wood<n)?'wood (any type)':guildLabel(id)

const recipes=[]
function recipe(id,title,icon,skill,level,cost,gain,xp,note,requires=''){
  recipes.push({id,title,icon,skill,level,cost,gain,xp,note,requires})
}
function gear(id,index,skill,level,cost,xp,requires=''){
  const g=guildGear[index]
  recipe(id,g.name,g.icon,skill,level,cost,{['gear:'+g.id]:1},xp,g.lore+' Equip at Courier level '+g.level+'.',requires)
}
recipe('tan','Tan cowhide','hide','tailoring',1,{cowhide:1,flower:1},{leather:1},12,'Use Sunleaf sap to soften a hide for stitching.')
gear('vest',0,'tailoring',1,{leather:2},25)
gear('chaps',1,'tailoring',2,{leather:3},36,'hide')
gear('coif',2,'tailoring',2,{leather:2},24,'hide')
recipe('copper','Smelt copper','ore','smithing',1,{copperOre:2,wood:1},{copperBar:1},12,'Melt two orange nuggets over a wood fire.')
recipe('iron','Smelt iron','ore','smithing',1,{ironOre:2,wood:1},{ironBar:1},14,'Skim the slag before quenching the iron.')
gear('buckler',3,'smithing',1,{copperBar:2,wood:2},22)
gear('sword',4,'smithing',2,{ironBar:3,wood:1},36,'ore')
gear('coat',5,'smithing',3,{ironBar:6,leather:2},68,'blade')
gear('windlass',6,'craft',2,{leather:2,copperBar:2,ironBar:3,wood:6},48,'fletch')
gear('loop',7,'enchanting',2,{copperBar:3,crystal:4},38,'bell')
gear('boots',8,'tailoring',3,{leather:3,raw1tree:5,raw1ore:2},56,'ash')
gear('clasp',9,'enchanting',3,{raw3ore:8,raw2flower:4,crystal:8},76,'wick')
recipe('oil','Press rose oil','roseberry','herbalism',1,{roseberry:1,flower:1},{roseOil:1},10,'Rinse bruised petals in berry juice.')
recipe('salt','Dry glow salts','shroom','herbalism',1,{shroom:2},{glowSalt:1},12,'Dry fresh caps on the copper pan.')
recipe('remedy','Rose cordial','potion','alchemy',1,{roseOil:1,glowSalt:1},{potion:2},20,'Bottle two healing tonics. Drink from your backpack or a quick slot for 36 HP each.')
recipe('ward','Quieting powder','shield','alchemy',2,{glowSalt:2,crystal:1},{ward:2},28,'Halve the next two hits taken. Consumed automatically.','salve')
recipe('venom','Briar arrows','bow','alchemy',2,{roseOil:2,wood:3},{quiver:2},28,'Prepare two quivers. Each adds 5 ranged damage for ten hits.','oil')
recipe('string','String a quiver','bow','craft',1,{wood:2,leather:1},{quiver:1},22,'Fit leather arrow loops. Adds 5 ranged damage for ten hits.')
recipe('bait','Berry bait','fish','hunting',1,{roseberry:2},{bait:3},10,'Sweet bait for fishing and taming.')
recipe('ration','Trail biscuits','fire','cooking',1,{shroom:2,roseberry:1},{rations:2},18,'Pack food for the road. Usable from Survival.')
recipe('gearwork','Clockwork parts','gear','engineering',1,{copperBar:1,ironBar:1},{parts:3},22,'File brass teeth to fit the old postal clocks.')
recipe('ink','Compass ink','compass','enchanting',1,{glowSalt:1,crystal:1},{chart:1},16,'Write a star chart in ink visible only at dusk.')
recipe('frame','Saw braces','axe','construction',1,{wood:3},{planks:4},14,'Cut timber for the bridge crew.')
gear('band',10,'craft',5,{copperBar:6,ironBar:6,crystal:12,leather:4},128,'register')
export const guildRecipes=recipes

// All steps are resolved from field events, never from lookups of lifetime
// counters. Only the current step can advance on any one action.
const quests=[]
const tiers=['Novice','Adept','Expert','Master']
const place=(world,site)=>{
  const w=world<4?worlds[world]:biomes[world-4]
  const name={village:w.village,city:w.town,harbor:guildWorld(world)+' landing',cave:world===19?'Line Zero':'Crystal Hollow',dungeon:'Warden’s Gate',
    pasture:'East Pasture',copper:'West Cut',iron:'South Cut'}[site]
  return {world,site,name}
}
const home=place(0,'harbor'),village=place(0,'village'),capital=place(0,'city')
let arc
function quest(id,title,icon,patron,tier,story,requires,levels,steps,delivery,rewards,xp,ending,turnIn=home){
  for(const step of steps)if(step.event==='make'){
    const r=recipes.find(row=>row.id===step.key)
    levels[r.skill]=Math.max(levels[r.skill]||1,r.level)
  }
  quests.push({id,title,icon,patron,arc,tier:tiers[tier],points:tier+1,story,requires,levels,steps,delivery,rewards,xp,ending,turnIn})
}
function step(event,text,guide,count=1,key='',target){
  return {event,text,guide,count,key,target}
}
const make=(key,count=1)=>{
  const r=recipes.find(row=>row.id===key)
  return step('make',r.title,'Use Guild quests → Workshop. Each batch needs '+Object.entries(r.cost).map(([id,n])=>n+' '+ingredientName(null,id,n)).join(', ')+'. Make it after the previous step.',count,key)
}
const gather=(key,count,world=0)=>{
  const text={tree:'Fell trees',ore:'Mine ordinary veins',shroom:'Gather mushrooms',flower:'Pick wildflowers',bush:'Pick berry bushes'}[key]
  return step('harvest',text+' on '+guildWorld(world),'Stand beside the resource and press E'+(['tree','ore'].includes(key)?' until the node breaks':'')+'. Work outside or in caves on '+guildWorld(world)+'. Each node counts once.',count,key,{world})
}
const hunt=(count,world=0,inside='')=>step('defeat','Defeat enemies '+(inside?'inside the cave':'on '+guildWorld(world)),
  (inside?'Enter the marked cave on '+guildWorld(world)+'. ':'Search the wilds beyond the landing. ')+'Ordinary enemies count. Cattle do not. Enemies return after five active minutes.',count,inside,inside?place(world,inside):{world})
const arrive=(site,world=0)=>{
  const dest=place(world,site),enter=['cave','dungeon'].includes(site)
  return step('arrive',(enter?'Enter ':'Reach ')+dest.name,'Use the map on '+guildWorld(world)+' to reach the '+site+'. '+(enter?'Go inside.':'Stay outdoors.')+' If already there, leave and return.',1,'',dest)
}
const herd=count=>step('cow','Hunt pasture cows','Go one region east from the Bloomreach landing to (1, 0). Attack the spotted cows with Space. Press E to pick up each hide from the ground. They return after five active minutes.',count,'',place(0,'pasture'))
const mine=(key,count)=>step('mine','Break '+key+' seams','On Bloomreach, go one region '+(key==='copper'?'west to (−1, 0) for orange':'south to (0, −1) for silver')+' seams. Press E three times for one ore. Each seam returns after '+harvestMinutes('ore',key+'Ore')+' minutes.',count,key,place(0,key))
const catchFish=(count,world=0)=>step('catch','Land fish on '+guildWorld(world),'Wade into water and press E to cast. Return to a bobbing float and press E to collect the catch. Keep a backpack slot open.',count,'',{world})
const cook=count=>step('cook','Cook fish at a fire','Stand beside a fire and cook a catch in Fishing & cooking. Any recipe counts.',count)
const puzzle=(text,guide,options,answer)=>({...step('solve',text,guide),options,answer})

arc='The longbow company'
quest('hide','A Hide for the Hideout','bow','Mira the fletcher',0,
  'Mira’s scouts are sewing their first uniforms. Leather has to bend at the shoulder, or the string catches as they draw.',[],{tailoring:1},
  [herd(2),gather('flower',2),make('tan',2),make('vest')],{},{coin:26,wood:4},{tailoring:24,craft:22},
  'Mira lets you keep the vest. Equip it from Gear for +2 Bow and 6% Guard.')
quest('fletch','The Vanishing Quiver','bow','Nim the page',0,
  'Someone cut the loops from the courier quivers. Nim finds tiny strips of hide in a nest.',[],{craft:1},
  [herd(1),make('tan'),make('string')],{},{coin:16,flower:3},{craft:30,hunting:18},
  'The magpies return the buckles. The guild releases the windlass pattern to its apprentices.')
quest('uniform','Quiet as a Crow','shield','Mira the fletcher',1,
  'The scouts are being spotted before they see the bandits. Stitch a quiet hood and chaps for the next patrol.',['hide'],{tailoring:2},
  [herd(5),make('tan',5),make('coif'),make('chaps')],{},{coin:64,quiver:2},{tailoring:64,hunting:44},
  'A whole patrol slips past the guards without waking a dog. Keep both pieces of armor.',village)
quest('marksman','A String Under Tension','bow','Nim the page',1,
  'The garrison’s old crossbows recoil so hard they break the stock. Nim sketches a leather damper.',['fletch','ore'],{craft:2,smithing:2},
  [make('gearwork'),make('windlass'),hunt(5)],{parts:3},{coin:86,quiver:4},{craft:68,archery:55},
  'The new pattern survives a week on the road. Your windlass carries test number one.',capital)
quest('veil','The Order in the Lining','mail','Mira the fletcher',2,
  'The lining of a scout’s jacket hides three couriers’ marks. One belongs to a soldier who died at Lowbell.',['uniform','marksman'],{archery:3,hunting:4},
  [arrive('cave'),hunt(3,0,'cave'),puzzle('Read the route','The scout stitched a wing, a seal, then a crown. Fly in, post the letter, report to court.',['Village, landing, court','Landing, village, court','Court, village, landing'],1),arrive('village')],{leather:2},{coin:165,ward:4},{archery:130,diplomacy:90},
  'The missing scout came back for his family. Mira crosses his name off the list of the dead.',capital)

arc='The two foundries'
quest('ore','A Penny for the Pit','pick','Copper Nellie',0,
  'The pit bell is cracked. Nellie wants to hear the difference between a bar from each of the old cuts.',[],{mining:1},
  [mine('copper',2),mine('iron',2),make('copper'),make('iron')],{copperBar:1,ironBar:1},{coin:32,wood:5},{smithing:30,mining:32},
  'Nellie recognises a false note in the iron. Someone has been casting coins in the dark.')
quest('buckler','A Shield for a Door','shield','Gatekeeper Lark',0,
  'A gatekeeper has been carrying the lid of a cooking pot. The cook would like it back.',[],{smithing:1},
  [mine('copper',2),make('copper',2),make('buckler')],{},{coin:22,crystal:1},{smithing:26,craft:20},
  'Lark fits a spare to his left arm. You keep the prototype.')
quest('blade','Three Folds of Iron','sword','Smith Orris',1,
  'A royal blade snaps during inspection. Under the polished surface, the metal crumbles like chalk.',['ore'],{smithing:2},
  [mine('iron',3),make('iron',3),make('sword')],{},{coin:55,crystal:2},{smithing:60,mining:48},
  'Orris invites you to stamp your name on the first sound blade from the south cut.',village)
quest('bell','The Bell That Lied','hammer','Copper Nellie',1,
  'The miners heard the all-clear before the last cart was above ground. Nellie knows a counterfeit bell by its echo.',['ore','buckler'],{mining:2,engineering:1},
  [make('gearwork',2),arrive('cave'),puzzle('Set the pit clock','The third chime falls silent. The bell repeats every four beats. Which beats go quiet next?',['7 and 11','6 and 9','8 and 12'],0)],{parts:6},{coin:76,crystal:4},{engineering:72,enchanting:48},
  'Nellie tears down the false bell. She teaches you to turn the remaining bronze into a ring.',capital)
quest('forge','The Fault in the Crown','crown','Smith Orris',2,
  'Counterfeit armor reached the palace. Replace a coat before the royal guard marches.',['bell','blade'],{smithing:3,enchanting:2},
  [make('coat'),make('loop'),hunt(6)],{ironBar:2},{coin:142,ward:4},{smithing:115,defense:90},
  'A guard returns your coat with a broken arrow caught in its links. Beneath the lining is a royal warrant.',capital)

arc='Herblore'
quest('oil','A Spoonful of Thorns','roseberry','Herbalist Pella',0,
  'Pella’s remedy used to smell like summer. Her apprentices have been boiling the petals instead of crushing them.',[],{herbalism:1},
  [gather('bush',2),gather('flower',2),make('oil',2)],{roseOil:1},{coin:18,shroom:3},{herbalism:26,alchemy:18},
  'One drop brings the scent back. Pella shows you how to bind rose oil to arrow shafts.')
quest('salve','Lights in a Jar','potion','Herbalist Pella',0,
  'The night watch keeps losing its medicine in the dark. Pella wants a tonic that shines through the glass.',['oil'],{alchemy:1},
  [gather('shroom',2),make('salt'),make('remedy')],{potion:1},{coin:26,crystal:2},{alchemy:42,herbalism:20},
  'A blue light bobs along the walls that night. You learn the recipe for quieting powder.')
quest('needle','The Counterpoison','shield','Apprentice Renn',1,
  'A shipment of flowers arrives with black thorns in every stem. A scout pricked her thumb opening the crate.',['salve'],{alchemy:2},
  [make('salt',2),make('ward'),make('venom')],{quiver:1},{coin:54,roseOil:3},{alchemy:65,herbalism:40},
  'Renn finds the same oil on an imperial arrow. The watch learns which thorns to avoid.',village)
quest('ink','Ink After Sunset','book','Archivist Tao',1,
  'Only half the names in the chapel register are visible by day. Tao suspects the rest were written in luminous salt.',[],{herbalism:1},
  [gather('shroom',4),make('salt',2),make('ink',2)],{chart:1},{coin:42,crystal:3},{enchanting:45,archaeology:32},
  'A second list appears underneath the first. Every fifth passenger was travelling under a false name.',capital)
quest('cold','The Fever Ship','potion','Apprentice Renn',2,
  'A fever ship circles the port with no pilot at its controls. The old quarantine log records a dose in bells.',['needle','ink'],{alchemy:3,herbalism:3},
  [catchFish(2),make('remedy',3),puzzle('Set the medicine clock','Give the first dose at dawn, then another every third bell. The fourth dose is due how many bells after dawn?',['Six','Twelve','Nine'],2)],{potion:6},{coin:146,ward:5},{alchemy:120,herbalism:110},
  'At the ninth bell, the ship answers. The captain gives Renn the quarantine log and a list of safe ports.')

arc='River post'
quest('bridge','A Bridge of Letters','axe','Forester Yen',0,
  'The old footbridge washed away with a sack of undelivered letters. Yen still has the iron bolts.',[],{woodcutting:1},
  [gather('tree',2),make('frame',2)],{planks:8},{coin:26,flower:4},{construction:24,woodcutting:24},
  'Yen pulls the sack out of a snag. The letters are wet but still sealed.')
quest('net','Breakfast for the Ferryman','fish','Ferryman Isk',0,
  'Isk has rowed since midnight. Bring him fresh fish before the next ferry leaves.',[],{fishing:1},
  [catchFish(1),cook(1)],{},{coin:26,bait:3},{fishing:24,cooking:24},
  'Isk shares the meal and points out the shallow water where fish gather.')
quest('pantry','Bait and Switch','fish','Cook Oda',1,
  'The pantry is full of bait tins bearing a baker’s stamp. Oda needs food and proof of the fraud.',['net'],{hunting:1},
  [make('bait'),catchFish(2),make('ration',2)],{rations:4},{coin:55,flower:4},{fishing:48,cooking:52},
  'Inside the last tin is the baker’s stolen seal. The ferryman agrees to testify.',village)
quest('deep','Under the Bridge','portal','Forester Yen',1,
  'At low tide the pilings hum. A tunnel beneath the bridge leads to an abandoned weighing station.',['bridge'],{woodcutting:2},
  [arrive('cave'),hunt(2,0,'cave'),gather('ore',2)],{ore:4},{coin:64,parts:4},{archaeology:68,mining:46},
  'The station ledger lists payments to the same guard who sealed the footbridge.',village)
quest('toll','The Toll Collector','coin','Ferryman Isk',2,
  'A clerk charged every courier twice and took the second toll home. Reconstruct the books and carry the evidence to court.',['pantry','deep'],{fishing:2,archaeology:2},
  [arrive('village'),puzzle('Recover the missing toll','Four couriers paid six crowns each. The lawful rate is three crowns. How much did the clerk take?',['6 crowns','12 crowns','18 crowns'],1),hunt(8)],{chart:1},{coin:150,crystal:6},{diplomacy:132,fishing:96},
  'The freed ferry runs all night to carry the waiting mail. Isk saves the first ticket for you.',capital)

arc='Lost mail'
quest('ash','The Last Coal Train','fire','Stoker Ember',1,
  'The furnace line stopped carrying passengers after the fire. Someone still buys a child’s ticket at the end of every shift.',[],{courier:4,mining:2},
  [gather('ore',3,1),arrive('village',1),gather('tree',2,1)],{raw1ore:4,raw1tree:4},{coin:95,crystal:3},{smithing:84,engineering:64},
  'The ticket belongs to a girl who rides in the engine with her father. He shares his pattern for heatproof boots.',place(1,'city'))
quest('kite','A Kite to Heaven','flower','Wind reader Tao',1,
  'A rescue kite came down over Kite End with two sets of footprints on its silk. Find the brothers who launched it.',[],{courier:5,herbalism:2},
  [gather('flower',3,2),catchFish(2,2),arrive('cave',2)],{raw2flower:3},{coin:118,chart:2},{enchanting:80,astronomy:85},
  'The brothers were testing a two-seat rescue kite. The third prototype carries a postbox.',place(2,'village'))
quest('wick','Send for a Lamplighter','moon','Wick the elder',2,
  'The addresses in the Last Watch register keep vanishing. The lamp burns letters instead of oil.',['ink'],{courier:6,enchanting:2},
  [gather('ore',4,3),hunt(4,3),arrive('dungeon',3)],{raw3ore:6,glowSalt:2},{coin:144,crystal:5},{enchanting:110,summoning:100},
  'The flame settles when it hears the missing names read aloud. Wick gives you the Lanternwatch clasp pattern.',place(3,'city'))

arc='The outer register'
// One authored commission per survey, keyed to stable biome IDs rather than
// each character’s randomly named planets. All deliveries demand local goods.
const routes=[
  ['A Window Below','Diver Sol','The nursery dome has sprung a leak. Sol needs clear stone before another wave reaches the glass.','ore',catchFish(2,4),'The children press their faces to the new window. A silver ray looks back.'],
  ['A Letter in the Ice','Guide Mor','A canvas mail sack is trapped in the glacier. The ice splits by itself at dusk.','flower',arrive('cave',5),'The missing mail went out on a sled before daybreak.'],
  ['The White Rag','Scout Yara','A medic is trapped behind the lines with nothing to signal with. Make a flagstaff.','tree',hunt(5,6),'Both armies lay down their weapons long enough to carry the wounded home.'],
  ['Nine Silent Hammers','Smith Ebb','The foundry went silent when its foreman vanished into the mine. A faint rhythm survives in the walls.','ore',arrive('cave',7),'Nine hammers strike together. The foreman counts the missing miners back in.'],
  ['Colour Thief','Lensmaker Rui','The lighthouse projects the wrong harbour. A cracked prism shows captains the sea as it was a year ago.','ore',arrive('village',8),'The captain turns her ship just before it hits a new reef.'],
  ['The Singing Cradle','Joiner Sae','No one can remember the lullaby that sends the saplings to sleep. Find wood that remembers.','tree',arrive('city',9),'The cradle sings the tune by itself. Sae finally sleeps too.'],
  ['A Roof for the Rain','Potter Yuei','Rain rises here. A greenhouse needs a roof beneath its roots.','flower',catchFish(2,10),'For the first time the orchard keeps its flowers through a storm.'],
  ['The Second Reflection','Apothecary Ren','The reflection in the water is waving for help. A diver is trapped beneath the filter bed.','flower',hunt(4,11),'Ren draws the diver out with a reed. The reflection stays behind to wave goodbye.'],
  ['Paperweights','Clerk Nine','A gust has lifted a whole courthouse into the air. The clerk wants the records back first.','ore',arrive('city',12),'The archive settles down gently. The judge floats another mile.'],
  ['Calling the Roll','Archivist Pale','The trees read the names of pilots. This morning a living pilot heard hers.','tree',arrive('cave',13),'The hollow trunk holds a test transmission from before her first flight.'],
  ['Last Light of Two Suns','Lensmaker Rui','A power station feeds on the light left in the salt. One of its two lamps has failed.','ore',hunt(4,14),'At twilight two shadows follow every worker home.'],
  ['The Bridge at Truce','Signalman Bri','A ceasefire train is heading for an unmarked bridge. The ore on the riverbank should move its compass.','ore',arrive('village',15),'The train slows to a crawl, then stops. Both banks cheer.'],
  ['Someone Wrote Back','Lamplighter Kye','The lamps above an empty house have started to glow. A letter has arrived for a missing child.','tree',arrive('village',16),'The address is right. The child is a grandmother now.'],
  ['The Last Caravan','Driver Imri','A courier caravan needs runner rails that will bend around the craters in the old trade road.','tree',hunt(6,17),'The first parcel to arrive is a tin of spice cakes from Imri’s mother.'],
  ['Bones of a Wing','Fossil keeper Eo','Eo has found the skeleton of a flying animal at the bottom of a sunless sea.','ore',catchFish(3,18),'The wing unfolds into a sail. An extinct species is alive in the trench.'],
  ['A Memory for Rent','Projectionist Lux','Someone bought every recording of Lowbell. Trace the payment through a relay of discarded terminals.','ore',arrive('cave',19),'The buyer is a school. For one minute every morning, Lowbell hangs above the city.']
]
routes.forEach(([title,patron,story,node,other,ending],i)=>{
  const w=i+4,id='raw'+w+node,skill={tree:'woodcutting',ore:'mining',flower:'herbalism'}[node]
  const quantity=node==='flower'?3:5
  const steps=[gather(node,3,w),other]
  if(i%2)steps.reverse()
  quest('relay'+i,title,node==='tree'?'axe':node==='ore'?'pick':'flower',patron,i<8?1:2,
    story+' '+biomes[i].tip,[],{[skill]:i<8?2:3},steps,{[id]:quantity},{coin:90+i*6,crystal:2},{[skill]:64+i*4,astronomy:48},ending,
    place(w,other.target?.site==='city'?'village':i%2?'city':'village'))
})

arc='Lost mail'
quest('register','Twenty Signatures','crown','Postmaster Io',3,
  'A register recovered from the wreck of the first post ship has a blank page for every world. Sign for the last delivery.',
  quests.map(q=>q.id),{courier:12,craft:5},
  [make('clasp'),arrive('village'),arrive('city'),puzzle('Seal the register','The page reads, “The mark of the last courier belongs to the first place they set foot.” Where should the seal go?',['The prison','The palace','The Bloomreach landing'],2)],
  {chart:4},{coin:1200,'gear:7227':1},{diplomacy:400,craft:300,astronomy:300},
  'A thousand undelivered names appear in the ledger. Beside each, a little golden tick. Io slides the Twentyfold Band onto your wrist.')
export const guildQuests=quests

import {shoals} from './fish-species.js'
import {disciplines} from './disciplines.js'
import {woodLevel,cuttingBonus} from './harvest-levels.js'
import {raw,harvestCatalogue} from './harvests.js'
import {seams} from './frontier-ecology.js'
import {refinement} from './refining.js'
import {nativeCrops,growingZones,cropRecipe,waterCost} from './nursery.js'
import {harvestMinutes} from './regrowth.js'
import {workshopItems} from './professions.js'
import {cargo, localCargo} from './cargo.js'
import {fieldMaterials, mints, planetRecipes} from './regions.js'
import { items, recipes, weapons, bladeRanks } from './game.js'
import { plants, brews } from './botany.js'
import { worlds, relics } from './lore.js'
import {campaign} from './kingdoms.js'
import { trophies } from './bosses.js'
import { materials } from './gear.js'
import { fishGuide, fishRarity, fishValue, dishes, fishByproduct } from './fishing.js'
import { currencyNames, currencyLabel, traders, rates } from './currency.js'

// The offline reference has no active planet. Look up each crop in its
// native nursery so companion trees retain their own grain and recipe.
const world=index=>index<4?{r:index}:{frontier:index-4}
const homePage=index=>index===20?'planet-vesper':index<4?'planet-'+index:'space-survey-'+(index-4)
const crops=new Map(growingZones.flatMap((_,index)=>[...nativeCrops(world(index))]))
// Use a sheltered sky to get the normal cost without a random rain discount.
const drinks=growingZones.map((_,index)=>waterCost({...world(index),inside:'cabin'}))
function cropStats(id){
  const crop=crops.get(id)
  if(!crop)return {}
  const r=cropRecipe(crop),tree=crop.node==='tree'
  const water=drinks[crop.index]
  return {'Craft → Nature':crop.zone+' · '+r.property,
    'Plant here':'1 '+crop.name+' · '+water+' flask drink'+(water===1?'':'s')+' per cycle',
    'Growing time':crop.minutes/60+' game hours',
    'Per bed':(tree?'1 piece · 24':'2 pieces · 12')+' Farming XP',
    [r.name]:'Crafting '+r.level+' · '+r.amount+' × '+crop.name+' → '+r.quantity+' × '+workshopItems[r.output][0],
    Processing:'12 Crafting XP per batch on '+localCargo(world(crop.index)).origin}
}

// The Harvests collection tracks timber and ore. Wild plants scale with
// Herbalism instead. Bed harvests have their own fixed yields and clock.
function wildStats({id,node,name,index}){
  const minutes=kind=>harvestMinutes(kind,id)+' min'
  if(index===20&&node==='tree')return {Harvest:'1 '+name+' per log',Return:minutes('log'),Experience:'8 Woodcutting XP'}
  if(node==='tree')return {Woodcutting:'Level '+woodLevel(id)+' · Loose logs at level 1',Harvest:'1 '+name+' per tree or log',Strikes:'4–5 per tree · 1 action per log',Return:'Tree · '+minutes('tree')+' / Log · '+minutes('log'),
    Experience:(8+cuttingBonus(id))+'–'+(15+cuttingBonus(id))+' Woodcutting XP per tree · 8 per log'}
  if(node==='ore')return {Harvest:'1 '+name+' per vein',Strikes:seams[index-4]?4:3,Return:minutes('ore'),Experience:'8–15 Mining XP'}
  if(index===20)return {Habitat:'No wild patch or growing bed on Vesper'}
  return {Harvest:'1–4 per patch · +1 at Herbalism 6, 11 and 16',Return:minutes(node),Experience:'8 Herbalism XP'}
}

function refineStats(id){
  const plan=refinement(id)
  if(!plan)return {}
  return {'Refine one':'1 '+plan.name,
    ...(plan.cargo?{'Trade cargo':plan.chance+'% · '+plan.cargo.name}:{}),
    ...(plan.node==='ore'?{Aether:'25% when refined'}:{})}
}

export const supplies = {
  wood: [4,'Split heartwood holds a warm coal all night. Save some for a campfire before a long expedition.',
    'Fell a Heartwood tree or pick up a Heartwood log in Bloomreach’s Petal meadows. Check the name on the action prompt.',refineStats('wood')],
  ore: [9,'A silver vein runs through each piece. Smiths use it for tools, starplate and ship parts.',
    'Mine blue crystal deposits in Bloomreach’s hills and caves, or buy at a market.',refineStats('ore')],
  crystal: [16,'A bright shard of condensed starlight. Keep one for the warp drive and another for the forge.',
    'Select Star ore or another refinable ore in Backpack → Refine → Refine one. Also found in chests, from the daily library riddle and from guardians.',{'Refining ore':'25%',Guardian:3}],
  shroom: [4,'Soft caps that glow through a coat pocket. Eat one in a pinch or save two for a tonic.',
    'Gather wild clusters on Bloomreach, grow a bed or collect the town Garden’s deliveries.',{Healing:'14 HP',Hunger:'−20',Exhaustion:'−5','Default slot':5}],
  flower: [5,'These leaves hold the heat of the afternoon. Mix one into glow stew or bring one to a chapel to heal.',
    'Gather in Bloomreach’s meadows and forests. Its town Garden also produces two Sunleaf and two Glowshrooms every three minutes of active play.',{}],
  potion: [14,'A corked bottle of concentrated mushroom broth. A quick drink can turn a losing fight.',
    'Brew a tonic, open chests, buy one at market or defeat every seventh foe.',{Healing:'36 HP','Default slot':4}],
  manaPotion: [20,'Aether gives the blue infusion its glow. Drink from your backpack or a quick slot. At full mana you keep the bottle.',
    'Buy at a general store or brew in Craft → Camp with one Aether and two Sunleaf or other native flowers. A night demon has a 1 in 8 chance to drop one. A Hell Beast always drops one.',{Mana:'40% of maximum MP, rounded up',Limit:'Missing mana'}],
}
const recipeNotes = {
  ...Object.fromEntries(brews.map(r=>[r.id,['Steep local produce with one mushroom to make a tonic without flowers. This recipe always makes one dose.',{Output:'1 tonic'}]])),
  potion: ['Brew a portable dose from two bright caps and a leaf. Add one dose at Crafting levels 10, 25, 50, 75 and 99.',{Output:'1–6 tonics'}],
  manaPotion: ['Steep two flowers in aether. Native flowers from different worlds can share a batch.',{Output:'1 mana potion'}],
  fire: ['A camp restores health and sets a return point. Rest there to cook fresh fish. A new fire replaces your earlier one in the same area.',
    {Healing:'Full',Rest:'120 minutes, down to 45 at Firemaking 99','Default slot':6}],
  bow: ['Loose arrows of light without carrying ammunition. Bows and crossbows train Archery. Pistols train Marksmanship. At Archery 6, the Comet bow can use the Iron crossbow technique.',
    {Range:disciplines.bow[0].range+' px',Interval:disciplines.bow[0].delay+' s','Default slot':7}],
  blade: ['Reheat your blade with ore and aether. Each temper adds seven damage to the previous blade.',{Ranks:3,Gain:'+7 per rank'}],
  shield: ['Fit a permanent plate under your coat. You can still carry a shield in your left hand. Its Guard bonus combines with the plate’s protection.',{Mitigation:'30%'}],
  warp: ['Fit Moth’s cooling loop at the wreck and defeat the Briar Stag to finish Act I. Craft the drive to reach Cinderdeep. Check the chart for later chapter and equipment requirements.',{Requires:'Seed Sigil'}],
  boots: ['Light, leaf-lined boots that let a courier outrun the weather.',{Speed:'+24%'}],
}
const traits = {magic:'Magic',gun:'Gun damage',attack:'Melee damage',defense:'Defense'}
const places = ['Landing site','Echo Cavern','Sealed Vault']
const sigilUses = [
  'Enables the warp drive recipe and the route to Cinderdeep.',
  'Carry it to Highmere after the Ancient Dragon falls. Visit Brass caldera first to start Act III.',
  'Carry it to the Hush after completing the night coach mission on Lantern moor.',
  'Completes the set. Return to the landing site on the Hush to ring the last bell.',
]
const namedTools = [
  ['axe','Axe','Hold the action button by a tree to keep swinging. The last chop gives one piece of the wood shown in the prompt.',{'Default slot':2,Skill:'Woodcutting'}],
  ['pick','Pickaxe','Break a Star ore deposit in three strikes for one piece. Refine it in your backpack for Rose iron and a chance of aether.',{'Default slot':3,Skill:'Mining'}],
  ['gun','Pulse pistol','Fast shots at long range. Barrage strikes up to four foes for five times normal damage.',
    {Range:disciplines.gun[0].range+' px',Interval:disciplines.gun[0].delay+' s',Special:'Barrage',Stamina:'2 per shot · 20 per special'}],
  ['staff','Arc staff','An arc jumps to a nearby second enemy for half damage. Combine elements within four seconds on the same target to trigger a reaction.',
    {Range:disciplines.staff[0].range+' px',Interval:disciplines.staff[0].delay+' s',Special:'Starfall',Mana:'7 per cast · 24 per special'}],
]
const caseItems = [
  ['seal','Royal seal','relic','A warm wax seal bearing Orren’s crest. Show it to the captain outside the palace.','Accept the king’s errand in any capital.'],
  ['key','Archive key','book','A scrap of paper wrapped round the key bears a familiar house number.','Speak to Captain Ives after accepting the royal seal.'],
  ['ledger','Relief ledger','book','The ink conceals a second set of accounts. Your decision in the archive affects a printer on Vesper.','At the royal archive use two glowshrooms and one sunleaf.'],
  ['horn','Listening horn','sound','A brass horn built for picking out faint signals among the relay keys.','Ask Oona on Vesper about the relief receipts.'],
  ['cylinder','Wax cylinder','relic','A fragile recording. Consult Oona before carrying the evidence to the palace.','Solve the three-key Vesper relay.'],
  ['spur','The Captain’s Spur','boots','Train with Ives for 24 mastery XP in your current weapon style and one tonic each day.','Demand a trial at the end of The Black Post.'],
  ['purse','The Black Purse','bag','Visit King Orren once a day to collect a pension of 30 crowns.','Sell the cylinder at the end of The Black Post.'],
  ['press','The Vesper Press','mail','Oona offers two aether and 18 Crafting XP each day on Vesper.','Protect Oona, then send the clean copy at the end of The Black Post.'],
]
const pic = icon => ['icon',icon]
const specimen = (type,id) => ['specimen',type,id]
const staples={wood:'wood (any type)',ore:'ordinary ore',flower:'flower',shroom:'edible mushroom'}
const price = cost => Object.entries(cost).map(([k,n])=>n+' × '+(staples[k]||items[k]||fieldMaterials[k]?.name||cargo[k]?.name||k)).join(' · ')
const ingredientPage=id=>fieldMaterials[id]?'field-'+id:cargo[id]?'space-cargo-'+id:raw[id]?'native-'+id:'item-'+id
const recipePage=r=>'recipe-'+r.id.replaceAll('_','-')

function harvestLinks(id,node){
  const crop=crops.get(id),plan=refinement(id),base=raw[id]?.base||id
  const links=[]
  if(crop)links.push('guide-nature','guide-processing','workshop-'+cropRecipe(crop).output,'profession-farming','adventure-needs')
  if(plan){
    links.push('guide-refining','guide-harvesting',plan.metal.replace('metal:','material-'))
    if(plan.cargo)links.push('space-cargo-'+plan.cargo.id)
    if(plan.node==='ore')links.push('item-crystal')
  }
  if(base==='flower')links.push('recipe-manaPotion')
  if(base==='flower'||base==='shroom')links.push('recipe-potion','meal-4')
  for(const r of brews)if(Object.hasOwn(r.cost,base))links.push(recipePage(r))
  const index=crop?.index??raw[id]?.index
  if(index!=null)links.push(homePage(index))
  if(index!==20||plan)links.push('node-'+(index===20&&node==='tree'?'log':node))
  return links
}

// The wiki reads the same tables as the game. It can also be generated by
// Node without a running game, an active save or any browser globals.
export function itemPages() {
  const pages = []
  function add(id,name,category,description,stats,art,source,related=[],refs) {
    pages.push({id,name,category,description,stats,art,source,...(related.length?{related}:{}),...(refs?{refs}:{})})
  }
  for (const [id,[buy,description,source,details]] of Object.entries(supplies)) {
    const node=id==='ore'?{id,index:0,node:'ore',name:items.ore}:crops.get(id)
    const links=node?harvestLinks(id,node.node):id==='crystal'?['guide-refining','item-ore','recipe-manaPotion']:
      ['recipe-'+id,'guide-potions','guide-hotbar',...(id==='potion'?brews.map(recipePage):['adventure-stamina','adventure-ionFizz'])]
    if(id==='manaPotion')links.push('creature-night-demon','creature-hell-beast')
    add('item-'+id,items[id],'Supplies',description,{...details,...(node?wildStats(node):{}),...cropStats(id),'Base value':buy+' crowns',Market:'Varies with local stock and relations'},
      pic(id),source,links)
  }
  for (const [id,plant] of Object.entries(plants)) {
    const brew=brews.find(r=>Object.hasOwn(r.cost,id))
    add('item-'+id,plant.name,'Supplies',plant.description,
      {...wildStats(crops.get(id)),Use:'Backpack',Recipe:brew.title,...cropStats(id)},pic(plant.icon),plant.source,harvestLinks(id,crops.get(id).node))
  }
  for(const m of Object.values(raw)){
    if(fieldMaterials[m.id])continue // These tree species already have field-kit pages.
    const stock=m.node==='tree'||m.node==='ore'
    const use=stock?'Select the stack in Backpack → Refine to see its forge material.':
      m.node==='flower'?'Use in place of Sunleaf when brewing a tonic or mana potion.':
      m.node==='shroom'?'Eat from the backpack to restore up to 14 HP and reduce hunger by 20 and exhaustion by 5. You can also brew tonics.':
      plants[m.base].description
    const source=m.index===20&&!stock?'Vesper has loose lattice logs and lunar nickel veins. Bring plants from another world.':m.source
    add('native-'+m.id,m.name,'Materials',use,
      {Origin:m.origin,'Recipe use':staples[m.base]||items[m.base],...wildStats(m),...cropStats(m.id),...refineStats(m.id)},
      specimen('raw',m.id),source,harvestLinks(m.id,m.node))
  }
  for(const m of Object.values(fieldMaterials)){
    const upgrade=recipes.find(r=>r.biome===m.biome)
    const timber=raw[m.id]
    const usage=timber?'This timber also works in recipes that accept any wood. ':m.node==='ore'?'Keep this specialty ore for crafting. It cannot be refined. ':'Look for the glint and check the action prompt. '
    add('field-'+m.id,m.name,'Materials',usage+'Keep two for '+upgrade.title+'. '+upgrade.desc,
      {Habitat:m.origin,Recipe:upgrade.title,...wildStats(m),...cropStats(m.id),...refineStats(m.id)},
      specimen('field',m.id),timber?.source||m.source,[recipePage(upgrade),...harvestLinks(m.id,m.node)])
  }
  for (const r of recipes) {
    const [text,stats] = recipeNotes[r.id]||[r.desc,{Collection:r.group,...(r.fee?{Fee:r.fee+' '+currencyLabel(r.mint)}:{})}]
    const category=r.group||(r.id==='fire'||r.output?'Camp':'Equipment')
    const skill=r.output?'Alchemy':r.id==='warp'?'Engineering':'Smithing'
    const xp=r.id==='fire'?'15 Firemaking XP':'15 Crafting XP · 15 '+skill+' XP'
    const links=Object.keys(r.cost).map(ingredientPage)
    if(r.output)links.push('item-'+r.output,'guide-potions','guide-hotbar')
    if(r.planet!=null)links.push(homePage(r.planet),'currency-'+r.mint)
    add(recipePage(r),r.title,'Crafting',text,{Ingredients:price(r.cost),...(r.craft?{'Crafting level':r.craft}:{}),...stats,Experience:xp},
      pic(r.icon),'Backpack → Craft → '+category+'. '+(text===r.desc?'Select '+r.title+'.':r.desc),links)
  }
  for (const [i,name] of weapons.entries()) {
    const previous = i ? weapons[i-1] : ''
    add('blade-'+i,name,'Supplies',
      i ? 'The next temper of the '+previous+'. Whirlwind sweeps nearby foes in a wide circle.' :
        'A mail carrier’s first weapon. Switch to this blade for close combat and the Whirlwind special.',
      {Rank:i,...(i?{Ingredients:price(bladeRanks[i-1].cost),'Crafting level':bladeRanks[i-1].craft}:{}),'Level 1 damage':11+i*7,Range:'39 px',Interval:'0.31 s'},pic('sword'),
      i ? 'Use Temper blade on the '+previous+' in Backpack → Craft.' : 'Carried from the start.')
  }
  for (const [id,name,text,stats] of namedTools) {
    add('item-'+id,name,'Supplies',text,{...stats},pic(id),stats['Default slot'] ?
      'Available in your quick slots from the start.' : 'Available from the start. Cycle fighting styles with Q or the weapon icon.')
  }

  add('currency-coin',currencyNames.coin,'Currency','The common mint used in every market. Spend crowns on supplies, gear, local services and exchange orders.',
    {Starting:24,Monster:2,Guardian:35},specimen('currency','coin'),'Sell goods or fish, finish jobs, open chests or defeat enemies.')
  for(const [frontier,name] of mints.entries()){
    const {origin}=localCargo({frontier})
    const {mint,title,fee}=planetRecipes[frontier+4]
    add('currency-'+mint,name,'Currency','Spend '+fee+' at Craft → Planet relics to make the '+title+'.',
      {Origin:origin,Relic:title},specimen('currency',mint),
      'Hunt, mine, fell trees or open treasure on '+origin+'. Check your balance in Backpack → Wallet.')
  }
  for (const [r,[id,info]] of Object.entries(traders).entries()) {
    const name = currencyNames[id], region = worlds[r]?.name || 'Vesper', lunar = id === 'darkMatter'
    const sealed = rates({tradeSeals:[id]},id).sell
    add('currency-'+id,name,'Currency',info.story,
      {Origin:region,Buy:info.ask+' crowns',Sell:info.bid+' crowns','With seal':sealed+' crowns'},specimen('currency',id),
      lunar ? 'Earn on Vesper, from guardians and in expedition vaults. Also sold at the exchange.' :
        'Harvest trees or ore, open chests or fight in '+region+'. Also sold at the exchange.')
    add('seal-'+id,info.trader+' seal','Treasures','A permanent trading agreement. Sell '+name+' for more crowns and get one extra unit of each material in this trader’s crates.',
      {Cost:info.seal+' '+name,'Sale price':sealed+' crowns'},pic('mail'),'Wallet → Traders → '+info.trader+'.')
    const goods = materials.filter((m,i)=>lunar ? i%3===2 : Math.floor(i/3)===r)
    add('crate-'+id,region+' forge crate','Materials','Delivers '+goods.map(m=>m.name).join(', ')+' directly to the Armory.',
      {Cost:(lunar?1:4)+' '+name,Standard:'2 each','With seal':'3 each'},pic('bag'),'Wallet → Forge crates.')
  }
  for (const [i,m] of materials.entries()) {
    const region = worlds[Math.floor(i/3)].name
    const action = ['In your backpack, refine timber from','In your backpack, refine ordinary ore from','Defeat monsters and guardians in'][i%3]
    const sources=harvestCatalogue.filter(h=>refinement(h.id)?.metal==='metal:'+i)
      .map(h=>[h.name+' · '+h.origin,ingredientPage(h.id)])
    const night=i===5?' Night demons in any realm can drop one extra Pyrestone (1 in 8). A Hell Beast always drops three.':''
    add('material-'+i,m.name,'Materials',m.lore,{Realm:region,Trait:traits[m.trait],Use:'Menus → Forge'},
      specimen('material',i),action+' '+region+'. Also found in chests and matching forge crates.'+night,
      night?['creature-night-demon','creature-hell-beast']:sources.length?['guide-refining']:[],sources.length?{'Refine one of':sources}:undefined)
  }

  add('fishing-line','Handline','Fishing','Tap a rod or float to reel in a waiting line. Ditch rod in Backpack → Fish → Lines permanently discards the rod and any catch from anywhere. Choose Craft replacement to regain one rod. After a bite, return and tap the rod or float or press E nearby. The catch waits until there is room in your pack.',
    {Cost:'Three starter rods',Replacement:'2 wood · 1 ordinary ore',Lines:3,Wait:'34–77 seconds per plain hook'},pic('fish'),'Press E in quick succession by the shore or tap open water for each cast. Optional glowshrooms and trail bait are spent on casting.')
  add('fishing-rod','Spring rod','Fishing','The spring keeps the float steady. Fish bite 20% sooner and rare catches become more likely.',
    {Cost:'3 wood · 1 ordinary ore',Speed:'20% faster',Experience:'12 Crafting XP'},pic('fish'),'Backpack → Fish → Catch. Craft once to equip automatically.')
  for (const [i,[name,length,text]] of fishGuide.entries()) {
    const region = shoals[Math.floor(i/4)].label, k = i%4
    add('fish-'+i,name,'Fishing',text,
      {Realm:region,Rarity:fishRarity[k],Length:Math.round(length*.75)+'–'+Math.round(length*1.4)+' cm',
        Sell:fishValue[k]+' crowns',Cooking:dishes[k][0],'At a fire':fishByproduct(i).reverse().join(' '),Experience:(8+4*k)+' Fishing XP'},
      specimen('fish',i),'Cast a line in '+region+'. Return to the float after a bite. Near a campfire, open Fish → Catch to cook or process the fish.')
  }
  for (const [i,[name,hp]] of dishes.entries()) {
    const stew = i===4
    add('meal-'+i,name,'Fishing','A packed meal that restores up to '+hp+' HP. Eat it from Backpack → Fish → Meals.',
      {Ingredients:stew ? '1 fish · 1 glowshroom · 1 sunleaf' : '1 '+fishRarity[i].toLowerCase()+' fish',
        Healing:hp+' HP',Hunger:'−'+(35+i*10),Cooking:stew?'Level 2':'Level 1',Experience:(12+i*3)+' Cooking XP'},
      specimen('meal',i),stew ? 'Cook by a campfire or buy a pot from a bakery for 12 crowns.' : 'Cook a matching catch beside a campfire.')
  }

  for (const [i,m] of relics.entries()) {
    const region = worlds[Math.floor(i/3)].name, location = places[i%3]
    add('relic-'+i,m.name,'Treasures',m.description,{Realm:region,Location:location,Collection:(i+1)+' / '+relics.length},
      specimen('relic',i),'Open the chest at the '+location.toLowerCase()+' in '+region+'.')
  }
  for (const [r,w] of worlds.entries()) {
    const trophy = trophies[r]
    const chapter=campaign.findIndex(e=>e.guardian&&e.world===r)+1
    add('sigil-'+r,w.sigil,'Treasures',sigilUses[r],{Realm:w.name,Guardian:w.boss,Chapter:chapter,Collection:(r+1)+' / 4'},
      pic(['sun','fire','feather','moon'][r]),'Follow J → Story to chapter '+chapter+'. Enter Warden’s Gate and defeat '+w.boss+'.')
    add('trophy-'+r,trophy.name,'Treasures',trophy.power,{Realm:w.name,Guardian:w.boss,Duration:'Permanent'},
      specimen('trophy',r),'Defeat '+w.boss+' in the Sealed Vault. The effect activates automatically.')
    add('letter-'+r,w.letter.title,'Treasures','An optional letter from Nell’s mail route. Reread it in J → Letters.',
      {Realm:w.name,Sender:w.letter.from,Location:w.village},pic('mail'),'Find the envelope in '+w.village+'.')
  }
  for (const [id,name,icon,text,source] of caseItems) {
    add('post-'+id,name,'Treasures',text,{Quest:'The Black Post',Type:['spur','purse','press'].includes(id)?'Daily reward':'Quest item'},
      pic(icon),source)
  }
  return pages
}

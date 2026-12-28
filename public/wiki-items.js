import {shoals} from './fish-species.js'
import {disciplines} from './disciplines.js'
import {raw} from './harvests.js'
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

export const supplies = {
  wood: [4,'Split heartwood holds a warm coal all night. Save some for a campfire before a long expedition.',
    'Chop a tree in four or five strokes, pick up a log or visit a market.',{Tree:'3 base',Log:'1 base',Skill:'Woodcutting'}],
  ore: [9,'A silver vein runs through each piece. Smiths use it for tools, starplate and ship parts.',
    'Mine ore deposits outdoors or underground. Also sold at markets.',{Deposit:'2 base, three strikes',Skill:'Mining'}],
  crystal: [16,'A bright shard of condensed starlight. Keep one for the warp drive and another for the forge.',
    'Mine star ore, open a chest, solve the daily library riddle or defeat a guardian.',{Deposit:'25%',Guardian:3}],
  shroom: [4,'Soft caps that glow through a coat pocket. Eat one in a pinch or save two for a tonic.',
    'Gather clusters in the wild, grow them in a garden or buy them at market.',{Healing:'14 HP',Cluster:'1 base',Slot:5}],
  flower: [5,'These leaves hold the heat of the afternoon. Mix one into glow stew or bring one to a chapel to heal.',
    'Gather small flowers in meadows and forests. Gardens produce sunleaf every three minutes of active play.',{Plant:'1 base',Skill:'Herbalism'}],
  potion: [14,'A corked bottle of concentrated mushroom broth. A quick drink can turn a losing fight.',
    'Brew a tonic, open chests, buy one at market or defeat every seventh foe.',{Healing:'36 HP',Slot:4}],
}
const recipeNotes = {
  ...Object.fromEntries(brews.map(r=>[r.id,['Steep local produce with one glowshroom to preserve the healing broth without sunleaf.',{Output:'1 tonic'}]])),
  potion: ['Brew a portable dose from two bright caps and a leaf. Add one dose at Crafting levels 10, 25, 50, 75 and 99.',{Output:'1–6 tonics'}],
  fire: ['A camp restores health and sets a return point. Rest there to cook fresh fish. A new fire replaces your earlier one in the same area.',
    {Healing:'Full',Rest:'120 minutes, down to 45 at Firemaking 99',Slot:6}],
  bow: ['Loose arrows of light without carrying ammunition. Bows, crossbows and pistols train Archery. At Archery 6, the Comet bow can use the Iron crossbow technique.',
    {Range:disciplines.bow[0].range+' px',Interval:disciplines.bow[0].delay+' s',Slot:7}],
  blade: ['Reheat your blade with star ore and aether. Each temper adds seven damage to the previous blade.',{Ranks:3,Gain:'+7 per rank'}],
  shield: ['Fit a permanent plate of star ore under your coat. You can still carry a shield in your left hand. Its Guard bonus combines with the plate’s protection.',{Mitigation:'30%'}],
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
  ['axe','Axe','A short-handled axe for cutting heartwood. Hold the action button by a tree to keep swinging.',{Slot:2,Skill:'Woodcutting'}],
  ['pick','Pickaxe','Crack star ore to collect metal in three strikes with a chance for aether.',{Slot:3,Skill:'Mining'}],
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
const price = cost => Object.entries(cost).map(([k,n])=>n+' '+(items[k]||fieldMaterials[k]?.name||cargo[k]?.name||k).toLowerCase()).join(' · ')

// The wiki reads the same tables as the game. It can also be generated by
// Node without a running game, an active save or any browser globals.
export function itemPages() {
  const pages = []
  function add(id,name,category,description,stats,art,source) {
    pages.push({id,name,category,description,stats,art,source})
  }
  for (const [id,[buy,description,source,details]] of Object.entries(supplies)) {
    add('item-'+id,items[id],'Supplies',description,{...details,'Base value':buy+' crowns',Market:'Varies with local stock and relations'},
      pic(id),source)
  }
  for (const [id,plant] of Object.entries(plants)) {
    const brew=brews.find(r=>Object.hasOwn(r.cost,id))
    add('item-'+id,plant.name,'Supplies',plant.description,
      {Harvest:'1 base',Skill:'Herbalism',Use:'Backpack',Recipe:brew.title},pic(plant.icon),plant.source)
  }
  for(const m of Object.values(raw)){
    add('native-'+m.id,m.name,'Materials','Use in recipes, take to a workshop or export to a foreign village.',
      {Origin:m.origin,'Can replace':items[m.base]||plants[m.base].name},specimen('raw',m.id),m.source)
  }
  for(const m of Object.values(fieldMaterials)){
    const upgrade=recipes.find(r=>r.biome===m.biome)
    add('field-'+m.id,m.name,'Materials','Look for the glint and check the prompt for '+m.name+'. The full harvest goes into this stack. Keep two for '+upgrade.title+'. '+upgrade.desc,
      {Habitat:m.origin,Recipe:upgrade.title},specimen('field',m.id),m.source)
  }
  for (const r of recipes) {
    const [text,stats] = recipeNotes[r.id]||[r.desc,{Collection:r.group,...(r.fee?{Fee:r.fee+' '+currencyLabel(r.mint)}:{})}]
    const skill = r.id === 'fire' ? 'Firemaking' : 'Crafting'
    add('recipe-'+r.id.replaceAll('_','-'),r.title,'Crafting',text,{Ingredients:price(r.cost),...(r.craft?{'Crafting level':r.craft}:{}),...stats,Experience:'15 '+skill+' XP'},
      pic(r.icon),'Backpack → Craft. '+r.desc)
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
    add('item-'+id,name,'Supplies',text,{...stats},pic(id),stats.Slot ?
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
    const action = ['Chop trees (regional yield every fourth harvest)','Mine star ore (regional yield every fourth harvest)','Defeat monsters and guardians'][i%3]
    add('material-'+i,m.name,'Materials',m.lore,{Realm:region,Trait:traits[m.trait],Use:'Menus → Forge'},
      specimen('material',i),action+' in '+region+'. Also found in chests and matching forge crates.')
  }

  add('fishing-line','Handline','Fishing','Tap a rod or float to reel in a waiting line. Ditch rod in Backpack → Fish → Lines permanently discards the rod and any catch from anywhere. Choose Craft replacement to regain one rod. After a bite, return and tap the rod or float or press E nearby. The catch waits until there is room in your pack.',
    {Cost:'Three starter rods',Replacement:'2 heartwood · 1 star ore',Lines:3,Wait:'34–77 seconds per plain hook'},pic('fish'),'Press E in quick succession by the shore or tap open water for each cast. Optional glowshrooms and trail bait are spent on casting.')
  add('fishing-rod','Spring rod','Fishing','The spring keeps the float steady. Fish bite 20% sooner and rare catches become more likely.',
    {Cost:'3 heartwood · 1 star ore',Speed:'20% faster',Experience:'12 Crafting XP'},pic('fish'),'Backpack → Fish → Catch. Craft once to equip automatically.')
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

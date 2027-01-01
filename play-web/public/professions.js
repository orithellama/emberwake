import {guildSupplies} from './guild-supplies.js'
import {skillProgress,skillLevel,xpCap,manaGrowth,masterySteps,batchSizes} from './progression.js'
import {fitsPack,packFull} from './pack.js'
import {raw,costPlan,localYield,ingredientPlan} from './harvests.js'
import {courses,initCourses,objective,specialistKill,wearing} from './skill-courses.js'
import {skillName} from './score-skills.js'

// The original harvesting, fishing and combat records remain the source of
// truth for their respective disciplines. New trades use a separate XP book.
const old={
  woodcutting:['skill','wood'],mining:['skill','ore'],herbalism:['skill','gather'],
  combat:['skill','combat'],craft:['skill','craft'],fire:['skill','fire'],
  fishing:['fishing','xp'],cooking:['fishing','cooking'],swordsmanship:['mastery','sword'],
  archery:['mastery','gun'],magic:['mastery','staff']
}
export const groups=['Gathering','Artisan','Combat','Advanced']
const entries=[
  ['Woodcutting','axe','Fell a tree or gather a fallen log for 8 XP. Trees give extra XP at levels 6, 11 and 16.','Split timber',{wood:1},{planks:3}],
  ['Mining','pick','Mine veins for 8 XP or guild copper and iron for 12 XP. Earn extra XP at levels 6, 11 and 16. You can also mine asteroids.','Pan for aether',{ore:2},{crystal:1}],
  ['Fishing','fish','Cast up to three lines near water. Return to the floats and collect fish for XP.','Set eel traps',{wood:1},{rations:2}],
  ['Farming','flower','Plant native crops in Craft → Nature. Harvest beds or tend crops and livestock at home.','Collect seed',{flower:1},{seed:4}],
  ['Hunting','bow','Defeat monsters, then use bait to tame wild companions.','Lay a snare',{wood:1},{hide:2}],
  ['Herbalism','shroom','Gather wild plants or mushrooms. Collect more at levels 6, 11 and 16.','Spore culture',{flower:1},{shroom:2}],
  ['Smithing','hammer','Forge blades and armor in Crafting. Repair a worn weapon in Survival.','Cast fittings',{ore:2},{parts:2}],
  ['Alchemy','potion','Brew tonics or mana potions in Craft → Camp. Mix cordials in the Guild workshop.','Distil a tonic',{shroom:2},{potion:1}],
  ['Cooking','fire','Cook a catch near fire. Cooking 2 unlocks glow stew.','Bake travel bread',{shroom:1},{rations:3}],
  ['Construction','house','Saw braces in the Guild workshop or repair districts in War & aid → Public works. Press Z to build tents, snares and settlement buildings.','Run the sawmill',{wood:2},{planks:7}],
  ['Tailoring','shield','Tan hides and stitch leather in the Guild workshop. Sew travel clothes in Survival. A lining raises maximum health.','Fit lining',{hide:2},{lining:1}],
  ['Enchanting','relic','Refine ore for aether and defeat night creatures. Bound runes raise damage on every weapon.','Inlay a rune',{crystal:2,ore:1},{rune:1}],
  ['Swordsmanship','sword','Strike with the blade. Mastery raises melee damage.','Counter drill',{coin:4},{focus:1}],
  ['Archery','bow','Land hits with a bow or crossbow. Guns train Marksmanship separately.','Pack a quiver',{wood:2},{quiver:1}],
  ['Magic','staff','Land spells with a wand or staff. Each Magic level adds '+manaGrowth.magic+' max mana. Each point of gear Magic adds '+manaGrowth.gear+' more. Only the active weapon counts toward mana.','Prepare a spell',{crystal:1},{focus:2}],
  ['Defense','shield','Block incoming hits or parry just before impact. Wards halve incoming damage.','Brace armor',{ore:1},{ward:1}],
  ['Stealth','moon','Sneak in Survival and ambush an unaware enemy. Use the bait recipe to tame animals.','Scout tracks',{coin:4},{bait:2}],
  ['Summoning','star','Defeat night creatures, bond with animal companions, or hatch a drake.','Bind a spirit',{crystal:1,flower:1},{essence:2}],
  ['Engineering','gear','Make clockwork parts in the Guild workshop, build survival equipment or repair ship systems.','Refine scrap',{ore:1,wood:1},{parts:3}],
  ['Piloting','warp','Fly between stations in space. Distance traveled under power earns flight experience.','Certify pilot',{coin:8},{pilot:1}],
  ['Robotics','gear','Explore new places with a Tinker beetle, assemble it in Companions, or commission ships and drones in orbit.','Build sentinel',{parts:2},{sentinel:1}],
  ['Archaeology','book','Discover new caves and vaults. Excavate meteor sites, scan fossils or decipher wreck tapes.','Restore pottery',{ore:2,flower:1},{coin:12}],
  ['Astronomy','compass','Map unexplored outdoor regions and align telescopes on other planets.','Chart a star',{crystal:1},{chart:2}],
  ['Diplomacy','mail','Trade at shops, bargain for higher offers, deliver relief or negotiate treaties in War & aid.','Broker an order',{wood:2,flower:1},{coin:7}]
]
const original=entries.map(([name,art,desc,action,cost,gain],i)=>({id:name.toLowerCase(),name,art,desc,action,cost,gain,group:groups[Math.floor(i/6)]}))
export const trades=[...original,...courses]
// Cape numbers are persisted. Combat, Crafting and Firemaking occupy 25–27.
export const capeOrder=[...original.map(t=>t.id),'combat','craft','fire',...courses.map(t=>t.id)]
const byId=Object.fromEntries(trades.map(t=>[t.id,t]))
const knownSkill=id=>Object.hasOwn(old,id)||Object.hasOwn(byId,id)
export const workshopItems={
  ...guildSupplies,
  planks:['Planks','wood','Wall and ship construction'],seed:['Seed','flower','Sow at the farm'],rations:['Rations','shroom','Feed livestock, recruits and companions'],
  hide:['Hide','shield','Tailor a health lining'],parts:['Parts','gear','Robotics and industry'],lining:['Lining','shield','+3 max HP each, 5 to 10 with Tailoring'],
  rune:['Bound rune','relic','+1 attack each, 4 to 9 with Enchanting'],focus:['Focus','star','+4 damage on the next hit'],quiver:['Quiver','bow','+5 ranged damage for 10 hits'],
  ward:['Ward','shield','Halves the next hit taken'],bait:['Bait','shroom','Tame wild animals'],essence:['Essence','star','Hatch eggs or bind a spirit'],
  pilot:['Pilot','warp','Command a new fleet ship'],sentinel:['Sentinel','gear','Adds 2 defense to a settlement'],chart:['Star chart','compass','Jump to a reported event from safety']
}
const materials=workshopItems
const labels={coin:'Crowns',flower:'Sunleaf',ore:'Star ore',wood:'Heartwood',shroom:'Glowshroom',potion:'Tonic',manaPotion:'Mana potion',crystal:'Aether'}
export {xpCap}
const clean=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,1e9):0
export function initBook(s){
  initCourses(s)
  const prev=s.professions
  s.professions=Object.fromEntries(trades.filter(t=>!old[t.id]).map(t=>[t.id,clean(prev?.[t.id])]))
  const stock=s.workshop
  s.workshop=Object.fromEntries(Object.keys(materials).map(id=>[id,clean(stock?.[id])]))
}
function account(s,id){
  const [book,key]=old[id]||['professions',id]
  return [s[book],key]
}
export function points(s,id){
  if(!knownSkill(id))return 0
  const [book,key]=account(s,id)
  return Math.min(xpCap,clean(book?.[key]))
}
export const rank=(s,id)=>skillLevel(points(s,id))
// Keep the panel and the transaction on the same thresholds and XP cap.
export const workshopMinutes=level=>Math.max(6,30-Math.floor(level/4))
export function progress(s,id){
  const p=skillProgress(points(s,id)),{level}=p
  const bonus=masterySteps(p.xp)
  const full=(id==='tailoring'&&s.workshop.lining>=5+bonus)||(id==='enchanting'&&s.workshop.rune>=4+bonus)
  return {...p,full,
    minutes:workshopMinutes(level)}
}
export function train(s,id,n){
  if(!knownSkill(id)||!Number.isSafeInteger(n)||n<=0)return 0
  const [book,key]=account(s,id)
  const current=points(s,id),earned=Math.min(xpCap-current,n)
  if(earned)book[key]=current+earned
  if(id==='medicine')objective(s,id)
  return earned
}
const purse=(s,k)=>Object.hasOwn(materials,k)?s.workshop:s.bag
export const amount=(s,k)=>clean(purse(s,k)?.[k])
export const label=k=>raw[k]?.name||materials[k]?.[0]||labels[k]||(knownSkill(k)?skillName(k):k)
export const describe=cost=>Object.entries(cost).map(([k,n])=>n+' '+label(k)).join(' · ')
export const afford=(s,cost)=>Object.entries(costPlan(s,cost)).every(([k,n])=>
  (Object.hasOwn(materials,k)||Object.hasOwn(labels,k)||Object.hasOwn(raw,k))&&clean(n)===n&&amount(s,k)>=n)
export function transfer(s,cost,gain={}){
  if(!afford(s,cost))return false
  cost=costPlan(s,cost)
  for(const [k,n] of Object.entries(cost))purse(s,k)[k]-=n
  for(const [k,n] of Object.entries(gain))purse(s,k)[k]=Math.min(1e9,amount(s,k)+n)
  return true
}
export function supplies(s){
  return Object.entries(materials).flatMap(([id,[name,art,use]])=>s.workshop[id]?[{id,name,art,use,n:s.workshop[id]}]:[])
}
// Harvesting awards its own skill at the node. Delivering supplies,
// processing them or building with them is a separate action.
export function fieldStudy(game,event,source){
  if(event==='defeat')specialistKill(game,source)
  if(event==='explore'){
    if(!source.inside)game.train('astronomy',4)
    if(source.inside==='cave'||source.inside==='dungeon'||source.inside?.startsWith('deep')||
      (!source.inside&&['cave','dungeon','shipwreck','graveyard'].includes(source.type)))game.train('archaeology',12)
    const party=game.s.companions
    const mate=party?.roster.find(o=>o.id===party.active&&o.energy>0)
    if(mate)game.train(mate.kind==='beetle'?'robotics':mate.kind==='recruit'?'diplomacy':'summoning',6)
  }else if(event==='defeat'&&(source.nightborn||source.crawler)){
    game.train('summoning',12)
    game.train('enchanting',8)
  }
}

export function workshopBatches(s,id){
  if(id==='tailoring'||id==='enchanting')return [1]
  return batchSizes.slice(0,1+masterySteps(points(s,id)))
}
export function batchRecipe(s,t,count){
  const scaled=items=>Object.fromEntries(Object.entries(items).map(([k,n])=>[k,n*count]))
  const gain=scaled(t.gain)
  if(t.id==='marksmanship'&&wearing(s,t.id))gain.quiver*=2
  return {cost:scaled(t.cost),gain:localYield(s,gain)}
}
export function practice(game,id,produce,count=1){
  const s=game.s,t=byId[id]
  if(!Object.hasOwn(byId,id))return 'No such profession.'
  // Old saves and outstanding controls can only request a recipe.
  if(produce!==true)return 'Train in the field. '+t.desc
  if(!game.canRest())return 'Leave combat before working.'
  const p=progress(s,id)
  if(p.level<2)return 'Requires level 2.'
  if(p.full)return 'Fully improved.'
  if(!workshopBatches(s,id).includes(count))return 'Batch size locked.'
  const {cost,gain}=batchRecipe(s,t,count)
  if(!fitsPack(s,gain,costPlan(s,cost)))return packFull
  if(!transfer(s,cost,gain)){
    const missing=Object.entries(ingredientPlan(s,cost)).flatMap(([k,n])=>n>amount(s,k)?[[k,n-amount(s,k)]]:[])
    return 'Gather '+describe(Object.fromEntries(missing))+'.'
  }
  s.minutes+=p.minutes*count
  if(id==='tailoring')game.heal(3)
  game.sound('loot');game.advanceWorld();game.emit('save')
  return ''
}
export function professionPages(){
  return [...trades.map(t=>({id:'profession-'+t.id,name:t.name+' apprenticeship',category:'Skills',art:['icon',t.art],
    description:t.desc+(t.quest?' Skills → '+t.name+' → Activities · '+t.quest+' · '+t.goal+' to unlock '+t.tool+'. '+t.effect:''),source:'Earn XP in the field. At level 2, open Menus → Professions → '+t.group+' to make supplies. These profession recipes award no XP. Guild quests → Workshop recipes earn XP.',
    stats:{Levels:'1–99',Recipe:t.action,Cost:describe(t.cost),Result:describe(t.gain),'Work time':'30 minutes, down to 6 at level 96'}})),
    ...Object.entries(materials).filter(([id])=>!guildSupplies[id]).map(([id,[name,art,use]])=>({id:'workshop-'+id,name,category:'Materials',art:['icon',art],description:use+'. Stored in the workshop section of your backpack.',stats:{Uses:use},
      source:trades.filter(t=>t.gain[id]).map(t=>t.name+' level 2 · '+t.action).join(' or ')||'Track animals or browse the companions panel.'}))]
}

// The original harvesting, fishing and combat records remain the source of
// truth for their respective disciplines. New trades use a separate XP book.
const old={
  woodcutting:['skill','wood'],mining:['skill','ore'],herbalism:['skill','gather'],
  fishing:['fishing','xp'],cooking:['fishing','cooking'],swordsmanship:['mastery','sword'],
  archery:['mastery','gun'],magic:['mastery','staff']
}
export const groups=['Gathering','Artisan','Combat','Advanced']
const entries=[
  ['Woodcutting','axe','Fell trees. Gain extra timber at levels 6, 11 and 16.','Split timber',{wood:1},{planks:3}],
  ['Mining','pick','Mine veins on foot or in orbit. Gain extra ore at levels 6, 11 and 16.','Pan for aether',{ore:2},{crystal:1}],
  ['Fishing','fish','Land catches in shallow water. Use your catch in camp kitchens.','Set eel traps',{wood:1},{rations:2}],
  ['Farming','flower','Sow and harvest crops in your domain. Higher ranks bring a larger harvest.','Collect seed',{flower:1},{seed:4}],
  ['Hunting','bow','Track wild animals or bring down foes. Train a wild companion with bait.','Lay a snare',{wood:1},{hide:2}],
  ['Herbalism','shroom','Collect herbs or mushrooms. Gather more at levels 6, 11 and 16.','Spore culture',{flower:1},{shroom:2}],
  ['Smithing','hammer','Forge equipment and temper weapons. Produce fittings for the militia.','Cast fittings',{ore:2},{parts:2}],
  ['Alchemy','potion','Brew tonics and elixirs. Distil mushrooms in the guild laboratory.','Distil a tonic',{shroom:2},{potion:1}],
  ['Cooking','fire','Cook a catch near fire. Cooking 2 unlocks glow stew.','Bake travel bread',{shroom:1},{rations:3}],
  ['Construction','house','Build homestead plots and civic works. Sawmills supply walls and trade depots.','Run the sawmill',{wood:2},{planks:7}],
  ['Tailoring','shield','Cut hides into warm lining. A fitted lining increases maximum health.','Fit lining',{hide:2},{lining:1}],
  ['Enchanting','relic','Bind aether to a weapon for bonus damage on all styles.','Inlay a rune',{crystal:2,ore:1},{rune:1}],
  ['Swordsmanship','sword','Strike with the blade. Mastery raises melee damage.','Counter drill',{coin:4},{focus:1}],
  ['Archery','bow','Fire a bow or pistol. Draw training improves your ranged weapons.','Fletch a quiver',{wood:2},{quiver:1}],
  ['Magic','staff','Cast with your staff. More mastery increases spell damage.','Prepare a spell',{crystal:1},{focus:2}],
  ['Defense','shield','Time blocks and parries. Set protective wards before an encounter.','Brace armor',{ore:1},{ward:1}],
  ['Stealth','moon','Sneak and ambush enemies. Trail signs reveal promising ground for a hunt.','Scout tracks',{coin:4},{bait:2}],
  ['Summoning','star','Bond with companions. Earn loyalty by training or hatching them.','Bind a spirit',{crystal:1,flower:1},{essence:2}],
  ['Engineering','gear','Repair engines and install modules. Make parts for machines and ships.','Refine scrap',{ore:1,wood:1},{parts:3}],
  ['Piloting','warp','Visit orbital stations and explore the system. Train pilots for your fleet.','Certify pilot',{coin:8},{pilot:1}],
  ['Robotics','gear','Assemble a mechanical companion from parts. Drones stand watch at home.','Build sentinel',{parts:2},{sentinel:1}],
  ['Archaeology','book','Excavate meteor sites, solve ancient locks and restore relics for museums.','Restore pottery',{ore:2,flower:1},{coin:12}],
  ['Astronomy','compass','Chart signals in space and chart the world beneath you.','Chart a star',{crystal:1},{chart:2}],
  ['Diplomacy','mail','Help citizens, supply relief and sign treaties. Improve your market rates.','Broker an order',{wood:2,flower:1},{coin:7}]
]
export const trades=entries.map(([name,art,desc,action,cost,gain],i)=>({id:name.toLowerCase(),name,art,desc,action,cost,gain,group:groups[Math.floor(i/6)]}))
const byId=Object.fromEntries(trades.map(t=>[t.id,t]))
const materials={
  planks:['Planks','wood','Wall and ship construction'],seed:['Seed','flower','Sow at the farm'],rations:['Rations','shroom','Feed livestock, recruits and companions'],
  hide:['Hide','shield','Tailor a health lining'],parts:['Parts','gear','Robotics and industry'],lining:['Lining','shield','+3 max HP each, up to 5'],
  rune:['Bound rune','relic','+1 attack each, up to 4'],focus:['Focus','star','+4 damage on the next hit'],quiver:['Quiver','bow','+5 ranged damage for 10 hits'],
  ward:['Ward','shield','Halves the next hit taken'],bait:['Bait','shroom','Tame wild animals'],essence:['Essence','star','Hatch eggs or bind a spirit'],
  pilot:['Pilot','warp','Command a new fleet ship'],sentinel:['Sentinel','gear','Adds 2 defense to a settlement'],chart:['Star chart','compass','Jump to a reported event from safety']
}
const labels={coin:'Crowns',flower:'Sunleaf',ore:'Star ore',wood:'Heartwood',shroom:'Glowshroom',potion:'Tonic',crystal:'Aether'}
export const xpCap=24*98*98
const clean=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,1e9):0
export function initBook(s){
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
  if(!Object.hasOwn(byId,id))return 0
  const [book,key]=account(s,id)
  return Math.min(xpCap,clean(book?.[key]))
}
export const rank=(s,id)=>Math.min(99,1+Math.floor(Math.sqrt(points(s,id)/24)))
// Keep the panel and the transaction on the same thresholds and XP cap.
export function progress(s,id){
  const xp=points(s,id),level=rank(s,id),remaining=xpCap-xp
  const start=24*(level-1)**2,next=24*level**2
  const full=(id==='tailoring'&&s.workshop.lining>=5)||(id==='enchanting'&&s.workshop.rune>=4)
  return {xp,level,full,toNext:remaining?next-xp:0,fraction:remaining?(xp-start)/(next-start):1,
    lesson:Math.min(remaining,level*24),work:level<2||full?0:Math.min(remaining,20+level*3),
    minutes:Math.max(6,30-Math.floor(level/4))}
}
export function train(s,id,n){
  if(!Object.hasOwn(byId,id)||!Number.isSafeInteger(n)||n<=0)return 0
  const [book,key]=account(s,id)
  const current=points(s,id),earned=Math.min(xpCap-current,n)
  if(earned)book[key]=current+earned
  return earned
}
const purse=(s,k)=>Object.hasOwn(materials,k)?s.workshop:s.bag
export const amount=(s,k)=>clean(purse(s,k)?.[k])
export const label=k=>materials[k]?.[0]||labels[k]||byId[k]?.name||k
export const describe=cost=>Object.entries(cost).map(([k,n])=>n+' '+label(k)).join(' · ')
export const afford=(s,cost)=>Object.entries(cost).every(([k,n])=>Object.hasOwn(materials,k)||Object.hasOwn(labels,k)?clean(n)===n&&amount(s,k)>=n:false)
export function transfer(s,cost,gain={}){
  if(!afford(s,cost))return false
  for(const [k,n] of Object.entries(cost))purse(s,k)[k]-=n
  for(const [k,n] of Object.entries(gain))purse(s,k)[k]=Math.min(1e9,amount(s,k)+n)
  return true
}
export function supplies(s){
  return Object.entries(materials).flatMap(([id,[name,art,use]])=>s.workshop[id]?[{id,name,art,use,n:s.workshop[id]}]:[])
}
export function practice(game,id,produce){
  const s=game.s,t=byId[id]
  if(!Object.hasOwn(byId,id))return 'No such profession.'
  if(!game.canRest())return 'Leave combat before working.'
  const p=progress(s,id)
  if(!produce){
    if(!p.lesson)return 'Mastered.'
    // A season of apprenticeship is feasible even at high ranks.
    if(!transfer(s,{coin:3}))return 'Lessons cost 3 crowns.'
    train(s,id,p.lesson)
    s.minutes+=60
  }else{
    if(p.level<2)return 'Requires level 2.'
    if(p.full)return 'Fully improved.'
    if(!transfer(s,t.cost,t.gain)){
      const missing=Object.entries(t.cost).flatMap(([k,n])=>n>amount(s,k)?[[k,n-amount(s,k)]]:[])
      return 'Gather '+describe(Object.fromEntries(missing))+'.'
    }
    s.minutes+=p.minutes
    train(s,id,p.work)
    if(id==='tailoring')game.heal(3)
  }
  game.xp(5);game.sound('level');game.advanceWorld();game.emit('save')
  return ''
}
export function professionPages(){
  return [...trades.map(t=>({id:'profession-'+t.id,name:t.name+' apprenticeship',category:'Skills',art:['icon',t.art],
    description:t.desc,source:'Open Realm → Professions → '+t.group+'. Practise in the field or pay for a lesson, then use the level 2 workshop action.',
    stats:{Levels:'1–99',Lesson:'3 crowns · 60 game minutes',Recipe:t.action,Cost:describe(t.cost),Result:describe(t.gain),'Work time':'30 minutes, down to 6 at level 96'}})),
    ...Object.entries(materials).map(([id,[name,art,use]])=>({id:'workshop-'+id,name,category:'Materials',art:['icon',art],description:use+'. Stored in the workshop section of your backpack.',stats:{Uses:use},
      source:trades.filter(t=>t.gain[id]).map(t=>t.name+' level 2 · '+t.action).join(' or ')||'Track animals or browse the companions panel.'}))]
}

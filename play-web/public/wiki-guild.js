import {guildQuests,guildRecipes,guildSupplies,guildSkill,guildLabel,guildWorld,ingredientName} from './guild-data.js'
import {workshopItems} from './professions.js'
import {harvestMinutes} from './regrowth.js'
import {stories,contracts,disciplines,patterns,pets,studyRanks} from './lodge-data.js'

const quest=id=>'guild-quest-'+id
const recipe=id=>'guild-recipe-'+id
const gear=id=>'gear-'+id
const workshop=id=>'workshop-'+id
const site=id=>id<4?'planet-'+id:'space-survey-'+(id-4)
const skill=id=>({craft:'skill-craft',combat:'skill-combat',courier:'skill-level'})[id]||'profession-'+id
const requirements=levels=>Object.entries(levels).map(([id,n])=>[guildSkill(id)+' '+n,skill(id)])
const byRecipe=new Map(guildRecipes.map(r=>[r.id,r]))
const byQuest=new Map(guildQuests.map(q=>[q.id,q]))
const questRef=id=>[byQuest.get(id).title,quest(id)]
const recipeRef=r=>[r.title,recipe(r.id)]
const item=id=>id==='coin'?'currency-coin':id.startsWith('gear:')?gear(id.slice(5)):Object.hasOwn(workshopItems,id)?workshop(id):
  id.startsWith('raw')?'native-'+id:'item-'+id
const list=(items,ingredients=false)=>Object.entries(items).map(([id,n])=>[
  n+' × '+(ingredients?ingredientName(null,id,n):guildLabel(id)),
  ingredients&&id==='wood'?'guide-harvesting':item(id)
])
const rewards=items=>Object.entries(items).map(([id,n])=>[n+' '+guildSkill(id)+' XP',skill(id)])
const recipesOf=q=>q.steps.filter(step=>step.event==='make').map(step=>byRecipe.get(step.key))
const workshopPath='J → Guild quests → Workshop'

// Total the actual materials across batches, using up earlier craft outputs
// before adding another ingredient to the list. Field gathering still counts
// as an input. It is credited only by the active quest objective in the game.
function shoppingList(q){
  const stock={},needed={}
  function spend(cost,times){
    for(const [id,n] of Object.entries(cost)){
      const left=(stock[id]||0)-times*n
      if(left<0)needed[id]=(needed[id]||0)-left
      stock[id]=Math.max(0,left)
    }
  }
  for(const step of q.steps)if(step.event==='make'){
    const r=byRecipe.get(step.key)
    spend(r.cost,step.count)
    for(const [id,n] of Object.entries(r.gain))stock[id]=(stock[id]||0)+n*step.count
  }
  spend(q.delivery,1)
  return list(needed,true)
}

function questPage(q){
  const recipes=recipesOf(q)
  const returnTo=q.turnIn.name
  const unlocks=guildRecipes.filter(r=>r.requires===q.id)
  const next=guildQuests.filter(other=>other.requires.includes(q.id))
  const levels={...q.levels}
  for(const r of recipes)levels[r.skill]=Math.max(levels[r.skill]||1,r.level)
  const guide='Accept this quest in J → Guild quests. Only the current step counts.'+
    (recipes.length?' Supplies total the recipe and delivery costs, including ingredients gathered during the quest.':'')+
    (Object.keys(q.delivery).length?' Set aside the delivery for your return.':'')
  return {
    id:quest(q.id),name:q.title,category:'Quests',series:'Guild',tier:q.tier,
    art:['icon',q.icon],caption:q.tier+' · '+q.arc,description:q.story,
    stats:{Patron:q.patron,Series:q.arc,Difficulty:q.tier,'Quest points':q.points},
    refs:{
      Levels:requirements(levels),
      Prerequisites:q.requires.length?q.requires.map(questRef):[['None']],
      World:[[guildWorld(q.turnIn.world),site(q.turnIn.world)]],
      Supplies:shoppingList(q),
      Recipes:recipes.map(recipeRef),
      Delivery:list(q.delivery),
      Rewards:[...list(q.rewards),...rewards(q.xp)],
      Unlocks:unlocks.map(recipeRef)
    },
    source:guide,sourceTitle:'Getting started',
    steps:[...q.steps.map(s=>({
      text:s.text+(s.count>1?' × '+s.count:''),
      guide:s.guide+(s.event==='solve'?' Choose “'+s.options[s.answer]+'”.':'')
    })),{text:'Report at '+returnTo,guide:'Stay outdoors and out of combat. Open J → Guild quests and choose Hand in.'}],
    spoiler:q.ending,
    related:['guide-guilds',...next.map(n=>quest(n.id)),...new Set(recipes.flatMap(r=>Object.keys(r.gain).filter(id=>id.startsWith('gear:')).map(item)))]
  }
}

function recipePage(r){
  const product=Object.keys(r.gain)[0]
  const art=product.startsWith('gear:')?['gear',Number(product.slice(5))]:product in guildSupplies?['entity','pack-item',product]:['icon',r.icon]
  return {
    id:recipe(r.id),name:r.title+' · recipe',category:'Crafting',art,
    caption:'Guild · '+guildSkill(r.skill)+' '+r.level,
    description:r.note,
    stats:{Station:'Guild workshop','Batch XP':r.xp+' '+guildSkill(r.skill)},
    refs:{Level:requirements({[r.skill]:r.level}),Quest:r.requires?[questRef(r.requires)]:[['None']],Ingredients:list(r.cost,true),Output:list(r.gain)},
    sourceTitle:'How to craft',source:'Open '+workshopPath+'. Choose '+r.title+'. If a guild quest requires this recipe, wait for its crafting step before making it.',
    related:['guide-guilds',...guildQuests.filter(q=>recipesOf(q).includes(r)).map(q=>quest(q.id))]
  }
}

export function guildGearPage(g,stats){
  const key='gear:'+g.id
  const r=guildRecipes.find(row=>row.gain[key])
  const reward=guildQuests.find(q=>q.rewards[key])
  const ref=reward?questRef(reward.id):null
  return {
    id:gear(g.id),name:g.name,category:'Gear',art:['gear',g.id],
    description:g.lore,stats,
    refs:{Recipe:[recipeRef(r)],Skill:requirements({[r.skill]:r.level}),Quest:r.requires?[questRef(r.requires)]:[['None']],Ingredients:list(r.cost,true),Reward:ref?[ref]:[]},
    source:(reward?'Complete “'+reward.title+'” for a copy and the pattern. ':'')+'Craft in '+workshopPath+'. Equip at courier level '+g.level+' from Gear (G).',
    related:['guide-guilds','guide-gear',...guildQuests.filter(q=>recipesOf(q).includes(r)).map(q=>quest(q.id))]
  }
}

function lodgePages(){
  const path='J → Guild quests → Hunter lodge'
  const chapter=id=>'lodge-story-'+id
  const studyGuide=studyRanks.map(([level,n])=>'Lv. '+level+' · '+(n===1?'guaranteed':'1 in '+n)).join(', ')
  const references=Object.fromEntries(Object.entries(disciplines).map(([id,[name]])=>[
    name,patterns.filter(p=>p.skill===id).map(p=>[guildSkill(id)+' '+p.level+' · '+p.name+' · '+p.notes+' specimen'+(p.notes>1?'s':''),skill(id)])
  ]))
  return [{
    id:'guide-lodge',name:'Hunter lodge',category:'Guides',art:['icon','bow'],
    description:'Open '+path+'. Take one warrant at a time from Master Fen. Hunt on the planet where you signed up and claim your marks there. Abandoning a warrant costs all progress on it.',
    stats:{Warrants:contracts.length,Stories:stories.length,Diaries:20,Patterns:patterns.length,'Guardian eggs':pets.length},
    source:'Gather, fish or fight to find maps. Follow three clues outdoors to recover a seal, 5 marks, 90 Archaeology XP and 55–100 crowns. Check Trophies for guardian eggs. Every 28th matching defeat guarantees a missing egg.',
    steps:[
      {text:'Spend your marks',guide:'Buy Fen’s glass for 12 marks to improve map odds from 1 in 32 to 1 in 16. A field case costs 25 marks and doubles specimens.'},
      {text:'Complete a diary on each planet',guide:'Harvest six times, defeat five enemies, visit a village and a city, enter a cave and kill a guardian or lair chief. Claim 12 marks and 160 Astronomy XP. Your local specimen odds improve by one step, for example from 1 in 8 to 1 in 7.'},
      {text:'Collect specimens',guide:'Chop trees, mine veins, catch fish or pick flowers and mushrooms. Odds by gathering skill level are '+studyGuide+'. Each successful study awards 10 XP plus the skill level. Spend specimens in Patterns.'},
      {text:'Follow a treasure map',guide:'You can hold one map at a time. Gathering, fishing and kills guarantee one within 60 attempts. Every third warrant also awards a map if you have none. Open Maps at each outdoor clue location and choose Search here.'}
    ],
    refs:{Stories:stories.map(q=>[q.name,chapter(q.id)]),Hunts:contracts.map(q=>['Hunting '+q.level+' · '+q.goal+' × '+q.count+' · '+q.marks+' marks',skill('hunting')]),
      Eggs:pets.map((p,i)=>[p.title+' · '+Array.from({length:5},(_,j)=>guildWorld(i+4*j)).join(', '),'companion-'+p.kind]),
      ...references},
    related:['guide-guilds','guide-harvesting','guide-skills','guide-dungeons']
  },...stories.map(q=>{
    const r=patterns.find(p=>p.story===q.id)
    return {
      id:chapter(q.id),name:q.name,category:'Quests',art:['icon',q.art],caption:'Hunter lodge · '+guildWorld(q.world),
      description:q.text,stats:{Planet:guildWorld(q.world),Steps:q.steps.length,Marks:8,Reward:q.reward},
      source:'Land on '+guildWorld(q.world)+'. Open '+path+' → Stories and select Begin story. Visits register on arrival, so leave the region and come back if you are already there.',
      refs:{World:[[guildWorld(q.world),site(q.world)]],Formula:[[r.name+' · '+guildSkill(r.skill)+' '+r.level,skill(r.skill)]],Ingredients:list(r.cost,true),Output:list(r.gain)},
      steps:q.steps.map(t=>({text:t.text,guide:t.kind==='puzzle'?'Choose “'+t.options[t.answer]+'”.':t.site?'Pin the '+t.site+' in Stories.':'Stay on '+guildWorld(q.world)+' until the counter fills.'})),
      spoiler:q.ending,related:['guide-lodge','guide-guilds']
    }
  })]
}

export function guildPages(){
  const pages=[{
    id:'guide-guilds',name:'Guild quests and crafting',category:'Guides',art:['icon','hammer'],
    caption:guildQuests.length+' quests · '+guildRecipes.length+' recipes',
    description:'Bring Mira a supple hide, help Nellie test the pit bell or brew a tonic for the watch. Follow the mail routes to the outer worlds to finish the guild register.',
    stats:{Start:'J → Guild quests',Quests:guildQuests.length,'Quest points':guildQuests.reduce((n,q)=>n+q.points,0),Recipes:guildRecipes.length},
    refs:{'Ranged armor':[questRef('hide'),questRef('uniform')],'Copper & iron':[questRef('ore'),questRef('blade')],Herblore:[questRef('oil'),questRef('salve')],Fishing:[questRef('net')],Finale:[questRef('register')]},
    browse:{category:'Quests',series:'Guild',label:'Browse all guild quests'},
    sourceTitle:'First route',source:'Start at Moth’s landing on Bloomreach (0, 0). Go east for cows, west for copper or south for iron. Keep Sunleaf for tanning and a piece of any wood per bar for smelting.',
    steps:[
      {text:'Accept a quest',guide:'Check the levels, earlier quests and planet before setting out. Only actions taken during the current step advance it.'},
      {text:'Gather and craft',guide:'Pick up drops with E. Open '+workshopPath+' and choose the recipe for the current task.'},
      {text:'Collect the reward',guide:'Return to the named district outdoors. Keep the delivery in your pack. Choose Hand in from the quest page.'}
    ],related:['guide-lodge','creature-cow','guide-loot','guide-trials','guide-gear','guide-kingdoms']
  }]
  for(const [key,[name,,description,source]] of Object.entries(guildSupplies)){
    const made=guildRecipes.filter(r=>r.gain[key]),used=guildRecipes.filter(r=>r.cost[key])
    const quests=guildQuests.filter(q=>q.delivery[key]||q.steps.some(s=>s.event==='cow'&&key==='cowhide'||s.event==='mine'&&key===s.key+'Ore'))
    pages.push({
      id:workshop(key),name,category:'Materials',art:['entity','pack-item',key],description:description+'.',
      stats:{Storage:'Backpack',Source:made.length?'Guild workshop':'Bloomreach',
        ...(['copperOre','ironOre'].includes(key)?{Harvest:'1 per vein',Return:harvestMinutes('ore',key)+' min',
          Experience:'12 Mining XP plus completion bonuses',Use:'Smelt at the Guild workshop'}:{})},
      refs:{Recipe:made.map(recipeRef),Uses:used.map(recipeRef)},
      sourceTitle:'How to obtain',source,
      related:['guide-guilds',...(key==='cowhide'?['creature-cow']:[]),...quests.map(q=>quest(q.id))]
    })
  }
  return [...pages,...guildQuests.map(questPage),...guildRecipes.map(recipePage),...lodgePages()]
}

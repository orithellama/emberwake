import {ingredientPlan,localYield} from './harvests.js'
import {workshopMinutes} from './professions.js'
import {disciplines} from './disciplines.js'
import {guildQuests,guildRecipes,guildLabel,guildIngredients,ingredientName} from './guild-data.js'
import {heirlooms} from './heirlooms.js'
import {mythicGear} from './mythics.js'
import {regalia,regaliaGear} from './regalia.js'
import {tiers,forgeSkills} from './gear.js'
import {argumentsByLevel} from './bargain.js'
import {charters} from './charters.js'
import {milestones,batchSizes} from './progression.js'
import {bladeRanks,recipes,weapons} from './game.js'
import {contracts,disciplines as studies,patterns,stories,studyRanks} from './lodge-data.js'

const techniques={swordsmanship:['sword'],archery:['bow','gun'],magic:['staff']}
const bill=cost=>Object.entries(cost).map(([id,n])=>n+' '+guildLabel(id)).join(' · ')
const perks={
  tailoring:n=>'Fit up to '+(5+n)+' linings · +3 HP each',
  enchanting:n=>'Bind up to '+(4+n)+' runes · +1 attack each',
  combat:n=>'+'+2*n+' base damage with every weapon',
  fire:n=>'Rest at camp in '+(120-15*n)+' min',
  craft:n=>'Brew '+(1+n)+' tonics per batch'
}
export function skillUnlocks(t,s){
  const levels=[]
  const ingredients=cost=>bill(s?ingredientPlan(s,cost):cost)
  const add=(level,title,art=t.art,detail='',gear)=>levels.push({level,title,art,detail,gear})
  add(1,t.name+' basics',t.art,t.desc+(techniques[t.id]?' Direct damage earns 1 extra XP per 4 against elites, 5 against veterans and bosses, or 12 against ordinary foes with at least 100 HP.':''))
  add(99,t.name+' mastery cape','star','Courier → Awards · Wear this woven cape.')
  const study=studies[t.id]
  if(study)for(const [level,odds] of studyRanks){
    add(level,study[0]+' · '+(odds===1?'Guaranteed':'1 in '+odds),study[2],
      study[1]+' to study it. Each specimen gives 10 XP plus your skill level. Spend specimens in Hunter lodge → Patterns.')
  }
  if(t.id==='hunting')for(const q of contracts){
    add(q.level,q.name,'bow','Hunter lodge · '+q.goal+' × '+q.count+' for '+q.marks+' marks.')
  }
  for(const r of patterns)if(r.skill===t.id){
    const needs=r.story?stories.find(q=>q.id===r.story).name:r.notes+' × '+study[0]
    add(r.level,r.name,t.art,'Hunter lodge → Patterns · '+needs+' · '+ingredients(r.cost)+' → '+bill(r.gain))
  }
  if(t.action){
    add(2,t.action,t.art,'Professions · '+ingredients(t.cost)+' → '+bill(s?localYield(s,t.gain):t.gain))
  }else add(2,t.reward,'compass')
  milestones.forEach((level,i)=>{
    if(perks[t.id])add(level,perks[t.id](i+1))
    else add(level,t.action+' × '+batchSizes[i+1],t.art,'New batch size in Professions. Each set uses its usual materials and time.')
  })
  for(const tool of techniques[t.id]||[]){
    for(const a of disciplines[tool]){
      add(a.level,a.name+' · '+a.special+(tool==='bow'?' (bow required)':''),a.icon,
        (a.rank?'Rank '+a.rank+' · '+a.cost+' MP · ':'')+a.detail+(a.id==='crossbow'?' An equipped crossbow also grants this technique at lower levels.':''))
    }
  }
  for(const item of regaliaGear){
    if(t.name!==item.skill||['helmet','legs'].includes(item.slot))continue
    const set=regalia[item.uniform],suit=item.slot==='armor'
    add(item.need,item.name,suit?'shield':t.art,
      (suit?'Also '+set.pieces[0]+' and '+set.pieces[2]+'. ':'')+
      'Courier '+item.level+' · Forge → Outfits → '+set.label+' → '+set.name,item)
  }
  for(const g of heirlooms)if(g.skill===t.name)add(g.need,g.name,t.art,
    g.rarity+' '+g.type+' · Courier '+g.level+' · '+g.source+' '+g.passive,g)
  for(const g of mythicGear)if(g.skill===t.name)add(g.need,g.name+' · '+g.special,t.art,
    'Mythic '+g.type+' · Courier '+g.level+' · '+g.source+'. '+g.passive,g)
  if(t.id==='craft'||t.id==='smithing'){
    for(const tier of tiers)if(tier.smith)add(t.id==='craft'?tier.craft:tier.smith,
      'Forge '+tier.name+' equipment','hammer',forgeSkills(tier))
  }
  if(t.id==='craft'){
    bladeRanks.forEach((r,i)=>add(r.craft,'Temper blade · '+weapons[i+1],'sword',ingredients(r.cost)))
    for(const r of recipes)if(r.craft&&r.id!=='blade')add(r.craft,r.title,r.icon,r.desc)
  }
  if(t.id==='diplomacy'){
    add(1,'Negotiate a sale','coin','Select a stack at a market, choose Negotiate and make a case for a higher price. A better deal earns bonus XP.')
    for(const pitch of argumentsByLevel)add(pitch.level,pitch.name,'coin','Stronger bargaining argument · “'+pitch.line+'”')
  }
  if(t.id==='construction'){
    add(1,'Repair a district','house','War & aid → Public works · Pin a job and bring the supplies to the district. Earn 52 XP per Construction level.')
    add(1,'Trail tents and briar snares','hammer','Build outdoors with Survival 5. Earn 18 XP per Construction level for each structure.')
    add(10,'Supply chests, drying racks and work benches','hammer','Build outdoors with Survival 5.')
    for(const c of charters)if(c.level)add(c.level,c.name+' charter','house',
      (c.fee?c.fee.toLocaleString('en-US')+' crowns · ':'')+c.terms)
  }
  for(const r of guildRecipes)if(r.skill===t.id){
    const prerequisite=guildQuests.find(q=>q.id===r.requires)
    const parts=Object.entries(guildIngredients(s,r)).map(([id,n])=>n+' '+ingredientName(s,id,n))
    add(r.level,r.title,r.icon,'Guild workshop · '+parts.join(' · ')+(prerequisite?' · Finish '+prerequisite.title:''))
  }
  for(const q of guildQuests)if(q.levels[t.id])add(q.levels[t.id],q.title,'mail',
    q.tier+' guild quest · '+q.patron+'. See Guild quests for all requirements.')
  if(['woodcutting','mining','herbalism'].includes(t.id)){
    for(const n of [1,2,3])add(1+5*n,t.id==='herbalism'?'+'+n+' per harvest':'+'+n+' XP per '+(t.id==='mining'?'vein':'tree'))
  }
  if(t.id==='farming'){
    add(1,'Two growing beds per planet','flower','Craft → Nature')
    for(const n of [5,10,15,20])add(n,'One more growing bed per planet','flower','Craft → Nature')
    for(let n=3;n<=99;n+=3)add(n,'Harvest '+(4+n/3)+' rations and '+(4+n/3)+' sunleaf','seed')
  }
  if(t.id==='cooking')add(2,'Glow stew','stew')
  if(t.id==='fishing')add(11,'Maximum training bonus to catch rarity','fish')
  if(t.action)for(let n=4;n<=96;n+=4)add(n,'Workshop time drops to '+workshopMinutes(n)+' min','gear')
  return levels.sort((a,b)=>a.level-b.level)
}

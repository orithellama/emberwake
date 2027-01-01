import {woodLevel,cuttingBonus} from './harvest-levels.js'
import {ingredientPlan,harvestCatalogue} from './harvests.js'
import {workshopMinutes,batchRecipe} from './professions.js'
import {hunts,islands,bows} from './skill-courses.js'
import {masterPosts,slayerRanks,familyNames,slayerTrophies} from './slayer-data.js'
import {routeUnlocks} from './travel-routes.js'
import {disciplines} from './disciplines.js'
import {guildQuests,guildRecipes,guildLabel,guildIngredients,ingredientName} from './guild-data.js'
import {heirlooms} from './heirlooms.js'
import {mythicGear} from './mythics.js'
import {regalia,regaliaGear} from './regalia.js'
import {tiers,forgeSkills,gearInfo,gearSkill,design,slots,nightWeapons,weaponSkills,weaponTool} from './gear.js'
import {argumentsByLevel} from './bargain.js'
import {charters} from './charters.js'
import {milestones,batchSizes} from './progression.js'
import {bladeRanks,recipes,weapons} from './game.js'
import {contracts,disciplines as studies,patterns,stories,studyRanks} from './lodge-data.js'

const techniques={swordsmanship:['sword'],archery:['bow'],marksmanship:['gun'],magic:['staff']}
const bill=cost=>Object.entries(cost).map(([id,n])=>n+' '+guildLabel(id)).join(' · ')
const activities={
  agility:[[1,'Vault forward','Jump 44 px on foot for 12 stamina.']],
  thieving:[[1,'Lift a purse','Approach a villager.'],[3,'Open a market till','Approach a market.'],[8,'Crack a vault lock','Approach a bank.']],
  slayer:Object.values(hunts).map(h=>[h.level,h.name,(h.master?
    masterPosts[h.master].location+' · '+slayerRanks[h.rank].name+' rank · ':'Field · ')+h.detail+
    (h.families?' '+h.families.map(f=>familyNames[f]).join(' · ')+'.':'')+' '+h.marks+' marks.']),
  prayer:[[1,'Light a candle','Offer a flower to protect against 2 hits.'],[4,'Temple vigil','Offer 2 flowers and an aether to protect against 8 hits.']],
  fletching:[[1,'Cut arrows','1 timber → 1 quiver'],[3,'Tip bolts','2 timber and 1 ore → 3 quivers'],[7,'Cut barbed arrows','3 timber, 2 ore and 1 hide → 6 quivers'],
    ...bows.map(r=>[r.level,r.name,bill(r.cost)+' · '+r.xp+' XP. Weapons also require Archery to equip.'])],
  sailing:[[1,'Launch fishing boat','Launch from the landing or quays. Return after 30 seconds for your catch.'],
    ...islands.map(r=>[r.level,r.name,r.seconds+'s voyage · '+bill(r.gain)+' · Double XP on first discovery.'])],
  necromancy:[[1,'Bind a shade','1 soul fragment for 3 strikes.'],[5,'Bind a specter','3 soul fragments for 12 strikes. Curses ordinary enemies with a 1.6s slow.']],
  medicine:[[1,'Apply bandage','1 flower to heal wounds.'],[4,'Treat deep wounds','1 flower and 1 mushroom for deeper wounds.'],
    [6,'Drink antidote','Reduce damage from spiders, scorpions, toads and toxic climates by 30% for six hits.']]
}
const perks={
  tailoring:n=>'Fit up to '+(5+n)+' linings · +3 HP each',
  enchanting:n=>'Bind up to '+(4+n)+' runes · +1 attack each',
  combat:n=>'+'+2*n+' general damage, capped by weapon skill',
  fire:n=>'Rest at camp in '+(120-15*n)+' min',
  craft:n=>'Brew '+(1+n)+' tonics per batch'
}
export function skillUnlocks(t,s){
  const levels=[]
  const ingredients=cost=>bill(s?ingredientPlan(s,cost):cost)
  const add=(level,title,art=t.art,detail='',gear)=>levels.push({level,title,art,detail,gear})
  add(1,t.name+' basics',t.art,t.desc+(techniques[t.id]?' Direct damage earns 1 extra XP per 4 against elites, 5 against veterans and bosses, or 12 against ordinary foes with at least 100 HP.':''))
  add(99,t.name+' mastery cape','star','Courier → Awards · Wear this woven cape.')
  if(t.quest){
    add(1,t.quest,'star','Activities · '+t.goal+' to equip '+t.tool+'. '+t.effect)
    if(t.id==='slayer')for(const post of Object.values(masterPosts)){
      const rank=slayerRanks[post.rank]
      add(post.level,post.title,post.art,post.location+' master · '+rank.name+' rank ('+rank.marks+' lifetime marks). '+post.brief)
    }
    if(t.id==='slayer')for(const [key,trophy] of Object.entries(slayerTrophies)){
      add(hunts[key].level,trophy.name,trophy.art,'Complete “'+hunts[key].name+'” once. '+trophy.effect)
    }
    for(const [n,title,detail] of activities[t.id]||[])add(n,title,t.art,'Activities · '+detail)
    for(const r of routeUnlocks)if(r.skill===t.id)add(r.level,r.name,'map','Map → Places → Routes · Up to '+r.range+' regions.')
    milestones.forEach((level,i)=>{
      if(t.id==='agility'||t.id==='sailing')add(level,'+'+2.5*(i+1)+'% speed '+(t.id==='agility'?'on foot · Vault costs '+(11-i)+' stamina':'by skiff'))
      if(t.id==='medicine')add(level,'+'+3*(i+1)+' HP per dressing')
      if(t.id==='prayer')add(level,'Blessings reduce damage by '+(24+4*i)+'%')
    })
  }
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
    add(2,t.action,t.art,'Professions · '+ingredients(t.cost)+' → '+bill(s?batchRecipe(s,t,1).gain:t.gain))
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
  // Examples use the exact requirement checked at equip time.
  for(const [index,slot] of slots.entries()){
    if(weaponSkills[weaponTool(slot.id)]!==t.id)continue
    for(const tier of tiers.keys()){
      const item=gearInfo(design(0,index,tier,0))
      add(gearSkill(item).level,item.name,t.art,'Forge · '+item.rarity+' '+item.type+' · Courier '+item.level+'. Later realms add 3 skill levels per realm.',item)
    }
  }
  for(const g of nightWeapons)if(gearSkill(g).id===t.id)add(gearSkill(g).level,g.name,g.icon,'Night crawler drop · Courier '+g.level,g)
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
  if(t.id==='woodcutting')for(const m of harvestCatalogue){
    if(m.node==='tree'&&m.index!==20)add(woodLevel(m.id),m.name,'axe',m.origin+' · '+(8+cuttingBonus(m.id))+' base XP per tree · Loose logs need level 1')
  }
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

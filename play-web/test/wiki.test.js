import {regaliaGear} from '../public/regalia.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { catalogue, categories, byId, pageSize, planetPages, searchCatalogue, slots, gearGroups } from '../public/catalogue.js'
import {townPlans} from '../public/homestead.js'
import { gearCount, gearInfo, materials, wearable } from '../public/gear.js'
import { disciplines, tempo } from '../public/disciplines.js'
import { worlds } from '../public/lore.js'
import { gravityAt, walkingSpeed, dodgeTime } from '../public/orbit.js'
import { flightPages } from '../public/dogfight.js'
import { nightRules } from '../public/night.js'
import { surveys as worldSurveys } from '../public/starfields.js'
import {guildRecipes,guildQuests,guildSupplies,guildLabel,guildSkill,ingredientName} from '../public/guild-data.js'
import {guildGear} from '../public/guild-gear.js'
import {heirlooms} from '../public/heirlooms.js'
import {mythicGear,thrones} from '../public/mythics.js'
import {trialGuides,trialLayers,hitGoal} from '../public/trials.js'
import {Game,newGame} from '../public/game.js'
import {skillRows} from '../public/skill-panel.js'
import {campaign,firstVisit} from '../public/kingdoms.js'
import {branches} from '../public/orders.js'
import {harvestCatalogue} from '../public/harvests.js'
import {refinement} from '../public/refining.js'
import {growingZones,nativeCrops,cropRecipe} from '../public/nursery.js'
import {workshopItems} from '../public/professions.js'

test('the wiki follows a single campaign and the same landing gates as the chart',()=>{
  assert.equal(byId.get('guide-kingdoms').stats.Chapters,campaign.length)
  assert.equal(byId.get('guide-five-orders').stats.Commissions,branches.length*5)
  for(const p of catalogue){
    assert.doesNotMatch(p.description+' '+p.source,/new campaign|classic campaign|the broken throne/i,p.id)
  }
  worlds.forEach((_,r)=>{
    const p=byId.get('planet-'+r),step=firstVisit(r)
    if(r)assert.ok(p.source.includes(campaign[step-1].name))
    assert.ok(p.related.includes('kingdoms-chapter-'+(step+1)))
    assert.equal(byId.get('sigil-'+r).stats.Chapter,byId.get('quest-guardian-'+r).stats.Chapter)
  })
  worldSurveys.forEach((_,i)=>{
    const p=byId.get('space-survey-'+i),step=firstVisit(worlds.length+i)
    assert.ok(p.source.includes(campaign[step-1].name))
    assert.ok(p.related.includes('kingdoms-chapter-'+(step+1)))
    if(['Mirror fen','Solar salt'].includes(p.name))assert.match(p.source,/gas mask/)
  })
})

test('the training guide links every skill in character sheet order',()=>{
  const guide=byId.get('guide-skills')
  const rows=skillRows(new Game(newGame(413)).s)
  assert.equal(guide.stats.Skills,rows.length)
  assert.deepEqual(Object.entries(guide.refs).flatMap(([group,links])=>
    links.map(([name,id])=>[group,name,id])),rows.map(t=>
      [t.group,t.name,(t.action?'profession-':'skill-')+t.id]))
})

test('the wiki covers each harvest log species once with exact refining outputs and field kits',()=>{
  const items=catalogue.filter(p=>p.category==='Materials'||p.category==='Supplies')
  for(const h of harvestCatalogue){
    const matches=items.filter(p=>p.name===h.name)
    assert.equal(matches.length,1,h.name)
    const p=matches[0],plan=refinement(h.id)
    assert.equal(p.stats['Refine one'],plan?'1 '+plan.name:undefined,h.name)
    assert.equal(p.stats['Trade cargo'],plan?.cargo?plan.chance+'% · '+plan.cargo.name:undefined,h.name)
    if(plan)assert.ok(p.related.includes('guide-refining'))
  }
  for(const id of ['ironbark','rainvine','frostsap'])assert.ok(byId.get('field-'+id).stats.Recipe)
  for(const id of ['rare-resin','rare-starheart'])assert.match(byId.get(id).source,/Refine one/)
})

test('every native crop shows its habitat, growth time and species recipe',()=>{
  const items=new Map(catalogue.filter(p=>p.category==='Materials'||p.category==='Supplies').map(p=>[p.name,p]))
  for(const [index] of growingZones.entries()){
    for(const crop of nativeCrops(index<4?{r:index}:{frontier:index-4}).values()){
      const p=items.get(crop.name),r=cropRecipe(crop)
      assert.ok(p?.related?.includes('guide-nature'),crop.name)
      assert.equal(p.stats['Craft → Nature'],crop.zone+' · '+r.property,crop.name)
      assert.equal(p.stats['Growing time'],crop.minutes/60+' game hours')
      assert.equal(p.stats[r.name],'Crafting '+r.level+' · '+r.amount+' × '+crop.name+' → '+r.quantity+' × '+workshopItems[r.output][0])
    }
  }
  assert.equal(byId.get('native-raw20tree').stats['Craft → Nature'],undefined)
})

test('ranged practice, item and mastery pages agree on the live reach of each starter weapon',()=>{
  for(const key of ['bow','gun','staff']){
    const art=disciplines[key][0],reach=art.range+' px'
    assert.equal(byId.get('guide-reach').stats[art.name],reach)
    assert.equal(byId.get('art-'+key).stats.Reach,reach)
    assert.equal(byId.get(key==='bow'?'recipe-bow':'item-'+key).stats.Range,reach)
    if(key!=='bow'){
      assert.equal(byId.get('skill-'+key).stats.Reach,reach)
      assert.equal(byId.get('skill-'+key).stats.Radius,art.radius+' px')
    }
  }
})

test('the offline index has distinct links, supported art and no missing cross-references', () => {
  assert.equal(byId.size,catalogue.length)
  assert.deepEqual(new Set(categories),new Set(catalogue.map(p=>p.category)))
  for (const p of catalogue) {
    assert.match(p.id,/^[a-zA-Z0-9-]+$/)
    assert.equal(byId.get(p.id),p)
    assert.ok(['entity','planet','gear','specimen','icon'].includes(p.art[0]),p.id)
    assert.ok(p.name && p.description && p.source && Object.keys(p.stats).length,p.id)
    for (const id of p.related||[]) assert.ok(byId.has(id),p.id+' links to '+id)
    for(const rows of Object.values(p.refs||{}))for(const [text,id] of rows){
      assert.ok(text,p.id)
      if(id)assert.ok(byId.has(id),p.id+' links to '+id)
    }
  }
  for (const p of flightPages()) assert.deepEqual(byId.get(p.id),p)
})

test('all planets and the moon report the same movement values as the game', () => {
  const pages = planetPages()
  assert.equal(pages.length,worlds.length+1)
  for(const [i,p] of pages.entries()) {
    const g = gravityAt(i<worlds.length?{r:i}:{r:0,inside:'moon'})
    assert.equal(p.stats.Gravity,g+' g')
    assert.equal(p.stats['Dodge time'],dodgeTime(g).toFixed(2)+' s')
    assert.equal(p.stats['Walking speed'],Math.round(walkingSpeed(g))+' px/s')
  }
  assert.equal(pages.at(-1).name,'Vesper')
})

test('all 16 survey worlds match their gravity, speed and colony exports',()=>{
  const surveys=catalogue.filter(v=>v.category==='Planets'&&v.id.startsWith('space-survey-'))
  assert.equal(surveys.length,16)
  assert.equal(new Set(surveys.map(p=>p.stats.Export)).size,4)
  assert.equal(new Set(surveys.map(p=>p.stats.Gravity)).size,16)
  for(const p of surveys){
    const spec=worldSurveys[p.art[1]-5]
    assert.equal(p.name,spec.type)
    assert.equal(p.stats.Gravity,spec.gravity+' g')
    assert.equal(p.stats.Export,({ore:'star ore',flower:'sunleaf',wood:'heartwood',crystal:'aether'})[spec.resource])
    assert.equal(p.stats['Walking speed'],Math.round(walkingSpeed(parseFloat(p.stats.Gravity)))+' px/s')
  }
})

test('pagination spans every gear record exactly once and clamps invalid pages', () => {
  const query = {category:'Gear'}
  const {pages,count} = searchCatalogue(query)
  assert.equal(count,gearCount)
  assert.equal(pages,Math.ceil(gearCount/pageSize))
  const ids = new Set()
  for(let page=1;page<=pages;page++) {
    for(const entry of searchCatalogue({...query,page}).entries) {
      const id = entry.art[1]
      assert.equal(entry.name,gearInfo(id).name)
      assert.equal(ids.has(id),false)
      ids.add(id)
    }
  }
  assert.equal(ids.size,gearCount)
  assert.equal(searchCatalogue({...query,page:999999}).page,pages)
  for(const page of ['oops',-5,0,Infinity,1.3]) assert.equal(searchCatalogue({...query,page}).page,1)
  assert.equal(searchCatalogue({q:'nothing matches this entire phrase'}).count,0)
})

test('the gear menu lists every equipment type once and its labels are searchable', () => {
  const types=gearGroups.flatMap(group=>Object.entries(group.types))
  assert.deepEqual(types.map(([slot])=>slot).sort(),[...slots].sort())
  for(const [slot,q] of types) {
    const filters={category:'Gear',slot}
    assert.equal(searchCatalogue({...filters,q}).count,searchCatalogue(filters).count,q)
  }
})

test('gear facets include every wearable slot and the four drop-only weapons', () => {
  assert.deepEqual(new Set(slots.map(name=>name==='Pickaxe'?'Pick':name)),new Set(wearable.map(entry=>entry.label)))
  for (const slot of slots) {
    const category='Gear'
    const forgeable=slot!=='Bow', crawler=['Sword','Gun','Staff','Bow'].includes(slot)
    const unique=[...mythicGear,...guildGear,...regaliaGear,...heirlooms].filter(g=>(g.type==='Pick'?'Pickaxe':g.type)===slot)
    assert.equal(searchCatalogue({category,slot}).count,(forgeable?480:0)+(crawler?1:0)+unique.length)
    for (const {name:material} of materials) {
      const match = searchCatalogue({category,slot,rarity:'Legendary',material})
      const outfits=unique.filter(g=>g.rarity==='Legendary'&&materials[g.material].name===material)
      assert.equal(match.count,(forgeable?8:0)+(crawler&&material==='Nightglass'?1:0)+outfits.length)
      for (const p of match.entries) {
        assert.equal(p.stats.Slot,slot)
        assert.equal(p.stats.Material,material)
        assert.equal(p.stats.Rarity,'Legendary')
      }
    }
  }
})

test('staffs and wands have separate listings, shields explain guarding and crossbows show both unlock routes',()=>{
  assert.equal(gearCount,7204+mythicGear.length+guildGear.length+regaliaGear.length+heirlooms.length)
  assert.equal(byId.get('gear-3360').name,'Fire of the Night Staff')
  assert.equal(byId.get('gear-6244').stats.Slot,'Wand')
  assert.equal(byId.get('gear-6284').stats.Slot,'Crossbow')
  assert.equal(searchCatalogue({q:'Arc staff',category:'Supplies'}).entries[0].id,'item-staff')
  for(const [slot,hand,related] of [['Staff','Right','guide-casting'],['Wand','Right','guide-casting'],['Shield','Left','recipe-shield'],['Crossbow','Right','art-crossbow']]){
    const page=searchCatalogue({category:'Gear',slot,rarity:'Common'}).entries[0]
    assert.equal(page.stats.Hand,hand)
    assert.ok(page.related.includes(related))
    if(slot==='Shield')assert.match(page.description,/14 to 10 stamina/)
  }
  assert.match(byId.get('art-crossbow').source,/Equip a crossbow or reach Archery Lv. 6 with a bow/)
  const arc=byId.get('art-staff').stats
  assert.equal(arc['Staff power'],'1× base')
  assert.equal(arc['Wand power'],'0.85× base')
  assert.match(arc[worlds[0].name],/0.63 s staff · 0.504 s wand/)
  for(const spell of disciplines.staff){
    const moon={r:0,inside:'moon',style:'staff',slot:0}
    const staff=tempo(moon,spell),wand=tempo({...moon,armory:{equipped:{wand:6244}}},spell)
    assert.equal(byId.get('art-'+spell.id).stats.Vesper,staff.delay+' s staff · '+wand.delay+' s wand · '+staff.speed+' px/s')
  }
})

test('all six ranks of each school have dedicated spell artwork in the wiki',()=>{
  const keys=new Set()
  for(const {id,school,rank} of disciplines.staff){
    const key='spell-'+school+'-'+rank
    assert.deepEqual(byId.get('art-'+id).art,['icon',key])
    keys.add(key)
  }
  assert.equal(keys.size,60)
})

test('name matches lead, other words match stats and sources, and saved results stay scoped', () => {
  const first=q=>searchCatalogue({q}).entries[0]?.id
  assert.equal(first(' DARK matter '),'currency-darkMatter')
  assert.equal(first('  The Captain\u0027s Spur '),'post-spur')
  assert.equal(first('the-briar stag'),'guardian-0')
  assert.equal(searchCatalogue({q:'0.22 g',category:'Planets'}).entries[0]?.name,'Vesper')
  const saved=new Set(['guide-mobile','planet-0','obsolete'])
  assert.equal(searchCatalogue({saved,category:'Saved'}).count,2)
  assert.equal(searchCatalogue({saved,category:'Saved',q:'transfer'}).entries[0]?.id,'guide-mobile')
  assert.equal(searchCatalogue({saved,category:'Saved',q:'Hellfire'}).count,0)
})

test('village and travel guides link to every structure and stable animal',()=>{
  for(const [kind,plan] of Object.entries(townPlans)){
    const page=byId.get('town-plot-'+kind)
    assert.deepEqual([page.stats.Timber,page.stats.Ore,page.stats.Crowns],plan.cost)
  }
  const stable=byId.get('guide-stable')
  assert.equal(stable.related.length,8)
  for(const key of stable.related){
    const animal=byId.get(key)
    assert.ok(animal.stats.Saddlebags||animal.stats.Foraging,key)
    assert.match(animal.source,/Stable/)
  }
  assert.match(byId.get('guide-villagers').stats.Shift,/90 seconds/)
  assert.match(byId.get('guide-happiness').stats.Walls,/12 defense/)
  assert.match(byId.get('outdoor-building').description,/Quick camp/)
})

test('guides include progression, light, healing, housing, co-op and the one-time transfer', () => {
  for (const key of ['night','shelter','combat','maps','potions','powers','gear','housing','respawn','coop','saves','mobile']) {
    assert.equal(byId.get('guide-'+key).category,'Guides')
  }
  const fire=byId.get('guide-shelter')
  assert.equal(fire.stats.Protection,nightRules.shelter+' px')
  assert.equal(fire.stats.Limit,nightRules.limit+' at once')
  const mobile=byId.get('guide-mobile')
  assert.match(mobile.description,/trusted Wi-Fi/)
  assert.match(mobile.source,/QR code/)
  assert.equal(mobile.stats['Claim window'],'5 minutes')
})

test('guild walkthroughs cover the ordered objectives, level gates, rewards and actual crafting bills',()=>{
  const category='Quests',series='Guild'
  assert.equal(searchCatalogue({category,series}).count,guildQuests.length)
  for(const q of guildQuests) {
    const p=byId.get('guild-quest-'+q.id)
    assert.equal(p.name,q.title)
    assert.equal(p.steps.length,q.steps.length+1)
    assert.ok(p.steps.at(-1).text.includes(q.turnIn.name))
    for(const [i,s] of q.steps.entries()){
      assert.ok(p.steps[i].text.includes(s.text))
      if(s.event==='solve')assert.ok(p.steps[i].guide.includes(s.options[s.answer]))
    }
    for(const [id,n] of Object.entries(q.levels))assert.ok(p.refs.Levels.some(([text])=>text===guildSkill(id)+' '+n),p.name)
    for(const [id,n] of Object.entries(q.rewards))assert.ok(p.refs.Rewards.some(([text])=>text===n+' × '+guildLabel(id)),p.name)
    for(const id of q.requires)assert.ok(p.refs.Prerequisites.some(([,key])=>key==='guild-quest-'+id))
  }
  const hide=byId.get('guild-quest-hide')
  assert.deepEqual(hide.refs.Supplies.map(([text])=>text),['2 × Cowhide','2 × Sunleaf'])
  assert.deepEqual(byId.get('guild-quest-ore').refs.Supplies.map(([text])=>text),['2 × Copper ore','2 × wood (any type)','2 × Iron ore'])
  assert.ok(searchCatalogue({category,series,tier:'Novice',q:'cowhides'}).entries.includes(hide))
  assert.deepEqual(searchCatalogue({category,series,tier:'Master'}).entries.map(p=>p.id),['guild-quest-register'])
  for(const id of Object.keys(guildSupplies))assert.equal(byId.get('workshop-'+id).source,guildSupplies[id][3])
  for(const r of guildRecipes){
    const p=byId.get('guild-recipe-'+r.id)
    assert.equal(p.stats['Batch XP'],r.xp+' '+guildSkill(r.skill))
    assert.deepEqual(p.refs.Ingredients.map(([text])=>text),Object.entries(r.cost).map(([id,n])=>n+' × '+ingredientName(null,id,n)))
  }
  for(const g of guildGear) {
    const p=byId.get('gear-'+g.id)
    assert.equal(p.stats.Forge,undefined)
    assert.ok(byId.get(p.refs.Recipe[0][1]).refs.Output.some(([,key])=>key===p.id))
  }
})

test('the court index connects each king, seal, special and endgame weapon to the right walkthrough',()=>{
  assert.equal(searchCatalogue({category:'Gear',rarity:'Mythic'}).count,mythicGear.length)
  for(const b of thrones) {
    const page=byId.get('throne-quest-'+b.id),boss=byId.get('throne-boss-'+b.id)
    assert.equal(page.name,b.quest)
    assert.equal(boss.stats.HP,b.hp)
    assert.ok(boss.description.includes(b.tactic))
    assert.equal(page.refs.Drop[0][1],'gear-'+b.weapon)
    for(const [i,s] of b.steps.entries())assert.equal(page.steps[i].guide,s.guide)
  }
  for(const g of mythicGear){
    const p=byId.get('gear-'+g.id)
    assert.equal(p.stats['Special · F'],g.special)
    assert.equal(p.stats.Mastery,g.skill+' '+g.need)
    assert.equal(p.stats.Forge,undefined)
  }
  assert.equal(searchCatalogue({category:'Quests',series:'Thrones',q:'Staff of Death'}).entries[0].name,'The Seven Names of Death')
  assert.match(byId.get('guide-loot').stats.Inspect,/Right-click/)
  assert.doesNotMatch(byId.get('guide-loot').stats.Automatic,/scroll/i)
  const scroll=byId.get('treasure-scroll-escape')
  assert.match(scroll.source,/five floors.*Find scroll/)
  assert.match(scroll.steps[0].guide,/press E/)
  assert.match(scroll.steps[1].guide,/Use Scroll of Escape/)
})

test('trial stages, score rules and rewards stay in sync with every minigame',()=>{
  assert.match(byId.get('guide-trials').source,/510 solo points/)
  for(const t of trialGuides){
    const p=byId.get('trial-'+t.id)
    assert.equal(p.stats.Rewards,t.rewards)
    assert.equal(p.table.rows.length,trialLayers)
    assert.deepEqual(p.table.rows.map(row=>row[1]),Array.from({length:trialLayers},(_,i)=>hitGoal(t.id,i+1)))
    assert.equal(p.steps.length,t.steps.length)
  }
})

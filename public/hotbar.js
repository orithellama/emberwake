import {available,raw} from './harvests.js'
import {plants,usePlant} from './botany.js'
import {dishes,eatMeal} from './fishing.js'
import {guard,sneak,supply} from './adventure.js'
import {disciplines,learned,preparedSpell,specialMove,movementSkills,hasRangedWeapon,selected} from './disciplines.js'
import {equippedWeapon,drawnStyle} from './gear.js'

// Store action IDs, never screen positions, item counts, or player-supplied
// callbacks. The combat engine's s.slot still describes the tool in hand.
export const defaults=Object.freeze(['weapon','axe','pick','potion','shroom','fire','bow','spell'])
export const actions=new Map()
function add(group,id,name,icon,detail,run,extra={}){
  actions.set(id,{group,id,name,icon,detail,run,...extra})
}
const use=(id,fail)=>g=>{if(!supply(g,id))g.emit('toast',fail)}
const menu=id=>g=>g.emit('panel',id)
const held=slot=>s=>s.slot===slot
const hold=slot=>g=>{
  if(g.s.slot===slot)return
  g.hot(slot)
  g.emit('save')
}
const count=id=>s=>s.bag[id]||0
const tool=(id,name,icon,detail,run,extra)=>add('Gear',id,name,icon,detail,run,extra)
tool('weapon','Main weapon','sword','Return to your last sword, gun or magic weapon.',hold(0),{active:held(0)})
for(const [id,name] of [['sword','Sword'],['staff','Staff / wand'],['gun','Gun'],['bow','Bow / crossbow']]){
  tool(id,name,id,'Draw the gear in this weapon slot.',g=>g.selectStyle(id),
    {active:s=>drawnStyle(s)===id})
}
tool('axe','Wood axe','axe','Select your axe to cut trees.',hold(1),{active:held(1)})
tool('pick','Pickaxe','pick','Select your pickaxe to mine.',hold(2),{active:held(2)})
tool('cycle','Switch weapon','grimoire','Cycle weapons like Q.',g=>g.changeStyle())

const item=(id,name,icon,detail,run,quantity=count(id),extra={})=>
  add('Items',id,name,icon,detail,run,{quantity,...extra})
item('manaPotion','Mana potion','manaPotion','Restore 40% of max MP.',g=>g.drinkMana())
item('potion','Health tonic','potion','Restore 36 HP.',g=>g.hot(3))
item('shroom','Eat mushroom','shroom','14 HP · −20 hunger',g=>g.hot(4),s=>available(s,'shroom'))
item('drink','Drink water','flask','Use one drink · −55 thirst',use('drink','Check your flask and thirst'),s=>s.adventure.water)
item('ionFizz','Ion fizz','ionFizz','Use water and aether · +35 MP',use('ionFizz','Need thirst, water and 1 aether'),s=>Math.min(s.adventure.water,s.bag.crystal))
item('eat','Eat ration','rations','Reduce hunger by 55.',use('eat','You need hunger and a ration'),s=>s.adventure.rations+(s.workshop?.rations||0))
item('breathe','Oxygen tank','air','Restore 70 oxygen.',use('breathe','Check your oxygen and tanks'),s=>s.adventure.air)
for(const [i,[name,hp]] of dishes.entries()){
  const id='meal:'+i
  item(id,name,id,'+'+hp+' HP · −'+(35+i*10)+' hunger',g=>{
    if(!eatMeal(g,i))g.emit('toast',g.s.fishing.meals[i]?'Full health and no hunger':'No '+name+' left')
  },s=>s.fishing.meals[i],{stack:id})
}
for(const [id,source] of Object.entries({...plants,...raw})){
  const fruit=plants[source.base]||plants[id],cap=source.base==='shroom'
  if(!fruit&&!cap)continue
  const effect=cap?'14 HP · −20 hunger':Object.entries(fruit.effects).map(([k,n])=>(n>0?'+':'')+n+' '+k).join(' · ')
  item('food:'+id,source.name,id,effect,g=>{
    if(!g.s.bag[id])return g.emit('toast','No '+source.name+' left')
    if(cap)g.hot(4,false,id)
    else usePlant(g,id,{...fruit,name:source.name})
  },count(id),{stack:id,inPack:true})
}

const quick=(id,name,icon,detail,run,extra)=>add('Actions',id,name,icon,detail,run,extra)
quick('fire','Campfire','fire','Light a fire with 2 wood.',g=>g.hot(5),{quantity:s=>Math.floor(available(s,'wood')/2)})
quick('special','Special attack','star','Use your equipped special.',g=>g.special(),{stop:true,cooldown:g=>g.specialCD})
quick('guard','Guard','shield','Block or time a parry.',guard,{cooldown:g=>g.guardReady-g.time})
quick('dodge','Dodge','boots','Evade an attack.',g=>g.dodge(),{stop:true,cooldown:g=>g.dashCD})
quick('movement','Movement','teleport','Use your movement skill.',g=>g.mobility(),{stop:true,cooldown:g=>g.blinkCD})
quick('sneak','Sneak','feather','Toggle stealth.',sneak,{active:s=>s.adventure.stealth})
quick('interact','Interact','compass','Use the nearest object.',g=>g.use(),{stop:true})
quick('fill','Refill flask','flask','At water, in rain or in town.',use('fill','Flask full or no water nearby'))
quick('attack','Attack','sword','Strike with your held weapon.',g=>g.attack(),{stop:true})

add('Spells','spell','Quick spell','grimoire','Follow your Fighting book selection.',g=>g.cast(),{stop:true})
for(const entry of disciplines.staff){
  add('Spells','spell:'+entry.id,entry.name,entry.icon,entry.cost+' MP · Magic '+entry.level,
    g=>g.cast(entry.id),{stop:true,spell:entry})
}
for(const [id,name,art] of [
  ['inventory','Backpack','bag'],['equipment','Equipment','shield'],['craft','Crafting','hammer'],
  ['grimoire','Fighting book','grimoire'],['adventure','Survival','heart'],['map','World map','map'],
  ['journal','Quest log','book'],['skills','Skills','star'],['fish','Fishing','fish'],
  ['companions','Companions','feather'],['realm','Realm','crown'],['hangar','Ships','pilot']
])add('Menus','menu:'+id,name,art,'Open '+name+'.',menu(id))

export function initHotbar(s){
  const saved=s.hotbar
  if(Array.isArray(saved)&&saved.length===defaults.length){
    const filled=[...saved].filter(id=>id!=='')
    if(filled.every(id=>actions.has(id))&&new Set(filled).size===filled.length)return
  }
  s.hotbar=[...defaults]
}
export function shortcutKey(s,id){
  const index=(s.hotbar||defaults).indexOf(id)
  return index<0?'':String(index+1)
}
export function assignSlot(s,index,id){
  if(!Number.isInteger(index)||index<0||index>=defaults.length)return false
  const move=actions.get(id)
  if(id!==''&&(!move||move.spell&&!learned(s,'staff',move.spell)))return false
  const old=s.hotbar.indexOf(id)
  if(id&&old>=0)s.hotbar[old]=s.hotbar[index]
  s.hotbar[index]=id
  return true
}
export function useSlot(game,index,stop){
  if(game.fallen||game.victory||game.building)return
  const s=game.s,id=s.hotbar[index],action=actions.get(id)
  if(!action)return game.emit('panel','hotbar')
  if(id==='bow'&&!hasRangedWeapon(s))return game.emit('panel','craft')
  if(id==='spell'&&!preparedSpell(s))return game.emit('panel','grimoire')
  if(action.spell&&!learned(s,'staff',action.spell))return game.emit('toast','Requires Magic Lv. '+action.spell.level)
  if(action.stop)stop?.(game)
  action.run(game)
}

// Resolve art and labels only when the kit or layout changes.
export function present(s,id){
  const action=actions.get(id)
  if(!action)return {id:'',name:'Empty slot',detail:'Choose an action below.'}
  if(id==='weapon'||['sword','gun','staff','bow'].includes(id)){
    if(id==='bow'&&!hasRangedWeapon(s))return {...action,detail:'Craft a bow to unlock.',locked:true}
    const tool=id==='weapon'?s.style:id,art=selected(s,tool),hand=equippedWeapon(s,tool)
    return {...action,hand,icon:art.icon,badge:hand&&tool==='staff'?art.icon:'',
      detail:(hand?hand.name+' · ':'')+art.name}
  }
  if(id==='spell'){
    const spell=preparedSpell(s)
    return {...action,icon:spell?.icon||action.icon,detail:spell?spell.name+' · '+spell.cost+' MP':'Prepare in Fighting book',locked:!spell}
  }
  if(id==='special'){
    const {art}=specialMove(s)
    return {...action,icon:art.icon,detail:art.special}
  }
  if(id==='movement'){
    const skill=movementSkills[s.fighting.skill]
    return {...action,icon:s.fighting.skill,detail:skill.name}
  }
  return action
}

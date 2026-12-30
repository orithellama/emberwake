import {guildQuests,guildRecipes,guildLabel,guildSkill,guildWorld,guildIngredients,ingredientName} from './guild-data.js'
import {amount,rank} from './professions.js'
import {adjustStack,fitsPack,packFull} from './pack.js'
import {planetIndex} from './harvests.js'
import {skillLevel} from './progression.js'
import {routeLock} from './kingdoms.js'
import {initLedger} from './lodge.js'

export const guildSites={pasture:[1,0],iron:[0,1],copper:[-1,0],harbor:[0,0]}
export const guildLevel=(s,key)=>key==='courier'?s.level:['craft','combat'].includes(key)?skillLevel(s.skill[key]):rank(s,key)
export const guildById=Object.fromEntries(guildQuests.map(q=>[q.id,q]))
export const recipeById=Object.fromEntries(guildRecipes.map(r=>[r.id,r]))
export const guildPoints=s=>guildQuests.reduce((n,q)=>n+(s.guild?.[q.id]?.done?q.points:0),0)

export function initGuild(s){
  initLedger(s)
  const prev=s.guild
  s.guild={}
  for(const q of guildQuests){
    const rec=prev?.[q.id]
    if(!rec||!Number.isSafeInteger(rec.step)||rec.step<0||rec.step>q.steps.length)continue
    const {step}=rec,limit=q.steps[step]?.count||1
    const count=Number.isSafeInteger(rec.count)&&rec.count>=0&&rec.count<limit?rec.count:0
    s.guild[q.id]={step,count,done:rec.done===true&&step===q.steps.length}
  }
}

export function guildLock(s,q){
  const prev=q.requires.find(id=>!s.guild[id]?.done)
  if(prev)return 'First finish '+guildById[prev].title
  for(const [id,n] of Object.entries(q.levels))if(guildLevel(s,id)<n)return guildSkill(id)+' level '+n+' required'
  return routeLock(s,q.turnIn.world)
}

export function acceptGuild(game,id){
  const {s}=game,q=guildById[id]
  if(!Object.hasOwn(guildById,id)||s.guild[id]||guildLock(s,q))return false
  s.guild[id]={step:0,count:0,done:false}
  game.emit('save')
  return true
}

function matches(s,step,event,data){
  if(step.event!==event)return false
  const place=step.target
  if(place&&planetIndex(s)!==place.world)return false
  if(event==='arrive'){
    if(['cave','dungeon'].includes(place.site))return s.inside===place.site
    return !s.inside&&data.type===place.site
  }
  if(event==='defeat')return !data.gone&&!data.retinue&&data.kind!=='cow'&&(!step.key||s.inside===step.key)
  if(event==='harvest')return data.type===step.key
  return !step.key||step.key===data
}
function advance(game,q){
  const rec=game.s.guild[q.id]
  if(++rec.count<q.steps[rec.step].count)return
  rec.step++
  rec.count=0
  game.emit('toast',q.title+' · '+(q.steps[rec.step]?.text||'Deliver at '+q.turnIn.name))
}

// The field action commits its own save. Several contracts may share a hunt,
// but one action cannot be reused for successive steps of the same contract.
export function guildAction(game,event,data){
  if(event==='solve'||!game.s.guild||game.s.inOrbit)return
  const s=game.s
  for(const [id,rec] of Object.entries(s.guild)){
    const q=guildById[id],step=q.steps[rec.step]
    if(step&&!rec.done&&matches(s,step,event,data))advance(game,q)
  }
}
export function solveGuild(game,id,answer){
  const q=guildById[id],rec=game.s.guild[id],step=q?.steps?.[rec?.step]
  if(!rec||rec.done||step?.event!=='solve'||answer!==step.answer)return false
  advance(game,q)
  game.emit('save')
  return true
}

function inventoryIssue(s,cost,gain,workshop=false){
  const missing=Object.entries(cost).filter(([id,n])=>amount(s,id)<n)
  if(missing.length)return 'Need '+missing.map(([id,n])=>n-amount(s,id)+' '+(workshop?ingredientName(s,id,n):guildLabel(id))).join(' · ')
  return fitsPack(s,gain,cost)?'':packFull
}
function exchange(s,cost,gain){
  // All costs are exact named, stackable supplies. Gear rewards go through
  // the pack so an equipped copy cannot hide a newly crafted spare.
  for(const [id,n] of Object.entries(cost))adjustStack(s,id,-n)
  for(const [id,n] of Object.entries(gain)){
    if(id==='coin')s.bag.coin+=n
    else adjustStack(s,id,n)
  }
}
function award(game,id,n){
  if(id==='craft'||id==='combat')game.xp(n,id)
  else game.train(id,n)
}
export function recipeIssue(game,r,cost=guildIngredients(game.s,r)){
  const {s}=game
  if(r.requires&&!s.guild[r.requires]?.done)return 'First finish '+guildById[r.requires].title
  if(guildLevel(s,r.skill)<r.level)return guildSkill(r.skill)+' level '+r.level+' required'
  if(s.inOrbit||!game.canRest())return 'Find a safe place to work'
  return inventoryIssue(s,cost,r.gain,true)
}
export function makeGuild(game,id){
  if(!Object.hasOwn(recipeById,id))return false
  const r=recipeById[id],cost=guildIngredients(game.s,r)
  if(recipeIssue(game,r,cost))return false
  exchange(game.s,cost,r.gain)
  award(game,r.skill,r.xp)
  guildAction(game,'make',id)
  game.sound('loot')
  game.emit('save')
  return true
}

export function deliveryIssue(game,q){
  const {s}=game,rec=s.guild[q.id]
  if(!rec||rec.done||rec.step!==q.steps.length)return 'Finish the objectives first'
  const {site,name,world}=q.turnIn
  if(s.inside||s.inOrbit||planetIndex(s)!==world||game.zone.type!==site)return 'Deliver outdoors · '+name+' · '+guildWorld(world)
  if(!game.canRest())return 'Leave combat first'
  return inventoryIssue(s,q.delivery,q.rewards)
}
export function finishGuild(game,id){
  const {s}=game,q=guildById[id]
  if(!Object.hasOwn(guildById,id)||deliveryIssue(game,q))return false
  exchange(s,q.delivery,q.rewards)
  s.guild[id].done=true
  for(const [key,n] of Object.entries(q.xp))award(game,key,n)
  if(s.pin?.quest==='guild-'+id)s.pin=null
  game.sound('level')
  game.emit('save')
  return true
}

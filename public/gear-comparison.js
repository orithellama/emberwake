import {combatPerks} from './hero.js'
import {combatOdds} from './bloodsteel.js'
import {attackInterval,conflict,drawnStyle,gearInfo,gearMana,gearRequirement,guardStamina,maxMana,previewGear,statNames,stats} from './gear.js'
import {wandPower,wandWindup} from './disciplines.js'
import {oxygenDrain} from './adventure.js'

export function loadoutStats(s,tool){
  const result=stats(s,tool)
  // Harvesting can apply at most three extra resources per node.
  for(const stat of ['wood','ore'])result[stat]=Math.min(3,result[stat])
  return result
}

// Compare both loadouts in the candidate's style. Inspecting a gun while
// holding a staff should compare it with the gun the player has ready.
export function gearChanges(s,item){
  const id=conflict(s,item),current=id==null?null:gearInfo(id)
  const next=previewGear(s,item),tool=drawnStyle(next)
  const before=loadoutStats(s,tool),after=loadoutStats(next)
  const changes=[]
  function add(name,from,to,unit='',lowerBetter=false){
    if(from===to||id===item.id)return
    changes.push({name,from,to,unit,delta:to-from,better:(to>from)!==lowerBetter})
  }
  for(const [key,name] of Object.entries(statNames)){
    if(key==='defense')add(name,Math.round(before[key]*100),Math.round(after[key]*100),'%')
    else add(name,before[key],after[key])
  }
  // Locked items can be previewed. Isolate their mana bonus from future
  // level gains so the comparison only counts what the item contributes.
  const mana=maxMana(s,tool)
  add('Max mana',mana,mana+gearMana(next)-gearMana(s,tool))
  add('Guard cost',guardStamina(s),guardStamina(next),'',true)
  add('Air / min',Math.round(60*oxygenDrain(s)),Math.round(60*oxygenDrain(next)),'',true)
  const wandFactor=(state,n)=>state.armory.equipped.wand!=null?Math.round(n*100):100
  add('Spell power',wandFactor(s,wandPower),wandFactor(next,wandPower),'%')
  add('Cast time',wandFactor(s,wandWindup),wandFactor(next,wandWindup),'%',true)
  // Keep the style fixed to avoid treating Q's current selection as an
  // equipment upgrade. Apply both sides of passive accessories to it.
  if(current&&['sword','gun','bow','crossbow'].includes(item.slot)){
    add('Attack time',Math.round(attackInterval(current)*100),Math.round(attackInterval(item)*100),'%',true)
  }
  if(['ring','boots','helmet','legs','armor'].includes(item.slot)){
    const preview={...s,armory:next.armory}
    const oldPerks=combatPerks(s),newPerks=combatPerks(preview)
    add('Set damage',oldPerks.power,newPerks.power)
    add('Set resistance',oldPerks.resist,newPerks.resist,'%')
    const oldOdds=combatOdds(s),newOdds=combatOdds(preview)
    for(const [key,name] of [['accuracy','Accuracy'],['dodge','Dodge'],['critical','Critical']]){
      add(name,oldOdds[key],newOdds[key],'%')
    }
  }
  const gains=changes.some(c=>c.better),losses=changes.some(c=>!c.better)
  const kind=gains?(losses?'mixed':'gain'):(losses?'loss':'same')
  const verdict={gain:'Upgrade',mixed:'Trade-off',loss:'Downgrade',same:'Same stats'}[kind]
  return {current,changes,kind,verdict}
}

function part(cls,value=''){
  const node=document.createElement('span')
  node.className=cls
  node.textContent=value
  return node
}

export function compareGear(s,item,compact=false){
  const {current,changes,kind,verdict}=gearChanges(s,item)
  const box=part('gearCompare'+(compact?' compact':''))
  box.dataset.kind=kind
  const summary=[verdict]
  const title=part('gearVerdict',verdict)
  box.append(title)
  if(!compact){
    const lock=gearRequirement(s,item)
    if(lock)box.append(part('gearLock',lock))
    box.append(part('gearWorn',current?'Wearing · '+current.name:'Empty slot'))
  }
  for(const {name,from,to,unit,delta,better} of changes){
    const row=part('gearChange '+(better?'gain':'loss'))
    const trend=(delta>0?'+':'−')+Math.abs(delta)+unit
    summary.push(name+' '+trend)
    row.append(part('gearMetric',name))
    if(!compact)row.append(part('gearRange',from+unit+' → '+to+unit))
    row.append(part('gearDelta',trend))
    box.append(row)
  }
  box.setAttribute('aria-label',summary.join(' · '))
  return box
}

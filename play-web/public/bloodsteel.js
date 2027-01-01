import {combatPerks} from './hero.js'
import {skillLevel} from './progression.js'
import {rank} from './professions.js'
import {drawnStyle,weaponSkills} from './gear.js'
import {hash,monsters} from './world.js'
import {engage} from './adventure.js'
import {applyDamage} from './delves.js'

// Percentages before target evasion. A bound action of a different style
// inherits the suit and jewelry but cannot borrow a weapon specialization.
export function combatOdds(s,tool=drawnStyle(s)){
  const active=tool===drawnStyle(s)
  const perks=combatPerks(active?s:{...s,hero:{...s.hero,path:0}})
  const mastery=rank(s,weaponSkills[tool])
  const defense=skillLevel(s.professions?.defense||0)
  const equipment=s.armory?.equipped||{}
  return {
    accuracy:Math.min(100,91+Math.floor(mastery/10)+perks.accuracy+(equipment.ring===7290?8:0)),
    critical:5+Math.floor(mastery/6)+perks.critical+(equipment.helmet===7288?8:0),
    dodge:3+Math.floor(defense/7)+perks.dodge+(equipment.boots===7289?8:0)
  }
}

export const threatLevel=e=>Math.min(126,Math.max(1,Math.ceil(Math.sqrt(e.max||e.hp||1)*.7)-3+(e.elite?5:0)))
export const eliteKinds=[
  {name:'Ironhide',color:'#a2c5ff',trait:'Absorbs 30% during windup. Strike after the attack.'},
  {name:'Bloodfang',color:'#ff796e',trait:'Hits 30% harder and steals a quarter of the damage.'},
  {name:'Fleetfoot',color:'#9ef7bf',trait:'Moves 35% faster. Avoids another 10% of normal hits.'},
  {name:'Warden',color:'#ffc564',trait:'Calls allies within 176 pixels when wounded.'}
]
export function markElites(s,z){
  if(z.inside||['harbor','city','village'].includes(z.type)||z.estateSize)return
  for(const e of z.objects){
    if(!monsters.includes(e.kind)||e.kind==='cow'||e.boss||e.profile||e.champion||e.incident||e.native?.lair||e.guardPost||e.story||e.nightborn)continue
    const n=hash(z.seed,e.x,e.y,s.seed,11457)
    if(!e.wildDanger&&((!z.veteran&&Math.hypot(z.i,z.j)<2)||n%8!==0))continue
    e.elite=eliteKinds[(n>>>8)%eliteKinds.length]
  }
}

// Use a separate percentage accumulator for each outcome. A miss never
// consumes a critical. The remainder persists across swaps and reloading.
function proc(s,key,rate){
  if(!s.combatMeters||typeof s.combatMeters!=='object'||Array.isArray(s.combatMeters))s.combatMeters={}
  const meters=s.combatMeters
  const n=meters[key]
  const total=(Number.isInteger(n)&&n>=0&&n<100?n:0)+rate
  meters[key]=total%100
  return total>=100
}

export const eliteDamage=(e,base)=>e?.elite?.name==='Bloodfang'?Math.ceil(base*1.3):base

export function evade(game,source){
  const e=source==='bolt'?game.lastBolt?.caster:source
  if(!e?.kind||e.kind!=='pilot'&&!monsters.includes(e.kind)||game.guardUntil>game.time)return false
  if(!proc(game.s,'evade',combatOdds(game.s).dodge))return false
  game.hurt=.45
  game.pop(game.s,'Dodge','#9cffd5')
  return true
}

export function rollStrike(game,tool,enemy,special){
  const s=game.s
  if(!enemy||enemy.kind==='cow')return {}
  const {accuracy,critical}=combatOdds(s,tool)
  // Charge once per release. Multi-target attacks and echoes share the roll.
  if(!special&&!s.adventure.stealth&&!(game.riposteUntil>game.time)&&!(enemy.stunned>0)&&
    proc(s,'miss',100-accuracy+(enemy.elite?.name==='Fleetfoot'?10:0)))return {miss:true}
  const crit=proc(s,'critical',critical),kit=s.armory.equipped
  const weapon=drawnStyle(s)===tool?kit[tool]:null
  return {crit,venom:weapon===7294||crit&&kit.charm===7291,
    bleed:weapon===7292||crit&&tool==='sword',freeze:crit&&weapon===7295}
}

export function wound(game,e,roll,loss){
  if(!loss||e.gone||e.hp<=0)return
  if(roll.freeze&&!e.boss&&!e.champion){
    e.stunned=Math.max(e.stunned||0,2)
    e.chilledUntil=Math.max(e.chilledUntil||0,game.time+2)
  }
  for(const key of ['venom','bleed']){
    if(!roll[key])continue
    const old=e[key]
    const venom=key==='venom'
    const power=Math.min(venom?26:42,Math.ceil(loss*(venom?.06:.12)))
    e[key]={remaining:venom?5:3,next:old?.next??1,power:Math.max(old?.power||0,power)}
    if(!old)game.pop({...e,y:e.y-18},venom?'Poison':'Bleed',venom?'#abff81':'#ff8c9e')
  }
}

export function tickWound(game,e,key,dt){
  const effect=e[key]
  effect.next-=Math.min(dt,effect.remaining)
  effect.remaining-=dt
  while(effect.next<=1e-8&&!e.gone){
    effect.next++
    engage(game)
    const loss=applyDamage(game,e,effect.power)
    if(loss)game.pop(e,'−'+loss,key==='venom'?'#b4ff85':'#ff7b89',true)
    if(e.hp<=0)game.defeat(e)
  }
  if(e.gone||effect.remaining<=1e-8)delete e[key]
}

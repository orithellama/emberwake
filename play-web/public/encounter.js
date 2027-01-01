import {projectFoe} from './pursuit.js'
import {monsters} from './world.js'
import {areaKey,population,setWorldBoss} from './living.js'
import {reinforcement} from './guardian-ai.js'
import {fingerprint} from './campaign-input.js'
import {nightHunter} from './night.js'

// Enemy definitions and terrain come from the seed. Keep only changing
// combat data and refer to actors by spawn ID, never by array position.
const actorFields=[
  'id','kind','max','hp','x','y','homeX','homeY','retinue','phase','stage','cycle','history','called',
  'nextWave','exposed','recovery','charge','seals','sealed','plating','maxPlate','lastTool','frostUntil',
  'pursuit','guarded','returning','alert','facing','lookX','lookY','pose','state','lift','aim','ready','windup','duration','until','traveled',
  'swings','idleTime','stunned','chilledUntil','infusion','burn','bleed','venom','hit','fled','retreatUntil','flankUntil','flankSide'
]
const playerFields=[
  'time','hurt','cd','dash','dashCD','specialCD','blinkCD','counterUntil','counterReadyAt',
  'counterFactor','guardUntil','guardReady','parryUntil','riposteUntil','cycle','combatAt','tiredUntil',
  'castElement','relicBeats','swing','motion','face','stride','foot','lastStep','walking',
  'exposed','huntCount','nextHunt'
]
function fields(obj,keys){
  const result={}
  for(const key of keys)if(obj[key]!==undefined)result[key]=obj[key]
  return result
}
const majorEnemy=o=>!!(o.boss||o.champion||o.profile||o.native?.lair)

// Fights can drift even when player HP, loot and XP still match. Check
// hunter warnings and the spawn timer on the existing boss cadence.
export function predictionCheck(g){
  const foes=g.zone?.objects.filter(o=>!o.gone&&(majorEnemy(o)||o.nightborn))||[]
  if(!foes.length&&!g.exposed)return fingerprint(g.s)
  const fight=foes.map(o=>o.nightborn?
    [o.id,o.hp,o.max,o.x,o.y,o.state,o.aim,o.ready,o.until,o.stunned,o.swings,o.pursuit,o.guarded]:
    [o.id,o.hp,o.plating,o.seals,o.stage,o.cycle])
  return fingerprint([g.s,fight,g.exposed&&[g.exposed,g.nextHunt,g.huntCount]])
}

// Called only on the world host. Corrections also carry local AI for the
// active map. Persistent saves leave shared enemies to the world authority.
export function campaignCheckpoint(g,correction=false){
  const {zone:z,s}=g
  if(!z||s.hp<=0||s.inOrbit)return s
  const actors=[],ids=new Set()
  for(const o of z.objects){
    if(!o.id||o.gone||!(o.hp>0)||!monsters.includes(o.kind)||o.kind==='cow')continue
    if(!correction&&o.worldBoss)continue
    if(!correction&&!majorEnemy(o)&&!o.retinue&&!o.guardPost&&!o.nightborn&&!z.depth&&z.inside!=='dungeon')continue
    const actor=fields(o,actorFields)
    if(o.roam)actor.origin=[o.roam.origin.i,o.roam.origin.j]
    if(o.nightborn)actor.hunt=fields(o,['crawler','hellBeast','blood','huntLevel'])
    if(o.warning?.life>0)actor.warning=o.warning
    if(o.pool?.life>0)actor.pool=o.pool
    actors.push(actor)
    ids.add(o.id)
  }
  if(!actors.length&&!g.exposed)return s
  const shots=[]
  for(const fx of g.fx){
    if(!(fx.life>0))continue
    if(fx.bolt&&ids.has(fx.caster?.id))shots.push({...fx,caster:fx.caster.id})
    else if((fx.shot||fx.echo)&&ids.has(fx.to?.id)){
      const shot={...fx,to:fx.to.id}
      if(fx.shot?.chain)shot.shot={...fx.shot,chain:fx.shot.chain.map(o=>o.id).filter(id=>ids.has(id))}
      shots.push(shot)
    }
  }
  const invasion=correction&&!z.invasion?.gone?z.invasion?.wave:undefined
  return {...s,encounter:{area:areaKey(g),shared:correction&&!!g.living,invasion,player:fields(g,playerFields),actors,shots}}
}

export function restoreEncounter(g,frame){
  if(!frame||frame.area!==areaKey(g)||!Array.isArray(frame.actors))return
  // Capture clean shared spawns before overlaying mid-fight positions and effects.
  if(frame.shared){
    population(g)
    setWorldBoss(g,frame.invasion)
  }
  const byId=new Map(g.zone.objects.map(o=>[o.id,o]))
  const restored=new Map()
  for(const row of frame.actors){
    let o=byId.get(row.id)
    if(!o&&frame.shared&&row.origin&&!g.s.inside){
      const [i,j]=row.origin
      if(Math.abs(i-g.s.i)>2||Math.abs(j-g.s.j)>2)continue
      const z=g.at(i,j),spawn=population(g,z).get(row.id)
      if(spawn?.mob&&!spawn.down)o=projectFoe(g,z,spawn.o)
    }
    if(!o&&row.hunt&&row.kind==='demon'&&typeof row.id==='string'&&row.id.includes('@night')){
      o=nightHunter(g.s,row.hunt)
      if(row.max!==o.max||!(row.hp>0&&row.hp<=o.max))continue
      g.zone.objects.push(o)
      byId.set(row.id,o)
    }
    if(!o&&row.retinue){
      const parent=byId.get(row.retinue)
      if(!parent?.profile||parent.gone)continue
      o=reinforcement(parent,row.kind,row.id,row.homeX,row.homeY)
      if(o){g.zone.objects.push(o);byId.set(o.id,o)}
    }
    // Never revive a defeated boss or transfer damage to a different spawn.
    if(!o||o.gone||row.kind!==o.kind||row.max!==o.max||!(row.hp>0&&row.hp<=o.max))continue
    Object.assign(o,fields(row,actorFields))
    restored.set(o.id,o)
    // The guardian and the effects list must reference the same countdown.
    for(const key of ['warning','pool'])if(row[key]?.life>0){
      o[key]=row[key]
      g.fx.push(o[key])
    }
  }
  if(!restored.size&&!frame.player?.exposed)return
  Object.assign(g,fields(frame.player,playerFields))
  for(const fx of frame.shots){
    if(fx.bolt&&restored.has(fx.caster))g.fx.push({...fx,caster:restored.get(fx.caster)})
    else if((fx.shot||fx.echo)&&restored.has(fx.to)){
      const shot={...fx,to:restored.get(fx.to)}
      if(fx.shot?.chain)shot.shot={...fx.shot,chain:fx.shot.chain.map(id=>restored.get(id)).filter(Boolean)}
      g.fx.push(shot)
    }
  }
}

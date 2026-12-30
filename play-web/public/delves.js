import {distance,monsters} from './world.js'
import {summon} from './guardian-ai.js'
import {storyBosses} from './boss-roster.js'
import {advancePhase} from './bosses.js'
import {thrones,mythicGear} from './mythics.js'
import {placeLoot,adjustStack} from './pack.js'

const count=n=>Number.isSafeInteger(n)&&n>0?n:0
const ledger=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{}
const events=['hunt','special','parry','bow','gun','vault','depth']
export function initDelves(s){
  const old=ledger(s.court)
  s.court={letter:old.letter===true,records:thrones.map(q=>{
    const o=ledger(old.records?.[q.id])
    return {step:Math.min(q.steps.length+1,count(o.step)),progress:count(o.progress),
      wins:count(o.wins),shards:count(o.shards),best:count(o.best)}
  }),runs:{}}
  for(const [key,row] of Object.entries(ledger(old.runs))){
    if(!/^(r[0-3]|p\d{1,2}):-?\d+:-?\d+:(vault|depth)$/.test(key))continue
    const r=ledger(row)
    s.court.runs[key]={wins:count(r.wins),scroll:!!r.scroll,done:!!r.done,ms:count(r.ms),
      best:count(r.best),paper:!!r.paper,bossOnly:!!r.bossOnly,throne:Number.isInteger(r.throne)&&thrones[r.throne]?r.throne:null}
  }
}
export const victories=s=>s.court.records.filter(o=>o.wins).length
export function courtEvent(game,kind,n=1){
  const records=game.s.court?.records
  if(!records)return
  for(const q of thrones){
    const row=records[q.id],step=q.steps[row.step-1]
    if(step?.kind!==kind||row.progress>=step.value)continue
    row.progress=Math.min(row.progress+n,step.value)
    if(row.progress===step.value)game.pop(game.s,'✓ '+q.quest,'#ffe78d')
  }
}
const purse=(s,id)=>Object.hasOwn(s.workshop,id)?s.workshop:s.bag
export function task(game,q){
  const {s,zone:z}=game,row=s.court.records[q.id],step=q.steps[row.step-1]
  if(!row.step)return {ok:s.level>=q.level,action:'Start quest',hint:'Courier level '+q.level}
  if(!step)return {unlocked:true}
  const {kind,value}=step
  if(events.includes(kind))return {ok:row.progress>=value,action:'Report back',hint:row.progress+' / '+value}
  if(kind==='seals')return {ok:victories(s)>=value,action:'Present seals',hint:victories(s)+' / '+value}
  if(kind==='kit')return {ok:s.adventure.kit[value],action:'Inspect kit',hint:'Equipment kept'}
  if(kind==='city'||kind==='cave'||kind==='ocean'){
    const here=(kind==='ocean'||value===15?s.frontier===value:s.frontier==null&&s.r===value)
    const ok=here&&(kind==='city'?!s.inside&&z.type==='city':s.inside==='cave')&&(kind!=='ocean'||(s.space?.kit?.dive||s.space?.kit?.sub))
    return {ok,action:kind==='city'&&value===0?'Take rubbing':'Read inscription',hint:ok?'At the site':'Visit the site'}
  }
  const cost=Object.entries(value)
  return {ok:cost.every(([id,n])=>purse(s,id)[id]>=n),action:'Hand over items',hint:cost.map(([k,n])=>game.itemName(k)+' '+purse(s,k)[k]+'/'+n).join(' · '),cost}
}
export function advanceTask(game,q){
  const {s}=game,row=s.court.records[q.id],check=task(game,q)
  if(!check.ok)return false
  for(const [id,n] of check.cost||[])purse(s,id)[id]-=n
  row.step++;row.progress=0
  game.sound('loot');game.emit('save')
  return true
}

const entranceKey=(s,deep)=>(s.frontier!=null?'p'+s.frontier:'r'+s.r)+':'+s.i+':'+s.j+':'+(deep?'depth':'vault')
export const inDungeon=s=>s.inside==='dungeon'||/^deep[1-5]$/.test(s.inside)
export const runOf=s=>inDungeon(s)?s.court.runs[entranceKey(s,s.inside!=='dungeon')]:null
const member=o=>monsters.includes(o.kind)&&!o.retinue&&!o.guardPost&&!o.story&&!o.nightborn&&!o.incident
export function floorStats(z,bossOnly=false){
  let left=0,total=0
  for(const o of z.objects)if(member(o)&&(!bossOnly||o.boss||o.champion)){
    total++
    if(!o.gone)left++
  }
  return {left,total}
}
const profiles=thrones.map(q=>({...storyBosses[q.form],name:q.name,arena:q.zone,hidden:true,color:q.color,
  id:'mythic-'+q.id,hp:q.hp,damage:q.hit,cue:q.tactic}))
// A loose scroll belongs to this exact run. It does not consume a bag
// slot or let another planet's vault use the same return address.
function showScroll(game){
  const z=game.zone
  if(z.depth&&z.depth!==5||z.objects.some(o=>!o.gone&&o.item==='escapeScroll'))return
  const origin=z.objects.find(o=>o.boss||o.champion)
  if(!origin)return
  let {x,y}=game.s
  for(const [u,v] of [[0,26],[0,-24],[-31,0],[31,0],[-22,-24],[22,-24],[-24,26],[24,26],[0,0]]){
    if(!game.clearDropSpot(origin.x+u,origin.y+v)||z.objects.some(o=>!o.gone&&o.kind==='pickup'&&
      Math.hypot(o.x-origin.x-u,o.y-origin.y-v)<16))continue
    x=origin.x+u;y=origin.y+v;break
  }
  z.objects.push({kind:'pickup',item:'escapeScroll',id:z.key+'@escape',count:1,x,y,name:'Scroll of Escape'})
}
export function takeScroll(game,o){
  const r=runOf(game.s)
  if(!r?.done||!r.paper||o.gone||o.item!=='escapeScroll'||!game.zone.objects.includes(o))return false
  r.scroll=true;r.paper=false;o.gone=true
  game.sound('loot');game.pop(o,'Scroll of Escape','#afffeb')
  game.emit('toast','Dungeons → Use Scroll of Escape')
  game.emit('save')
  return true
}
export function enterDelve(game){
  const {s,zone:z}=game
  if(!inDungeon(s))return
  const key=entranceKey(s,z.depth)
  const run=s.court.runs[key]??={wins:0,ms:0,best:0,done:false,scroll:false,throne:null}
  const boss=z.objects.find(o=>o.boss||o.champion)
  if(boss&&run.throne!=null&&boss.throne!==run.throne){
    const profile=profiles[run.throne]
    Object.assign(boss,{profile,throne:run.throne,hp:profile.hp,max:profile.hp,element:profile.element,
      boss:false,champion:true,seals:3})
  }
  // Existing saves can return to a door they cleared before runs were tracked.
  if(!run.done&&boss?.gone)finishDelve(game,true)
  if(run.paper)showScroll(game)
}
export function finishDelve(game,legacy=false){
  const {s,zone:z}=game,run=runOf(s)
  if(!run||run.done||z.depth&&z.depth!==5||floorStats(z).left)return false
  if(!z.objects.some(o=>(o.champion||o.boss)&&o.gone))return false
  if(z.depth){
    for(let i=1;i<5;i++)if(floorStats(game.at(s.i,s.j,'deep'+i)).left)return false
  }
  run.done=run.paper=true
  showScroll(game)
  if(run.throne==null&&!legacy&&!run.bossOnly){
    run.wins++
    if(run.ms)run.best=Math.min(run.best||Infinity,run.ms)
    courtEvent(game,z.depth?'depth':'vault')
  }
  if(!legacy)game.emit('toast','100% cleared · Scroll of Escape dropped')
  return true
}
export function escapeDungeon(game){
  const {s}=game,run=runOf(s)
  if(!run?.done||!run.scroll||game.fallen||game.victory)return false
  const door=game.at(s.i,s.j).objects.find(o=>game.zone.depth?o.expedition:o.kind==='dungeon'&&!o.expedition)
  run.scroll=false
  game.sound('warp')
  game.jump(s.i,s.j,door?.x??0,(door?.y??-55)+43)
  game.emit('toast','Scroll of Escape · Returned to the entrance')
  return true
}

// Only the encounter and its chests respawn. Do not rewind seals, letters,
// harvested resources, floor loot, the court, or the one-off campaign flags.
export function replay(game,mode='full',id=null){
  const {s,zone:z}=game,run=runOf(s)
  if(!run?.done||game.fallen||game.victory||!['full','boss','throne'].includes(mode))return false
  if(mode==='throne'){
    if(z.depth||!thrones[id]||!Number.isInteger(id)||!task(game,thrones[id]).unlocked)return false
  }
  if(!z.depth&&!game.p.dungeon)return false
  const full=mode==='full'
  const floors=z.depth?(full?['deep1','deep2','deep3','deep4','deep5']:['deep5']):['dungeon']
  for(const inside of floors){
    const zone=game.at(s.i,s.j,inside)
    for(const o of zone.objects){
      if(o.boss||o.champion||full&&(member(o)||o.kind==='chest'))delete s.changes[o.id]
    }
    game.zones.delete(zone.key)
  }
  Object.assign(run,{scroll:false,paper:false,done:false,ms:0,bossOnly:!full,throne:mode==='throne'?id:null})
  game.sound('warp')
  game.jump(s.i,s.j,0,full?85:55,floors[0])
  return true
}
export function wardHint(game,e){
  if(!e.sealed)return ''
  const id=e.throne
  if((id===1||id===11)&&game.zone.objects.some(o=>!o.gone&&o.retinue===e.id))return 'Kill the guards'
  if((id===2||id===10)&&distance(game.s,e)>52)return 'Move closer'
  if(id===4&&!(e.frostUntil>game.time))return 'Cast ice or water'
  if(id===5&&e.warning||id===7&&e.warning?.guard||id===11&&e.warning)return 'Wait for recovery'
  if(id===6&&e.warning?.flight)return 'Wait for landing'
  if(id===9&&game.s.adventure.light!=='lantern')return 'Light lantern'
  return 'F · Break seal'
}
// Clamp every source of damage including delayed burns. A burst cannot skip
// an entire phase. A failed strike never grants XP on an invulnerable target.
export function allowStrike(game,e,style,element,special){
  if(!e.sealed)return true
  if(style==='staff'&&['water','ice','frost'].includes(element))e.frostUntil=game.time+6
  const hint=wardHint(game,e)
  if(!special||hint!=='F · Break seal'){
    if(!(e.hintAt>game.time)){game.pop(e,hint,'#ffdc79');e.hintAt=game.time+1}
    return false
  }
  e.seals--;e.sealed=false;e.frostUntil=0;e.exposed=game.time+1.6
  game.sound('mine')
  game.fx.push({x:e.x,y:e.y,nova:54,color:e.profile.color,ttl:.55,life:.55})
  return true
}
export function applyDamage(game,e,amount){
  const floor=e.seals?[0,1,Math.ceil(e.max/3),Math.ceil(e.max*2/3)][e.seals]:0
  const before=e.hp
  e.hp=floor?Math.max(floor,e.hp-amount):e.hp-amount
  if(e.hp<before)game.living?.hit?.(game,e)
  // Includes sealed hits, venom, bleeds and burns.
  if(e.profile)advancePhase(game,e,e.hp)
  if(floor&&e.hp===floor&&!e.sealed){
    e.sealed=true
    if(e.throne===1||e.throne===11)summon(game,e,e.throne===1?'reedstalker':'demon')
    game.emit('toast','Throne seal · '+wardHint(game,e))
  }
  return before-e.hp
}
export function throneKill(game,e,roll=Math.random){
  const {s}=game,q=thrones[e.throne],row=s.court.records[q.id],run=runOf(s)
  row.wins++;row.shards++
  if(run.ms)row.best=Math.min(row.best||Infinity,run.ms)
  const weapon=mythicGear[q.id],win=roll()<1/150
  if(win)placeLoot(game,'gear:'+weapon.id,1,e)
  game.train(weaponSkill(q.id),100+25*q.id)
  game.victory={time:.88,title:q.name+' · '+row.wins+(row.wins===1?' win':' wins'),
    body:'Crown shard × 1 · '+row.shards+' / 200'+(win?'\nMythic drop · '+weapon.name+' on the ground!':'')+
      '\n\nOpen Dungeons to escape or challenge the court again. Take your loot first.'}
  game.emit('freeze')
}
export const weaponSkill=i=>mythicGear[i].skill.toLowerCase()
export function redeem(game,id){
  const {s}=game,final=id===12,row=s.court.records[id]
  if(!Number.isInteger(id)||!mythicGear[id])return false
  if(final){
    if(s.court.letter||victories(s)<12)return false
    s.court.letter=true
  }else{
    if(row.shards<200)return false
    row.shards-=200
  }
  const gear=mythicGear[id],item='gear:'+gear.id
  const stored=!adjustStack(s,item,1)
  if(stored)s.pack.locker[item]=(s.pack.locker[item]||0)+1
  game.sound('level');game.emit('save')
  game.emit('toast',gear.name+(stored?' · Sent to Crown Bank':' · Added to backpack'))
  return true
}

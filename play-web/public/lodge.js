import {contracts,disciplines,patterns,pets,stories,studyRanks} from './lodge-data.js'
import {costPlan,planetIndex} from './harvests.js'
import {amount,rank} from './professions.js'
import {adjustStack,fitsPack,packFull} from './pack.js'
import {hash} from './world.js'

const count=(n,limit=1e9)=>Number.isSafeInteger(n)&&n>0?Math.min(limit,n):0
const planet=n=>Number.isInteger(n)&&n>=0&&n<20
const ledgerKeys=['bossKills','completed','marks','maps','rolls']
const skills=Object.keys(disciplines)
const limits={gather:6,slain:5,village:1,city:1,cave:1,guardian:1}
export const stamps={gather:'Harvest wild resources',slain:'Defeat enemies',village:'Visit the village',city:'Visit the city',cave:'Enter the cave',guardian:'Defeat a guardian or lair chief'}
export const sealNames=['Copper swallow','King’s signet','Mother of pearl','Crown of glass']
const byKeys=(keys,source,limit)=>Object.fromEntries(keys.map(key=>[key,count(source?.[key],limit)]))
export function initLedger(s){
  const old=s.ledger||{}
  const book=s.ledger={...byKeys(ledgerKeys,old),streak:count(old.streak,59),stories:{},diaries:{},warrant:null,map:null,
    notes:byKeys(skills,old.notes),scales:byKeys([0,1,2,3],old.scales,28),relics:byKeys([0,1,2,3],old.relics),
    lens:old.lens===true,satchel:old.satchel===true}
  const q=contracts.find(c=>c.id===old.warrant?.id)
  if(q&&planet(old.warrant.world))book.warrant={id:q.id,world:old.warrant.world,kills:count(old.warrant.kills,q.count)}
  for(const story of stories){
    const rec=old.stories?.[story.id]
    if(!rec||!Number.isSafeInteger(rec.step)||rec.step<0||rec.step>story.steps.length)continue
    const step=rec.step
    book.stories[story.id]={step,n:count(rec.n,(story.steps[step]?.count||1)-1),done:step===story.steps.length}
  }
  for(let i=0;i<20;i++){
    const rec=old.diaries?.[i]
    if(!rec)continue
    const diary=book.diaries[i]={}
    for(const [key,n] of Object.entries(limits))diary[key]=count(rec[key],n)
    diary.done=rec.done===true&&diaryComplete(diary)
  }
  if(planet(old.map?.world))book.map={world:old.map.world,step:count(old.map.step,2),route:count(old.map.route,3)}
}

export const diaryComplete=d=>!!d&&Object.entries(limits).every(([key,n])=>d[key]>=n)
export const diaryGoals=Object.entries(limits)
const boss=o=>o.boss||o.profile||o.native?.lair
function eligible(s,o,key){
  switch(key){
    case 'patrol':return !s.inside&&!o.raid&&!o.incident&&!boss(o)
    case 'night':return o.nightborn
    case 'cave':return s.inside==='cave'
    case 'vault':return s.inside==='dungeon'&&!boss(o)
    case 'veteran':return o.native?.veteran||o.elite
    case 'elite':return o.elite
    case 'lair':return o.native?.lair||s.inside==='deep5'&&o.champion
    case 'guardian':case 'court':return boss(o)
    default:return false
  }
}
const save=(g,text)=>{
  if(text)g.emit('toast',text)
  g.emit('save')
  return true
}
const tell=(g,text)=>g.emit('toast','Lodge · '+text)
export function takeWarrant(g,id){
  const s=g.s,l=s.ledger,q=contracts.find(c=>c.id===id),world=planetIndex(s)
  if(!q||s.inOrbit||!planet(world)||l.warrant||rank(s,'hunting')<q.level)return false
  l.warrant={id,world,kills:0}
  return save(g,q.goal+' · '+q.count)
}
export function dropWarrant(g){
  if(!g.s.ledger.warrant)return false
  g.s.ledger.warrant=null
  return save(g,'Warrant returned to Master Fen')
}
export const markReward=(book,q)=>q.marks+(book.stories.midnight?.done?2:0)
export function redeemWarrant(g){
  const l=g.s.ledger,w=l.warrant,q=contracts.find(c=>c.id===w?.id)
  if(!q||w.kills<q.count||planetIndex(g.s)!==w.world||g.s.inOrbit)return false
  const marks=markReward(l,q)
  l.warrant=null;l.completed++;l.marks+=marks
  g.train('hunting',35+q.level*6)
  if(!l.map&&l.completed%3===0)rollMap(g,w.world)
  return save(g,'Warrant closed · +'+marks+' marks'+(l.map?' · Treasure map available':''))
}

export function beginStory(g,id){
  const story=stories.find(q=>q.id===id),l=g.s.ledger
  if(!story||l.stories[id]||g.s.inOrbit||story.world!==planetIndex(g.s))return false
  l.stories[id]={step:0,n:0,done:false}
  return save(g,story.steps[0].text)
}
function advance(g,story,rec){
  rec.n=0;rec.step++
  if(rec.step===story.steps.length){
    rec.done=true
    g.s.ledger.marks+=8
    g.train('diplomacy',100)
    tell(g,story.name+' complete · '+story.reward)
  }else tell(g,story.steps[rec.step].text)
}
export function respond(g,id,answer){
  const story=stories.find(q=>q.id===id),rec=g.s.ledger.stories[id],step=story?.steps[rec?.step]
  if(step?.kind!=='puzzle'||g.s.inOrbit||planetIndex(g.s)!==story.world||step.answer!==answer)return false
  advance(g,story,rec)
  return save(g)
}

export function claimDiary(g,world){
  const l=g.s.ledger,d=l.diaries[world]
  if(!planet(world)||d?.done||!diaryComplete(d))return false
  d.done=true;l.marks+=12
  g.train('astronomy',160)
  return save(g,'Field diary complete · +12 marks · local studies improved')
}
export const routeSites=['village','cave','city','dungeon']
export const mapSite=m=>routeSites[(m.route+m.step)%routeSites.length]
export const clues={
  village:'Beneath the village notice board, under a nail worn smooth.',
  cave:'Outside the cave mouth where daylight still reaches the stones.',
  city:'At the edge of the city, below the street where traders meet.',
  dungeon:'In the grass outside the vault, before the first sealed door.'
}
function rollMap(g,world){
  const l=g.s.ledger
  l.map={world,step:0,route:hash(g.s.seed,world,l.maps,l.rolls,984)%4}
  l.streak=0
  tell(g,'A folded treasure map · Open Maps')
}
export function atSite(g,site){
  const pos=site==='harbor'?[0,0]:g.goals[site]
  return !!pos&&!g.s.inside&&g.s.i===pos[0]&&g.s.j===pos[1]
}
export function searchMap(g){
  const s=g.s,l=s.ledger,m=l.map
  if(!m||s.inOrbit||m.world!==planetIndex(s)||!atSite(g,mapSite(m))||!g.canRest())return false
  if(s.pin?.quest==='lodge')s.pin=null
  if(++m.step<3)return save(g,'Clue recovered · '+clues[mapSite(m)])
  const relic=hash(s.seed,l.maps,m.world,m.route,987)%4
  l.relics[relic]++;l.maps++;l.map=null;l.marks+=5
  g.train('archaeology',90)
  const crowns=55+15*relic
  g.gain('coin',crowns)
  return save(g,sealNames[relic]+' · +5 marks · +'+crowns+' crowns')
}

export const upgrades=[
  {id:'lens',name:'Fen’s glass',cost:12,detail:'Treasure maps drop twice as often.'},
  {id:'satchel',name:'Field case',cost:25,detail:'Copy two specimens on a successful study.'}
]
export function buyUpgrade(g,id){
  const l=g.s.ledger,offer=upgrades.find(u=>u.id===id)
  if(!offer||l[id]||l.marks<offer.cost)return false
  l.marks-=offer.cost;l[id]=true
  return save(g,offer.name+' · '+offer.detail)
}

export const studyChance=(s,skill)=>{
  const level=rank(s,skill),tier=studyRanks.findLast(([min])=>level>=min)
  return tier?Math.max(1,tier[1]-(s.ledger.diaries[planetIndex(s)]?.done?1:0)):0
}
const specimenOf={tree:'woodcutting',ore:'mining',flower:'herbalism',shroom:'herbalism'}
function study(g,skill){
  const s=g.s,l=s.ledger
  if(!skill)return
  const perk={woodcutting:'song',mining:'steam',fishing:'lighthouse'}[skill]
  if(l.stories[perk]?.done)g.train(skill,skill==='fishing'?2:3)
  const chance=studyChance(s,skill)
  if(chance&&hash(s.seed,l.rolls,312)%chance===0){
    const n=l.satchel?2:1
    l.notes[skill]+=n
    g.train(skill,10+rank(s,skill))
    tell(g,'+'+n+' '+disciplines[skill][0])
  }
}
export function patternIssue(g,r){
  const s=g.s,l=s.ledger
  if(!r||!patterns.includes(r))return 'Unknown pattern'
  if(r.story&&!l.stories[r.story]?.done)return 'Finish '+stories.find(q=>q.id===r.story).name
  if(rank(s,r.skill)<r.level)return 'Requires level '+r.level
  if(r.notes&&l.notes[r.skill]<r.notes)return 'Collect more specimens'
  if(s.inOrbit||!g.canRest())return 'Leave combat before working'
  const cost=costPlan(s,r.cost)
  if(Object.entries(cost).some(([key,n])=>amount(s,key)<n))return 'Missing supplies'
  return fitsPack(s,r.gain,cost)?'':packFull
}
export function makePattern(g,id){
  const r=patterns.find(x=>x.id===id)
  if(patternIssue(g,r))return false
  const s=g.s
  for(const [key,n] of Object.entries(costPlan(s,r.cost)))adjustStack(s,key,-n)
  for(const [key,n] of Object.entries(r.gain))adjustStack(s,key,n)
  if(r.notes)s.ledger.notes[r.skill]-=r.notes
  // The study awards skill XP in the field. Emptying the notebook does
  // not train the same action a second time.
  return save(g,r.name+' crafted')
}

// A defeat is credited by the simulation before enemy.gone is set. Never
// count projections, farm animals, or a second call for an already dead foe.
export function fieldLedger(g,kind,o){
  const s=g.s,l=s.ledger,world=planetIndex(s)
  if(!l||!planet(world)||s.inOrbit)return
  const slain=kind==='defeat',gather=kind==='harvest',fish=kind==='catch'
  if(slain&&(o.gone||o.retinue||o.kind==='cow'))return
  if(!slain&&!gather&&!fish&&kind!=='arrive')return
  const d=l.diaries[world]??={...byKeys(Object.keys(limits),null),done:false}
  const increment=key=>{d[key]=Math.min(limits[key],d[key]+1)}
  if(gather||fish||slain){
    l.rolls++
    if(!l.map&&(++l.streak>=60||hash(s.seed,l.rolls,828)%(l.lens?16:32)===0))rollMap(g,world)
  }
  if(gather||fish){
    increment('gather')
    study(g,fish?'fishing':specimenOf[o.type])
  }else if(slain){
    increment('slain')
    if(boss(o)){
      increment('guardian')
      l.bossKills++
      const i=world%4
      if(l.scales[i]<28&&(++l.scales[i]===28||hash(s.seed,world,l.bossKills,98)%28===0)){
        l.scales[i]=28
        tell(g,pets[i].title+' egg recovered · Hatch in Trophies')
      }
    }
    const w=l.warrant
    if(w?.world===world&&eligible(s,o,w.id)){
      const q=contracts.find(c=>c.id===w.id)
      if(w.kills<q.count&&++w.kills===q.count)tell(g,'Report to Master Fen · '+q.name)
    }
  }else if(s.inside==='cave')increment('cave')
  else if(!s.inside&&(o.type==='village'||o.type==='city'))increment(o.type)
  const story=stories[world],rec=story&&l.stories[story.id],step=story?.steps[rec?.step]
  if(!step||step.kind==='puzzle')return
  const match=slain?eligible(s,o,step.kind):gather?step.kind===o.type:fish?step.kind==='catch':
    step.kind==='visit'&&(step.site==='cave'||step.site==='dungeon'?s.inside===step.site:atSite(g,step.site))
  if(match&&++rec.n>=(step.count||1))advance(g,story,rec)
}

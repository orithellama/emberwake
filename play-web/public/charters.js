// Settlement charters belong to a planetary realm. Travel swaps the complete
// realm record, including its deed, government and foreign recognition.
import {rank,points,describe,transfer} from './professions.js'
import {skillLevel} from './progression.js'
import {ingredientPlan} from './harvests.js'
import {foundingIssue,townRule} from './settlement-space.js'

export const charters=[
  {name:'Camp'},
  {name:'Homestead',level:15,fee:500,terms:'Buy a wilderness deed. '+townRule},
  {name:'Hamlet',level:25,fee:2500,terms:'Build a well and reach 15 standing with the realm or a faction.'},
  {name:'Village',level:35,fee:10000,terms:'Build a market, hire 10 villagers and keep morale at 60%.'},
  {name:'Town',level:50,fee:50000,terms:'Open two depot routes and send six timber deliveries.'},
  {name:'City',level:70,fee:250000,terms:'Build walls, choose a government and post five guards.'},
  {name:'Kingdom',level:90,fee:0,terms:'Raise a citadel, recruit eight soldiers and gain recognition at the capital.'},
  {name:'Civilization',terms:'Build a spaceport and commission a ship.'}
]
export const governments={
  assembly:{name:'Assembly',detail:'Public kitchens add two meals per payroll.'},
  guild:{name:'Merchant guild',detail:'Caravans earn 50% more.'},
  marshal:{name:'Military governor',detail:'Local patrols add 12 defense.'}
}
export const plotStages={house:1,well:1,garden:1,market:2,bakery:2,inn:2,bank:3,forge:3,chapel:3,library:4,guild:4}
export const construction=s=>rank(s,'construction')
export const survival=s=>skillLevel(['woodcutting','herbalism','hunting','fishing'].reduce((n,k)=>n+points(s,k),0))
export const standing=s=>Math.max(s.realms[s.r].rep,...Object.values(s.journey?.rep||{}).filter(Number.isFinite))
export const campingHint='Gain Survival from woodcutting, gathering, hunting and fishing.'
export const trainingHint='Train Construction by making braces in Guild quests → Workshop, building camp structures or repairing districts in War & aid → Public works.'
export function campLock(s,type){
  if(type==='fire')return ''
  if(survival(s)<5)return 'Survival '+survival(s)+'/5 · Gather, hunt, fish or cut trees'
  if(!['camp','tent','snare'].includes(type)&&construction(s)<10)
    return 'Construction '+construction(s)+'/10 · Build tents or snares'
  return ''
}

// Existing homesteads retain their rights. An explicit charter always overrides the plot count.
export function charterLevel(s,r=s.r){
  const d=s.realms?.[r]?.d,t=s.estates?.[r]
  if(!d)return 0
  if(Number.isInteger(d.charter))return d.charter
  const n=t?.plots?.length||0
  return !n?0:d.port&&d.fleet?7:d.keep?6:n>=7&&d.wall?5:n>=5?4:n>=3?3:1
}
// Record existing rights before the first change to the plot count.
export function registerLand(s,r=s.r){
  s.realms[r].d.charter??=Math.min(6,charterLevel(s,r))
}
export function settlementStage(s,r=s.r){
  if(!s.estates?.[r]?.plots?.length)return 'Camp'
  const d=s.realms[r].d
  return charters[d.port&&d.fleet?7:charterLevel(s,r)].name
}
export function alliedSettlement(s,r=s.r){
  const local=s.realms?.[r]
  return !!(local&&!local.war&&openRoutes(local)&&s.estates?.[r]?.plots?.length&&charterLevel(s,r)>=6)
}
const openRoutes=a=>a.d.routes.filter(i=>{
  const p=a.sites[i]
  return p?.health>0&&p.v?.rule!=='rival'&&!p.v?.mode
}).length
export function plotLock(s,kind){
  const level=charterLevel(s)
  if(level>=(plotStages[kind]||1))return ''
  if(!level)return construction(s)<15?'Construction '+construction(s)+'/15 · Repair public works':'Buy a deed in My settlement · U'
  return 'Needs '+charters[plotStages[kind]].name+' charter · My settlement'
}

export function nextCharter(s){
  const d=s.realms[s.r].d,t=s.estates?.[s.r],level=charterLevel(s),next=charters[level+1]
  if(level>=6||(!t&&level))return null
  const has=kind=>t?.plots.some(p=>p.kind===kind)
  const needs=[]
  if(construction(s)<next.level)needs.push('Construction '+construction(s)+'/'+next.level)
  if(level===1){
    if(!has('well'))needs.push('Well')
    if(standing(s)<15)needs.push('Standing '+standing(s)+'/15')
  }
  if(level===2){
    if(!has('market'))needs.push('Market')
    if(d.workers<10)needs.push('Villagers '+d.workers+'/10')
    if(d.morale<60)needs.push('Morale '+d.morale+'/60%')
  }
  if(level===3){
    const routes=openRoutes(s.realms[s.r])
    if(routes<2)needs.push('Active trade routes '+routes+'/2')
    if(d.exports<6)needs.push('Deliveries '+d.exports+'/6')
  }
  if(level===4){
    if(!d.wall)needs.push('Walls')
    if(!d.government)needs.push('Government')
    if(d.guard<5)needs.push('Guards '+d.guard+'/5')
  }
  if(level===5){
    if(!d.keep)needs.push('Citadel')
    if(d.army<8)needs.push('Soldiers '+d.army+'/8')
    if(!d.recognized)needs.push('Recognition')
    if(!openRoutes(s.realms[s.r]))needs.push('Active trade route')
    if(s.realms[s.r].war)needs.push('Peace treaty')
  }
  if(next.fee>s.bag.coin)needs.push((next.fee-s.bag.coin)+' more crowns')
  return {...next,index:level+1,issue:needs.join(' · ')}
}
export function ratify(game){
  const {s,zone:z}=game,t=s.estates?.[s.r],next=nextCharter(s)
  if(!next)return 'No charter available.'
  if(s.inside||!s.continent||z.r!==s.r||z.i!==s.i||z.j!==s.j||!game.canRest())return 'Return outdoors and leave combat.'
  if(t?(t.i!==s.i||t.j!==s.j):!wilderness(z))return t?'Return home to sign.':'Choose open wilderness to buy a land deed.'
  if(next.issue)return next.issue
  const center=t?.plots[0]||s
  const issue=foundingIssue(s,center.x,center.y)
  if(issue)return issue
  if(t?.pending)return 'Your settlement is awaiting relocation.'
  if(!transfer(s,{coin:next.fee}))return 'Insufficient crowns.'
  const d=s.realms[s.r].d
  d.charter=next.index
  game.sound('level')
  game.emit('save')
  game.emit('toast',next.index===1?'Land deed acquired · Place a house':next.name+' charter ratified')
  return ''
}
const terrain=new Set(['forest','meadow','wetlands','coast','highlands','desert','badlands','tundra','rainforest','elfwood','obsidian','sulfur'])
export const wilderness=z=>z.continent&&!z.inside&&terrain.has(z.type)
export function recognitionIssue(s){
  const a=s.realms[s.r],d=a.d,p=a.sites[0]
  if(!s.estates?.[s.r]||charterLevel(s)<5||!d.keep||d.army<8)return 'Raise a citadel and eight soldiers in your city.'
  if(d.recognized)return 'The crown has already recognized you.'
  if(standing(s)<50)return 'Reach 50 standing with the realm or a faction.'
  if(a.war||a.pact<=a.beat)return 'Sign a treaty in War & aid → War & peace.'
  if(s.inside||s.i!==p.i||s.j!==p.j)return 'Visit '+p.name+' square.'
  return ''
}

// One field job per district per twelve minutes of active play. Paying for
// ordinary relief from a menu cannot farm Construction from afar.
const repairs=[
  ['Restore the city gates',{wood:9,ore:5}],['Rebuild the village mill',{wood:8,ore:2}],
  ['Brace the landing tower',{ore:7,wood:3}],['Relay a flood road',{wood:10,ore:3}],
  ['Replace the well pump',{ore:6,crystal:1}],['Mend the greenhouse',{wood:5,flower:8}],
  ['Roof the grain house',{wood:12,ore:2}]
]
export function surveyWorks(s,i){
  if(!Number.isInteger(i))return null
  const p=s.realms[s.r].sites[i],project=repairs[i]
  if(!p||!project)return null
  const [name,cost]=project
  const level=construction(s),reward=55+level**2,xp=52*level
  const wait=Math.max(0,Math.ceil((p.repairedUntil-s.workMinutes)/2))
  const issue=!p.health?'Send relief to reopen this district.':wait?'Next job in '+Math.ceil(wait/60)+' min':s.inside||s.i!==p.i||s.j!==p.j?'Travel to '+p.name+'.':''
  return {name,cost,reward,xp,issue,wait,detail:describe(ingredientPlan(s,cost))+' · +'+xp+' Construction XP · +'+reward+' crowns · +3 standing'}
}
export function repairDistrict(g,i){
  const s=g.s,a=s.realms[s.r],p=a.sites[i]
  const job=surveyWorks(s,i)
  if(!job||!g.canRest())return 'No work available.'
  if(job.issue)return job.issue
  if(!transfer(s,job.cost,{coin:job.reward}))return 'Bring '+describe(ingredientPlan(s,job.cost))
  p.repairedUntil=s.workMinutes+1440
  p.health=Math.min(100,p.health+18)
  a.rep=Math.min(100,a.rep+3)
  g.train('construction',job.xp)
  g.sound('mine');g.emit('save')
  g.emit('toast',job.name+' · +'+job.reward+' crowns')
  return ''
}

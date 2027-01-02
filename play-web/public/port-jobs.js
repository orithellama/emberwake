import {speakerFor} from './cultures.js'
import {planetIndex} from './harvests.js'
import {planetBounds} from './planet-bounds.js'
import {shoreSpecies} from './shore-life.js'

const jobs={
  goblin:{
    title:'Bell metal',art:'ore',backdrop:'shipwreck',goal:2,coin:120,task:'Defeat shore crabs',
    story:'Our rescue bell cracked. We need the metal those crabs hide under their shells.',
    thanks:'Hear that? Two clear strikes. The next crew in trouble will know we’re coming.'
  },
  elf:{
    title:'The floating garden',art:'flower',backdrop:'village',goal:4,coin:65,task:'Forage wild plants',
    story:'We’re planting an old raft. Show us what grows here by gathering from four bushes, flowers or mushroom patches. Keep what you pick.',
    thanks:'We’ll put the mushrooms under the boards and let the flowers have the sun.'
  },
  troll:{
    title:'Breakwater watch',art:'sword',backdrop:'harbor',goal:3,coin:150,task:'Defeat shore hunters',
    story:'Our masons can’t lay a single block without a hunter snapping at their heels.',
    thanks:'We set the last stone at low tide. Come stand on the wall when the next storm rolls in.'
  },
  tidekin:{
    title:'Follow the shoal',art:'fish',backdrop:'fishing',goal:2,coin:80,task:'Land fish',
    story:'The shoals moved after the storm. Cast a line in local waters and collect two catches so we can guide the fleet. Keep both fish.',
    thanks:'The boats are already following your lead. We’ll light the blue lantern for them tonight.'
  }
}

// The four home realms share a changes table. A missing entry is an offer,
// zero starts a commission, positive values count field actions and -1 is paid.
const key=(s,folk)=>'port-'+planetIndex(s)+'-'+folk
const paid=-1

// Called only for successful field actions. The caller saves after resolving
// the action, so the catch, harvest or defeat and its credit persist together.
export function portWork(game,kind,value){
  const {s}=game
  let folk
  if(kind==='catch')folk='tidekin'
  else if(kind==='harvest'&&['bush','flower','shroom'].includes(value.type))folk='elf'
  else if(kind==='defeat'&&!value.gone&&value.native?.shore&&value.native.world===planetIndex(s)){
    folk=value.native.shape==='crab'?'goblin':'troll'
  }else return
  const id=key(s,folk),n=s.changes[id],job=jobs[folk]
  if(!Number.isInteger(n)||n<0||n>=job.goal)return
  s.changes[id]=n+1
  game.pop({x:s.x,y:s.y-20},job.title+' · '+(n+1)+'/'+job.goal,'#ffe08e')
}

function commission(game,folk){
  const {s}=game,id=key(s,folk),job=jobs[folk],n=s.changes[id]
  const done=n===paid,active=n!==undefined,met=done||n===job.goal
  const city=planetBounds(s.seed,s.r,s.frontier).islands.find(p=>p.folk===folk)
  let text=job.story,goods
  const [crab,hunter]=shoreSpecies[planetIndex(s)]
  if(folk==='goblin'){
    const item=crab.drop,ore=game.itemName(item)
    text+='\nLook for “'+crab.name+'” on the beach. Pick up the ore they drop.'
    goods={item,ore,held:Math.min(job.goal,s.bag[item]||0)}
  }
  if(folk==='troll')text+='\nLook for “'+hunter.name+'” on the beach. Follow the shoreline to find more.'
  const canPay=!done&&met&&(!goods||goods.held===job.goal)
  const steps=[[job.task+' · '+(done?job.goal:n||0)+'/'+job.goal,met]]
  if(goods)steps.push(['Bring '+goods.ore+' · '+(done?job.goal:goods.held)+'/'+job.goal,done||goods.held===job.goal])
  steps.push(['Talk to a resident in '+city.name,done])
  return {...job,id,type:city.name,active,done,canPay,goods,steps,
    status:done?'Complete':canPay?'Return':active?'In progress':'Available',
    objective:done?job.title:canPay?'Return to '+city.name:steps.find(([,ok])=>!ok)[0],
    detail:done?job.thanks:text+'\n\nWork on this planet and report back in '+city.name+'.',
    rewards:[['coin',job.coin+' crowns']],target:done?null:[city.i,city.j]}
}

export function portJobs(game){
  return Object.keys(jobs).filter(folk=>game.s.changes[key(game.s,folk)]!==undefined)
    .map(folk=>commission(game,folk))
}

export function portJob(game,e,back){
  const {s,zone}=game,folk=e.folk
  if(!folk||!Object.hasOwn(jobs,folk)||zone.folk!==folk)return []
  const job=commission(game,folk)
  if(job.done)return []
  const valid=()=>game.s===s&&game.zone===zone&&!e.gone&&key(s,folk)===job.id
  const opts={speaker:speakerFor(e,'villager')}
  function accept(){
    if(!valid()||s.changes[job.id]!==undefined)return
    s.changes[job.id]=0
    game.emit('save')
    game.emit('toast',job.title+' accepted · See Field jobs')
  }
  function claim(){
    if(!valid())return
    const live=commission(game,folk)
    if(!live.canPay)return
    s.changes[job.id]=paid
    if(job.goods)game.gain(job.goods.item,-job.goal)
    game.gain('coin',job.coin)
    if(s.pin?.quest===job.id)s.pin=null
    game.sound('level')
    game.emit('save')
    game.dialog(job.title,job.thanks+'\n\n+'+job.coin+' crowns',[['Back',back]],opts)
  }
  const label=job.canPay?'Collect '+job.coin+' crowns':job.active?job.objective:'Port job · '+job.coin+' crowns'
  return [[label,()=>{
    const buttons=[['Back',back]]
    if(!job.active)buttons.unshift(['Take the job',accept])
    else if(job.canPay)buttons.unshift([job.goods?'Give '+job.goal+' × '+job.goods.ore:'Collect '+job.coin+' crowns',claim])
    else buttons.unshift(['Field jobs',()=>game.emit('panel','jobs')])
    const tasks=job.steps.slice(0,-1).map(([line])=>line).join('\n')
    game.dialog(job.title,job.detail+'\n\n'+tasks+'\nReward · '+job.coin+' crowns',buttons,opts)
  }]]
}

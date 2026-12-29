// Contacts use the permanent survey address. Two worlds sharing terrain,
// citizens' palettes, or a generated name never share a pledge or a job.
import {access,biomes,landingAid,onFrontier} from './frontier.js'
import {culture} from './cultures.js'
import {localMint,mints} from './regions.js'
import {raw} from './harvests.js'
import {shoals} from './fish-species.js'
import {frontierPacks} from './frontier-ecology.js'

export const envoys=[
  ['Kiri Ray','The empty nursery','The king tide lifted every turtle cradle off its hooks. We have one night to get the hatchlings home.',
    'tree flower ore','fish village','A second nursery floats safely above the old streets.','The ferry crews now escort each clutch across the channel.'],
  ['Ylva Drift','Winter under glass','The princes cut our heating pipe to settle a wager. The seedlings are turning black.',
    'ore tree shroom','cave ore','Your new pipe runs beneath both thrones. Neither prince can close it.','The drillers found a spring beyond the reach of either prince.'],
  ['Adil Cairn','Passage at Red Gate','Both armies claim the road. The last refugee cart has a cracked axle and three children aboard.',
    'tree ore flower','hunt city','Carts with your mark now carry families past the roadblocks.','The gate patrol opens a corridor for civilians every dawn.'],
  ['Ada Piston','The ninth whistle','Eight shifts came up. The ninth is still knocking on the walls of the lift shaft.',
    'ore flower tree','ore cave','Your new hoist brought the missing shift back into daylight.','A rescue crew now walks the lower gallery before every shift.'],
  ['Ves Violet','A minute of daylight','The regent wants a silver coin for every beam of sun. Our patients need light to keep their hands clear.',
    'flower ore shroom','explore city','A clinic in the square now refracts sunlight into seven free beds.','You restored the forgotten public mirrors on the ridge.'],
  ['Liri Bell','When the grove answers','A sawmill is cutting trees that still answer their bells. Turn the mill into a hospice before more voices vanish.',
    'shroom flower ore','flower village','The hospice grows its own walls. No tree has to die.','The bell wardens now walk with every timber crew.'],
  ['Pela Dew','Warnings in the roots','A landslide severed our warning vines. The next flood will reach the orchards before we hear it.',
    'flower tree ore','village tree','A grafted alarm flowers at the first sign of rising water.','Messengers now run the terraces when the river rises.'],
  ['Ira Glass','The face in the fog','Three masks report a fourth heartbeat. Something is using a spare visor to lead workers into the fen.',
    'flower shroom ore','hunt cave','Each mask now has a private switch to disconnect its wearer.','Your patrol found the stray visor and rescued its owner.'],
  ['Kite Dawn','A broken wing','A glider struck the quarry rim. We cannot retrieve our pilot until someone repairs the beacon.',
    'tree ore flower','explore ore','Every glider now carries a flare and a length of silk.','The pilot is home. A second crew now flies every rescue.'],
  ['Orris Hollow','The last chapter','One old oak remembers the trial of our queen. Someone has marked it for burning.',
    'shroom tree flower','village hunt','The scribes planted a grove of cuttings to keep the testimony alive.','The watch heard the tree speak. The trial will reopen.'],
  ['Sola Ray','Daylight ration','The shutters closed at noon. Our hospital has enough power left for one more operation.',
    'ore flower tree','ore city','Salt lenses now power the operating room independently.','The repair crew won the right to reopen the shutters.'],
  ['Nima Ferry','The last crossing','The army broke the river sluice. The pumps that wind our diving suits are slowing to a stop.',
    'ore tree shroom','fish hunt','Each boat now carries a pump of its own.','A crew of divers guards the rebuilt sluice around the clock.'],
  ['Wick Vale','Two short flashes','Our east tower sent the distress signal, then went dark. We have lost sight of the road home.',
    'tree flower shroom','explore village','A line of living lamps guides travellers across the moor.','Every night a second keeper joins the tower watch.'],
  ['Tavi Swift','Names in the seams','A regiment seized the postbags. Our couriers can still get the names of the missing to their families.',
    'flower tree ore','city village','Your embroidered saddlecloths carry news across the border.','Our riders now pass every checkpoint with empty bags.'],
  ['Echo Nine','Voices in the hold','The drowned mailship is still calling for help. We can hear a child counting the hours.',
    'ore shroom flower','fish cave','Pearls around the old bell let the crew guide the last survivors home.','Your listening posts found the child in a living air pocket.'],
  ['Lux Pulse','Fare evasion','A child just bought a ticket with her own memory. Find the ledger before the Assembly sells her name.',
    'ore tree flower','cave city','Your street terminals let families keep a copy of every memory.','The stolen names are back on the platform boards. Every passenger rides free.']
].map(([name,title,call,needs,work,supply,service])=>({name,title,call,needs:needs.split(' '),work:work.split(' '),supply,service}))

const day=s=>Math.floor(s.minutes/1440)
const quota={ore:2,tree:2,flower:3,fish:2,explore:3,hunt:2,cave:1,village:1,city:1}
const valid=n=>Number.isSafeInteger(n)&&n>=0
const slot=s=>s.space?.planets?.[s.frontier]
const agreed=c=>c?.pact==='supply'||c?.pact==='service'
const task=(envoy,n)=>n%2?[envoy.work[1],envoy.work[0]]:envoy.work

// A pending first meeting is stored only after the player replies. Do not
// manufacture a contact for older saves just because a planet was surveyed.
export function readContact(index,p,today){
  const c=p?.contact
  if(!Number.isInteger(p?.survey)||p.survey<1||p.survey>7||!(p.survey&1)||!c||typeof c!=='object'||Array.isArray(c)||!envoys[index])return
  const bound=agreed(c)&&valid(c.completed)&&c.completed>0
  const completed=bound?Math.min(c.completed,1e6):0
  const latest=n=>bound&&valid(n)?Math.min(n,today):-1
  const work=task(envoys[index],completed)
  const progress=work.map((k,i)=>valid(c.progress?.[i])?Math.min(quota[k],c.progress[i]):0)
  if(progress[0]<quota[work[0]])progress[1]=0
  return {pact:bound?c.pact:'',completed,last:latest(c.last),arrival:latest(c.arrival),progress}
}

export function contactSignal(s,index){
  const p=s.space?.planets?.[index],c=p?.contact
  const name=envoys[index].name
  if(!c)return name+' · '+(p?.survey&1?'Open First contact':'Scan the landing pad')
  if(!agreed(c))return name+' · Awaiting help'
  return name+' · '+(c.last===day(s)?'Allied':'New request')
}

function block(game,index){
  const {s}=game
  if(!onFrontier(s)||s.frontier!==index||s.inOrbit||!slot(s))return 'Land on this world first'
  const gate=access(s,{kind:'planet',index})
  if(!gate.open)return gate.reason
  if(!(slot(s).survey&1))return 'Scan the landing pad first'
  if(s.inside||s.i||s.j)return 'Return to the landing pad'
  if(!game.canRest())return 'Leave combat first'
  if(slot(s).contact?.last===day(s))return 'Return tomorrow'
  return ''
}

export function contactInfo(game){
  const {s}=game,i=s.frontier
  if(!onFrontier(s)||!slot(s))return
  const envoy=envoys[i],people=culture(s),c=slot(s).contact,n=c?.completed||0
  const item=raw['raw'+(i+4)+envoy.needs[n%3]],need=2+(n+i)%3
  const work=task(envoy,n)
  const descriptions={
    village:'Visit '+biomes[i].village,city:'Visit '+biomes[i].town,cave:'Reach the cave entrance',
    hunt:'Defeat local foes',fish:'Catch local fish',explore:'Explore new regions',
    flower:'Pick flowers',ore:'Mine deposits',tree:'Fell trees'
  }
  const steps=work.map((kind,j)=>({kind,title:descriptions[kind],need:quota[kind],progress:c?.progress[j]||0,
    point:['village','city','cave'].includes(kind)?game.goals[kind]:null}))
  const first=steps.find(k=>k.progress<k.need)
  const reason=block(game,i),benefit=landingAid(i)
  const service='First landing each day · +'+benefit.fuel+'% fuel, +'+benefit.engine+'% engine'
  const supply='+1 local colony export per production cycle'
  const tier=n>=3?'Trusted ally':n?'Ally':c?'In contact':'First contact'
  return {index:i,envoy,people,item,need,have:s.bag[item.id]||0,steps,first,reason,tier,
    supply,service,completed:n,pact:c?.pact,paid:c?.last===day(s),reward:n>=3?6:4,currency:mints[i]}
}

export function answerSignal(game,index){
  const {s}=game
  if(block(game,index)||slot(s).contact)return false
  slot(s).contact={pact:'',completed:0,last:-1,arrival:-1,progress:[0,0]}
  game.sound('ui')
  game.emit('save')
  return true
}

// Play advances a job. Reading a panel, opening a map or rebuilding a world
// never awards work. Each step must be completed before the next one counts.
export function contactAction(game,kind,value){
  const {s}=game,i=s.frontier
  if(!onFrontier(s)||s.inside||s.inOrbit)return
  const p=slot(s),c=p?.contact
  if(!Array.isArray(c?.progress)||!(p.survey&1)||c.last===day(s)||!access(s,{kind:'planet',index:i}).open)return
  const work=task(envoys[i],c.completed)
  const j=work.findIndex((k,n)=>c.progress[n]<quota[k])
  if(j<0)return
  const k=work[j]
  if(['village','city','cave'].includes(k)){
    if(kind!=='arrive')return
    const [x,y]=game.goals[k]
    if(s.i!==x||s.j!==y)return
  }else if(k==='fish'){
    if(kind!=='catch'||shoals[Math.floor(value.id/4)]?.key!=='planet'+i)return
  }else if(k==='hunt'){
    if(kind!=='defeat'||value.gone||value.incident||value.nightborn||!frontierPacks[i].some(foe=>foe.name===value.native?.name))return
  }else if(k==='explore'){
    if(kind!=='explore')return
  }else if(kind!=='harvest'||value.type!==k)return
  c.progress[j]++
  const ready=c.progress[j]===quota[k]
  if(ready)game.emit('toast',j===1?'Work complete · Return to the landing pad':'First step complete · Check Planet survey')
  game.emit('save')
}

export function settleContact(game,index,method){
  const {s}=game
  if(!['supply','service'].includes(method)||block(game,index))return false
  const c=slot(s).contact
  if(!c)return false
  const info=contactInfo(game)
  if(method==='supply'){
    if(info.have<info.need)return false
    s.bag[info.item.id]-=info.need
  }else if(info.first)return false
  if(!c.pact){
    c.pact=method
    c.arrival=day(s)
  }
  c.last=day(s)
  c.completed++
  c.progress=[0,0]
  const mint=localMint(s)
  s.money[mint]=Math.min(1e9,(s.money[mint]||0)+info.reward)
  const court=s.realms[s.r]
  court.rep=Math.min(100,court.rep+2)
  game.train('diplomacy',24)
  game.sound('level')
  game.emit('save')
  game.emit('toast','+'+info.reward+' '+info.currency+' · +2 standing · +24 Diplomacy XP')
  return true
}

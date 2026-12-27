import {fieldStudy} from './professions.js'
import {fishGuide,shoals} from './fish-species.js'
import {frontierPacks} from './frontier-ecology.js'
import {localPack} from './wildlife.js'
import {onFrontier} from './frontier.js'

// Campaign first, then the permanent survey indices. These are local
// commissions. They do not replace or reset a settlement's story errands.
const notices=[
  ['Supper for the post','Baskets for the night coach are still empty.','The torn mailbag','Someone has been tearing open the outgoing mail.'],
  ['The furnace shift','The foundry crew worked through supper again.','Broken bellows','The ironworks lost a whole cart of bellows overnight.'],
  ['A feast above the clouds','The choir hosts dinner for stranded pilgrims.','A stair in shadow','Pilgrims now travel the stairs in pairs.'],
  ['Lowbell remembers','Lantern Lane sets an extra plate for the missing.','Quiet the crossing','The last ferry turned back from the landing.'],
  ['A tide of silver','The reef divers need food before the tide turns.','Broken diving bells','Something cracked the bells in the salvage yard.'],
  ['Under glass','The thermal gardens feed all but the outermost shelters.','Frost at the hatch','The shelters need a clear route to the glasshouses.'],
  ['Before the siege','The field kitchen has one empty pot and a hundred bowls.','The relief column','Clear a lane for wagons trapped behind the lines.'],
  ['Foundry provisions','The vent crew has been underground for three days.','A cracked crucible','The ore lift is silent. Only the return bell rings.'],
  ['Prism Bay supper','Ice cut the village off from its last supply boat.','Across the glass','Surveyors saw something moving under the shelf.'],
  ['Lunch in the canopy','The bell keepers cannot climb down until dusk.','A discordant note','A low growl has joined the song of the grove.'],
  ['An orchard picnic','Pickers have brought plenty of fruit but no supper.','Terrace watch','Watch the ladders between the lower gardens.'],
  ['Sealed provisions','The filter crew eats inside the clean room.','A second shadow','Reflections keep moving after the patrol passes.'],
  ['A flying lunch','The quarry ships take their meals aloft.','Stone rain','Drillers abandoned their tools at the foot of the spires.'],
  ['A table for the lost','The search party wants a warm meal waiting for the missing pilots.','Voices in the wood','Follow the patrol into the hollow trunks.'],
  ['The salt cure','The salt works can preserve enough for the coming eclipse.','Sunblind patrol','The salt caravans have lost their guides in the glare.'],
  ['The river blockade','The grain boats stopped at the first barricade.','Between two flags','The rescue barges need a break in the crossfire.'],
  ['Lightkeeper supper','Tonight the lantern keepers will work until dawn.','Pilfered lights','Three wayfinders have lost their guiding lights.'],
  ['Saffron and scales','A medic is cooking for the wounded on both sides.','The white pennant','Hold the evacuation road while the stretchers pass.'],
  ['A meal below','The kitchens beneath the reef need fresh supplies.','A dark current','The flooded archives have lost their last escort.']
]
const key=s=>onFrontier(s)?'planet'+s.frontier:'realm'+s.r
const index=s=>onFrontier(s)?4+s.frontier:s.r
const ground=s=>onFrontier(s)?shoals.findIndex(o=>o.key===key(s)):s.r
const quota=(s,fish)=>fish?2+index(s)%2:3+index(s)%3
const count=n=>Number.isSafeInteger(n)&&n>0?n:0

function record(s){
  if(!s.fieldJobs||typeof s.fieldJobs!=='object'||Array.isArray(s.fieldJobs))s.fieldJobs={}
  const id=key(s)
  if(!s.fieldJobs[id]||typeof s.fieldJobs[id]!=='object'||Array.isArray(s.fieldJobs[id]))s.fieldJobs[id]={}
  return s.fieldJobs[id]
}

export function fieldAction(game,kind,value){
  fieldStudy(game,kind,value)
  const {s}=game,fish=kind==='catch'
  if(fish){
    if(Math.floor(value.id/4)!==ground(s))return
  }else if(kind==='defeat'){
    if(value.gone||value.incident||value.nightborn)return
    if(onFrontier(s)){
      if(!frontierPacks[s.frontier].some(e=>e.name===value.native?.name))return
    }else if(!value.native&&!(s.continent===false&&['slime','bat','demon','wraith'].includes(value.kind)))return
  }else return
  const state=record(s),field=fish?'caught':'kills',n=count(state[field])
  if(n>=quota(s,fish)||state[fish?'delivered':'reported'])return
  state[field]=n+1
}

// Quote and consume a specific delivery, starting with the least rare fish.
// The journal shows what will be spent before the player hands them over.
function delivery(s){
  const goods=[]
  let needed=quota(s,true)
  for(let rank=0;rank<4&&needed;rank++){
    const id=ground(s)*4+rank,n=Math.min(needed,count(s.fishing.held[id]))
    if(n)goods.push({id,n,name:fishGuide[id][0]})
    needed-=n
  }
  return {goods,needed}
}

export function fieldJobs(game){
  const {s,w,goals}=game,book=s.fieldJobs?.[key(s)]||{}
  const [fishTitle,fishStory,huntTitle,huntStory]=notices[index(s)]
  const fishLimit=quota(s,true),huntLimit=quota(s,false)
  const caught=Math.min(fishLimit,count(book.caught)),kills=Math.min(huntLimit,count(book.kills))
  const {goods,needed}=delivery(s)
  const fishDone=book.delivered===true,huntDone=book.reported===true
  const fishReady=caught===fishLimit&&!needed,huntReady=kills===huntLimit
  const species=fishGuide.slice(ground(s)*4,ground(s)*4+4).map(([name])=>name)
  const native=onFrontier(s)?frontierPacks[s.frontier]:localPack({r:s.r,inside:'cave'})
  const huntHint=s.continent===false&&!onFrontier(s)?'Hunt bats, slimes, demons or wraiths.':
    'Any local species counts. Look near the cave for '+native.map(e=>e.name).join(' or ')+'.'
  const at=([i,j])=>!s.inside&&s.i===i&&s.j===j
  const pay=(fish)=>fish?8+fishLimit*3:10+huntLimit*3
  const reward=fish=>[['coin',pay(fish)+' crowns'],['star',fish?'18 Fishing XP':'24 Hunting XP'],['book','12 Courier XP']]
  const status=(done,ready,progress)=>done?'Complete':ready?'Return':progress?'In progress':'Available'
  return [
    {id:'fish-'+key(s),title:fishTitle,type:'Fish delivery',art:'fish',picture:'letter',backdrop:'fishing',
      status:status(fishDone,fishReady,caught),done:fishDone,
      objective:fishDone?'The kitchen is stocked':fishReady?'Deliver to '+w.village:'Catch '+fishLimit+' fish · '+shoals[ground(s)].label,
      detail:fishDone?'The cooks have packed the last basket.':fishStory+' '+(onFrontier(s)?'Cast on this planet.':'Cast in the landing pools at 0, 0.')+
        ' Accepted fish include '+species.join(', ')+'. Return outdoors to '+w.village+' and open Field jobs.'+
        (fishReady?' Hand over '+goods.map(o=>o.n+' × '+o.name).join(', ')+'.':''),
      target:fishDone?null:fishReady?goals.village:[0,0],
      steps:[['Land local fish · '+caught+'/'+fishLimit,caught===fishLimit],
        ['Carry uncooked fish · '+(fishDone?fishLimit:fishLimit-needed)+'/'+fishLimit,fishDone||!needed],
        ['Deliver in '+w.village,fishDone]],
      rewards:reward(true),action:'Deliver fish',ready:fishReady&&at(goals.village),coin:pay(true)},
    {id:'hunt-'+key(s),title:huntTitle,type:'Local hunt',art:'sword',picture:'guardian',
      status:status(huntDone,huntReady,kills),done:huntDone,
      objective:huntDone?'Patrol complete':huntReady?'Report to '+w.town:'Defeat '+huntLimit+' local enemies',
      detail:huntDone?'The escort is back on the road.':huntStory+' '+huntHint+' Open Field jobs outdoors in '+w.town+' to report.',
      target:huntDone?null:huntReady?goals.city:goals.cave,
      steps:[['Defeat native enemies · '+kills+'/'+huntLimit,kills===huntLimit],['Report in '+w.town,huntDone]],
      rewards:reward(false),action:'Report hunt',ready:huntReady&&at(goals.city),coin:pay(false)}
  ]
}

export function finishFieldJob(game,id){
  const job=fieldJobs(game).find(o=>o.id===id)
  if(!job||job.done||!job.ready||!game.canRest())return false
  const {s}=game,fish=id.startsWith('fish-')
  if(fish)for(const {id,n} of delivery(s).goods)s.fishing.held[id]-=n
  record(s)[fish?'delivered':'reported']=true
  game.gain('coin',job.coin)
  game.train(fish?'fishing':'hunting',fish?18:24)
  game.xp(12)
  game.sound('level')
  game.emit('save')
  return true
}

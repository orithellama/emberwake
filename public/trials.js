// Starfall Trials. This simulation is shared by offline solo play and the
// Friends host. Players send one button and a turn number, never a score.
export const trialLayers=8
export const herbs=[
  ['Sunleaf','flower'],['Glowshroom','shroom'],['Frostaloe','frostaloe'],['Roseberry','roseberry']
]
export const counters=[
  ['Sword cut','Parry','shield'],['Flame wave','Roll','roll'],['Open core','Shoot','bow'],['Soul seal','Special','spark']
]
export const trialBosses=[
  ['Briar Maw','slime'],['Gale Fang','bat'],['The Unburied','wraith'],['Coal Prince','demon'],
  ['Blackspine','crawler'],['Thorn Knight','guardian'],['Cinder Halo','angel'],['The Ash Regent','guardian']
]
export const trialGuides=[
  {
    id:'forge',name:'Bellspark Forge',icon:'hammer',skill:'Crafting',
    description:'Temper a star-metal blade. Strike as the needle crosses the gold band.',
    steps:[
      'Watch the needle sweep across the anvil. Press Strike, Space or 1 while its tip is inside the gold band.',
      'Aim for the pale center to earn 50 extra points. The gold band moves after every blow, including misses.',
      'Wait for the return swing if you miss the first pass. A late hit is safer than a broken ward.'
    ],
    layers:'Land 3, 3, 4, 4, 5, 5, 6 and 6 hits in turn. The needle speeds up and the band narrows on each layer. Each layer allows 18 seconds.',
    rewards:'6 Crafting XP per layer cleared.'
  },
  {
    id:'brew',name:'The Midnight Still',icon:'potion',skill:'Herblore',
    description:'Study each recipe before the mist rolls in. Add its herbs in order from memory.',
    steps:[
      'Memorize the row from left to right. The digits under the herbs match keys 1–4.',
      'After the recipe fades, tap ingredients or press the keys in the same order. A plant can appear more than once.',
      'A wrong herb costs one ward. Retry that position. Correct ingredients stay visible.'
    ],
    layers:'The recipe grows from 3 to 10 herbs, one extra per layer. Study it for 3.2 to 5.3 seconds, then finish within 12 seconds.',
    rewards:'3 Herbalism XP and 3 Alchemy XP per layer cleared.'
  },
  {
    id:'vault',name:'Boss Rush',icon:'skull',skill:'Combat',
    description:'Read eight bosses and counter their attacks. Break a soul seal with your special.',
    steps:[
      'Read the tell above the boss. Tap a counter or press the matching number before the attack lands.',
      ...counters.map(([tell,move],i)=>tell+' → '+move+' ('+(i+1)+').'),
      'Three good counters charge your special. Use it on the next soul seal. A mistake costs a ward and the boss prepares another attack.',
      'Short hints on the first two layers teach the counters. Later layers only show the tell.'
    ],
    layers:'Defeat '+trialBosses.map(([name])=>name).join(', ')+'. Each player must land 4 to 11 counters in 30 seconds. The time per attack shrinks from 3.5 to 1.75 seconds.',
    rewards:'6 Defense XP per layer cleared. Arena bosses are echoes. They do not drop campaign gear or advance hunts.'
  }
]
export const trialRules=[
  'Open Starfall Trials from Menus. Choose a game, then Play solo. All three trials supply the equipment at level 1. There is no entry fee, item loss or damage to your character.',
  'For co-op, connect to the same Friends server through P and become friends. The leader selects Host party. Up to three friends open Join party, then Join. The leader selects Start together. All players in a crew must be friends.',
  'Each player has their own work to finish before the shared clock expires. Everyone must finish to move on. Each player brings three wards to a shared pool for the whole run. A mistake costs one ward.',
  'Clear eight layers for a perfect run. A timeout or losing the last ward ends the run early. Each cleared layer earns XP on the results screen. Retire to keep cleared layers. Closing an active party leaves your teammates and stops the run.',
  'A correct action earns 100 points plus 10 per consecutive success up to 50. Mistakes reset your streak. The team score adds up each player’s points divided by crew size, rounded down, plus 100 times the layer number and 10 per full second left on each cleared layer.',
  'Complete at least one layer to rank. Highscores keep your ten best solo runs with this voyage. Connected players also compete on the private server’s solo and party boards. Each pilot or crew keeps a single best result per game on that server. Replay from layer one with fresh patterns.'
]
export const trialById=id=>trialGuides.find(g=>g.id===id)
const roll=(n,random)=>Math.floor(random()*n)
const duration=mode=>mode==='vault'?30000:mode==='brew'?12000:18000
export const recipeDelay=layer=>3200+300*(layer-1)
export const attackTime=layer=>3500-250*(layer-1)
export const hitGoal=(mode,layer)=>mode==='forge'?3+Math.floor((layer-1)/2):mode==='brew'?layer+2:layer+3
export const needle=(run,now)=>1-Math.abs(1-(Math.max(0,now-run.open)/(1760-85*run.layer))%2)
export const bandWidth=layer=>.31-.018*layer
function nextTurn(run,p,now,random){
  p.turn++
  if(run.mode==='forge')p.center=.19+.62*random()
  if(run.mode==='vault'){
    p.tell=p.progress%4===3?3:roll(3,random)
    p.impact=now+attackTime(run.layer)
  }
  p.ready=now
}
function nextLayer(run,now,random){
  run.layer++
  run.goal=hitGoal(run.mode,run.layer)
  run.start=now+ (run.layer===1?1200:1900)
  run.open=run.start+(run.mode==='brew'?recipeDelay(run.layer):0)
  run.deadline=run.open+duration(run.mode)
  for(const p of run.players){
    p.progress=0
    if(run.mode==='brew')p.recipe=Array.from({length:run.goal},()=>roll(4,random))
    nextTurn(run,p,run.open,random)
  }
}
export function beginTrial(mode,count,now,random=Math.random){
  if(!trialById(mode)||!Number.isInteger(count)||count<1||count>4)throw Error('Invalid trial')
  const players=Array.from({length:count},()=>({turn:0,points:0,streak:0,progress:0}))
  const run={mode,players,score:0,bonus:0,layer:0,cleared:0,wards:count*3,result:''}
  nextLayer(run,now,random)
  return run
}
function miss(run,p,now,random){
  run.wards--
  p.streak=0
  p.last=-1
  p.at=now
  if(!run.wards)run.result='Wards broken'
  else nextTurn(run,p,now+(run.mode==='vault'?400:240),random)
}
export function tickTrial(run,now,random=Math.random){
  if(run.result)return
  if(now>=run.deadline){run.result='Time expired';return}
  if(run.mode!=='vault')return
  // Process missed attacks in order even when a client has stopped polling.
  for(;;){
    let first
    for(const p of run.players)if(p.progress<run.goal&&p.impact<=now&&(!first||first.impact>p.impact))first=p
    if(!first||run.result)return
    miss(run,first,first.impact,random)
  }
}
export function trialInput(run,index,turn,button,now,random=Math.random){
  tickTrial(run,now,random)
  const p=run.players[index]
  if(!p||run.result||turn!==p.turn||now<p.ready||p.progress===run.goal||
    !Number.isInteger(button)||button<0||button>(run.mode==='forge'?0:3))return false
  const forge=run.mode==='forge'
  const offset=forge?Math.abs(needle(run,now)-p.center)/bandWidth(run.layer):0
  const correct=forge?offset<=.5:run.mode==='brew'?button===p.recipe[p.progress]:button===p.tell
  if(!correct){miss(run,p,now,random);return true}
  p.progress++
  p.streak++
  p.last=100+10*Math.min(5,p.streak)+(forge&&offset<=.14?50:0)
  p.at=now
  p.points+=p.last
  if(run.players.every(player=>player.progress===run.goal)){
    run.cleared=run.layer
    run.bonus+=100*run.layer+10*Math.floor((run.deadline-now)/1000)
    if(run.layer===trialLayers)run.result='Trial mastered'
    else nextLayer(run,now,random)
  }else if(p.progress<run.goal)nextTurn(run,p,now+(run.mode==='vault'?400:run.mode==='brew'?100:240),random)
  run.score=run.bonus+Math.floor(run.players.reduce((n,q)=>n+q.points,0)/run.players.length)
  return true
}
export const rankTrials=(a,b)=>b.score-a.score||b.cleared-a.cleared

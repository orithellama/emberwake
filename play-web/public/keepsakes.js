// Permanent courier progress. A lost purse remains personal and follows the
// character through planet changes. Never copy a live world object into a save.
import {terrainBlock} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {marked} from './city-watch.js'
import {worlds} from './lore.js'
import {hash,areaName} from './world.js'

const stories=[
  ['The last toll','A bell ringer was paid to ring twice for the wounded and once for the dead. The dispatch says three died. The recording goes double, single, double.',
    'How many stretchers should we send for the living?',['One','Two','Three'],1,
    'Two deserters were carried out alive. Their families still light candles here. The captain has offered to buy back the register.',
    'Tell both families','Sell the register','The empty beds in Sporewick have quilts again.','The bells still toll for three.'],
  ['Coal for the cold','The foreman signed for eleven carts of coal. Three went to the smiths. The other carts left paired up, each pair bound for a different cellar.',
    'How many cellar keys are missing?',['Three','Five','Four'],2,
    'The foundry hid its winter reserve in private vaults. Sootbank is burning its roof beams for heat.',
    'Open the vaults','Blackmail the foreman','Sootbank has enough coal for the winter.','The foundry has paid for your silence.'],
  ['Weight of a name','A glider lifted only the lightest parcel. Red was heavier than white. Blue weighed less than white. Only the seal was found.',
    'Which seal was on board?',['Blue','White','Red'],0,
    'The glider carried a map of air currents. The mountain rescue crews need copies. A racer wants the only original.',
    'Copy the map','Back the racer','Rescue crews now fly through the pass.','The racer flies alone above the clouds.'],
  ['A light below','Three keepers lit their lamps in order. Fen lit hers after Orr. Pia saw both lamps burning before she lit her own.',
    'Who sent the second signal?',['Pia','Fen','Orr'],1,
    'Fen kept a beacon burning for the ferry to Last Watch. Its owner wants to move the lamp to his private pier.',
    'Keep the ferry lit','Move the lamp','Travellers can cross the dark again.','The pier shines all night. The ferry waits for dawn.']
]
const home=s=>Number.isInteger(s.frontier)?4+s.frontier:s.r
const spot=(s,p)=>p&&home(s)===p.world&&s.i===p.i&&s.j===p.j&&!s.inside
export function initKeepsakes(s){
  const old=s.keepsakes||{},p=old.purse
  const purse=p&&Number.isInteger(p.world)&&p.world>=0&&p.world<20&&[p.i,p.j].every(n=>Number.isInteger(n)&&Math.abs(n)<=1e7)&&
    Number.isSafeInteger(p.coin)&&p.coin>0&&p.coin<=1e9&&typeof p.place==='string'?
    {world:p.world,i:p.i,j:p.j,place:p.place.slice(0,80),coin:p.coin}:null
  s.keepsakes={purse,cases:stories.map((_,i)=>[1,2,3,4].includes(old.cases?.[i])?old.cases[i]:0)}
}
export function losePurse(game){
  const {s}=game,d=s.keepsakes
  if(s.level<5||!s.continent)return
  const lost=Math.min(250,Math.floor(s.bag.coin/10),1e9-(d.purse?.coin||0))
  if(lost<=0)return
  s.bag.coin-=lost
  d.purse={world:home(s),i:s.i,j:s.j,coin:lost+(d.purse?.coin||0),place:areaName(game.zone)}
  return lost
}
const fee=p=>Math.ceil(p.coin/5)
export function recoverPurse(game,bank=false){
  const {s}=game,d=s.keepsakes,p=d.purse
  if(!p||game.fallen||s.hp<=0)return false
  if(bank?s.inside!=='room-bank':!spot(s,p)||!game.zone.objects.some(o=>o.grave&&!o.gone&&Math.hypot(o.x-s.x,o.y-s.y)<36))return false
  const net=p.coin-(bank?fee(p):0)
  if(s.bag.coin+net>1e9)return false
  d.purse=null
  for(const o of game.zone.objects)if(o.grave)o.gone=true
  s.bag.coin+=net
  if(s.pin?.quest==='grave')s.pin=null
  game.emit('toast','Recovered '+net+' crowns'+(bank?' · '+fee(p)+' recovery fee':''))
  game.sound('loot');game.emit('save')
  return true
}

function leads(g){
  const [x,y]=g.goals.city
  return [[x+1,y-1],[x-1,y-1],g.goals.village]
}
export function sideJournal(g){
  const {s}=g,d=s.keepsakes,p=d.purse,rows=[]
  if(p)rows.push({id:'grave',title:'Lost purse',type:'Recovery',picture:'chest',art:'coin',
    objective:'Recover '+p.coin+' crowns',status:'Waiting',steps:[['Retrieve the purse or visit a bank',false]],rewards:[['coin',p.coin+' crowns before fees']],target:home(s)===p.world?[p.i,p.j]:null,
    detail:'Outside at '+p.place+' ('+p.i+', '+(-p.j)+'). Collect it at the grave for free or open this entry inside any bank and pay '+fee(p)+' crowns. A second loss moves the whole purse to the latest grave.'})
  if(Number.isInteger(s.frontier)||!s.continent)return rows
  const r=s.r,k=d.cases[r],t=stories[r],locations=leads(g)
  const stages=['Read the letter at the Abbey','Open the cipher at the Garrison','Search the hidden passage in '+worlds[r].village]
  rows.push({id:'case',title:t[0],type:'Investigation',picture:'letter',art:'mail',status:k>=3?'Solved':'Clue '+(k+1)+'/3',
    objective:stages[k]||t[k+5],target:locations[k],done:k>=3,
    detail:k===0?'A letter addressed to a dead courier has been nailed to an abbey post northeast of the capital.':k===1?t[1]:k===2?t[5]+' Follow the passage at the Garrison or travel to the village.':t[k+3]+' · '+t[k+5]+' The hidden passage now links the village and Garrison.',
    steps:stages.map((text,i)=>[text,i<k]),rewards:k===4?[['coin','150 crowns'],['coin','120 Thieving XP']]:k===3?[['heart','Village aid'],['crown','120 Diplomacy XP']]:[['coin','Choose who benefits']]})
  return rows
}
function marker(z,x,y,props){
  for(let n=0;n<120;n++){
    const u=n?hash(z.seed,81,n)%352-176:x,v=n?hash(z.seed,82,n)%258-129:y
    if(terrainBlock(z,u,v)||occupiedBase(z,u,v)||terrainBlock(z,u,v+17)||occupiedBase(z,u,v+17))continue
    z.objects.push({x:u,y:v,kind:'sign',v:0,id:z.key+'@'+(props.grave?'grave':'case'),...props})
    return
  }
}
export function siteMarkers(g){
  const {s,zone:z}=g,k=s.keepsakes.cases[s.r]
  // Refresh cached regions after a choice or second death, preserving
  // all other object identities and their original order.
  for(let i=z.objects.length-1;i>=0;i--)if(z.objects[i].grave||z.objects[i].clue||z.objects[i].tunnel)z.objects.splice(i,1)
  if(s.inside||!s.continent)return
  if(spot(s,s.keepsakes.purse))marker(z,37,34,{grave:true,prompt:'Recover lost purse'})
  if(Number.isInteger(s.frontier))return
  const routes=leads(g)
  if(k>=2){
    const end=routes.findIndex(([i,j])=>i===s.i&&j===s.j)
    if(end===1||end===2&&k>=3)marker(z,-45,31,{tunnel:true,prompt:'Hidden passage to '+(end===1?worlds[s.r].village:'the Garrison')})
  }
  if(k>=3)return
  const [x,y]=routes[k]
  if(x===s.i&&y===s.j)marker(z,-45,31,{clue:true,prompt:['Read sealed letter','Solve cipher','Enter hidden passage'][k]})
}
export function takePassage(g,o){
  const {s,zone:z}=g
  if(s.inside||s.flight||s.inOrbit||Number.isInteger(s.frontier)||s.keepsakes.cases[s.r]<2||
     !o.tunnel||o.gone||!z.objects.includes(o)||Math.hypot(o.x-s.x,o.y-s.y)>=36)return false
  const routes=leads(g),end=routes.findIndex(([i,j])=>i===s.i&&j===s.j)
  if(end!==1&&end!==2)return false
  if(marked(s)||g.cd>0||z.alarm||!g.canRest()){
    g.emit('toast','The passage is watched. Lose your pursuers first.')
    return false
  }
  const [i,j]=routes[end===1?2:1]
  g.jump(i,j)
  const exit=g.zone.objects.find(m=>m.tunnel||m.clue)
  if(exit)Object.assign(s,{x:exit.x,y:exit.y+17})
  g.sound('warp');g.emit('save')
  return true
}
export function caseAction(g,o){
  const {s,zone:z}=g,r=s.r,d=s.keepsakes,k=d.cases[r],t=stories[r]
  const current=()=>s.r===r&&z===g.zone&&z.objects.includes(o)&&!o.gone&&o.clue&&d.cases[r]===k&&s.hp>0&&Math.hypot(o.x-s.x,o.y-s.y)<36
  if(k>=3||!current())return
  function advance(next){
    if(!current())return
    d.cases[r]=next;o.gone=true
    if(next>=2)siteMarkers(g)
    if(next===3){
      const site=s.realms[r].sites[1]
      site.health=Math.min(100,site.health+20)
      site.stock.wood=Math.min(96,site.stock.wood+10)
      g.train('diplomacy',120)
    }
    if(next===4){g.gain('coin',150);g.train('thieving',120)}
    const entry=sideJournal(g).find(e=>e.id==='case')
    if(entry.target){
      const [i,j]=entry.target
      s.pin={r,i,j,quest:'case',title:t[0]}
    }else if(s.pin?.quest==='case')s.pin=null
    g.sound('level');g.emit('save')
    g.dialog(t[0],entry.objective+'\n\n'+(next<3?entry.detail:next===3?'Village aid · +120 Diplomacy XP':'150 crowns · +120 Thieving XP'))
  }
  if(!k)return g.dialog(t[0],t[1],[['Track the cipher',()=>advance(1)]])
  if(k===1)return g.dialog(t[0],t[1]+'\n\n'+t[2],t[3].map((label,i)=>[label,()=>i===t[4]?advance(2):g.dialog(t[0],'The lock clicks shut. Read the letter again.')]))
  g.dialog(t[0],t[5]+'\n\nYour choice is permanent.',[[t[6]+' · Aid',()=>advance(3)],[t[7]+' · 150 crowns',()=>advance(4)],['Leave',()=>{}]])
}

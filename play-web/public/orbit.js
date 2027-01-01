import {driveLock} from './kingdoms.js'
import {localVoice} from './cultures.js'
import {intrigue} from './crown.js'
import {surveys} from './starfields.js'
import {earnMoney} from './currency.js'
export const gravity=[1,1.45,.62,.82]
export const gravityAt=s=>s.inside==='moon'?.22:s.inside==='cabin'||s.inside?.startsWith('room-')?1:surveys[s.frontier]?.gravity??gravity[s.r]
export const dodgeTime=g=>.16/Math.sqrt(g)
export const walkingSpeed=g=>77*(1/g)**.125
export const stations=[
  ['helm','Galaxy helm',0,-83],['upgrades','Engineering',-143,-45],
  ['money','Exchange',143,-45],['bunk','Rest & respawn',-145,65],
  ['inventory','Cargo hold',145,65],['exit','Disembark',0,110]
]
export function orbitLayout(kind,r,add){
  if(kind==='cabin'){
    for(const [station,prompt,x,y] of stations)add('console',x,y,0,{station,prompt,exit:station==='exit'})
    return
  }
  add('shuttle',0,134,r,{station:'return',prompt:'Return to the capital',exit:true})
  add('lunar',-61,7,r,{role:'lunar',prompt:'Talk to Oona'})
  add('relay',117,-52,r,{role:'relay',prompt:'Signal relay'})
  add('relay',-138,-73,1,{station:'extract',prompt:'Distill Dark Matter'})
  add('shrine',88,66,2,{station:'money',prompt:'Lunar exchange'})
  for(const [x,y,v] of [[-226,-74,0],[-60,-129,1],[58,-129,2],[218,-102,3],[-211,119,1],[216,140,0]]){
    add('spire',x,y,v,{station:'tower',prompt:'Read the skyline'})
  }
  for(const [x,y] of [[-174,53],[-107,99],[140,127],[173,41]]){
    add('ore',x,y,2)
  }
  // Two lunar lattice logs outside the oxygen gardens. Append them after
  // existing objects to preserve saved chest and station IDs.
  add('chest',-198,-146)
  add('chest',190,-153)
  add('guard',45,93,3,{station:'watch',prompt:'Orbital patrol'})
  add('lunar',-127,64,2,{station:'broker',prompt:'Curio merchant'})
  add('lunar',78,-110,1,{station:'navigator',prompt:'Dockmaster'})
  add('log',-100,-128,2)
  add('log',165,-109,2)
}

export function palace(z,add){
  for(const o of z.objects){
    if(o.resident&&Math.abs(o.x-59)<20&&Math.abs(o.y+104)<20)o.x=o.homeX=92
    if(o.kind==='angel'){o.x=126;o.y=11}
  }
  add('palace',0,-149,z.r,{role:'king',prompt:'Audience with the king'})
  add('king',0,-113,z.r,{role:'king',prompt:'Speak to King Orren'})
  add('guard',59,-104,z.r,{role:'guard',prompt:'Speak to Captain Ives'})
  // The western archive clears both palace turrets and the inn roof.
  // Extend the paved terrace to its front door without moving the flags.
  const archive=add('relay',-106,-146,z.r,{role:'archive',prompt:'Royal archive'})
  const landing=archive.y+21
  z.roads.push([archive.x,landing,-22,landing,24],[archive.x,landing,archive.x,archive.y,24])
  add('shuttle',189,39,z.r,{station:'moon',prompt:'Shuttle to Vesper'})
}

export function operate(game,o){
  const s=game.s
  // Orren travels with the Black Post. The host court still fields its
  // own officials and can introduce you to the visiting delegation.
  if(s.r&&o.citizen&&(o.role==='king'||o.role==='guard')){
    const guest=o.role==='king'?'King Orren':'Captain Ives'
    return localVoice(game,o,guest+' is with the Black Post delegation. I can show you in.',[
      ['Meet '+guest,()=>intrigue(game,o.role)]
    ])
  }
  if(o.role)return intrigue(game,o.role)
  switch(o.station){
    case 'helm':return game.emit('panel','ship')
    case 'inventory':case 'upgrades':case 'money':return game.emit('panel',o.station)
    case 'broker':return game.emit('panel','trade')
    case 'exit':case 'return':return game.leaveRoom()
    case 'moon':
      if(Number.isInteger(s.frontier))return game.emit('panel','survey')
      if(!s.gear.warp||driveLock(s))return game.emit('panel','departure')
      game.sound('warp')
      game.jump(s.i,s.j,0,85,'moon')
      return
    case 'bunk':
      if(!s.revival)s.respawn={i:s.i,j:s.j,r:s.r,inside:'cabin',x:-124,y:58}
      s.hp=game.max;s.minutes+=240
      game.sound('heal');game.emit('save')
      return game.dialog('Crew quarters',s.revival?'Rested four hours. Respawn at '+s.revival.name:'You sleep for four hours. Your ship is now your respawn point on this planet.')
    case 'extract':{
      const day=Math.floor(s.minutes/1440)
      if(game.p.extracted===day)return game.dialog('Vacuum still','The vial is empty. Return tomorrow for another sample.')
      game.p.extracted=day
      const gain=earnMoney(game,'moon')
      game.sound('loot');game.emit('save')
      return game.dialog('Vacuum still',gain+'\nThe glass hums. For a moment every shadow in the city points up.')
    }
    case 'watch':return game.dialog(o.citizen?.name||'Flight marshal','The king pays us in crowns. The relay buys our silence with Dark Matter. West of the plaza, the still yields a fresh vial every morning.',undefined,{speaker:{name:o.citizen?.name||'Flight marshal',role:o.station,citizen:o.citizen}})
    case 'navigator':return game.dialog(o.citizen?.name||'Dockmaster','Travel light. Gravity here is 0.22 g. Take a long roll across the plaza to reach the south shuttle.',undefined,{speaker:{name:o.citizen?.name||'Dockmaster',role:o.station,citizen:o.citizen}})
    case 'tower':return game.dialog('Vesper skyline','Behind the glass, a thousand families watch the same silent transmission from the capital. Someone has cut a word out of every sentence.')
  }
}

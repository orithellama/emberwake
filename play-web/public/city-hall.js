import {landmark} from './wilds.js'
import {areaName,areaAt,zoneKey} from './world.js'
import {charterCity,charter} from './city-charters.js'
import {capitalRuler,cityOrder,culture} from './cultures.js'
import {realm,nearestSite} from './realms.js'
import {transfer,describe,amount} from './professions.js'
import {fitsPack,packFull} from './pack.js'

export const hasCouncil=z=>charterCity(z)||['city','village','haven','borough','hamlet'].includes(z.type)
const day=s=>Math.floor(s.minutes/1440)

// The surrounding province supplies its smaller charter cities. Losing a
// border seat changes tolls and relief requests throughout its territory.
export function cityInfo(s,z){
  if(!hasCouncil(z))return
  const a=s.realms[z.r],p=nearestSite(s,z.r,z.i,z.j)
  const id=z.i+','+z.j,local=p.i===z.i&&p.j===z.j
  const record=a.councils[id]||{favor:0,aid:-1,bought:-1}
  const info=charter(z,local?p.name:areaName(z),culture(z))
  const occupied=p.v.rule==='rival',ruined=local&&!p.health
  const duty=Math.max(0,info.tax+(occupied?12:a.war?5:0)-record.favor)
  const need=p.v.food<26?'rations':p.health<75?'wood':a.war?'ore':['flower','ore','wood','shroom'][(day(s)+z.seed)%4]
  const shortage=p.v.food<26||p.health<75||a.war
  const state=ruined?'Ruins':p.v.mode?'Under attack':occupied?'Occupied':shortage?'Shortage':'Open'
  const ruler=occupied?a.rival:p.v.rule==='crown'?'Your crown':z.type==='city'?capitalRuler(z):info.ruler
  const cost=Math.ceil(info.price*(100+duty)/100)
  return {...info,...cityOrder(z),ruler,id,p,record,state,duty,need,cost,shortage,ruined,occupied,
    request:{[need]:need==='ore'?2:3},relieved:record.aid===day(s),sold:record.bought===day(s)}
}
export function councilAction(game,action){
  const {s,zone:z}=game
  if(!s.continent||s.inside||!hasCouncil(z)||z.i!==s.i||z.j!==s.j||z.r!==s.r)return false
  const a=realm(s),c=cityInfo(s,z),{p,record}=c
  if(z.alarm||c.ruined)return false
  const reject=msg=>{game.emit('toast',msg);return false}
  if(action==='aid'){
    if(c.relieved)return false
    if(!transfer(s,c.request))return reject('Bring '+describe(c.request))
    record.aid=day(s)
    record.favor=Math.min(20,record.favor+(c.shortage?3:2))
    a.rep=Math.min(100,a.rep+1)
    if(c.need==='rations')p.v.food=Math.min(80,p.v.food+18)
    else p.stock[c.need]=Math.min(96,p.stock[c.need]+c.request[c.need])
    if(p.health)p.health=Math.min(100,p.health+4)
    game.train('diplomacy',14)
    game.emit('toast',p.name+' received your supplies · Local favor '+record.favor)
  }else if(action==='order'){
    if(c.sold)return false
    if(!fitsPack(s,c.goods)||Object.entries(c.goods).some(([id,n])=>amount(s,id)+n>1e9))return reject(packFull)
    if(!transfer(s,{coin:c.cost},c.goods))return reject('Need '+c.cost+' crowns')
    record.bought=day(s)
    game.emit('toast',c.shop+' · '+describe(c.goods))
  }else return false
  a.councils[c.id]=record
  game.sound('loot')
  game.emit('save')
  return true
}

const leads={meadow:'fair',rainforest:'sanctuary',forest:'watchpost',desert:'oasis',tundra:'graveyard',
  wetlands:'shipwreck',coast:'shipwreck',badlands:'caravan',highlands:'watchpost',elfwood:'sanctuary',
  obsidian:'observatory',sulfur:'caravan'}

// A local favor unlocks directions to a real unsolved encounter. Marking
// the route never stamps a discovery, opens fog or lights a waystone.
export function cityLead(s,z){
  if(!cityInfo(s,z)?.record.favor)return
  let best
  for(let i=z.i-10;i<=z.i+10;i++)for(let j=z.j-10;j<=z.j+10;j++){
    const distance=(i-z.i)**2+(j-z.j)**2
    if(!distance||distance>100||best&&distance>=best.score)continue
    const kind=areaAt(s.seed,z.r,i,j,true,s.frontier)
    const key=zoneKey(z.r,i,j),id=key+'#0'
    if(s.discoveries?.[id])continue
    const place=landmark(s,kind,id)
    if(!place)continue
    const score=distance+(leads[z.biome]===kind?0:36)+(s.seen[key]?50:0)
    if(!best||best.score>score)best={r:z.r,i,j,name:place.name,kind,score}
  }
  return best
}
export function councilDialog(game,speaker,back){
  const z=game.zone
  function show(){
    if(z!==game.zone)return
    const c=cityInfo(game.s,z),buttons=[]
    const act=id=>()=>{if(z===game.zone&&councilAction(game,id))show()}
    const order=c.sold?'Sold out until midnight':describe(c.goods)+' · '+c.cost+' crowns'
    const relief=c.relieved?'Supplied until midnight':describe(c.request)+' for '+c.p.name+' · +'+(c.shortage?3:2)+' favor'
    if(!c.sold)buttons.push(['Buy · '+c.cost+' crowns',act('order')])
    if(!c.relieved)buttons.push(['Send supplies',act('aid')])
    const lead=cityLead(game.s,z)
    if(lead)buttons.push(['Local secret',()=>{
      game.dialog(lead.name,'The guard marks the '+lead.kind+' at '+lead.i+', '+(-lead.j)+'. Follow the mint arrow and solve the encounter for a fieldbook stamp.',[
        ['Pin on map',()=>{
          if(z!==game.zone)return
          if(game.s.pin?.fish!==undefined)game.s.fishing.track=null
          game.s.pin={r:lead.r,i:lead.i,j:lead.j,title:lead.name}
          game.emit('save')
          game.emit('toast',lead.name+' · Follow the mint arrow')
        }],['Back',show]
      ],{speaker})
    }])
    buttons.push(['Back',back],['Leave',()=>{}])
    game.dialog(c.name+' · '+c.role,
      c.ruler+' · '+c.state+' · '+c.duty+'% tax · Favor '+c.record.favor+'/20\n'+c.law+
      '\n\n'+c.shop+'\n'+order+'\n\n'+(c.shortage?'Relief':'Daily request')+' · '+relief+
      '\nFavor reduces taxes and reveals local secrets. Map → Places → Routes.',buttons,{speaker})
  }
  show()
}

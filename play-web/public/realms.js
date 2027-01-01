import {timberValue} from './harvest-levels.js'
import {borderSeats,layout,hash,monsters,solid,distance} from './world.js'
import {worlds} from './lore.js'
import {onFrontier,planetStory} from './frontier.js'
import {transfer,afford,rank,points,describe} from './professions.js'
import {terrainBlock,landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {fitsPack,packFull} from './pack.js'
import {payShop,purseBalance,shortPurse} from './shop-purse.js'
import {shipment,roadShipment,liveShipment,driveCoach} from './caravan.js'
import {civicState,civicOrders,civicOrder,civicPayroll,warFront,siegeTick,outposts,roadOpen,syncWatch} from './provinces.js'
import {jobs,workShift,defense,hireLimit} from './household.js'
import {raw,rawId,localIngredient,localYield,ingredientPlan} from './harvests.js'
import {charterLevel,construction,governments,recognitionIssue,registerLand,repairDistrict} from './charters.js'

export const goods={wood:4,ore:9,crystal:16,flower:5,shroom:4,potion:14,manaPotion:20}
const stockLimit=96,bagLimit=1e9
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const val=(v,alt=0,max=1e6,min=0)=>Number.isSafeInteger(v)?clamp(v,min,max):alt
const resources=Object.keys(goods)
const day=s=>Math.floor(s.minutes/1440)
export const season=s=>Math.floor(s.minutes/720)
import {villageState,villageTick,syncRaid,industry} from './villages.js'
import {culture,dressCitizens} from './cultures.js'
import {fair,termLength} from './calendar.js'
export const incidents=[
  ['Meteor fall','ore','Excavate a fallen star for ore and aether before the collectors arrive.'],
  ['The empty throne','king','A blade struck the regent. Rescue the witness and end the succession war.'],
  ['Rift breach','portal','Defeat the creatures spilling from the breach and seal the portal.'],
  ['Pirate blockade','ship','Smash the raiders guarding their transmitter. The blockade interrupts deliveries and orbital travel.'],
  ['Buried court','shrine','Wake a city under the valley by following the three tones on its bell.'],
  ['Black sun bazaar','market','A traveling broker opens a hidden stall during the eclipse. Rare goods change hands here.'],
  ['The Orchard Reaver','guardian','Intercept the wandering titan before it reaches the next settlement.'],
]
export const stages=['Camp','Homestead','Village','Town','City','Kingdom','Civilization']
export const works=[
  {id:'farm',name:'Cropland',art:'flower',cost:{wood:3,flower:1},requires:1,detail:'Plant crops and raise livestock.'},
  {id:'barn',name:'Cattle barn',art:'house',cost:{wood:6,ore:2},requires:1,detail:'Raise cattle for hides and rations. Requires cropland.'},
  {id:'infirmary',name:'Infirmary',art:'potion',cost:{wood:10,ore:3,flower:6,coin:40},requires:1,detail:'Automatically treat fever with 2 flowers from local stores.'},
  {id:'depot',name:'Caravan depot',art:'bag',cost:{planks:3,coin:14},requires:2,detail:'Start trade routes and ship timber.'},
  {id:'barracks',name:'Barracks',art:'sword',cost:{ore:6,coin:18},requires:2,detail:'Recruit guards to defend the settlement.'},
  {id:'wall',name:'City walls',art:'shield',cost:{wood:8,ore:4},requires:1,detail:'Raise defense by 12 and unlock the citadel.'},
  {id:'keep',name:'Citadel',art:'relic',cost:{parts:5,coin:60,ore:8},requires:4,detail:'Recruit armies and petition for independence.'},
  {id:'port',name:'Spaceport',art:'warp',cost:{parts:8,crystal:6,coin:90},requires:5,detail:'Build fleet ships and provision orbital expeditions.'},
]
const tier=(s,r,d)=>{
  const plots=s.estates?.[r]?.plots?.length||0
  // Keep the existing project requirements (Village = 2, City = 4).
  // A hamlet has homestead privileges plus a market and inns.
  return !plots?0:d.port&&d.fleet?6:Math.max(1,charterLevel(s,r)-1)
}
function settlementSites(seed,r,w,court){
  const g=layout(seed,r,true)
  const list=[[...g.city,w.town],[...g.village,w.village],[0,-1,['Rosegate','Ashgate','Frostgate','Dusk Gate'][r]]]
  for(const {i,j,name} of borderSeats(seed,r,court.id>3?court.id-4:undefined))list.push([i,j,name])
  if(court.id>3){
    const [first,...others]=court.houses
    for(let k=2;k<list.length;k++)list[k][2]=(others[k-2]||first)+' '+['Gate','Ford','Reach','Rise','Vale'][k-2]
  }
  return list
}
function domain(raw,beat){
  const d={
    sheared:val(raw?.sheared,-1,1e9,-1),workers:val(raw?.workers,0,20),guard:val(raw?.guard,0,30),army:val(raw?.army,0,40),
    civic:civicState(raw?.civic,beat),tax:val(raw?.tax,10,30),treasury:val(raw?.treasury),crop:val(raw?.crop,0,1e10),
    cattle:val(raw?.cattle,0,10),morale:val(raw?.morale,72,100),fleet:val(raw?.fleet,0,12),
    routes:Array.isArray(raw?.routes)?[...new Set(raw.routes.filter(v=>Number.isInteger(v)&&v>=0&&v<7))]:[],
    storage:Object.fromEntries(resources.map(k=>[k,val(raw?.storage?.[k])])),
    stock:val(raw?.stock,0,200),losses:val(raw?.losses)
  }
  if(Number.isInteger(raw?.charter))d.charter=val(raw.charter,0,6)
  d.government=typeof raw?.government==='string'&&Object.hasOwn(governments,raw.government)?raw.government:''
  d.recognized=raw?.recognized===true
  d.exports=val(raw?.exports)
  d.jobs=Array.from({length:d.workers},(_,i)=>{
    const id=raw?.jobs?.[i]
    return typeof id==='string'&&Object.hasOwn(jobs,id)?id:'miner'
  })
  d.pantry=val(raw?.pantry,0,60)
  for(const w of works)d[w.id]=raw?.[w.id]===true
  return d
}
export function initRealms(s){
  // Sleep, instant travel and menus move the calendar, never the payday clock.
  if(!Number.isFinite(s.workMinutes)||s.workMinutes<0)s.workMinutes=s.minutes
  const saved=s.realms,beat=Math.floor(s.minutes/180)
  s.realms=worlds.map((base,r)=>{
    const local=onFrontier(s)&&s.r===r,w=local?planetStory(s):base
    const court=culture(local?s:{r})
    const a=saved?.[r]
    const sites=settlementSites(s.seed,r,w,court).map(([i,j,name],k)=>{
      const p=a?.sites?.[k],focus=['potion','ore','wood','crystal','flower','shroom','ore'][k]
      return {i,j,name,focus,v:villageState(p?.v,k,court.id,beat),pop:val(p?.pop,k===0?480:k<3?220:115,850),health:val(p?.health,90,100),
        repairedUntil:clamp(Number.isFinite(p?.repairedUntil)?p.repairedUntil:0,0,s.workMinutes+1440),
        stock:Object.fromEntries(resources.map(id=>[id,val(p?.stock?.[id],id===focus?42:19+hash(s.seed,r,k,id.length)%8,stockLimit)]))}
    })
    const memory={}
    for(const [id,p] of Object.entries(a?.memory||{}).slice(-180)){
      if(!/^\d+$/.test(id))continue
      memory[id]={trust:val(p?.trust,0,8,-8),last:val(p?.last,-1,1e9,-1),act:val(p?.act,0,5),hired:p?.hired===true}
    }
    const news=Array.isArray(a?.news)?a.news.slice(0,20).filter(v=>Number.isSafeInteger(v?.at)&&typeof v.line==='string').map(v=>({at:v.at,line:v.line.slice(0,160)})):[]
    const term=Math.floor(s.minutes/termLength)
    // Only city halls the courier has dealt with need a save record.
    const councils={}
    for(const [id,p] of Object.entries(a?.councils||{})){
      if(!/^-?\d{1,8},-?\d{1,8}$/.test(id))continue
      councils[id]={favor:val(p?.favor,0,20),aid:val(p?.aid,-1,day(s),-1),bought:val(p?.bought,-1,day(s),-1)}
    }
    const realm={sites,news,memory,councils,d:domain(a?.d,beat),name:court.kingdom,rival:court.rival,
      fairChoice:['watch','feast'].includes(a?.fairChoice)?a.fairChoice:'',
      fairTerm:val(a?.fairTerm,-1,term,-1),crateTerm:val(a?.crateTerm,-1,term,-1),
      fairUntil:clamp(Number.isFinite(a?.fairUntil)?a.fairUntil:0,0,s.minutes+termLength),
      rep:val(a?.rep,0,100,-100),war:!!a?.war,pact:val(a?.pact,0,1e9),balance:val(a?.balance,0,80,-80),
      beat:val(a?.beat,beat,beat,Math.max(0,beat-112)),last:val(a?.last,-1,1e9,-1),
      helped:val(a?.helped),reign:val(a?.reign),taken:val(a?.taken),cleared:val(a?.cleared,0,7),
      tone:val(a?.tone,0,2),arrival:val(a?.arrival,-1,1e9,-1)}
    let availableGuards=realm.d.guard
    for(const {v} of sites){
      if(v.patrol){
        if(availableGuards)availableGuards--
        else v.patrol=false
      }
      if(v.rule==='crown'&&!(realm.d.charter>=6))v.rule='realm'
    }
    if(!news.length){
      const planet=local?s:{r},ore=raw[rawId(planet,'ore')]?.name||'Star ore'
      announce(realm,beat,w.village+' miners are selling '+ore+'. '+w.town+' needs supplies for '+industry(planet)[0].toLowerCase()+'.')
    }
    return realm
  })
  for(const r of s.realms.keys())registerLand(s,r)
}
export function announce(a,beat,line){
  a.news.unshift({at:beat*180,line})
  if(a.news.length>20)a.news.length=20
}
export const realm=s=>s.realms[s.r]
export function nearestSite(s,r=s.r,i=s.i,j=s.j){
  const a=s.realms[r]
  let best=Infinity,site
  for(const p of a.sites){
    const dist=(i-p.i)**2+(j-p.j)**2
    if(dist<best){site=p;best=dist}
  }
  return site
}
function incidentAt(s,r,n){
  const a=s.realms[r],kind=(n+2*r)%incidents.length
  const p=a.sites[3+hash(s.seed,r,n)%Math.max(1,a.sites.length-3)]||a.sites[1]
  const [name,art,desc]=incidents[kind]
  const [i,j]=kind===0?[1,0]:kind===1?layout(s.seed,r,true).city:kind===2?[0,1]:kind===3?[1,-1]:kind===4?[-1,0]:kind===5?layout(s.seed,r,true).village:[p.i,p.j]
  return {kind,name,art,desc,i,j,n,threat:p,count:kind===2||kind===3?3:kind===6?1:0,ends:(n+1)*720,done:a.last===n}
}
export const incident=s=>incidentAt(s,s.r,season(s))
export const incidentHP=(kind,r)=>kind===6?201+15*r:40+16*r
export const incidentPrize=kind=>[{ore:5,crystal:3},{coin:55},{crystal:6},{coin:70,parts:3},{coin:48,chart:2},{rune:1,essence:3},{coin:90,ore:6}][kind]
const protection=(s,d)=>defense(s,d)+(d.government==='marshal'?12:0)
export function domainInfo(s){
  const a=realm(s),d=a.d,e=incident(s)
  return {tier:tier(s,s.r,d),spaceport:d.port,fleet:d.fleet,blockade:e.kind===3&&!e.done,
    defense:protection(s,d)-3*outposts(a)}
}
function advanceRealm(s,r,a,beat){
  const d=a.d,n=Math.floor(beat/4),event=incidentAt(s,r,n)
  if(beat%4===0){
    const old=incidentAt(s,r,n-1)
    if(!old.done){
      if(old.kind===6){
        old.threat.health=0
        announce(a,beat,'The Reaver razed '+old.threat.name+'. Survivors need rebuilding supplies.')
      }
      if(old.kind===2){
        const mine=a.sites[1]
        mine.health=Math.max(15,mine.health-42);mine.stock.ore=1
        announce(a,beat,'The rift cut off the mines. Ore is scarce in '+mine.name+'.')
      }
      if(old.kind===1)a.reign++
    }
    a.tone=a.cleared=0
    if(event.kind===1){
      a.war=true;a.pact=0;a.balance=-16
      announce(a,beat,'The regent has fallen. '+a.rival+' contested the throne. War has begun.')
    }
    announce(a,beat,event.name+' reported near '+event.i+', '+(-event.j)+'.')
  }
  const blockade=event.kind===3&&!event.done
  const roll=hash(s.seed,r,beat,226)
  if(a.war){
    a.balance=clamp(a.balance+(roll%15)-8+Math.floor(d.army/3),-80,80)
    if(Math.abs(a.balance)>=42||beat%14===0&&roll%3===0){
      warFront(a,beat,roll,a.balance>=0,announce)
      announce(a,beat,(a.balance>=0?a.name:a.rival)+' won the border war. A truce has been signed.')
      d.treasury=clamp(d.treasury+(a.balance>=0?35:-25),0,1e6)
      a.war=false;a.pact=beat+5;a.balance=0
    }else if(beat%4===0&&Math.abs(a.balance)>=12)warFront(a,beat,roll,a.balance>0,announce)
  }else if(a.pact<=beat&&roll%33===0){
    a.war=true
    announce(a,beat,a.rival+' declared war over a customs dispute.')
  }
  for(let k=0;k<a.sites.length;k++){
    const p=a.sites[k],local=hash(s.seed,r,k,beat,33)
    const attack=(a.war&&local%4===0)||local%31===0
    const prev=p.health
    villageTick(p,a,k,beat,local,blockade,announce)
    const pledge=p.health&&p.v.rule!=='rival'&&beat*180<a.fairUntil?a.fairChoice:''
    if(pledge==='feast')p.v.food=Math.min(80,p.v.food+3)
    const damage=Math.max(0,22-3*p.v.wall-(p.v.patrol?12:0)-(pledge==='watch'?10:0))
    if(p.health||k<3)p.health=clamp(p.health+(attack?-damage:2),k<3?15:0,100)
    if(prev>0&&!p.health)announce(a,beat,p.name+' fell to raiders. Its market is closed.')
    p.pop=clamp(p.pop+(!p.v.food||p.v.rule==='rival'?-3:p.health>75?2:p.health>=45?0:-4),p.health?20:0,k?320:850)
    for(const id of resources){
      const produced=p.health>0?Math.floor((id===p.focus?8:3)*p.health/90):0
      const demand=1+hash(local,id.charCodeAt(0),id.length)%4+(a.war&&['ore','potion'].includes(id)?1:0)
      p.stock[id]=clamp(p.stock[id]+produced-demand,0,stockLimit)
    }
  }
  if(!blockade){
    // The same cargo that moves along the road leaves the source market.
    const from=a.sites[beat%a.sites.length],to=a.sites[(beat+1)%a.sites.length],key=from.focus
    if(from.health&&to.health){
      const qty=Math.min(9,from.stock[key],stockLimit-to.stock[key])
      from.stock[key]-=qty;to.stock[key]+=qty
    }
  }
  if(!s.estates?.[r]||s.estates[r].pending)return
  siegeTick(s,r,a,beat,roll,protection(s,d)-3*outposts(a),announce)
  d.morale=clamp(d.morale+(d.tax<=10?3:d.tax>20?-5:0),0,100)
}
// At most one payroll crossing in a simulation frame. Inventory deliveries
// and shipping costs advance on the same clock, including while piloting.
export function workTick(s,dt){
  if(!Number.isFinite(s.workMinutes)||!s.realms)return
  const before=Math.floor(s.workMinutes/180)
  s.workMinutes+=dt*2
  const beat=Math.floor(s.workMinutes/180)
  if(beat<=before)return
  for(const [r,a] of s.realms.entries())if(s.estates?.[r]&&!s.estates[r].pending)payroll(s,r,a,beat)
}
function payroll(s,r,a,beat){
  const d=a.d,event=incidentAt(s,r,season(s)),blockade=event.kind===3&&!event.done
  const earn=Math.floor((s.estates[r].plots.length+d.workers)*d.tax*d.morale/5000)
  let trade=0
  if(!blockade&&d.depot){
    for(const k of d.routes){
      const dest=a.sites[k]
      if(!dest?.health||!d.stock||dest.v.rule==='rival'||dest.v.mode)continue
      const price=Math.ceil(3+8/(1+dest.stock.wood/8))
      d.stock--;dest.stock.wood=Math.min(stockLimit,dest.stock.wood+1);trade+=price
      if(dest.v.road)trade+=2
      if(dest.v.agreement){
        trade+=3
        if(dest.v.food>=8&&d.pantry<=58){dest.v.food-=2;d.pantry+=2}
      }
      d.exports=Math.min(1e6,d.exports+1)
    }
  }
  if(d.cattle&&beat%2===0&&d.storage.shroom<30&&d.storage.flower<35){
    d.storage.shroom=Math.min(40,d.storage.shroom+d.cattle)
    d.storage.flower=Math.min(40,d.storage.flower+Math.ceil(d.cattle/2))
  }
  if(d.government==='guild')trade=Math.floor(trade*1.5)
  if(d.government==='assembly'&&d.workers)d.pantry=Math.min(60,d.pantry+2)
  const rent=civicPayroll(s,r,a,announce,blockade)
  workShift(s.estates[r],d)
  d.treasury=clamp(d.treasury+trade+earn+rent+d.fleet*2-Math.floor((d.army+d.guard)/3),0,1e6)
}
export function advanceWorld(g){
  const {s}=g,beat=Math.floor(s.minutes/180)
  let changed=false
  s.realms.forEach((a,r)=>{
    // Limit catch-up to the most recent two weeks in a hand-edited save.
    for(let b=Math.max(beat-111,a.beat+1);b<=beat;b++){
      advanceRealm(s,r,a,b)
      a.beat=b;changed=true
    }
  })
  if(s.pin?.dispatch&&s.pin.season!==season(s))s.pin=null
  if(changed){
    for(const z of g.zones.values())refreshSite(g,z)
    if(beat%24===20){
      const event=fair(s)
      const line=event.name+' in '+event.host.name+' today · See Realm → Reports'
      announce(realm(s),beat,line)
      g.emit('toast',line)
    }else if(beat%4===0)g.emit('toast',incident(s).name+'  ·  See Realm')
  }
}
function marketRates(s,key,site){
  const a=realm(s)
  const [,output,need]=industry(s),resource=key==='wood'?'tree':key
  const value=key==='wood'?goods.wood+timberValue(localIngredient(s,key))-timberValue('wood'):goods[key]
  const demand=need===resource?1.32:output===resource?.8:1
  const scarcity=site.v?.rule==='rival'?1.25:site.v?.agreement&&roadOpen(a,site)?0.92:1
  const local=demand*scarcity*(1+(90-site.health)/165)*(a.war?1.18:1)*(domainInfo(s).blockade?1.28:1)
  return (stock,level)=>{
    const favor=clamp(a.rep/600+(level-1)*.003,-.12,.18)
    const base=value*local*clamp(1.7-stock*.03,.62,1.7)
    const buy=Math.max(2,Math.ceil(base*(1-favor)))
    return {buy,sell:Math.min(buy-1,Math.max(1,Math.floor(base*(.55+favor/2))))}
  }
}
// Towns keep one stock ledger per staple. The actual stack exchanged with
// the traveller depends on the planet, while imports use a separate market.
export const localSupply=localIngredient
function stockKey(s,id){
  if(typeof id!=='string')return
  if(Object.hasOwn(goods,id))return id
  const base=raw[id]?.base
  if(Object.hasOwn(goods,base)&&localSupply(s,base)===id)return base
}
export function price(s,id,site=nearestSite(s)){
  const key=stockKey(s,id)
  if(!key)return null
  return marketRates(s,key,site)(site.stock[key],rank(s,'diplomacy'))
}
export function quoteTrade(s,id,buy,quantity=1,store='general'){
  const key=stockKey(s,id)
  if(!key||typeof buy!=='boolean')return {total:0,max:0,error:'Invalid order.'}
  const site=nearestSite(s)
  if(!site.health)return {total:0,max:0,error:'Market closed.'}
  let stock=site.stock[key]
  const limit=buy?stock:stockLimit-stock
  const item=localSupply(s,key)
  const rates=marketRates(s,key,site),{coin}=s.bag,held=s.bag[item]
  const funds=buy?0:purseBalance(s,store,site)
  const fits=!buy||fitsPack(s,{[item]:1})
  // Match successive one-unit trades, even if a rank improves mid-order.
  // Only the simulated stock and XP can change while browsing a quote.
  const preview={professions:{diplomacy:points(s,'diplomacy')}}
  let sum=0,total=0,max=0
  for(let n=1;n<=limit;n++){
    const rate=rates(stock,rank(preview,'diplomacy'))
    stock+=buy?-1:1
    preview.professions.diplomacy+=2
    // A specialist pays more, up to one crown below the price the player
    // could buy the item back for after restocking and gaining Diplomacy.
    sum+=buy?rate.buy:store==='general'?rate.sell:
      Math.min(rates(stock,rank(preview,'diplomacy')).buy-1,Math.ceil(rate.sell*1.6))
    if(n===quantity)total=sum
    if(buy?fits&&sum<=coin&&held+n<=bagLimit:n<=held&&coin+sum<=bagLimit&&sum<=funds)max=n
  }
  let error=''
  if(!Number.isSafeInteger(quantity)||quantity<1)error='Invalid quantity.'
  else if(quantity>limit&&!buy)error='Storehouse full.'
  else if(quantity>limit)error=limit?'Not enough stock.':'Sold out.'
  else if(!fits)error=packFull
  else if(quantity>max&&buy)error=coin<total?'Not enough crowns.':'Backpack full.'
  else if(quantity>max)error=held<quantity?'Not enough items.':coin+total>bagLimit?'Purse full.':shortPurse
  return {total,max,error}
}
export function trade(game,id,buy,quantity=1,expectedTotal){
  const s=game.s,{total,error}=quoteTrade(s,id,buy,quantity)
  if(error)return error
  if(expectedTotal!==undefined&&expectedTotal!==total)return 'Price changed. Review your order.'
  const key=stockKey(s,id),coins={coin:total},items={[localSupply(s,key)]:quantity}
  if(!transfer(s,buy?coins:items,buy?items:coins))return 'Insufficient funds or supplies.'
  const site=nearestSite(s)
  payShop(s,'general',site,buy?total:-total)
  site.stock[key]+=buy?-quantity:quantity
  game.train('diplomacy',2*quantity);game.sound('loot');game.emit('save')
  return ''
}


export function refreshSite(game,z){
  const s=game.s
  if(z.inside||!z.continent||s.r!==z.r)return
  const p=realm(s).sites.find(o=>o.i===z.i&&o.j===z.j)
  const e=incident(s)
  if(!p&&!z.estateSize&&z.eventSeason===e.n&&!e.done)return
  z.eventSeason=e.n
  const settler=p && z.objects.find(o=>o.id===z.key+'settler')
  z.objects=z.objects.filter(o=>!o.incident||o.raid)
  if(p){
    for(const o of z.objects){
      if(o.resident||o.doorway||o.kind==='market'||o.merchant||o.smith){
        if(!p.health&&!o.gone){o.ruined=true;o.gone=true}
        if(p.health&&o.ruined){o.gone=false;o.ruined=false}
      }
    }
    const ruins=z.objects.filter(o=>o.ruined&&o.doorway)
    for(const o of ruins)z.objects.push({kind:'stump',x:o.x,y:o.y,id:o.id+'/ruin',incident:true,ruin:true})
    if(!p.health)z.objects.push({kind:'sign',x:18,y:47,id:z.key+'relief',incident:true,relief:true,prompt:'Rebuild '+p.name})
    if(p.health>=98&&p.pop>=150)z.objects.push(settler??{kind:'villager',x:42,y:-35,homeX:42,homeY:-35,id:z.key+'settler',resident:3,incident:true,v:2})
  }
  if(p){
    z.placeName=p.name
    syncRaid(s,z,p,spot)
    dressCitizens(z)
  }
  if(z.estateSize)syncRaid(s,z,{v:realm(s).d.civic.siege,health:100,home:true},spot)
  if(p||z.estateSize)syncWatch(s,z,p,spot)
  if(e.done||e.i!==z.i||e.j!==z.j)return
  function spot(x,y,marker=false){
    // A marker or raider could otherwise spawn in an unapproachable
    // channel, or plug the only bridge to the dispatch.
    let fallback, space = -Infinity
    for(let i=0;i<210;i++){
      const u=Math.round(x+Math.sin(i*2.35)*i*2),v=Math.round(y+Math.cos(i*2.35)*i*2)
      if(Math.abs(u)>248||Math.abs(v)>185)continue
      if(['water','wood'].includes(landscape(z,u,v))||terrainBlock(z,u,v)||occupiedBase(z,u,v,6))continue
      if(marker&&!landscape.clearBase(z,u,v,10,[16,29]))continue
      const point={x:u,y:v}
      let gap=Infinity
      for(const o of z.objects)if(!o.gone)gap=Math.min(gap,distance(o,point)-(solid[o.kind]||0))
      if(gap>30)return point
      if(gap>space){space=gap;fallback=point}
    }
    return fallback||{x,y}
  }
  const mark=spot(43,74,true)
  z.objects.push({...mark,kind:['ore','guard','shrine','relay','shrine','market','sign'][e.kind],v:2,id:z.key+'@event',incident:true,story:true,prompt:e.name})
  for(let i=0;i<e.count;i++){
    if(realm(s).cleared&(1<<i))continue
    const {x,y}=spot(-80+82*i,-51),hp=incidentHP(e.kind,s.r)
    z.objects.push({kind:e.kind===6?'guardian':e.kind===2?'wraith':'demon',x,y,v:s.r,hp,max:hp,homeX:x,homeY:y,phase:i+1,
      id:z.key+'@foe'+i,incident:true,raider:i,champion:e.kind===6})
  }
}
export function eventKill(game,o){
  const a=realm(game.s)
  a.cleared|=1<<o.raider
  if(a.cleared===(1<<incident(game.s).count)-1)game.emit('toast','Site secure · Interact with the marker')
}
export function siteAction(game,o){
  const {s}=game,a=realm(s),e=incident(s)
  if(o.relief)return game.emit('panel','council')
  if(!o.story||e.done||e.i!==s.i||e.j!==s.j)return
  const finish=()=>{
    if(incident(s).done||season(s)!==e.n)return
    if(e.count&&a.cleared!==(1<<e.count)-1)return game.dialog(e.name,'Clear all raiders to recover the site.')
    if(e.kind===1){a.war=false;a.balance=0;a.pact=a.beat+9}
    const prize=incidentPrize(e.kind)
    if(e.kind===5&&!fitsPack(s,prize))return game.dialog(e.name,packFull)
    if(!transfer(s,e.kind===5?{coin:15}:{},prize))return game.dialog(e.name,'Bring 15 crowns for the eclipse chest.')
    if(s.pin?.r===s.r&&s.pin.dispatch)s.pin=null
    a.last=e.n;a.helped++;a.rep=Math.min(100,a.rep+9)
    if(e.kind===4){
      e.threat.health=100;e.threat.pop=Math.max(150,e.threat.pop)
      e.threat.stock.crystal=60
      for(const z of game.zones.values())if(z.i===e.threat.i&&z.j===e.threat.j)refreshSite(game,z)
    }
    game.train([0,4].includes(e.kind)?'archaeology':'diplomacy',42)
    game.xp(28);game.sound('level')
    announce(a,a.beat,'The courier resolved '+e.name+'. '+(e.kind===4?e.threat.name+' has reopened.':'Reputation +9.'))
    refreshSite(game,game.zone)
    game.emit('save')
    game.dialog(e.name,(e.kind===4?'The city below wakes. Its crystal markets reopen in '+e.threat.name+'.\n':'')+'Recovered '+describe(prize)+' · +9 standing')
  }
  if(e.kind===4){
    const tones=['High','Middle','Low'],order=[2,0,1]
    return game.dialog(e.name,'The inscription reads “roots, crown, trunk.”\n'+a.tone+' / 3 bells tuned.',tones.map((v,i)=>[v,()=>{
      a.tone=order[a.tone]===i?a.tone+1:0
      game.sound(a.tone?'ui':'hurt')
      if(a.tone===3){a.tone=0;finish()}else siteAction(game,o)
    }]))
  }
  game.dialog(e.name,e.desc+'\n'+(e.count?'Defeat the marked enemies first. ':'')+
    (e.kind===5?'Pay 15 crowns for a rune and 3 essence.':''),[[['Excavate','Escort witness','Close portal','Cut signal','Ring','Buy chest','Save the town'][e.kind],finish],['Later',()=>{}]])
}

// Caravans operate at world scale. Only the active stretch of road has a
// rendered wagon. Travel time and stocks continue through sleeps and jobs.
function schedule(s){
  const a=realm(s),n=a.sites.length,b=a.beat+1
  const from=a.sites[b%n],to=a.sites[(b+1)%n]
  if(domainInfo(s).blockade)return null
  const t=clamp(s.minutes/180-a.beat,0,1)
  const home=s.estates?.[s.r]
  if(home&&!home.pending&&b%2&&a.d.routes.length){
    const site=a.sites[a.d.routes[Math.floor(b/2)%a.d.routes.length]]
    if(site&&roadOpen(a,site)){
      const wagon=roadShipment(s,home,site,t)
      if(wagon)return wagon
    }
  }
  if(!from.health||!to.health)return null
  return shipment(s,from,to,t)
}
export function caravan(s){
  const current=schedule(s)
  if(!current)return null
  const local=liveShipment(s)
  const {x,y,route,d}=local?.car.v===s.r&&local.minutes===s.minutes?local:current
  return {x,y,from:route.from,to:route.to,progress:d/route.length}
}
export function tickWorld(g){
  const s=g.s
  if(realm(s).beat!==Math.floor(s.minutes/180))advanceWorld(g)
  if(g.zone?.estateSize&&g.zone.civicCount!==realm(s).d.civic.settlers)refreshSite(g,g.zone)
  driveCoach(g,s.inside||!s.continent?null:schedule(s))
}
export function directive(g,action,index=0){
  const {s}=g,a=realm(s),d=a.d,p=a.sites[index],tierNow=tier(s,s.r,d),t=s.estates[s.r]
  const atHome=t&&s.i===t.i&&s.j===t.j
  const activeSite=p&&p.i===s.i&&p.j===s.j
  const project=works.find(w=>w.id===action)
  let log=''
  if(t?.pending&&!['repairs','relief','treaty','aid','wait'].includes(action))return 'Your settlement is awaiting relocation.'
  if(!g.canRest())return 'Leave combat first.'
  if(action==='repairs')return repairDistrict(g,index)
  if(civicOrders.has(action)){
    const issue=civicOrder(g,action,index)
    if(issue)return issue
    if(action==='claim')log=p.v.mode?'Drive the occupiers out of '+p.name+' before the deadline.':p.name+' pledged loyalty to '+t.name+'.'
    if(action==='road')log='The toll road from '+t.name+' to '+p.name+' opened.'
    if(action==='agreement')log=p.name+' signed a food and timber agreement.'
    for(const z of g.zones.values())if(z.estateSize||z.i===p?.i&&z.j===p?.j)refreshSite(g,z)
  }else if(action==='govern'){
    if(!atHome||s.inside||tierNow<3)return 'Return outdoors to your chartered town.'
    if(d.government||typeof index!=='string'||!Object.hasOwn(governments,index))return 'Government already chosen or unknown.'
    d.government=index
    log=t.name+' installed a new government · '+governments[index].name+'.'
  }else if(action==='recognition'){
    const issue=recognitionIssue(s)
    if(issue)return issue
    d.recognized=true
    log=a.name+' recognized the sovereignty of '+t.name+'.'
  }else if(project){
    if(!atHome||s.inside)return 'Return to your settlement outdoors.'
    if(tierNow<project.requires||d[action]||action==='barn'&&!d.farm)return 'Check settlement requirements.'
    if(action==='port'&&!s.drops.starheart)return 'Find a Starheart in a vault or by mining.'
    if(!transfer(s,project.cost))return 'Need '+describe(ingredientPlan(s,project.cost))
    registerLand(s)
    if(action==='port')s.drops.starheart--
    d[action]=true;g.train('construction',45*construction(s))
    log=t.name+' completed the '+project.name+'.'
  }else if(action==='assign'||action==='feed'){
    if(!atHome)return 'Return to your settlement first.'
    if(action==='assign'){
      const {slot,job}=index||{}
      if(!Number.isInteger(slot)||slot<0||slot>=d.workers||typeof job!=='string'||!Object.hasOwn(jobs,job))return 'Choose a villager and a job.'
      d.jobs[slot]=job
    }else{
      if(!d.workers||d.pantry>56)return 'The pantry needs room for four meals.'
      if(!transfer(s,{shroom:2}))return 'Bring two mushrooms for the pantry.'
      d.pantry+=4
    }
  }else if(action==='relief'){
    if(!p||p.health>=100)return 'Already thriving.'
    const cost=activeSite?{wood:3,ore:1}:{wood:4,ore:2,coin:8}
    if(!transfer(s,cost))return 'Need '+describe(ingredientPlan(s,cost))
    p.health=Math.min(100,p.health+48);p.pop+=25;p.stock.ore=Math.min(stockLimit,p.stock.ore+18)
    a.rep=clamp(a.rep+6,-100,100)
    for(const z of g.zones.values())if(z.i===p.i&&z.j===p.j)refreshSite(g,z)
    log='Relief reached '+p.name+'. The ore market received fresh stock.'
  }else if(action==='treaty'){
    if(!a.war&&a.pact>a.beat)return 'The treaty still holds.'
    if(!transfer(s,{coin:d.keep?10:25}))return 'Insufficient crowns.'
    a.war=false;a.pact=a.beat+12;a.balance=0;a.rep=clamp(a.rep+8,-100,100)
    if(t&&d.civic.siege.mode){
      siegeTick(s,s.r,a,a.beat,0,0,announce)
      for(const z of g.zones.values())if(z.estateSize)refreshSite(g,z)
    }
    log=a.rival+' signed a 36-hour truce.'
  }else if(action==='war'){
    if(tierNow<5)return 'Ratify the kingdom charter before declaring war.'
    if(!d.keep||a.war||a.pact>a.beat||!d.army)return 'Requires an army, a citadel and no treaty.'
    a.war=true;a.balance=5;log='Your army marched against '+a.rival+'.'
  }else if(action==='march'){
    if(!d.army||!a.war||!transfer(s,{rations:2}))return 'Requires an army at war and 2 rations.'
    a.balance+=5+d.army;d.army-=1;s.minutes+=180
    log='Your army advanced. One soldier stayed behind to defend the pass.'
  }else if(action==='aid'){
    if(!a.war||!transfer(s,{ore:3}))return 'Requires 3 ore and an active war.'
    a.balance+=10;log='The militia received your weapons.'
  }else if(action==='wait'){
    if(s.inside&& !g.zone.shop&&!g.zone.cabin)return 'Step outside or find a bed.'
    if(!transfer(s,{rations:1}))return 'A long rest needs one ration.'
    s.minutes+=180
  }else if(!t)return 'Build your first house in the wilderness.'
  else if(action==='tax')d.tax=d.tax>=30?0:d.tax+5
  else if(action==='ledger'){
    if(!atHome)return 'Collect from your settlement.'
    const gain=localYield(s,{...d.storage,coin:d.treasury})
    if(!fitsPack(s,gain))return packFull
    d.treasury=0;for(const k of resources)d.storage[k]=0
    transfer(s,{},gain);log='Collected '+describe(Object.fromEntries(Object.entries(gain).filter(([,n])=>n)))+'.'
  }else if(action==='deposit'||action==='withdraw'){
    if(!atHome||!Object.hasOwn(goods,index))return 'Store goods at home.'
    const item=localSupply(s,index),deposit=action==='deposit',amount=deposit?Math.min(5,s.bag[item]||0):Math.min(5,d.storage[index])
    if(amount===0)return 'No stock available.'
    if(!deposit&&!fitsPack(s,{[item]:amount}))return packFull
    d.storage[index]+=deposit?amount:-amount;g.gain(item,deposit?-amount:amount)
  }else if(action==='route'){
    if(!d.depot||!Number.isInteger(index)||!p)return 'Build a caravan depot first.'
    if(d.routes.includes(index))d.routes=d.routes.filter(i=>i!==index)
    else{
      if(!transfer(s,{coin:9}))return 'Route contract costs 9 crowns.'
      d.routes.push(index)
    }
  }else if(action==='stock'){
    if(!d.depot||d.stock>195||!transfer(s,{wood:5}))return 'Need 5 wood and storage at your depot.'
    d.stock+=5
  }else if(action==='sow'){
    if(!d.farm||d.crop||!atHome||!transfer(s,{seed:1}))return 'At home, plant one seed in your empty field.'
    d.crop=Math.floor(s.minutes)+360;g.train('farming',15)
  }else if(action==='harvest'){
    if(!atHome||!d.crop||d.crop>s.minutes)return 'Return when crops are ready.'
    d.crop=0;const qty=4+Math.floor(rank(s,'farming')/3)
    const bloom=localIngredient(s,'flower')
    transfer(s,{},{rations:qty,[bloom]:qty,seed:1});g.train('farming',28)
    log='Harvested '+qty+' rations, '+qty+' '+(raw[bloom]?.name||'sunleaf')+' and seed.'
  }else if(action==='shear'){
    if(!atHome||!d.cattle||d.sheared===day(s))return 'Tend your animals at home once a day.'
    d.sheared=day(s)
    transfer(s,{},{hide:d.cattle,rations:d.cattle*2});g.train('farming',22)
  }else{
    if(action==='workers'&&!atHome)return 'Hire villagers at your settlement.'
    const options={workers:[1,hireLimit(t),{coin:8}],guard:[2,30,{coin:10,ore:1}],army:[4,40,{coin:14,rations:2}],fleet:[5,12,{pilot:1,parts:3,coin:30}],cattle:[1,10,{rations:2,coin:8}]}
    if(!Object.hasOwn(options,action))return 'Unknown order.'
    const [stage,limit,cost]=options[action]
    if(stage>tierNow||d[action]>=limit||action==='cattle'&&!d.barn||action==='guard'&&!d.barracks||action==='army'&&!d.keep||action==='fleet'&&!d.port)return 'Check requirements and capacity.'
    if(!transfer(s,cost))return 'Need '+describe(ingredientPlan(s,cost))
    d[action]++
    if(action==='workers')d.jobs.push('miner')
  }
  if(['wall','workers','assign','guard','army','road'].includes(action))g.refreshEstate?.()
  if(log)announce(a,a.beat,log)
  if(!project&&!civicOrders.has(action)&&!['wait','deposit','withdraw','ledger','tax','route','assign','feed','sow','harvest','shear'].includes(action))g.train('diplomacy',8)
  advanceWorld(g)
  g.sound('ui');g.emit('save')
  return ''
}

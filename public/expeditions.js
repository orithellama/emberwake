import {W,H,hash,areaAt,monsters,monsterHP,distance} from './world.js'
import {weather} from './climate.js'
import {terrainBlock,onRoute,landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {localYield} from './harvests.js'
import {rares} from './scarcity.js'
import {adjustStack,packFull} from './pack.js'
import {caravan} from './realms.js'

// The fieldbook can give bearings without generating terrain, spawning a
// monster or revealing anything on the atlas. Keep locations across reloads.
const legends=[
  ['castle','The hollow keep','house','city',4,'Find the loose stone in the ruined gatehouse. A royal vault lies below the floor.'],
  ['wreck','The Copper Gull','ship','shipwreck',3,'A broken mailship carries half a century of lost deliveries. Search its brass prow for a chart.'],
  ['cache','The missing payroll','coin','shipwreck',6,'Read the chart on the Copper Gull, then hunt for the red pennant. Bring a pickaxe.'],
  ['temple','Temple of the tide','relic','sanctuary',5,'Read the order on the arch. Touch the three standing stones in that order. A wrong step resets the lamps.'],
  ['pilgrim','Signal in the dark','potion','camp',2,'Look for a stranded traveller with a torn red scarf. Bring a tonic or three mushrooms.'],
  ['moon','The lantern broker','moon','fair',4,'The broker arrives at 18:00 and vanishes at 06:00. Trade stormglass for crowns or rare forging supplies.'],
  ['glass','Stormglass','crystal','observatory',3,'A stormglass vein grows during rain, wind, mist, snow or falling ash. Mine once per 90 game minutes. Clear skies hide the crystals.'],
  ['rift','The red frontier','sword','graveyard',12,'Extreme danger. Stay away until you can defeat elite packs. Slay the marked hunters and claim their bounty at the red standard.']
]
const fields=new Set(['forest','meadow','coast','rainforest','elfwood','tundra','highlands','wetlands','badlands','obsidian','desert','sulfur'])
const chartCache=new WeakMap()
const planet=s=>Number.isInteger(s.frontier)?4+s.frontier:s.r
const campaignKey=s=>'p'+planet(s)
const glass=s=>Number.isSafeInteger(s.stormglass)&&s.stormglass>0?s.stormglass:0
const read=s=>s.expeditions?.[campaignKey(s)]||{}
const day=s=>Math.floor(s.minutes/1440)
const night=s=>s.minutes%1440>=1080||s.minutes%1440<360
const icons=['Moon','Sun','Wave']
const crews=['Red Jay','Whistler','Skylark','Meadowlark','Dove','Junco']
const orders=['012','021','102','120','201','210']
const sequence=z=>orders[hash(z.seed,903)%6]
const compass=([i,j])=>i+', '+(-j)

export function expeditionSites(s){
  const key=campaignKey(s)
  const cache=chartCache.get(s)
  if(cache?.seed===s.seed&&cache.key===key)return cache.sites
  const sites=[]
  for(const [kind,title,art,backdrop,radius,detail] of legends){
    const seed=hash(s.seed,s.r,291,sites.length)
    for(let n=0;n<256;n++){
      const angle=seed*.001+n*2.399963,r=radius+Math.floor(n/12)
      const i=Math.round(Math.cos(angle)*r),j=Math.round(Math.sin(angle)*r)
      if(!fields.has(areaAt(s.seed,s.r,i,j,true,s.frontier))||sites.some(p=>p.i===i&&p.j===j))continue
      sites.push({i,j,kind,title,detail,art,backdrop})
      break
    }
  }
  chartCache.set(s,{key,seed:s.seed,sites})
  return sites
}
export function expeditionEntries(game){
  const {s}=game,data=read(s)
  if(!s.continent)return []
  const list=expeditionSites(s).map(({i,j,kind,title,art,backdrop,detail})=>{
    const locked=kind==='cache'&&!data.wreck
    const glassInfo=kind==='glass'||kind==='moon'
    const done=kind==='rift'?data.claim===day(s):kind==='temple'?data.lit===3:!!data[kind]
    const status=glassInfo?glass(s)+' stormglass':done?'Complete':locked?'Chart needed':'Expedition'
    const hint=kind==='rift'?'Marked hunters · '+(data.hunts||0)+'/3 · Bounty resets at midnight.':
      glassInfo?'Stormglass carried · '+glass(s):kind==='temple'?'Stones lit · '+(data.lit||0)+'/3':done?'Reward claimed':'Look for a golden glint.'
    return {id:'trail-'+kind,title,type:game.w.name+' · Expedition',art,backdrop,detail,status,
      objective:title,target:locked?null:[i,j],facts:[['Location',locked?'Recover the wreck chart first.':compass([i,j])],['Progress',hint]]}
  })
  const car=caravan(s)
  const pending=data.ride&&!data.ride.paid
  if(car)list.push({id:'trail-coach',title:'Highway ambush',status:pending?'In combat':data.ride?.paid&&data.ride.day===day(s)?'Settled':'Moving target',art:'bag',backdrop:'caravan',
    type:'Travelling merchant',objective:pending?'Return to the ambush':'Catch the mail coach',detail:'Catch a moving coach on open ground. Choose Caravan in its shop to defend the coach or rob it. The reward and your reputation depend on that choice. One contract per day.',
    target:pending?[data.ride.i,data.ride.j]:[Math.round(car.x/W),Math.round(car.y/H)],facts:[['Last sighting',pending?'Find the remaining opponents where the fight began.':'The coach keeps moving. Reopen the fieldbook to update its position.']]})
  return list
}
function update(s,values){
  if(!s.expeditions||typeof s.expeditions!=='object'||Array.isArray(s.expeditions))s.expeditions={}
  s.expeditions[campaignKey(s)]={...read(s),...values}
}
function allowed(z,x,y,r){
  return !terrainBlock(z,x,y)&&landscape(z,x,y)!=='water'&&!onRoute(z,x,y)&&
    !occupiedBase(z,x,y,r)&&!z.objects.some(o=>!o.gone&&Math.hypot(o.x-x,o.y-y)<r+12)
}
// Treat new landmarks like existing deposits. Do not move resources, doors,
// player structures or the player to make room for one.
function groundSpot(z,index,r=14,origin){
  const start=hash(z.seed,index)%360
  for(let n=0;n<360;n++){
    const span=origin?68+n*.33:12+Math.sqrt(n)*10
    const x=Math.round((origin?.x||0)+Math.cos(n*2.4+start)*span)
    const y=Math.round((origin?.y||0)+Math.sin(n*2.4+start)*span*.78)
    if(Math.abs(x)>W/2-26||Math.abs(y)>H/2-26||!allowed(z,x,y,r))continue
    if(!terrainBlock(z,x,y+19)&&!occupiedBase(z,x,y+19,6))return {x,y}
  }
  // On the ocean worlds a whole region centre can be deep water. Search
  // the narrow outer beaches before giving up on a dry landing site.
  if(!origin)for(const pad of [r,8]){
    for(let y=-H/2+20;y<H/2-22;y+=9)for(let x=-W/2+20;x<W/2-20;x+=9){
      if(allowed(z,x,y,pad)&&!terrainBlock(z,x,y+12)&&!occupiedBase(z,x,y+12,4))return {x,y}
    }
  }
}
function landmark(z,trail,prompt,where,tag=trail){
  if(!where)return
  const o={kind:'trail',trail,prompt,...where,id:z.key+'@trail-'+tag,v:z.r}
  z.objects.push(o)
  return o
}
function guard(z,p,id,kind,hp,extra){
  const o={...p,homeX:p.x,homeY:p.y,kind,id,v:z.r,phase:hash(z.seed,p.x,p.y)%6,hp,max:hp,...extra}
  z.objects.push(o)
  return o
}

export function populateExpedition(game,z){
  const {s}=game
  if(!z.continent||z.inside&&z.inside!=='room-tower')return
  const data=read(s)
  const site=expeditionSites(s).find(p=>p.i===z.i&&p.j===z.j)
  if(z.inside){
    if(site?.kind==='castle'&&s.threshold?.underkeep){
      z.objects=z.objects.filter(o=>o.exit||o.kind==='pickup')
      z.crypt=true
      z.placeName='The hollow keep · Cistern'
      landmark(z,'inscription','Study the gate keys',{x:-94,y:-17})
      landmark(z,'vault',data.castle?'Opened vault':'Break the royal seal',{x:91,y:-17})
    }
    return
  }
  if(site){
    const k=site.kind
    const p=groundSpot(z,15,k==='castle'||k==='temple'?26:15)
    const o=landmark(z,k,site.title,p)
    if(o){
      z.trailSite=k
      if(k==='temple'){
        for(let n=0;n<3;n++){
          const stone=landmark(z,'stone','Touch the '+icons[n]+' stone',groundSpot(z,20+n,12,p)||groundSpot(z,75+n,10),'stone'+n)
          if(stone)stone.rune=n
        }
      }else if(k==='rift'){
        z.placeName='The red frontier · Extreme danger'
        for(const m of z.objects)if(monsters.includes(m.kind)&&!m.boss&&!m.story&&!m.native?.lair&&m.kind!=='cow')m.wildDanger=true
        for(const [i,kind] of ['wraith','demon','tuskboar','thornling'].entries()){
          const point=groundSpot(z,90+i)
          if(!point)continue
          const foe=guard(z,point,o.id+'-watch'+i,kind,900+s.r*300+i*180,{wildDanger:true})
          if(s.changes[foe.id])foe.gone=true
        }
      }
    }
  }
  if(!site&&fields.has(z.type)&&hash(z.seed,728)%22===0&&Math.hypot(z.i,z.j)>2){
    landmark(z,'pilgrim','Stranded traveller',groundSpot(z,39))
  }
  syncTrail(s,z)
  if(data.ride&&!data.ride.paid&&data.ride.i===z.i&&data.ride.j===z.j)roadFight(game,z,data.ride)
}

function syncTrail(s,z){
  const data=read(s)
  for(const o of z.objects)if(o.trail){
    if(o.trail==='stone')o.lit=sequence(z).indexOf(String(o.rune))<(data.lit||0)
    if(o.trail==='moon')o.prompt=night(s)?'Trade with the broker':'Unlit lantern · Returns at dusk'
    if(o.trail==='glass'){
      const sky=weather({...s,i:z.i,j:z.j,x:o.x,y:o.y,inside:''})
      o.lit=sky!=='clear'&&!(data.glassReady>s.minutes)
      o.prompt=o.lit?'Mine stormglass':sky==='clear'?'Dormant vein · Clear skies':'Stormglass growing'
    }
    if(o.trail==='cache')o.gone=!data.wreck||!!data.cache
    if(o.trail==='pilgrim')o.gone=!!s.changes[o.id]
  }
}
export function tickTrail(game){
  const {s,zone:z}=game
  if(!z.trailSite||z.inside)return
  const minute=Math.floor(s.minutes)
  if(z.trailMinute===minute)return
  z.trailMinute=minute
  syncTrail(s,z)
}
function tell(game,title,body,buttons){
  game.dialog(title,body,buttons)
}
function reward(g,details,text,coin,xp=25){
  update(g.s,details)
  if(coin)g.gain('coin',coin)
  g.xp(xp)
  g.sound('level')
  g.emit('save')
  g.emit('toast',text+' · +'+xp+' XP')
}
function pin(g,kind){
  const p=expeditionSites(g.s).find(p=>p.kind===kind)
  if(!p)return
  g.s.pin={r:g.s.r,i:p.i,j:p.j,quest:'trail-'+kind,title:p.title}
  g.emit('save')
  g.emit('toast',p.title+' · '+compass([p.i,p.j]))
}

export function useLandmark(g,o){
  const {s,zone:z}=g,data=read(s)
  const show=(title,body,buttons)=>tell(g,title,body,buttons)
  const leave=['Leave',()=>{}]
  const valid=()=>g.zone===z&&!o.gone&&z.objects.includes(o)&&distance(s,o)<=35
  if(!valid())return
  switch(o.trail){
    case 'castle':
      return show('The hollow keep','A cracked stone sits crooked in the gatehouse wall. Water whispers behind it.',[
        ['Descend',()=>{
          if(!valid())return
          s.threshold={r:s.r,i:s.i,j:s.j,x:s.x,y:s.y,underkeep:true}
          g.zones.delete([s.r,s.i,s.j,'room-tower'].join(':'))
          g.sound('door');g.jump(s.i,s.j,0,54,'room-tower')
        }],leave])
    case 'inscription':
      return show('Names beneath the water','The last keeper left three keys for her children. “Of all the coins in my purse, take the one that never saw a king.” Beneath the words is a carving of a '+['gull','stag','hare'][z.seed%3]+'.')
    case 'vault':{
      if(data.castle)return show('The empty vault','Three grooves in the dust mark where the keeper hid her savings.')
      return show('The keeper’s purse','A tarnished coin is set into each key. Which one opens the vault?',
        ['Gull','Stag','Hare'].map((label,i)=>[label,()=>{
          if(!valid()||read(s).castle)return
          if(i!==z.seed%3)return g.emit('toast','Locked · Look for the keeper’s carving')
          g.gain('crystal',4)
          reward(g,{castle:true},'Royal vault · 65 crowns · 4 aether',65)
        }]))
    }
    case 'wreck':
      if(!data.wreck){
        update(s,{wreck:true})
        for(const area of g.zones.values())if(area.trailSite==='cache')syncTrail(s,area)
        g.sound('loot');g.emit('save')
      }
      return show('Chart of the Copper Gull',data.cache?'All hands paid. A few wet letters lie on the deck.':
        '“Bury the payroll beyond the last watch fire. Look for my red pennant.” The captain’s chart is now in your Fieldbook.',
        data.cache?undefined:[['Pin treasure',()=>pin(g,'cache')],leave])
    case 'cache':
      if(!data.wreck||data.cache)return
      return show('The missing payroll','A rusted pay box lies under a foot of gravel. The seal is intact.',[
        ['Dig it up',()=>{
          if(!valid()||read(s).cache)return
          if(!adjustStack(s,'starheart',1))return g.emit('toast',packFull)
          o.gone=true
          g.train('mining',24)
          reward(g,{cache:true},'Payroll · 75 crowns · 1 Starheart',75,35)
        }],leave])
    case 'temple':
      return show('Temple of the tide',data.lit===3?'The stone tide has stopped. The lamps are still burning.':
        'A line of shells points from the first carving to the last.\n\n'+[...sequence(z)].map(n=>icons[n]).join(' → ')+'\n\nFind and touch each standing stone. '+(data.lit||0)+' / 3 lit.')
    case 'stone':{
      if(data.lit===3)return g.emit('toast','All three lamps are alight.')
      const correct=sequence(z)[data.lit||0]===String(o.rune)
      const lit=correct?(data.lit||0)+1:0
      if(lit===3&&!adjustStack(s,'pearl',1))return g.emit('toast',packFull)
      update(s,{lit})
      syncTrail(s,z)
      if(lit===3){
        return reward(g,{},'Temple sealed · Eclipse pearl · 45 crowns',45,40)
      }
      g.sound(correct?'loot':'door');g.emit('save')
      return g.emit('toast',correct?icons[o.rune]+' · '+lit+'/3 lit':'The lamps went dark · Read the arch again')
    }
    case 'pilgrim':{
      const name=crews[hash(z.seed,7)%crews.length]
      const rescue=(item,n)=>{
        if(!valid()||s.changes[o.id])return
        const cost=localYield(s,{[item]:n})
        if(Object.entries(cost).some(([key,m])=>!(s.bag[key]>=m)))return g.emit('toast','Missing supplies')
        for(const [k,m] of Object.entries(cost))g.gain(k,-m)
        o.gone=true;g.mark(o)
        s.realms[s.r].rep=Math.min(100,s.realms[s.r].rep+2)
        g.train('diplomacy',22)
        reward(g,z.trailSite==='pilgrim'?{pilgrim:true}:{},'Rescued '+name+' · 2 standing · 15 crowns',15)
      }
      const mushroom=Object.keys(localYield(s,{shroom:1}))[0]
      return show(name+' · Lost courier','“My glider caught on a branch. The postbag landed somewhere downriver. If I can stand, I can find it.”',
        [['Give tonic',()=>rescue('potion',1)],['Give 3 '+g.itemName(mushroom),()=>rescue('shroom',3)],leave])
    }
    case 'moon':{
      if(!night(s))return show('The lantern broker','The coals are cold. A note on the wick reads “Trading from six till six, by moonlight.”')
      const deal=(cost,id)=>{
        if(!valid()||!night(s)||glass(s)<cost)return g.emit('toast','You need '+cost+' stormglass')
        if(id&&!adjustStack(s,id,1))return g.emit('toast',packFull)
        s.stormglass-=cost
        if(!id)g.gain('coin',22)
        g.sound('loot');g.emit('save');g.emit('toast',id?rares[id].name+' received':'22 crowns received')
      }
      return show('The lantern broker','“Bolt the shutters. Let me see what the storm left you.”\n\nYou carry '+glass(s)+' stormglass.',
        [['1 for 22 crowns',()=>deal(1)],['2 for resin',()=>deal(2,'resin')],['3 for pearl',()=>deal(3,'pearl')],['Pin vein',()=>pin(g,'glass')]])
    }
    case 'glass':{
      syncTrail(s,z)
      if(!o.lit)return g.emit('toast',data.glassReady>s.minutes?'Vein regrows in '+Math.ceil(data.glassReady-s.minutes)+' game minutes':'Return during rough weather')
      s.stormglass=glass(s)+1;update(s,{glassReady:s.minutes+90});syncTrail(s,z)
      g.train('mining',30);g.sound('mine');g.emit('save')
      return show('Stormglass','A crystal cracks free of the vein. You have '+glass(s)+'. Find the lantern broker after dusk.',[['Pin broker',()=>pin(g,'moon')],leave])
    }
    case 'rift':
      if(data.claim===day(s))return g.emit('toast','Bounty paid · Return tomorrow')
      if((data.hunts||0)<3)return show('The red frontier','Defeat three marked hunters. Bring your proof back here for 120 crowns and a Starheart.\n\nHunters defeated · '+(data.hunts||0)+' / 3')
      if(!adjustStack(s,'starheart',1))return g.emit('toast',packFull)
      return reward(g,{claim:day(s),hunts:0},'Bounty · 120 crowns · Starheart',120,80)
  }
}

// Road encounters use the same coach that physically passes the courier.
// Save the ambush independently of the coach, which continues on its route.
function roadFight(g,z,ride){
  for(let i=0;i<2;i++){
    const id=z.key+'@ambush'+i
    if(ride.done&(1<<i)||z.objects.some(o=>o.id===id&&!o.gone))continue
    const p=groundSpot(z,123+i,11,ride)||groundSpot(z,123+i,11)
    if(!p)continue
    const kind=ride.rob?['thornling','tuskboar'][i]:['demon','wraith'][i]
    const foe=guard(z,p,id,kind,monsterHP(kind,z.r)+30,{ambush:i,alert:g.time+10})
    foe.facing=ride.x<p.x?3:1
  }
}
export function coachDeal(g,o){
  const {s,zone:z}=g,ride=read(s).ride
  if(!o.caravan||o.gone||!z.objects.includes(o)||distance(o,s)>48)return
  if(ride&&!ride.paid){
    s.pin={r:s.r,i:ride.i,j:ride.j,title:'Coach ambush'}
    g.emit('save')
    return g.emit('toast','Finish the ambush · '+ride.i+', '+(-ride.j))
  }
  if(ride?.day===day(s))return g.emit('toast','One contract per day')
  if(!fields.has(z.type)||z.estateName)return g.emit('toast','Catch the coach in open country')
  const start=rob=>{
    if(z!==g.zone||o.gone||distance(o,s)>48||read(s).ride?.day===day(s))return
    const deal={rob,day:day(s),i:s.i,j:s.j,x:o.x,y:o.y,done:0}
    roadFight(g,z,deal)
    if(z.objects.filter(m=>m.ambush!=null&&!m.gone).length<2){
      z.objects=z.objects.filter(m=>m.ambush==null||m.gone)
      return g.emit('toast','No room to fight here')
    }
    update(s,{ride:deal})
    g.emit('save');g.emit('toast',rob?'Fight the escorts':'Defend the coach')
  }
  tell(g,'The mail coach','Two bandits are following the coach. Defend the passengers for 42 crowns and 4 standing, or fight the escorts and steal 85 crowns at a cost of 9 standing.',[
    ['Defend',()=>start(false)],['Rob',()=>start(true)],['Leave',()=>{}]])
}
export function expeditionKill(g,e){
  const {s}=g
  if(e.wildDanger){
    const data=read(s)
    if(data.claim!==day(s)&&!(data.hunts>=3)){
      update(s,{hunts:(data.hunts||0)+1})
      g.pop({...e,y:e.y-23},'Bounty '+read(s).hunts+'/3','#fedb77')
    }
  }
  if(e.ambush==null)return
  const ride=read(s).ride
  if(!ride||ride.paid)return
  ride.done|=1<<e.ambush
  if(ride.done===3){
    ride.paid=true
    const local=s.realms[s.r]
    local.rep=Math.max(-100,Math.min(100,local.rep+(ride.rob?-9:4)))
    g.gain('coin',ride.rob?85:42)
    g.pop({...e,y:e.y-28},ride.rob?'85 crowns · −9 standing':'42 crowns · +4 standing','#fedb77')
  }
  g.emit('save')
}

import {address,acts,campaign,chapterReward,rewardText,replies,currentChapter,driveLock,endings,orders,placeName} from './kingdoms.js'
import {storyBosses,storyEnemy,realmBosses} from './boss-roster.js'
import {onFrontier} from './frontier.js'
import {moves} from './enemies.js'
import {ingredientPlan} from './harvests.js'
import {distance,monsters} from './world.js'
import {pad} from './airfield.js'
import {depthAt} from './caverns.js'
import {terrainBlock,landscape} from './art/continents.js'
import {occupiedBase} from './obstacles.js'
import {trail} from './trail.js'
import {alliedSettlement} from './charters.js'
import {advanceOrder,initOrders,placeTreasure,readTreasure} from './orders.js'

// Each siege has its own company. Ranged troops, chargers and captains
// use the same telegraphs and hit detection as the corresponding field foes.
const companies=[
  ['False flag','#ff8757','#983748'],['Toll guard','#ffdb72','#783a55'],
  ['Furnace legion','#ff9748','#84445b'],['Salt corsair','#ffe39c','#397282'],
  ['Claim jumper','#efb788','#524878'],['Blockade','#ff78ee','#483aac'],
  ['Debt patrol','#64ffdf','#983da2'],['Root cutter','#deec75','#576442'],
  ['Temple watch','#e9ffff','#a68853'],['Collector','#f594db','#4d366c']
]
const squads=new Map(campaign.filter(e=>e.waves).map((e,j)=>{
  const [unit,color,shade]=companies[j]
  return [e,['thornling','tuskboar','mossguard'].map((kind,index)=>({
    ...moves[kind],kind,color,shade,shape:index===0?'gunner':'lancer',crest:index===2?'flag':null,
    name:unit+' '+['archer','lancer','captain'][index],attack:['Volley','Bayonet rush','Shield quake'][index],
    damage:[9,12,15][index]+e.act*6,sight:195,hp:[62,74,100][index]+e.act*224
  }))]
}))
function relief(a,e){
  const c=a.choices
  if(e.act===0&&e.place==='village'&&c.banner==='escort')return 'Orren’s escort holds the flank.'
  if(e.act===1&&e.place==='city'&&c.siege==='wall')return 'The wall you powered stops a squad.'
  if(e.act===4&&e.place==='city'&&c.fleet==='grow')return 'The living fleet cuts off reinforcements.'
  if(e.act===5&&c.mercy==='release')return 'The prisoners you freed have come to fight.'
  return ''
}

const n=(v,limit)=>Number.isInteger(v)&&v>=0&&v<=limit?v:0
export function initJourney(s){
  const a=s.journey
  if(!a||typeof a!=='object'||Array.isArray(a))throw Error('Invalid story record')
  a.step=n(a.step,campaign.length)
  const e=currentChapter(s)
  a.count=n(a.count,e?.waves||e?.count||(e?.sequence?2:0))
  a.rep=Object.fromEntries(Object.keys(orders).map(k=>[k,Math.max(-100,Math.min(100,Math.floor(Number(a.rep?.[k])||0)))]))
  a.choices=Object.fromEntries(campaign.slice(0,a.step).filter(e=>e.options).flatMap(e=>{
    const v=a.choices?.[e.key]
    return e.options.some(opt=>opt[1]===v)?[[e.key,v]]:[]
  }))
  if(a.step!==campaign.length||!Object.hasOwn(endings,a.ending))delete a.ending
  initOrders(a)
}

const cache=new WeakMap()
export function chapter(game){
  const {s}=game,e=currentChapter(s)
  if(!e||e.world!==address(s))return
  const key=s.seed+'-'+s.journey.step
  if(cache.get(game)?.key===key)return cache.get(game)
  const pos=e.place==='harbor'?[0,0]:game.goals[e.place]||trail({...s,i:0,j:0},e.place,64)||
    (e.depth?trail({...s,i:0,j:0},'quarry',90):[0,0])
  const m={entry:e,pos,step:s.journey.step,key,id:'road-'+s.journey.step,list:campaign}
  cache.set(game,m)
  return m
}
const here=(game,m)=>game.s.i===m.pos[0]&&game.s.j===m.pos[1]
// The local seals are a separate quest from the travelling campaign. Keep
// the journal, the compass and the map on the same step, including indoors.
export function surveyGoal(game){
  const {p,goals}=game
  if(p.boss)return ['Survey complete',null]
  if(!p.letter)return ['Find the survey log',goals.village,'letter']
  if(!p.cave)return ['Solve the cave seal',goals.cave,'cave']
  if(!p.dungeon)return ['Solve the vault seal',goals.dungeon,'dungeon']
  return ['Defeat '+game.w.boss,goals.dungeon,'guardian']
}
export function advanceSurveyPin(game){
  const {s}=game
  if(!onFrontier(s)||s.pin?.quest!=='local')return
  const [title,pos]=surveyGoal(game)
  if(!pos)s.pin=null
  else Object.assign(s.pin,{title,i:pos[0],j:pos[1]})
}
export function vaultHint(game){
  if(game.p.boss)return 'Defeated · See Dungeons for rematches'
  if(game.p.dungeon)return 'Awake · Enter the vault'
  return onFrontier(game.s)?'Sealed · '+surveyGoal(game)[0]:'Sealed · Follow J → Story'
}
export function chapterGoal(game){
  const {s}=game,e=currentChapter(s),m=chapter(game)
  if(!e)return ['Explore the star sea',null]
  if(!m){
    const p=pad(s)
    return [!s.gear.warp?'Craft the warp drive':'Travel to '+placeName(e.world),[p.i,p.j],'ship']
  }
  const left=e.count?' · '+Math.min(s.journey.count,e.count)+'/'+e.count:''
  const title=e.boss&&s.changes[m.id+'-chief']?'Search the fallen':e.name+left
  return [title,m.pos,e.guardian?'guardian':e.depth?(e.place==='ruins'?'dungeon':'cave'):'letter']
}
function inside(game,e){
  return e.depth?game.zone.depth===e.depth:e.guardian?game.s.inside==='dungeon':!game.s.inside
}
export function chapterTarget(game){
  const {zone:z,s}=game,m=chapter(game)
  if(onFrontier(s)&&s.pin?.quest==='local'){
    if(!game.isPinnedHere())return s.inside?z.objects.find(o=>o.exit):null
    const kind=surveyGoal(game)[2],door=kind==='guardian'?'dungeon':kind
    const mark=z.objects.find(o=>!o.gone&&(!s.inside?o.kind===door&&!o.saga:
      s.inside!==door?o.exit:kind==='guardian'?o.boss:o.puzzle===door))
    if(mark)return {...mark,pin:true}
  }
  if(s.pin?.r===s.r&&!s.inside)return
  if(!m||!here(game,m)){
    if(z.depth)return z.objects.find(o=>!o.gone&&o.champion)
    if(s.inside==='dungeon'){
      const boss=z.objects.find(o=>!o.gone&&(o.champion||o.boss))
      if(boss?.champion||boss&&game.p.dungeon)return boss
      if(boss&&onFrontier(s)&&game.p.cave)return z.objects.find(o=>o.puzzle==='dungeon')
    }
    return s.inside?z.objects.find(o=>o.exit):null
  }
  const e=m.entry
  if(!inside(game,e)){
    if(s.inside&&!z.depth)return z.objects.find(o=>o.exit)
    return z.objects.find(o=>e.guardian?o.kind==='dungeon':z.depth<e.depth?(z.depth?o.deeper:o.expedition):o.exit)
  }
  if(e.guardian)return z.objects.find(o=>o.boss&&!o.gone)
  const guards=z.objects.find(o=>o.guardPost===m.id&&!o.gone)
  if(guards)return guards
  // Keep investigations in the indicated district. The names of the three
  // switches are visible in the scene, but the player has to work out the order.
  const objects=z.objects.filter(o=>o.saga===m.id&&!o.gone)
  if(e.stealth)return objects.find(o=>!!o.fuse!==!!(z.blackout>game.time))
  if(e.sequence)return objects.sort((a,b)=>distance(s,a)-distance(s,b))[0]
  return objects[0]
}

function opposition(game,m,locate){
  const {s,zone:z}=game,{entry:e,id}=m
  const a=s.journey
  if(e.boss){
    const key=id+'-chief'
    if(!s.changes[key]&&!z.objects.some(o=>o.id===key)){
      const p=locate(z,0,-73)
      z.objects.push(storyEnemy(e.boss,key,p.x,p.y,id))
    }
    return
  }
  if(!e.waves||a.count>=e.waves)return
  const pack=squads.get(e)
  const hostility=Object.values(a.rep).filter(k=>k<=-15).length
  const aid=Object.values(a.rep).filter(k=>k>=20).length
  const reinforcement=e.act>=4&&aid>=2?1:0
  const size=Math.max(1,2+Math.floor(e.act/2)+(a.count%2)+Math.min(1,hostility)-reinforcement-Number(!!relief(a,e))+
    Number(e.place==='village'&&a.choices.child==='fight'&&e.act===0))
  for(let i=0;i<size;i++){
    const key=id+'-'+a.count+'-'+i
    if(s.changes[key]||z.objects.some(o=>o.id===key))continue
    const native=pack[(i+a.count)%pack.length]
    const {x,y}=locate(z,[-95,96,5,-149,144,-58][i],i%2?82:-77)
    const hp=Math.ceil((native.hp+(e.act===0&&m.step>4?125:0))*(1+.12*a.count))
    z.objects.push({id:key,guardPost:id,native,x,y,homeX:x,homeY:y,kind:native.kind,
      hp,max:hp,phase:i,element:native.element,v:s.r,alert:game.time+30})
  }
}
// Quest objects live outside the numbered generation stream. They are
// re-created on arrival, so an ordinary chest or letter can never replace one.
function locate(z,x,y){
  for(let d=0;d<160;d+=10)for(let j=-d;j<=d;j+=10)for(let i=-d;i<=d;i+=10){
    if(Math.max(Math.abs(i),Math.abs(j))!==d)continue
    const a=x+i,b=y+j
    if(Math.abs(a)>201||Math.abs(b)>140||occupiedBase(z,a,b,12))continue
    if(z.cavern&&depthAt(z.cavern,a,b)<18)continue
    if(!z.inside&&(terrainBlock(z,a,b)||landscape(z,a,b)==='water'))continue
    if(z.objects.some(o=>!o.gone&&Math.hypot(o.x-a,o.y-b)<25))continue
    return {x:a,y:b}
  }
  return {x:0,y:26}
}
const patrolSeconds={alarm:3,blackout:12}
function startPatrolTimer(game,mode){
  const {s,zone:z}=game,seconds=patrolSeconds[mode]
  // The region and game.time are rebuilt during online corrections. Save
  // the deadline against the pilot's persistent simulation clock.
  s.journey.patrol={step:s.journey.step,mode,until:s.huntTime+seconds}
  z.patrolUntil=mode==='alarm'?game.time+seconds:0
  z.blackout=mode==='blackout'?game.time+seconds:0
}
export function stageChapter(game){
  const {s,zone:z}=game
  const m=chapter(game)
  const local=m&&here(game,m)&&inside(game,m.entry)
  const post=local?m.id:null
  if(z.missionId!==post){
    z.missionId=post
    z.hold=z.patrolUntil=z.blackout=0
    const p=s.journey.patrol
    if(local&&m.entry.stealth&&p?.step===m.step&&Object.hasOwn(patrolSeconds,p.mode)&&Number.isFinite(p.until)){
      const left=Math.min(patrolSeconds[p.mode],p.until-s.huntTime)
      if(left>0)z[p.mode==='alarm'?'patrolUntil':'blackout']=game.time+left
    }
  }
  // Reading unrelated mail or tracking treasure must not heal a live boss.
  z.objects=z.objects.filter(o=>!o.saga&&!o.cacheId&&(!o.guardPost||o.guardPost===post&&!o.gone))
  placeTreasure(game,locate)
  if(!local)return
  const e=m.entry
  if(e.guardian)return
  if(e.stealth){
    // Wind down both lamps at the fuse box before slipping through the door.
    z.objects.push({id:m.id+'-fuse',kind:'shrine',saga:m.id,fuse:true,v:0,
      ...locate(z,-99,54),prompt:'Cut the current'})
  }
  const a=s.journey
  const order=e.sequence?[[2,0,1],[1,2,0],[1,0,2]][(s.seed+m.step)%3]:[0]
  for(const [i,index] of order.entries()){
    const pos=e.sequence?[[-86,36],[91,-29],[12,-105]][i]:
      e.stealth?[72,-98]:e.place==='harbor'&&e.world===0?[-46,-40]:[36,44]
    const prompt=e.sequence?e.sequence[index]:e.treasure?'Open treasury':e.stealth?'Slip inside':e.options?'Decide · '+e.name:'Story · '+e.name
    z.objects.push({id:m.id+'-'+i,kind:e.treasure?'chest':e.sequence?'shrine':e.options?'villager':'letter',
      saga:m.id,index,v:0,...locate(z,...pos),prompt,
      ...(e.options?{citizen:{id:e.world,variant:(m.step+1)*1379}}:{}),gone:!!e.sequence&&index<a.count})
  }
  opposition(game,m,locate)
}

export function charge(game,kind,data){
  const {s}=game
  advanceOrder(game,kind,data)
  const m=chapter(game)
  if(!m)return
  const e=m.entry
  if(e.work&&e.work===(kind==='harvest'?data.type:kind)&&s.journey.count<e.count){
    s.journey.count++
    game.emit('toast',e.name+' · '+s.journey.count+'/'+e.count)
  }
}
function note(game,e){
  const c=game.s.journey.choices
  if(e.name==='The village that burns')return {hide:'The girl hides in a flour cart. Leth promises to keep her safe.',custody:'Ives brings the girl back. She will only speak to him.',fight:'Your stand drew an extra patrol into the village.'}[c.child]
  if(e.name==='Bread for the displaced')return c.fire==='stores'?'The grain you saved feeds the camp. The children study in a tent.':c.fire==='school'?'The teacher hands you a drawing of the raider. The cupboards are bare.':'The prisoner identifies the man who lit the first roof.'
  if(e.name==='A street of helmets')return c.siege==='lift'?'The rescued miners arrive with stretchers.':'The city walls stand. Names of the buried hang on the gates.'
  if(e.name==='The mirror crossing')return c.father==='engineer'?'The engineer promises to wake your father.':'Your father walks with a cane. He still calls you by your childhood nickname.'
  if(e.name==='A sister in uniform')return c.broadcast==='public'?'Every face around her is on a wanted poster.':'Vee has kept the names of the fleet out of the imperial registers.'
  return ''
}

export function unitedNeeds(s){
  const a=s.journey
  return [
    [Object.values(a.rep).every(v=>v>=20),'Earn 20 standing with each order'],
    [a.orders.research>=5,'Recover five blueprints from buried caches'],
    [Object.values(s.surfaces||{}).some(p=>Object.values(p.ocean||{}).some(v=>v&4)),'Restore a submerged city'],
    [alliedSettlement(s.campaign||s,0),'Establish an allied kingdom in Bloomreach']
  ].filter(([ok])=>!ok).map(([,text])=>text)
}
export function outcome(s){
  const a=s.journey,c=a.choices
  return (endings[a.ending]?.[1]||'')+'\n\n'+(c.father==='family'?'Your father sits beside you on the last crossing.':'The engineer wakes the sleeping city, one bed at a time.')+
    (c.key==='nell'?' Nell keeps the key beside her heart.':' Ives seals the key in the crown vault.')+
    (c.forge==='miners'?' The furnace crews elect their first speaker.':' The old factory whistles sound at dawn.')+
    ' You can revisit every route from the hour before the bell.'
}
function finish(game,m,value){
  const {s}=game,a=s.journey,e=m.entry
  if(chapter(game)!==m)return
  if(e.options){
    const option=e.options.find(o=>o[1]===value)
    if(!option)return
    const [,,ally,rival]=option
    a.choices[e.key]=value
    a.rep[ally]=Math.min(100,a.rep[ally]+12)
    a.rep[rival]=Math.max(-100,a.rep[rival]-6)
  }
  if(e.final){
    if(!Object.hasOwn(endings,value)||value==='united'&&unitedNeeds(s).length)return
    a.ending=value
    s.ended=true
  }
  delete a.patrol
  a.step++
  a.count=0
  s.pin=null
  const next=currentChapter(s)
  if(next?.guardian)game.openStoryVault(next.world)
  const {xp,...items}=chapterReward(e)
  game.xp(xp)
  for(const [id,count] of Object.entries(items))game.gain(id,count)
  game.restage()
  game.sound('level')
  game.emit('save')
  const msg=(e.options?replies[value]:e.text)+'\n\n+'+rewardText(e)+
    (e.options?'\n'+orders[e.options.find(o=>o[1]===value)[2]]+' +12 · '+orders[e.options.find(o=>o[1]===value)[3]]+' −6':'')
  if(e.guardian)return msg+'\n\n'+game.goal()[0]
  game.dialog(e.final?endings[value][0]:e.name,e.final?outcome(s):msg+'\n\nNext · '+game.goal()[0],undefined,
    {scene:{kind:sceneOf(e),label:acts[e.act][0],phase:'Chapter '+(m.step+1)}})
}
export function guardianFall(game){
  const m=chapter(game)
  if(m?.entry.guardian&&here(game,m)&&inside(game,m.entry))return finish(game,m)
}

export function sceneOf(e){
  return e.depth?'dungeon':e.place==='harbor'?'harbor':e.guardian?'dungeon':e.place==='village'?'village':
    e.boss?'ruins':e.stealth?'watchpost':e.waves?'camp':'city'
}
export function objective(game){
  const {s}=game,e=currentChapter(s)
  if(!e)return 'Continue exploring the open routes.'
  if(address(s)!==e.world)return (driveLock(s)||!s.gear.warp?'Fit the warp drive. ':'')+
    'Take off and ascend. In Chart, select '+placeName(e.world)+(e.world>=4?' and land from orbit.':' and choose Warp.')+
    ([11,14].includes(e.world)?' Buy a gas mask in Ship → Kit first.':'')
  if(e.boss&&s.changes[chapter(game).id+'-chief'])return storyAftermath(e.depth)
  const profile=e.boss?storyBosses[e.boss]:e.guardian?realmBosses[e.world]:null
  const extra=profile?'\n'+profile.name+' · '+profile.hp.toLocaleString('en-US')+' HP · '+profile.cue:
    e.waves?'\nHold the marked circle for 8 seconds per wave and defeat its attackers. '+relief(s.journey,e):
    e.stealth?'\nAvoid the beams. Cut power at the marked fuse box, then reach the door within 12 seconds.':
    e.sequence?'\nActivate all three marked switches in person. A mistake resets the circuit.':
    e.kit==='sub'?'\nIn orbit, open Ship → Kit. Bring 160 crowns, 12 ore, 4 aether and 1 star glass. Finish a planet survey for star glass.':
    e.kit==='dive'?'\nIn orbit, open Ship → Kit. Bring 45 crowns, 4 ore and 1 aether. A submarine also includes the suit.':''
  return e.task+extra
}

export function storyAftermath(depth){
  return (depth?'Clear the remaining enemies on floor B'+depth+'. ':'')+
    'Return to the marked story site and choose Search the fallen.'
}

export function readChapter(game,o){
  if(o.cacheId)return readTreasure(game,o)
  const {s,zone:z}=game,m=chapter(game)
  if(!m||m.id!==o.saga||o.gone||!z.objects.includes(o)||distance(s,o)>46)return
  const e=m.entry,a=s.journey
  const current=()=>game.s===s&&game.zone===z&&z.objects.includes(o)&&chapter(game)===m&&distance(s,o)<=46
  const warn=msg=>game.emit('toast',msg)
  if(z.objects.some(t=>t.guardPost===m.id&&!t.gone))return warn('Defeat the marked attackers')
  if(e.waves&&a.count<e.waves)return warn('Stay inside the gold circle to secure the post')
  if(e.depth&&z.objects.some(t=>!t.gone&&monsters.includes(t.kind)))return warn('Clear this floor before opening the vault')
  if(e.sequence){
    if(o.index!==a.count){
      a.count=0;game.sound('hurt');game.restage();game.emit('save')
      return warn('Circuit reset · '+e.task)
    }
    a.count++
    if(a.count<3){
      o.gone=true;game.sound('warp');game.emit('save')
      return warn(o.prompt+' · '+a.count+'/3')
    }
    return finish(game,m)
  }
  const issue=e.work&&a.count<e.count?e.task+' ('+a.count+'/'+e.count+')':
    e.kit&&!s.space?.kit?.[e.kit]?e.task:e.water&&!Object.values(s.ocean||{}).some(flags=>flags&e.water)?e.task:''
  if(issue)return game.dialog(e.name,issue)
  if(e.stealth){
    if(z.patrolUntil>game.time)return warn('Alarm · Wait '+Math.ceil(z.patrolUntil-game.time)+'s out of the light')
    if(o.fuse){
      startPatrolTimer(game,'blackout')
      game.sound('warp')
      return warn('Lights out · Reach the entrance within 12s')
    }
    if(!(z.blackout>game.time))return warn('Cut the current at the fuse box first')
  }
  const price=()=>Object.entries(ingredientPlan(s,e.cost||{}))
  const afford=()=>price().every(([k,n])=>s.bag[k]>=n)
  const pay=()=>{if(!current()||!afford())return;for(const [k,n] of price())game.gain(k,-n);finish(game,m)}
  const choices=e.final?Object.entries(endings).filter(([k])=>k!=='united'||!unitedNeeds(s).length)
    .map(([k,[name]])=>[name,()=>current()&&finish(game,m,k)]):
    e.options?e.options.map(([name,v,ally])=>[name+' · '+orders[ally],()=>current()&&finish(game,m,v)]):
    afford()?[[e.cost?'Fit parts':e.treasure?'Take treasure':e.boss?'Search the fallen':'Continue',pay]]:[]
  choices.push(['Return later',()=>{}])
  const extra=e.cost?price().map(([k,n])=>game.itemName(k)+' '+s.bag[k]+'/'+n).join(' · '):
    e.final?unitedNeeds(s).join('\n'):note(game,e)
  game.dialog(e.name,(e.options||e.final?e.text:objective(game))+(extra?'\n\n'+extra:''),choices,
    {scene:{kind:sceneOf(e),label:acts[e.act][0],phase:'Chapter '+(a.step+1)}})
}

const lamps=[[-114,-32,1],[110,67,-1]]
// Both the overlay and detection sweep around the entrance. The fuse box
// is usually the first mission object in the region.
function beams(game){
  const {zone:z,s}=game
  if(z.blackout>game.time)return []
  const door=z.objects.find(o=>o.saga&&!o.fuse&&!o.gone)
  if(!door)return []
  return lamps.map(([x,y,d])=>({
    x,y,radius:179,halfAngle:.21,
    a:Math.atan2(door.y-y,door.x-x)+Math.sin(s.huntTime*.86*d+x)*1.37
  }))
}
export function tickChapter(game,dt){
  const {s,zone:z}=game,e=currentChapter(s)
  if(!e||(!e.waves&&!e.stealth)||s.inside||e.world!==address(s))return
  const o=z.objects.find(obj=>obj.saga&&!obj.gone)
  if(!o)return
  const a=s.journey
  if(e.stealth){
    if(z.patrolUntil>game.time||z.blackout>game.time||game.dash>0)return
    for(const b of beams(game)){
      const dx=s.x-b.x,dy=s.y-b.y
      if(Math.hypot(dx,dy)<b.radius&&Math.cos(Math.atan2(dy,dx)-b.a)>Math.cos(b.halfAngle)){
        startPatrolTimer(game,'alarm')
        game.emit('toast','Spotted! Move out of the light · 3s')
        game.takeHit(5+e.act*5,'bolt')
        break
      }
    }
  }else if(a.count<e.waves){
    if(distance(s,o)<67)z.hold=Math.min(8,(z.hold||0)+dt)
    if(z.hold>=8&&!z.objects.some(t=>t.guardPost&&!t.gone)){
      a.count++;z.hold=0
      game.emit('toast',a.count===e.waves?'Secured · Inspect the post':'Wave '+(a.count+1)+' / '+e.waves)
      game.restage();game.emit('save')
    }
  }
}
export function paintChapter(game,g,ox,oy){
  const {s,zone:z}=game,e=currentChapter(s)
  const objectives=z.objects.filter(o=>(o.saga||o.cacheId)&&!o.gone)
  if(!objectives.length)return
  g.save()
  g.translate(ox,oy)
  if(e?.stealth)for(const b of beams(game)){
    const alarm=z.patrolUntil>game.time
    g.fillStyle=alarm?'#ff37435e':'#ffcf4660'
    g.beginPath();g.moveTo(b.x,b.y);g.arc(b.x,b.y,b.radius,b.a-b.halfAngle,b.a+b.halfAngle);g.closePath();g.fill()
    // Keep the actual edge readable over both snow and dark paving.
    g.lineWidth=2.5;g.strokeStyle='#381b4280';g.stroke()
    g.lineWidth=1;g.strokeStyle=alarm?'#ff837b':'#fff493';g.stroke()
    g.fillStyle='#fff7b1';g.fillRect(b.x-3,b.y-3,7,7)
  }
  for(const o of objectives){
    let text=o.cacheId?'Buried cache':e.sequence?o.prompt:e.options?'Decision':e.treasure?'Treasury':'◆'
    if(!o.cacheId&&e.stealth){
      text=z.patrolUntil>game.time?'Alarm · '+Math.ceil(z.patrolUntil-game.time)+'s':
        o.fuse?(z.blackout>game.time?'Off · '+Math.ceil(z.blackout-game.time)+'s':'Fuse box'):
        z.blackout>game.time?'Enter · '+Math.ceil(z.blackout-game.time)+'s':'Locked'
    }else if(!o.cacheId&&e.waves&&s.journey.count<e.waves){
      g.strokeStyle='#ffe281';g.lineWidth=2;g.fillStyle='#ffd58b30'
      g.beginPath();g.arc(o.x,o.y,67,0,Math.PI*2);g.fill();g.stroke()
      text='Hold '+Math.floor(z.hold||0)+'/8s · '+(s.journey.count+1)+'/'+e.waves
    }
    g.font='15px Jersey';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#25182b';g.fillStyle='#ffe796'
    const y=o.y-(e?.waves&&!o.cacheId?75:30)+Math.sin(game.time*3)*2
    g.strokeText(text,o.x,y);g.fillText(text,o.x,y)
  }
  g.restore()
}

import {hash,monsters} from './world.js'
import {weather} from './climate.js'
import {wards} from './districts.js'
import {bloodMoon,fireDistance,generatorPoint,nightRules} from './night.js'
import {crackArmor} from './bosses.js'
import {icon} from './art/icons.js'

// Persistent bars range from 0 to 100. Hunger, thirst and exhaustion measure
// need, while temperature measures exposure from freezing (0) to burning (100).
// Encounter clocks and pending strikes belong only to the running Game.
const clamp=(n,max=100)=>Math.min(max,Math.max(0,n))
const number=(n,fallback,max=100)=>Number.isFinite(n)?clamp(n,max):fallback
const rank=(game,name)=>Math.max(1,game.rank?.(name)||1)
const train=(game,name,xp)=>game.train?.(name,xp)
const equipment=['cloak','mantle','suit','lantern','dynamo']
const elements=['frost','spark','fire']
export const colors={frost:'#95f9ff',spark:'#ffef77',fire:'#ff8c56',air:'#adffdf',earth:'#c9df81',
  water:'#57bcff',ice:'#a0f4ff',firewave:'#ff6238',death:'#c68dff',hell:'#ff3656',heaven:'#fff2a1'}
const affinityOf=element=>({ice:'frost',water:'frost',firewave:'fire',hell:'fire'})[element]||element
const tools=['sword','bow','gun','staff']
const town=z=>!!(z.shop||z.cabin||(!z.inside&&(z.estateName||z.type==='harbor'||wards.includes(z.type))))
const underground=z=>z.inside==='cave'||z.inside==='dungeon'||z.depth>0
const protective={fire:'mantle',frost:'cloak',spark:'suit'}
const outfits={cloak:'Fleece cloak',mantle:'Heat mantle',suit:'Pressure suit',none:'Travel clothes'}
const A=game=>game.s.adventure

export function initAdventure(s){
  const old=s.adventure||{}
  const supplies=(key,n,max)=>Math.floor(number(old[key],n,max))
  const a=s.adventure={
    hunger:number(old.hunger,0),thirst:number(old.thirst,0),temperature:number(old.temperature,50),
    exhaustion:number(old.exhaustion,0),oxygen:number(old.oxygen,100),
    stamina:number(old.stamina,100),mana:number(old.mana,100),
    water:supplies('water',3,3),rations:supplies('rations',2,12),air:supplies('air',1,5),
    torch:number(old.torch,0,180),stealth:old.stealth===true,
    element:elements.includes(old.element)?old.element:'cycle',
    kit:Object.fromEntries(equipment.map(k=>[k,old.kit?.[k]===true])),
    condition:Object.fromEntries(tools.map(k=>[k,number(old.condition?.[k],100)])),
    edge:supplies('edge',0,20),generator:null
  }
  a.outfit=['cloak','mantle','suit'].includes(old.outfit)&&a.kit[old.outfit]?old.outfit:'none'
  a.light=a.kit.lantern&&old.light==='lantern'?'lantern':a.torch>0?'torch':'none'
  const g=old.generator
  if(a.kit.dynamo&&g&&Number.isInteger(g.r)&&g.r>=0&&g.r<=3&&Number.isInteger(g.i)&&Number.isInteger(g.j)&&
    Math.abs(g.i)<=1e7&&Math.abs(g.j)<=1e7&&Number.isFinite(g.x)&&Number.isFinite(g.y)&&
    Math.abs(g.x)<=280&&Math.abs(g.y)<=220&&typeof g.inside==='string'&&/^(|cave|dungeon|deep[1-5]|moon)$/.test(g.inside)){
    a.generator={r:g.r,i:g.i,j:g.j,x:g.x,y:g.y,inside:g.inside}
  }
  return a
}

export function nourish(game,n=35){
  const a=A(game)
  a.hunger=clamp(a.hunger-n)
  a.exhaustion=clamp(a.exhaustion-n*.25)
}
export function rest(game){
  const a=A(game)
  a.exhaustion=0;a.mana=a.stamina=a.oxygen=100;a.temperature=50;a.stealth=false
  game.guardUntil=0;game.envDamageAt=game.time+12
}
const powered=g=>(generatorPoint(g.s)?.d??Infinity)<=nightRules.shelter
const byFire=g=>fireDistance(g)<=nightRules.shelter
function waterSource(g){
  return town(g.zone)||powered(g)||g.ground==='water'||weather(g.s)==='rain'
}
export function storm(game){
  const {s,zone:z}=game
  if(s.inside||town(z)||s.minutes<540)return ''
  const sky=weather(s)
  if(sky==='clear'||sky==='mist')return ''
  const watch=Math.floor(s.minutes/90)
  if(hash(s.seed,watch,s.i,s.j,s.r,825)%3!==0)return ''
  return sky==='ash'?'Cinder storm':sky==='snow'?'Blizzard':sky==='wind'?'Gale':'Thunderstorm'
}

function climate(game,sheltered,stormName){
  const {s,zone:z}=game,a=A(game)
  if(sheltered)return 50
  const sky=weather(s),night=s.minutes%1440<360||s.minutes%1440>1080
  let heat=z.moon?15:underground(z)?(s.r===1?83:34):[50,89,14,39][s.r]
  if(!s.inside){
    if(z.biome==='desert')heat+=19
    if(z.biome==='tundra')heat-=18
    if(night)heat-=6
    if(sky==='ash')heat+=6
    if(sky==='snow'||sky==='rain'||game.wet)heat-=8
    if(stormName)heat+=sky==='ash'?11:-10
  }
  if(a.outfit==='suit'&&z.moon)return 50
  if(a.outfit==='cloak')heat+=35
  if(a.outfit==='mantle')heat-=34
  if(a.light==='torch')heat+=5
  return clamp(heat)
}
function crisis(a){
  if(a.oxygen<22)return 'Low oxygen'
  if(a.temperature>=86)return 'Overheating'
  if(a.temperature<=14)return 'Freezing'
  if(a.thirst>=80)return 'Thirsty'
  if(a.hunger>=80)return 'Hungry'
  return a.exhaustion>=80?'Exhausted':''
}
const hazard=a=>a.oxygen<=0||a.temperature>=96||a.temperature<=4||a.thirst>=100||a.hunger>=100
export function pace(game){
  const a=A(game)
  return (a.stealth?.68:1)*(a.exhaustion>80?.85:1)*(game.guardUntil>game.time?.65:1)
}

// A storm strike tracks the marked floor point. Running away, stepping into
// a shelter or raising an elemental shield are all useful responses.
function stormStrike(g,name){
  const {zone:z,s,time:t}=g
  if(g.tempest&&(g.tempest.key!==z.key||!name)){
    g.tempest.fx.life=0;g.tempest=null;g.nextStrike=null
  }
  if(!name){g.nextStrike=null;return false}
  if(!g.tempest){
    g.nextStrike??=t+8
    if(t<g.nextStrike)return false
    const ttl=1.65,r=28,fx={x:s.x,y:s.y,zones:[{x:s.x,y:s.y,r}],ttl,life:ttl}
    g.tempest={key:z.key,fx,end:t+ttl}
    g.fx.push(fx);g.sound('bow')
  }
  if(t<g.tempest.end)return false
  const {x,y}=g.tempest.fx
  g.tempest=null;g.nextStrike=t+14
  const element=name==='Cinder storm'?'fire':name==='Blizzard'?'frost':'spark'
  g.fx.push({x,y,nova:28,ttl:.32,life:.32,color:colors[element]})
  g.sound('staff')
  return Math.hypot(x-s.x,y-s.y)<28&&g.takeHit(5,{element,storm:true,x,y})
}

export function tickAdventure(game,dt){
  const a=A(game),{s,zone:z,time:t}=game
  // The world clock can skip forward on inn sleep, meals or a bunk rest.
  // Needs advance only during play, never by the length of a time skip.
  if(s.minutes-(game.lastMinutes??s.minutes)>60)rest(game)
  game.lastMinutes=s.minutes
  const sheltered=town(z)||powered(game)||byFire(game)
  const severe=sheltered?'':storm(game)
  if(severe!==game.stormName&&severe)game.emit('toast',severe+'  ·  Dodge the red circles')
  game.stormName=severe
  const active=game.walking?1:.55
  if(!sheltered){
    a.hunger=clamp(a.hunger+dt*.11*active)
    a.thirst=clamp(a.thirst+dt*(a.temperature>76?.26:.17)*active)
  }
  a.exhaustion=clamp(a.exhaustion+dt*(sheltered?-.9:game.walking?.084:-.16))
  const airless=z.moon||z.depth>=3
  a.oxygen=clamp(a.oxygen+dt*(airless&&!sheltered?(a.outfit==='suit'?-.17:-.64):6))
  const desired=climate(game,sheltered,severe)
  const step=Math.min(Math.abs(a.temperature-desired),dt*(sheltered?3:severe?.95:.53))
  a.temperature+=step*Math.sign(desired-a.temperature)
  if(a.light==='torch'){
    a.torch=Math.max(0,a.torch-dt)
    if(!a.torch){a.light='none';game.emit('toast','Torch spent  ·  Open Survival to relight')}
  }
  const penalty=(a.exhaustion>80?.6:1)*(a.hunger>80?.72:1)*(a.thirst>80?.72:1)
  if(!(game.guardUntil>t))a.stamina=clamp(a.stamina+dt*16*penalty)
  a.mana=clamp(a.mana+dt*(6+Math.min(3,rank(game,'magic')*.08))*penalty)
  const warn=crisis(a)
  if(warn!==game.condition){
    game.condition=warn
    if(warn){game.warnUntil=t+5;game.emit('toast',warn+'  ·  Open Survival (X)')}
  }
  if(!sheltered&&hazard(a)){
    game.envDamageAt??=t+9
    if(t>=game.envDamageAt){
      game.envDamageAt=t+9
      if(game.takeHit(3,{exposure:true}))return true
    }
  }else game.envDamageAt=null
  return stormStrike(game,severe)
}

const dot=(g,o)=>{
  const x=o.x-g.s.x,y=o.y-g.s.y
  return (g.face[0]*x+g.face[1]*y)/(Math.hypot(x,y)||1)
}
export function target(game,near){
  // Shoulder-to-shoulder enemies can always be hit. At range, moving narrows
  // the aim cone and puts a foe ahead of the player first.
  let found,score=Infinity
  for(const e of near){
    if(e.gone||!monsters.includes(e.kind))continue
    const d=Math.hypot(e.x-game.s.x,e.y-game.s.y),aim=dot(game,e)
    if(d>16&&aim<(game.walking?.22:-.03))continue
    const cost=d*(1.4-.7*aim)
    if(cost<score){found=e;score=cost}
  }
  return found
}
export function guard(game){
  const a=A(game)
  if(game.fallen||game.victory||game.guardReady>game.time)return false
  if(a.stamina<14){game.emit('toast','Need 14 stamina');return false}
  a.stamina-=14;a.stealth=false
  game.guardUntil=game.time+.9;game.guardReady=game.time+1.25;game.parryUntil=game.time+.24
  game.sound('ui')
  return true
}
export function sneak(game){
  const a=A(game)
  a.stealth=!a.stealth
  game.guardUntil=0
  game.emit('toast',a.stealth?'Sneaking  ·  Strike an unaware foe from behind':'Walking normally')
  game.sound('ui');game.emit('save')
}
export function spend(game,tool,special=false,art){
  const a=A(game),spell=tool==='staff'
  const cost=special?(spell?24:20):art?.cost??({sword:4,gun:2,bow:4,staff:7,dodge:16}[tool]||0)
  const bar=spell?'mana':'stamina'
  if(a[bar]<cost){
    if(!(game.tiredUntil>game.time)){game.emit('toast','Need '+cost+' '+bar);game.tiredUntil=game.time+1}
    return false
  }
  a[bar]-=cost
  game.guardUntil=0
  if(tool==='dodge'){a.stealth=false;return true}
  if(spell&&(!art||art.element==='cycle')){
    const cycle=game.cycle||0
    game.castElement=a.element==='cycle'?elements[cycle]:a.element
    game.cycle=(cycle+1)%3
  }
  if(tools.includes(tool)){
    const old=a.condition[tool]
    a.condition[tool]=clamp(old-(special?1.2:tool==='gun'?.28:.45))
    if(old>20&&a.condition[tool]<=20)game.emit('toast','Worn '+tool+'  ·  Repair in Survival')
  }
  return true
}
function elementOf(g,e){
  if(!e)return ''
  if(e.element)return e.element
  if(e.kind==='guardian')return ['','fire','frost','spark'][g.s.r]
  return {demon:'fire',wraith:'frost',bat:'spark',slime:''}[e.kind]||''
}
export function incoming(game,base,source){
  const a=A(game)
  if(source?.exposure)return base
  const bolt=source==='bolt'?game.lastBolt:null
  let e=bolt?.caster||source
  const element=elementOf(game,e)
  const resisted=protective[element]===a.outfit
  let force=base*(resisted?.55:1)
  if(e?.blood)force+=2
  a.stealth=false
  if(!source||e?.storm||!(game.guardUntil>game.time))return force
  const facing=bolt?-game.face[0]*bolt.dx-game.face[1]*bolt.dy:dot(game,e)
  if(facing<-.04)return force
  const perfect=game.time<game.parryUntil
  game.guardUntil=0
  if(perfect){
    if(e&&typeof e==='object'&&!e.boss&&!e.champion){e.stunned=1.15;e.pose=e.state=''}
    game.riposteUntil=game.time+2
    game.hurt=.32
    game.pop(game.s,'Parry!','#ffed95');game.sound('mine')
    train(game,'defense',6)
    return 0
  }
  game.pop(game.s,'Block','#affaff')
  train(game,'defense',2)
  return force*.3
}
export function outgoing(game,e,damage,tool,castElement){
  const a=A(game)
  const skill=tool==='sword'?'swordsmanship':tool==='staff'?'magic':'archery'
  let force=damage*(.65+.35*Math.min(1,(a.condition[tool]??100)/25))
  let shatter=false
  if(a.stealth&&tool==='sword'&&!e.boss&&!e.champion&&!(e.alert>game.time)){
    const dx=game.s.x-e.x,dy=game.s.y-e.y
    const behind=dx*(e.lookX??(e.facing===3?-1:1))+dy*(e.lookY||0)<0
    if(behind){
      force*=2.6
      game.pop({...e,y:e.y-14},'Backstab','#ffde84');train(game,'stealth',8)
    }
  }
  a.stealth=false
  if(tool==='sword'&&a.edge>0){force*=1.24;a.edge--}
  if(game.riposteUntil>game.time){
    force*=1.65;shatter=true
    game.riposteUntil=0
  }
  if(tool==='staff'){
    const element=affinityOf(castElement||game.castElement||(a.element==='cycle'?'frost':a.element))
    const affinity=elementOf(game,e)
    const weak={fire:'frost',frost:'spark',spark:'fire'}[affinity]
    force*=element===affinity?.72:element===weak?1.4:1
    const pair=e.infusion&&e.infusion.until>game.time?[e.infusion.type,element].sort().join('/'):''
    const reaction={'fire/frost':'Steam break','frost/spark':'Flash freeze','fire/spark':'Plasma'}[pair]
    if(reaction){
      force*=reaction==='Plasma'?1.9:1.42
      if(reaction==='Flash freeze')e.stunned=Math.max(1.1,e.stunned||0)
      shatter=reaction==='Steam break'
      game.pop({...e,y:e.y-14},reaction,colors[element])
      game.fx.push({x:e.x,y:e.y-12,nova:24,color:colors[element],ttl:.35,life:.35})
    }
    if(element==='frost')e.chilledUntil=Math.max(e.chilledUntil||0,game.time+2)
    e.infusion={type:element,until:game.time+4}
  }
  train(game,skill,1)
  force=Math.max(1,Math.round(force))
  if(e.boss||e.champion)force=crackArmor(game,e,force,shatter)
  return force
}

const crafts={
  cloak:['Fleece cloak','feather',{flower:3,wood:1},'Warms by 35 and resists frost.','tailoring'],
  mantle:['Heat mantle','fire',{flower:2,ore:2},'Cools by 34 and resists fire.','tailoring'],
  suit:['Pressure suit','shield',{ore:3,crystal:1},'Uses less air, stabilizes lunar temperature and resists sparks.','tailoring'],
  torch:['Torch','fire',{wood:1},'Burns for three minutes. Adds a little warmth.','woodcutting'],
  lantern:['Lantern','sun',{ore:2,crystal:1},'Steady light with no fuel cost. Hunters can still find you.','engineering'],
  dynamo:['Field generator','warp',{wood:2,ore:3,crystal:2},'A portable shelter with a water tap, air pump and light. Move the unit to redeploy.','engineering'],
  air:['Spare oxygen','crystal',{crystal:1},'One canister restores 70 air. Carry up to five.','engineering'],
  rations:['Pack rations','shroom',{shroom:1,flower:1},'One meal restores 55 hunger. Carry up to twelve.','cooking']
}
const costs={wood:'wood',flower:'sunleaf',ore:'ore',crystal:'aether',shroom:'glowshroom',coin:'crowns'}
const price=cost=>Object.entries(cost).map(([k,n])=>n+' '+costs[k]).join(' · ')
const canBuy=(s,cost)=>Object.entries(cost).every(([k,n])=>s.bag[k]>=n)
const canDeploy=game=>!game.zone.shop&&!game.zone.cabin
function deploy(game){
  const {r,i,j,x,y,inside}=game.s
  A(game).generator={r,i,j,x:Math.round(x),y:Math.round(y),inside}
}
export function supply(game,name){
  const s=game.s,a=A(game)
  const pay=cost=>{
    if(!canBuy(s,cost))return false
    for(const [k,n] of Object.entries(cost))game.gain(k,-n)
    return true
  }
  if(name==='drink'){
    if(a.water<1||a.thirst<1)return false
    a.water--;a.thirst=clamp(a.thirst-55)
  }else if(name==='fill'){
    if(a.water===3||!waterSource(game))return false
    a.water=3
  }else if(name==='eat'){
    if(!(a.rations||s.workshop?.rations)||a.hunger<1)return false
    if(a.rations)a.rations--
    else s.workshop.rations--
    nourish(game,55)
  }else if(name==='snack'){
    if(a.hunger<1||!pay({shroom:1}))return false
    nourish(game,24)
    if(s.hp<game.max)game.heal(Math.min(14,game.max-s.hp))
  }else if(name==='breathe'){
    if(!a.air||a.oxygen>=99)return false
    a.air--;a.oxygen=clamp(a.oxygen+70)
  }else if(name==='hone'){
    if(a.edge>=20||!pay({ore:1}))return false
    a.edge=20;train(game,'smithing',4)
  }else if(name.startsWith('repair:')){
    const tool=name.slice(7)
    if(!tools.includes(tool)||a.condition[tool]>=100||!pay({ore:1}))return false
    a.condition[tool]=100;train(game,'smithing',3)
  }else if(name.startsWith('spell:')){
    const element=name.slice(6)
    if(![...elements,'cycle'].includes(element))return false
    a.element=element;game.cycle=0
  }else if(Object.hasOwn(crafts,name)){
    if(name==='dynamo'&&!canDeploy(game))return false
    if(name==='rations'&&a.rations>=12||name==='air'&&a.air>=5)return false
    if(name==='torch'&&(a.torch>0||a.kit.lantern))return false
    if(!a.kit[name]){
      const [,,cost,,skill]=crafts[name]
      if(!pay(cost))return false
      if(equipment.includes(name))a.kit[name]=true
      train(game,skill,6)
    }
    if(['cloak','mantle','suit'].includes(name))a.outfit=a.outfit===name?'none':name
    if(name==='dynamo')deploy(game)
    if(name==='torch'){a.light='torch';a.torch=180}
    if(name==='lantern'){a.torch=0;a.light=a.light==='lantern'?'none':'lantern'}
    if(name==='air'||name==='rations')a[name]++
  }else return false
  game.sound('ui');game.emit('save')
  return true
}
const node=(tag,text='',cls='')=>{
  const n=document.createElement(tag);n.textContent=text;n.className=cls
  return n
}
const names={sword:'Blade',gun:'Pulse pistol',staff:'Arc staff',bow:'Comet bow'}
const spells={cycle:'Cycle',fire:'Fire',frost:'Frost',spark:'Spark'}
export function adventurePanel(game,body,show,close){
  const s=game.s,a=A(game)
  const pct=n=>Math.round(n)+'%'
  const pages=['Needs','Kit','Combat','Spells']
  function button(label,fn,disabled=false,primary=false){
    const b=node('button',label,'action'+(primary?' primary':''))
    b.type='button';b.disabled=disabled
    b.onclick=()=>{if(!b.disabled&&b.isConnected&&game.s===s)fn()}
    return b
  }
  function draw(tab,scroll=0){
    body.replaceChildren()
    const nav=node('div','','tabs')
    for(const page of pages){
      const b=button(page,()=>draw(page))
      if(tab===page)b.className='current'
      nav.append(b)
    }
    body.append(nav)
    const note=text=>body.append(node('p',text,'desc'))
    const head=text=>body.append(node('h3',text))
    function row(pic,title,desc,buttons=[]){
      const line=node('div','','row'),info=node('div',title,'info')
      info.append(node('div',desc,'desc'));line.append(icon(pic),info)
      if(buttons.length===1)line.append(buttons[0])
      else if(buttons.length){
        const acts=node('div','','actions')
        acts.append(...buttons);info.append(acts)
      }
      body.append(line)
    }
    const use=(id,label,disabled=false,primary=false)=>button(label,()=>{
      if(supply(game,id))draw(tab,body.scrollTop)
    },disabled,primary)
    if(tab==='Needs'){
      const sheltered=town(game.zone)||powered(game)||byFire(game)
      const forecast=sheltered?'':storm(game)
      const trend=Math.round(climate(game,sheltered,forecast))
      head(crisis(a)||(sheltered?'Sheltered':forecast||'Field supplies'))
      if(bloodMoon(s))note('Blood moon · Reach a settlement, fire or generator before the hunters arrive.')
      row('shroom','Hunger · '+pct(a.hunger),a.rations+' packed · '+(s.workshop?.rations||0)+' workshop rations · '+s.bag.shroom+' glowshrooms',[
        use('eat','Eat ration',!(a.rations||s.workshop?.rations)||a.hunger<1),use('snack','Eat shroom',!s.bag.shroom||a.hunger<1)])
      row('fish','Thirst · '+pct(a.thirst),'Flask '+a.water+'/3 · Refill in town, by a generator, in rain or standing in water.',[
        use('drink','Drink',!a.water||a.thirst<1),use('fill','Refill',a.water===3||!waterSource(game))])
      row('heart','Oxygen · '+pct(a.oxygen),a.air+' canisters · Vesper and floors B3–B5 use air.',[use('breathe','Use air',!a.air||a.oxygen>=99)])
      row('fire','Temperature · '+Math.round(a.temperature)+'/100',outfits[a.outfit]+' · Trending toward '+trend+'. Aim for 50. Extreme cold or heat causes damage.')
      row('boots','Exhaustion · '+pct(a.exhaustion),'Stop moving to recover. Rest by a fire or in a bunk for a full recovery.')
      note('Open Kit to pack rations, craft air and equip clothing. Survival pressure stops near a fire, indoors in town and at powered camps.')
    }else if(tab==='Kit'){
      note('You carry '+price(Object.fromEntries(['wood','ore','crystal','flower','shroom'].map(k=>[k,s.bag[k]]))))
      for(const [id,[title,pic,cost,desc]] of Object.entries(crafts)){
        const owned=a.kit[id]
        let label=owned?'Equip':'Craft',blocked=!owned&&!canBuy(s,cost)
        let detail=desc
        if(owned&&a.outfit===id)label='Remove'
        if(id==='lantern'&&owned)label=a.light==='lantern'?'Switch off':'Light'
        if(id==='dynamo'){
          blocked||=!canDeploy(game)
          if(owned)label='Move here'
          if(!canDeploy(game))detail='Leave this room before deploying.'
          else if(a.generator)detail+=' Deployed at '+a.generator.i+', '+(-a.generator.j)+'.'
        }
        if(id==='torch'){
          if(a.kit.lantern)continue
          if(a.torch){blocked=true;label=Math.ceil(a.torch)+' s'}
        }
        if(id==='air')blocked||=a.air>=5
        if(id==='rations')blocked||=a.rations>=12
        if(!owned)detail+=' '+price(cost)
        row(pic,title,detail,[use(id,label,blocked)])
      }
    }else if(tab==='Combat'){
      head('Stamina '+pct(a.stamina)+' · Mana '+pct(a.mana))
      note('Face the foe. R guards for 0.9 seconds. Catch a hit in the first 0.24 seconds to parry, then strike within two seconds. A parry breaks armor faster.')
      note('Move to aim. V quiets your steps. Approach from behind before a foe spots you and strike with your sword for a backstab.')
      body.append(button(a.stealth?'Stop sneaking':'Sneak',()=>{sneak(game);close()},false,true))
      head('Maintenance')
      row('sword','Sharp edge · '+a.edge+' hits','One ore · +24% blade power for the next 20 hits.',[use('hone','Sharpen',!s.bag.ore||a.edge>=20)])
      for(const k of tools){
        if(k==='bow'&&!s.gear.bow)continue
        row(k,names[k]+' · '+Math.floor(a.condition[k])+'%','Below 25% weapon power falls. Repair for one ore.',[use('repair:'+k,'Repair',s.bag.ore<1||a.condition[k]>=100)])
      }
    }else{
      head('Arc staff · '+spells[a.element])
      body.append(button('Book of Magic',()=>game.emit('panel','grimoire'),false,true))
      note('These settings apply to the Arc staff. A cast costs 7 mana. Starfall costs 24. Strike the same foe twice within four seconds to combine spells.')
      const buttons=node('div','','actions')
      for(const [id,name] of Object.entries(spells))buttons.append(use('spell:'+id,name,id===a.element,id===a.element))
      body.append(buttons)
      note('Cycle rotates through frost, spark and fire. Water and ice count as frost. Firewave and Hellfire count as fire. Hit demons with frost, wraiths with sparks and bats with fire.')
      row('crystal','Flash freeze','Frost + spark · Briefly stun the target.')
      row('fire','Plasma','Fire + spark · Deal 90% extra damage.')
      row('shield','Steam break','Fire + frost · Shatter guardian armor.')
    }
    body.scrollTop=scroll
  }
  draw('Needs')
}

const reducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const robe={
  cloak:['#eafaff','#8cc8ef','#447aca','#464885'],
  mantle:['#fff1ac','#f9a44e','#d04855','#772f58'],
  suit:['#cefff5','#65dfd7','#1b8499','#3a406f']
}
const fieldKit={
  generator:[
    '....T....','....D....','...LDL...','..SWWWS..','.DNSSSND.','HDHHHHHDH',
    'SNTTTTTNS','SNTWWWTNS','HNLLLLLNH','HDDNSNDDH','NHHNNNHHN'
  ],
  torch:['.NHHHN.','..NYN..','..NHN..','..NHN..','..NHN..','...N...'],
  lantern:['..HHH..','.HYNYH.','.HWWWH.','.HTWTH.','.HLTLH.','.HNNNH.','..YHY..']
}
const fieldColors={N:'#21182f',D:'#433055',H:'#895057',Y:'#ffbd64',T:'#6bfff1',W:'#faffdb',L:'#277fa1',S:'#9ca1cd'}
function stamp(g,key,cx,cy){
  const pattern=fieldKit[key]
  const x=cx-Math.floor(pattern[0].length/2)
  for(let j=0;j<pattern.length;j++)for(let i=0;i<pattern[j].length;i++){
    const c=fieldColors[pattern[j][i]]
    if(c){g.fillStyle=c;g.fillRect(x+i,cy+j,1,1)}
  }
}
function pool(g,x,y,r,tint){
  const grad=g.createRadialGradient(x,y,0,x,y,r)
  grad.addColorStop(0,tint);grad.addColorStop(1,'transparent')
  g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
}
function wear(g,game,x,y,t){
  const {s}=game,a=A(game),side=s.dir===3?1:-1
  const shade=robe[a.outfit]
  if(shade){
    // Leave the blade hand free, with the longer hem streaming behind.
    for(const dir of [-1,1]){
      const len=dir===side?6:3
      for(let i=0;i<len;i++){
        const left=x+dir*(5+Math.floor(i*.38))-1
        g.fillStyle=shade[3];g.fillRect(left,y-11+i,3,2)
        g.fillStyle=shade[i===0?0:dir===side?1:2];g.fillRect(left,y-11+i,2,1)
      }
    }
    g.fillStyle=shade[2];g.fillRect(x-4,y-11,9,2)
    g.fillStyle=shade[0];g.fillRect(x-1,y-11,3,1)
    if(a.outfit==='suit'){
      g.fillStyle=shade[1];g.fillRect(x-3,y-25,7,1);g.fillRect(x+6*side,y-18,1,4)
    }
  }
  if(a.light==='none')return
  const lx=x+11*side
  g.fillStyle='#ffbd64';g.fillRect(Math.min(lx,x+5*side),y-8,6,1)
  if(a.light==='lantern'){
    stamp(g,'lantern',lx,y-11)
    pool(g,lx,y-8,18,'#8effff47')
  }else{
    stamp(g,'torch',lx,y-12)
    const v=Math.floor(t*9)%3
    g.fillStyle='#fd6437';g.fillRect(lx-2,y-16,5,4);g.fillRect(lx-1,y-18+v,3,3)
    g.fillStyle='#ffc23b';g.fillRect(lx-1,y-15,3,3);g.fillRect(lx-1+v,y-17,1,3)
    g.fillStyle='#fff5bd';g.fillRect(lx,y-14,1,2);g.fillRect(lx+1-v,y-20-v,1,1)
    pool(g,lx,y-15,21+v,'#ffa33a47')
  }
}
function weatherEffects(g,game,w,h,t){
  if(bloodMoon(game.s)){
    g.fillStyle='#f5244d1f';g.fillRect(0,0,w,h)
    // A red rim on the horizon is visible even through the late watch.
    for(let i=0;i<6;i++){
      g.fillStyle='rgba(233,45,65,'+((6-i)*.024)+')'
      g.fillRect(0,i*7,w,7)
    }
    g.fillStyle='#ff8a75'
    for(let i=0;i<12;i++){
      const left=Math.round((w+t*8+i*107)%w),top=Math.round(h-(t*(7+i%4)+i*139)%h)
      g.fillRect(left,top,1,1+i%2)
    }
  }
  const storm=game.stormName
  if(!storm||game.s.inside||reducedMotion?.matches)return
  g.fillStyle=storm==='Cinder storm'?'#ff8b6042':'#c3fcff42'
  for(let i=0;i<16;i++){
    const left=Math.round((t*(154+i*6)+i*127)%(w+24))-24
    const top=Math.round((i*179+t*9)%h)
    g.fillRect(left,top,6+i%9,1)
    g.fillRect(left+6+i%9,top+1,3,1)
  }
}

// The stage and HUD are separate canvases. Punch light into this overlay
// before adding equipment, warning text and attack indicators.
export function paintAdventure(g,game,w,h,ox,oy,courier){
  const a=A(game)
  if(!a)return
  const {s,zone:z,time}=game
  const t=reducedMotion?.matches?0:time
  const x=courier?.x??Math.round(ox+s.x),y=courier?.y??Math.round(oy+s.y),unit=generatorPoint(s)
  g.save()
  weatherEffects(g,game,w,h,t)
  if(underground(z)){
    const radius=a.light==='lantern'?172:a.light==='torch'?126+4*Math.sin(t*7):80
    const grad=g.createRadialGradient(x,y-8,0,x,y-8,radius)
    grad.addColorStop(0,'#100d2800');grad.addColorStop(.4,'#100d281c');grad.addColorStop(1,'#100d28aa')
    g.fillStyle=grad;g.fillRect(0,0,w,h)
    g.globalCompositeOperation='destination-out'
    if(unit&&unit.d<600)pool(g,x+unit.x,y+unit.y,nightRules.reach,'#fff')
    for(const o of z.objects)if(o.kind==='fire'&&!o.gone)pool(g,ox+o.x,oy+o.y-6,146,'#fff')
    g.globalCompositeOperation='source-over'
  }
  if(unit&&unit.d<650){
    const ux=Math.round(x+unit.x),uy=Math.round(y+unit.y)+2
    stamp(g,'generator',ux,uy)
    pool(g,ux,uy+6,21+3*Math.sin(t*3),'#82ffe548')
  }
  if(!game.fallen&&!game.dash)wear(g,game,x,y,t)
  if(!game.fallen&&a.stealth){
    g.strokeStyle='#a2ffe5';g.lineWidth=1;g.setLineDash([3,3])
    g.beginPath();g.ellipse(x,y-1,12,4,0,0,Math.PI*2);g.stroke();g.setLineDash([])
  }
  if(!game.fallen&&game.guardUntil>time){
    const aim=Math.atan2(game.face[1],game.face[0]),perfect=game.parryUntil>time
    g.strokeStyle=perfect?'#ffed96':'#9afbff';g.lineWidth=2
    g.beginPath();g.arc(x,y-9,17,aim-1.42,aim+1.42);g.stroke()
    g.strokeStyle=perfect?'#ffed9677':'#9afbff77';g.lineWidth=4
    g.beginPath();g.arc(x,y-9,14,aim-1.37,aim+1.37);g.stroke()
  }
  for(const e of z.objects){
    if(e.gone)continue
    if(e.infusion?.until>time){
      const hue=colors[e.infusion.type],cx=Math.round(ox+e.x)+10,cy=Math.round(oy+e.y)-13
      g.fillStyle='#241630';g.fillRect(cx-1,cy-1,6,6)
      g.fillStyle=hue;g.fillRect(cx+1,cy,2,4);g.fillRect(cx,cy+1,4,2)
      g.fillRect(cx,cy+5,Math.ceil(e.infusion.until-time),1)
    }
    if(!e.maxPlate)continue
    const left=Math.round(ox+e.x)-15,top=Math.round(oy+e.y)-68
    const bars=Math.ceil(6*e.plating/e.maxPlate)
    const hue=['','#b5ffff','#ffd171','#ff8a78'][e.stage]
    g.fillStyle='#21182f';g.fillRect(left-1,top-1,31,5)
    for(let i=0;i<6;i++){
      g.fillStyle=i<bars?hue:'#523758'
      g.fillRect(left+i*5,top,4,3)
    }
    g.fillStyle=hue
    for(let i=0;i<e.stage;i++)g.fillRect(left+16-e.stage*2+4*i,top-5,2,3)
  }
  if(game.condition&&game.warnUntil>time&&!game.fallen){
    g.textAlign='center';g.font='13px Jersey, monospace';g.lineWidth=2
    g.strokeStyle='#26152d';g.strokeText(game.condition,x,y-36)
    g.fillStyle='#ffdd8f';g.fillText(game.condition,x,y-36)
  }
  g.restore()
}

export function adventurePages(){
  const pages=[]
  function add(id,name,art,description,stats,source,category='Guides'){
    pages.push({id:'adventure-'+id,name,art:['icon',art],description,stats,source,category})
  }
  add('needs','Hunger and thirst','shroom','Refill the flask while standing in water, at a town tap, in rain or near a generator. Eat a ration or a glowshroom to ease hunger. Fire shelters you while you rest.',
    {Flask:'3 drinks',Drink:'−55 thirst',Ration:'−55 hunger',Warning:'80%'},'Open Survival with X and choose Needs.')
  add('climate','Temperature and air','heart','Wear fleece in snow, a mantle in ash and a pressure suit on Vesper. Underground floors B3–B5 also consume oxygen. Restore air by a fire, near a generator or on the surface.',
    {Comfort:50,Freezing:'4 or below',Burning:'96 or above',Canister:'+70 air'},'Check Needs and craft protective clothing in Kit.')
  add('stamina','Exhaustion and recovery','boots','Long walks cause exhaustion. Stand still to recover or rest at a campfire or bunk. Hunger, thirst and exhaustion slow stamina and mana recovery.',
    {Dodge:'16 stamina',Special:'20 stamina',Spell:'7 mana',Starfall:'24 mana'},'Open Survival → Combat to see your reserves.')
  add('night','Blood moon','moon','From the fourth evening onward, every fourth night draws stronger hunters. They vanish when you reach a campfire, generator or town. A torch improves visibility but hunters can still track you.',
    {Hunt:'20:00–05:00',Shelter:'72 px',Hunters:'Up to five'},'Carry two heartwood to light a fire, or deploy a generator.')
  add('storms','Storm hazards','crystal','Blizzards, gales, cinder storms and thunderstorms mark a patch of ground before they strike. Leave the red circle or return to shelter.',
    {Warning:'1.65 seconds',Radius:'28 px',Weather:'Local'},'Watch the sky in the wilderness. Fire, frost and spark resistance reduce storm damage.')
  add('guard','Blocking and parrying','shield','Face an attacker or incoming bolt. Time a guard to parry the hit and power up your next strike. Hold your ground through a later hit to block most of the force.',
    {Cost:'14 stamina',Guard:'0.9 seconds',Parry:'First 0.24 seconds',Counter:'Within 2 seconds'},'Tap guard or press R just before a blow lands.')
  add('sneak','Sneaking and backstabs','sword','Moving sets your aim. Enemies notice quiet footsteps at a much shorter range behind them. Approach along a patrol route and strike an unaware foe from behind. Guardians cannot be backstabbed.',
    {Damage:'×2.6',Weapon:'Blade',Speed:'68%'},'Toggle Sneak with V or in Survival → Combat.')
  add('edge','Repair and sharpening','ore','A worn weapon gradually loses power below 25% condition. Repair any weapon or sharpen a blade with star ore. Your equipment stays usable even at zero condition.',
    {Cost:'1 ore per action',Sharpen:'+24% damage',Duration:'20 blade hits'},'Open Survival → Combat and scroll to Maintenance.')
  add('spells','Staff reactions','staff','Cast a second element on the same enemy within four seconds. Frost and spark stun, fire and spark deal extra damage, and fire and frost break guardian armor. Demons fear frost, wraiths fear spark and bats fear fire.',
    {Cycle:'Frost → Spark → Fire',Plasma:'+90%',Infusion:'4 seconds'},'Switch to the arc staff with Q. Set a fixed spell or cycle in Survival → Spells.')
  add('guardian','Guardian armor','shield','Each segment above the health bar represents a piece of armor. Steam break or a parry counter shatters it faster. A second danger zone appears in phase II. Frenzy shortens the warning in phase III.',
    {Plates:6,'Phase II':'Below 68% HP','Phase III':'Below 33% HP'},'Fight a guardian in a vault or a champion on floor B5.')
  for(const [id,[name,pic,cost,desc,skill]] of Object.entries(crafts)){
    add(id,name,pic,desc,{Ingredients:price(cost),Skill:skill[0].toUpperCase()+skill.slice(1)},'Open Survival → Kit to craft this supply.','Supplies')
  }
  return pages
}

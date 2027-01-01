import {flightLoop,pilotInput} from './flight-input.js'
import {gameKey} from './game-keys.js'
import {contactSignal,envoys,readContact} from './first-contact.js'
import {cargo} from './cargo.js'
import {bestBuyer} from './imports.js'
import {walkingSpeed} from './orbit.js'
import {access,kit,equipment,scanSites,readings,onFrontier,biomes} from './frontier.js'
import {workTick} from './realms.js'
import {spaceChart} from './space-chart.js'
import {drawPlanet,surveyColors} from './art/planet.js'
import {ready,reachable} from './airfield.js'
import {worlds} from './lore.js'
import {dissolve} from './art/transition.js'
import {extent,expandSystem,hubs,surveys,derelicts} from './starfields.js'
export {extent}
// The outer system has its own persistent position. Returning to the main
// game never changes a story route, a checkpoint or a locked warp destination.
import { actor } from './art/actors.js'
import { heroPose } from './art/motion.js'
import { flightStats } from './upgrades.js'
import { scenery } from './art/scenery.js'
import {mountains} from './art/mountains.js'
import { sky } from './art/sky.js'
import { cabin } from './art/cabin.js'
import { icon } from './art/icons.js'
import { vessel, engines, shipNames, shipModels, corsair, raider, meteor, sentry } from './flight.js'

const {round,floor,abs,hypot,sin,cos,min,max,PI}=Math
const tau=PI*2
const clamp=(v,l,h)=>max(l,min(v,h))
const number=(n,lo,hi,d=lo)=>Number.isFinite(n)?clamp(n,lo,hi):d
const int=(n,lo,hi,d)=>floor(number(n,lo,hi,d))
const dist=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const line=(x,y)=>({x,y})
const hours=360
const cruiseRange=1300,cruisePower=16,rampDistance=540
const approach=o=>o.kind==='pirate'?116:o.r+14
// Launch and approach use normal propellant. Only distance beyond the
// local radius is discounted, so a farther dock can never cost less.
function cruiseCost(o,d){
  const local=min(d,cruiseRange-approach(o))
  return local+(d-local)/cruisePower
}
const nice=t=>Math.ceil(max(t,0)/2)+'s'
const names={coin:'crowns',ore:'star ore',crystal:'aether',wood:'heartwood',darkMatter:'Dark Matter',flower:'sunleaf',glass:'star glass',starheart:'Starheart'}
const crew=[
  ['Nix','Engineer',10,'Halves engine wear and restores one hull point every 20 seconds.'],
  ['Sol','Prospector',13,'One extra star ore per asteroid and faster drilling.'],
  ['Poe','Navigator',12,'Uses 30% less fuel and slows customs scans by half.'],
]
const furnishings=[
  ['Moon garden',9,'A pair of flowering trees beside the bridge.'],
  ['Solar runner',12,'A handwoven gold and red carpet leading to the south hatch.'],
  ['Aurora lights',16,'A row of pulsing blue lamps along both hull walls.'],
]
const routes=[
  ['Carry mail',360,{coin:11},'diplomacy'],
  ['Tow asteroids',540,{ore:3},'mining'],
  ['Chart the void',900,{glass:1},'astronomy'],
]
const jobs=['Io Flint','The Ragged Star','Comet Jack','Captain Veil']
const codewords=['Bell','Wing','Eye']
const worldTypes=surveys.map(o=>o.type)
const gravities=surveys.map(o=>o.gravity)
const stride=i=>1/Math.sqrt(gravities[i])
const resources=surveys.map(o=>o.resource)
const strips=[{x:-65,y:30,w:14,h:138},{x:65,y:-30,w:14,h:138}]
const slot=(s,id)=>id==='glass'?s.space:id==='darkMatter'?s.money:id==='starheart'?s.drops:s.bag
const amount=(s,id)=>slot(s,id)?.[id]||0
export const price=bill=>Object.entries(bill).map(([k,n])=>n+' '+names[k]).join(' · ')
const affords=(s,cost)=>Object.entries(cost).every(([k,n])=>amount(s,k)>=n)
function change(s,goods,sign=1){
  for(const [id,n] of Object.entries(goods))slot(s,id)[id]=clamp(amount(s,id)+n*sign,0,1e9)
}

function random(seed){
  let n=seed>>>0
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}

// Orbital saves count two game minutes per second of active flight.
const rockDelay=rock=>2*60*(rock.index%9===0?6:rock.index%5===0?4:2)

export function outerSystem(seed){
  const rng=random(seed^966381)
  const bodies=[]
  const add=(id,kind,name,x,y,r,index=0)=>bodies.push({id,kind,name,x:round(x),y:round(y),r,index})
  add('port','port','Copper Ring',0,0,40)
  add('market','market','Gloam Dock',-531,383,39)
  add('beacon','beacon','Beacon Nine',650,416,36)
  add('yard0','yard','North anchorage',-415,-359,34)
  add('yard1','yard','East anchorage',655,-224,34,1)
  add('wreck0','wreck','The Lark',367,-321,38)
  add('wreck1','wreck','Silver Widow',-795,113,38,1)
  const roots=['Neri','Cass','Oro','Umbra','Eos','Pavo','Zea','Arden','Lyr','Iris','Crux','Io']
  const suffix=[' Reach',' Minor',' Vale',' II',' Prime',' Drift']
  for(const [i,[x,y]] of [[-740,-605],[788,-636],[91,840]].entries()){
    const name=roots.splice(floor(rng()*roots.length),1)[0]+suffix[floor(rng()*suffix.length)]
    add('planet'+i,'planet',name,x+rng()*224-112,y+rng()*182-91,48+i*6,i)
  }
  add('rock0','rock','Glass seam',148,0,15)
  add('rock1','rock','Iron drift',-86,-91,13,1)
  for(let i=2;i<78;i++){
    const ring=i%3,angle=rng()*tau,radius=242+ring*351+rng()*174
    const x=cos(angle)*radius,y=sin(angle)*radius*.84
    if(bodies.some(o=>hypot(x-o.x,y-o.y)<o.r+64))continue
    add('rock'+i,'rock',i%9===0?'Glass seam':i%5===0?'Aether seam':'Iron drift',x,y,11+floor(rng()*7),i)
  }
  return expandSystem(bodies,seed,random)
}

export function spaceColonies(s){
  return surveys.filter((_,i)=>{
    const c=s.space?.planets?.[i]
    return c?.survey===7&&[1,2,3].includes(c.level)
  }).length
}

export function cabinStyle(s){
  return (s.space?.decor||0)+'-'+(s.space?.crew||0)
}

export function decorateCabin(ctx,s,x,y,frame=0){
  const save=s.space
  if(!save)return
  ctx.save()
  ctx.translate(round(x),round(y))
  const {box:b}=brush(ctx)
  if(save.decor&2){
    b('#231730',-27,39,54,60);b('#872d4b',-26,40,52,58)
    b('#cc4657',-20,44,40,50)
    for(let i=0;i<5;i++){
      const z=46+11*i
      b('#f9ad5b',-24,z,2,6);b('#f9ad5b',22,z,2,6)
      for(let j=-4;j<=4;j++)b('#fcdc80',-4+abs(j),z+j,9-abs(j)*2)
    }
  }
  for(const side of [-1,1]){
    if(save.decor&1){
      const u=side*81
      b('#1c152f',u-10,-50,20,6);b('#326156',u-8,-51,16,6)
      b('#a36b53',u-2,-63,4,13)
      for(const [dx,dy] of [[-6,-60],[6,-63],[0,-68]]){
        brush(ctx).oval('#33696d',u+dx,dy,8,7)
        brush(ctx).oval('#6cdb9c',u+dx,dy-2,7,5)
        b('#ffe1a0',u+dx-3,dy-4,2,2)
        b('#ff92a7',u+dx+3,dy-1,2,2)
      }
    }
    if(save.decor&4)for(let k=0;k<8;k++){
      const u=side*(40+k*18)
      b('#212446',u-6,99,13,5)
      b((k+frame)%4?'#5ad4f7':'#efffff',u-5,100,11,2)
    }
  }
  for(const [i,[u,v]] of [[-109,-16],[99,53],[51,-54]].entries()){
    if(!(save.crew&(1<<i)))continue
    const art=actor('villager',i+1,frame,i?3:1)
    ctx.drawImage(art,u-floor(art.width/2),v-art.height)
  }
  ctx.restore()
}

// Only compact progress is stored. Terrain, scenery and orbital bodies are
// regenerated from the world seed. Validate imported progress before use.
function progress(s,bodies,maxHull){
  const a=s.space||{},now=number(a.clock,0,1e8)*2
  const loc=bodies.find(o=>o.id===a.location&&['planet','wreck'].includes(o.kind))
  const owned=int(a.owned,0,7)
  const planets=worldTypes.map((_,i)=>{
    const p=a.planets?.[i]||{}
    const world={survey:int(p.survey,0,7),level:p.survey===7?int(p.level,0,3):0,last:number(p.last,0,now,now)}
    const contact=readContact(i,p,Math.floor(s.minutes/1440))
    if(contact)world.contact=contact
    return world
  })
  const rocks={}
  for(const rock of bodies.filter(o=>o.kind==='rock')){
    const end=number(a.rocks?.[rock.id],0,now+rockDelay(rock))
    if(end>now)rocks[rock.id]=end
  }
  const fleet=Array.from({length:int(a.fleet?.length,0,4)},(_,i)=>{
    const f=a.fleet[i]||{}
    return {route:int(f.route,-1,2),due:number(f.due,0,now+900)}
  })
  const state={
    x:number(a.x,-extent,extent,57),y:number(a.y,-extent,extent,0),
    fuel:number(a.fuel,0,100,100),engine:number(a.engine,0,100,100),hull:int(a.hull,1,maxHull,maxHull),
    crew:int(a.crew,0,7),pay:number(a.pay,0,now+hours,now+hours),
    kit:equipment(a.kit),
    decor:int(a.decor,0,7)&owned,owned,planets,rocks,fleet,
    yards:[0,1].map(i=>int(a.yards?.[i],0,2)),
    hulks:derelicts.map((_,i)=>int(a.hulks?.[i],0,7)),
    bountySector:int(a.bountySector,0,hubs.length-1),
    visited:int(a.visited,0,(1<<hubs.length)-1)|1,
    reports:int(a.reports,0,(1<<hubs.length)-1)&~1,
    location:loc?.id||'',u:number(a.u,-202,202,-167),v:number(a.v,-109,109,0),
    air:number(a.air,0,100,100),clock:number(a.clock,0,1e8,0),
    cargo:a.cargo===true,heat:number(a.heat,0,100),runs:int(a.runs,0,1e6),
    glass:int(a.glass,0,1e6),nextJob:number(a.nextJob,0,now+1440),nextRun:number(a.nextRun,0,now+1440),
    wanted:a.wanted===true,bounties:int(a.bounties,0,1e6),foeHP:int(a.foeHP,1,24,14),
  }
  if(loc?.kind==='wreck'&&strips.some(w=>abs(state.u-w.x)<14&&abs(state.v-w.y)<75)){
    state.u=-167;state.v=0
  }
  if(!state.cargo)state.heat=0
  for(let i=1;i<hubs.length;i++){
    if(!(state.visited&1<<i)||state.planets[i+2].survey!==7)state.reports&=~(1<<i)
  }
  return s.space=state
}

export class Expedition{
  constructor(game,{ascent=false}={}){
    this.game=game
    this.s=game.s
    this.bodies=outerSystem(this.s.campaign?.seed??this.s.seed)
    this.sectors=this.bodies.filter(o=>o.kind==='port')
    this.systems=flightStats(this.s.upgrades,shipModels[this.s.shipIndex]?.bonus)
    this.p=progress(this.s,this.bodies,this.systems.hull)
    this.realm=game.domain?.()||{}
    this.course=null
    this.speed=line(0,0)
    this.aim=0
    this.dir=1
    this.bolts=[]
    this.cool=0;this.immune=0;this.mining=0;this.shoot=0;this.recharge=0
    this.notice='';this.until=0
    this.spawnTarget()
    // Loading during an interception resumes in the destination orbit.
    if(onFrontier(this.s)){
      this.area=this.bodies.find(o=>o.kind==='planet'&&o.index===this.s.frontier)
      this.spots=scanSites(game)
    }else if(ascent||this.s.enteringOrbit){
      this.orbit(this.s.r)
      delete this.s.enteringOrbit
    }else this.loadLocation()
  }
  get home(){return this.bodies.find(o=>o.kind==='realm'&&o.index===this.s.r)}
  get sector(){return this.sectors.reduce((best,o)=>dist(o,this.p)<dist(best,this.p)?o:best)}
  orbit(index){
    const planet=this.bodies.find(o=>o.kind==='realm'&&o.index===index)
    if(!planet)return false
    Object.assign(this.p,{location:'',x:planet.x+planet.r+14,y:planet.y})
    this.loadLocation()
    return true
  }
  access(o){return access(this.s,o)}
  planetInfo(o){
    if(o?.kind!=='planet')return null
    const spec=surveys[o.index]
    return {...spec,resource:names[spec.resource],signal:contactSignal(this.s,o.index)}
  }
  get here(){return this.area?line(this.p.u,this.p.v):this.p}
  get activeCrew(){return crew.filter((_,i)=>this.p.crew&1<<i)}
  get wages(){return this.activeCrew.reduce((n,k)=>n+k[2],0)}
  get escort(){
    return min(3,(this.realm.fleet||0)+this.p.fleet.filter(f=>f.route<0).length)
  }
  rank(skill){return max(0,(this.game.rank?.(skill)||1)-1)}
  note(text,sound='ui'){
    this.notice=text
    this.until=this.p.clock+3.4
    if(sound)this.game.sound(sound)
  }
  grant(text,goods={},skill,xp=0){
    change(this.s,goods)
    if(skill&&xp)this.game.train?.(skill,xp)
    this.note(text+(Object.keys(goods).length?'  ·  +'+price(goods):''),'loot')
    this.save()
  }
  save(){this.game.emit('save')}
  get location(){return this.bodies.find(o=>o.id===this.p.location)}
  get pirate(){
    return this.p.wanted?this.enemy:null
  }
  get patrol(){
    const t=this.p.clock
    return {x:36+sin(t*.72)*84,y:412+sin(t*1.27)*54,r:this.realm.blockade?148:106}
  }
  spawnTarget(){
    const a=1.1*(this.p.bounties%6)-.48
    const port=this.sectors[this.p.bountySector]
    this.enemy={...line(port.x+466*cos(a),port.y+466*sin(a)),id:'pirate',kind:'pirate',r:15,sector:port.index,name:jobs[this.p.bounties%4]}
  }
  loadLocation(){
    this.area=this.location
    this.cruising=false;this.spool=0;this.leg=0;this.longRoute=false
    this.speed=line(0,0);this.course=null;this.bolts=[];this.immune=1
    this.dig=null;this.mining=0;this.tones=0
    const site=this.area
    if(!site){this.spots=[];return}
    const point=(id,name,x,y,index=0)=>({id,kind:id,name,x,y,index,r:15})
    this.spots=[point('launch','Return to orbit',-168,0)]
    if(site.kind==='wreck'){
      this.spots.push(point('power','Backup generator',-118,-67),point('log','Captain’s tape',0,0),point('hold','Sealed hold',160,-16))
    }else{
      const dy=site.index%3===1?-1:1
      const rng=random(this.s.seed+site.index*7151)
      const offset=()=>site.index<3?0:round((rng()-.5)*34)
      const labels=readings(site.index)
      this.spots.push(point('soil',labels[0],-74+offset(),-73*dy+offset()),point('fossil',labels[1],35+offset(),75*dy+offset(),1),
        point('sky',labels[2],158+offset(),-62*dy+offset(),2),point('colony','Colony site',106+offset(),17+offset()))
    }
  }
  get surface(){return this.area?.kind==='planet'}
  get wreck(){return this.area?.kind==='wreck'}
  get survey(){return this.p.planets[this.area.index]}
  get hulk(){return this.p.hulks[this.area.index]}
  get combination(){
    const i=(this.s.seed+this.area.index)%3
    return [i,(i+2)%3,(i+1)%3]
  }
  get ghost(){
    if(!this.wreck||this.hulk===7)return null
    return {x:122*sin(this.p.clock*.8),y:68*cos(this.p.clock*1.35)}
  }
  get targets(){
    return this.area?this.spots:this.bodies.filter(o=>o.kind!=='rock'||!(this.p.rocks[o.id]>this.p.clock*2))
  }
  get nearby(){
    if(onFrontier(this.s)){
      const site=scanSites(this.game).find(o=>o.here)
      if(!site||!this.game.canRest())return null
      return site.id==='soil'&&site.done?{id:'colony'}:site
    }
    let best=null,low=Infinity
    for(const o of this.targets){
      const d=dist(this.here,o)-o.r
      if(d<low&&d<(this.area?12:o.kind==='rock'?77:32)){
        best=o;low=d
      }
    }
    return best
  }
  get seam(){
    return this.targets.filter(o=>o.kind==='rock'&&dist(this.p,o)<o.r+78)
      .sort((a,b)=>dist(a,this.p)-dist(b,this.p))[0]
  }
  get label(){
    const o=this.nearby
    if(!o)return ''
    return this.area?o.name:({rock:'Mine',wreck:'Board',planet:'Land',realm:'Orbit',yard:this.p.yards[o.index]?'Dock':'Build'})[o.kind]||'Dock'
  }
  plot(id){
    if(this.area)return false
    const site=(id==='pirate'?this.pirate:this.targets.find(o=>o.id===id))
    if(!site)return false
    this.course=site
    this.leg=0;this.spool=0
    this.longRoute=dist(this.p,site)>cruiseRange
    this.note('Course set  ·  '+site.name)
    return true
  }
  embark(o){
    if(this.area||this.nearby!==o||!['wreck','planet'].includes(o.kind))return false
    if(o.kind==='planet'&&!this.access(o).open)return false
    Object.assign(this.p,{location:o.id,u:-168,v:0,air:100})
    this.loadLocation()
    this.grant(o.kind==='planet'?'Survey three gold markers':'Airlock open  ·  Find backup power')
    return true
  }
  leave(){
    this.p.location=''
    this.loadLocation()
    this.note('Back in orbit','warp')
    this.save()
  }
  get distress(){
    const p=this.p
    return p.hull<=1||p.fuel<1||p.engine<1
  }
  tow(){
    // The tug never fills the tank or performs repairs. A destroyed ship
    // limps home on a single hull point. Rescue is available even at zero.
    const fee=min(12,this.s.bag.coin)
    this.s.bag.coin-=fee
    Object.assign(this.p,{x:57,y:0,location:'',heat:0,cargo:false,hull:max(this.p.hull,1)})
    this.loadLocation()
    this.spawnTarget()
    this.note('Rescue tug  ·  Copper Ring'+(fee?'  ·  −'+fee+' crowns':''),'warp')
    this.save()
  }
  // Offers are regenerated on purchase. An old dialog cannot spend another
  // pilot's balance or collect a second shipment after leaving the site.
  offers(section='near'){
    const p=this.p,s=this.s,o=this.nearby,now=p.clock*2
    const list=[]
    const offer=(id,label,hint,cost,fn,lock='')=>{
      list.push({id,label,hint,cost,fn,lock:lock||(!affords(s,cost)?'Need '+price(cost):'')})
    }
    if(section==='kit'){
      for(const item of kit)offer('fit-'+item.id,item.name,item.desc,item.cost,()=>{
        p.kit[item.id]=true
        if(item.id==='sub')p.kit.dive=true
        this.grant(item.name+' fitted',{},'engineering',12)
      },p.kit[item.id]?'Fitted':'')
      return list
    }
    if(section==='crew'){
      crew.forEach(([name,job,n,text],i)=>{
        const bit=1<<i
        if(p.crew&bit)offer('dismiss'+i,'Dismiss '+name,text,{},()=>{
          p.crew&=~bit
          this.grant(name+' left the crew')
        })
        else offer('hire'+i,'Hire '+name+' · '+job,text+' Shared payroll every 180s in flight.',{coin:n},()=>{
          if(!p.crew)p.pay=now+hours
          p.crew|=bit
          this.grant(name+' aboard',{},'diplomacy',12)
        })
      })
      return list
    }
    if(section==='decor'){
      furnishings.forEach(([name,cost,desc],i)=>{
        const bit=1<<i,owned=p.owned&bit,placed=p.decor&bit
        offer('decor'+i,(placed?'Store ':owned?'Place ':'Buy ')+name,desc,owned?{}:{coin:cost},()=>{
          p.owned|=bit;p.decor^=bit
          this.grant(name+(placed?' stored':' installed'),{},'engineering',owned?0:8)
        })
      })
      return list
    }
    if(section==='ship'){
      offer('burn','Refine aether','Convert a crystal into 35 units of fuel.',{crystal:1},()=>{
        p.fuel=min(100,p.fuel+35);this.grant('Fuel synthesized',{},'engineering',6)
      },p.fuel>=100?'Tank full':'')
      offer('patch','Field repair','Restore 30% engine condition and 4 hull.',{ore:2},()=>{
        p.engine=min(100,p.engine+30);p.hull=min(this.systems.hull,p.hull+4)
        this.grant('Hull patched',{},'engineering',8)
      },p.hull===this.systems.hull&&p.engine>=100?'Full condition':'')
      const fee=this.distress?min(s.bag.coin,12):12
      offer('tow','Call a rescue tug','Return to Copper Ring for '+fee+' crowns. Contraband is surrendered. Repairs and fuel are separate.',{},()=>this.tow(),
        !this.area&&this.nearby?.id==='port'?'Already at Copper Ring':s.bag.coin<fee?'Need '+fee+' crowns':'')
      return list
    }
    if(section==='fleet'){
      const base=this.realm.spaceport||p.yards.some(Boolean)||spaceColonies(s)>0
      if(p.fleet.length<4)offer('hull','Commission escort','Idle escorts fire on wanted ships. Assign a ship to a route for extra income.',
        {coin:88,ore:9,crystal:3,glass:1},()=>{
          p.fleet.push({route:-1,due:0});this.grant('Escort commissioned',{},'robotics',28)
        },base?'':'Found a colony or build a spaceport first')
      p.fleet.forEach((f,i)=>{
        const name=['Swift','Finch','Rook','Kite'][i]
        if(f.route===-1){
          for(const [j,[task,time,goods]] of routes.entries()){
            offer('send'+i+'-'+j,name+' · '+task,price(goods)+' in '+nice(time)+' in flight.',{coin:6},()=>{
              f.route=j;f.due=now+time
              this.grant(name+' underway')
            })
          }
        }else{
          const [task,,goods,skill]=routes[f.route]
          offer('collect'+i,name+' · '+task,'Collect '+price(goods)+' and return to formation.',{},()=>{
            f.route=-1;f.due=0
            this.grant('Cargo received',goods,skill,16)
          },now<f.due?'Due in '+nice(f.due-now):'')
        }
      })
      return list
    }
    if(!o)return list
    if(this.surface){
      const c=this.survey
      if(['soil','fossil','sky'].includes(o.id)){
        const reward=[{ore:2},{coin:8},{glass:1}][o.index]
        const site=this.area,port=this.sectors[site.sector]
        const lore=biomes[site.index].findings
        const bit=1<<o.index
        offer('survey',o.name,lore[o.index],{},()=>{
          c.survey|=bit
          this.grant('Survey recorded',reward,['mining','archaeology','astronomy'][o.index],20)
          if(site.sector&&c.survey===7)this.note('Survey complete  ·  File at '+port.name,'level')
        },c.survey&bit?'Recorded':'')
      }
      if(o.id==='colony'){
        const n=c.level
        if(n<3)offer('settle'+n,['Found colony','Build greenhouse','Raise a spaceport'][n],
          ['Send settlers and start collecting produce.','Double output and add a habitat.','Triple output and open a fuel depot.'][n],
          [{ore:8,coin:48,crystal:2,glass:1},{ore:12,coin:72,glass:2},{ore:18,coin:120,crystal:6,glass:3,starheart:1}][n],()=>{
            if(!n)c.last=now
            c.level++
            this.grant('Colony tier '+c.level,{},'construction',40)
          },c.survey===7?'':'Survey the three marked sites')
        if(n){
          const periods=min(2,floor((now-c.last)/hours)),k=this.area.index
          const goods={[resources[k]]:(n+(c.contact?.pact==='supply'?1:0))*periods}
          offer('harvest','Collect exports',periods?price(goods):'Production every 180 seconds in flight. Storage holds two deliveries.',{},()=>{
            c.last=now-(now-c.last)%hours
            this.grant('Colony exports',goods,'diplomacy',12)
          },!periods?'Next in '+nice(hours-now+c.last):'')
        }
        if(n===3)this.serviceOffers(offer,true)
      }
      return list
    }
    if(this.wreck){
      const i=this.area.index
      if(o.id==='power')offer('power','Restore power','The switch is still warm. An empty suit breathes in the next room.',{},()=>{
        p.hulks[i]|=1;this.grant('Air scrubbers running',{},'engineering',12)
      },this.hulk&1?'Online':'')
      if(o.id==='log')offer('tape','Play the last message',
        '“'+derelicts[i][2]+'”',{},()=>{
          p.hulks[i]|=2
          this.grant('Tape saved  ·  '+this.combination.map(k=>codewords[k]).join(' › '),{},'archaeology',18)
        },!(this.hulk&1)?'Restore power first':this.hulk&2?'Recorded':'')
      if(o.id==='hold')for(const [k,name] of codewords.entries()){
        offer('tone'+k,name,'Play the three marks in the order on the tape.',{},()=>{
          if(this.combination[this.tones||0]===k){
            this.tones=(this.tones||0)+1
            if(this.tones===3){
              p.hulks[i]=7;this.tones=0
              this.grant('Haunting lifted',{darkMatter:1,coin:14,glass:1},'archaeology',36)
            }else this.note('Signal '+this.tones+'/3')
          }else{
            this.tones=0;p.air=max(1,p.air-8)
            this.note('The hull screams  ·  −8 air','hurt')
          }
        },this.hulk===7?'Hold empty':this.hulk!==3?'Recover the captain’s tape':'')
      }
      return list
    }
    if(['wreck','planet'].includes(o.kind)){
      offer('board',o.kind==='wreck'?'Board wreck':'Land on '+o.name,'Explore on foot.',{},()=>this.embark(o))
      return list
    }
    if(o.kind==='yard'){
      const n=p.yards[o.index]
      if(n<2)offer('build'+n,n?'Install service drones':'Build orbital station',
        n?'Automate repairs and refueling here.':'Add a fuel dock, bounty desk and maintenance bay.',
        n?{coin:92,ore:12,crystal:3,glass:3}:{coin:52,ore:9,glass:1},()=>{
          p.yards[o.index]++
          this.grant(n?'Drones online':'Station commissioned',{},n?'robotics':'construction',35)
        })
      if(!n)return list
    }
    if(!['port','beacon','market','yard'].includes(o.kind))return list
    const illegal=o.kind==='market'
    const remote=o.kind==='port'&&o.sector>0
    const logged=!!(p.visited&1<<o.sector),filed=!!(p.reports&1<<o.sector)
    if(remote){
      const world=this.bodies.find(b=>b.kind==='planet'&&b.sector===o.sector)
      const surveyed=p.planets[world.index].survey===7
      if(!logged)offer('register','Register at '+o.name,'Log this outpost and unlock its survey contract for '+world.name+'.',{},()=>{
        p.visited|=1<<o.sector
        this.grant('Outpost registered  ·  '+world.name,{},'astronomy',12)
      })
      else if(!filed){
        if(!surveyed)offer('expedition','Survey '+world.name,surveys[world.index].description+' Record three readings and return here.',{},()=>this.plot(world.id))
        const reward=o.tier===1?{coin:32}:{coin:58,glass:1}
        offer('report','File survey · '+world.name,'Earn '+price(reward)+' and free fuel and repairs at '+o.name+'.',{},()=>{
          p.reports|=1<<o.sector
          this.grant('Service contract signed',reward,'astronomy',36)
        },surveyed?'':'Record all three readings first')
      }
    }
    this.serviceOffers(offer,(o.kind==='port'&&(remote?filed:this.realm.spaceport))||(o.kind==='yard'&&p.yards[o.index]===2))
    if(illegal){
      offer('load','Smuggle ghost silk','Deliver to Beacon Nine for 32 crowns. Evade the customs circle.',{coin:14},()=>{
        p.cargo=true;p.heat=0;this.plot('beacon')
        this.grant('Ghost silk aboard  ·  Avoid customs')
      },p.cargo?'Hold full':now<p.nextRun?'Due in '+nice(p.nextRun-now):'')
      offer('matter','Buy Dark Matter','The broker sells a vial under the counter.',{coin:115,glass:1},()=>this.grant('Vial received',{darkMatter:1},'diplomacy',5))
      offer('sell','Fence aether','The broker buys two crystals at once.',{crystal:2},()=>this.grant('Crystals sold',{coin:8},'diplomacy',5))
    }else{
      if(o.kind==='beacon'&&p.cargo)offer('deliver','Deliver ghost silk','Collect 32 crowns for the run.',{},()=>{
        p.cargo=false;p.heat=0;p.runs++;p.nextRun=now+720
        this.grant('Contraband delivered',{coin:32},'stealth',35)
      })
      offer('bounty','Hunt '+this.enemy.name,'A wanted pirate. Track the red marker and hold Fire within 198 px. The bounty pays on defeat.',{},()=>{
        p.wanted=true;p.foeHP=14+min(10,p.bounties*2)
        p.bountySector=o.sector
        this.spawnTarget();this.plot('pirate')
        this.grant('Bounty accepted')
      },p.wanted?'Already tracking':now<p.nextJob?'Due in '+nice(p.nextJob-now):'')
      offer('trade','Sell ore','Sell a crate of three star ore.',{ore:3},()=>this.grant('Crate delivered',{coin:5},'diplomacy',5))
    }
    return list
  }
  serviceOffers(offer,free){
    const p=this.p
    offer('fuel','Fill fuel tank','Restore flight range.',free?{}:{coin:Math.ceil((100-p.fuel)*.22)||1},()=>{
      p.fuel=100;this.grant('Tank full')
    },p.fuel>=100?'Tank full':'')
    offer('service','Service engines','Repair the hull and restore full thrust.',free?{}:{coin:14},()=>{
      p.engine=100;p.hull=this.systems.hull;this.grant('Ship restored')
    },p.engine>=100&&p.hull===this.systems.hull?'Full condition':'')
  }
  buy(id,section='near'){
    const action=this.offers(section).find(a=>a.id===id)
    if(!action||action.lock||!affords(this.s,action.cost))return false
    change(this.s,action.cost,-1)
    action.fn()
    return true
  }
  tick(dt,input={}){
    if(!Number.isFinite(dt)||dt<=0)return
    const p=this.p,s=this.s
    dt=min(.12,dt)
    p.clock+=dt;s.minutes+=dt*2;s.huntTime=(s.huntTime||0)+dt;workTick(s,dt)
    this.immune-=dt;this.cool-=dt;this.recharge-=dt;this.shoot-=dt
    if(p.crew&&p.clock*2>=p.pay){
      const wages=this.wages
      if(s.bag.coin>=wages){
        s.bag.coin-=wages;p.pay=p.clock*2+hours
        this.note('Crew paid  ·  −'+wages+' crowns')
      }else{
        p.crew=0;this.note('Unpaid crew disembarked','hurt')
      }
      this.save()
    }
    if(p.crew&1&&floor(p.clock/20)>floor((p.clock-dt)/20))p.hull=min(this.systems.hull,p.hull+1)
    if(this.area)this.walk(dt,input)
    else this.fly(dt,input)
    if(floor(p.clock/4)>floor((p.clock-dt)/4))this.save()
  }
  walkRoute(destination){
    if(!this.wreck)return [destination]
    // The two fixed bulkheads make an S-shaped corridor. Guide a tapped
    // destination through its wide openings, in the order they are crossed.
    const start=this.here,side=Math.sign(destination.x-start.x)||1
    const route=[]
    for(const wall of side>0?strips:[...strips].reverse()){
      if((start.x-wall.x)*side>=14||(destination.x-wall.x)*side<=-14)continue
      const gap=wall.y>0?-65:65
      const before=wall.x-side*22,after=wall.x+side*22
      if((before-start.x)*side>0)route.push(line(before,gap))
      if((destination.x-after)*side>0)route.push(line(after,gap))
      // Disallow a destination buried in the metal.
      if(abs(destination.x-wall.x)<14&&abs(destination.y-wall.y)<75){
        return route.concat(line(before,destination.y))
      }
    }
    return route.concat(destination)
  }
  walk(dt,input){
    const p=this.p,dx=input.x||0,dy=input.y||0
    const speed=dt*(input.boost?119:82)*(this.surface?stride(this.area.index):1)/max(1,hypot(dx,dy))
    this.walking=!!(dx||dy)
    if(this.walking)this.dir=abs(dx)>abs(dy)?dx<0?3:1:dy<0?2:0
    const clear=(x,y)=>!this.wreck||!strips.some(w=>abs(x-w.x)<w.w/2+7&&abs(y-w.y)<w.h/2+6)
    if(clear(p.u+speed*dx,p.v))p.u=clamp(p.u+speed*dx,-202,202)
    if(clear(p.u,p.v+speed*dy))p.v=clamp(p.v+speed*dy,-109,109)
    if(this.wreck&&this.ghost){
      p.air-=dt*(this.hulk&1?.34:.95)
      if(this.immune<=0&&dist(this.ghost,this.here)<20){
        this.immune=2;p.air-=13
        this.note('A cold hand  ·  −13 air','hurt')
      }
      if(p.air<=0){
        this.leave()
        this.note('Suit recalled  ·  Air depleted','hurt')
      }
    }
  }
  get fuelRate(){
    return (this.p.crew&4?.7:1)*(this.realm.blockade?1.2:1)/(66+(this.realm.tier||0)*2)
  }
  estimate(o){
    if(!o)return 0
    const range=max(0,dist(this.p,o)-approach(o))
    return Math.ceil((this.p.engine>0?cruiseCost(o,range):range)*this.fuelRate)
  }
  fly(dt,input){
    const p=this.p
    let dx=input.x||0,dy=input.y||0
    if(dx||dy)this.course=null
    let limit=Infinity
    if(this.course){
      const o=this.course
      dx=o.x-p.x;dy=o.y-p.y
      limit=dist(o,p)-approach(o)
      if(limit<1){
        this.note('Arrived  ·  '+o.name)
        this.course=null;this.speed=line(0,0)
        dx=dy=0
      }
    }
    if(dx||dy)this.aim=Math.atan2(dy,dx)
    const powered=p.fuel>0&&p.engine>0
    const auto=this.course&&this.longRoute&&powered
    const boost=!!input.boost&&powered&&!auto
    // Holding Boost in open space spools the same drive as a plotted trip.
    // Cruise multiplies distance, not fuel burn or piloting XP. Ease back
    // down to approach speed before reaching a dock or engaging a pirate.
    this.spool=boost&&!this.course&&(dx||dy)?this.spool+dt:0
    const spool=auto?min(this.leg,limit)/rampDistance:(this.spool-1.25)/1.25
    const cruise=1+(cruisePower-1)*clamp(spool,0,1)
    this.cruising=cruise>1.01
    const engine=.32+.68*(p.engine/100)
    const power=(p.fuel>0?146*engine*this.systems.thrust*(boost?1.65:1)*cruise:23)*(1+min(.3,this.rank('piloting')*.025))
    const blend=this.course?1:1-Math.exp(-dt*13)
    const v=this.speed,len=max(1,hypot(dx,dy))
    v.x+=(dx/len*power-v.x)*blend;v.y+=(dy/len*power-v.y)*blend
    const excess=hypot(v.x,v.y)/power
    if(excess>1){v.x/=excess;v.y/=excess}
    const scale=min(dt,max(0,limit)/(hypot(v.x,v.y)||1))
    const x=clamp(p.x+v.x*scale,-extent,extent),y=clamp(p.y+v.y*scale,-extent,extent)
    const travel=hypot(x-p.x,y-p.y),fuel=p.fuel
    p.x=x;p.y=y
    const poweredDistance=travel/cruise
    const wear=auto?cruiseCost(this.course,this.leg+travel)-cruiseCost(this.course,this.leg):poweredDistance*(boost?1.45:1)
    if(this.course)this.leg+=travel
    p.fuel=max(0,p.fuel-wear*this.fuelRate)
    p.engine=max(0,p.engine-wear*(p.crew&1?.5:1)/(155+min(60,this.rank('engineering')*5)))
    if(fuel&&p.fuel<=0)this.note('Reserve power  ·  Ship → Refine or tow','hurt')
    if(travel>.01&&fuel>0&&p.engine>0){
      this.mileage=(this.mileage||0)+poweredDistance
      if(this.mileage>=250){this.mileage-=250;this.game.train?.('piloting',5)}
    }
    if(p.cargo){
      const patrol=this.patrol
      const inside=dist(p,patrol)<patrol.r
      p.heat=clamp(p.heat+dt*(inside?(p.crew&4?31:62)/(1+min(.7,this.rank('stealth')*.06)):-23),0,100)
      if(p.heat>=100){
        p.cargo=false;p.heat=0;this.course=null
        this.note('Customs seized the ghost silk','hurt')
        this.save()
      }
    }
    this.battle(dt,input.fire)
    const rock=input.fire&&(!this.pirate||dist(this.pirate,p)>198)?this.seam:null
    if(rock&&p.fuel<1){
      this.mining=0
      if(this.until<p.clock)this.note('Mining requires 1 fuel  ·  Ship → Refine')
      return
    }
    if(!rock||rock!==this.dig){this.dig=rock;this.mining=0}
    if(rock){
      this.mining+=dt*this.systems.drilling*(p.crew&2?1.8:1)*(1+min(.5,this.rank('mining')*.04))
      if(this.cool<=0){this.game.sound('mine');this.cool=.4}
      if(this.mining>=1.55){
        this.dig=null;this.mining=0
        p.fuel--
        p.engine=max(0,p.engine-.6)
        p.rocks[rock.id]=p.clock*2+rockDelay(rock)
        const loot={ore:(p.crew&2?2:1)}
        if(rock.index%9===0)loot.glass=1
        else if(rock.index%5===0)loot.crystal=1
        this.grant('Asteroid cracked',loot,'mining',16)
      }
    }
  }
  battle(dt,fire){
    const o=this.pirate
    if(!o)return
    const p=this.p,d=dist(p,o),a=Math.atan2(p.y-o.y,p.x-o.x)
    if(d>247)return
    const drift=sin(p.clock*1.6)*39,approach=clamp(d-111,-46,61)
    o.x+=dt*(cos(a)*approach-sin(a)*drift)
    o.y+=dt*(sin(a)*approach+cos(a)*drift)
    const bolt=(x,y,angle,player)=>{
      const speed=player?297:95
      this.bolts.push({x,y,vx:speed*cos(angle),vy:speed*sin(angle),life:2.6,player})
    }
    if(this.shoot<=0){
      this.shoot=1.19
      bolt(o.x,o.y,a,false)
      if(p.bounties>1)bolt(o.x,o.y,a+.32,false)
      this.game.sound('swipe')
    }
    if(d<=198&&this.cool<=0&&(fire||this.escort)){
      const aim=a+PI
      this.cool=fire?.19/this.systems.fireRate:.68
      if(fire)bolt(p.x,p.y,aim,true)
      if(this.escort){
        const u=p.x-26,v=p.y+13*(this.escort-1)
        bolt(u,v,Math.atan2(o.y-v,o.x-u),true)
      }
      this.game.sound('gun')
    }
    this.bolts=this.bolts.filter(b=>{
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt
      if(dist(b,b.player?o:p)<(b.player?18:14)){
        if(b.player)p.foeHP--
        else if(this.immune<=0){
          p.hull--;this.immune=.72
          this.note('Hull hit  ·  '+p.hull+'/'+this.systems.hull,'hurt')
        }
        return false
      }
      return b.life>0
    })
    if(p.hull<=0){this.tow();return}
    if(p.foeHP<=0){
      this.bolts=[];p.wanted=false;p.bounties++;p.nextJob=p.clock*2+1440
      if(this.course===o)this.course=null
      this.spawnTarget()
      this.grant('Bounty paid',{coin:16+min(8,p.bounties*2)},'piloting',34)
    }
  }
}

const ink='#160f2b',plum='#372644',steel='#615680',pearl='#fff6d8',lip='#ad88b0'
const amber='#ffd665',orange='#fc8546',red='#ff5a6c',cyan='#75f9e8',blue='#367fa3'
function brush(g){
  const box=(c,x,y,w=1,h=1)=>{
    g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h))
  }
  const oval=(c,x,y,w,h)=>{
    for(let i=-h;i<=h;i++){
      const span=round(w*Math.sqrt(1-i*i/(h*h)))
      box(c,x-span,y+i,2*span+1)
    }
  }
  const wire=(c,x,y,u,v,size=1)=>{
    const n=max(1,abs(round(x-u)),abs(round(y-v)))
    for(let j=0;j<=n;j++)box(c,x+(u-x)*j/n,y+(v-y)*j/n,size,size)
  }
  const circle=(c,x,y,r,n=70)=>{
    for(let i=0;i<n;i++)box(c,x+cos(tau*i/n)*r,y+sin(tau*i/n)*r)
  }
  return {box,oval,wire,circle}
}
function art(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  draw(g,brush(g))
  return canvas
}

export function globe(i,seed){
  return art(158,120,(_, {box:b,oval:o})=>{
    const {family}=surveys[i]
    const ramp=surveyColors[i]
    const radius=41+5*(i%3)
    function ring(front){
      for(let j=0;j<=378;j++){
        const a=j/378*PI+(front?0:PI),x=79+74*cos(a),y=60+14*sin(a)-22*cos(a)
        b('#ffe7c476',x,y-3,1,7)
        b(ink,x,y,1,2);b(pearl,x,y-1)
        if(j%6)b(amber,x,y+2)
      }
    }
    const ringed=family===1||i===9||i===14
    if(ringed)ring(false)
    o(ink,79,60,radius+2,radius+2)
    o(ramp[5],79,60,radius+1,radius+1)
    const rng=random(seed+i*8743)
    for(let y=-radius;y<=radius;y++){
      const d=floor(Math.sqrt(radius*radius-y*y))
      for(let x=-d;x<=d;x++){
        const z=Math.sqrt(radius*radius-y*y-x*x)/radius
        const shade=z*.36-(x+y*.6)/radius*.63
        const band=y-3*sin(x*.11)+2*sin(z*9)
        const texture=.5*sin(band*.28)+.36*cos(x*.23+y*.155+(i<3?0:i*.07))+.5*sin(y*.35+z*13)
        let tone=2.3+shade*3.1+texture*.8+(rng()-.5)*.8
        if(family===0&&texture>.66)tone+=1.2
        if(family===1&&(abs(band)>34||texture>.89))tone+=1.7
        if(family===2&&sin(band*.39)>.6)tone-=1
        if(family===3)tone+=texture>.2?1.1:-.65
        if(family===4&&sin(x*.14+z*6+i)*cos(y*.21+z*7)>.59)tone+=2.4
        if(family===5)tone+=sin((band+z*5)*.32)*1.35
        // The city lights wrap around the globe in great orbital rail lines.
        if(i===15){
          const track=round(y+z*7+x*.14),trunk=round(x-z*11)
          if(track%13===0||trunk%17===0){
            b((track+trunk)%7?'#54f7f2':'#ff93ee',79+x,60+y)
            continue
          }
          tone-=1.5
        }
        b(ramp[clamp(round(tone),0,7)],79+x,60+y)
      }
    }
    for(let n=0;n<13;n++){
      const x=rng()*radius-radius*.6,y=rng()*radius-radius*.6
      b('#fff5d476',79+x,60+y,3+rng()*12,1)
    }
    if(ringed)ring(true)
  })
}

function dockArt(id,f){
  const dark=id==='market',teal=id==='beacon'
  const hi=dark?'#ff8bdf':teal?cyan:amber,shade=dark?'#8f326c':teal?'#316788':'#b15342'
  return art(102,88,(_, {box:b,oval:o,wire:l})=>{
    for(const d of [-1,1]){
      b(ink,50+d*37-13,41,26,8)
      b(steel,50+d*37-13,43,26,3)
      for(const y of [26,54]){
        const x=50+d*41
        b(ink,x-8,y,17,17);b(steel,x-7,y+1,15,15);b('#30567d',x-6,y+2,13,12)
        for(let j=0;j<3;j++)b('#7396ae',x-5,y+4+j*4,11)
        b(ink,x,y+1,1,14)
      }
    }
    // Double torus surrounding a lighthouse, with six lit docking bays.
    for(const front of [false,true]){
      if(front){
        b(ink,46,6,9,73);b(shade,48,7,5,71);b(hi,49,12,2,43)
        b(ink,40,22,22,44);b(steel,41,24,20,40)
        for(let j=0;j<4;j++)b('#a5a5cc',43,32+j*8,15,3)
        o(ink,50,24,13,7);o(hi,50,23,11,6)
        o(blue,50,21,8,5);o(cyan,48,20,5,3);o(pearl,46,19,2,1)
        b(hi,49,3+f%2,3,3)
      }
      // Draw the complete silhouette before the metal plates so adjacent
      // columns of the foreground arc cannot overwrite their highlights.
      for(let layer=0;layer<=1;layer++)for(let i=0;i<=168;i++){
        const a=i/168*PI+(front?0:PI),x=50+34*cos(a),y=42+17*sin(a)
        if(!layer){b(ink,x-2,y-3,5,13);continue}
        b(shade,x-1,y-2,3,10)
        b('#a3a1c0',x-1,y-2,3,3);b(hi,x-1,y+4,3,2)
        if(i%12<2)b(plum,x,y-2,1,10)
      }
      for(let j=0;j<3;j++){
        const a=PI*(j+.5)/3+(front?0:PI)
        const x=50+33*cos(a),y=42+17*sin(a)
        b(ink,x-6,y-4,14,13);b(steel,x-5,y-3,12,10)
        b(pearl,x-5,y-3,11);b(ink,x-3,y,8,6)
        b(f===j?pearl:hi,x-2,y+2,6,2)
      }
    }
    for(const d of [-1,1]){
      b(ink,51+d*22-4,61,9,14);b(shade,51+d*22-3,62,7,10)
      b(hi,51+d*22-2,73,5,2+f%2)
      l('#86f3ff88',51+d*22,76,51+d*22,80+f)
    }
  })
}

function worldArt(run){
  const i=run.area.index
  const {family,palette}=surveys[i]
  const rng=random(run.s.seed+782+i*313)
  return art(442,250,(g,{box:b,oval:o,wire:l})=>{
    const base=[
      ['#086170','#1e7984','#348988','#64b695','#87c790','#c4d997'],
      ['#294969','#346095','#6080b5','#7ea9cf','#9fc6d7','#cfe6e2'],
      ['#743340','#a64a42','#ba5540','#cb7651','#de9561','#ecb468'],
      ['#24414d','#2a5456','#3c7162','#568865','#74a46c','#a9be70'],
      ['#2e224a','#3a2c60','#563e78','#6a539a','#896cb2','#9b8adb'],
      ['#8a4a45','#ae6343','#c47b46','#de9755','#e9b868','#f7d991'],
    ][family]
    o(ink,221,125,221,125)
    for(let y=1;y<249;y++){
      const d=max(0,23-min(y,249-y))
      for(let x=d;x<442-d;x++){
        const n=sin((x+y)*.04+i*4)+sin((x-y)*.06+i)+sin(y*.17)+rng()*.7
        b(base[clamp(floor(3+n*.67),0,5)],x,y)
      }
    }
    for(let k=0;k<200;k++){
      const x=15+rng()*412,y=10+rng()*223
      b(k%2?'#ffffff49':'#22153544',x,y,1+rng()*5)
      if(k%3)b('#fff4c445',x+5,y+3,2)
    }
    for(let j=0;j<66;j++){
      const x=round(rng()*412+15),y=round(rng()*213+18)
      if(run.spots.some(a=>hypot(a.x+221-x,a.y+125-y)<35))continue
      const kind=[['shroom','tree','flower'],['tree','ore','rock'],['cactus','rock','log'],
        ['tree','log','bush'],['ore','shroom','flower'],['rock','cactus','ore']][family][j%3]
      const image=scenery(kind,j%4,palette)
      const w=round(image.width*.57),h=round(image.height*.57)
      o('#1c143344',x,y,round(w*.31),3)
      g.drawImage(image,x-floor(w/2),y-h,w,h)
    }
    for(const side of [-1,1]){
      const x=221+side*209
      for(let j=0;j<9;j++)l('#ebf0ce88',x,22+j*24,x,32+j*24)
    }
  })
}

function wreckArt(){
  return art(442,250,(_, {box:b,oval:o,wire:l})=>{
    b(ink,0,0,442,250);b(steel,4,4,434,242)
    b(plum,7,7,428,236)
    for(let x=10;x<420;x+=20)for(let y=10;y<228;y+=18){
      b('#473957',x,y,19,17);b('#584360',x+1,y+1,17)
      b(ink,x+2,y+3);b(ink,x+16,y+14)
      if((x+y)%7===0)for(let j=0;j<4;j++)b(plum,x+5,y+4+j*3,9)
    }
    for(let x=11;x<422;x+=42)for(const y of [8,232]){
      b(ink,x,y,38,10);b(steel,x+1,y+1,36,6)
      b('#742945',x+4,y+2,30,4);b(red,x+11,y+3,16)
    }
    for(const wall of strips){
      const x=221+wall.x,y=125+wall.y-wall.h/2
      b(ink,x-8,y-2,17,142);b(steel,x-7,y,15,138)
      for(let i=0;i<8;i++){
        b(plum,x-6,y+i*17,13,16);b('#826583',x-5,y+i*17+2,11,4)
        b('#654961',x-5,y+i*17+8,11,7)
        b(amber,x-4,y+i*17+10,3)
      }
    }
    for(let j=0;j<17;j++){
      const x=20+(j*117)%391,y=34+(j*87)%171
      o('#20172a77',x,y,9,5)
      l(ink,x,y,x+12,y+5);l('#b6485a',x+11,y+4,x+21,y-2)
      b('#cc7d67',x-4,y-4,5,3)
    }
  })
}

export function spacePages(){
  const pages=[]
  const add=(id,name,category,art,description,stats,source='Menus → Take off → Ascend')=>{
    pages.push({id:'space-'+id,name,category,art,description,stats,source})
  }
  add('flight','Free flight','Guides',['entity','ship',0,0],
    'Repair Moth with the Seed Sigil and a crafted warp drive. Take off and ascend to orbit. Use WASD, arrows or the stick to steer. Plot a route on the chart and steer manually to cancel autopilot.',
    {Chart:'M',Ship:'B',Interact:'E',Laser:'Space',Boost:'Shift',Return:'Home → Descend → Land'})
  add('port','Copper Ring','Places',['entity','shuttle',0,0],
    'The central dock sells fuel, repairs engines and posts bounties. A home spaceport covers service here. A blockade increases fuel burn and customs range.',
    {Coordinates:'0, 0',Rescue:'Ship → Call a rescue tug',Hull:12})
  add('cruise','Deep space cruise','Guides',['icon','pilot'],
    'Plot a long course for automatic acceleration and braking. For manual cruise, steer and hold Boost for 1.25 seconds. Release to slow down. Cruise stretches the distance flown per unit of fuel. Empty tanks and broken engines disable it.',
    {'Auto cruise':'Routes over 1,300 px','Top multiplier':'16×','Map span':'48,000 × 48,000 px','Campaign worlds':'Approach their orbits freely. Story requirements still apply to landing.'})
  add('outposts','Deep space outposts','Places',['entity','shuttle',0,1],
    'Register at an outpost, survey its neighboring planet and file the three readings back at the same desk. Your report unlocks free repairs and fuel there. Each outpost pays once and also posts local pirate bounties.',
    {Outposts:hubs.length-1,'Inner contract':'32 crowns','Outer contract':'58 crowns and 1 star glass','Tracking':'Open Chart to find the matching planet.'})
  add('engine','Ship maintenance','Ships',['icon','hammer'],
    'Boost consumes extra fuel and wears down your engine. Reserve power lets you limp home with an empty tank. A tug returns you to Copper Ring and surrenders contraband. Pilots in distress can pay what they have.',
    {Hull:'12 base, 18 with full plating','Field repair':'2 ore for 30% condition and 4 hull',Refining:'1 aether for 35 fuel',Service:'14 crowns',Tug:'12 crowns'})
  add('rock','Asteroid mining','Gathering',['entity','comet',0,1],
    'Approach an asteroid and hold the beam until the rock bursts. Aether seams and glass seams yield a second, rarer material. Iron drifts return after 2 minutes in flight, aether seams after 4 and glass seams after 6.',
    {Yield:'1 star ore',Prospector:'+1 ore',Tool:'Mine or hold Fire','Mining laser':'Up to 75% faster drilling',Cost:'1 fuel and 0.6% engine wear'})
  add('glass','Star glass','Materials',['icon','gem'],
    'Pressure inside a dark asteroid turns its veins to violet glass. Collect it for orbital construction, shipbuilding and colony upgrades. Stores appear in the ship ledger.',
    {Asteroids:'Glass seams',Surface:'Telescope survey',Salvage:'Wreck hold'})
  add('smuggle','Ghost silk run','Quests',['icon','moon'],
    'Pay the broker at Gloam Dock and deliver to Beacon Nine. Entering the red patrol circle raises suspicion. Steer wide or boost through the edge. A complete scan confiscates the silk.',
    {Cost:'14 crowns',Payout:'32 crowns',Cooldown:'6 minutes in flight'},'Gloam Dock · Southwest of Copper Ring')
  add('bounty','Outer system bounties','Quests',['entity','raider',0,0],
    'Sign a warrant at a public station. Follow the moving target, dodge its shots and hold Fire. Escorts contribute covering fire. A wrecked ship is towed home.',
    {Payout:'18–24 crowns',Recharge:'12 minutes in flight',Range:'198 px'})
  add('wreck','Derelict ships','Places',['entity','wraith',0,3],
    'Start the generator, recover the captain’s tape and repeat the three marks at the hold. Avoid the apparition. Air loss recalls your suit without erasing solved stages.',
    {Wrecks:derelicts.map(([name])=>name).join(', '),Cache:'14 crowns, 1 star glass and 1 Dark Matter',Limit:'One cache per wreck'})
  add('crew','Paid crew','People',['entity','villager',1,0],
    'Hire specialists in the ship menu. All crew share a payroll. Keep crowns in reserve or your crew will disembark when wages come due.',
    {Engineer:'Half engine wear and hull regeneration',Prospector:'Faster drilling and extra ore',Navigator:'Reduced fuel use and slower scans',Payroll:'180 seconds in flight'})
  add('decor','Crew deck furnishings','Ships',['icon','star'],
    'Buy a moon garden, solar runner and aurora lights from Ship → Decor. Store and replace owned furnishings freely. Recruits appear on the cabin deck while employed.',
    {Styles:furnishings.length,Preview:'Live cabin view'})
  add('yards','Orbital stations','Places',['entity','spire',0,1],
    'Build at the north or east anchorage. The new station offers maintenance, ore sales and bounties. Upgrade its drones for free refueling and repairs.',
    {Construction:'52 crowns, 9 ore and 1 star glass',Sites:2})
  for(const item of Object.values(cargo)){
    const {buyer,peak}=bestBuyer(item.id)
    add('cargo-'+item.id,item.name,'Materials',['entity','cargo',item.id,0],
      item.source+' Open Chart → Trade routes to find buyers. Merchants replenish their orders at midnight.',
      {Origin:item.origin,Value:item.base+' crowns base','Best buyer':buyer+' · '+peak+' crowns',Storage:'Backpack or bank'},'Market → Planet cargo → Sell')
  }
  add('kit','Surface equipment','Guides',['icon','warp'],
    'Buy a gas mask to land on Mirror fen or Solar salt. On the ocean planets sail south from the pad and dive in deep blue water. A submarine comes with a suit. Press Q to leave the hatch, swim to an archive or wreck, then return to board and drill the seam.',
    {Skiff:'Standard',Mask:'32 crowns and 3 ore',Suit:'45 crowns, 4 ore, 1 aether',Submarine:'160 crowns, 12 ore, 4 aether, 1 star glass',Chart:'M · Pick a dive site',Sonar:'Space · Stun predators and reveal vaults'},'In orbit → Ship → Kit')
  add('first-contact','First contact','Guides',['icon','compass'],
    'Land on an unlocked survey world. Scan the landing pad, then open Planet survey → First contact and answer the signal. Bring the named local material or complete both field tasks in order. Return to the pad out of combat.',
    {Worlds:envoys.length,'Supply pact':'One extra local export per colony production cycle','Service pact':'Free fuel and engine repairs on the first landing of each new day',
      'Daily pay':'4 local coins, 24 Diplomacy XP and 2 standing. After three deliveries earn 6 local coins per day.'},
    'Your first delivery decides the permanent pact. Further requests change at each handover. Progress survives takeoff. One handover per world each day.')
  worldTypes.forEach((type,i)=>add('survey-'+i,type,'Planets',['planet',i+5],
    surveys[i].description+' '+biomes[i].tip+' Open the journal to scan the harbor, cave entrance and capital. '+(i===15?'Find Neon Meridian east of Relay Zero in every system.':'Each seed gives the planet its own name.'),
    {Gravity:gravities[i]+' g','Walking speed':round(walkingSpeed(gravities[i]))+' px/s',Capital:biomes[i].town,Hazard:biomes[i].hazard,Envoy:envoys[i].name,Request:envoys[i].title,Trade:Object.values(cargo)[i+4].name,Export:names[resources[i]],Tasks:readings(i).join(' · ')},
    i===15?'Ascend → Chart → Relay Zero → Neon Meridian':
    'Ascend → Chart → '+hubs[max(0,i-2)][0]+' · Select the '+type.toLowerCase()+' survey and land at the marked site.'))
  add('settle','Uncharted colonies','Places',['entity','house',0,2],
    'Land on an uncharted world. Complete the three local readings. Build at the marked colony site. Collect exports in person and upgrade to a spaceport.',
    {Worlds:surveys.length,Tiers:3,Production:'180 seconds in flight',Storage:'Two deliveries',Spaceport:'Requires a Starheart from a vein or vault'})
  add('fleet','Expedition fleet','Ships',['entity','ship',2,2],
    'A colony, spaceport or orbital station unlocks commissioning. Retain idle escorts as wingmen or dispatch them on paid expeditions. Collect completed routes from the fleet tab.',
    {Ships:4,EscortLimit:3,Dispatch:'6 crowns',Routes:'Mail, ore and star glass'})
  return pages
}

export function exploreSpace(game,done,{ascent=false,warpTo,pilot}={}){
  if(!ready(game.s)||!game.s.inOrbit)return false
  const expedition=new Expedition(game,{ascent})
  // Old saves could be on a compact survey platform. Resume just above
  // that planet, preserving readings and colonies for the new surface.
  if(expedition.surface)expedition.leave()
  expedition.save()
  mountSpace(expedition,done,warpTo,pilot)
  return true
}

function viewport(run,canvas){
  const g=canvas.getContext('2d',{alpha:false})
  const {box:b,oval:o,wire:l,circle}=brush(g)
  let w,h,back,land,location,touchdown=-5,ignition=run.p.clock,range
  const calm=matchMedia('(prefers-reduced-motion: reduce)')
  const cache=new Map()
  function remember(key,fn){
    if(!cache.has(key))cache.set(key,fn())
    return cache.get(key)
  }
  const rng=random(run.s.seed+9012)
  const stars=Array.from({length:226},(_,i)=>[rng(),rng(),.06+i%4*.07])
  const image=(kind,v=0,f=0,dir=0)=>remember([kind,v,f,dir].join('/'),()=>actor(kind,v,f,dir))
  const ship=(v,f,gear=0)=>remember('ship'+v+f+gear,()=>vessel(v,f,gear/4))
  function resize(){
    const aspect=clamp(canvas.clientWidth/max(1,canvas.clientHeight),.55,3.8)
    h=canvas.height=round(max(238,min(410,428/aspect)))
    w=canvas.width=round(h*aspect)
    g.imageSmoothingEnabled=false
    back=sky(w,h,3);range=null
  }
  function paint(a,x,y,width=a.width,mirror=false){
    const height=round(a.height*width/a.width)
    if(mirror){g.save();g.translate(round(x),round(y));g.scale(-1,1);x=0;y=0}
    g.drawImage(a,round(x-width/2),round(y-height/2),width,height)
    if(mirror)g.restore()
  }
  function label(text,x,y,color=pearl){
    g.font='11px Jersey,monospace';g.textAlign='center'
    const width=Math.ceil(g.measureText(text).width)+9
    x=round(clamp(x,width/2+2,w-width/2-2));y=round(y)
    b('#191128cc',x-width/2,y-9,width,13)
    g.fillStyle=color;g.fillText(text,x,y+1)
  }
  function wing(p,x,y,f){
    const power=min(2,hypot(run.speed.x,run.speed.y)/146)
    const right=cos(run.aim)>=0
    for(let i=0;i<run.escort;i++){
      paint(ship((run.s.shipIndex+i+1)%shipNames.length,f),x-30+i*12,y+15*(i%2===0?1:-1)+sin(p.clock*5+i)*2,18,right)
    }
    if(location){location='';ignition=p.clock}
    const launch=calm.matches?0:clamp(1-(p.clock-ignition)/.9,0,1)
    const index=run.s.shipIndex||0
    if(run.immune>.4)circle(cyan,x,y,23)
    g.save()
    g.translate(round(x),round(y+(calm.matches?0:sin(p.clock*4))))
    if(right)g.scale(-1,1)
    if(!calm.matches)g.rotate(-clamp(run.speed.y*.0015,-.24,.24))
    engines(g,index,p.clock,power+launch*.9,min(p.hull/run.systems.hull,.32+p.engine*.0068),run.immune>.35,calm.matches)
    paint(ship(index,f,round(launch*4)),0,0,41)
    g.restore()
  }
  function orbit(p,ox,oy,f){
    const hx=round(p.x+ox),hy=round(p.y+oy)
    if(run.course){
      const end=run.course,u=end.x-p.x,v=end.y-p.y,len=hypot(u,v)||1
      for(let j=25+(p.clock*14)%10;j<min(310,len);j+=10)b(amber,hx+u*j/len,hy+v*j/len,3,2)
    }
    for(const z of run.targets){
      const x=round(z.x+ox),y=round(z.y+oy)
      if(x<-86||y<-87||x>w+86||y>h+92)continue
      const d=dist(p,z),near=d<z.r+33,mark=run.course===z
      if(z.kind==='rock'){
        const c=z.name==='Glass seam'?'#d89cff':z.name==='Aether seam'?cyan:'#f8a860'
        paint(remember('rock',meteor),x,y,z.r*2)
        b(c,x-4,y-8,3,4);b(c,x-6,y-7,7,2);b(c,x+3,y+1,2,3)
        if(d<=z.r+78||mark){
          circle(c,x,y,z.r+4,21)
          label(z.name,x,y-z.r-8,c)
        }
        continue
      }
      if(z.kind==='realm'){
        drawPlanet(g,x,y,z.r,z.index,p.clock,run.s.seed)
      }else if(z.kind==='planet'){
        paint(remember('globe'+z.index,()=>globe(z.index,run.s.seed)),x,y)
        const angle=p.clock*.55+z.index
        o(pearl,x+cos(angle)*72,y+sin(angle)*34,4,4)
      }else if(z.kind==='wreck'){
        const art=remember('corsair'+f,()=>corsair(f))
        g.globalAlpha=.72;paint(art,x,y+sin(p.clock*.7)*3,78);g.globalAlpha=1
        for(let j=0;j<7;j++)b(j%2?steel:orange,x-44+sin(j*3+p.clock*.45)*9,y+8*j-28,3,2)
        b(ink,x-14,y-11,4,22);b(ink,x-6,y-21,2,6)
        if(f%2)b(red,x+11,y-1,7,3)
      }else if(z.kind==='yard'&&!p.yards[z.index]){
        circle(amber,x,y,29,39);b(amber,x-7,y,15,2);b(amber,x,y-7,2,15)
        for(const d of [-1,1])paint(remember('drone'+f,()=>sentry(f)),x+26*d,y+sin(p.clock*2)*4*d,14)
      }else paint(remember('dock'+z.kind+f,()=>dockArt(z.kind,f)),x,y)
      if(near||mark)circle(mark?amber:cyan,x,y,z.r+13,43)
      if(z.kind==='realm'||z.kind==='planet'){
        const info=run.access(z)
        label(z.name,x,y-z.r-14,pearl)
        label(info.open?info.current?'HOME':'OPEN':'LOCKED',x,y+z.r+13,info.open?cyan:red)
      }else label(z.name,x,y-z.r-12,near?cyan:pearl)
    }
    if(p.cargo){
      const z=run.patrol,x=ox+z.x,y=oy+z.y
      if(hypot(x-hx,y-hy)<w+z.r){
        circle(red,x,y,z.r,149)
        l('#ff493f77',x,y,x+cos(p.clock*3)*z.r,y+sin(p.clock*3)*z.r)
        paint(remember('raider',raider),x,y)
        label('CUSTOMS',x,y-23,red)
      }
    }
    if(run.pirate){
      const z=run.enemy,x=ox+z.x,y=oy+z.y
      if(abs(x)<w+80&&abs(y)<h+80){
        paint(remember('corsair'+f,()=>corsair(f)),x,y,53)
        label(z.name+' · '+p.foeHP+' HP',x,y-28,red)
      }
    }
    wing(p,hx,hy,f)
    for(const a of run.bolts)l(a.player?cyan:orange,ox+a.x,oy+a.y,ox+a.x-.04*a.vx,oy+a.y-.04*a.vy,2)
    if(run.dig){
      const z=run.dig
      l('#dd6aff77',hx,hy,ox+z.x,oy+z.y,3);l(pearl,hx+1,hy+1,ox+z.x,oy+z.y)
      b(ink,hx-19,hy+20,38,5);b(cyan,hx-18,hy+21,36*run.mining/1.55,3)
    }
    // Local radar shows relative heading to the nearest sites. The outer
    // ring clamps distant targets so they stay visible while flying away.
    const ax=w-39,ay=round(h*.31)
    o('#150f28ca',ax,ay,29,29);circle(steel,ax,ay,29,104);circle('#62508188',ax,ay,15,60)
    b('#ac9ada55',ax-27,ay,55);b('#ac9ada55',ax,ay-27,1,55)
    for(const z of [...run.targets,run.pirate,p.cargo?run.patrol:null]){
      if(!z)continue
      const dx=z.x-p.x,dy=z.y-p.y,n=max(11,dist(p,z)/26)
      if((z.kind==='rock'&&n>11||n>45)&&z!==run.course)continue
      const color=z===run.course?amber:!z.kind||z.kind==='pirate'?red:z.kind==='planet'?'#cd9dff':z.kind==='rock'?lip:cyan
      const size=z.kind==='rock'?1:3
      b(color,ax+dx/n-1,ay+dy/n-1,size,size)
    }
    b(pearl,ax-2,ay,5);b(pearl,ax,ay-2,1,5)
  }
  function landing(p,ox,oy,f){
    if(location!==p.location){
      land=run.wreck?wreckArt():worldArt(run)
      location=p.location
      touchdown=p.clock
      range=null
    }
    if(!run.wreck){
      const realm=run.area.palette
      range??=mountains(w+56,h+28,realm)
      const shift=calm.matches?0:round(p.u*.09)
      g.drawImage(range,-28-shift,-14-(calm.matches?0:round(p.v*.1)))
    }
    g.drawImage(land,ox-221,oy-125)
    const near=run.nearby
    for(const z of run.spots){
      const x=z.x+ox,y=z.y+oy
      const name=z.id
      let done=false
      if(name==='launch'){
        const p0=calm.matches||run.wreck?1:clamp((p.clock-touchdown)/1.3,0,1)
        const drop=(1-p0)**2,sy=y-21-round(drop*61)
        o('#2317336b',x-7,y,round(21-drop*10),3)
        if(p0<1){
          for(const d of [-1,1]){
            const base=x-7+d*11
            b('#38cde999',base-2,sy+12,5,round(4+6*drop))
            b('#f4fff3',base,sy+11,2,round(4+3*drop))
            for(let k=0;k<8;k++){
              const dust=(p0*2.6+k/8)%1
              if(p0>.25)b(k%2?'#ffe8aa99':'#ffeec366',base+d*dust*24,y-sin(dust*PI)*6,2+3*dust,2)
            }
          }
        }
        paint(ship(run.s.shipIndex||0,f,round(clamp((p0-.12)*1.5,0,1)*4)),x-7,sy,56)
      }
      else if(name==='colony'){
        const n=run.survey.level
        if(n){
          for(let i=0;i<n;i++)paint(remember('home'+i,()=>scenery(i===2?'tower':'house',i,0)),x+(i===2?28:-i*28),y-13,35)
        }else paint(image('sign'),x,y-6)
        done=n===3
      }else{
        const artName=({power:'shrine',log:'letter',hold:'chest',soil:'ore',fossil:'shrine',sky:'tower'})[name]
        done=run.wreck?!!(run.hulk&({power:1,log:2,hold:4})[name]):!!(run.survey.survey&1<<z.index)
        if(['ore','tower'].includes(artName))paint(remember(artName,()=>scenery(artName,0,0)),x,y-8,26)
        else paint(image(artName,done?1:0,f),x,y-9,24)
      }
      const hue=done?cyan:amber
      circle(hue,x,y,19,21)
      if(near!==z&&x>0&&x<w)label(done?'Complete':z.name,x,y-(name==='launch'?42:29),hue)
    }
    const step=floor(p.clock*(run.walking?28:4))%12
    const pose=heroPose(run.s,run.walking?'walk':'idle','sword')
    const hero=remember([pose,step,run.dir].join('/'),()=>actor('hero',0,step,run.dir,pose))
    const x=p.u+ox,y=p.v+oy
    o('#28163499',x,y+7,9,3)
    paint(hero,x,y-5)
    if(run.wreck){
      const gx=run.ghost
      if(gx)paint(image('wraith',0,f),gx.x+ox,gx.y+oy,32)
      const light=g.createRadialGradient(x,y,18,x,y,run.hulk&1?174:115)
      light.addColorStop(0,'#00000000');light.addColorStop(1,run.hulk&1?'#100e2759':'#100e27a8')
      g.fillStyle=light;g.fillRect(ox-221,oy-125,442,250)
      if(run.immune>1)circle(red,x,y,20)
    }
  }
  function camera(){
    if(!run.area)return run.p
    // Keep the landing site framed near the edge of a small walkable map.
    // Pointer coordinates use this same camera so the objects remain tappable.
    const dx=max(0,249-w/2),dy=max(0,169-h/2)
    return line(clamp(run.p.u,-dx,dx),clamp(run.p.v,-dy,dy))
  }
  function draw(){
    const p=run.p,t=p.clock,f=floor(t*7)%4
    g.drawImage(back,0,0)
    for(const [a,d,v] of stars){
      const x=((a*w-v*p.x+t*v*4)%w+w)%w,y=((d*h-v*p.y)%h+h)%h
      if(run.cruising&&!calm.matches&&!run.area){
        const size=min(30,hypot(run.speed.x,run.speed.y)*v*.03)
        l(v>.22?'#99f7fb':'#655881',x,y,x-size*cos(run.aim),y-size*sin(run.aim))
      }else b(v>.22?'#efcfeb':'#9d82b4',x,y,v>.22?2:1,1)
    }
    const focus=camera(),x=round(w/2-focus.x),y=round(h/2-focus.y)
    if(run.area)landing(p,x,y,f)
    else orbit(p,x,y,f)
  }
  function tunnel(t,index){
    const fade=min(1,t*3),x=w/2,y=h/2,depth=t*t
    if(fade<1)draw()
    g.save()
    g.globalAlpha=fade
    const glow=g.createRadialGradient(x,y,2,x,y,h*.67)
    glow.addColorStop(0,'#b5fffa')
    glow.addColorStop(.09+depth*.17,'#3069a0')
    glow.addColorStop(.44+depth*.25,'#3a235d')
    glow.addColorStop(1,'#100f25')
    g.fillStyle=glow;g.fillRect(0,0,w,h)
    for(const [a,d,v] of stars){
      const r=(d+depth*(.66+v))%1
      const dx=cos(a*tau)*w*.66,dy=sin(a*tau)*h*.66
      const head=r*r,tail=head*(1-.85*t*v)
      l(v>.23?'#e5fcff':v>.14?'#70cef9':'#a082ee',x+dx*tail,y+dy*tail,x+dx*head,y+dy*head)
    }
    for(let i=0;i<4;i++){
      const r=(i/4+depth)%1
      circle('#82f3ff88',x,y,9+r*r*h*.65,160)
    }
    paint(ship(run.s.shipIndex,floor(t*24)%4),x,y,round(41+12*sin(t*Math.PI)-depth*34),cos(run.aim)>=0)
    label('Warp · '+worlds[index].name,x,y+h*.32)
    g.restore()
  }
  resize()
  return {resize,draw,camera,tunnel}
}

function el(tag,cls='',text=''){
  const n=document.createElement(tag)
  n.className=cls;n.textContent=text
  return n
}
function button(name,act,cls='action'){
  const b=el('button',cls,name)
  b.type='button';b.onclick=act
  return b
}

function mountSpace(run,done,warpTo,pilot){
  const world=document.getElementById('world')
  const root=el('section','voyage')
  root.tabIndex=-1
  root.setAttribute('role','dialog');root.setAttribute('aria-label','Free flight')
  const canvas=el('canvas','voyageScene')
  const bar=el('header','voyageBar')
  const gauges=el('div','voyageVitals')
  const tags=el('div','voyageTitle')
  const dock=button('Dock',interact,'action primary voyageUse')
  const controls=el('div','voyageCommands')
  const chart=button('Chart',()=>menu('chart'))
  const bridge=button('Ship',()=>menu('ship'))
  const exit=button('Home',back)
  controls.append(chart,bridge,exit)
  bar.append(gauges,tags,controls)
  const hints=el('div','voyageHelp')
  const message=el('div','voyageMsg')
  message.setAttribute('role','status')
  const pad=el('div','flight-pad')
  const stick=el('div','flight-stick')
  stick.dataset.localControl=canvas.dataset.localControl=''
  stick.append(el('span'))
  const laser=button('Fire',null,'flight-fire'),boost=button('Boost',null,'flight-dash')
  pad.append(stick,laser,boost)
  const shade=el('div','voyageShade')
  shade.hidden=true
  const underlay=[canvas,bar,dock,pad]
  root.append(canvas,bar,dock,pad,message,hints,shade)
  const dimmed=[...world.children].filter(e=>e instanceof HTMLElement&&!e.inert)
  dimmed.forEach(e=>e.inert=true)
  world.append(root)
  root.focus({preventScroll:true})
  const scene=pilot?.headless?null:viewport(run,canvas)
  const events=new AbortController()
  const on=(obj,type,fn)=>obj.addEventListener(type,fn,{capture:true,signal:events.signal})
  const p=run.p,keys=new Set()
  let axis=[0,0],finger,held=false,fast=false,finished=false
  let current='',walkTo=null,laserLock=false,pulseUntil=0,boostUntil=0
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
  function clear(){
    keys.clear();axis=[0,0];fast=held=laserLock=false;finger=null
    pulseUntil=boostUntil=0
    walkTo=null
    stick.firstChild.style.transform=''
  }
  function close(){
    shade.hidden=true;shade.replaceChildren();current=''
    underlay.forEach(e=>e.inert=false)
    clear();root.focus({preventScroll:true})
  }
  function back(){
    if(current){close();return}
    if(run.area){clear();run.leave();return}
    const planet=run.nearby
    if(planet?.kind==='realm'&&planet.index===run.s.r)return descend(planet)
    clear();run.plot(run.home.id)
    run.note('Returning to '+run.home.name+' · Steer to cancel')
  }
  function descend(planet){
    if(!reachable(run.s,planet.index)){
      run.note(run.access(planet).reason||'Repair the warp drive')
      return
    }
    finish({land:planet.index})
  }
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  let jump=null
  function warp(index){
    if(jump||index===run.s.r||!reachable(run.s,index))return
    if(!pilot&&reduced.matches)return finish({warp:index})
    close()
    root.inert=true
    bar.hidden=dock.hidden=pad.hidden=hints.hidden=message.hidden=true
    jump={index,t:0}
  }
  function finish(result){
    if(finished)return
    finished=true
    run.save()
    if(scene)dissolve(canvas)
    events.abort()
    stop()
    root.remove()
    dimmed.forEach(e=>e.inert=false)
    done(result)
  }
  function interact(){
    const o=run.nearby
    if(!o)return
    if(o.kind==='realm'||o.kind==='planet'){
      const info=run.access(o)
      if(!info.open){
        if(info.gear)return menu('kit',info.reason)
        return run.note(info.reason)
      }
      if(o.kind==='planet')return finish({survey:o.index})
      return descend(o)
    }
    if(o.kind==='rock'){laserLock=!laserLock;return}
    if(o.kind==='launch'){clear();run.leave();return}
    if(o.kind==='wreck'){clear();run.embark(o);return}
    menu('near')
  }
  function subtitle(section){
    const a=run.area
    if(section==='chart')return 'Select a destination to fly there. Steer to cancel.'
    if(section==='crew')return 'Payroll · '+run.wages+' crowns'+(p.crew?' in '+nice(p.pay-2*p.clock):' per 180 seconds in flight')
    if(section==='kit')return 'Surface equipment · Fitted once for your whole fleet'
    if(section==='decor')return 'Furnishings and crew appear on your ship’s deck.'
    if(section==='fleet')return 'Active escorts · '+run.escort+'   Local ships · '+p.fleet.length+'/4'
    if(section==='ship')return 'Fuel '+Math.ceil(p.fuel)+'%  ·  Engine '+Math.ceil(p.engine)+'%  ·  Hull '+p.hull+'/'+run.systems.hull
    if(run.wreck&&run.hulk&2)return 'Tape · '+run.combination.map(k=>codewords[k]).join(' › ')+'  ·  '+run.tones+'/3'
    if(run.surface)return a.name+(a.name===worldTypes[a.index]?'':' · '+worldTypes[a.index])+'   Survey '+countBits(run.survey.survey)+'/3'
    return run.realm.blockade?'Blockade · Higher fuel use and wider customs scans':'Port services · Trade, repairs and commissions'
  }
  // The chart can have different zoom, filters and button order on every
  // screen. Replay its chosen destination against the current system.
  function chartChoice(action,id){
    if(current!=='chart')return
    if(action==='close')return close()
    const body=run.targets.find(o=>o.id===id)||(run.pirate?.id===id&&run.pirate)
    if(!body)return
    if(action==='course'){close();run.plot(id)}
    if(action==='warp'&&body.kind==='realm')warp(body.index)
    if(action==='kit')menu('kit')
  }
  function select(action,id=''){
    pilotInput(pilot,'chart',chartChoice,action,id)
  }
  function menu(section,note=''){
    const top=shade.querySelector('.voyageBody')?.scrollTop||0
    const same=current===section
    current=section
    clear()
    underlay.forEach(e=>e.inert=true)
    const modal=el('section','frame voyagePanel')
    const head=el('div','voyageHead')
    const name=section==='near'?run.nearby?.name:section==='chart'?'Outer system':shipNames[run.s.shipIndex||0]+' · Bridge'
    modal.setAttribute('role','dialog');modal.setAttribute('aria-label',name)
    const x=button('×',close,'close')
    x.setAttribute('aria-label','Resume flight')
    head.append(el('span','',name),x)
    const body=el('div','body voyageBody')
    if(!['near','chart'].includes(section)){
      const tabs=el('div','tabs')
      for(const [id,title] of [['ship','Status'],['kit','Kit'],['crew','Crew'],['decor','Decor'],['fleet','Fleet']]){
        tabs.append(button(title,()=>menu(id),id===section?'current':''))
      }
      body.append(tabs)
    }
    if(section==='kit')body.append(button('Back to chart',()=>menu('chart')))
    if(section!=='chart'){
      const goods=el('div','goods')
      for(const [id,img] of [['coin','coin'],['ore','ore'],['crystal','crystal'],['glass','gem']]){
        const value=el('span','',amount(run.s,id)+' '+names[id])
        value.prepend(icon(img));goods.append(value)
      }
      body.append(goods)
    }
    body.append(el('div','voyageInfo',note||subtitle(section)))
    if(section==='chart'){
      modal.classList.add('voyageChart')
      modal.dataset.localControl=''
      x.onclick=()=>select('close')
      if(scene)spaceChart(run,body,{course:id=>select('course',id),warp:i=>select('warp','realm'+i),kit:id=>select('kit',id)})
    }
    else {
      if(section==='decor'){
        const interior=cabin(run.s.shipIndex||0)
        decorateCabin(interior.getContext('2d'),run.s,221,146)
        interior.className='voyageCabin';body.append(interior)
      }
      for(const a of run.offers(section)){
        const row=el('div','row')
        const desc=el('div','info',a.label)
        desc.append(el('div','desc',a.hint))
        if(a.lock||Object.keys(a.cost).length)desc.append(el('div','price',a.lock||price(a.cost)))
        const btn=button(a.lock==='Fitted'?'Fitted':a.lock?'Locked':section==='kit'?'Fit':'Select',()=>{
          if(!btn.isConnected||!run.buy(a.id,section))return
          if(['bounty','load','tow'].includes(a.id))close()
          else menu(section,run.notice)
        },a.lock?'action':'action primary')
        btn.disabled=!!a.lock
        btn.setAttribute('aria-label',a.label)
        row.append(desc,btn)
        body.append(row)
      }
    }
    modal.append(head,body)
    shade.replaceChildren(modal);shade.hidden=false
    if(same)body.scrollTop=top
    x.focus({preventScroll:true})
  }
  function countBits(n){return (n&1)+((n>>1)&1)+((n>>2)&1)}
  function hud(){
    const spot=run.nearby
    const objective=run.course?run.course.name+' · '+round(dist(p,run.course)).toLocaleString('en-US')+' px':
      run.surface?run.area.name+' · Survey '+countBits(run.survey.survey)+'/3':
      run.wreck?run.area.name+' · '+(['Generator','Tape','Hold','Cleared'][countBits(run.hulk)]):
      p.cargo?'Ghost silk · Scan '+round(p.heat)+'%':p.wanted?'Hunt '+run.enemy.name:run.sector.name+' sector'
    text(tags,(run.cruising?'Cruise · ':'')+objective)
    text(gauges,run.wreck?'Air '+Math.ceil(p.air)+'%':run.surface?worldTypes[run.area.index]+' · '+gravities[run.area.index]+' g':
      'Fuel '+Math.ceil(p.fuel)+'%  ·  Engine '+Math.ceil(p.engine)+'%  ·  Hull '+p.hull+'/'+run.systems.hull)
    const home=spot?.kind==='realm'&&spot.index===run.s.r
    text(exit,run.area?'Launch':home?'Descend':'Home')
    chart.hidden=laser.hidden=!!run.area
    text(boost,run.area?'Run':'Boost')
    text(laser,run.seam?'Mine':'Fire')
    dock.hidden=!spot||home
    if(spot?.kind==='planet')text(dock,(run.access(spot).open?'Land · ':'Locked · ')+spot.name)
    else if(spot?.kind==='realm')text(dock,(reachable(run.s,spot.index)?'Descend · ':'Locked · ')+spot.name)
    else if(spot)text(dock,(run.area?'':(laserLock&&spot.kind==='rock'?'Stop':run.label)+'  ·  ')+spot.name)
    const msg=run.until>p.clock?run.notice:run.wreck&&run.hulk===3?'Tape · '+run.combination.map(k=>codewords[k]).join(' › '):''
    text(message,msg);message.hidden=!msg
    const tips=run.area?'WASD  ·  Walk     E  ·  Use     Esc  ·  Launch':'WASD  ·  Fly    Shift  ·  Cruise    Space  ·  Fire    E  ·  Use    M  ·  Chart'
    text(hints,spot?.kind==='planet'&&run.access(spot).open?'Signal · '+contactSignal(run.s,spot.index)+' · Planet survey':tips)
  }
  function key(e){
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const k=gameKey(e).toLowerCase(),down=e.type==='keydown'
    if(!k)return
    e.stopPropagation()
    if(jump)return
    if(k==='escape'&&down&&!e.repeat){e.preventDefault();back();return}
    if(current){
      if(down&&!e.repeat&&(k==='m'||k==='b'))close()
      return
    }
    // A focused button is activated by its native click in both replays.
    if(k==='tab'||k==='enter'||k===' '&&e.target.closest?.('button'))return
    e.preventDefault()
    if(!down){keys.delete(k);return}
    if(e.repeat)return
    if(k==='m'&&!run.area)menu('chart')
    else if(k==='b')menu('ship')
    else if(k==='e')interact()
    else keys.add(k)
  }
  on(window,'keydown',key);on(window,'keyup',key)
  on(window,'blur',clear)
  if(scene)on(window,'resize',scene.resize)
  on(document,'visibilitychange',()=>{clear();run.save()})
  const rotated=()=>matchMedia('(orientation:portrait) and (pointer:coarse)').matches
  function delta(e,obj){
    const r=obj.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
    return rotated()?[y,-x]:[x,y]
  }
  function steer(x,y){
    if(current||jump)return
    axis=[x,y]
    stick.firstChild.style.transform='translate('+axis[0]*22+'px,'+axis[1]*22+'px)'
  }
  stick.onpointerdown=e=>{
    stick.setPointerCapture(e.pointerId);finger=e.pointerId
    stick.onpointermove(e)
  }
  stick.onpointermove=e=>{
    if(finger!==e.pointerId)return
    const [x,y]=delta(e,stick),n=max(stick.clientWidth*.3,hypot(x,y))
    const quiet=hypot(x,y)<5
    pilotInput(pilot,'stick',steer,quiet?0:x/n,quiet?0:y/n)
  }
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=()=>{
    if(finger!=null)pilotInput(pilot,'stick',steer,0,0)
    finger=null
  }
  for(const [btn,set] of [[laser,v=>held=v],[boost,v=>fast=v]]){
    // Keep fast taps alive for at least one render, including low-FPS devices.
    const tap=()=>{
      if(btn===laser){
        if(run.seam)laserLock=!laserLock
        else pulseUntil=p.clock+.22
      }else boostUntil=p.clock+.45
    }
    let press=0
    btn.onpointerdown=e=>{press=p.clock;btn.setPointerCapture(e.pointerId);set(true)}
    btn.onpointerup=()=>{set(false);if(p.clock-press<.21)tap()}
    btn.onpointercancel=btn.onlostpointercapture=()=>set(false)
    btn.onclick=e=>{if(!e.detail)tap()}
  }
  canvas.onpointerdown=e=>{
    const focus=scene.camera()
    const [dx,dy]=delta(e,canvas),x=focus.x+dx*canvas.width/canvas.clientWidth,y=focus.y+dy*canvas.height/canvas.clientHeight
    pilotInput(pilot,'aim',aim,x-run.here.x,y-run.here.y)
  }
  function aim(dx,dy){
    if(current||jump)return
    const x=run.here.x+dx,y=run.here.y+dy
    const target=run.area?line(clamp(x,-202,202),clamp(y,-109,109)):line(clamp(x,-extent,extent),clamp(y,-extent,extent))
    const hit=run.targets.find(o=>dist(o,target)<o.r+5||o.id==='launch'&&hypot(o.x-x-7,o.y-y-21)<23)
    if(hit&&hit===run.nearby){interact();return}
    if(run.area)walkTo=run.walkRoute(hit||target)
    else if(hit)run.plot(hit.id)
    else run.course={...target,r:-13,name:'Waypoint'}
  }
  const queueStart=p.clock
  function frame(dt){
    if(finished)return
    if(jump){
      jump.t=min(1,jump.t+dt)
      if(scene&&!reduced.matches)scene.tunnel(jump.t,jump.index)
      if(jump.t>=1)return finish({warp:jump.index})
    }else if(!current){
      const pressed=(k,a)=>Number(keys.has(k)||keys.has(a))
      let x=axis[0]+pressed('d','arrowright')-pressed('a','arrowleft')
      let y=axis[1]+pressed('s','arrowdown')-pressed('w','arrowup')
      if(x||y||!run.area)walkTo=null
      if(walkTo){
        const next=walkTo[0],len=dist(next,run.here)
        if(len<(next.r||4)){
          walkTo.shift()
          if(!walkTo.length)walkTo=null
          if(next===run.nearby)interact()
        }else{x=(next.x-p.u)/len;y=(next.y-p.v)/len}
      }
      if(!run.seam)laserLock=false
      if(typeof warpTo==='string'&&p.clock-queueStart>.9){run.plot(warpTo);warpTo=null}
      if(Number.isInteger(warpTo)&&p.clock-queueStart>.9){
        const destination=warpTo;warpTo=null
        warp(destination)
        if(finished)return
      }
      run.tick(dt,{x,y,boost:fast||p.clock<boostUntil||keys.has('shift'),fire:held||p.clock<pulseUntil||laserLock||keys.has(' ')})
      scene?.draw()
      hud()
    }
  }
  const stop=flightLoop(pilot,frame,clear,{stick:steer,aim,chart:chartChoice},.06)
}

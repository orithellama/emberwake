import {woodLevel} from './harvest-levels.js'
import {moves} from './enemies.js'
import {localCargo} from './cargo.js'
import {raw,rawId,planetIndex,costPlan} from './harvests.js'
import {localMint,province} from './regions.js'
import {culture} from './cultures.js'
import {homeKill,verdict} from './provinces.js'

// Each market has a primary industry and a recurring shortage. Supply runs
// spend the buyer's reserve and replenish its food stores or workshops.
const industries=[
  ['Orchard co-ops','flower','ore'],['Boiler foundries','ore','tree'],
  ['Bell casting','ore','shroom'],['Memory lamps','shroom','flower'],
  ['Tidal pumps','flower','ore'],['Winter lodges','tree','flower'],
  ['Siege engines','ore','tree'],['Deep furnaces','ore','shroom'],
  ['Lens grinders','ore','flower'],['Resonance mills','tree','ore'],
  ['Orchard terraces','flower','shroom'],['Air filters','shroom','tree'],
  ['Floating masonry','ore','tree'],['Ancestor groves','tree','flower'],
  ['Solar stills','ore','flower'],['Canal yards','tree','ore'],
  ['Candle works','shroom','flower'],['Dye caravans','flower','tree'],
  ['Pressure domes','shroom','ore'],
  ['Signal foundries','ore','flower']
]
export const industry=s=>industries[province(s)]
const basic={wood:'tree',ore:'ore',shroom:'shroom',flower:'flower'}
const cap=(n,limit)=>Math.min(limit,Math.max(0,n))
const read=(n,fallback,limit)=>Number.isSafeInteger(n)?cap(n,limit):fallback
const beat=s=>Math.floor(s.minutes/180)
export function villageState(saved,k,planet,now){
  const free=k===1||k>=3&&(planet+k)%2===0
  const until=read(saved?.until,0,now+8)
  const mode=['defend','plunder','liberate'].includes(saved?.mode)&&until&&k?saved.mode:''
  const rule=k>=3&&['rival','crown'].includes(saved?.rule)?saved.rule:'realm'
  const road=saved?.road===true
  return {free,food:read(saved?.food,free?52:30,80),reserve:read(saved?.reserve,12,24),
    rule,road,agreement:road&&rule!=='rival'&&saved.agreement===true,patrol:road&&rule!=='rival'&&saved.patrol===true,
    until,mode,mask:mode?read(saved?.mask,0,6):0,wall:read(saved?.wall,0,3),
    peace:read(saved?.peace,0,now+24),wins:read(saved?.wins,0,1e6),losses:read(saved?.losses,0,1e6)}
}
function clear(v,now){
  v.mode='';v.mask=0;v.until=0;v.peace=now+12
}
export function villageTick(p,a,k,now,local,blockade,announce){
  const v=p.v
  if(!p.health){
    if(v.mode)clear(v,now)
    return
  }
  const production=v.free?(p.health>=40?6:3):blockade?0:a.war?2:4
  if(v.rule==='rival')v.food=cap(v.food-2,80)
  v.food=cap(v.food+production-4,80)
  if(v.food>55&&p.health<100)p.health++
  if(!v.food&&p.health>20)p.health--
  v.reserve=cap(v.reserve+(v.food?2:1),24)
  if(v.mode&&now>=v.until){
    if(v.mode==='defend'){
      const loss=Math.max(0,18-v.wall*5-Number(v.patrol)*10-3*((v.mask&1)+((v.mask>>1)&1)+((v.mask>>2)&1)))
      p.health=Math.max(10,p.health-loss)
      v.food=Math.max(0,v.food-loss)
      if(v.wall)v.wall--
      v.losses++
      announce(a,now,p.name+' lost '+loss+' supplies to '+a.rival+'.')
      if(k>=3&&loss>=12)verdict(a,p,now,announce)
    }else announce(a,now,p.name+' drove off the last of the raiders.')
    clear(v,now)
  }
  // Never lay siege to the capital. An alarm lasts twelve game hours.
  if(k>0&&k!==2&&v.rule!=='rival'&&!v.mode&&now>=v.peace&&local%(a.war?15:43)===1){
    v.mode='defend';v.until=now+4
    announce(a,now,a.rival+' is raiding '+p.name+'. Defend the village before the stores fall.')
  }
}
export function present(s,p){
  return s.continent&&s.realms[s.r].sites.includes(p)&&p.i===s.i&&p.j===s.j&&
    !s.inside&&!s.inOrbit&&!s.flight&&p.health>0
}
export function offer(s,p,id){
  const item=raw[id],node=item?.node??basic[id]
  if(!node||(!Object.hasOwn(basic,id)&&!Object.hasOwn(raw,id))||!s.bag[id]||id===rawId(s,node)||item?.index===planetIndex(s))return
  const wanted=industry(s)[2]===node
  const unit=(wanted?3:1)+(node==='tree'?Math.floor(woodLevel(id)/8):0)
  return {id,node,wanted,unit,can:present(s,p)&&!p.v.mode&&p.v.reserve>=unit&&
    (s.money[localMint(s)]||0)+unit<=1e9}
}
export function sellImport(game,p,id){
  const s=game.s,q=offer(s,p,id)
  if(!q?.can)return false
  const mint=localMint(s)
  game.gain(id,-1)
  s.money[mint]=(s.money[mint]||0)+q.unit
  p.v.reserve-=q.unit
  if(q.node==='tree'||q.node==='ore')p.stock[q.node==='tree'?'wood':'ore']=cap(p.stock[q.node==='tree'?'wood':'ore']+1,96)
  else p.v.food=cap(p.v.food+4,80)
  game.sound('loot');game.emit('save')
  return true
}
export function reinforce(game,p){
  const s=game.s,cost=costPlan(s,{wood:4,ore:2})
  if(!present(s,p)||p.v.wall>=3||p.v.mode||Object.entries(cost).some(([id,n])=>s.bag[id]<n))return false
  for(const [id,n] of Object.entries(cost))game.gain(id,-n)
  p.v.wall++
  p.health=cap(p.health+8,100)
  game.emit('save')
  return true
}
export const canRaid=(s,p)=>present(s,p)&&s.realms[s.r].sites.indexOf(p)>=3&&!p.v.mode&&
  p.v.rule==='realm'&&!p.v.agreement&&!p.v.patrol&&p.v.peace<=beat(s)
export function attackVillage(game,p,refresh){
  const {s}=game
  if(!canRaid(s,p))return false
  const a=s.realms[s.r]
  a.rep=Math.max(-100,a.rep-15)
  p.v.mode='plunder';p.v.until=beat(s)+4
  refresh(game,game.zone)
  game.emit('save')
  return true
}
export function syncRaid(s,z,p,spot){
  const v=p.v,a=s.realms[s.r]
  z.alarm=p.health?(v.mode==='liberate'?'defend':v.mode):''
  const key=z.key+'@raid'+v.until+'/'
  z.objects=z.objects.filter(o=>!o.raid||z.alarm&&o.id.startsWith(key)&&!(v.mask&(1<<o.slot)))
  if(!z.alarm)return
  const guards=v.mode==='plunder',court=culture(s)
  for(let i=0;i<3;i++){
    if(v.mask&(1<<i)||z.objects.some(o=>o.raid&&o.slot===i))continue
    const x=[-101,104,0][i],y=[59,57,109][i]
    const point=spot(x,y)
    const kind=['thornling','tuskboar','mossguard'][i]
    const hp=120+30*i+32*s.r+(guards?115+v.wall*50:v.mode==='liberate'?350:p.home?165:0)
    const native={...moves[kind],kind,shape:i===0?'gunner':'lancer',crest:i===2?'flag':null,hp,sight:185,
      color:guards?localCargo(s).color:'#ff835c',shade:guards?'#38538d':'#823349',
      name:(guards?court.kingdom:a.rival)+' '+['archer','lancer','captain'][i],
      attack:['Volley','Lance rush','Shield quake'][i],damage:moves[kind].damage+(guards?10:0)+s.r*2}
    z.objects.push({...point,homeX:point.x,homeY:point.y,kind,native,hp,max:hp,v:s.r,phase:i+1,
      id:key+i,incident:true,raid:true,homeSiege:!!p.home,slot:i})
  }
}
export function raidKill(game,o){
  if(o.homeSiege)return homeKill(game,o)
  const {s,zone:z}=game,a=s.realms[s.r],p=a.sites.find(p=>p.i===z.i&&p.j===z.j)
  if(!p?.v.mode||!z.objects.includes(o)||p.v.mask&(1<<o.slot))return
  const v=p.v
  v.mask|=1<<o.slot
  if(v.mask!==7)return
  const liberated=v.mode==='liberate',defend=v.mode==='defend'||liberated
  if(liberated){v.rule='crown';a.balance=Math.min(80,a.balance+12)}
  if(defend){
    a.rep=Math.min(100,a.rep+7)
    p.health=cap(p.health+10,100);v.wins++
  }else{
    v.food=Math.max(0,v.food-26)
    p.health=Math.max(10,p.health-35);v.losses++
    v.reserve=0
  }
  const pay=defend?6:10,mint=localMint(s)
  s.money[mint]=cap((s.money[mint]||0)+pay,1e9)
  const line=p.name+(liberated?' joined your kingdom':defend?' saved · +7 standing':' plundered · stores damaged')
  a.news.unshift({at:Math.floor(s.minutes),line})
  a.news.length=Math.min(20,a.news.length)
  clear(v,beat(s));z.alarm=''
  game.emit('toast',line+' · +'+pay+' local coins')
}

import {insidePlanet,coastAt} from './planet-bounds.js'
import {revivalOptions,revivalHere,setRevival} from './waypoints.js'
import {available,costPlan,ingredientPlan,localYield,raw} from './harvests.js'
import {footprint,onStreet} from './art/footprints.js'
import { W, H, hash, region, legacyRegion, generate, zoneKey, monsters, distance, fixedBox } from './world.js'
import { shops } from './districts.js'
import { townscape } from './art/townscape.js'
import { scenery } from './art/scenery.js'
import { landscape, terrainBlock, onRoute, tradeRoad } from './art/continents.js'
import { roadGate } from './caravan.js'
import { icon } from './art/icons.js'
import { actor } from './art/actors.js'
import { occupiedBase } from './obstacles.js'
import { fitsPack,packFull } from './pack.js'
import { announce,directive,realm,works,refreshSite } from './realms.js'
import { expeditionSites } from './expeditions.js'
import { seats,civicIssue } from './provinces.js'
import { jobs,employee,hireLimit,mealsNeeded,countJob } from './household.js'
import { dressCitizens } from './cultures.js'
import { restoreResidents } from './town.js'
import { registerLand,construction,nextCharter,ratify,plotLock,settlementStage,wilderness } from './charters.js'
import {foundingIssue,townRule,townRadius,surveyLand} from './settlement-space.js'

// Income accrues per plot. A shop built just before payday starts its own clock.
const plans = {
  house:   { name:'House', cost:[6,2,10], worker:5, help:'Your own bed, a waystone and a safe return point.' },
  well:    { name:'Well', cost:[2,3,6], worker:2, help:'Clean water for villagers. Opens the inn and garden.' },
  garden:  { name:'Garden', cost:[3,0,4], worker:3, needs:'well', yield:{flower:2,shroom:2}, help:'Grow 2 native flowers and 2 mushrooms.' },
  market:  { name:'Market', cost:[5,1,14], worker:1, yield:{coin:2}, help:'Trade supplies with traveling merchants.' },
  bank:    { name:'Crown Bank', cost:[10,6,40], worker:6, needs:'market', help:'Walk inside and speak to the teller to access your vault.' },
  forge:   { name:'Forge', cost:[4,5,18], worker:7, needs:'market', yield:{ore:1,coin:1}, help:'Temper weapons and collect 1 local ore.' },
  bakery:  { name:'Bakery', cost:[6,2,16], worker:5, needs:'garden', yield:{coin:2}, help:'Pack stew and buy moon buns.' },
  inn:     { name:'Inn', cost:[8,3,22], worker:4, needs:'well', yield:{coin:3}, help:'Welcome guests for supper and a bed.' },
  chapel:  { name:'Chapel', cost:[6,4,20], worker:2, needs:'inn', yield:{potion:1}, help:'Receive a ward and collect 1 tonic.' },
  library: { name:'Library', cost:[8,2,24], worker:6, needs:'bakery', yield:{crystal:1}, help:'Solve riddles and collect 1 aether.' },
  guild:   { name:'Guild', cost:[8,6,36], worker:4, needs:'forge', yield:{coin:4}, help:'Train, sign patrols and collect guild dues.' },
}
export {plans as townPlans}
const names = ['Willow Post','Goldfinch','Bellflower','Lark Vale','Hearthpine','Fox Hollow','Lantern Hill','Mossbank','Gilded Glen','Applewick','Copper Vale','Morningstar']
const units = {wood:'timber',ore:'ore',coin:'crowns',flower:'sunleaf',shroom:'glowshrooms',potion:'tonics',crystal:'aether'}
const costs = ['wood','ore','coin']
export const estateCost=kind=>Object.fromEntries(costs.map((k,i)=>[k,plans[kind].cost[i]]))
const cycle = 360
const integer = (n,bound) => Number.isInteger(n) && Math.abs(n) <= bound
const siteKey = (s,t) => zoneKey(s.r,t.i,t.j)
const atTown = (s,t) => t && s.i === t.i && s.j === t.j
const title = game => settlementStage(game.s)
const validName = input => {
  const name = typeof input==='string' ? input.trim().normalize('NFC').replace(/\s+/gu,' ') : ''
  return /^[\p{L}\p{N}][\p{L}\p{N}\p{M} ’'-]{0,23}$/u.test(name) ? name : ''
}
const nameHint='Use up to 24 letters, numbers, spaces, apostrophes or hyphens. Start with a letter or number.'
const has = (t,kind) => t?.plots.some(p => p.kind === kind)
const ready = (t,kind) => kind === 'house' ? !t : has(t,plans[kind].needs || 'house')
const extent = kind => ['garden','well'].includes(kind) ? 25 : kind === 'house' || kind === 'market' ? 39 : 47
const now = s => Math.max(0, Math.floor(s.workMinutes??s.minutes))
const position = (r,t) => ({r,i:t.i,j:t.j,x:t.plots[0].x,y:t.plots[0].y+22,inside:''})
const dry = (z,x,y) => !['wood','water'].includes(landscape(z,x,y))
const oldBank = (z,x,y) => !['wood','water'].includes(landscape.placement(z,x,y))
const levelGround = (z,x,y) => dry(z,x,y) && !terrainBlock(z,x,y)
const vacantPlot = (z,x,y) => levelGround(z,x,y) && !onRoute(z,x,y)

function fits(z,plots,p,clear=dry) {
  const {kind,x,y} = p
  if (!integer(x,W/2-58) || !integer(y,H/2-55)) return false
  for (const q of plots) {
    if (q.kind === kind) return false
    const width = extent(q.kind)+extent(kind)
    if (Math.abs(q.x-x)<width && Math.abs(q.y-y)<Math.min(width,80)) return false
  }
  const span = Math.floor(extent(kind)*.64)
  for (const dx of [0,-span,span]) for (const dy of [0,-17,12]) if (!clear(z,x+dx,y+dy)) return false
  return clear(z,x,y+22)
}

// Keep the entire settlement together. If no region can take the original
// layout (e.g. on a chain of small islands), try three rows of dry lots.
function newLot(s,origin,plots){
  const {r,frontier}=origin
  const searchFrom=insidePlanet(origin.seed,r,frontier,origin.i*W,origin.j*H)?origin:{...origin,i:0,j:0}
  const crops=s.nurseries?.[frontier==null?r:4+frontier]||[]
  const keep=[...expeditionSites(origin),...crops]
  const camps=Array.isArray(s.outposts)?s.outposts.slice(0,256):[]
  for(const p of [s.parking,s.adventure?.generator,...camps]){
    if(p?.r===r)keep.push(p)
  }
  const slots=[]
  for(const x of [0,-104,104,-208,208])for(const y of [0,-126,126])slots.push({x,y})
  let layout
  function search(compact,ranges){
    layout=plots
    return surveyLand(searchFrom,z=>usable(z,compact),compact?slots[0]:plots[0],ranges)
  }
  function usable(z,compact){
    if(!wilderness(z)||s.camps?.[z.key]||s.pack?.floor?.[z.key]||s.waystones[z.key]||keep.some(p=>atTown(z,p)))return false
    if(compact){
      if(!vacantPlot(z,0,0))return false
      const open=slots.filter(p=>vacantPlot(z,p.x,p.y)&&levelGround(z,p.x,p.y+30))
      if(open.length<plots.length)return false
      layout=[]
      for(const slot of open){
        const p={...plots[layout.length],...slot}
        if(fits(z,layout,p,vacantPlot)&&clearFoundation(z,p))layout.push(p)
        if(layout.length===plots.length)break
      }
      if(layout.length!==plots.length||layout[0].x||layout[0].y)return false
    }else if(!plots.every(p=>fits(z,[],p,vacantPlot)&&levelGround(z,p.x,p.y+30)))return false
    const area=generate(s.seed,r,z.i,z.j,'',true,landscape,s.chops,frontier)
    if(crossesCamp(area,layout)||area.objects.some(o=>!o.gone&&['chest','peak','fire'].includes(o.kind)&&
      layout.some(p=>Math.abs(o.x-p.x)<extent(p.kind)+25&&Math.abs(o.y-p.y)<65)))return false
    return compact||layout.every(p=>clearFoundation(z,p))
  }
  // Check nearby land before searching the outer reaches of an ocean.
  const to=search(false,[32])||search(true,[32])||search(false,[64,128])||search(true,[64,128])
  if(to)return {to,layout}
}

function relocate(s,origin,town){
  const {r,key}=origin,from=position(r,town),lot=newLot(s,origin,town.plots)
  const here=p=>p?.r===r&&atTown(p,from)
  const doorstep=p=>here(p)&&!p.inside&&distance(p,from)<4
  const home=doorstep(s.respawn)||(!s.respawn&&s.estates[r].returnHome===true)
  // A retired marker must never light a new public stone on the same tile.
  delete s.waystones[key]
  s.seen[key]=true
  if(!lot){
    town.pending=true
    if(home){
      town.returnHome=true
      s.respawn=null
    }
    return
  }
  const {to,layout}=lot
  if(here(s.threshold)){
    const n=town.plots.findIndex(p=>p.x===s.threshold.x&&p.y+21===s.threshold.y)
    if(n>=0)s.threshold={...to,x:layout[n].x,y:layout[n].y+21}
  }
  Object.assign(town,{i:to.i,j:to.j,plots:layout})
  const dest=position(r,town),id=zoneKey(r,to.i,to.j)
  s.waystones[id]={...dest,name:town.name}
  s.seen[id]=true
  if(home)s.respawn=dest
  if(here(s.pin)&&!s.pin.quest&&!s.pin.dispatch&&s.pin.fish===undefined)Object.assign(s.pin,to)
  for(const p of Array.isArray(s.waypoints)?s.waypoints:[])if(doorstep(p))Object.assign(p,dest)
  if(here(s)&&!s.inOrbit&&!s.flight&&!s.overflight){
    if(!s.inside)Object.assign(s,dest)
    else if(town.plots.some(p=>s.inside==='room-'+p.kind))Object.assign(s,to)
  }
  for(const p of town.plots){
    const floor=s.pack?.floor,room='room-'+p.kind,old=key+room
    if(!Array.isArray(floor?.[old]))continue
    floor[id+room]=Array.isArray(floor[id+room])?floor[id+room].concat(floor[old]):floor[old]
    delete floor[old]
  }
  const a=s.realms[r]
  announce(a,a.beat,town.name+' moved from '+from.i+', '+(-from.j)+' to '+to.i+', '+(-to.j)+' to clear protected land. Your home waystone has moved too.')
}

// A save supplies just a bounded list of plot coordinates, timestamps and
// known plan IDs. Construct every runtime object from scratch.
const loaded = new WeakMap()
export function estateAnchor(s,r=s.r){
  const t=s.estates?.[r]
  return t?.plots?.length&&!t.pending?{...position(r,t),name:t.name}:null
}
function estates(s) {
  if (s.estates && loaded.get(s) === s.estates) return s.estates
  return migrateEstates(s)
}
export function migrateEstates(s){
  const saved = s.estates, clean = {}
  for (let r=0;r<4;r++) {
    const t = saved?.[r]
    if (!Array.isArray(t?.plots) || !integer(t.i,1e7) || !integer(t.j,1e7)) continue
    const z = region(s.seed,r,t.i,t.j,r===s.r?s.frontier:undefined)
    const origin={...z,seed:s.seed,realms:s.realms}
    const first=t.plots[0]
    if(first?.kind!=='house'||!fits(z,[],first,()=>true))continue
    // Recover an established estate if the new chart puts any of its
    // foundations under the sea. Reuse the existing whole-town relocation.
    const flooded=coastAt(z)<850&&t.plots.some(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&!dry(z,p.x,p.y))
    const protectedLot=s.continent&&(foundingIssue(origin,first.x,first.y)||flooded)
    // Today's town or landmark may have replaced genuine wilderness.
    // Never import a fabricated settlement in a permanent harbor.
    if(!wilderness(z)){
      if(!protectedLot||z.type==='harbor')continue
      const prior=legacyRegion(s.seed,r,t.i,t.j)
      if(prior.type!==prior.biome&&!s.waystones[z.key]&&!t.pending)continue
    }
    const town = {i:t.i,j:t.j,name:validName(t.name)||names[0],plots:[]}
    for (const p of t.plots.slice(0,Object.keys(plans).length)) {
      if (typeof p?.kind !== 'string' || !Object.hasOwn(plans,p.kind) || !ready(town.plots.length ? town : null,p.kind)) continue
      // Keep a previously valid building when a river widens. New builds
      // must still pass the live shoreline check in site().
      if(protectedLot){
        if(!fits(z,town.plots,p,()=>true))continue
      }else if(!fits(z,town.plots,p)&&!fits(z,town.plots,p,oldBank))continue
      const last = Number.isSafeInteger(p.last) && p.last >= 0 && p.last <= now(s) ? p.last : now(s)
      town.plots.push({kind:p.kind,x:p.x,y:p.y,last})
    }
    if(protectedLot)relocate(s,origin,town)
    if (town.plots.length) clean[r] = town
  }
  s.estates = clean
  loaded.set(s,clean)
  return clean
}

// Scenery obscured by a lane is temporary. Restore it when a move erases
// the lane, without reviving harvested objects, opened loot or slain foes.
const hiddenByEstate=new WeakSet()
function cover(o){
  if(!o.gone)hiddenByEstate.add(o)
  o.gone=true
}
function stripEstate(z){
  z.objects=z.objects.filter(o=>!o.estate&&!o.homeSiege)
  if(z.estateSize)z.alarm=''
  for(const o of z.objects)if(hiddenByEstate.delete(o))delete o.gone
  for(const key of ['estateName','estateSize','roads','plaza','streets','rural'])delete z[key]
}
function streetsFor(plots){
  const home=plots[0],roads=[]
  for(let i=1;i<plots.length;i++){
    const p=plots[i],b=p.y+26
    let near=home
    for(let n=1;n<i;n++)if(distance(plots[n],p)<distance(near,p))near=plots[n]
    roads.push([p.x,b,near.x,b,15],[near.x,b,near.x,near.y+26,15])
  }
  return {roads,plaza:[home.x,home.y+26,32,18]}
}
const plotBox=o=>o.camp?[22,44]:footprint(o)||fixedBox(o)||[12,20]
function crossesCamp(z,plots){
  const lanes=streetsFor(plots)
  return z.objects.some(o=>!o.gone&&(o.camp||o.placed||o.kind==='chest'||o.kind==='ship'||o.kind==='pickup')&&
    onStreet(lanes,o.x,o.y,plotBox(o))&&!onStreet(z,o.x,o.y,plotBox(o)))
}

export function populateEstate(s,z) {
  const t = estates(s)[z.r]
  if (!t || t.pending || !wilderness(z) || !atTown(z,t) || z.estateSize) return
  const d = s.realms[z.r].d
  z.estateName = t.name
  // Both terrain texture and surface caches use estateSize. A move
  // changes the streets even when the number of buildings stays fixed.
  z.estateSize = t.plots.map(p=>[p.kind,p.x,p.y].join(',')).join('|')
  z.streets = z.rural = true
  Object.assign(z,streetsFor(t.plots))
  if(s.realms[z.r].sites.some(p=>p.v.road)){
    const {x,y,lane}=roadGate(t)
    const end=tradeRoad(z).ridge(z.i*W+lane,Math.floor(z.j/2))-z.j*H
    z.roads.push([x,y,lane,y,18],[lane,y,lane,Math.round(end),18])
    z.estateSize+='|road'
  }
  function add(kind,x,y,v,id,fields={}) {
    z.objects.push({kind,x,y,v,id:z.key+'@estate-'+id,estate:true,...fields})
  }
  for (const o of z.objects) {
    if (monsters.includes(o.kind)) cover(o)
    if (['flower','tree','shroom','ore','log','bush','rock','cactus','stump'].includes(o.kind) &&
        t.plots.some(p => Math.abs(o.x-p.x)<extent(p.kind)+12 && Math.abs(o.y-p.y+4)<49)) cover(o)
  }
  for (const p of t.plots) {
    const {x,y,kind} = p, worker = plans[kind].worker
    // The same paving mask is used by the town painter and by collision.
    if (!fits(z,[],p,levelGround)) z.roads.push([x-11,y+4,x+11,y+4,56])
    const v = hash(z.seed,x,y)%3
    add(kind,x,y,v,kind,{doorway:shops.includes(kind)})
    const u = x+(x>0?-26:26), b = y+26
    add('villager',u,b,(worker+z.r)%4,kind+'-resident',{resident:worker,homeX:u,homeY:b})
    if (kind === 'house') add('shrine',x-34,y+19,z.r,'waystone',{waystone:true})
    if (shops.includes(kind)) add('lantern',x+extent(kind)-6,y+9,z.r,kind+'-lamp')
    if (kind === 'garden') add('flowers',x-12,y+13,v,'sprouts')
    if (kind === 'market') add('awning',x-29,y+7,v,'stall')
  }
  // A new lane can cross earlier scenery even far from the house plots.
  for(const o of z.objects){
    if(o.gone||o.estate||o.kind==='chest'||o.camp||o.placed)continue
    if(onStreet(z,o.x,o.y,footprint(o)))cover(o)
  }
  dressCitizens(z)
  if(d.wall)fortify(s,z,t,add)
  // Start each household member on a free stretch of lane near their plot.
  for(const [k,job] of d.jobs.entries()){
    const p=t.plots[k%t.plots.length],citizen=employee(s,k)
    let x=p.x,y=p.y+26
    search: for(const dy of [30,44,56,18])for(const dx of [15,-15,32,-32,0,45,-45]){
      const u=p.x+dx,b=p.y+dy
      if(b>=H/2-8||!levelGround(z,u,b)||occupiedBase(z,u,b,3))continue
      if(z.objects.some(o=>o.resident&&Math.hypot(o.x-u,o.y-b)<13))continue
      x=u;y=b;break search
    }
    add('villager',x,y,citizen.variant%4,'hire-'+k,{resident:1+k%7,homeX:x,homeY:y,citizen,
      employee:k,duty:jobs[job],prompt:'Manage '+citizen.name+' · '+citizen.trade})
  }
}

// Leave an open gate and skip occupied sections. Walls follow the outer
// streets as plots are added, without consuming any player-built structures.
function fortify(s,z,t,add){
  const xs=t.plots.map(p=>p.x),ys=t.plots.map(p=>p.y)
  const left=Math.min(...xs)-68,right=Math.max(...xs)+68
  const gate=Math.round((left+right)/2),walls=[]
  const camps=(s.outposts||[]).filter(p=>p.r===z.r&&atTown(z,p))
  const north=Math.max(-H/2+20,Math.min(...ys)-60)
  const south=Math.min(H/2-6,Math.max(...ys)+66)
  for(const y of [north,south]){
    for(const side of [-1,1])for(let x=gate+side*48;x>=left&&x<=right;x+=side*44){
      if(Math.abs(x)>W/2-30||onStreet(z,x,y,[22,17]))continue
      if(camps.some(p=>Math.abs(x-p.x)<46&&Math.abs(y-p.y)<34))continue
      if([-20,-10,0,10,20].some(dx=>!vacantPlot(z,x+dx,y)||occupiedBase(z,x+dx,y,4)))continue
      walls.push([x,y])
    }
  }
  for(const [x,y] of walls)add('fence',x,y,4,'wall-'+x+'-'+y,{fortified:true})
}

export function refreshEstate(game){
  const {s}=game,t=estates(s)[s.r]
  const key=siteKey(s,t||s),original=game.zones.get(key)
  if(!original)return
  const next = {...original}
  if(original.estateSize)stripEstate(next)
  if(t){
    populateEstate(s,next)
    refreshSite(game,next)
    restoreResidents(s,next,true)
  }
  game.zones.set(key,next)
  if(game.current===original){
    game.current=next
    if(t&&occupiedBase(next,s.x,s.y)&&!occupiedBase(original,s.x,s.y)){
      const home=position(s.r,t)
      s.x=home.x;s.y=home.y
    }
  }
}

export function renameEstate(game,input){
  const {s}=game,t=estates(s)[s.r],name=validName(input)
  if(!t||!atTown(s,t))return 'Return to your settlement to rename it.'
  if(!name)return nameHint
  t.name=name
  const key=siteKey(s,t),z=game.zones.get(key)
  if(z)z.estateName=name
  if(s.waystones[key])s.waystones[key].name=name
  game.emit('save')
  return ''
}

function clearFoundation(z,{kind,x,y}){
  const w=extent(kind)-6
  for(let dx=-w;dx<=w;dx+=5)for(let dy=-23;dy<=16;dy+=5){
    if(!vacantPlot(z,x+dx,y+dy))return false
  }
  return true
}
const protectedHome=(s,t)=>t&&(t.pending?'Your settlement is awaiting relocation.':foundingIssue(s,t.plots[0].x,t.plots[0].y))
function site(game,kind,auto=false) {
  const {s,zone:z} = game, town = estates(s)[s.r]
  if (town && !atTown(s,town)) return 'Return to '+town.name+' to expand.'
  const reserved=protectedHome(s,town)
  if(reserved)return reserved
  if (s.inside) return 'Step outside to build.'
  if (!wilderness(z)) return 'Leave town and find open wilderness away from landmarks.'
  if (!levelGround(z,s.x,s.y)) return 'Step onto level, dry land to build.'
  if (z.objects.some(o => !o.gone && monsters.includes(o.kind) && o.alert>game.time && distance(s,o)<80)) return 'Finish the fight first.'
  if (has(town,kind)) return 'Already built.'
  const lock=plotLock(s,kind)
  if(lock)return lock
  if (!ready(town,kind)) return 'Build the '+plans[plans[kind].needs || 'house'].name.toLowerCase()+' first.'
  let blocked=''
  const tooClose=p=>!town&&(blocked=foundingIssue(s,p.x,p.y))
  if(auto){
    // Prefer the nearest unused frontage, then fill remaining dry lots.
    const lots=[]
    for(let y=-H/2+60;y<=H/2-55;y+=10)for(let x=-W/2+60;x<=W/2-58;x+=10){
      if(Math.abs(s.x-x)<extent(kind)+10&&Math.abs(s.y-y)<33)continue
      const p={kind,x,y,last:now(s)}
      const range=Math.hypot(x-s.x,y-s.y+48)
      p.score=town?Math.min(...town.plots.map(q=>distance(q,p)+.45*Math.min(Math.abs(q.x-x),Math.abs(q.y-y))))+.15*range:range
      lots.push(p)
    }
    for(const {score,...p} of lots.sort((a,b)=>a.score-b.score)){
      if(tooClose(p))continue
      if(!fits(z,town?.plots||[],p,vacantPlot))continue
      if(!levelGround(z,p.x,p.y+30))continue
      // Check the whole foundation, including the sides that nine sparse
      // collision probes can miss over a narrow channel or cliff.
      const w=extent(kind)-6
      let clear=true
      for(let x=p.x-w;x<=p.x+w&&clear;x+=6)for(let y=p.y-23;y<=p.y+15;y+=6){
        if(!vacantPlot(z,x,y)){clear=false;break}
      }
      if(!clear)continue
      if(z.objects.some(o=>!o.gone&&!o.estate&&(o.camp||o.placed||o.kind==='chest'||o.kind==='peak'||o.kind==='fire'||o.kind==='ship'||o.kind==='pickup')&&
        Math.abs(o.x-p.x)<extent(kind)+25&&Math.abs(o.y-p.y)<65))continue
      return p
    }
    return blocked||'No open lot in this region. Move away from empty building sites or pack nearby tents.'
  }
  // Search above the player, with a little room to step around a blocked plot.
  for (const dy of [32,48,68,88]) for (const dx of [0,-9,9,-18,18,-27,27,-36,36,-45,45,-56,56]) {
    const p = {kind,x:Math.round(s.x)+dx,y:Math.round(s.y)-dy,last:now(s)}
    if(tooClose(p))continue
    if (!fits(z,town?.plots || [],p,vacantPlot)) continue
    if (z.objects.some(o => !o.gone && (o.camp || ['chest','peak','fire'].includes(o.kind)) &&
      Math.abs(o.x-p.x)<extent(kind)+24 && Math.abs(o.y-p.y)<62)) continue
    return p
  }
  return blocked||'No clear plot to the north. Walk closer to open ground.'
}

// Recalculate the player's lanes when testing a move. Public routes and
// natural cliffs remain off limits even beneath a previous town plaza.
const unpaved=new WeakMap()
function terrainOnly(z){
  if(!z.estateSize)return z
  if(!unpaved.has(z))unpaved.set(z,{...z,roads:undefined,streets:false})
  return unpaved.get(z)
}
const heights={house:72,well:38,garden:23,market:53,bank:64,forge:81,bakery:78,inn:94,chapel:96,library:94,guild:96}
function editIssue(game,town){
  const {s,zone:z}=game
  if(s.inside||!wilderness(z))return 'Choose open wilderness outside towns and landmarks'
  if(z.r!==s.r||!atTown(z,s)||game.fallen||game.victory)return 'Cannot build now'
  if(town&&!atTown(s,town))return 'Return to '+town.name+' to edit your village'
  const reserved=protectedHome(s,town)
  if(reserved)return reserved
  if(!levelGround(z,s.x,s.y))return 'Stand on level, dry land'
  if(z.objects.some(o=>!o.gone&&monsters.includes(o.kind)&&o.alert>game.time&&distance(s,o)<80))return 'Finish the fight first'
  return ''
}
export function estateReady(game,kind,moving=false){
  if(typeof kind!=='string'||!Object.hasOwn(plans,kind))return 'Unknown plan'
  const {s}=game,town=estates(s)[s.r],plan=plans[kind]
  const issue=editIssue(game,town)
  if(issue)return issue
  if(moving)return has(town,kind)?'':'Select a building in your village'
  if(has(town,kind))return 'Already built · Choose Move to rearrange'
  const lock=plotLock(s,kind)
  if(lock)return lock
  if(!ready(town,kind))return 'Build the '+plans[plan.needs||'house'].name.toLowerCase()+' first'
  // Keep the preview available in a boundary region with legal edge plots.
  if(!town)return foundingIssue(s,0,0,townRadius-Math.hypot(W/2-58,H/2-55))
  return ''
}
export function estateSiteIssue(game,kind,x,y,moving=false){
  const issue=estateReady(game,kind,moving)
  if(issue)return issue
  const {s,zone:z}=game,plots=estates(s)[s.r]?.plots||[]
  const old=plots.find(p=>p.kind===kind)
  if(moving&&old.x===x&&old.y===y)return 'Choose a new location'
  if(!integer(x,W/2-58)||!integer(y,H/2-55))return 'Keep the plot inside this area'
  // Every house move must leave the settlement center on legal land.
  if(kind==='house'){
    const issue=foundingIssue(s,x,y)
    if(issue)return issue
  }
  const width=extent(kind),height=heights[kind],p={kind,x,y}
  if(Math.abs(s.x-x)<width+10&&s.y>y-height-3&&s.y<y+28)return 'Leave room to stand'
  for(const q of plots){
    if(q===old)continue
    const gap=width+extent(q.kind)
    // Protect the rear building's entrance from the lower building's roof.
    const roof=y>q.y?height:heights[q.kind]
    if(Math.abs(q.x-x)<gap+10&&Math.abs(q.y-y)<Math.max(Math.min(gap,80),roof+30))return 'Leave more space beside the '+plans[q.kind].name
  }
  for(const o of z.objects){
    if(o.estate||o.gone&&!hiddenByEstate.has(o)||monsters.includes(o.kind))continue
    const box=plotBox(o)
    if(Math.abs(x-o.x)<width+box[0]+3&&y-height<o.y+4&&y+27>o.y-box[1])return 'Occupied · Clear the plot first'
  }
  const ground=terrainOnly(z)
  const invalid='Find dry, level land off paths and bridges'
  if(!fits(ground,[],p,vacantPlot)||!levelGround(ground,x,y+30))return invalid
  if(!clearFoundation(ground,p))return invalid
  if(crossesCamp(z,moving?plots.map(q=>q===old?p:q):[...plots,p]))return 'Keep the village lane clear'
  return ''
}
export function estateIssue(game,kind,x,y,moving=false){
  const issue=estateSiteIssue(game,kind,x,y,moving)
  if(issue||moving)return issue
  return costs.some((k,i)=>available(game.s,k)<plans[kind].cost[i])?'Gather the missing supplies first':''
}

export function buildEstate(game,kind,options={}) {
  if (typeof kind !== 'string' || !Object.hasOwn(plans,kind)) return 'Unknown plan.'
  const {s}=game,{auto=false,name,x,y}=options
  const plot=Object.hasOwn(options,'x')||Object.hasOwn(options,'y')?
    estateIssue(game,kind,x,y)||{kind,x,y,last:now(s)}:site(game,kind,auto)
  if(kind==='house'&&name!=null&&(typeof name!=='string'||name.trim()&&!validName(name)))return nameHint
  if (typeof plot === 'string') return plot
  const plan = plans[kind]
  if (costs.some((k,i) => available(s,k)<plan.cost[i])) return 'Gather the missing supplies first.'
  const list = estates(s)
  registerLand(s)
  const town = list[s.r] ??= {i:s.i,j:s.j,name:validName(name)||names[hash(s.seed,s.r,s.i,s.j)%names.length],plots:[]}
  const bill=estateCost(kind)
  for(const [id,n] of Object.entries(costPlan(s,bill)))game.gain(id,-n)
  town.plots.push(plot)
  // Refresh the navigation grid for townspeople without regenerating
  // harvested trees, collected chests or the player's current campfire.
  refreshEstate(game)
  if (kind === 'house') {
    s.respawn = position(s.r,town)
    s.waystones[game.zone.key] = {...s.respawn,name:town.name}
  }
  game.train?.('construction',32*construction(s))
  game.xp(20)
  game.sound('level')
  game.emit('save')
  game.emit('toast',plan.name+' built · '+town.name+' · '+title(game))
  return ''
}

function returnsHome(s,t){
  const p=s.respawn
  return p&&!p.inside&&p.r===s.r&&atTown(p,t)&&distance(p,position(s.r,t))<4
}
export function moveEstate(game,kind,x,y){
  const issue=estateIssue(game,kind,x,y,true)
  if(issue)return issue
  const {s}=game,t=estates(s)[s.r],home=kind==='house'&&returnsHome(s,t)
  Object.assign(t.plots.find(p=>p.kind===kind),{x,y})
  if(kind==='house'){
    if(home)s.respawn=position(s.r,t)
    s.waystones[siteKey(s,t)]={...position(s.r,t),name:t.name}
  }
  refreshEstate(game)
  game.sound('mine')
  game.emit('save')
  game.emit('toast',plans[kind].name+' moved')
  return ''
}
const walls=works.find(w=>w.id==='wall')
export function estateRefund(game,kind){
  if(kind!=='wall'&&!Object.hasOwn(plans,kind))return {}
  const [wood,ore]=kind==='wall'?[walls.cost.wood,walls.cost.ore]:plans[kind].cost
  const goods={wood:Math.floor(wood/2)}
  if(ore>=2)goods.ore=Math.floor(ore/2)
  return localYield(game.s,goods)
}
export function removalIssue(game,kind){
  const {s}=game,t=estates(s)[s.r],issue=editIssue(game,t)
  if(issue)return issue
  if(!t)return 'Select a village building'
  if(kind==='wall'){
    if(!realm(s).d.wall)return 'No walls to dismantle'
  }else{
    const plot=t.plots.find(p=>p.kind===kind)
    if(!plot)return 'Select a village building'
    const child=t.plots.find(p=>p.kind!=='house'&&(plans[p.kind].needs||'house')===kind)
    if(child)return 'Dismantle the '+plans[child.kind].name+' first'
    if(kind==='house'&&realm(s).d.civic.siege.mode)return 'Defend your home first'
    if(kind==='house'&&realm(s).d.wall)return 'Dismantle the city walls first'
    if(plans[kind].yield&&now(s)-plot.last>=cycle)return 'Collect business income in the town ledger first'
    if(t.plots.length>2&&crossesCamp(game.zone,t.plots.filter(p=>p!==plot)))return 'Clear the new village lane first'
  }
  return fitsPack(s,estateRefund(game,kind))?'':packFull
}
export function removeEstate(game,kind){
  const issue=removalIssue(game,kind)
  if(issue)return issue
  const {s}=game,t=estates(s)[s.r],refund=estateRefund(game,kind)
  registerLand(s)
  if(kind==='wall')realm(s).d.wall=false
  else if(kind==='house'){
    if(returnsHome(s,t))s.respawn=null
    delete s.waystones[siteKey(s,t)]
    // Hires, stores and jobs belong to the realm. They pause while it has
    // no home and resume at the player's next house on this world.
    delete s.estates[s.r]
  }else t.plots.splice(t.plots.findIndex(p=>p.kind===kind),1)
  for(const [id,n] of Object.entries(refund))game.gain(id,n)
  refreshEstate(game)
  game.sound('mine')
  game.emit('save')
  game.emit('toast',(kind==='wall'?walls:plans[kind]).name+' dismantled · '+labels(refund))
  return ''
}

function earnings(s,t,collect=false) {
  const total = {}
  for (const p of t.plots) {
    const periods = Math.min(4,Math.floor((now(s)-p.last)/cycle))
    if (periods < 1) continue
    for (const [id,n] of Object.entries(plans[p.kind].yield || {})) total[id] = (total[id] || 0)+periods*n
    if (collect) p.last = now(s)-(now(s)-p.last)%cycle
  }
  return localYield(s,total)
}

export function collectEstate(game) {
  const {s} = game, t = estates(s)[s.r]
  if (!atTown(s,t)||t.pending) return {}
  if(!fitsPack(s,earnings(s,t))){
    game.emit('toast',packFull)
    return {}
  }
  const total = earnings(s,t,true)
  if (Object.keys(total).length) {
    for (const [id,n] of Object.entries(total)) game.gain(id,n)
    game.sound('loot')
    game.emit('save')
  }
  return total
}

function camps(s) {
  const found = []
  for (const [key,c] of Object.entries(s.camps)) {
    const [realm,a,b,inside] = key.split(':'), i = Number(a), j = Number(b)
    if (realm !== String(s.r) || !integer(i,1e7) || !integer(j,1e7) ||
        !/^(|cave|dungeon|deep[1-5])$/.test(inside) || key !== zoneKey(s.r,i,j,inside)) continue
    if (!Number.isFinite(c?.x) || !Number.isFinite(c.y) || Math.abs(c.x)>W/2 || Math.abs(c.y)>H/2) continue
    found.push({r:s.r,i,j,x:c.x,y:Math.min(H/2-1,c.y+3),inside})
  }
  return found
}

export function setReturn(game,choice) {
  const {s} = game, t = estates(s)[s.r]
  if (choice === 'ship') s.respawn = null
  else if (choice === 'home' && t&&!t.pending) s.respawn = position(s.r,t)
  else {
    const camp = camps(s).find(c => zoneKey(c.r,c.i,c.j,c.inside) === choice)
    if (!camp) return false
    s.respawn = camp
  }
  delete s.revival
  game.emit('save')
  return true
}

function el(tag,css='',text='') {
  const node = document.createElement(tag)
  node.className = css
  node.textContent = text
  return node
}
function button(label,fn,primary=false) {
  const b = el('button',primary?'action primary':'action',label)
  b.onclick = fn
  return b
}
function row(image,title,text,action) {
  const line = el('div','row'), info = el('div','info',title)
  info.append(el('div','desc',text))
  line.append(image,info)
  if (action) line.append(action)
  return line
}
const labels = obj => Object.entries(obj).map(([k,n])=>n+' '+(raw[k]?.name||units[k])).join(' · ')
const art = (kind,r) => ['house','market'].includes(kind) ? scenery(kind,r%3,r) : townscape(kind,r)
const tabs = new WeakMap(), focusHire = new WeakMap()

export function resetTownTab(game,page='Build'){
  tabs.set(game,page)
  focusHire.delete(game)
}

export function manageEmployee(game,index){
  tabs.set(game,'People')
  focusHire.set(game,index)
  game.emit('panel','estate')
}

export function nearestWilderness(s){
  return surveyLand(s,z=>wilderness(z)&&fits(z,[],{kind:'house',x:0,y:0},vacantPlot)&&levelGround(z,0,30))
}

function staffPanel(game,body,local,run){
  const {s}=game,d=realm(s).d,limit=hireLimit(s.estates[s.r])
  const controls=el('div','townTools')
  const hire=button('Hire villager · 8 crowns',()=>{
    focusHire.set(game,d.workers)
    run('workers')
  },true)
  hire.disabled=!local||d.workers>=limit||s.bag.coin<8
  const feed=button('Stock 4 meals · 2 mushrooms',()=>run('feed'))
  feed.disabled=!local||!d.workers||d.pantry>56||available(s,'shroom')<2
  controls.append(hire,feed)
  const demand=mealsNeeded(d),supply=countJob(d,'grower')*2+(d.government==='assembly'?2:0)
  body.append(controls)
  const status=el('div','townBrief')
  const morale=d.morale<30?'On strike':d.morale<55?'Restless':d.morale<80?'Content':'Thriving'
  const seconds=Math.ceil((180-s.workMinutes%180)/2)
  status.append(el('b','',morale+' · '+d.workers+'/'+limit+' hired · '+s.bag.coin+' crowns · Next shift in '+seconds+'s'),
    el('span','',d.pantry+' meals stored · +'+supply+' grown / '+demand+' eaten per shift'),
    el('small','',!local?'Return home to hire and assign jobs.':!d.workers?'Each plot supports two hires. Your first miner can switch jobs right away.':
      d.pantry+supply<demand?'Food is running low. Assign a grower or stock the pantry.':
      d.morale<30?'Keep everyone fed. Gathering resumes at 30% happiness.':'Well, garden and inn improve happiness after meals. High taxes and raids lower it.'))
  body.append(status)
  const c=d.civic,home=s.estates[s.r],policy=el('div','townTools')
  const households=el('div','townBrief')
  households.append(el('b','',c.settlers+' / '+seats(home)+' residents · Prosperity '+c.prosperity+'% · '+(civicIssue(c)||'Healthy')),
    el('span','',c.arrivals+' arrivals · '+c.births+' births · '+c.progress+'/4 good shifts'),
    el('small','','Residents pay rent and share meals with hires. For growth, build a well, hire workers, keep spare food, reach 65% happiness and tax at 15% or less. An inn adds 8 beds.'))
  policy.append(button(c.welcoming?'Pause immigration':'Welcome settlers',()=>run('welcome')))
  if(c.fever){
    households.append(el('small','','Fever stops gathering. Use two tonics here or let an infirmary draw two stored flowers.'))
    const treat=button('Treat fever · 2 tonics',()=>run('treat'),true)
    treat.disabled=!local||s.bag.potion<2
    policy.append(treat)
  }
  households.append(policy)
  body.append(households)
  const list=el('div','townGrid')
  const focus=focusHire.get(game)
  focusHire.delete(game)
  for(const [slot,id] of d.jobs.entries()){
    const person=employee(s,slot),job=jobs[id],choice=el('select')
    choice.setAttribute('aria-label','Task for '+person.name)
    for(const [key,item] of Object.entries(jobs)){
      const option=el('option','',item.name)
      option.value=key
      option.selected=key===id
      choice.append(option)
    }
    choice.disabled=!local
    choice.onchange=()=>{focusHire.set(game,slot);run('assign',{slot,job:choice.value})}
    const effect=job.effect||('Team · '+labels(localYield(s,{[job.output]:Math.ceil(countJob(d,id)/2)}))+' per shift')
    const card=row(actor('villager',person.variant%4,0,0),person.name,effect,choice)
    const task=icon(job.art)
    task.className='jobIcon'
    card.querySelector('.desc').prepend(task)
    if(slot===focus){
      card.classList.add('onDuty')
      requestAnimationFrame(()=>card.scrollIntoView({block:'nearest'}))
    }
    list.append(card)
  }
  body.append(list,el('small','','Shifts last 90 seconds of play. Collect materials in Ledger. Growers and sentries keep working during a strike.'))
}

export function estatePanel(game,body,show,close,build){
  const {s}=game,town=estates(s)[s.r],local=atTown(s,town),d=realm(s).d
  const page=!town&&tabs.get(game)!=='Respawn'?'Build':tabs.get(game)||'Build'
  const charter=nextCharter(s)
  const nav=el('div','tabs townTabs')
  function visit(label){tabs.set(game,label);show()}
  for(const label of town?['Build','People','Ledger','Respawn']:['Build','Respawn']){
    const b=el('button',page===label?'current':'',label==='Build'?(charter?.index===1?'Land deed':'Plans'):label)
    b.onclick=()=>visit(label)
    nav.append(b)
  }
  nav.append(button('Growth',()=>game.emit('panel','domain')))
  const quick=button('Build mode',()=>build({village:true}),true)
  quick.prepend(icon('house'))
  quick.disabled=!!s.inside
  nav.append(quick)
  const content=el('div','townContent')
  body.append(nav,content)
  body=content
  const feedback=el('div','townError')
  feedback.setAttribute('role','alert')
  function result(error){
    if(error){
      feedback.textContent=error
      feedback.scrollIntoView({block:'nearest'})
    }else show()
  }
  const run=(cmd,arg)=>result(directive(game,cmd,arg))
  if(page==='Respawn'){
    const home = estateAnchor(s), current = s.respawn?.r === s.r ? s.respawn : null
    function choice(image,label,detail,key,point) {
      const active = !s.revival&&(point ? current && current.i===point.i && current.j===point.j && current.inside===point.inside && distance(current,point)<4 : !current)
      const b = button(active?'Selected':'Set',()=>{ if (setReturn(game,key)) show() },!active)
      b.disabled = !!active
      body.append(row(image,label,detail,b))
    }
    body.append(el('p','',s.revival?'Respawn · '+s.revival.name+' · '+s.revival.i+', '+(-s.revival.j):
      'Choose a local checkpoint or select a discovered region below. A region stays selected across planets, even when you rest.'))
    if (home) choice(art('house',s.r),town.name,'Your front door','home',home)
    choice(icon('warp'),'Moth','Landing site','ship',null)
    for (const c of camps(s)) choice(icon('fire'),'Camp · '+c.i+', '+(-c.j),c.inside || 'Wilderness',zoneKey(c.r,c.i,c.j,c.inside),c)
    body.append(el('h3','','Discovered regions'))
    for(const p of revivalOptions(s)){
      const chosen=revivalHere(s,p,p.surface)
      const b=button(chosen?'Selected':'Set',()=>{if(setRevival(game,p,p.surface))show()},!chosen)
      b.disabled=chosen
      body.append(row(icon('compass'),p.name,p.world+' · '+p.i+', '+(-p.j),b))
    }
    return
  }
  const banner=el('div','townBanner'), summary=el('div','townSummary')
  const space=!town&&!s.inside&&foundingIssue(s)
  const pin=(p,name)=>button('Pin '+name,()=>{
    s.pin={r:s.r,i:p.i,j:p.j}
    game.emit('save')
    close()
    game.emit('toast',name+' marked on your map.')
  })
  banner.append(art('house',s.r),summary)
  if(town?.pending){
    body.append(el('p','townError',town.name+' is awaiting open land. Your plots and charter are saved. We will search again on reload.'))
    return
  }
  if(town){
    summary.append(el('b','',town.name+' · '+title(game)),
      el('small','',town.plots.length+(town.plots.length===1?' plot':' plots')+' · '+d.workers+' hired · '+town.i+', '+(-town.j)))
    const stats=el('div','townStats')
    stats.append(el('b','',d.morale+'% happy'),el('span','',game.domain().defense+' defense'))
    banner.append(stats)
    if(!local)banner.append(pin(town,'home'))
  }else{
    summary.append(el('b','',charter?'Start a settlement':'Place your first house'),el('small','',space||townRule))
    if(!s.inside)banner.append(button('Pin land',()=>{
      const site=nearestWilderness(s)
      if(!site){feedback.textContent='No open land found nearby. Survey again farther out.';return}
      s.pin=site
      game.emit('save')
      close()
      game.emit('toast','Wilderness · '+site.i+', '+(-site.j)+' · Clear threats and find an open plot.')
    }))
  }
  body.append(banner,feedback)
  if(page==='Build'&&charter){
    const deed=charter.index===1,where=deed?!wilderness(game.zone)||!!space:!local||s.inside
    const pay=button(deed?'Buy deed':'Upgrade',()=>result(ratify(game)),true)
    pay.disabled=!!(charter.issue||where||!game.canRest())
    if(deed){
      const intro=el('section','deedSteps')
      intro.append(el('h3','','1 · Buy a land deed'))
      for(const [done,name,explanation] of [
        [construction(s)>=charter.level,'Construction '+construction(s)+' / '+charter.level,'Saw braces, build camp structures or repair public works.'],
        [s.bag.coin>=charter.fee,s.bag.coin.toLocaleString('en-US')+' / '+charter.fee+' crowns','Sell supplies or complete repair jobs.'],
        [!where,'Open wilderness',where?'Use Pin land to find a site at least 4,500 px from town.':'This area is suitable.']
      ]){
        const line=el('div',done?'met':'')
        line.append(el('b','',done?'✓':'◇'),el('strong','',name),el('span','',explanation))
        intro.append(line)
      }
      const actions=el('div','actions')
      actions.append(pay,button('Public works',()=>game.emit('panel','council')))
      intro.append(actions,el('h3','','2 · Place a house'),el('small','','After buying the deed, choose a name and a site. A house costs '+labels(ingredientPlan(s,estateCost('house')))+'.'))
      body.append(intro)
      if(!game.canRest())feedback.textContent='Leave combat to buy the deed.'
      return
    }
    const bill=charter.fee?' · '+charter.fee.toLocaleString('en-US')+' crowns':''
    body.append(row(icon('mail'),'Next · '+charter.name+bill,
      [charter.terms,charter.issue&&'Still needed · '+charter.issue,where?'Return home and step outside to sign.':!game.canRest()?'Leave combat to sign.':''].filter(Boolean).join(' '),pay))
  }
  if(page==='People')return staffPanel(game,body,local,run)
  if(page==='Ledger'){
    const stores=localYield(s,Object.fromEntries(Object.entries({...d.storage,coin:d.treasury}).filter(([,n])=>n)))
    const take=button('Collect stores',()=>run('ledger'),true)
    take.disabled=!local||!Object.keys(stores).length
    body.append(row(icon('bag'),'Workers & treasury',labels(stores)||'No deliveries yet',take))
    const total = earnings(s,town)
    const collect = button('Collect',()=>{collectEstate(game);show()},true)
    collect.disabled = !local || !Object.keys(total).length
    body.append(row(icon('coin'),'Business income',labels(total) || 'Nothing ready yet',collect))
    body.append(el('small','', 'Each business produces every three minutes of active play. Stores hold four deliveries. Collect in town.'))
    if (local && s.inside === 'room-house') {
      body.append(button('Sleep at home',()=>{
        s.minutes += 480
        s.hp = game.max
        game.sound('heal')
        game.emit('save')
        close()
        game.emit('toast','Eight hours of rest · Full health')
      }))
    }
    for (const p of town.plots) {
      const output = plans[p.kind].yield
      const until = Math.max(0,p.last+cycle-now(s))
      const status = output ? labels(localYield(s,output))+' · '+(until ? until+' game min left' : 'Ready') : plans[p.kind].help
      body.append(row(art(p.kind,s.r),plans[p.kind].name,status))
    }
    return
  }
  if(town&&!local){
    body.append(el('p','','Return to '+town.name+' to expand. Choose its waystone on the map.'))
    return
  }
  if(s.inside||!wilderness(game.zone)){
    body.append(el('p','',s.inside?'Step outside to build.':'Find dry, open wilderness outside towns and landmarks.'))
    return
  }
  const tools=el('div','townTools'),name=el('input')
  name.setAttribute('aria-label','Settlement name')
  name.placeholder='Settlement name (optional)'
  name.maxLength=24
  name.value=town?.name||''
  tools.append(name)
  if(town)tools.append(button('Rename',()=>result(renameEstate(game,name.value))))
  for(const id of costs){
    const value=el('span','',available(s,id)+' '+units[id])
    value.prepend(icon(id))
    tools.append(value)
  }
  body.append(tools)
  const list=el('div','townGrid')
  body.append(list)
  function offer(kind,plan,bill,missing,fn){
    const pay=Object.entries(bill).every(([id,n])=>available(s,id)>=n)
    const action=button(missing?'Locked':kind==='wall'?'Build':'Preview',fn,pay&&!missing)
    action.setAttribute('aria-label','Build '+plan.name)
    action.disabled=!!missing||kind==='wall'&&!pay
    const image=kind==='wall'?townscape('fence',s.r,4):art(kind,s.r)
    const card=row(image,plan.name,plan.help||plan.detail,action)
    const cost=el('div','price')
    for(const [id,n] of Object.entries(ingredientPlan(s,bill))){
      if(!n)continue
      const span=el('span','',n+' '+(raw[id]?.name||units[id]))
      if((s.bag[id]||0)<n)span.style.color='#ffa28e'
      cost.append(span)
    }
    card.children[1].append(cost)
    if(missing)card.children[1].append(el('small','',typeof missing==='string'?missing:'Needs '+plans[plan.needs||'house'].name))
    list.append(card)
  }
  if(town&&!d.wall){
    offer('wall',walls,walls.cost,false,()=>run('wall'))
  }else if(town){
    list.append(row(townscape('fence',s.r,4),walls.name,'Follows your buildings. Preview the refund for the entire perimeter.',
      button('Dismantle walls',()=>build({village:true,walls:true}))))
  }
  const availablePlans=Object.entries(plans).filter(([kind])=>town?!has(town,kind):kind==='house')
  availablePlans.sort(([a],[b])=>Number(ready(town,b))-Number(ready(town,a)))
  for(const [kind,plan] of availablePlans){
    const bill=estateCost(kind)
    offer(kind,plan,bill,plotLock(s,kind)||!ready(town,kind)||(!town&&space&&estateReady(game,kind)),()=>{
      if(!town&&name.value.trim()&&!validName(name.value))return result(nameHint)
      build({village:true,kind,name:name.value})
    })
  }
  if(!list.children.length)body.append(el('p','','All plots complete. Open Growth to manage trade, farming and armies.'))
  else body.append(el('small','','Preview a plan, choose a site, then confirm with Place. Open Build mode to move or dismantle your buildings.'))
}

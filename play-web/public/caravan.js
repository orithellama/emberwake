import {W,H,region,areaAt,hash} from './world.js'
import {tradeRoad,landscape,terrainBlock} from './art/continents.js'
import {span} from './art/bridges.js'
import {occupiedBase} from './obstacles.js'

const {abs,round,floor,min,max,hypot}=Math
const routes=new WeakMap(),traffic=new WeakMap()
let tradeRoutes
export function useTradeRoutes(cache){tradeRoutes=cache}
const bandOf=site=>floor(site.j/2)

// Reference the same surveyed decks and dry saddles used by wagons.
// The two banks report one river name even across a region boundary.
const rivers=['Rosethread','Cinderflow','The Highwater','Greywash']
const strands=['Bell','Green','White','Old','East','Red','Lost','Black','Silver','Low','Elder','North','Still','Sun','Long','Clear']
const reaches=['rush','bourne','water','wash','flow','beck','run','brook']
const gates=['Pilgrim','Foxglove','Wayfarer','Osprey','Crown','Beacon','Orchid','Copper','Twin Bells','Cairn','Gull','Wanderer']
export function roadLandmark(z){
  const band=round(z.j/2),x=z.i*W
  const {crossings}=tradeRoad(z)
  let near
  for(const c of crossings(x-W*2,x+W*2,band))if(!near||abs(c.x-x)<abs(near.x-x))near=c
  if(!near)return
  const n=hash(z.worldSeed,z.r,band,1890)
  const water=band||Number.isInteger(z.frontier)?strands[n&15]+reaches[n>>>4&7]:rivers[z.r]
  const name=gates[hash(n,near.x,71)%gates.length]+(near.dry?' Pass':' Bridge')
  return {name,water:near.dry?'':water,x:near.x,y:near.y,i:round(near.x/W),j:round(near.y/H),dry:near.dry}
}

// Use the outermost doorstep as the loading bay so a wagon does not
// cut through later buildings. On northbound trips skirt the front wall.
export function roadGate(home){
  const south=home.j%2===0
  const lot=home.plots.reduce((a,b)=>(south?b.y>a.y:b.y<a.y)?b:a)
  return {x:lot.x,y:lot.y+26,lane:lot.x+(south?0:lot.x<0?52:-52)}
}

// A delivery follows the same ridge lines and bridge approaches as the
// painted trails. Survey once per pair of settlements, never once per frame.
function survey(s,from,to){
  const {ridge,crossings}=tradeRoad(region(s.seed,s.r,from.i,from.j,s.frontier))
  const nodes=[]
  let length=0
  function add(x,y){
    const p=nodes.at(-1)
    if(p){
      const d=hypot(x-p.x,y-p.y)
      if(d<.01)return
      length+=d
    }
    nodes.push({x,y,at:length})
  }
  const first=bandOf(from),last=bandOf(to),step=Math.sign(last-first)
  let band=first
  const end=to.i*W
  function ridgeTo(x){
    const prev=nodes.at(-1).x,dx=x-prev,count=Math.ceil(abs(dx)/16)
    for(let k=1;k<=count;k++){
      const u=prev+dx*k/count
      add(u,ridge(u,band))
    }
  }
  function yard(p){
    const x=p.i*W,y=p.j*H
    if(p.plots){
      const gate=roadGate(p)
      add(x+gate.x,y+gate.y)
      add(x+gate.lane,y+gate.y)
      add(x+gate.lane,ridge(x+gate.lane,band))
      ridgeTo(x)
      return
    }
    // Depart from the square and keep clear of the central fountain.
    const palace=p.j%2&&areaAt(s.seed,s.r,p.i,p.j,true,s.frontier)==='city'
    add(x,y+(palace?-201:p.j%2?-58:52))
  }
  yard(from)
  add(from.i*W,ridge(from.i*W,band))
  while(band!==last){
    const water=step>0?band+1:band
    const target=round((from.i+(to.i-from.i)*(band+.5*step-first)/(last-first))*W)
    let bridge
    for(let radius=320;!bridge&&radius<8*W;radius*=2){
      const candidates=crossings(target-radius,target+radius,water)
      for(const c of candidates){
        if(bridge&&abs(c.x-target)>=abs(bridge.x-target))continue
        // No through road behind the royal palace.
        if([2*water-1,2*water].some(j=>areaAt(s.seed,s.r,round(c.x/W),j,true,s.frontier)==='city'))continue
        bridge=c
      }
    }
    if(!bridge)return null
    const north=step>0?0:1
    function approach(side){
      const arm=bridge.arms[side]
      if(arm.length)return arm
      // A bridge in a settlement connects to its paved north/south street.
      const x=bridge.x,y=(2*water+side-1)*H
      const line=[[x,ridge(x,water+side-1)]]
      const town=areaAt(s.seed,s.r,round(x/W),2*water+side-1,true,s.frontier)
      if(town!=='harbor'){
        const fountain=['ward','quays','haven','borough','garrison','abbey'].includes(town)
        const plaza=[[x,y-48],[x-16,y-(fountain?42:35)],[x-33,y-(fountain?32:27)],[x-35,y-6],[x-24,y+13],[x,y+31]]
        line.push(...(side?plaza.reverse():plaza))
      }
      line.push([x,bridge.y+(side?span:-span)])
      return line
    }
    const near=approach(north),far=approach(1-north)
    // Leave through the nearest gate when the market itself is on the approach.
    if(!from.plots&&band===first&&bridge.x===from.i*W&&from.j===2*water+north-1){
      nodes.length=0;length=0
      add(bridge.x,from.j*H+step*54)
      add(...near.at(-1))
    }else{
      ridgeTo(near[0][0])
      for(const [x,y] of near)add(x,y)
    }
    if(band+step===last&&bridge.x===end&&to.j===2*water-north){
      add(...far.at(-1))
      add(end,to.j*H-step*54)
      return {nodes,length,from,to}
    }
    for(let k=far.length-1;k>=0;k--)add(...far[k])
    band+=step
    add(far[0][0],ridge(far[0][0],band))
  }
  ridgeTo(end)
  yard(to)
  return {nodes,length,from,to}
}

function sample(route,d){
  const {nodes}=route
  let lo=0,hi=nodes.length-1
  while(hi-lo>1){
    const m=(lo+hi)>>1
    if(nodes[m].at<d)lo=m
    else hi=m
  }
  const a=nodes[lo],b=nodes[hi],t=(d-a.at)/(b.at-a.at)
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
}

// A scheduled change of route can hit every player on the same tick. Static
// roads depend only on the world and the two town coordinates. Never put
// towns, plot layouts, wagon progress or a pilot's market data in this map.
function townRoad(s,from,to){
  if(!tradeRoutes||from.plots||to.plots)return survey(s,from,to)
  const key=[s.seed,s.r,s.frontier,from.i,from.j,to.i,to.j].join('/')
  if(!tradeRoutes.has(key)){
    const path=survey(s,from,to)
    if(path){
      for(const node of path.nodes)Object.freeze(node)
      Object.freeze(path.nodes)
    }
    if(tradeRoutes.size>=256)tradeRoutes.delete(tradeRoutes.keys().next().value)
    tradeRoutes.set(key,path&&Object.freeze({nodes:path.nodes,length:path.length}))
  }
  const geometry=tradeRoutes.get(key)
  return geometry&&{...geometry,from,to}
}

export function shipment(s,from,to,progress){
  let link=routes.get(from)
  if(link?.to!==to||link.seed!==s.seed||link.r!==s.r||link.frontier!==s.frontier){
    link={to,seed:s.seed,r:s.r,frontier:s.frontier,route:townRoad(s,from,to)}
    routes.set(from,link)
  }
  const {route}=link
  if(!route)return null
  const d=progress*route.length
  return {route,d,...sample(route,d)}
}

// One homestead can dispatch to multiple markets. Key this cache by the
// destination and invalidate when the loading bay moves.
const links=new WeakMap()
export function roadShipment(s,home,to,progress){
  if(!home?.plots?.length||Math.abs(home.i-to.i)+Math.abs(home.j-to.j)>64)return null
  const door=roadGate(home)
  let link=links.get(to)
  if(link?.home!==home||link.x!==door.x||link.y!==door.y){
    link={home,x:door.x,y:door.y,route:survey(s,home,to)}
    links.set(to,link)
  }
  const {route}=link
  if(!route?.length)return null
  const d=route.length*progress
  return {route,d,...sample(route,d)}
}

export function liveShipment(s){
  return traffic.get(s)
}

function detach(run){
  const objects=run.cell?.objects
  const i=objects?.indexOf(run.car)
  if(i>=0)objects.splice(i,1)
  run.car.gone=true
}

// The timetable carries cargo between distant markets. Inside the streamed
// neighbourhood a coach rolls at walking pace, yielding to customers. Never
// catch up by snapping the visible wagon to a later point on the road.
export function driveCoach(g,scheduled){
  const {s}=g,x=s.i*W+s.x,y=s.j*H+s.y
  const near=p=>abs(p.x-x)<W&&abs(p.y-y)<H
  let run=traffic.get(s)
  if(run&&(!scheduled||run.car.v!==s.r||!near(run)||abs(s.minutes-run.minutes)>1)){
    detach(run)
    traffic.delete(s)
    run=null
  }
  if(!scheduled)return
  if(!run){
    if(!near(scheduled)||hypot(scheduled.x-x,scheduled.y-y)<21)return
    run={...scheduled,minutes:s.minutes,speed:0,
      car:{kind:'wagon',id:s.r+'@coach',v:s.r,caravan:true,merchant:true}}
    traffic.set(s,run)
  }
  const {route,car}=run
  const dt=min(.1,max(0,(s.minutes-run.minutes)/2))
  run.minutes=s.minutes
  const gap=hypot(run.x-x,run.y-y)
  // Slow on approach and pull up within interaction range. Hysteresis
  // keeps the wheels still if the customer takes a step during a stop.
  const stopped=car.hailed>g.time||gap<39||!run.speed&&gap<42
  const speed=min(34,route.length/90,max(5,(gap-38)*1.4))
  run.speed=stopped?0:min(speed,run.speed+dt*65)
  const d=min(route===scheduled.route?scheduled.d:route.length,run.d+run.speed*dt)
  const p=sample(route,d)
  const i=round(p.x/W),j=round(p.y/H)
  // Hand the same object to the adjacent region. In interaction range keep
  // it in the player's cell so a road on a seam never puts Trade out of reach.
  const ground=g.at(i,j),u=p.x-i*W,v=p.y-j*H
  if(terrainBlock(ground,u,v)||landscape(ground,u,v)==='water'||occupiedBase(ground,u,v,6,car)){
    if(!run.cell)traffic.delete(s)
    run.speed=0
    car.rolling=false
    return
  }
  const cell=gap<48?g.zone:ground
  if(cell!==run.cell){
    detach(run)
    cell.objects.push(car)
    run.cell=cell
  }
  const a=sample(route,max(0,d-8)),b=sample(route,min(route.length,d+8))
  const dx=b.x-a.x,dy=b.y-a.y
  if(car.facing==null||abs(dx)>abs(dy)*1.2||abs(dy)>abs(dx)*1.2)
    car.facing=abs(dx)>abs(dy)?dx<0?3:1:dy<0?2:0
  Object.assign(car,{x:p.x-cell.i*W,y:p.y-cell.j*H,gone:false,rolling:d>run.d,wheel:floor(d/2)%4,
    prompt:'Trade · '+route.from.name+' → '+route.to.name})
  Object.assign(run,p,{d})
  if(d>=route.length&&route!==scheduled.route){
    detach(run)
    traffic.delete(s)
  }
}

import {planetBounds} from './planet-bounds.js'
import {charterTowns,region,areaName} from './world.js'
import {landing} from './waypoints.js'
import {cityInfo,hasCouncil} from './city-hall.js'
import {routeUnlocks} from './travel-routes.js'
import {funds,spend} from './currency.js'
import {marked} from './city-watch.js'

export const travelModes=['caravan','agility','sailing']
const dock=z=>!!z.folk||['harbor','quays','city'].includes(z.type)||['wetlands','coast','rainforest'].includes(z.biome)
const stop=z=>z.type==='harbor'||hasCouncil(z)
const leg=(s,z)=>Math.ceil(Math.hypot(z.i-s.i,z.j-s.j))
export function routeCities(s){
  if(!s.continent)return []
  const areas=[{i:0,j:0},...s.realms[s.r].sites].map(({i,j})=>region(s.seed,s.r,i,j,s.frontier))
  for(const p of planetBounds(s.seed,s.r,s.frontier).islands){
    if(p.folk)areas.push(region(s.seed,s.r,p.i,p.j,s.frontier))
  }
  return [...areas,...charterTowns(s)].sort((a,b)=>leg(s,a)-leg(s,b))
}
export function departureIssue(game){
  const {s,zone}=game
  if(!s.continent||s.inside||s.flight||s.inOrbit||!stop(zone)&&zone.type!=='quays')return 'Depart from a city, village or harbor'
  if(game.cd>0||zone.alarm||!game.canRest())return 'Leave combat to travel'
  if(marked(s))return 'The watch refuses skulls on public routes'
  return ''
}

// Recompute the route on the host. A ticket carries no price, rank,
// progress flags or client-supplied landing coordinates.
export function departures(game,z){
  const {s,zone}=game,distance=leg(s,z)
  if(z.r!==s.r||!stop(z)||!distance)return []
  const c=cityInfo(s,z),trips=[]
  const add=(mode,name,fare,time,lock='')=>{
    const price=Math.ceil(fare*(100+(c?.duty||0))/100)
    const issue=lock||((price>funds(s,'coin'))?'Need '+price+' crowns':'')
    trips.push({mode,name,price,time,issue})
  }
  if(zone.folk||z.folk){
    if(dock(zone)&&dock(z))add('sailing','Island packet',8+distance,20+distance*3,
      game.rank('sailing')<12?'Sailing 12':'')
    return trips
  }
  if(distance<=32)add('caravan','Caravan',3+distance,15+distance*6,
    c?.ruined?'City in ruins':c?.occupied?'Road under occupation':c?.state==='Under attack'?'Road under siege':'')
  for(const skill of ['agility','sailing']){
    const boat=skill==='sailing'
    if(boat&&(!dock(zone)||!dock(z)))continue
    const route=routeUnlocks.find(t=>t.skill===skill&&distance<=t.range)
    if(!route)continue
    const skillName=boat?'Sailing':'Agility'
    add(skill,route.name,boat?1+Math.ceil(distance*.45):0,boat?8+distance*2:10+distance*4,
      game.rank(skill)<route.level?skillName+' '+route.level:'')
  }
  return trips
}
export function takePassage(game,p,mode){
  const {s}=game
  const fail=reason=>{game.emit('toast',reason);return false}
  const error=departureIssue(game)
  if(error)return fail(error)
  if(p.r!==s.r||![p.i,p.j].every(v=>Number.isInteger(v)&&Math.abs(v)<=1e7)||leg(s,p)>300)return false
  const z=region(s.seed,s.r,p.i,p.j,s.frontier)
  const trip=departures(game,z).find(t=>t.mode===mode)
  if(!trip||trip.issue)return fail(trip?.issue||'No route here')
  const point=landing(game,{r:s.r,i:p.i,j:p.j,x:0,y:z.type==='harbor'?-42:36})
  if(!point)return fail('No safe arrival nearby')
  if(trip.price&&!spend(s,{coin:trip.price}))return false
  s.minutes+=trip.time
  game.advanceWorld()
  game.jump(p.i,p.j,point.x,point.y)
  game.emit('toast',trip.name+' · '+areaName(game.zone)+' · '+trip.time+' min')
  return true
}

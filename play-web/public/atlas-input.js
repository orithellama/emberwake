import {takePassage,travelModes} from './passage.js'
import {pad} from './airfield.js'
import {editPoint,savePoint,location,setRevival} from './waypoints.js'
import {hasCouncil} from './city-hall.js'
import {worlds} from './lore.js'
import {W,H,zoneKey,region} from './world.js'
import {lairAt,lairState} from './lairs.js'
import {insidePlanet,isGullwake} from './planet-bounds.js'

// The atlas is zoomable. Replay a selection, never the screen position
// of a pin or the index of a button in the changing results list.
export function atlasCommand(action,point,name=''){
  const ref=point?[point.r,point.i,point.j]:[]
  if(point&&'x' in point)ref.push(point.x,point.y)
  return ['atlas',action,ref,name]
}

export function validAtlasCommand(a){
  const [,action,ref,name]=a
  if(a.length!==4||!['respawn','passage','travel','save','rename','remove','pin','unpin'].includes(action)||
     !Array.isArray(ref)||typeof name!=='string'||name.length>32)return false
  if(action==='unpin')return !ref.length&&!name
  if(!ref.length)return action==='save'
  const [r,i,j,x,y]=ref
  if(!Number.isInteger(r)||!worlds[r]||!Number.isInteger(i)||!Number.isInteger(j)||
     Math.abs(i)>1e7||Math.abs(j)>1e7)return false
  if(action==='passage')return ref.length===3&&travelModes.includes(name)
  if(action==='pin'||action==='respawn')return ref.length===3&&!name
  if(ref.length===3)return action==='travel'||action==='save'
  return ref.length===5&&Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=W/2&&Math.abs(y)<=H/2
}

export function applyAtlasCommand(game,[,action,ref,name]){
  const {s}=game
  // Chart input can be replayed without ever opening the map. Validate the
  // world position here too, including the partial cells along the rim.
  if(s.continent&&ref.length&&action!=='remove'&&action!=='rename'){
    const [r,i,j,x=0,y=0]=ref
    if(isGullwake(s.seed,r,s.frontier,i,j)||
      !insidePlanet(s.seed,r,s.frontier,i*W+x,j*H+y))return false
  }
  if(action==='pin'||action==='unpin'){
    const [r,i,j]=ref
    if(action==='pin'){
      if(!s.continent||r!==s.r)return false
      const site=lairAt({worldSeed:s.seed,r,i,j,frontier:s.frontier})
      if(site&&lairState(s,site))return false
    }
    if(s.pin?.fish!==undefined)s.fishing.track=null
    s.pin=action==='pin'?{r,i,j}:null
    if(s.pin){
      // The host computes settlement labels from the same surface as the
      // atlas. A pin never carries a client-supplied name or unlock.
      const z=region(s.seed,r,i,j,s.frontier)
      if(z.type==='harbor'||hasCouncil(z))s.pin.title=location(s,z).name
    }
    game.emit('save')
    return true
  }
  if(!ref.length)return savePoint(game,name)
  const [r,i,j,x,y]=ref
  let point={r,i,j}
  if(action==='respawn')return ref.length===3&&!name&&setRevival(game,point)
  if(action==='passage')return ref.length===3&&takePassage(game,point,name)
  if(ref.length===5){
    const saved=s.waypoints.find(p=>p.r===r&&p.i===i&&p.j===j&&p.x===x&&p.y===y)
    if(action==='remove'||action==='rename')return !!saved&&editPoint(game,saved,action==='remove'?null:name)
    const ship=pad(s)
    const hatch=ship.r===r&&ship.i===i&&ship.j===j&&ship.x===x&&ship.y+24===y
    // Free selection is available only on visited ground on the open
    // planet. Fractional coordinates must come from a saved point or ship.
    const spot=s.continent&&r===s.r&&s.seen[zoneKey(r,i,j)]===true&&Number.isInteger(x)&&Number.isInteger(y)
    if(!saved&&!hatch&&!spot)return false
    point=saved||{r,i,j,x,y}
  }
  // The simulation owns the landing, unlock checks, combat and cooldown.
  return action==='travel'?game.travel(point):savePoint(game,name,point)
}

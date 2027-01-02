import {islandTowns} from './island-towns.js'
import {region} from './world.js'
import {wards} from './districts.js'
import {hasCouncil} from './city-hall.js'
import {routeCities} from './passage.js'
import {exploredPlaces,location,publicStone} from './waypoints.js'

// The shared list is anchored at the harbor. Moving around the
// surface can add nearby charter towns, but never replaces a public stop.
// Keep these rows out of seen, waystones and the pilot's saved bookmarks.
export function settlementDirectory(s,visits=exploredPlaces(s),includeStones=false){
  const rows=[],listed=new Set()
  function add(z,group){
    if(listed.has(z.key))return
    listed.add(z.key)
    const p=location(s,z),stone=publicStone(s,p)
    const stop=z.type==='harbor'||hasCouncil(z),lit=!!(stone&&s.waystones[z.key])
    if(group==='stones'&&!lit)return
    const status=stone?(lit?'Lit waystone':'Unlit waystone'):stop?'Routes only':'On foot'
    const kind=z.folk?islandTowns[z.folk].people:z.type==='outpost'&&stop?'Charter city':z.type.charAt(0).toUpperCase()+z.type.slice(1)
    rows.push({...p,group,status,lit,kind,route:stop&&z.r===s.r?z:null})
  }
  if(s.continent){
    for(const z of routeCities({...s,i:0,j:0}))add(z,'public')
    if(s.i||s.j)for(const z of routeCities(s))add(z,'nearby')
  }
  // Preserve visited districts and unlocked, previously visited realms.
  // A survey planet only owns the surface indexed by its own palette.
  for(const p of visits)if(wards.includes(p.type)||p.type==='harbor')
    add(region(s.seed,p.r,p.i,p.j,s.frontier),'visited')
  if(includeStones)for(const p of visits)if(p.type==='waystone')
    add(region(s.seed,p.r,p.i,p.j,s.frontier),'stones')
  return rows
}

// Distances use world coordinates. A region is 560 × 440 world pixels,
// independent of the camera, minimap zoom, screen size or device scale.
import {W,H,areaName,charterTowns,region} from './world.js'
import {insidePlanet,planetBounds} from './planet-bounds.js'
import {lairs} from './lairs.js'

export const townRadius=4500
const radiusLabel=townRadius.toLocaleString('en-US')+' px'
export const townRule='Build your first house at least '+radiusLabel+' from a town center.'
// A preview checks many plots on the same tile. Cache charter positions
// only while the tile and surface match. Fallen seats and defeated bosses
// still reserve their land, even for the character who defeated them.
const margin=Math.ceil((townRadius+Math.hypot(W/2,H/2))/Math.min(W,H))
const cache=new WeakMap()
const ports=s=>planetBounds(s.seed,s.r,s.frontier).islands.filter(p=>p.folk)
function reservations(s){
  const key=[s.seed,s.r,s.frontier,s.i,s.j].join('/')
  let entry=cache.get(s)
  if(entry?.key!==key){
    const lair=lairs(s.seed,s.r,s.frontier).find(p=>p.i===s.i&&p.j===s.j)
    entry={key,lair,towns:[...charterTowns(s,margin),...ports(s)]}
    cache.set(s,entry)
  }
  return entry
}

export function foundingIssue(s,x=s.x,y=s.y,limit=townRadius){
  if(!insidePlanet(s.seed,s.r,s.frontier,s.i*W+x,s.j*H+y))return 'Outside the settled world'
  const {towns,lair}=reservations(s)
  if(lair)return lair.name+' is a protected boss lair'
  let nearest,best=limit**2
  for(const p of [...s.realms[s.r].sites,...towns]){
    const d=((s.i-p.i)*W+x)**2+((s.j-p.j)*H+y)**2
    if(d<best){nearest=p;best=d}
  }
  if(!nearest)return ''
  const name=nearest.name||areaName(region(s.seed,s.r,nearest.i,nearest.j,s.frontier))
  return name+' is '+Math.floor(Math.sqrt(best)).toLocaleString('en-US')+' px away · Need '+radiusLabel
}

// Directions and estate transfers use the same expanding search. Measure
// to the actual house center before sampling any terrain or revealing fog.
export function surveyLand(s,usable,{x=0,y=0}={},ranges=[32,64,128]){
  const reserved=lairs(s.seed,s.r,s.frontier)
  let start=1
  for(const range of ranges){
    const all=[...s.realms[s.r].sites,...ports(s),...charterTowns(s,margin+Math.ceil(range*Math.SQRT2))]
    for(let n=start;n<=range;n++){
      for(let a=-n;a<=n;a++)for(const [di,dj] of [[a,n],[a,-n],[n,a],[-n,a]]){
        const i=s.i+di,j=s.j+dj
        if(!insidePlanet(s.seed,s.r,s.frontier,i*W+x,j*H+y)||reserved.some(p=>p.i===i&&p.j===j))continue
        if(all.some(p=>((i-p.i)*W+x)**2+((j-p.j)*H+y)**2<townRadius**2))continue
        const z=region(s.seed,s.r,i,j,s.frontier)
        if(usable(z))return {r:s.r,i,j}
      }
    }
    start=range+1
  }
}

// Distances use world coordinates. A region is 560 × 440 world pixels,
// independent of the camera, minimap zoom, screen size or device scale.
import {W,H,areaName,charterTowns,region} from './world.js'

export const townRadius=4500
const radiusLabel=townRadius.toLocaleString('en-US')+' px'
export const townRule='Build your first house at least '+radiusLabel+' from a town center.'
// A preview checks many plots on the same tile. Cache charter positions
// only while the tile and surface match. Fallen provincial seats continue
// to count, and existing estates keep their charter and upgrade rights.
const margin=Math.ceil((townRadius+Math.hypot(W/2,H/2))/Math.min(W,H))
const cache=new WeakMap()
function centers(s){
  const key=[s.seed,s.r,s.frontier,s.i,s.j].join('/')
  let entry=cache.get(s)
  if(entry?.key!==key){
    entry={key,towns:charterTowns(s,margin)}
    cache.set(s,entry)
  }
  return [...s.realms[s.r].sites,...entry.towns]
}

export function foundingIssue(s,x=s.x,y=s.y,limit=townRadius){
  let nearest,best=limit**2
  for(const p of centers(s)){
    const d=((s.i-p.i)*W+x)**2+((s.j-p.j)*H+y)**2
    if(d<best){nearest=p;best=d}
  }
  if(!nearest)return ''
  const name=nearest.name||areaName(region(s.seed,s.r,nearest.i,nearest.j,s.frontier))
  return name+' is '+Math.floor(Math.sqrt(best)).toLocaleString('en-US')+' px away · Need '+radiusLabel
}

// Only invoked on a request for directions. Search in expanding squares,
// checking cheap geometry before sampling the ground. Never construct live
// zones or reveal fog, wildlife or resource nodes during a survey.
export function surveyLand(s,usable){
  let start=1
  for(const range of [32,64,128]){
    const all=[...s.realms[s.r].sites,...charterTowns(s,margin+Math.ceil(range*Math.SQRT2))]
    for(let n=start;n<=range;n++){
      for(let a=-n;a<=n;a++)for(const [di,dj] of [[a,n],[a,-n],[n,a],[-n,a]]){
        const i=s.i+di,j=s.j+dj
        if(all.some(p=>((i-p.i)*W)**2+((j-p.j)*H)**2<townRadius**2))continue
        const z=region(s.seed,s.r,i,j,s.frontier)
        if(usable(z))return {r:s.r,i,j}
      }
    }
    start=range+1
  }
}

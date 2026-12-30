// Distances use world coordinates. A region is 560 × 440 world pixels,
// independent of the camera, minimap zoom, screen size or device scale.
import {W,H,areaAt,areaName,region} from './world.js'

export const townRadius=4500
const radiusLabel=townRadius.toLocaleString('en-US')+' px'
export const townRule='Build your first house at least '+radiusLabel+' from a town center.'
const maxI=Math.ceil(townRadius/W+.5),maxJ=Math.ceil(townRadius/H+.5)
const cache=new WeakMap()

function centers(s,range){
  const {i,j,seed,r,frontier}=s,sites=s.realms[r].sites
  // Keep a town's address reserved even when its gates have fallen.
  // Boroughs not in the realm register are also urban market towns.
  const all=sites.slice()
  for(let u=i-range-maxI;u<=i+range+maxI;u++)for(let v=j-range-maxJ;v<=j+range+maxJ;v++){
    if(areaAt(seed,r,u,v,true,frontier)==='borough')all.push({i:u,j:v})
  }
  return all
}
function localCenters(s){
  const c=cache.get(s)
  if(c&&c.i===s.i&&c.j===s.j&&c.seed===s.seed&&c.r===s.r&&c.frontier===s.frontier&&c.sites===s.realms[s.r].sites)return c.all
  const {i,j,seed,r,frontier}=s,all=centers(s,0)
  cache.set(s,{i,j,seed,r,frontier,sites:s.realms[r].sites,all})
  return all
}

export function foundingIssue(s,x=s.x,y=s.y,limit=townRadius){
  let nearest,best=limit**2
  for(const p of localCenters(s)){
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
    const all=centers(s,range)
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

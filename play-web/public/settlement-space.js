// Distances use world coordinates. A region is 560 × 440 world pixels,
// independent of the camera, minimap zoom, screen size or device scale.
import {W,H,areaName,region} from './world.js'

export const townRadius=4500
const radiusLabel=townRadius.toLocaleString('en-US')+' px'
export const townRule='Build your first house at least '+radiusLabel+' from a town center.'
// Every town is registered, including fallen towns and border markets.
// Their lots remain protected while the town is under occupation.
const centers=s=>s.realms[s.r].sites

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
    const all=centers(s)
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

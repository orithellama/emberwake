import {solid} from './world.js'

// Keep the generator's spacing radii stable for saved harvest IDs. Walking
// uses the base of each sprite, including the straight length of wide props.
const base=(r,span=0,lift=r*.3,dx=0)=>({r,span,lift,dx})
const bases=Object.fromEntries(Object.entries(solid).map(([k,r])=>[k,[base(r)]]))
Object.assign(bases,{
  garden:[base(23,3,7)],fence:[base(13,13,3)],crates:[base(14,5,4)],
  wagon:[base(15,9,7)],hay:[base(13,4,6)],bench:[base(10,9,4)],
  flowers:[base(8,5,3)],banner:[base(5,0,2,-6)],
  gate:[base(13,0,5,-28),base(13,0,5,28)],
  log:[base(10,5,4)],bush:[base(13,3,5)],rock:[base(14,3,5)],
  ore:[base(14,3,5)],cactus:[base(9)],chest:[base(11,2,3)],
  fire:[base(8)],stump:[base(11)],tree:[base(11)],
  flower:[base(5)],shroom:[base(7)]
})
const gear={tent:[base(19,3,7)],rack:[base(11,7)],bench:[base(11,9)],chest:bases.chest}
const coach=[base(10,4,5)]
const narrowCoach=[base(8,0,5)]
export const basesOf=o=>o.caravan?(o.facing%2?coach:narrowCoach):o.kind==='camp'?gear[o.camp?.type]:bases[o.kind]

export function baseDistance(dx,dy,span){
  const u=Math.max(0,Math.abs(dx)-span)
  return u*u+dy*dy
}

export function occupiedBase(zone,x,y,pad=0,ignore){
  for(const o of zone.objects){
    if(o.gone||o.exit||o===ignore)continue
    const shapes=basesOf(o)
    if(!shapes)continue
    for(const {r,span,lift,dx} of shapes){
      if(baseDistance(x-o.x-dx,(y-o.y+lift)*1.6,span)<(r+pad)**2)return true
    }
  }
  return false
}

// Movement is axis-separated. For a swept step, test the nearest point
// along that axis as well as both endpoints. Allow escape from an occupied
// save position, but never let a dash tunnel through a short fence.
export function hitsBase(zone,fromX,fromY,x,y,sweep,pad=0){
  const dx=x-fromX,dy=(y-fromY)*1.6
  for(const o of zone.objects){
    if(o.gone||o.exit)continue
    const shapes=basesOf(o)
    if(!shapes)continue
    for(const shape of shapes){
      const {span,lift}=shape,r=shape.r+pad
      const u=fromX-o.x-shape.dx,v=(fromY-o.y+lift)*1.6
      if(Math.abs(u)>r+span+Math.abs(dx)||Math.abs(v)>r+Math.abs(dy))continue
      const limit=Math.min(r*r,baseDistance(u,v,span))
      if(baseDistance(u+dx,v+dy,span)<limit)return true
      if(!sweep)continue
      if(dx&&u*(u+dx)<=0&&v*v<limit)return true
      if(dy&&v*(v+dy)<=0&&baseDistance(u,0,span)<limit)return true
    }
  }
  return false
}

import {W,H} from '../world.js'
import {wards} from '../districts.js'

const {abs,min,round,floor}=Math
export const span=48,halfDeck=12
const surveys=new WeakMap()

// Survey the existing banks. Reject mouths, wide bends and open water.
// The abutments and both rail ends must already be on land, and both
// sides of the centre of the span must already be in the channel.
function survey(node,course,site,x,band){
  const i=round(x/W),u=i*W
  const a=site(i,2*band-1),b=site(i,2*band)
  const gate=(wards.includes(a)||wards.includes(b)||b==='harbor')&&abs(u-x)<280
  if(gate&&x!==u)return
  const section=course(x,band)
  if(section.coast>.35||section.radius>41)return
  const dry=section.radius< -22
  if(!dry&&section.radius<18)return
  const y=8*round((dry?band*2*H-H/2:section.middle)/8)
  const n=node(x,y)
  if(!gate&&abs(n.laneA)>160)return
  // Dry passes use only one route through each pair of old survey lanes.
  // Town gates retain priority on both banks.
  if(dry&&!gate){
    const lane=round((x+y*.51)/811)
    if((Math.imul(floor(lane/2),12349)+Math.imul(band,12871)>>>5&1)!==(lane&1))return
  }
  let margin=100
  for(let col=-16;col<=16;col+=8){
    if(dry){
      for(let k=-span;k<=span;k+=16)if(node(x+col,y+k).shore<16)return
      continue
    }
    const near=node(x+col,y-48),far=node(x+col,y+48)
    margin=min(margin,near.shore,far.shore)
    if(margin<2||node(x+col,y).shore> -9)return
  }
  const start=node(x,y-64).laneA,end=node(x,y+64).laneA
  if(dry)margin=0
  return {x,y,dry,score:gate?1000:margin*.52-abs(n.laneA)-abs(start-end)*.08}
}

export function crossingPlan(world,node,course,site,linked){
  let cache=surveys.get(world)
  if(!cache)surveys.set(world,cache={sites:new Map(),plans:new Map()})
  const {sites,plans}=cache
  function at(x,band){
    const id=band+':'+x
    if(sites.has(id))return sites.get(id)
    const s=survey(node,course,site,x,band)
    if(sites.size>=8192)sites.delete(sites.keys().next().value)
    sites.set(id,s)
    return s
  }
  function selected(s,band){
    for(let d=16;d<=320;d+=16){
      const left=at(s.x-d,band),right=at(s.x+d,band)
      if(left?.score>=s.score||right?.score>s.score)return false
    }
    return linked(s,band)
  }
  const plan=(x,y)=>{
    const i=floor(x/128),j=floor(y/128),id=i+':'+j
    if(plans.has(id))return plans.get(id)
    const band=round((j*128+64+H/2)/(2*H))
    const list=[]
    if(abs(j*128+64-(band*2*H-H/2))<390){
      for(let bx=i*128-96;bx<=(i+1)*128+96;bx+=16){
        const s=at(bx,band)
        if(s&&!s.dry&&abs(s.y-j*128-64)<158&&selected(s,band))list.push(s)
      }
    }
    if(plans.size>=1024)plans.delete(plans.keys().next().value)
    plans.set(id,list)
    return list
  }
  // The paths on either bank must agree on exactly the decks the renderer
  // selected, even for an approach that starts in a different region.
  plan.between=(left,right,band)=>{
    const list=[]
    for(let x=Math.ceil(left/16)*16;x<right;x+=16){
      const s=at(x,band)
      if(s&&selected(s,band))list.push(s)
    }
    return list
  }
  return plan
}

// The arch rises by a pixel every three steps. End posts, bolts and boards
// are measured from the landing, independent of world position and heading.
export function deckCode(across,u,v){
  const rise=min(6,floor((span-abs(u))/3))
  const edge=halfDeck-abs(v),stride=(u+span)%6
  const rail=edge===0&&abs(u)<=42
  const post=rail&&(u+42)%14===0
  const nail=edge===3&&stride===2
  const color=stride===0?0:stride===1?6:nail?1:stride===5?2:
    ((floor((u+span)/6)*17+floor((v+12)/7)*13)%7<3?4:3)
  return (8<<8)|(96+color)|(rise<<12)|(across?1<<16:0)|
    (rail?1<<17:0)|(v>0?1<<18:0)|(post?1<<19:0)
}

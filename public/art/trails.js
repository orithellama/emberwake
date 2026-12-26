import {W,H,hash as worldHash,random,encounterPosition} from '../world.js'
import {wards} from '../districts.js'
import {span,crossingPlan} from './bridges.js'

const {abs,round,floor,min,max}=Math
const entrances=new Set(['cave','dungeon','quarry','ruins'])
const camps=new Set(['fair','caravan','graveyard','waystone','oasis','shipwreck','sanctuary','watchpost','observatory'])
const cache=new WeakMap()
const period=H*2
const radius=10
const smooth=t=>t*t*(3-2*t)

// The trade road follows the watershed divide between successive rivers.
// Surveyed crossings join it from either bank. Everything is expressed in
// global pixels, including short links from gates and dungeon entrances.
export function trails(world,z,seed,site,node,course,noise,hash){
  let columns=cache.get(world)
  if(!columns)cache.set(world,columns=new Map())
  const plan=crossingPlan(world,node,course,site,linked)
  const local=new Map(),heights=new Map(),lots=new Map()
  function ridge(x,band){
    const id=band*4294967296+x
    if(heights.has(id))return heights.get(id)
    const i=round(x/W),y=band*period+H/2
    const a=site(i,band*2),b=site(i,band*2+1)
    // Stay on the dry saddle above headwater lakes and outside the last
    // garden walk. In open country the road can take much wider turns.
    const town=wards.includes(a)||wards.includes(b)||a==='harbor'
    const lake=hash(seed+931,i,band*2)%10<3||hash(seed+931,i,band*2+1)%10<3
    const width=town?5:lake?13:camps.has(a)||camps.has(b)?32:65
    const edge=smooth(max(0,(abs(x-i*W)-201)/79))
    const offset=noise(seed+300,x,y,205,474)+.21*noise(seed+301,x,y,91,251)
    const h=y+offset*(width+(58-width)*edge)
    heights.set(id,h)
    return h
  }

  function blocked(i,j,x,y){
    const t=site(i,j),u=x-i*W,v=y-j*H
    if(wards.includes(t)||t==='harbor')return abs(u)<270
    if(entrances.has(t))return abs(u)<96&&v>=-126&&v<=12
    if(!camps.has(t))return false
    const id=j*4294967296+i
    if(!lots.has(id))lots.set(id,encounterPosition(random(worldHash(z.worldSeed,z.r,i,j,30))))
    const [a,b]=lots.get(id)
    const w=t==='graveyard'||t==='fair'||t==='caravan'?124:t==='shipwreck'?48:94
    return abs(u-a)<w&&v>b-(t==='graveyard'?85:68)&&v<b+63
  }
  // Grow an approach outwards from a real bridge. Prefer a gently curving
  // line, but search around springs, inlets and the backs of buildings.
  // Samples use the raw water lattice, never a road that overwrites water.
  function approach(s,side,band){
    const j=band*2+(side<0?-1:0),b=band+(side<0?-1:0)
    const i=round(s.x/W),place=site(i,j)
    if(wards.includes(place)||place==='harbor')return []
    const x0=s.x,y0=s.y+side*span
    const bend=noise(seed+302,x0,y0,133,317)*146
    const start={x:x0,y:y0,d:0,cost:0,rank:0}
    const open=[start],seen=new Map()
    const margin=(x,y)=>node(x,y).shore
    const moves=[[0,16],[-16,16],[16,16],[-16,0],[16,0]]
    while(open.length){
      const p=open.pop()
      if(p.cost>seen.get(p.d*1024+p.x-x0))continue
      if(side*(p.y-ridge(p.x,b))>=0){
        const line=[]
        for(let v=p;v;v=v.prev)line.push([v.x,v.y])
        return line
      }
      for(const [delta,step] of moves){
        if(!p.d&&delta)continue
        const x=p.x+delta,y=p.y+side*step,d=p.d+step
        if(abs(x-x0)>224)continue
        const key=d*1024+x-x0
        const bank=min(margin(x,y),margin(x-delta/2,y-side*step/2))
        if(bank<(p.d?14:4)||blocked(round(x/W),j,x,y))continue
        const target=x0+bend*smooth(min(1,d/384))+noise(seed+303,x0,y,248,142)*min(32,d*.25)
        const cost=p.cost+16+abs(delta)*.16+abs(x-target)*.12+max(0,27-bank)*.8
        if(cost>=(seen.get(key)??Infinity))continue
        seen.set(key,cost)
        const rank=cost+max(0,side*(ridge(x,b)-y))*1.28
        let n=open.length
        while(n&&open[n-1].rank<rank)n--
        open.splice(n,0,{x,y,d,cost,rank,prev:p})
      }
    }
    return null
  }
  function linked(s,band){
    s.arms??=[-1,1].map(side=>approach(s,side,band))
    return s.arms.every(Boolean)
  }
  function column(i,band){
    const id=band*4294967296+i
    let strips=local.get(id)
    if(strips)return strips
    strips=columns.get(id)
    if(!strips){
      strips=new Map()
      const left=i*128,right=left+128
      function segment(x,y,u,v){
        if(max(x,u)<left-22||min(x,u)>right+22)return
        const dx=u-x,dy=v-y,len=dx*dx+dy*dy
        if(!len)return
        const line={x,y,dx,dy,len}
        for(let k=floor((min(y,v)-22)/64);k<=floor((max(y,v)+22)/64);k++){
          if(!strips.has(k))strips.set(k,[])
          strips.get(k).push(line)
        }
      }
      for(const s of plan.between(left-248,right+248,band)){
        for(const points of s.arms){
          // Round off lattice corners, preserving the actual abutments.
          if(!points.length)continue
          let [x,y]=points[0]
          for(let n=1;n<points.length;n++){
            const [a,b]=points[n-1],[u,v]=points[n]
            const q=(a*3+u)/4,r=(b*3+v)/4
            segment(x,y,q,r)
            x=(a+3*u)/4;y=(b+3*v)/4
            segment(q,r,x,y)
          }
          segment(x,y,...points.at(-1))
        }
      }
      for(let k=Math.ceil((left-144)/W);k*W<right+144;k++){
        const x=k*W
        for(const side of [-1,1]){
          const j=band*2+(side<0?-1:0),place=site(k,j)
          const y=j*H,end=ridge(x,side<0?band-1:band)
          if(place==='harbor')segment(x,y+132,x,end)
          if(!entrances.has(place))continue
          segment(x,y-48,x,y-22)
          if(side>0){
            let a=x,v=y-22
            const bend=noise(seed+304,x,y,343,391)*56
            for(let q=1;q<=8;q++){
              const u=x+bend*smooth(q/8),w=y-22+(ridge(u,band)-y+22)*q/8
              segment(a,v,u,w)
              a=u;v=w
            }
          }else{
            // The trail curves around the rock and meets the front door.
            const h=hash(seed+304,k,j)%2?1:-1
            segment(x,y-22,x+76*h,y-22)
            segment(x+76*h,y-22,x+108*h,y-58)
            segment(x+108*h,y-58,x+108*h,y-124)
            segment(x+108*h,y-124,x+70*h,ridge(x+70*h,band-1))
          }
        }
      }
      if(columns.size>=512)columns.delete(columns.keys().next().value)
      columns.set(id,strips)
    }
    local.set(id,strips)
    return strips
  }
  function path(x,y){
    const band=floor((y+H/2)/period)
    let dist=abs(y-ridge(x,band))
    const i=floor(x/128),row=floor(y/64)
    for(let b=band;b<=band+1;b++){
      if(abs(y-(b*period-H/2))>728)continue
      const lines=column(i,b).get(row)
      if(!lines)continue
      for(const s of lines){
        const u=x-s.x,v=y-s.y
        const t=max(0,min(1,(u*s.dx+v*s.dy)/s.len))
        const dx=u-s.dx*t,dy=v-s.dy*t
        if(dx*dx+dy*dy<dist*dist)dist=Math.sqrt(dx*dx+dy*dy)
      }
    }
    // Clamp the far field before bilinear sampling along sharp bends.
    return min(21,dist)-radius
  }
  return {path,plan}
}

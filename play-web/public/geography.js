// A continuous surface in region units. The orientation of the main divide
// is stable near the landing. Farther out, warped ridges, rain shadows and
// river valleys fold back on themselves. Never round to a streaming tile.
const {sin,cos,abs,hypot,min,max}=Math
export const terrains=['meadow','forest','desert','wetlands','highlands','coast','badlands','tundra','rainforest','elfwood','obsidian','sulfur']
const phases=new Map()
function bearings(seed,r){
  const key=seed*4+r
  let a=phases.get(key)
  if(!a){
    const angle=n=>((Math.imul(seed^n,r*19213+0x6c078965)>>>0)%65536)*.00009587
    a=[angle(5551),angle(230),angle(87)]
    if(phases.size>128)phases.clear()
    phases.set(key,a)
  }
  return a
}

// The outer half of a transition always mirrors the inner half. Both the
// atlas and the ground painter can use the same gradient, in either direction.
function slope(low,high,delta,width=1){
  const w=max(0,1-abs(delta)/width)
  const mix=Math.round(7*w*w*(3-2*w))
  return (delta>0?high|(low<<4):low|(high<<4))|(mix<<8)
}
export function originalClimate(seed,r,x,y){
  const [a,b,c]=bearings(seed,r)
  const u=x+1.34*(sin(.36*y+b)-sin(b))+.52*(cos(y*.83+x*.24+c)-cos(c))
  const v=y+1.48*(sin(x*.43+a)-sin(a))+.55*(sin(.73*x-y*.45+b)-sin(b))
  const ridge=sin(v*.185+sin(u*.174)*.39)*5.7
  const coast=sin(u*.165+sin(v*.27)*.32)*6.2
  const hill=sin(u*.89+v*.39+c)*.41+.27*sin(v*1.44-u*.54+a)
  const valleys=sin(.32*v+.27*u+b)+.57*cos(.7*u-.32*v+c)
  const distance=hypot(x,y)
  if(r===0){
    // Forest → fir slopes → snow line. Warm currents on opposite
    // sides of the range feed a jungle in the east and dunes to the south.
    const altitude=-ridge+.59*hill+min(1,distance*.1)*valleys*.79
    if(altitude>3.4)return slope(4,7,altitude-4.46,1.04)
    if(altitude>1.37)return slope(1,4,altitude-2.62,.77)
    const warm=-altitude
    if(warm>2.6&&coast<2.8)return slope(1,2,min(warm-3.72,2.2-coast),1.08)
    if(coast>2.5){
      const monsoon=warm+.72*valleys+.48*hill
      if(monsoon<-.5)return slope(1,5,coast-4.62,.99)
      return slope(1,8,min(coast-3.7,monsoon-.16),1.02)
    }
    if(coast< -2.44)return slope(1,9,-coast-4.22+hill,.89)
    // Small flower clearings sit inside the woodland rather than
    // consuming whole squares. Keep the original safe landing intact.
    return slope(0,1,min(distance-1.62+hill*.44,1.3+valleys+hill),.59)
  }
  if(r===1){
    const fault=sin(.58*u+.18*v+.52*sin(.5*v+c)+a)*1.5+valleys*.71+hill
    if(distance<1.3)return 6
    if(fault>1.45&&coast<0)return slope(6,11,min(fault-1.68,distance-1.95),.74)
    if(fault<-.68)return slope(6,10,min(-fault-1.07,distance-1.95),.72)
    if(ridge>1.6)return slope(6,2,min(ridge-3.86,distance-2.5),1.3)
    return slope(6,4,min(-ridge-3.62,distance-2.5),1.17)
  }
  if(r===2){
    const cold=2.92-ridge*.72+hill+valleys*.74
    if(cold>2.34)return slope(4,7,max(cold-3.75,1.6-distance),1)
    if(coast>2.4)return slope(4,5,coast-3.5,1.1)
    if(coast< -2.4)return slope(1,4,cold-1.38,.79)
    return slope(0,4,cold-.92,.91)
  }
  const drowned=valleys+hill
  if(distance<1.42)return 3
  if(coast< -2)return slope(3,6,-coast-3.56+hill,1.38)
  if(ridge< -2)return slope(3,7,-ridge-4.26,1.42)
  if(coast>3)return slope(1,4,coast-4.01,1.32)
  return slope(3,1,drowned+.15,1.16)
}

// Beyond the landing country each point is a centre of a continuous
// province. Unlike a repeating wave, the ranges keep their bearings far
// off the edge of the chart. Coordinates are in regions, south positive.
const provinces=[
  [[-3,-14,7],[-14,-10,4],[-17,2,9],[-12,15,2],[0,17,0],[5,15,1],[14,9,8],[13,-5,5],
    [24,1,9],[8,36,8],[49,21,7],[-28,-31,7],[24,-24,4],[-32,28,2],[-37,2,1]],
  [[-4,-15,6],[19,-17,11],[-35,9,2],[-23,47,10],[-15,3,2],[3,14,10],
    [15,6,6],[-20,-18,4],[29,32,11],[36,-4,4],[0,35,6]],
  [[-10,11,1],[-22,12,0],[-7,36,4],[-51,-1,7],[-9,-12,7],[8,-15,4],
    [12,4,5],[6,14,4],[30,20,7],[32,-21,7],[-24,-18,4]],
  [[15,5,3],[14,-22,1],[4,-38,4],[-50,-10,6],[-14,3,6],[-9,-12,7],
    [11,-9,1],[0,14,4],[29,29,1],[-24,26,3],[38,-6,4]]
]
export function climateSample(seed,r,x,y){
  const d=x*x+y*y
  if(d<=144||!provinces[r])return originalClimate(seed,r,x,y)
  const [a,b,c]=bearings(seed,r)
  const u=x+1.52*sin(.23*y+a)+.58*cos(.61*x+.49*y+b)
  const v=y+1.73*cos(.18*x+c)+.69*sin(.66*y-.39*x+b)
  let first=Infinity,next=Infinity,near,other
  for(const p of provinces[r]){
    const dx=u-p[0],dy=v-p[1],cost=dx*dx+dy*dy
    if(cost<first){next=first;other=near;near=p[2];first=cost}
    else if(cost<next){next=cost;other=p[2]}
  }
  if(d<196){
    const local=originalClimate(seed,r,x,y)&15
    return slope(local,near,Math.sqrt(d)-13+.25*sin(u+v),.73)
  }
  return slope(near,other,Math.sqrt(first)-Math.sqrt(next),2.1)
}

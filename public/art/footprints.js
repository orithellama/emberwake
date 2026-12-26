// Native sprite sizes are shared by the painter and placement checks.
export const sizes={
  tree:[[60,68],[53,63],[48,59],[62,72]],
  rock:[31,19],ore:[31,29],bush:[28,20],shroom:[20,20],
  log:[26,16],stump:[22,16],cactus:[23,34],flower:[14,14],
  house:[65,72],market:[61,53],tower:[64,98],cave:[67,45],dungeon:[73,75]
}
export function spriteSize(kind,v=0){
  return kind==='tree'?sizes.tree[v&3]:sizes[kind]
}
export function footprint(o){
  const kind=o.kind
  if(kind==='peak')return [45,64+o.v*9]
  if(kind==='chest')return [13,22]
  if(kind==='crates')return [16,25]
  if(kind==='hay')return [16,20]
  if(kind==='garden')return [23,24]
  if(kind==='fence')return [23,17]
  if(kind==='flowers')return [12,15]
  if(!['tree','rock','ore','bush','shroom','log','stump','cactus','flower'].includes(kind))return
  const [width,height]=spriteSize(kind,o.v)
  return [Math.ceil(width/2)+(kind==='tree'?4:1),height]
}

// Roads and plazas in towns are laid out after the base landscape.
// Match their painted width, including the border stones.
export function onStreet(z,x,y,box){
  if(!z.roads||!box)return false
  const [w,h]=box
  const left=x-w-2,right=x+w+2,top=y-h-2,bottom=y+2
  for(const [a,b,c,d,n] of z.roads){
    if(left<=Math.max(a,c)+n/2&&right>=Math.min(a,c)-n/2&&
       top<=Math.max(b,d)+n/2&&bottom>=Math.min(b,d)-n/2)return true
  }
  const [u,v,rx,ry]=z.plaza
  const dx=Math.max(left-u,0,u-right),dy=Math.max(top-v,0,v-bottom)
  return (dx/rx)**2+(dy/ry)**2<=1
}

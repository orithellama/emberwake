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
  if(kind==='garden')return [22,24]
  if(kind==='flowers')return [18,12]
  if(!['tree','rock','ore','bush','shroom','log','stump','cactus','flower'].includes(kind))return
  const [width,height]=spriteSize(kind,o.v)
  return [Math.ceil(width/2)+(kind==='tree'?4:1),height]
}

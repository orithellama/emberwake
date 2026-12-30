// Ordered, per-connection deltas. Only campaign movement can use the
// abbreviated form. A new/returning player always needs a full record.
export function appendMotion(changes,prior,player){
  const a=prior.pos,b=player.pos
  if(!a||!b||prior.friend!==player.friend||prior.name!==player.name||
    a.r!==b.r||a.i!==b.i||a.j!==b.j||a.inside!==b.inside||a.frontier!==b.frontier||
    a.style!==b.style||a.skullUntil!==b.skullUntil)return false
  if(a.x!==b.x||a.y!==b.y||a.dir!==b.dir||!!a.walking!==!!b.walking||!!a.swing!==!!b.swing){
    const flags=(b.walking?1:0)|(b.swing?2:0)
    changes.push([player.id,b.x,b.y,b.dir,flags])
  }
  return true
}

export function applyRoster(view,result){
  for(const id of result.gone)view.delete(id)
  for(const p of result.updates)view.set(p.id,p)
  if(result.motion)for(const [id,x,y,dir,flags] of result.motion){
    const player=view.get(id)
    if(player)Object.assign(player.pos,{x,y,dir,walking:!!(flags&1),swing:!!(flags&2)})
  }
  return [...view.values()]
}

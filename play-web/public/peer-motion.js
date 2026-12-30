// Only the renderer sees interpolated positions. Authoritative coordinates
// stay on the peer, and neither peers nor their movement enter the save.
export function peerPosition(pilot,now){
  const move=pilot.move
  if(!move||now>=move.end)return pilot
  const remaining=Math.min(1,(move.end-now)/move.ms)
  return {x:pilot.x+move.dx*remaining,y:pilot.y+move.dy*remaining}
}

export function updatePeers(game,players,now=performance.now()){
  const updated=new Map()
  for(const {id,name,friend,pos} of players){
    if(!pos||pos.frontier!==game.s.frontier)continue
    const prev=game.peers?.get(id)
    const pilot={...pos,name,friend,at:now}
    updated.set(id,pilot)
    // Do not animate through doors, standard blinks or a connection stall.
    if(!prev||prev.frontier!==pos.frontier||prev.r!==pos.r||prev.inside!==pos.inside||
      prev.i!==pos.i||prev.j!==pos.j||now-prev.at>=500||
      Math.hypot(prev.x-pos.x,prev.y-pos.y)>=64)continue
    if(pos.swing&&prev.swing)pilot.swingAt=prev.swingAt??prev.at
    if(prev.x===pos.x&&prev.y===pos.y){
      // Roster deltas repeat unchanged targets. Keep the original deadline.
      if(prev.move?.end>now)pilot.move=prev.move
      continue
    }
    // Retarget from the visible point when the next packet arrives early.
    // Never extrapolate or spend longer than an idle poll catching up.
    const from=peerPosition(prev,now)
    const ms=Math.max(50,Math.min(180,now-prev.at))
    pilot.move={dx:from.x-pos.x,dy:from.y-pos.y,end:now+ms,ms}
  }
  game.peers=updated
}

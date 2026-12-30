// All distances are logical HUD pixels, after rotation and scaling. Each axis
// can lock independently, e.g. center on the screen and match a row's top.
export function alignHud(box,bounds,peers,radius){
  function axis(start,size,cross,depth){
    const pos=box[start],length=box[size],extent=bounds[size]
    let best,nearest=Infinity,left=-Infinity,right=Infinity
    const anchors=new Set()
    function consider(at,line,priority=0,gaps){
      const distance=Math.abs(at-pos)
      if(at<4||at+length>extent-4||distance>radius)return
      // A common row or column should beat a nearly coincident center
      // on one widget. Keep all targets within the same snap radius.
      if(anchors.has(line))priority=Math.max(priority,2.5)
      anchors.add(line)
      const score=distance-priority
      if(score>=nearest){
        if(gaps&&best.at===at)best.gaps=gaps
        return
      }
      nearest=score
      best={at,line,gaps}
    }
    consider((extent-length)/2,extent/2,3)
    for(const peer of peers){
      const a=peer[start],b=a+peer[size]
      consider(a,a)
      consider(b-length,b)
      consider((a+b-length)/2,(a+b)/2)
      // Only offer equal spacing between the nearest controls in this
      // row/column. A remote minimap should not pull on a bottom row.
      const overlap=Math.min(box[cross]+box[depth],peer[cross]+peer[depth])-Math.max(box[cross],peer[cross])
      if(overlap<Math.min(box[depth],peer[depth])*.5)continue
      if(b<=pos)left=Math.max(left,b)
      if(a>=pos+length)right=Math.min(right,a)
    }
    const gap=(right-left-length)/2
    if(Number.isFinite(gap)&&gap>=4)consider(left+gap,(left+right)/2,2,{left,right,gap})
    return best
  }
  return {x:axis('x','w','y','h'),y:axis('y','h','x','w')}
}

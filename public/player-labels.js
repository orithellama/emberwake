const height=18, gap=4

// Keep the tip over its pilot. Slide the plate sideways before stacking
// above nearby labels. At the top edge the pointer can face upward.
function place(p,w,width,top,bottom,occupied){
  const x=Math.round(p.x)
  const above=Math.floor(p.head)-height-gap
  const candidates=[x-Math.floor(w/2),x-w+6,x-5]
  for(const below of [false,true]){
    const start=below?Math.max(top,Math.ceil(p.y)+gap):above
    let best
    for(const offset of candidates){
      const left=Math.max(2,Math.min(width-w-2,offset)),right=left+w
      const nearby=occupied.filter(b=>left<b.right+2&&right>b.left-2)
      nearby.sort(below?(a,b)=>a.top-b.top:(a,b)=>b.bottom-a.bottom)
      let y=start
      for(const b of nearby){
        if(y<b.bottom+gap&&y+height+gap>b.top)y=below?Math.ceil(b.bottom)+gap:Math.floor(b.top)-height-gap
      }
      if(y<top||y+height>bottom-2)continue
      if(!best||Math.abs(y-start)<Math.abs(best.top-start))best={left,right,top:y,bottom:y+height,below}
      if(y===start)break
    }
    if(best)return best
  }
}

// Coordinates are canvas pixels. The head includes any health bar above
// the sprite. An unnamed entry reserves space for the local courier.
export function paintPlayerLabels(g,pilots,top=2,signs=[]){
  const {width,height:bottom}=g.canvas
  const occupied=pilots.map(p=>({left:p.x-16,right:p.x+16,top:p.head,bottom:p.y}))
  occupied.push(...signs)
  const labels=[]
  g.save()
  g.imageSmoothingEnabled=false
  g.font='16px Jersey, monospace'
  g.textAlign='left'
  g.textBaseline='middle'
  for(const p of pilots){
    if(!p.name)continue
    const padding=p.skull?35:19
    const w=Math.min(width-4,Math.ceil(g.measureText(p.name).width)+padding)
    const box=place(p,w,width,top,bottom,occupied)
    if(!box)continue
    const {left,right,top:y,below}=box
    occupied.push(box)
    labels.push({...box,id:p.id,name:p.name})

    const accent=p.me?'#ffda69':p.hostile?'#ff948a':p.friend?'#77ffbd':'#80e6ff'
    g.fillStyle='#19152df5'
    g.fillRect(left+1,y,w-2,height)
    g.fillRect(left,y+1,w,height-2)
    // Pixel portrait and pointer distinguish real pilots from NPC labels.
    g.fillStyle=accent
    g.fillRect(left+6,y+4,4,4)
    g.fillRect(left+5,y+9,6,1)
    g.fillRect(left+4,y+10,8,3)
    const tip=Math.max(left+5,Math.min(right-6,Math.round(p.x)))
    g.fillRect(left+2,below?y:y+height-1,w-4,1)
    for(let i=0;i<3;i++)g.fillRect(tip-2+i,below?y-1-i:y+height+i,5-i*2,1)
    g.fillStyle=p.me||p.hostile?accent:'#f2fffc'
    g.fillText(p.name,left+15,y+9,w-padding)
    if(p.skull)g.drawImage(p.skull,right-18,y+1,16,16)
  }
  g.restore()
  return labels
}

export function playerAt(labels,x,y){
  return labels?.find(b=>x>=b.left&&x<b.right&&y>=b.top&&y<b.bottom)
}

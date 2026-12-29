const cache=new Map()
// A small copper or silver crest remains legible in every climate.
export function seamSprite(base,key){
  if(cache.has(key))return cache.get(key)
  const c=document.createElement('canvas')
  c.width=base.width;c.height=base.height
  const g=c.getContext('2d')
  g.drawImage(base,0,0)
  const colors=key==='iron'?['#202236','#606a90','#889db9','#b4dce6','#f0ffff']:['#421937','#904037','#dc6a43','#ffae57','#fff2be']
  const art=['...000....','..04120...','.0431220..','043312220.','043312220.','011111110.','.0000000..']
  const x=(c.width>>1)-10,y=c.height-15
  for(const [dx,dy] of [[5,-5],[0,0],[10,1]])art.forEach((row,j)=>[...row].forEach((k,i)=>{
    if(k!=='.'){g.fillStyle=colors[+k];g.fillRect(x+dx+i,y+dy+j,1,1)}
  }))
  cache.set(key,c)
  return c
}

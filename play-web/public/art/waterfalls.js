// Source coordinates of the falls on the floating islands. Keep separate
// channels under the arches, with the pier and parapet in front of the water.
const falls=[
  // left, lip, width, foot, descent time, spray height
  [609,441,16,570,1.18,13],
  [720,493,22,628,1.08,16],
  [594,614,6,689,1.22,0],
  [721,645,10,700,.51,0],
  [735,644,7,698,.49,8],
  [607,780,8,836,1.05,5],
  [636,779,6,821,.94,0]
]

function cascade(g,[x,y,w,end,period,spray]){
  const tall=w>10,underBridge=period<.6,h=end-y
  const blue=g.createLinearGradient(x,0,x+w,0)
  blue.addColorStop(0,'#73c8ec')
  blue.addColorStop(.24,'#3e9ed1')
  blue.addColorStop(.43,'#9ce5fa')
  blue.addColorStop(.62,'#50b1dc')
  blue.addColorStop(.87,'#9eefff')
  blue.addColorStop(1,'#dbffff')
  const foam=g.createLinearGradient(0,y,0,end)
  foam.addColorStop(0,'#edffff')
  foam.addColorStop(.1,'#b4f7ff00')
  foam.addColorStop(.83,'#bbf6ff00')
  foam.addColorStop(1,'#efffff')
  // A highlight stretches as it accelerates away from the lip.
  const travel=u=>Math.round(h*u*(underBridge?1:.46+.54*u))
  return t=>{
    g.globalAlpha=tall?.51:.32
    g.fillStyle=blue
    g.fillRect(x,y,w,h)
    g.fillStyle=foam
    g.fillRect(x,y,w,h)
    g.globalAlpha=tall?.85:.6
    for(let i=0;i<w+2;i++){
      const u=(t/period*(.93+i%4*.042)+i*.618+x*.237)%1
      const head=travel(u),tail=travel(Math.max(0,u-.045-i%4*.032))
      const left=x+Math.floor((i*.381+i*i*.137)%1*(w-1))
      const bright=i%3===1
      g.fillStyle=bright?'#bbf5ff':i%3===2?'#408dc4':'#83def6'
      g.fillRect(left,y+tail,bright?2:1,head-tail)
      if(bright){
        g.fillStyle='#f3ffff'
        g.fillRect(left,y+head-1,2,2)
      }
    }
    if(!spray)return
    // Froth along the ledge, droplets thrown up from the pool.
    g.fillStyle='#e5ffff'
    for(let i=0;i<w;i+=3){
      const swell=Math.round(2*Math.sin(5*t+i*.8)+Math.sin(8*t-i*1.2))
      const size=Math.min(w-i,3)
      if(tall)g.fillRect(x+i,y-2,size,5+swell)
      g.fillRect(x+i,end-4+swell,size,5-swell)
    }
    for(let i=0;i<16;i++){
      const u=(t*(1.02+i%5*.16)+i*.382+x)%1
      const side=i%2?1:-1,reach=spray*(.22+(i*13%17)/22)
      const dx=side*(w*.32+reach*u*.9),dy=4*reach*u*(u-1)
      g.globalAlpha=.85*(1-u*u)
      g.fillStyle=i%3?'#f1ffff':'#93e6fc'
      g.fillRect(Math.round(x+w/2+dx),Math.round(end-2+dy),1+i%2,2+i%2)
    }
  }
}

export function waterfalls(surface){
  const g=surface('titleWater',580,432,182,412)
  g.translate(-580,-432)
  const draw=falls.map(spec=>cascade(g,spec))
  return t=>{
    g.clearRect(580,432,182,412)
    for(const stream of draw)stream(t)
  }
}

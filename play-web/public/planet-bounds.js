import {cityIsland} from './island-towns.js'
import {lairSites} from './lair-sites.js'

// World pixels, centred on the landing. Atlas, terrain and movement share
// this chart. Keep it independent of the renderer and the streaming cache.
import {W,H,hash,relayLot} from './world-grid.js'
const {abs,cos,sin,floor,round,min,max,hypot}=Math
const charts=new Map()
const names=['Kestrel','Cormorant','Sparrow','Heron','Osprey','Tern','Petrel','Swallow','Curlew','Ibis','Plover','Gannet']
const shoals=['Orchard','Cinder','Glacier','Eclipse','Pearl','Frost','Brass','Basalt','Crystal','Verdant','Monsoon','Vapour','Granite','Twilight','Sulfur','Copper','Ghost','Lion','Midnight','Neon']
const endings=[' Isle',' Cay',' Key',' Rock',' Atoll',' Haven']

export function planetBounds(seed,r,frontier){
  const index=Number.isInteger(frontier)?4+frontier:r
  const key=seed*128+index*4+r
  if(charts.has(key))return charts.get(key)
  let n=(seed^Math.imul(index+1,0x45d9f3b))>>>0
  const roll=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)
  // Multiples of 2 * lcm(W,H) leave two half-cells at the chart edges.
  const size=12320*(index===0?7:index<4?7+floor(roll()*2):6+floor(roll()*3)),half=size/2
  const phase=roll()*Math.PI*2,bend=roll()*Math.PI*2
  const point=(i,j,name,rx,ry)=>({i,j,x:i*W,y:j*H,name,rx,ry})
  const gullwake=index===0?point(0,round(.78*half/H),'Gullwake Isle',288,181):null
  const islands=[]
  for(let k=0;k<12;k++){
    const a=(k+.5+(roll()-.5)*.42)*Math.PI/6
    const radius=half*(.79+roll()*.07)
    const i=round(cos(a)*radius/W),j=round(sin(a)*radius/H)
    const name=(index?shoals[index]+' '+names[(k+index)%12]:names[k])+endings[(k+index)%6]
    const city=cityIsland(index,k)
    const island=point(i,j,name,880+roll()*1520,740+roll()*1260)
    if(city){
      island.rx=max(1780,island.rx)
      island.ry=max(1560,island.ry)
      Object.assign(island,city,{name:index?shoals[index]+' '+city.name:city.name})
    }
    islands.push(island)
  }
  const outcrops=index<4&&Number.isInteger(seed)&&Number.isInteger(r)&&r>=0&&r<4?
    lairSites(seed,r).map(p=>({x:p.i*W,y:p.j*H})):[]
  // Preserve the public charter lots from the original harbour directory.
  // A settlement cut off by the new sea becomes a small inhabited island.
  for(let i=-64;i<=64;i++)for(let j=-64;j<=64;j++){
    if(i*i+j*j>4096||!relayLot(hash(seed,r,i,j,166))||(hash(seed,r,i,j,30)&3)!==1)continue
    const x=i*W,y=j*H,d=x*x+y*y
    if(d<(half*.38)**2||d>(half*.9)**2)continue
    if(gullwake&&abs(x)<2000&&abs(y-gullwake.y)<2000)continue
    outcrops.push({x,y,relay:true})
  }
  const chart={outcrops,size,half,minI:-half/W,maxI:half/W,minJ:-half/H,maxJ:half/H,phase,bend,gullwake,islands}
  if(charts.size>=128)charts.clear()
  charts.set(key,chart)
  return chart
}
export function islandTown(seed,r,frontier,i,j){
  if(abs(i)<33&&abs(j)<40)return
  return planetBounds(seed,r,frontier).islands.find(p=>p.folk&&p.i===i&&p.j===j)
}
export function isGullwake(seed,r,frontier,i,j){
  if(r!==0||Number.isInteger(frontier))return false
  const g=planetBounds(seed,r,frontier).gullwake
  return abs(i-g.i)<=1&&abs(j-g.j)<=1
}
export function insidePlanet(seed,r,frontier,x,y){
  const {half}=planetBounds(seed,r,frontier)
  return x>=-half&&x<half&&y>=-half&&y<half&&!isGullwake(seed,r,frontier,floor(x/W+.5),floor(y/H+.5))
}
// Signed distance to the large-scale coast. Leave the established central
// country, its valleys, river crossings and every story site untouched.
export function coastDistance(chart,x,y){
  const {half,phase:a,bend:b,gullwake}=chart
  if(max(abs(x),abs(y))>=half)return -4000
  const d=Math.sqrt(x*x+y*y)
  if(d<half*.38)return 4000
  const theta=Math.atan2(y,x)
  let coast=half*(.55+.064*sin(3*theta+a)+.043*cos(5*theta+b)+.033*sin(8*theta-a)
    +.015*cos(15*theta+b)) - d
  for(const p of chart.outcrops){
    if(abs(x-p.x)<3200&&abs(y-p.y)<3200)coast=max(coast,1180-hypot(x-p.x,y-p.y))
  }
  if(d>half*.68){
    if(gullwake&&abs(x)<900&&abs(y-gullwake.y)<700){
      const u=abs(x)-217,v=abs(y-gullwake.y)-110
      return 71-min(max(u,v),0)-hypot(max(u,0),max(v,0))
    }
    for(const p of chart.islands){
      const dx=x-p.x,dy=y-p.y
      if(abs(dx)>3800||abs(dy)>3500)continue
      const u=dx/p.rx,v=dy/p.ry
      coast=max(coast,(1-Math.sqrt(u*u+v*v))*min(p.rx,p.ry)+120*sin(dy/270+a)+95*cos(dx/323+b))
    }
  }
  if(coast>1400||coast< -1400)return coast
  return coast+103*sin(y/194+a)*cos(x/302+b)+47*sin((x+y)/91+b)+20*cos((x-2*y)/63+a)
}
export function surfaceKind(seed,r,frontier,x,y){
  const gap=coastDistance(planetBounds(seed,r,frontier),x,y)
  return gap< -48?'deep-sea':gap<0?'sea':gap<=48?'sand':'land'
}
export function coastAt(z){
  return coastDistance(planetBounds(z.worldSeed,z.r,z.frontier),z.i*W,z.j*H)
}
export function shoreZone(z){
  if(!z?.continent||z.inside||!Number.isInteger(z.worldSeed))return false
  if(z.encounterSite?.kind==='island')return true
  return abs(coastAt(z))<370&&!isGullwake(z.worldSeed,z.r,z.frontier,z.i,z.j)
}

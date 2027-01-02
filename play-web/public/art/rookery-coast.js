// A single, repeatable ground painting for Gullwake. The path is measured
// from the lesson spots, including the two bends through the village.
const {abs,round,floor,min,max,sin,hypot}=Math
const colors=s=>s.split(' ').map(hex=>'#'+hex)
const shoals=colors('135589 146999 167fa9 1699b3 1db2be 48ccbf 84e0c5 b7f3d5 efffea')
const turf=colors('346451 498354 5b9c57 76b95d 8bc760 a2d366 bde277 e3ee90')
const sand=colors('bf7853 dc945e edb46f f7ca80 fadd94 fde7a2 fff3bf')
const path=colors('aa674a c98952 e9a762 f0b96e f5c779 f8d28a ffe3a0')
const timber=colors('372039 623047 8a4d49 b3694a d89353 f6b666 ffde91')
export function random(seed){
  return n=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return floor(seed*n/4294967296)
  }
}
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
function box(g,x,y,w,h,c){
  g.fillStyle=c
  g.fillRect(x,y,w,h)
}
export function oval(g,x,y,w,h,c){
  g.fillStyle=c
  for(let j=-h;j<=h;j++){
    const dx=floor((w+.5)*Math.sqrt(1-(j/(h+.5))**2))
    g.fillRect(x-dx,y+j,2*dx+1,1)
  }
}

// Half-tones stay in broad connected patches, with fine irregularities at
// the water's edge and larger sweeps of colour farther out at sea.
function noiseField(roll){
  const cells=Float32Array.from({length:65536},()=>roll(1024)/1024-.5)
  return (x,y)=>{
    const i=floor(x),j=floor(y),u=x-i,v=y-j
    const k=(i+256*j)&65535
    return (1-v)*((1-u)*cells[k]+u*cells[(k+1)&65535])+
      v*((1-u)*cells[(k+256)&65535]+u*cells[(k+257)&65535])
  }
}
function shore(x,y){
  const u=abs(x-320)-217,v=abs(y-208)-110
  return 71-min(max(u,v),0)-hypot(max(u,0),max(v,0))
}
function roads(spots){
  const width=640,height=416,distance=new Float32Array(width*height).fill(100)
  function patch(x,y,rx,ry){
    for(let j=max(0,y-ry-6);j<=min(height-1,y+ry+6);j++){
      for(let i=max(0,x-rx-6);i<=min(width-1,x+rx+6);i++){
        const k=j*width+i
        distance[k]=min(distance[k],(Math.sqrt(((i-x)/rx)**2+((j-y)/ry)**2)-1)*ry)
      }
    }
  }
  let a={x:45,y:334}
  for(const [index,b] of spots.entries()){
    const vertical=a.x===b.x,n=round(hypot(a.x-b.x,a.y-b.y)/6)
    for(let i=0;i<n;i++){
      const t=i/n
      const bend=sin(t*Math.PI)*sin(index*2+t*3)*8
      const u=round(a.x+t*(b.x-a.x)+(vertical?bend:0))
      const v=round(a.y+t*(b.y-a.y)+(vertical?0:bend))
      patch(u,v,14,11)
    }
    patch(b.x,b.y-7,24,20)
    a=b
  }
  return distance
}

function jetty(g,x,y,n,rand){
  const b=(x,y,w,h,i)=>box(g,x,y,w,h,timber[i])
  box(g,x-4,y+6,n+12,35,'#18274655')
  b(x-1,y-1,n+2,32,0);b(x,y,n,30,1);b(x,y+27,n,1,3)
  for(let i=0;i<n;i+=6){
    const u=x+i,v=y-rand(2)
    b(u,v,5,27,2);b(u,v,5,25,3+rand(2));b(u,v,1,24,5)
    b(u,v,5,2,5);b(u+1,v,3,1,6)
    for(let j=0;j<4;j++)b(u+1+rand(4),v+rand(19),1,3+rand(5),rand(2)?3:5)
    for(let k of [4,21])b(u+2,v+k,1,1,1)
  }
  for(let u=x+4;u<x+n;u+=30)for(const v of [y+2,y+27]){
    b(u-4,v-10,9,14,0);b(u-3,v-10,7,13,2);b(u-2,v-9,2,10,4)
    b(u-4,v-6,9,3,1);b(u-4,v-6,8,1,5)
    oval(g,u,v-10,4,2,timber[0]);oval(g,u,v-10,3,1,timber[5]);b(u-1,v-10,3,1,3)
  }
}
function pool(g,rand){
  for(let i=0;i<8;i++)oval(g,364,269,39-i,22-i,
    ['#447953','#75a25c','#d59c62','#ffdf93','#fff0ac','#8ee0bf','#42c1b7','#178fa7'][i])
  oval(g,361,267,23,11,'#137c99')
  for(let j=0;j<9;j++)box(g,345+rand(30),260+rand(14),3+rand(9),1,'#44c9c8')
  for(const [x,y] of [[350,264],[343,268],[377,277],[369,278]]){
    oval(g,x,y,4,2,'#235e59');oval(g,x,y-1,4,2,'#80ca65')
    box(g,x-1,y-1,4,1,'#bfe786')
    if(x%2===0){
      box(g,x-2,y-3,5,2,'#ff7985');box(g,x-1,y-4,3,2,'#ffdbb8')
    }
  }
}
export function coastline(spots){
  const rand=random(12738),noise=noiseField(rand),road=roads(spots)
  const sea=canvas(256,256),ground=canvas(704,480),ripples=[]
  box(sea,0,0,256,256,'#11477c')
  for(let i=0;i<2300;i++){
    const x=rand(256),y=rand(256),length=3+rand(23)
    box(sea,x,y,length,1+rand(3),['#125186','#144c83','#103e74','#0e4279','#125489'][rand(5)])
    if(!rand(9))box(sea,x+rand(5),y,2+rand(6),1,'#1d6795')
  }
  ground.translate(32,32)
  const pixel=(x,y,c,w=1)=>box(ground,x,y,w,1,c)
  for(let y=-32;y<448;y++){
    let start=-32,last
    for(let x=-32;x<=672;x++){
      const low=noise(x/27,y/24),mid=noise(x/10,y/9),fine=noise(x/3,y/3)
      const d=shore(x,y)+low*24+mid*9+fine*4
      let c
      if(d<1){
        const depth=d+noise(x/17,y/4)*10
        c=d>-.5?shoals[8]:d>-2?shoals[7]:d>-5?shoals[6]:
          depth>-9?shoals[5]:depth>-14?shoals[4]:depth>-21?shoals[3]:
          depth>-28?shoals[2]:depth>-36?shoals[1]:depth>-46?shoals[0]:undefined
        if(!rand(110)&&d<0)ripples.push({x,y,crest:d>-15,phase:rand(64)})
      }else{
        const edge=d-21+noise(x/12,y/14)*12+rand(3)
        const track=road[y*640+x]+mid*5+fine*3+rand(2)
        const grain=noise(x/7,y/4)*.6+low+.35*mid+.16*fine+.04*rand(3)
        if(d<5)c=sand[d>3?3:2]
        else if(edge<0)c=sand[grain<-.12?3:grain>.32?5:4]
        else if(track<0)c=path[track>-1.4?1:track>-3?2:grain<-.19?3:grain>.31?5:4]
        else if(edge<3)c=turf[edge<1?0:1]
        else c=turf[track<2?2:grain<-.29?2:grain<-.04?3:grain<.26?4:5]
      }
      if(c!==last||x===672){
        if(last)pixel(start,y,last,x-start)
        last=c;start=x
      }
    }
  }
  // Handfuls of meadow flowers, clumps of grass and worn stepping stones.
  for(let i=0;i<4450;i++){
    const x=rand(640),y=rand(416),d=shore(x,y),k=road[y*640+x]
    if(d<11)continue
    if(d<26||k<1){
      const paint=d<26?sand:path
      if(!rand(3)){
        pixel(x,y,paint[2],3+rand(3))
        pixel(x+1,y-1,paint[6],1+rand(3))
      }else pixel(x,y,paint[rand(2)?3:5],1+rand(3))
      continue
    }
    const flower=!rand(15),petal=['#ff7059','#fff8ce','#ffd245','#daa3ff'][rand(4)]
    for(let j=0;j<3;j++){
      const u=x+rand(8),v=y+rand(4)
      pixel(u,v,turf[1+rand(3)],2);pixel(u+1,v-1,turf[6])
      if(flower){
        pixel(u,v-1,'#a75e44',2);pixel(u,v-2,petal,2);pixel(u,v-3,'#fff7ab')
      }
    }
  }
  pool(ground,rand)
  jetty(ground,-20,319,78,rand);jetty(ground,576,71,90,rand)
  return {ground:ground.canvas,sea:sea.canvas,ripples}
}

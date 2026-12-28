// Everything here is projected onto the existing water mask. World anchors
// and the play clock keep the same wave under a bridge as the camera pans.
import {W,H} from '../world.js'
import {waterStart} from './continents.js'

const {floor,round,sin,cos,abs,min,max,PI}=Math
const wet=code=>(code&248)===waterStart
const light=['#cefff5','#ffdc9d','#e3ffff','#a8dfff']
const shade=['#0c4562','#4d2159','#17498a','#232257']
const scale=['#ffba65','#ffa652','#fffbd6','#71ffe5']
const pads=[
  ['#16444e','#1d816c','#62bb72','#cbf397','#ff7895'],
  ['#542156','#a04460','#f48956','#ffe299','#ff6856'],
  ['#285081','#368baf','#82dcdc','#e9ffe9','#ea7aff'],
  ['#201751','#4359b4','#826bf9','#80f4ef','#58e7fb']
]

// A single periodic light field is refracted twice at different speeds. The
// bright seams sit where two neighbouring wave lenses meet. Only calculate
// these distances when drawing water for the first time, never per frame.
let field
function caustics(){
  if(field)return field
  const c=document.createElement('canvas')
  c.width=W+192;c.height=96
  const g=c.getContext('2d'),image=g.createImageData(c.width,c.height)
  const spots=[]
  for(let n=0;n<120;n++)spots.push([.49+.35*sin(n*731),.5+.37*sin(312+n*311)])
  for(let y=0;y<96;y++)for(let x=0;x<192;x++){
    const a=x*PI/96,b=y*PI/48
    const u=x/16+.29*sin(a+3*b)+.12*sin(4*a-5*b)
    const v=y/9.6+.36*cos(2*a-b)+.17*sin(6*a+5*b)
    let first=8,second=8
    for(let i=floor(u)-1;i<=floor(u)+1;i++)for(let j=floor(v)-1;j<=floor(v)+1;j++){
      const spot=spots[(j+10)%10*12+(i+12)%12]
      const d=(u-i-spot[0])**2+(v-j-spot[1])**2
      if(d<first){second=first;first=d}
      else if(d<second)second=d
    }
    const delta=second-first
    const lit=delta<.17
    const density=.64+.28*cos(2*a+3*b)+.08*sin(7*a+b)
    for(let i=x;i<c.width;i+=192){
      const offset=(y*c.width+i)*4
      image.data[offset]=lit?114:3
      image.data[offset+1]=lit?255:40
      image.data[offset+2]=lit?238:95
      image.data[offset+3]=lit?(delta<.065?195:71)*density:82*min(1,delta)*density
    }
  }
  g.putImageData(image,0,0)
  return field=c
}

// Save short runs of equal depth only at the waterline. Inner runs can
// extend the full width of the tile. Neither mask depends on the camera.
function bank(data,row,y){
  const lip=[],shelf=[]
  for(let i=0;i<row.length;i+=2){
    for(let x=row[i];x<row[i+1];){
      const tone=data.ink[y*W+x]&7
      const start=x++
      while(x<row[i+1]&&(data.ink[y*W+x]&7)===tone)x++
      if(tone>=2){
        if(shelf.at(-1)===start)shelf[shelf.length-1]=x
        else shelf.push(start,x)
      }
      if(tone>=4&&tone<=6)for(let j=start;j<x;j+=9)lip.push(j,min(9,x-j),tone)
    }
  }
  return {lip,shelf}
}

function refract(g,v,data,l,b,spans){
  const {t,cx,cy,q,w,h}=v
  const beam=caustics(),wx=cx+l
  const sun=v.night?.12:v.kind==='clear'||v.kind==='wind'?.20:.16
  for(let j=max(0,-b);j<min(h-b,H);j++){
    const row=spans(data,j)
    if(!row.length)continue
    const {shelf}=data.sites.edge[j]??=bank(data,row,j)
    const y=b+j,wy=y+cy
    const drift=round(t*5+1.6*sin(wy*.22+t*1.8))
    const sourceY=((wy-round(t*1.6))%96+96)%96
    g.globalAlpha=sun
    for(let i=0;i<row.length;i+=2){
      const start=max(-l,row[i]),length=min(w-l,row[i+1])-start
      if(length<1)continue
      const u=wx+start
      g.drawImage(beam,((u-drift)%192+192)%192,sourceY,length,1,l+start,y,length,1)
    }
    if(q<3)continue
    const shift=round(t*2.3+sin(wy*.32-t*2.1))
    // The second pattern reaches the bottom only in the shallows.
    g.globalAlpha=sun*.92
    for(let i=0;i<shelf.length;i+=2){
      const start=max(-l,shelf[i]),end=min(w-l,shelf[i+1])
      if(end<=start)continue
      g.drawImage(beam,((wx+start+shift)%192+192)%192,95-sourceY,end-start,1,l+start,y,end-start,1)
    }
  }
}

// Water advances at 18 Hz. Keep a single viewport-sized light layer so
// faster displays can reuse the exact scanlines between those ticks. The
// margin lets the camera pan without sliding the light off the riverbed.
export function waterLight(g,v,tiles,spans,cache){
  if(v.q===1||!tiles.some(a=>a.data.waves.length))return
  if(!cache){
    for(const {data,l,b} of tiles)if(data.waves.length)refract(g,v,data,l,b,spans)
    return
  }
  const {w,h,cx,cy,t,q,night,kind}=v
  const pad=12
  const surface=cache.surface??=Object.assign(document.createElement('canvas'),{
    width:w+2*pad,height:h+2*pad
  }).getContext('2d')
  if(cache.t!==t||cache.q!==q||cache.night!==night||cache.kind!==kind||
    abs(cx-cache.cx)>pad||abs(cy-cache.cy)>pad||
    tiles.length!==cache.tiles.length||tiles.some((a,i)=>a.data!==cache.tiles[i])){
    surface.clearRect(0,0,w+2*pad,h+2*pad)
    const area={w:w+2*pad,h:h+2*pad,cx:cx-pad,cy:cy-pad,t,q,night,kind}
    for(const {data,l,b} of tiles)if(data.waves.length)refract(surface,area,data,l+pad,b+pad,spans)
    Object.assign(cache,{t,q,cx,cy,night,kind,tiles:tiles.map(a=>a.data)})
  }
  g.globalAlpha=1
  g.drawImage(surface.canvas,cache.cx-cx-pad,cache.cy-cy-pad)
}

// Leave room for the complete excursion, including the fish's tail, the
// moving leaf tips and their shadows. Reuse these sites at every detail level.
export function waterSites({waves,ink}){
  const fish=[],flowers=[]
  function clear(x,y,a,d){
    if(x<a||y<d||x+a>=W||y+d>=H)return false
    for(let j=y-d;j<=y+d;j++)for(let i=x-a;i<=x+a;i++)if(!wet(ink[j*W+i]))return false
    return true
  }
  for(const p of waves){
    const {x,y,kind,n,tone}=p
    if(kind==='stream')continue
    if((kind==='lake'||kind==='river'&&tone>=2&&n%13===1)&&
      !flowers.some(a=>abs(x-a.x)<81&&abs(y-a.y)<49)&&clear(x,y,9,5)){
      const neighbours=[]
      for(const side of [-1,1]){
        const u=x+side*(9+(n>>4&3)),v=y+side*(n%9-4)
        if(clear(u,v,6,4))neighbours.push([u,v])
      }
      flowers.push({...p,neighbours})
    }
    if((kind==='lake'||tone<3&&n%5===2)&&
      !fish.some(a=>abs(x-a.x)<85&&abs(y-a.y)<48)&&clear(x,y,22,11))fish.push(p)
  }
  return {fish,flowers,edge:[]}
}

// A shoal turns along a small elliptical patrol. A flick of the tail leads
// each turn. The fish dip into shadow when a player wades over their pool.
function shoal(g,v,p,x,y){
  const {t,s,q,heroX,heroY}=v
  const dist=Math.hypot(heroX-x,heroY-y)
  const depth=min(1,dist/32)
  const count=q===1?1:p.n%3?2:3
  for(let n=0;n<count;n++){
    const f=t*(.74+(p.n&3)*.073)+p.phase-.38*n
    const dx=cos(f),d=dx<0?-1:1
    const u=x+round(12*sin(f)),a=y+round(3*cos(f)+4*(n-(count-1)/2))
    const tail=round(sin(9*t+f)*1.3)
    const body=round(2+2*abs(dx))-(n?1:0)
    const opacity=(.54+.17*sin(f*.6))*(.26+.74*depth)
    g.fillStyle='#092447'
    g.globalAlpha=opacity*.4
    g.fillRect(u-body+2,a+3,2*body+1,2)
    g.globalAlpha=opacity
    g.fillRect(u-body,a-1,body*2+1,3)
    g.fillRect(u-body+1,a-2,body*2-1,5)
    g.fillRect(u-d*(body+1)-1,a+tail,3,1)
    g.fillRect(u-d*(body+3),a+tail-1,1,3)
    g.fillRect(u-d*(body+4),a+tail-2,1,2)
    g.fillRect(u-d*(body+4),a+tail+1,1,2)
    g.globalAlpha=opacity*depth
    g.fillStyle=n?light[s.r]:scale[s.r]
    g.fillRect(u-body+1,a-1,body*2-1,2)
    g.fillRect(u-1,a-2,body,1)
    g.fillRect(u-d*(body+2),a+tail,1,1)
    g.fillStyle=light[s.r]
    g.fillRect(u-1,a-1,2,1)
    g.fillStyle='#091e38'
    g.fillRect(u+d*(body-1),a,1,1)
  }
}

export function waterBed(g,v,data,l,b){
  for(const p of data.sites.fish){
    const x=l+p.x,y=b+p.y
    if(x>=-22&&x<v.w+22&&y>=-11&&y<v.h+11)shoal(g,v,p,x,y)
  }
}

function lily(g,v,p,x,y){
  const [shadow,green,mid,rim,petal]=pads[v.s.r]
  const t=sin(p.phase+v.t*1.9)
  for(const [u,w] of p.neighbours){
    const a=x+u-p.x+round(sin(p.phase+u+v.t*1.7)),b=y+w-p.y
    g.globalAlpha=.84
    g.fillStyle=shadow
    g.fillRect(a-3,b-1,7,4)
    g.fillRect(a-4,b,9,2)
    g.fillStyle=green
    g.fillRect(a-3,b-1,7,2)
    g.fillStyle=mid
    g.fillRect(a-2,b-2,5,2)
    g.fillStyle=rim
    g.fillRect(a-2,b-2,3,1)
    g.fillStyle=light[v.s.r]
    g.fillRect(a+1,b+2,4,1)
  }
  x+=round(t)
  const d=p.n&1?1:-1
  g.globalAlpha=.48
  g.fillStyle=shadow
  g.fillRect(x-5,y+1,11,3)
  g.fillRect(x-3,y+4,7,1)
  g.globalAlpha=.96
  g.fillRect(x-5,y-1,11,3)
  g.fillRect(x-3,y-2,7,5)
  g.fillStyle=green
  g.fillRect(x-4,y-1,9,3)
  g.fillStyle=mid
  g.fillRect(x-3,y-2,6,3)
  g.fillRect(x-4,y-1,9,1)
  g.fillStyle=shadow
  g.fillRect(x+(d>0?2:-5),y,4,1)
  g.fillStyle=rim
  g.fillRect(x-2,y-2,5,1)
  g.fillRect(x-4,y-1,1,1)
  if(p.n%3){
    g.fillStyle=petal
    g.fillRect(x-2,y-3,5,2)
    g.fillRect(x-1,y-4,3,4)
    g.fillStyle='#ffeedc'
    g.fillRect(x,y-5,1,3)
    g.fillRect(x-2,y-3,1,1)
    g.fillRect(x+2,y-3,1,1)
    g.fillStyle='#ffcb5d'
    g.fillRect(x,y-2,1,1)
  }
  g.globalAlpha=.7
  g.fillStyle=light[v.s.r]
  g.fillRect(x-6,y+2,3,1)
  g.fillRect(x+4,y+2,2+round(t),1)
  g.fillRect(x-1,y+4,4,1)
}

// The crest sweeps up to the bank, then drains back. Sample only the outer
// depth bands. A horizontal edge breaks just as visibly as a vertical one.
function wash(g,v,data,l,b){
  const {w,h,cx,cy,t,s}=v
  g.fillStyle=light[s.r]
  for(let y=max(0,-b);y<min(h-b,H);y++){
    const lip=data.sites.edge[y]?.lip
    if(!lip)continue
    const wy=y+b+cy
    for(let i=0;i<lip.length;i+=3){
      const x=lip[i]+l
      if(x< -9||x>=w)continue
      const wx=x+cx
      const phase=sin(wx*.054+wy*.068-t*2.4+sin(wx*.023-wy*.04+t*.8))
      const glow=1-abs(lip[i+2]-5-phase*1.3)
      if(glow>0){
        g.globalAlpha=glow*(data.sea?.87:.58)
        g.fillRect(x,y+b,lip[i+1],1)
      }
    }
  }
}

function wake(g,v,data,l,b,streak){
  const {s,t,heroX,heroY,face,boat}=v
  const x=round(heroX-l),y=round(heroY-b)
  const r=boat?19:8
  // Gentle pressure ripples under a stationary hull, then paired bow
  // waves peeled off in the actual direction of travel on the move.
  const pulse=sin(t*3)
  g.globalAlpha=.42+.13*pulse
  g.fillStyle=shade[s.r]
  streak(g,data,l,b,x-r,y+2,r*2)
  g.fillStyle=light[s.r]
  g.globalAlpha=.82
  streak(g,data,l,b,x-round(r*.7),y+3,r)
  for(const side of [-1,1]){
    streak(g,data,l,b,x+side*r-2,y,4)
    streak(g,data,l,b,x+side*(r-1)-1,y+2,2)
    if(!face)continue
    const [dx,dy]=face
    for(let j=0;j<(boat?12:7);j++){
      const a=(t*12+j)%(boat?12:7)
      const across=side*(r+a*.72)
      const u=x-dx*a*2.7+dy*across
      const z=y-dy*a*2.7-dx*across*.5
      g.globalAlpha=.9*(1-a/(boat?12:7))
      streak(g,data,l,b,round(u)-1,round(z),3)
    }
  }
}

export function waterSurface(g,v,data,l,b,streak){
  if(v.q>1)wash(g,v,data,l,b)
  for(const p of data.sites.flowers){
    const x=l+p.x,y=b+p.y
    if(x>=-18&&x<v.w+18&&y>=-8&&y<v.h+8)lily(g,v,p,x,y)
  }
  if(v.wading)wake(g,v,data,l,b,streak)
  for(const wave of v.pressure||[]){
    const x=wave.x-l,y=wave.y-b,r=wave.radius
    if(x< -r||x>=W+r||y< -r||y>=H+r)continue
    // Clip both edges against actual wet runs, down to a single pixel of
    // shoreline. Bridge planks and islands never receive a painted crest.
    const n=round(12+r*.82)
    for(let j=0;j<n;j++){
      const angle=j*2*PI/n,u=x+round(cos(angle)*r),z=y+round(sin(angle)*r)
      g.globalAlpha=wave.power*.54
      g.fillStyle=shade[v.s.r];streak(g,data,l,b,u-1,z+1,4)
      g.globalAlpha=wave.power*.88
      g.fillStyle=light[v.s.r];streak(g,data,l,b,u-1,z,3)
    }
  }
}

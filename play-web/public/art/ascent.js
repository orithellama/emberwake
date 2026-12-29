import {engines,shipModels,vessel} from '../flight.js'
import {aerialTerrain,drawPlanet,surveySky} from './planet.js'
export {drawPlanet}

const {min,max,round,floor,sin,cos,PI}=Math
const clamp=x=>max(0,min(1,x))
const mix=(a,b,t)=>a+(b-a)*t
function ease(lo,hi,x){
  const t=clamp((x-lo)/(hi-lo))
  return t*t*(3-2*t)
}
const mists=[
  ['#4788af','#81c2dc','#c2edf0','#fff9df'],
  ['#893754','#d9695a','#f59859','#ffdb86'],
  ['#7966bc','#c896de','#f8cffa','#fff7f2'],
  ['#4f367e','#9150a0','#d082db','#ffd7fa'],
  ['#347990','#61bab1','#b0e8dc','#fff3c8'],
  ['#4462b5','#81b7eb','#cef0f8','#fffaff'],
  ['#a14945','#d67d51','#ffba78','#ffedb3'],
  ...surveySky,
]
const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height})
function disk(g,x,y,w,h,c){
  g.fillStyle=c
  for(let j=-h;j<=h;j++){
    const dx=round(w*Math.sqrt(1-j*j/(h*h)))
    g.fillRect(round(x)-dx,round(y)+j,2*dx+1,1)
  }
}
function cloud(rng,ramp){
  const art=canvas(114,44),g=art.getContext('2d')
  const puffs=Array.from({length:12},(_,i)=>{
    const x=i*8+12,h=4+round((.36+rng()*.64)*sin(i/11*PI)*15)
    return [x,32-round(h*.61),9+round(rng()*4),h]
  })
  for(let layer=0;layer<4;layer++)for(const [x,y,w,h] of puffs){
    const ry=max(1,h-round(h*layer*.2))
    disk(g,x-layer,y-h+ry,w-layer,ry,ramp[layer])
  }
  for(let j=0;j<16;j++){
    g.fillStyle=ramp[j%3+1]
    g.fillRect(floor(rng()*96),28+floor(rng()*16),round(4+rng()*16),1)
  }
  return art
}

let cache
function atmosphere(seed,r,w,h){
  const key=[seed,r,w,h].join('/')
  if(cache?.key===key)return cache
  let n=seed>>>0
  const rng=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  const ramp=mists[r]||mists[0],sky=canvas(w,h),g=sky.getContext('2d')
  g.fillStyle='#100e25';g.fillRect(0,0,w,h)
  // Star clusters set in two ragged, overlapping streams of nebula.
  for(let i=0;i<1250;i++){
    const u=rng(),v=.65-u*.44+.14*sin(u*6)+(rng()+rng()-1)*.5
    g.fillStyle=i%4?'#915acc0d':'#587ff019'
    g.fillRect(floor(u*w),floor(v*h),3+floor(rng()*36),1+floor(rng()*12))
  }
  const stars=[]
  for(let i=0;i<w*h/344;i++){
    const x=floor(rng()*w),y=floor(rng()*h)
    g.fillStyle=['#7963a4','#6896be','#fee4b5','#beb9ed','#8063a0'][i%5]
    g.fillRect(x,y,1,1)
    if(i%18===0)stars.push([x,y,rng()*6])
  }
  const banks=Array.from({length:4},()=>cloud(rng,ramp))
  const motes=Array.from({length:76},()=>[rng(),rng(),rng()])
  return cache={key,sky,ramp,stars,banks,motes,hulls:new Map()}
}
function space(g,art,a,r,seed,t,w,h){
  g.drawImage(art.sky,0,0)
  for(const [x,y,offset] of art.stars){
    const k=sin(t*1.8+offset)
    if(k<0)continue
    g.fillStyle='#a6d8ff88'
    g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3)
    g.fillStyle='#fff2d9';g.fillRect(x,y,1,1)
  }
  const orbit=ease(.64,1,a)
  const radius=mix(72*w/428,h*2.5,(1-ease(.46,.99,a))**2)
  const top=mix(-.45,.41,ease(.38,.64,a))*h
  const x=w*(.5-orbit*86/428),y=mix(top+radius,h/2,orbit)
  drawPlanet(g,x,y,radius,r,t,seed)
  if(a<.74){
    const grad=g.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,art.ramp[0]+'33')
    grad.addColorStop(clamp((y-radius)/h),art.ramp[2]+'eb')
    grad.addColorStop(1,art.ramp[1]+'8e')
    g.globalAlpha=1-ease(.47,.74,a)
    g.fillStyle=grad;g.fillRect(0,0,w,h)
    g.globalAlpha=1
  }
}
function surface(g,art,ground,a,r,seed,x,y,w,h){
  // Feather a live view into the larger atlas before the cloud deck closes.
  if(a<=.12){
    if(ground)g.drawImage(ground,0,0,w,h)
    return
  }
  const pull=ease(.12,.45,a),cover=1-ease(.36,.5,a)
  const plate=aerialTerrain(seed,r),size=max(w/plate.width,h/plate.height)*(2.3-pull)
  const pw=round(plate.width*size),ph=round(plate.height*size)
  g.globalAlpha=cover*(ground?1:ease(.12,.26,a))
  g.drawImage(plate,round((w-pw)*.52),round((h-ph)*(.6-pull*.38)),pw,ph)
  if(ground&&a<.4){
    const flat=art.flat??=canvas(w,h).getContext('2d')
    flat.drawImage(ground,0,0,w,h)
    const blur=.19*ease(.12,.25,a)
    if(blur>0){
      flat.globalCompositeOperation='destination-in'
      for(const [u,v] of [[w,0],[0,h]]){
        const fade=flat.createLinearGradient(0,0,u,v)
        fade.addColorStop(0,'transparent');fade.addColorStop(blur,'#fff')
        fade.addColorStop(1-blur,'#fff');fade.addColorStop(1,'transparent')
        flat.fillStyle=fade;flat.fillRect(0,0,w,h)
      }
      flat.globalCompositeOperation='source-over'
    }
    const z=1-pull*.93
    g.globalAlpha=1-ease(.215,.39,a)
    g.drawImage(flat.canvas,round(x*(1-z)),round(y*(1-z)+pull*h*.22),round(w*z),round(h*z))
  }
  g.globalAlpha=1
}
function clouds(g,art,a,t,w,h,front,quality){
  const opacity=ease(.14,.31,a)*(1-ease(.45,.68,a))
  if(!opacity)return
  if(!front){
    g.globalAlpha=opacity*(.2+.5*sin(ease(.21,.57,a)*PI))
    g.fillStyle=art.ramp[1];g.fillRect(0,0,w,h)
  }
  const base=max(w/428,h/238)
  for(let i=front?13:0;i<(front?19:13);i++){
    if(quality===1&&i%4===0)continue
    const [u,v,j]=art.motes[i]
    const speed=front?1.7:.75
    const z=base*(.9+j*1.13)*speed
    const cx=(u-.5)*w*1.45+w*.5+sin(t*.26+i)*9*speed
    const cy=(v-.5)*h*1.6+h*.5+(a-.37)*h*4*speed
    if(cy<-25*z||cy>h+25*z)continue
    g.globalAlpha=opacity*(front?.65:.81)
    g.drawImage(art.banks[i%4],round(cx-57*z),round(cy-22*z),round(114*z),round(44*z))
  }
  g.globalAlpha=1
}
function downwash(g,art,x,y,lift,a,t,colors){
  const force=1-ease(.12,.3,a)
  if(!force)return
  g.globalAlpha=force*.39
  disk(g,x,y-5,round(34-10*lift),round(8-2*lift),'#1d0f38')
  for(const side of [-1,1]){
    const u=x+side*15
    g.globalAlpha=force*lift*.67
    disk(g,u,y-6,13,4,colors[0]);disk(g,u,y-6,8,2,colors[1])
    for(let i=0;i<16;i++){
      const k=(t*1.9+art.motes[i][0])%1
      g.globalAlpha=force*lift*(1-k)
      const v=round(y-7+sin(i)*6-k*k*(6+12*art.motes[i][1]))
      g.fillStyle=i%2?colors[2]:'#fff2ca'
      g.fillRect(round(u+side*k*35),v,2+round(k*4),1)
    }
  }
  g.globalAlpha=1
}

// x,y are the ship's ground anchor (sprite bottom, as in the world view).
// The same altitude curve runs backwards on descent. Heading 0 faces right.
export function drawAscent(g,{r=0,seed=0,time=0,altitude=0,shipIndex=0,
  x=g.canvas.width/2,y=g.canvas.height*.53,ground,heading=0,dx=0,dy=0,
  descending=false,quality=2,reduced=false}={}){
  const {width:w,height:h}=g.canvas
  const a=clamp(altitude),t=reduced?0:time,art=atmosphere(seed,r,w,h)
  const lift=ease(0,.12,a),rise=ease(.12,.62,a),cruise=ease(.67,1,a)
  const colors=(shipModels[shipIndex]||shipModels[0]).plume
  g.save()
  g.imageSmoothingEnabled=false
  g.clearRect(0,0,w,h)
  if(a>.36)space(g,art,a,r,seed,t,w,h)
  if(a<.5)surface(g,art,ground,a,r,seed,x,y,w,h)
  clouds(g,art,a,t,w,h,false,quality)
  downwash(g,art,x,y,lift,a,t,colors)
  const speed=min(1,Math.hypot(dx,dy)/148)
  const boost=ease(.12,.4,a)*(1-cruise)
  if(!reduced&&boost){
    g.globalAlpha=boost*.64
    for(let i=0;i<(quality===1?14:38);i++){
      const [u,v,k]=art.motes[i]
      if(Math.abs(u-.5)<.13)continue
      g.fillStyle=i%4?'#d6f9ff88':'#fff7d8'
      g.fillRect(round(u*w),round(((v+(descending?-t:t)*(.6+k)+1000)%1)*h),1,round(3+k*boost*16))
    }
    g.globalAlpha=1
  }
  const shipX=mix(x,w*.5,rise),shipY=mix(y-36-lift*15,h*.5,rise)+sin(t*4)*lift*1.7
  const width=round(mix(86,41,ease(.14,.93,a)))
  const gear=round(4*(1-ease(.018,.12,a)))
  const frame=floor(t*10)&3,key=shipIndex*32+frame*5+gear
  if(!art.hulls.has(key))art.hulls.set(key,vessel(shipIndex,frame,gear/4))
  const image=art.hulls.get(key)
  const turn=cos(heading)>=0?ease(.042,.103,a):0
  const pitch=sin(heading)
  g.translate(round(shipX),round(shipY))
  g.scale((turn>.5?-1:1)*(1-.56*sin(turn*PI)),1)
  g.rotate(boost*1.35+lift*(1-boost)*(-pitch*.39-dy*.001)+sin(turn*PI)*.3)
  const throttle=boost*(descending?.84:1.5)+speed*.45+lift*.18
  g.save()
  g.scale(width/41,width/41)
  if(a>.015)engines(g,shipIndex,t,throttle,1,false,reduced)
  g.restore()
  if(lift&&a<.36){
    const plume=lift*(1-ease(.14,.36,a))
    for(const u of [-16,15])for(let k=0;k<3;k++){
      const len=round((25-5*k+sin(t*16+u)*2)*plume)
      for(let i=0;i<len;i++){
        const d=round((5-k)*(1-i/len))
        g.fillStyle=colors[k]
        g.fillRect(u-d,17+i,d*2+1,1)
      }
    }
  }
  g.drawImage(image,-round(width/2),-round(width*36/86),width,round(width*72/86))
  g.restore()
  g.save()
  g.imageSmoothingEnabled=false
  clouds(g,art,a,t,w,h,true,quality)
  g.restore()
}

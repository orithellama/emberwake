import {W,H,hash,random} from '../world.js'
import {surfaceAt} from './terrain.js'

// Keep habitat anchors with their loaded region. All motion is a function of
// the simulation clock, so pausing or reopening a map never advances a flock.
const habitat=new WeakMap()
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const wings=['#ffd456','#ff683b','#74def6','#da8dff']
const gleam=['#fff9d9','#ffe28c','#fffae1','#bbfff8']
const mist=['#ffdf7333','#ff7a3433','#75ffff33','#dd97ff33']
const water=['#cdfff3','#ffcb8c','#efffff','#9ff8ff']
const plum='#30203e'
const {round,sin,cos}=Math

function habitats(z){
  if(habitat.has(z))return habitat.get(z)
  const rng=random(hash(z.seed,709)),insects=[],pools=[],birds=[]
  const hosts=z.inside?['shroom','ore']:['flower','shroom','bush','cactus']
  for(const kind of hosts)for(const o of z.objects){
    if(o.kind===kind&&insects.length<5)insects.push({o,phase:rng()*28})
  }
  if(!z.inside){
    const wet=(x,y)=>surfaceAt(x,y,z.seed,z.r,'',z.type==='harbor',z)==='water'
    function anchor(x,y){
      if(!wet(x,y)||!wet(x-7,y)||!wet(x+7,y)||!wet(x,y-3)||!wet(x,y+3))return
      if(pools.some(p=>Math.abs(p.x-x)<23&&Math.abs(p.y-y)<14))return
      pools.push({x,y,phase:rng()*8})
    }
    if(z.type==='harbor')anchor(62,56)
    for(let i=0;i<64&&pools.length<8;i++)anchor(round((rng()-.5)*(W-16)),round((rng()-.5)*(H-8)))
    // Cache short runs of actual sand near the tide pools. Birds remain
    // scenery, so they never get in the way of an attack or a pickup.
    for(const o of z.objects){
      if(!o.native?.shore||o.roam)continue
      for(let k=0;k<24;k++){
        const x=o.homeX+round(40*cos(k*2.4)),y=o.homeY+round(30*sin(k*2.4))
        if(Math.abs(x)>W/2-14||Math.abs(y)>H/2-4)continue
        if(![-13,0,13].every(u=>surfaceAt(x+u,y,z.seed,z.r,'',false,z)==='sand'))continue
        birds.push({x,y,phase:rng()*10,trim:o.native.trim,shade:o.native.shade})
        break
      }
    }
  }
  const sites={insects,pools,birds}
  habitat.set(z,sites)
  return sites
}

function sandpiper(g,x,y,t,trim,shade,flee){
  const side=cos(t)>0?1:-1,peck=sin(3*t)>.67&&!flee
  const h=y-6-round(flee*27),head=h+(peck?3:-3)
  const u=x+side*(peck?6:4),step=round(sin(t*12))
  g.fillStyle=plum
  g.fillRect(x-2-step,h+2,1,5);g.fillRect(x+1+step,h+2,1,5)
  g.fillRect(x-5,h-2,10,5);g.fillRect(u-2,head-2,5,5)
  g.fillRect(u+side*4-2,head+1,5,1)
  g.fillStyle='#fff9dc';g.fillRect(x-4,h,8,2);g.fillRect(u-1,head-1,3,3)
  g.fillStyle=shade;g.fillRect(x-4,h-2,7,3);g.fillRect(u+side,head-1,1,2)
  g.fillStyle=trim;g.fillRect(x-side*4-1,h-2,4,1)
  if(flee){
    const lift=round(sin(21*t)*5)
    for(let i=0;i<4;i++){
      g.fillStyle=plum;g.fillRect(x-i*side*2-2,h-3-round(lift*i/3),4,4)
      g.fillStyle=trim;g.fillRect(x-i*side*2-1,h-2-round(lift*i/3),3,2)
    }
  }
}

function flight(g,w,h,t,s,quality){
  const elapsed=t%27-3
  if(elapsed<0||elapsed>10)return
  const n=hash(s.seed,s.r,Math.floor(t/27),199),d=n&1?1:-1
  const x=-12+elapsed*(w+108)/10
  const y=h*(.18+(n%13)*.009)+elapsed*2+sin(elapsed*.56)*8
  const tint=s.r===1?'#763451':s.r===3?'#ac96eb':'#fff3d4'
  g.globalAlpha=.89
  for(let i=0;i<(quality>1?5:3);i++){
    const f=t+i*.43,step=Math.ceil(i/2)
    const a=round((d>0?x:w-x)-d*(step*31+sin(f*.9)*4+i%2*5))
    if(a< -10||a>w+10)continue
    const b=round(y+(i%2?1:-1)*step*13+3*sin(f*1.7))
    // Alternate short bursts of wing beats with outstretched glides.
    const lift=sin(f*1.77)<-.24?1:round(sin(f*13)*2)
    g.fillStyle=plum
    g.fillRect(a-3,b,7,2)
    g.fillRect(a+2*d-1,b-1,3,2)
    g.fillRect(a-4*d-1,b+1,3,1)
    for(const side of [-1,1]){
      g.fillRect(a+side*2-1,b-lift,3,2)
      g.fillRect(a+side*4-1,b-2*lift,3,2)
      g.fillRect(a+side*6,b-2*lift-1,1,2)
    }
    g.fillStyle=tint
    g.fillRect(a-1,b,3,1)
    g.fillRect(a-3,b-lift,2,1)
    g.fillRect(a+2,b-lift,2,1)
    g.fillStyle=wings[s.r]
    g.fillRect(a+4*d,b,1,1)
  }
  g.globalAlpha=1
}

function insect(g,x,y,r,t,glowing){
  if(glowing){
    g.globalAlpha=.6+.38*sin(3.2*t)
    g.fillStyle=mist[r]
    g.fillRect(x-2,y-3,5,7)
    g.fillRect(x-3,y-2,7,5)
    g.fillStyle=gleam[r]
    g.fillRect(x-1,y,3,1)
    g.fillRect(x,y-1,1,3)
    g.globalAlpha=1
    return
  }
  const span=2+round(sin(t*16))
  g.fillStyle=plum
  g.fillRect(x,y-1,1,4)
  for(const d of [-1,1]){
    const edge=x+(d>0?1:-span)
    g.fillStyle=plum
    g.fillRect(edge,y-2,span,4)
    g.fillStyle=wings[r]
    g.fillRect(edge,y-2,span,2)
    g.fillRect(x+d,y+1,1,1)
    g.fillStyle=gleam[r]
    g.fillRect(x+d*span,y-2,1,1)
  }
}

function ripple(g,x,y,r,t){
  const f=(t%5.8)/1.8
  if(f>1)return
  const a=round(2+5*f),b=round(1+2*f)
  g.globalAlpha=.7*(1-f*f)
  g.fillStyle=water[r]
  g.fillRect(x-a,y,1,1)
  g.fillRect(x-a+1,y-1,2,1)
  g.fillRect(x-1,y-b,a-1,1)
  g.fillRect(x+a-1,y,2,1)
  g.fillRect(x+a-2,y+1,2,1)
  g.fillRect(x-a+1,y+b,a,1)
  if(f<.25)g.fillRect(x,y-round(sin(f*12)*3),1,2)
  g.globalAlpha=1
}

export function wildlife(g,game,w,h,ox,oy,quality=2){
  if(reduced?.matches)return
  const {s,time:t}=game,r=s.r
  const night=cos(s.minutes/720*Math.PI)>.04
  const px=ox+s.x,py=oy+s.y
  g.save()
  for(const z of game.zones.values()){
    if(z.r!==r||z.inside!==s.inside||(s.inside&&z!==game.zone))continue
    const a=ox+(z.i-s.i)*W,b=oy+(z.j-s.j)*H
    if(a+W/2<0||a-W/2>w||b+H/2<0||b-H/2>h)continue
    const {insects,pools,birds}=habitats(z)
    if(!night)for(const bird of birds){
      const k=t+bird.phase,x=round(a+bird.x+12*sin(k)),y=round(b+bird.y)
      if(x< -14||x>w+14||y<0||y>h+42)continue
      const flee=Math.max(0,1-Math.hypot(x-px,y-py)/48)
      sandpiper(g,x,y,k,bird.trim,bird.shade,flee)
    }
    for(let i=0;i<Math.min(pools.length,quality*3);i++){
      const p=pools[i],x=round(a+p.x),y=round(b+p.y)
      if(x< -8||x>w+8||y< -4||y>h+4)continue
      if(Math.abs(x-px)<15&&Math.abs(y-py+11)<18)continue
      ripple(g,x,y,r,t+p.phase)
    }
    for(let i=0;i<Math.min(insects.length,quality+1);i++){
      const {o,phase}=insects[i],x=a+o.x,y=b+o.y
      if(o.gone||x< -32||x>w+32||y< -10||y>h+52)continue
      // Flutter up and outward as the player brushes past a host plant.
      const flee=Math.max(0,1-Math.hypot(x-px,y-py)/46)
      const f=t+phase
      const u=x+8*sin(f*1.53)+5*sin(f*.74)+(phase<14?-1:1)*19*flee
      const v=y-13+4*sin(f*2.35)+2*cos(f*3.1)-28*flee
      insect(g,round(u),round(v),r,f,night||s.inside||r===3)
    }
  }
  if(!s.inside&&!night)flight(g,w,h,t,s,quality)
  g.restore()
}

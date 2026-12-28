import {W,H,hash,random} from '../world.js'
import {weather,forecastAge,weatherLayers} from '../forecast.js'
import {bloodMoon} from '../night.js'
import {surfacePalette,waterStart,waterKind} from './continents.js'
import {surfaceStyle} from './surface-style.js'
import {waterSites,waterBed,waterSurface,waterLight} from './water-life.js'
import {canSail} from '../ocean.js'

const {sin,cos,floor,round,min,max,abs}=Math
const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const habitats=new WeakMap()
const water=ink=>(ink&248)===waterStart
const foam=['#c2fff1','#ffd89a','#efffff','#b8f5ff']
const glints=['#fffabe','#fff0c6','#fffde3','#c7fdff']
const pearl=['#edfff9','#ffe6c1','#ffffff','#e4f4ff']
const ripples=['#aeedff','#ffd6c6','#b9f8ff','#afbaff']
const troughs=['#174872','#381944','#1e458a','#14144d']
const leaves=[
  ['#8f324b','#ffad83'],['#234553','#a7d777'],['#98543b','#ffe797'],['#24575c','#dee887'],
  ['#6c465f','#e3bc76'],['#34515a','#dced9a'],['#762a44','#ffb346'],['#71648d','#e8feff'],
]
const lawns=[leaves[1],leaves[6],leaves[7],['#42295a','#c6acef']]
const colors=[...leaves,...lawns,...lawns]
const dry=[]
// Reserve the entire stamp on native soil, sand or lawn. The final palette
// already includes town paving, trails, steps, cliffs and bridge planks.
function clearGround(ink,x,y,w,h){
  if(x<0||x+w>W||y<0||y+h>H)return false
  for(let j=y;j<y+h;j++)for(let i=j*W+x;i<j*W+x+w;i++){
    const row=ink[i]>>3
    if(!(row<8||row===10||row>=14&&row<=17))return false
  }
  return true
}

function nearBank(ink,x,y){
  for(let d=1;d<=14;d++){
    if(x>=d&&water(ink[y*W+x-d])||x+d<W&&water(ink[y*W+x+d])||
        y>=d&&water(ink[(y-d)*W+x])||y+d<H&&water(ink[(y+d)*W+x]))return true
  }
  return false
}

// One scatter pass per painted tile. Each point lives in world space. Picking
// subsets at lower quality keeps the remaining stalks in exactly the same places.
function habitat(ink,z){
  let data=habitats.get(ink)
  if(data)return data
  const rng=random(hash(z.seed,764)),waves=[],grass=[],ground=[],currents=[]
  const types=[],rings=[]
  let sea=false,lakes=0
  const depth=(x,y)=>{
    const code=ink[x+y*W]
    return water(code)?8-(code&7):0
  }
  for(let j=0;j<H;j+=11)for(let i=0;i<W;i+=14){
    const x=i+floor(rng()*14),y=j+floor(rng()*11),n=floor(rng()*65536)
    const tone=ink[x+y*W],row=tone>>3
    const p={x,y,n,phase:n*.019,tone:tone&7}
    if(water(tone)){
      // Classify one wet sample per 14×11 block, only when a tile first
      // comes into view. All moving strokes still clip to the exact mask.
      p.kind=waterKind(z,x-W/2,y-H/2)
      types[j/11*40+i/14]=p.kind
      waves.push(p)
      if(p.kind==='sea')sea=true
      if(p.kind==='lake'&&x>6&&x<W-6&&y>4&&y<H-4&&
          depth(x-6,y)&&depth(x+6,y)&&depth(x,y-4)&&depth(x,y+4)&&lakes++%4===0)rings.push(p)
      if(p.kind==='stream'||p.kind==='river'&&n%3===2){
        // Orient the depth tangent downstream on both banks. Rivers run
        // east. Tributaries descend from alternate sides of the valley.
        const river=p.kind==='river',d=min(river?17:5,x,W-1-x,y,H-1-y)
        const dx=depth(x,y+d)-depth(x,y-d),dy=depth(x-d,y)-depth(x+d,y)
        const along=river?dx:dy,across=river?dy:dx
        const slope=along?max(-.9,min(.9,across/along)):0
        const speed=(river||z.j%2?1:-1)/Math.sqrt(1+slope*slope)
        p.dx=river?speed:speed*slope
        p.dy=river?speed*slope:speed
        currents.push(p)
      }
    }else{
      // Include the extra row reached by a raindrop splashing upwards.
      const wetClimate=z.r===0||z.frontier===15
      if((n&3)===1&&(z.r===2||wetClimate&&n<30000)&&clearGround(ink,x-14,y-4,30,9))ground.push(p)
      const lawn=row>=14&&row<=17
      const reed=n%5===0&&(row<=3||row===5||row===10||lawn)&&nearBank(ink,x,y)
      if((reed||n%9===0&&(row<8||lawn))&&clearGround(ink,x-8,y-11,16,12)){
        grass.push({...p,reed,style:reed?12+z.r:row<8?row:8+z.r})
      }
    }
  }
  // Keep grass and reeds rooted in the same spots throughout a storm.
  const sites=ground.filter(p=>!grass.some(a=>
    a.x-8<p.x+16&&a.x+8>p.x-14&&a.y>=p.y-4&&a.y-11<=p.y+4))
  data={waves,grass,ground:sites,currents,types,sea,rings,rows:[],deep:[],ink}
  if(waves.length)data.sites=waterSites(data)
  habitats.set(ink,data)
  return data
}

// Cache horizontal runs on demand. Both moving sprites and bright reflections
// use the same pixel-accurate shoreline, including planks and shallow fords.
function spans(data,y,deep=false){
  const cache=deep?data.deep:data.rows
  if(cache[y])return cache[y]
  const row=[],start=y*W
  const limit=waterStart+(deep?4:8)
  const wet=x=>data.ink[start+x]>=waterStart&&data.ink[start+x]<limit
  let x=0
  while(x<W){
    while(x<W&&!wet(x))x++
    if(x>=W)break
    row.push(x)
    while(x<W&&wet(x))x++
    row.push(x)
  }
  cache[y]=row
  return row
}

// Only open water can see the distant peaks. Reflect the skyline upside
// down under the moving ripples, never across a bank, ford or trail.
function ridges(g,v,data,l,b){
  const {w,h,cx,cy,t,q}=v
  if(q===1)return
  const period=219,step=q===3?1:2
  const start=round(cy*.18),shift=round(cx*.22)
  for(let j=max(0,-b);j<min(h-b,H);j++){
    const y=j+b,wy=y+cy
    const level=(y+start+103)%period
    const d=level<0?level+period:level
    if(d>56||wy%step)continue
    const row=spans(data,j,true)
    if(!row.length)continue
    const wave=round(2*sin(wy*1.71+t*2)+sin(wy*.4-t*2.6))
    const origin=floor((y+start+103)/period)*91-shift+wave
    g.globalAlpha=min(.19,d*.016)*(.81+.19*sin(wy*1.7+t))
    for(let i=0;i<row.length;i+=2){
      const west=max(0,l+row[i]),east=min(w,l+row[i+1])
      if(east<=west)continue
      for(let k=floor((west-origin-80)/126);k<=(east-origin+80)/126;k++){
        const peak=origin+126*k
        const height=45+round(10*sin(k*2.61))
        if(d>=height)continue
        const width=height-d
        const mid=peak+round(width*.19+sin(d*.53+k)*2)
        const a=max(west,mid-round(width*1.5)),e=min(east,mid+width)
        if(a>=e)continue
        g.fillStyle=d>height-8?'#dbf5f9':'#252952'
        g.fillRect(a,y,e-a,1)
        if(q===3&&mid>a&&mid<e){
          g.fillStyle='#aaa6ce'
          g.fillRect(a,y,mid-a,1)
        }
      }
    }
  }
}

function mirrors(g,v,data,l,b,pools){
  const {w,h,list,q,t,night}=v
  for(const {image,o,x,y,heat=1} of list){
    if(!image||image.height<10||o.gone||y>=h||x+image.width/2< -6||x-image.width/2>w+6)continue
    const warm=o.kind==='fire'||night&&(o.kind==='lamp'||o.kind==='torch'||o.kind==='lantern')
    const height=min(round(image.height*.68),q===1?21:47)
    const left=x-floor(image.width/2)-l
    if(left>W+3||left+image.width< -3||y+height<b||y>=b+H)continue
    const end=min(height,h-y,b+H-y)
    for(let k=max(0,-y,b-y);k<end;k++){
      const row=pools?pools[y+k-b]||dry:spans(data,y+k-b)
      if(!row.length)continue
      const swirl=sin(k*.82+t*4.2)+sin(k*.37-t*2.4)
      const dx=left+round(swirl*(pools ? .35 : .42+k*.034))
      for(let i=0;i<row.length;i+=2){
        const a=max(dx,row[i],-l),e=min(dx+image.width,row[i+1],w-l)
        if(e<=a)continue
        g.globalAlpha=(warm?.65*heat:night?.46:.35)*(1-k/height)*(.84+swirl*.08)
        g.drawImage(image,a-dx,image.height-1-floor(k/.68),e-a,1,l+a,y+k,e-a,1)
        if(warm&&k%3===1){
          g.globalAlpha=(.33+.12*swirl)*heat
          g.fillStyle='#ffb845'
          g.fillRect(l+a,y+k,e-a,1)
        }
      }
    }
  }
}

// Clip a narrow stretch of crest to native wet pixels. A sprite, a crest
// and an expanding ring must agree about where the bank starts.
function streak(g,data,l,b,x,y,length){
  if(y<0||y>=H)return
  const row=spans(data,y)
  for(let i=0;i<row.length&&row[i]<x+length;i+=2){
    const left=max(row[i],x),right=min(row[i+1],x+length)
    if(left<right)g.fillRect(l+left,b+y,right-left,1)
  }
}

// Wave fronts travel in world space. Their crests roll across the tile
// seams at the same speed and break up when they reach a sandbar.
function swells(g,v,data,l,b){
  const {q,h,w,t,cx,cy,s,kind}=v
  const speed=kind==='wind'||kind==='rain'?13:9
  const offset=(b+cy)-round(t*speed)
  for(let x=max(0,10*floor(-l/10));x<min(W,w-l);x+=10){
    const wx=l+x+cx
    const bend=round(3*sin(wx*.045+t*.8)+2*sin(wx*.022-t))
    const first=Math.ceil((max(0,-b)+offset-bend-5)/29)
    for(let i=first;i*29-offset+bend<min(H,h-b)+5;i++){
      if(q===1&&i%2)continue
      const y=i*29-offset+bend+round(3*sin(i*2.9+wx*.04-t*.68)+2*cos(i*1.8+wx*.017+t))
      if(y<0||y>=H)continue
      if(data.types[floor(y/11)*40+floor(x/14)]!=='sea')continue
      const strength=.76*sin(wx*.06+i*3.38+t*1.5)+.31*cos(wx*.037-i*4.13-t)
      if(strength<-.6)continue
      g.fillStyle=troughs[s.r]
      g.globalAlpha=.24+.08*strength
      if(q>1)streak(g,data,l,b,x,y+2,10)
      g.fillStyle=foam[s.r]
      g.globalAlpha=.27+.24*strength
      streak(g,data,l,b,x,y,round(8+2*strength))
      if(strength>.63){
        g.fillStyle=pearl[s.r]
        g.globalAlpha=.79
        streak(g,data,l,b,x+1,y-1,round(6*strength))
        if(strength>.86&&q===3)streak(g,data,l,b,x+3,y-2,2)
      }
    }
  }
}

function motion(g,v,data,l,b){
  const {q,h,w,t,s}=v
  if(data.sea)swells(g,v,data,l,b)
  // Low, elliptical ripples on still lakes. Space the events out enough
  // to leave open stretches with only the reflection of the sky.
  g.fillStyle=ripples[s.r]
  for(const p of data.rings){
    if(p.x+l< -15||p.x+l>w+15||p.y+b< -6||p.y+b>h+6)continue
    const k=((p.phase+t*.26)%1)*1.6
    if(k>=1)continue
    const r=round(2+k*12),d=round(r*.35)
    g.globalAlpha=.82*(1-k*k)
    for(const sign of [-1,1]){
      streak(g,data,l,b,p.x+sign*r-1,p.y,2)
      streak(g,data,l,b,p.x-(r>>1),p.y+sign*d,r)
      if(q>1)for(let j=1;j<d;j++){
        const a=round(r*Math.sqrt(1-((j-.5)/d)**2))
        const e=round(r*Math.sqrt(1-((j+.5)/d)**2))
        streak(g,data,l,b,p.x-a,p.y+sign*j,max(1,a-e))
        streak(g,data,l,b,p.x+e,p.y+sign*j,max(1,a-e))
      }
    }
  }
  for(const p of data.currents){
    if(p.x+l< -15||p.x+l>w+15||p.y+b< -15||p.y+b>h+15)continue
    const stream=p.kind==='stream'
    const phase=(p.phase+t*(stream?1.37:.58))%1
    const flicker=sin(phase*Math.PI)
    g.fillStyle=stream?pearl[s.r]:foam[s.r]
    for(let k=0;k<(q===1?2:stream?3:5);k++){
      const d=stream?phase*12-5-k*2.4:phase*24-9-k*1.6
      const x=p.x+round(d*p.dx),y=p.y+round(d*p.dy)
      g.globalAlpha=(stream?.93-.22*k:.66-.12*k)*flicker
      streak(g,data,l,b,x,y,stream?1:!k?4:2)
      if(stream&&!k&&phase>.27&&phase<.55){
        streak(g,data,l,b,x+1,y-1,2)
        streak(g,data,l,b,x+3,y,1)
      }
    }
  }
}

function waterlight(g,v,data,l,b){
  const {q,h,w,t,cx,cy,night,s,kind}=v
  motion(g,v,data,l,b)
  // Breakers run along real banks. Skip the cut at a tile boundary, where
  // the river continues into its neighbour.
  g.fillStyle=foam[s.r]
  for(let j=max(0,-b);j<min(H,h-b);j++){
    const y=j+b,wy=y+cy
    if(wy%(q===1?5:2))continue
    const row=spans(data,j)
    for(let i=0;i<row.length;i++){
      const x=row[i]
      if(!x||x===W||l+x< -4||l+x>w+4)continue
      const body=data.types[floor(j/11)*40+floor((x-(i%2))/14)]
      if(body==='lake')continue
      const wave=sin(wy*.16+(x+l+cx)*.105-t*2.6)
      if(wave<.17)continue
      const len=min(abs(x-row[i^1]),1+round(wave*(body==='sea'?6:3)))
      g.globalAlpha=(body==='sea'?.87:.49)*wave
      g.fillRect(l+x-(i%2?len:0),y,len,1)
    }
  }
  // The reflected light path advances with the clock. Gaps, vertical
  // compression and opposing waves break up both the sun and the moon.
  const m=s.minutes%1440,phase=night?((m+360)%1440)/720:(m-360)/720
  const axis=w*(.22+.56*phase)+sin(cx*.009)*32
  const tint=night?(bloodMoon(s)?'#ff8375':'#e3fbff'):glints[s.r]
  const strength=(kind==='clear'||kind==='wind'?1:.46)*(night?.72:.5)
  g.fillStyle=tint
  for(let j=max(0,-b);j<min(H,h-b);j++){
    const y=j+b,wy=y+cy
    if(q===1&&wy%2)continue
    const e=cos(wy*.83+t*3.6)+sin(wy*.29-t*2.3)
    if(e<-.7||axis<l-60||axis>l+W+60)continue
    const row=spans(data,j)
    const x=round(axis+sin(wy*3.91+t*1.7)*12+e*4)-l
    const size=round((.45+y/h)*(11+e*5))
    for(let i=0;i<row.length;i+=2){
      const a=max(row[i],x-size),d=min(row[i+1],x+size)
      if(a>=d)continue
      g.globalAlpha=strength*(.35+.16*e)
      g.fillRect(a+l,y,d-a,1)
      if(e>.82){
        g.globalAlpha=strength
        g.fillRect(l+a,y,1+floor((d-a)*.39),1)
      }
    }
  }
  for(const p of data.waves){
    const x=l+p.x,y=b+p.y
    if(x< -10||x>w+10||y< -4||y>h+4||q===1&&p.n%2)continue
    const lake=p.kind==='lake',surf=p.kind==='sea'&&p.tone>=4
    if(lake&&p.n%3||p.kind==='stream')continue
    const near=p.tone>=5
    const river=p.kind==='river'
    const angle=t*(lake?.76:surf?3.6:near?2.9:1.8)+p.phase
    const flow=river?(p.phase+t*.54)%1:0
    const peak=river?2*sin(flow*Math.PI)-1:sin(angle)
    if(peak<-.5)continue
    // Foam surges back and forth at the edge. The current carries the
    // highlight downstream while it is visible, then restarts at the trough.
    const dx=round(river?(flow-.5)*24:cos(angle)*(lake?1:near?2:-6))
    const len=round((surf?8:4)+3*peak)
    const row=spans(data,p.y)
    for(let i=0;i<row.length;i+=2){
      const left=p.x+dx-floor(len/2)
      const a=max(row[i],left),e=min(row[i+1],left+len)
      if(a>=e)continue
      g.fillStyle=foam[s.r]
      g.globalAlpha=(lake?.18:surf?.79:near?.54:.26)*(.7+.3*peak)
      g.fillRect(l+a,y,e-a,1)
      if(peak>.91){
        g.globalAlpha=.9
        g.fillStyle=tint
        g.fillRect(l+a,y,min(2,e-a),1)
        if(q===3&&p.n%3===1&&water(data.ink[(p.y-1)*W+a])&&water(data.ink[(p.y+1)*W+a]))
          g.fillRect(l+a,y-1,1,3)
      }
    }
  }
}

// A single small sheet replaces thousands of individual blade and highlight
// commands. One 16 × 12 cell per style, height and bend, filled on first use.
let stampContext
const depositTop=12*3*colors.length
const stamps=new Set()
function sheet(){
  if(!stampContext){
    const canvas=document.createElement('canvas')
    canvas.width=16*15
    canvas.height=depositTop+32
    stampContext=canvas.getContext('2d')
  }
  return stampContext
}

function stalk(g,p,x,y,bend,height){
  const foliage=sheet()
  const sx=(bend+7)*16,sy=(p.style*3+height-(p.reed?7:3))*12
  const key=sy*256+sx
  if(!stamps.has(key)){
    const a=sx+8,b=sy+11
    foliage.fillStyle=colors[p.style][0]
    foliage.fillRect(a-2,b,5,1)
    for(let j=1;j<height;j++)foliage.fillRect(a+round(bend*j/height),b-j,1,1)
    foliage.fillRect(a-1,b-1,1,1)
    foliage.fillRect(a+1,b-1,1,1)
    foliage.fillStyle=colors[p.style][1]
    foliage.fillRect(a-2+round(bend*.3),b-2,1,1)
    foliage.fillRect(a+2+round(bend*.3),b-2,1,1)
    foliage.fillRect(a+bend,b-height,1,1)
    if(p.reed){
      foliage.fillStyle='#8a4a43'
      foliage.fillRect(a+bend-1,b-height-2,2,3)
      foliage.fillStyle='#ffcb75'
      foliage.fillRect(a+bend-1,b-height-2,1,2)
    }
    stamps.add(key)
  }
  g.drawImage(foliage.canvas,sx,sy,16,12,x-8,y-11,16,12)
}

// Sweep a short pulse across nearby terrain. A single list of fronts is
// shared by the grass and each visible river tile, including at seams.
export function pressureWaves(effects,ox,oy){
  const waves=[]
  for(const o of effects){
    if(!(o.slam||o.contact||o.release||o.weapon||o.fall||o.deflect)||o.life<=0)continue
    const p=Math.max(0,1-o.life/o.ttl)
    if(o.fall&&p<.55)continue
    const t=o.fall?(p-.55)/.45:p
    const r=o.slam?o.nova:o.release?Math.min(o.nova,68):o.special||o.fall?37:o.weapon?24:18
    waves.push({x:round(ox+o.x)+(o.fall?o.side*26:0),y:round(oy+o.y)+(o.weapon||o.release||o.deflect?9:0),
      radius:r*Math.sqrt(t),power:1-t*t})
    if(waves.length===8)break
  }
  return waves
}

function plants(g,v,data,l,b){
  const {q,t,h,w,heroX,heroY,breeze}=v
  const gust=.76+Math.abs(breeze)
  g.globalAlpha=.87
  for(const p of data.grass){
    const x=l+p.x,y=b+p.y
    if(x< -5||x>w+5||y<0||y>h+11)continue
    const dx=x-heroX,dy=y-heroY,d=dx*dx+dy*dy
    if(q===1&&p.n%2&&d>625)continue
    let push=d<625?(dx<0?-1:1)*(1-d/625)*4:0
    // Bent blades stay down for a fraction of a stride, then spring back.
    if(d<6400)for(const foot of v.tracks){
      const u=x-foot.x,r=y-foot.y,len=u*u+r*r
      if(len>169)continue
      const bend=(u<0?-1:1)*(1-len/169)*foot.push
      if(abs(bend)>abs(push))push=bend
    }
    for(const wave of v.pressure){
      const dx=x-wave.x,dy=y-wave.y,r=wave.radius
      if(abs(dx)>r+12||abs(dy)>r+12)continue
      const k=abs(Math.sqrt(dx*dx+dy*dy)-r)
      if(k<12)push=(dx<0?-1:1)*4*wave.power*(1-k/12)
    }
    const sway=1.5*breeze+sin(t*2.7+p.phase)*.56+sin(t*1.86-(x+v.cx)*.057-(y+v.cy)*.022)*gust
    const bend=round(sway+push),height=(p.reed?8:4)+(p.n>>5&1)-floor(abs(push)*.45)
    stalk(g,p,x,y,bend,height)
  }
}

// The previous watch supplies melt and evaporation, so reloading a save
// does not restart the weather or reset the amount of settled snow.
function deposits(s,kind){
  const elapsed=forecastAge(s)
  // Keep the biome and survey forecast. A permanent blizzard must not
  // suddenly thaw because a different realm had clear skies.
  const {seed,r,i,j,x,y,continent,frontier}=s
  const previous=weather({seed,r,i,j,x,y,continent,frontier,minutes:s.minutes-elapsed-1})
  const amount=k=>kind===k?previous===k?1:min(1,.12+elapsed/48):previous===k?max(0,1-elapsed/27):0
  return {snow:amount('snow'),rain:amount('rain')}
}

// The same stepped outline drives the texture, reflected scanlines and wet
// footfalls. Cache the geometry at 32 fill levels, independent of frame rate.
const puddles=Array.from({length:14},(_,r)=>{
  const height=r<6?1:r<10?2:3,rows=[]
  for(let y=-height;y<=height;y++){
    const w=round(r*(1-.55*(y/height)**2))
    const offset=round(sin(r+y*1.9)*.16*r)
    rows.push([y,max(-r,offset-w),min(r,offset+w)])
  }
  return rows
})
function poolsAt(data,rain){
  const level=round(rain*32)
  if(data.pools?.level===level)return data.pools
  const runs=[],points=[]
  for(const p of data.ground){
    if(p.n>=level*920)continue
    const radius=3+round(level*(2+(p.n>>5)%9)/32)
    points.push({p,radius})
    for(const [dy,left,right] of puddles[radius]){
      const y=p.y+dy
      ;(runs[y]??=[]).push(p.x+left,p.x+right)
    }
  }
  return data.pools={level,runs,points}
}

// Read only already rendered terrain. The walking code can ask about a
// footstep without requesting graphics or generating the surrounding map.
export function puddleAt(z,x,y,game){
  if(!z?.continent||z.inside)return false
  const ink=surfacePalette(z)
  if(!ink)return false
  const rain=deposits(game.s,weather(game.s)).rain
  if(!rain)return false
  const rows=poolsAt(habitat(ink,z),rain).runs
  const spans=rows[floor(y)+H/2]||dry,u=floor(x)+W/2
  for(let i=0;i<spans.length;i+=2)if(spans[i]<=u&&u<spans[i+1])return true
  return false
}

// Snowdrifts and puddles share the final four rows of the sprite sheet.
function settled(g,snow,x,y,r){
  const brush=sheet(),sx=r%8*30,sy=depositTop+(snow?0:16)+(r>=8?8:0)
  const key=sy*256+sx
  if(!stamps.has(key)){
    const a=sx+14,b=sy+3
    if(snow){
      brush.fillStyle='#92baeb'
      brush.fillRect(a-r,b,r*2,2)
      brush.fillStyle='#eafcff'
      brush.fillRect(a-r+1,b-1,r*2-2,2)
      brush.fillRect(a-2,b-2,r,1)
      brush.fillRect(a+r+2,b+1,2,1)
    }else{
      for(const [dy,left,right] of puddles[r]){
        const w=right-left
        brush.fillStyle='#362e57'
        brush.fillRect(a+left,b+dy,w,1)
        brush.fillStyle=dy<0?'#445584':dy===0?'#6086a8':'#89b7c9'
        brush.fillRect(a+left+1,b+dy,w-2,1)
      }
      brush.fillStyle='#c1f1fa'
      brush.fillRect(a-r+2,b,max(1,r>>1),1)
      if(r>7)brush.fillRect(a+3,b+1,4,1)
    }
    stamps.add(key)
  }
  g.drawImage(brush.canvas,sx,sy,30,8,x-14,y-3,30,8)
}

function precipitation(g,v,data,l,b){
  const {h,w,t,rain,snow,kind,q}=v
  if(!snow&&!rain)return
  if(snow)for(const p of data.ground){
    const x=l+p.x,y=b+p.y
    if(x< -12||x>w+12||y< -4||y>h+4||q===1&&(p.n&4))continue
    const threshold=p.n/65536
    if(threshold<snow){
      g.globalAlpha=.62
      settled(g,true,x,y,round(2+6*snow+(p.n>>5&3)))
    }
  }
  if(!rain)return
  const {points,runs}=poolsAt(data,rain)
  g.globalAlpha=.37+.31*rain
  for(const {p,radius} of points){
    const x=l+p.x,y=b+p.y
    if(x< -14||x>w+14||y< -4||y>h+4)continue
    settled(g,false,x,y,radius)
  }
  if(!points.length)return
  mirrors(g,v,data,l,b,runs)
  for(const {p,radius} of points){
    const x=l+p.x,y=b+p.y
    if(x< -14||x>w+14||y< -4||y>h+4||q===1&&(p.n&4))continue
    // After the last drop, the surface still catches a sliver of sky.
    const shimmer=sin(t*1.6+p.phase)
    g.fillStyle='#dbf7ff'
    g.globalAlpha=.35+.25*shimmer
    g.fillRect(x+round(radius*.27*shimmer)-1,y,1+(radius>>2),1)
    const k=(t*(.9+(p.n%7)*.1)+p.phase)%1
    if(kind!=='rain'||k>=.72)continue
    const size=round(1+k*(radius-1))
    g.globalAlpha=.9-k
    g.fillStyle='#d5faff'
    g.fillRect(x-size,y,2,1)
    g.fillRect(x+size-1,y,2,1)
    if(radius>5){
      g.fillRect(x-1,y+1,3,1)
      g.fillRect(x-1,y-1,2,1)
    }
    if(k<.27){
      const lift=round(3*sin(k*11))
      g.fillRect(x-size+1,y-lift,1,2)
      g.fillRect(x+size,y-lift-1,1,1)
    }
  }
}

function clouds(g,v){
  const {q,t,cx,cy,h,w,kind}=v
  if(q===1)return
  const mist=kind==='mist'||kind==='snow'
  const wrap=(n,m)=>n-floor(n/m)*m
  const speed=kind==='wind'?12:5
  for(let i=0;i<q*2;i++){
    const depth=i%2?.68:1.19
    const x=round(wrap(i*327+t*speed*depth-cx*depth,w+320))-160
    const y=round(wrap(i*229+6*sin(t*.21+i)-cy*depth,h+130))-65
    // Stepped cloud shadows, with a thin silver edge in low fog.
    g.fillStyle=mist?'#c1e3ff':'#241847'
    g.globalAlpha=mist?.065:.047
    for(let j=-7;j<=7;j++){
      const r=round((103-j*j*1.86)*depth)
      const a=x-r+round(14*sin(i+j*.45+t*.3))
      g.fillRect(a,y+j*4,2*r,4)
    }
    if(mist){
      g.globalAlpha=.12
      g.fillRect(x-53,y-16,49,1)
      g.fillRect(x-9,y-17,21,1)
    }
  }
}

// Called on the native ground pass, below shadows, sprites and the night mask.
// Read only already painted regions. No terrain generation happens per frame.
export function paintEnvironment(g,game,w,h,ox,oy,list,q=2,kind=weather(game.s),lightCache,visible){
  const {s}=game
  if(s.inside||!s.continent)return
  const m=s.minutes%1440
  const wading=!(game.dash>0)&&list.some(item=>item.o.kind==='hero')&&game.ground==='water'
  const v={w,h,q,list,s,kind,night:m<360||m>=1080,...deposits(s,kind),
    breeze:reduced?.matches?0:weatherLayers(s).reduce((n,l)=>n+l.opacity*l.wind*l.direction,0),
    tracks:[],pressure:q>1&&!reduced?.matches&&game.fx?pressureWaves(game.fx,ox,oy):[],
    wading,boat:wading&&canSail(game,'water'),face:game.walking&&!reduced?.matches&&game.face,
    heroX:ox+s.x,heroY:oy+s.y,cx:s.i*W-ox,cy:s.j*H-oy,
    t:reduced?.matches?0:floor(game.time*(q===1?8:18))/(q===1?8:18)}
  if(q>1&&!reduced?.matches&&game.fx)for(const o of game.fx){
    if(o.surface!=='grass'&&o.surface!=='moss')continue
    const age=(o.ttl-o.life)/.5
    if(age<1)v.tracks.push({x:o.x+ox,y:o.y+oy,push:4*(1-age)*cos(2.9*age)})
  }
  g.save()
  g.imageSmoothingEnabled=false
  const tiles=[]
  if(visible){
    for(const tile of visible){
      const ink=surfacePalette(tile.z)
      if(!ink)continue
      tile.data=habitat(ink,tile.z)
      tiles.push(tile)
    }
  }else for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const l=ox+i*W-W/2,b=oy+j*H-H/2
    if(l>=w||l+W<=0||b>=h||b+H<=0)continue
    const z=i||j?game.at(s.i+i,s.j+j):game.zone
    const ink=surfacePalette(z)
    if(!ink)continue
    tiles.push({z,l,b,data:habitat(ink,z)})
  }
  waterLight(g,v,tiles,spans,lightCache)
  for(const {data,z,l,b} of tiles){
    if(data.waves.length){
      waterBed(g,v,data,l,b)
      ridges(g,v,data,l,b)
      mirrors(g,v,data,l,b)
      waterlight(g,v,data,l,b)
      waterSurface(g,v,data,l,b,streak)
    }
    precipitation(g,v,data,l,b)
    plants(g,v,data,l,b)
    if(z.type==='harbor'&&z.portStyle&&z.plaza){
      const [px,py,a]=z.plaza
      const x=round(l+W/2+px+a+6),y=round(b+H/2+py+2)
      if(x< -26||x>w||y< -8||y>h+8)continue
      // Sweep the three inlaid arrows towards the berth. The beacons
      // stay with the paving even after the player flies Moth away.
      g.globalAlpha=1
      g.fillStyle=surfaceStyle(z).glow
      const j=2-floor(v.t*3)%3
      for(let i=-4;i<=4;i++)g.fillRect(x+j*8+abs(i),y+i,2,1)
    }
  }
  clouds(g,v)
  g.restore()
}

import {cavernTile} from './caverns.js'
import {depthAt} from '../caverns.js'
import {continent,landscape,terrainBlock} from './continents.js'
import {paving as paved} from '../districts.js'

// Native-resolution backgrounds for a 560 × 440 world cell.
const W=560,H=440,X=280,Y=220,RX=218,RY=134,STEPS=2048
const TAU=Math.PI*2

function randomStream(seed) {
  let state=(seed^0x26bf79a3)>>>0
  return n=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(state*(n/4294967296))
  }
}

// Combine rings of smooth noise at different scales. The minimum radius
// preserves the ellipse used for spawning encounters on each island.
function makeProfile(seed,interior) {
  const rng=randomStream(seed)
  const radial=new Float32Array(STEPS)
  const dungeon=interior==='dungeon'
  radial.fill(interior?1.073:1.123)
  for(const [count,amplitude] of [[8,.06],[15,.042],[29,.032],[49,.021],[89,.014],[153,.009],[309,.005]]) {
    const ring=Float32Array.from({length:count},()=>rng(2001)*.001-1)
    for(let i=0;i<STEPS;i++) {
      const u=i/STEPS*count, j=u|0, f=u-j, t=f*f*(3-2*f)
      radial[i]+=(ring[j]*(1-t)+ring[(j+1)%count]*t)*amplitude*(dungeon ? .26 : 1)
    }
  }
  for(let i=0;i<STEPS;i++) {
    const a=TAU*i/STEPS
    if(dungeon) radial[i]/=(Math.cos(a)**6+Math.sin(a)**6)**(1/6)
    radial[i]=Math.max(1.014,Math.min(dungeon?1.38:1.208,radial[i]))
  }
  return radial
}

// This small cache contains only immutable outlines, independent of rendering
// order, saved state and random streams used for decoration.
const profiles=new Map()
function profile(seed,interior) {
  const key=(seed>>>0)*3+(interior==='dungeon'?2:interior?1:0)
  if(!profiles.has(key)) {
    if(profiles.size>=24) profiles.delete(profiles.keys().next().value)
    profiles.set(key,makeProfile(seed,interior))
  }
  return profiles.get(key)
}

const angleIndex=(x,y)=>(Math.round(Math.atan2(y,x)*(STEPS/TAU))+STEPS)&(STEPS-1)
export function walkable(x,y,seed,interior='',z) {
  if(z?.cavern)return depthAt(z.cavern,x,y)>=3
  if(z?.moon)return Math.abs(x)<269&&Math.abs(y)<204
  if(z?.cabin)return Math.abs(x)<=188&&y>=-87&&y<=110
  if(z?.shop)return Math.abs(x)<=138&&y>=-33&&y<=94
  if(!(x>=-X && x<X && y>=-Y && y<Y)) return false
  if(z?.continent&&!interior) return !terrainBlock(z,x,y)
  if(!interior && (Math.abs(x)<=16 || Math.abs(y)<=16)) return true
  const u=x/RX,v=y/RY,r2=u*u+v*v
  if(r2<=1) return true
  const limit=profile(seed,interior)[angleIndex(u,v)]
  return r2<=limit*limit
}

// Store polar coordinates once so generating further tiles takes no atan2s.
let angles,radii
function preparePolar(){
  if(angles)return
  angles=new Uint16Array(W*H)
  radii=new Float32Array(W*H)
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
    const i=y*W+x,u=(x-X)/RX,v=(y-Y)/RY
    angles[i]=angleIndex(u,v)
    radii[i]=Math.sqrt(u*u+v*v)
  }
}

// Dark to light ramps. The final three colours of each ground ramp form
// the worn footpaths. Rock faces sit behind the grass lip.
function colors(s) {
  return s.split(' ').map(str=>{
    const rgb=parseInt(str,16)
    return (0xff000000|(rgb&255)<<16|(rgb&65280)|rgb>>>16)>>>0
  })
}
const ink=colors('21182f')[0]
const surfaces=[
  '254c48 357151 519258 73ad57 89be5f a3cb69 c7e17d e9f596 b8875b d6a76d e7bf80',
  '461d39 752639 963337 a9403c bc4a3d c95341 e06b41 ff974f ca6644 db7447 ec8e4d',
  '685779 9b708b c08f96 d9ba99 e9cd9f f6daab ffe8b7 fff7ce e5ae89 f3be92 ffcda2',
  '242043 312350 453069 523876 5c4083 674b8f 7a57a0 9568b9 654c91 70599c 8869b2',
  '211b35 29233f 342d4c 423650 493e5d 534666 625379 70618d 554967 605173 6a5a7a',
  '17182d 22213b 2d2b49 393855 434163 4b4a70 605b83 786ca0 4c4a70 53527c 625d89'
].map(colors)
const faces=[
  '202035 343043 514351 695759 876f62 a79071 cfb386 ffe4a5',
  '201727 341b30 512035 752b39 90333c b84b3a ff7b32 ffea73',
  '302440 4b3760 665074 806084 9a7694 c8909e ffb490 fff1a8',
  '171329 261837 33204a 45295d 55306d 6e3d87 8a61b2 b994ec',
  '141326 20192f 2b203e 3d3053 503e64 5b5373 797094 a19aad',
  '121227 1f1b35 282340 3e3759 463c62 5f537a 776591 a390b3'
].map(colors)
const accents=[
  '283054 305470 2f898a 5fc9a4 9cebc1 fff7c6 ffda69 ff9e44',
  '381d3d 712748 c64b41 ff763d ffbe56 fffbb6 ffd966 ff8734',
  '584477 7b6bab 689bbe 78cecf c1f4dd fffbe1 ff9873 df6869',
  '332051 51376d 8a54b7 d46deb f5abf7 fde3ff 7ef7fb 6ecbea',
  '24234c 3c4173 3f7698 45c3cf 86f8e6 dcffff ffde8c ea7c84',
  '2d225a 543777 8546b3 b567df e894ff ffe0ff 93f3ea 658aea'
].map(colors)
const timber=colors('3e2539 633040 89424c aa5b52 c97958 e49766 f7c583 fff2b3')
const beach=colors('a44e5e d57a60 eba66d facb83 ffdf9c fff0b4 fffad8')
const water=colors('25587c 297e9c 299bad 37b9b8 5ad7c4 88e7d4 bbf8df fffcd9')
const paving=colors('77485a 94596a b97a74 db9382 f6b88c')
const moonrock=colors('4f497e 655aa3 8685c8 a8b0e8 ddf1ff')
const minerals=colors('3d4266 46597a 596f90 638da6 89d1dd')

// Each material occupies one byte per cell. Sound queries use the exact
// ground layer, independently of flowers, shadows and the objects above it.
const materials=['grass','dirt','stone','sand','water','moonstone','wood','ash','moss','crystal','snow','gravel']
const material=Object.fromEntries(materials.map((name,i)=>[name,i]))
const soil=[material.grass,material.ash,material.snow,material.moss,material.gravel,material.stone]
const materialMaps=new Map()
const mapKey=(seed,palette,harbor)=>(seed>>>0)*16+palette*2+(harbor?1:0)
const terrainType=(realm,interior)=>interior==='cave'?4:interior?5:realm

function painter(pixels) {
  function p(x,y,c) {
    if(x>=0&&x<W&&y>=0&&y<H) pixels[x+y*W]=c
  }
  function rect(x,y,w,h,c) {
    const l=Math.max(0,x),r=Math.min(W,x+w)
    if(l>=r) return
    for(let j=Math.max(0,y),end=Math.min(H,y+h);j<end;j++) pixels.fill(c,j*W+l,j*W+r)
  }
  function line(x,y,xx,yy,c) {
    const n=Math.max(Math.abs(xx-x),Math.abs(yy-y),1)
    for(let i=0;i<=n;i++) p(Math.round(x+(xx-x)*i/n),Math.round(y+(yy-y)*i/n),c)
  }
  function oval(x,y,a,b,c) {
    for(let j=-b;j<=b;j++) {
      const r=Math.floor((a+.5)*Math.sqrt(1-(j/(b+.5))**2))
      rect(x-r,y+j,r*2+1,1,c)
    }
  }
  return {p,rect,line,oval}
}

// Interpolate shaded patches on a coarse grid. Using fixed per-axis sample
// intervals gives wide clumps of overlapping blades instead of white noise.
function noiseField(rng) {
  const field=new Float32Array(W*H)
  for(const [dx,dy,amp] of [[43,25,1.3],[15,9,.7],[6,4,.46],[3,2,.26]]) {
    const stride=Math.ceil(W/dx)+1, height=Math.ceil(H/dy)+1
    const table=Float32Array.from({length:stride*height},()=>amp*(rng(2001)*.001-1))
    for(let y=0;y<H;y++) {
      const a=(y/dy|0)*stride, f=y%dy/dy
      let prev=table[a]*(1-f)+table[a+stride]*f
      for(let x=0,k=a+1;x<W;x+=dx,k++) {
        const next=table[k]*(1-f)+table[k+stride]*f
        const delta=(next-prev)/dx
        for(let i=0;i<dx&&x+i<W;i++) field[y*W+x+i]+=prev+delta*i
        prev=next
      }
    }
  }
  return field
}

// Curves approach the origin and both bridge landings on the centre line.
function track(size,phase,amplitude,landing) {
  return Float32Array.from({length:size*2},(_,i)=>{
    const n=(i-size)/size
    const fade=Math.min(1,Math.max(0,(landing-Math.abs(i-size))/44))
    return Math.sin(Math.PI*n)*Math.sin(phase+9*n)*amplitude*fade
  })
}
function surface(g,seed,interior) {
  preparePolar()
  const {pixels,rng,grass,rock,distance,road,top,bottom,floor,palette}=g
  const ring=profile(seed,interior)
  const cloud=noiseField(rng)
  const horizontal=track(X,rng(628)/100,14,214)
  const vertical=track(Y,rng(628)/100,interior?3:21,130)
  for(let y=0;y<H;y++) for(let x=0,i=y*W;x<W;x++,i++) {
    const d=(ring[angles[i]]-radii[i])*RY
    distance[i]=d
    if(d<0) continue
    if(top[x]>y) top[x]=y
    bottom[x]=y
    const n=cloud[i]
    const dx=Math.abs(x-X-vertical[y]),dy=Math.abs(y-Y-horizontal[x])
    const intersection=interior?dx:Math.min(dy*1.35,dx,Math.sqrt(dx*dx+dy*dy*1.5)-8)
    const edge=intersection-12+n*5+(rng(7)-3)*.65
    road[i]=edge
    floor[i]=interior ? (edge<0?material.stone:soil[palette]) : edge<0?material.dirt:soil[palette]
    let c=grass[n<-.96?2:n<-.46?3:n>.9?6:n>.43?5:4]
    if(edge<0) c=grass[edge>-4||n>.38?8:n<-.55?10:9]
    else if(edge<3 && rng(5)>2) c=grass[8]
    if(interior) {
      if(d<15) c=grass[Math.max(0,Math.min(3,Math.floor(d/4+n)))]
      if(interior==='dungeon') {
        const yy=y%14,xx=(x+(y%28<14?0:11))%22
        if(yy===0||xx===0) c=grass[d<12?0:2]
        else if((yy===1||xx===1)&&d>12 && n>-.25) c=grass[6]
      }
    } else if(d<7 && edge>2) {
      const lip=d+n*1.9+rng(3)*.4
      if(lip<1) c=rock[2]
      else if(lip<2.1) c=grass[y<Y?7:1]
      else if(lip<4.2) c=grass[y<Y?6:3]
    }
    pixels[i]=c
  }
}

// The shoreline and the water share a slightly irregular contour. Keeping
// the foam and short reflected highlights horizontal gives the water depth.
function oasis(g,rng,cx,cy,a,b) {
  const {floor,pixels,road,distance,p,rect,line}=g
  const phase=rng(628)*.01
  for(let y=cy-b-5;y<=cy+b+5;y++) for(let x=cx-a-6;x<=cx+a+6;x++) {
    const i=y*W+x
    if(road[i]<1||distance[i]<7) continue
    const dx=(x-cx)/a,dy=(y-cy)/b,angle=Math.atan2(dy,dx)
    const curve=Math.sin(3*angle+phase)*.086+Math.cos(5*angle-phase)*.061+Math.sin(9*angle)*.03
    const depth=(1-Math.sqrt(dx*dx+dy*dy)+curve)*b
    if(depth<rng(10)*.19-1) continue
    const wet=depth-6.2+Math.sin(2*angle)*.8+Math.sin(11*angle+phase)*.48
    if(wet<0) {
      floor[i]=material.sand
      const tone=depth<.5?1:depth<1.6?2:wet>-.8?6:wet>-1.9?5:rng(4)?4:3
      pixels[i]=beach[rng(12)?tone:Math.max(1,tone-2)]
      continue
    }
    floor[i]=material.water
    const l=wet+Math.sin(x*.31-y*.83)*.57+Math.sin(y*.73)*.4
    const tone=l<.45?6:l<1.8?5:l<3?4:l<5?3:l<8?2:1
    pixels[i]=water[tone]
  }
  for(let n=0;n<45;n++) {
    const x=cx+rng(2*a)-a,y=cy+rng(2*b)-b,i=y*W+x
    if(floor[i]===material.water) {
      const length=2+rng(7),tone=rng(3)===0?6:4
      for(let j=0;j<length&&floor[i+j]===material.water;j++) p(x+j,y,water[tone])
      if(rng(3)===0&&floor[i-W+1]===material.water) p(x+1,y-1,water[7])
    } else if(floor[i]===material.sand) {
      rect(x,y,2,1,beach[2]);p(x,y-1,beach[6])
    }
  }
  for(const [x,y] of [[cx-7,cy+3],[cx+10,cy-5]]) {
    rect(x-4,y,3,1,water[5]);rect(x+3,y,3,1,water[5])
    rect(x-2,y+1,6,1,water[6]);rect(x-1,y-1,4,1,water[4])
    p(x+3,y+1,water[7])
  }
  // Reed clusters at the far and near bank.
  for(const s of [-1,1]) {
    const x=cx+Math.round(s*a*.52)
    let y=cy+s*(b+3)
    while(y!==cy&&floor[y*W+x]!==material.water) y-=s
    for(let i=0;i<5;i++) {
      const u=x+i*2-4,v=y+s+rng(3),h=3+rng(6)
      const tip=u+(i-2)
      line(u,v,tip,v-h,water[0]);line(u+1,v,tip+1,v-h+1,water[3])
      if(i%2!==0) {rect(tip,v-h-1,2,3,beach[0]);p(tip,v-h-1,beach[4])}
    }
    rect(x-3,y+2,6,1,water[4]);rect(x-1,y+2,3,1,water[6])
  }
}

function outcrop(g,rng,cx,cy,type) {
  const {floor,pixels,distance,road,p,rect}=g
  const tint=type===material.moonstone?moonrock:type===material.crystal?minerals:paving
  // Splinter each outcrop into irregular, overlapping low facets.
  const width=15+rng(10),height=9+rng(5)
  const facets=[]
  for(let n=0;n<19;n++) {
    const theta=n*2.4, radius=Math.sqrt(n/19)
    const x=cx+Math.round(Math.cos(theta)*width*radius),y=cy+Math.round(Math.sin(theta)*height*radius)
    const a=3+rng(4)+(n<8?3:0),b=2+rng(2)+(n<8?2:0)
    facets.push({x,y,a,b})
  }
  facets.sort((a,b)=>a.y-b.y)
  for(const {x,y,a,b} of facets) {
    const tilt=rng(5)-2,shade=rng(3)===0?1:2
    for(let v=-b;v<=b;v++) {
      const span=a-Math.floor(Math.max(0,Math.abs(v)-b*.3)*1.5)
      const offset=Math.round(v/b*tilt)
      for(let u=-span;u<=span;u++) {
        const i=(y+v)*W+x+u+offset
        if(distance[i]<8||road[i]<2) continue
        const tone=v===b?0:v===-b||u===-span?3:u===span||v===b-1?1:shade
        pixels[i]=tint[tone]
        floor[i]=type
      }
    }
    if(floor[(y-b)*W+x]!==type) continue
    rect(x-1,y-b,2+rng(3),1,tint[3]);p(x-1,y-b,tint[4])
    if(rng(4)===0&&type!==material.stone) {
      rect(x-1,y,3,1,tint[3]);rect(x,y-1,1,3,tint[4])
    }
  }
}

function groundFeatures(g,seed,interior,harbor) {
  const {floor,palette}=g
  const rng=randomStream(seed^0xb7e15163)
  const type=palette===4?material.crystal:palette>1?material.moonstone:material.stone
  for(const [sx,sy] of [[-1,1],[1,-1],[-1,-1],[1,1]]) {
    if(harbor&&sx===1&&sy===1) continue
    if(!interior&&rng(4)===0&&sx>0) continue
    outcrop(g,rng,X+sx*(55+rng(90)),Y+sy*(36+rng(43)),type)
  }
  if(interior) {
    for(const [cy,r] of [[Y-72,28],[Y+95,16]]) {
      for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++) {
        if((x/r)**2+(y/(r*.6))**2<=1) floor[(cy+y)*W+X+x]=material.crystal
      }
    }
  } else {
    if(harbor) oasis(g,rng,X+63,Y+58,34,19)
    else if(rng(5)<2) {
      const x=X+(rng(2)?1:-1)*(78+rng(49))
      const y=Y+(rng(2)?1:-1)*(44+rng(21))
      oasis(g,rng,x,y,27+rng(12),15+rng(6))
    }
    for(let x=-16;x<=16;x++) {
      for(let y=-Y;y<Y;y++) if(Math.abs(y)>=130) floor[(Y+y)*W+X+x]=material.wood
      for(let u=-X;u<X;u++) if(Math.abs(u)>=214) floor[(Y+x)*W+X+u]=material.wood
    }
  }
  if(materialMaps.size>=16) materialMaps.delete(materialMaps.keys().next().value)
  materialMaps.set(mapKey(seed,palette,harbor),floor)
}

function cliffs(g,interior) {
  const {p,rect,line,oval,bottom,rock,acc,grass,rng,distance}=g
  for(let start=0;start<W;) {
    const width=7+rng(23),depth=(interior?7:22)+rng(interior?6:23)
    const facet=(width*.35)|0, left=2+rng(3), tip=rng(width)
    for(let i=0,x=start;i<width&&x<W;i++,x++) {
      const y=bottom[x]
      if(!y) continue
      const span=Math.min(H-y-4,Math.max(3,depth-Math.floor(Math.abs(i-tip)*.85)+rng(3)))
      const cap=5+rng(3)+Math.floor(Math.sin(x*.48)*1.5)
      const tone=i===0||i===width-1?1:i<facet?left+1:i<width*.72?left:left-1
      for(let j=1;j<=span;j++) {
        let level=tone-(j>span*.55?1:0)-(j>span*.82?1:0)
        if(j>span-2) level=0
        else if(j>cap+3&&j<span*.7&&rng(30)===0) level++
        else if(j<3) level=3
        else if(j<=cap) level=4
        else if(j<=cap+2) level=1
        p(x,y+j,rock[Math.max(0,level)])
      }
      if(interior) continue
      if(i===facet) line(x,y+cap+2,x,y+Math.floor(span*.7),rock[1])
      if(i===tip && span>30 && rng(3)===0) {
        const yy=y+span+4
        if(yy<H-3) {oval(x,yy,2,2,rock[0]);rect(x-1,yy-1,2,1,rock[4])}
      }
      if(rng(4)===0) {
        const tail=1+rng(4)
        rect(x,y,1,tail,grass[2])
        p(x,y+tail,rock[2])
      }
    }
    start+=width
  }
  if(interior) return
  // Streaks of mineral, exposed roots and leafy hanging vines.
  for(let i=0;i<118;i++) {
    const x=X-239+rng(478),y=bottom[x]
    if(!y||Math.abs(x-X)<20) continue
    const len=2+rng(8)
    for(let j=0;j<len;j++) {
      const k=x+j,yy=bottom[k]
      if(!yy||Math.abs(y-yy)>3) break
      p(k,yy+4,rock[5]);p(k,yy+3,rock[6])
    }
  }
  for(let i=0;i<37;i++) {
    const x0=40+rng(480),y=bottom[x0]-1
    if(y<Y || Math.abs(x0-X)<24) continue
    let x=x0
    const vine=rng(5)>1, end=Math.min(H-4,y+9+rng(40))
    for(let j=y;j<=end;j++) {
      if(j%4===0) x+=rng(3)-1
      if(distance[j*W+x]>4) break
      rect(x-1,j,3,1,rock[0])
      p(x,j,vine?acc[1]:rock[4])
      if(vine&&j%3===0) {
        const s=rng(2)?1:-1
        line(x+s,j,x+3*s,j-1,acc[2])
        line(x+s,j+1,x+2*s,j+1,acc[1])
        p(x+2*s,j,acc[3])
        if(rng(5)===0) p(x+3*s,j-1,acc[4])
      }
    }
  }
}

function tuft(g,x,y,h,c1,c2) {
  const {p,rect,line}=g
  rect(x-2,y,5,1,c1)
  line(x,y,x-1,y-h,c1)
  line(x-1,y,x-3,y-h+1,c1)
  line(x+1,y,x+3,y-h+1,c1)
  p(x-3,y-h,c2);p(x+3,y-h,c2);p(x-1,y-h-1,c2)
}

function flagstone(g,x,y,a,b,bright=false) {
  const {p,rect,grass,rng}=g
  rect(x-a+1,y-b,2*a-1,2*b+2,grass[3])
  rect(x-a,y-b+1,2*a+1,2*b-1,grass[3])
  rect(x-a+1,y-b,2*a-1,2*b,grass[bright?10:6])
  rect(x-a+1,y-b,1+rng(a+1),1,grass[7])
  p(x-a,y-b+1,grass[7])
  if(a>3) p(x+a-2,y,grass[bright?9:5])
}

function traces(g,realm) {
  const {p,rect,line,acc,grass,rock,distance,road,rng}=g
  for(let i=0;i<80;i++) {
    let x=25+rng(W-50),y=45+rng(H-90)
    if(distance[y*W+x]<25||road[y*W+x]<15) continue
    if(realm===1) {
      // Narrow incandescent fissures in the cinder flats.
      for(let j=0;j<4;j++) {
        const u=x+rng(11)-5,v=y+2+rng(4)
        line(x-1,y,u-1,v,grass[0]);line(x+1,y,u+1,v,grass[1])
        line(x,y,u,v,j===3?rock[5]:rock[6]);p(x,y,rock[7])
        if(j===1) line(x,y,x-5,y+2,grass[1])
        x=u;y=v
      }
    } else if(realm===2) {
      // White and gold feathers.
      const s=rng(2)?-1:1
      line(x,y,x+s*6,y-2,grass[2])
      line(x,y-1,x+s*6,y-3,acc[5])
      rect(x+2*s-1,y-2,3,1,acc[5])
      p(x+3*s,y-1,grass[7]);p(x+5*s,y-4,acc[5])
    } else if(realm===3) {
      // Scattered cold star fragments.
      rect(x-2,y,5,1,acc[7]);rect(x,y-2,1,5,acc[6])
      p(x,y,acc[5]);p(x+3,y+3,acc[3]);p(x-5,y+1,acc[6])
    }
  }
}

function details(g,interior) {
  const {rng,p,rect,road,distance,grass,acc,oval}=g
  // Broken clumps of brighter and darker ground and pebbles.
  for(let i=0;i<2600;i++) {
    const x=6+rng(W-12),y=6+rng(H-12),j=y*W+x
    if(distance[j]<4) continue
    const trail=road[j]<0
    const dark=grass[trail?8:3],light=grass[trail?10:6]
    const width=1+rng(4)
    rect(x,y,width,1,rng(2)?dark:light)
    if(rng(4)===0) {
      p(x-1,y-1,dark);p(x+width+1,y,light)
      rect(x+2,y+2,rng(3)+1,1,dark)
    }
  }
  for(let i=0;i<178;i++) {
    const x=12+rng(W-24),y=12+rng(H-24),j=y*W+x
    if(distance[j]<9) continue
    if(road[j]<-3) {
      flagstone(g,x,y,3+rng(4),1+rng(2),true)
      if(rng(3)) flagstone(g,x-4,y+4,2,1,true)
    } else if(rng(4)===0) {
      flagstone(g,x,y,2+rng(3),1+rng(2))
      flagstone(g,x+5,y+2,1,1)
    }
  }
  if(interior) return
  for(let i=0;i<545;i++) {
    const x=5+rng(W-10),y=5+rng(H-10),j=y*W+x
    if(distance[j]<1||road[j]<1) continue
    const contrast=rng(10)===0
    const dark=contrast?acc[1]:grass[2],light=contrast?acc[3]:grass[7]
    tuft(g,x,y,2+rng(3),dark,light)
    if(rng(3)===0) {
      tuft(g,x-6,y+2,2+rng(2),grass[3],grass[6])
      tuft(g,x+5,y-2,2,grass[2],grass[7])
    }
  }
  // Pinprick stars of colour in small, irregular flower patches.
  for(let i=0;i<86;i++) {
    const cx=18+rng(W-36),cy=15+rng(H-30)
    if(distance[cy*W+cx]<9||road[cy*W+cx]<5) continue
    const flower=acc[5+rng(2)],n=2+rng(5)
    for(let k=0;k<n;k++) {
      const x=cx+rng(15)-7,y=cy+rng(9)-4
      if(distance[y*W+x]<3) continue
      if(rng(3)===0) {
        oval(x,y+1,2,1,grass[2]);rect(x-1,y,3,1,flower)
        p(x,y-1,flower);p(x,y,acc[7]);p(x+1,y+1,acc[3])
      } else {
        rect(x,y+1,2,1,grass[2]);rect(x,y,2,1,flower)
      }
    }
  }
  // A ragged, highlighted rim prevents the edge looking vector-smooth.
  for(let x=5;x<W-5;x++) {
    const y=g.top[x],b=g.bottom[x]
    if(!b||Math.abs(x-X)<19) continue
    if(rng(3)===0) tuft(g,x,y+1,2+rng(4),grass[3],grass[7])
    if(rng(3)===0) tuft(g,x,b-1,2+rng(3),grass[2],grass[6])
  }
}

function bridge(g,vertical,sign) {
  const {p,rect,line,rng}=g,t=timber,end=vertical?Y:X
  const start=vertical?130:214
  // Draw in board coordinates, with each plank running across the path.
  const at=(u,v,c)=>vertical?p(X+v,Y+sign*u,c):p(X+sign*u,Y+v,c)
  for(let u=start;u<=end;u++) for(let v=-17;v<=17;v++) at(u,v,ink)
  for(let u=start;u<end;u+=6) {
    const a=16+rng(3),b=16+rng(3),shade=3+rng(2),grain=rng(14)-9
    for(let i=0;i<6;i++) {
      for(let v=-a;v<=b;v++) {
        let tone=i===0?0:i===1?6:i===5?1:shade
        if(Math.abs(v)>13) tone=Math.max(tone-2,0)
        if(i===2 && v<grain+5) tone=5
        if(i===4 && v>grain+4) tone=2
        if(v===-a||v===b) tone=0
        at(u+i,v,t[tone])
      }
    }
    for(const side of [-1,1]) {
      at(u+2,side*12,t[0]);at(u+3,side*12,t[6])
      at(u+2,side*11,t[1])
    }
  }
  // Rope handrails sag between capped timber posts. Equal spacing at both
  // ends lets each island draw half of a continuous crossing.
  const span=vertical?30:22
  for(const s of [-1,1]) {
    const v=s*17
    for(let u=start;u<=end;u++) {
      const arc=Math.round(4*Math.sin(Math.PI*((u-start)%span)/span))
      const x=vertical?X+v+s*arc:X+u*sign,y=vertical?Y+u*sign:Y+v-7+arc
      if(vertical) {
        rect(x-1,y,3,1,t[0]);p(x,y,t[u%4===0?4:6])
      } else {
        rect(x,y-1,1,3,t[0]);p(x,y,t[u%4===0?4:6])
      }
    }
    for(let u=start;u<=end;u+=span) {
      const x=vertical?X+v:X+u*sign,y=vertical?Y+u*sign:Y+v
      if(u===end&&vertical) continue
      rect(x-3,y-10,7,13,ink);rect(x-2,y-9,5,11,t[1])
      rect(x-2,y-9,2,10,t[4]);rect(x-2,y-10,5,2,t[5]);rect(x-2,y-10,4,1,t[7])
      line(x-2,y-6,x+2,y-5,t[5]);line(x-2,y-4,x+2,y-3,t[6])
      p(x-1,y-9,t[2])
    }
  }
}

function gemShard(g,x,y,h,s) {
  const {line,p,rect,acc}=g
  const r=Math.max(2,Math.round(h/4))
  for(let k=0;k<h;k++) {
    const xx=x+Math.round(k*s/h), width=Math.min(r,h-k)
    rect(xx-width,y-k,2*width+1,1,ink)
    rect(xx-width+1,y-k,width-1,1,acc[k>h-r?4:2])
    rect(xx,y-k,width,1,acc[k>h-r?3:1])
    p(xx,y-k,acc[k>2?3:2])
  }
  line(x-r+1,y-3,x+s-r+1,y-h+r,acc[3])
  p(x+s,y-h+1,acc[5]);p(x+s,y-h+r,acc[5])
}

function room(g,interior) {
  const {top,distance,p,rect,line,oval,rng,rock,acc,grass}=g
  const keep=interior==='dungeon'
  // The wall rises behind the walkable northern edge. Its foreground
  // counterpart is only a narrow rim, leaving the player visible.
  for(let x=0;x<W;x++) {
    if(!g.bottom[x]) continue
    const y=top[x],height=keep?35:22+Math.round(7*Math.sin(x*.09))+rng(5)
    rect(x,y-height,1,height+2,rock[0])
    rect(x,y-height+2,1,height-4,rock[2])
    if(keep) {
      for(let k=0;k<4;k++) {
        const col=(x+8*(k%2))%16
        const yy=y-32+k*8
        rect(x,yy,1,7,rock[col?3:1])
        p(x,yy,rock[col?5:1])
      }
      rect(x,y-height+1,1,2,rock[6])
      if(x%53<8) {
        rect(x,y-34,1,38,rock[x%53<2?5:1])
        rect(x,y-34,1,3,rock[4]);rect(x,y-1,1,3,rock[4])
      }
    } else {
      rect(x,y-height+1,1,3,rock[4])
      rect(x,y-height+5,1,Math.floor(height/2),rock[x%9<3?2:3])
    }
  }
  for(let i=0;i<108;i++) {
    const x=18+rng(W-36),y=top[x]
    if(y===H||keep) continue
    const a=3+rng(10),b=4+rng(17)
    oval(x,y-12,a,b,rock[0]);oval(x,y-13,a-1,b-2,rock[2])
    oval(x-1,y-13,a-2,b-3,rock[3])
    line(x-a+2,y-14,x-1,y-11-b,rock[5])
  }
  for(let x=0;x<W;x++) {
    if(!g.bottom[x]) continue
    for(let y=top[x];y<=g.bottom[x];y++) {
      const d=distance[y*W+x]
      if(d<0||d>6) continue
      if(d<1) p(x,y,ink)
      else if(d<2) p(x,y,rock[4])
      else if(d<4) p(x,y,rock[3])
    }
  }
  // Crystal outcrops around shadowed edges.
  for(let k=0;k<30;k++) {
    const a=k*TAU/30+rng(12)*.01
    let x,y
    for(let r=.96;r<1.42;r+=.008) {
      x=X+Math.round(Math.cos(a)*RX*r)
      y=Y+Math.round(Math.sin(a)*RY*r)
      if(distance[y*W+x]<6) break
    }
    oval(x,y,10,3,rock[0])
    gemShard(g,x,y,10+rng(15),rng(7)-3)
    gemShard(g,x-5,y+1,6+rng(8),-3)
    gemShard(g,x+5,y+1,5+rng(7),4)
  }
  for(const [y,r] of [[Y-72,28],[Y+95,16]]) {
    oval(X,y,r+3,Math.floor(r*.6)+3,rock[0])
    oval(X,y,r+2,Math.floor(r*.6)+1,rock[4])
    oval(X,y,r,Math.floor(r*.6),rock[1])
    oval(X,y,r-2,Math.floor(r*.6)-1,acc[2])
    oval(X,y,r-3,Math.floor(r*.6)-2,grass[3])
    for(let j=0;j<12;j++) {
      const a=j*TAU/12
      const x=X+Math.round(Math.cos(a)*(r-5)), yy=y+Math.round(Math.sin(a)*(r*.6-4))
      p(x,yy,acc[4]);p(x+1,yy,acc[3])
    }
  }
}

function ground(seed,realm,interior,pixels) {
  const palette=terrainType(realm,interior)
  const g={
    ...painter(pixels),pixels,rng:randomStream(seed+971),palette,floor:new Uint8Array(W*H),
    grass:surfaces[palette],rock:faces[palette],acc:accents[palette],
    distance:new Float32Array(W*H),road:new Float32Array(W*H),
    top:new Uint16Array(W).fill(H),bottom:new Uint16Array(W)
  }
  surface(g,seed,interior)
  return g
}

export function surfaceAt(x,y,seed,realm=0,interior='',harbor=false,z) {
  if(z?.cavern)return z.cavern.ground
  if(z?.moon)return 'moonstone'
  if(z?.cabin)return 'stone'
  if(z?.shop)return ['forge','tower','chapel','bank'].includes(z.shop)?'stone':'wood'
  if(z?.streets&&paved(z,x,y)){
    if(z.continent&&!interior){
      const material=landscape(z,x,y)
      if(material==='wood'||material==='water')return material
    }
    return z.rural?'dirt':'stone'
  }
  if(z?.continent&&!interior)return landscape(z,x,y)
  const palette=terrainType(realm,interior)
  const key=mapKey(seed,palette,harbor)
  if(!(x>=-X&&x<X&&y>=-Y&&y<Y)) return materials[soil[palette]]
  if(!materialMaps.has(key)) {
    const g=ground(seed,realm,interior,new Uint32Array(W*H))
    groundFeatures(g,seed,interior,harbor)
  }
  const i=(Y+Math.floor(y))*W+X+Math.floor(x)
  return materials[materialMaps.get(key)[i]]
}

export function terrain(seed,realm=0,interior='',harbor=false,z) {
  if(z?.cavern)return cavernTile(z.cavern)
  if(z?.continent&&!interior)return continent(z)
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const ctx=canvas.getContext('2d')
  const image=ctx.createImageData(W,H),pixels=new Uint32Array(image.data.buffer)
  const g=ground(seed,realm,interior,pixels)
  cliffs(g,interior)
  if(!interior&&realm) traces(g,realm)
  details(g,interior)
  groundFeatures(g,seed,interior,harbor)
  if(interior) room(g,interior)
  else for(const sign of [-1,1]) {
    bridge(g,false,sign)
    bridge(g,true,sign)
  }
  ctx.putImageData(image,0,0)
  return canvas
}

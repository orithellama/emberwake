import {areaAt,biomeAt,W,H} from '../world.js'
import {wards} from '../districts.js'
import {streets} from './streets.js'

// All positions here are in world pixels. A zone is just a window into the
// same field, including the small details that cross the window's edges.
const biomes=['meadow','forest','desert','wetlands','highlands','coast','badlands','tundra']
const materials=['grass','moss','sand','snow','gravel','ash','water','dirt','wood','stone','moonstone','crystal']
const soil=[0,1,2,1,4,0,5,3]
const moisture=[0,.03,-.19,.25,-.11,.36,-.16,-.02]
const uplift=[0,0,-.08,-.2,.26,-.1,.19,.07]
const colors=[
  '903855 b9445b d45368 e35d72 eb6875 f4787b ff9987 ffd29b', // rose meadow
  '2e3b52 395065 346b72 3c837b 479980 68af88 93cc90 e1e79b', // woodland
  '95505a b56a55 d58a5d eba764 f9bd72 ffcd84 ffde9c fff1bc', // dunes
  '244257 315665 386c6f 4d8075 659278 8aa883 bccb86 f6dc92', // reed beds
  '4c3a59 654a67 865a6c 9e6d78 ba8176 cf967f eeb792 fdd696', // upland
  '3e5363 4d736a 658c6c 80a76d 9cb96d b6ce88 d3e098 f5edaf', // coastal scrub
  '522438 77313b 963c3c b8493d cd5941 e87243 ff9150 ffc167', // cinder
  '564678 79689b 968bbb aaa8d3 b6c5e1 c8ddec ddedf2 fff9e7', // snow
  '205178 237497 2795ac 33adba 44c8bf 75e0cc a9eedb e3fff0', // water
  'ac5650 d57557 eb8765 f49a6a fcad74 ffbf80 ffd293 fff0b2', // trail
  'b76653 d98651 eba064 faba76 ffce8c ffdb9f ffe8b7 fffbd5', // sand
  '281b36 3d2541 5d3150 794264 935472 ad6a7c d98579 ffa77e', // cliff
  '392246 5c3145 824349 a45d50 c57752 e69360 f5be76 fff4ad', // boards
  '342451 524174 665990 8978b2 a293d2 c2bbec e6dafa fff7dc', // moonstone
  '234652 326163 39746c 458477 4f917c 5da587 88c094 c8e7ae', // orchard lawns
  '512340 702d46 8d394a a4474d b6504d ca6451 e98761 ffc178', // cinder moss
  '647c8f 83a3a8 94b8b2 a2c6bb b4d5c6 c6e1d3 d9eedf ffffe3', // sky mint
  '271e48 362656 413361 4a3e72 574b84 695d97 8b7baf c6add8'  // twilight clover
].map(list=>list.split(' ').map(value=>parseInt(value,16)))
function blend(a,b,t){
  const channel=shift=>Math.round((a>>>shift&255)*(1-t)+(b>>>shift&255)*t)
  return (0xff000000|channel(0)<<16|channel(8)<<8|channel(16))>>>0
}
const seas=[
  colors[8],
  [0x42234e,0x552d63,0x713b76,0x955387,0xb06e95,0xd9909d,0xffbb95,0xffe2a5],
  [0x295594,0x316eb0,0x488dc8,0x57b8d5,0x62dae1,0x8febee,0xc0fbf4,0xf0ffff],
  [0x212049,0x302d67,0x3e3f88,0x4c55a6,0x626acc,0x779fea,0x90dff8,0xddfdf9]
]
const tints=[0,6,7,13].map((r,realm)=>colors.flatMap((ramp,row)=>ramp.map((a,i)=>{
  const weight=row<8?[0,.53,.44,.60][realm]:[0,.23,.15,.45][realm]
  return row===8?blend(seas[realm][i],0,0):blend(a,colors[r][i],weight)
})))
const ocean=8*8,trail=9*8,sand=10*8,cliff=11*8,planks=12*8,lunar=13*8

function hash(seed,x,y){
  let k=Math.imul(x,0x1f123bb5)^Math.imul(y,0x7f4a7c15)^seed
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  k=Math.imul(k^(k>>>16),0x45d9f3b)
  return (k^(k>>>16))>>>0
}
function lerp(a,b,t){return a+(b-a)*t}
function smooth(v){return v*v*(3-2*v)}
function noise(seed,x,y,w,h){
  x/=w;y/=h
  const u=Math.floor(x),v=Math.floor(y),a=smooth(x-u),b=smooth(y-v)
  return lerp(lerp(hash(seed,u,v),hash(seed,u+1,v),a),
    lerp(hash(seed,u,v+1),hash(seed,u+1,v+1),a),b)/2147483648-1
}
function sample(a,b,c,d,x,y){return lerp(lerp(a,b,x),lerp(c,d,x),y)}

// Biomes are read at their climate centres. A warped transition belt
// blends moisture and elevation before the actual shoreline is traced.
const fields=new WeakMap()
function field(z){
  const saved=fields.get(z)
  if(saved)return saved
  const seed=hash(z.worldSeed,z.r,15),realm=z.r
  const zones=new Map(),sites=new Map(),nodes=new Map()
  // Nearby cell offsets fit compact integer keys. The climate calculation
  // reads these maps multiple times per node, including on sparse charts.
  function biome(i,j){
    const key=(i-z.i)*65536+(j-z.j)
    let value=zones.get(key)
    if(value===undefined){
      const b=biomeAt(z.worldSeed,realm,i,j)
      value=Math.max(0,biomes.indexOf(b))
      zones.set(key,value)
    }
    return value
  }
  function site(i,j){
    const key=(i-z.i)*65536+(j-z.j)
    let value=sites.get(key)
    if(value===undefined){
      value=areaAt(z.worldSeed,realm,i,j,true)
      sites.set(key,value)
    }
    return value
  }
  const baseX=noise(seed+16,0,0,126,119)
  const bend=noise(seed+17,0,0,377,256)
  const baseY=noise(seed+18,0,0,202,135)
  const X=z.i*W,Y=z.j*H
  function node(x,y){
    // Lazy 8 × 8 lattice. A single object-placement query touches four
    // points, without allocating a canvas or generating the full zone.
    const key=(x-X)*65536+(y-Y)
    const cached=nodes.get(key)
    if(cached)return cached
    const warpX=noise(seed,x,y,155,131)*80+noise(seed+1,x,y,56,45)*21
    const warpY=noise(seed+2,x,y,168,109)*64+noise(seed+3,x,y,58,39)*18
    const u=(x+warpX)/W,v=(y+warpY)/H,i=Math.floor(u),j=Math.floor(v)
    const a=biome(i,j),b=biome(i+1,j),c=biome(i,j+1),d=biome(i+1,j+1)
    const tx=smooth(u-i),ty=smooth(v-j)
    const wet=sample(moisture[a],moisture[b],moisture[c],moisture[d],tx,ty)
    const height=sample(uplift[a],uplift[b],uplift[c],uplift[d],tx,ty)
    const patch=noise(seed+4,x,y,61,41)
    const grain=noise(seed+5,x,y,21,14)
    const detail=noise(seed+6,x,y,9,8)
    const biomeIndex=tx+patch*.19+grain*.07>.5?
      (ty+grain*.10+patch*.18>.5?d:b):(ty+grain*.10+patch*.18>.5?c:a)
    // A broad basin field cuts through the ridges. Streams follow its own
    // winding contours so continuous rivers run across many zone borders.
    const basin=noise(seed+8,x+warpX*.43,y+warpY*.45,290,210)
    const contour=noise(seed+9,x+warpX*.54,y+warpY*.52,315,256)
    const grit=patch*.092+grain*.045+detail*.019
    const river=Math.abs(contour+patch*.099+grain*.023)-.067-wet*.145
    const coast=.635-wet-basin*.79+grit
    const open=Math.min(river*174,coast*121)
    const ridge=noise(seed+12,x+warpY*.47,y,133,98)*.68+grit*1.52+height-.39
    // Dirt tracks are skewed, displaced bands. Neither has a period of
    // one zone, and the smaller path tapers away into the wilderness.
    const route=x+y*.51+53*(noise(seed+16,x,y,126,119)-baseX)+
      120*(noise(seed+17,x,y,377,256)-bend)+patch*7
    const spur=y-x*.32+82*(noise(seed+18,x,y,202,135)-baseY)+grain*6+31
    const axis1=Math.abs(route-Math.round(route/811)*811)
    const axis2=Math.abs(spur-Math.round(spur/641)*641)
    const trailA=axis1-10-patch*4
    const trailB=axis2-6+Math.max(0,noise(seed+19,x,y,201,253))*31
    const path=Math.min(trailA,trailB)
    // A clear landing is specific to the origin and blends into the same
    // surrounding climate as the rest of the world.
    const startDistance=Math.sqrt(x*x+y*y*2.15)
    let home=213-startDistance+patch*14
    const cellX=Math.round(x/W),cellY=Math.round(y/H)
    const px=x-cellX*W,py=y-cellY*H
    // Protect the inhabited centre and the doorways without diverting an
    // entire river off the region. Outlying houses can meet the tideline.
    const place=site(cellX,cellY)
    let lawn=0
    if(wards.includes(place)){
      // Neighboring districts share continuous parks. Round off the corners
      // where the outskirts meet natural water and unbuilt countryside.
      const ax=Math.abs(px),ay=Math.abs(py)
      const westEast=ax>170&&wards.includes(site(cellX+Math.sign(px),cellY))
      const northSouth=ay>120&&wards.includes(site(cellX,cellY+Math.sign(py)))
      const dx=westEast?96:265-ax,dy=northSouth?96:204-ay
      const bank=Math.min(dx,dy,Math.max(dx,dy)*.28+Math.min(dx,dy)-19)+patch*12
      home=Math.max(home,bank)
      // Fade a tended green into the natural edge instead of laying a
      // rectangular foundation over the entire landscape. Fields keep the
      // enclosing biome, as do the orchard and hamlet on the outskirts.
      if(!['fields','orchards','hamlet'].includes(place)){
        lawn=Math.max(0,Math.min(1,(bank-7+patch*25+grain*9)/31))
      }
    }else if(place==='cave'||place==='dungeon'||place==='quarry'||place==='ruins'){
      home=Math.max(home,111-Math.sqrt(px*px+(py+69)**2)+patch*12)
    }
    const n={
      biome:biomeIndex,lawn,
      shore:Math.max(open,home),
      height:Math.min(ridge,-home/110),
      path,kind:trailA<trailB?0:1,
      light:patch*.71+grain*.52+detail*.29,
      feature:noise(seed+15,x,y,32,28)
    }
    nodes.set(key,n)
    return n
  }
  const value={seed,realm,X,Y,node}
  fields.set(z,value)
  return value
}

// Packed result: material in the high byte, palette entry in the low one.
// Both the painter and game queries call this same function.
function classify(f,x,y,a,b,c,d,e,l,g,k,u,v){
  const h=hash(f.seed,x,y)
  const rough=(h&255)/255-.5
  const jitter=hash(f.seed+10,Math.floor(x/3),Math.floor(y/2))/4294967296-.5
  const shade=sample(a.light,b.light,c.light,d.light,u,v)+jitter*.34+rough*.13
  const climate=u+jitter*.33>.5?(v+rough*.18>.5?d:b):(v+rough*.18>.5?c:a)
  const kind=climate.biome
  if((a.lawn||b.lawn||c.lawn||d.lawn)&&sample(a.lawn,b.lawn,c.lawn,d.lawn,u,v)>.46+rough*.13+jitter*.19){
    const tone=shade<-.88?2:shade<-.3?3:shade<.42?4:shade<.96?5:6
    const material=f.realm===1?5:f.realm===3?1:0
    return (material<<8)|(112+f.realm*8+tone)
  }
  let shore=sample(a.shore,b.shore,c.shore,d.shore,u,v)+rough*1.5+jitter*1.4
  const path=sample(a.path,b.path,c.path,d.path,u,v)+rough*1.3+jitter*2.5
  let lake=false
  if(x>18&&x<108&&y>22&&y<91){
    const dx=(x-62)/34,dy=(y-56)/20,angle=Math.atan2(dy,dx)
    shore=Math.min(shore,(Math.sqrt(dx*dx+dy*dy)-.71)*20+
      Math.sin(3*angle+.8)*1.4+Math.sin(5*angle+.1)*.84+Math.cos(9*angle)*.45+rough*.8)
    lake=shore<8
  }
  const rightOnRoad=path<0&&!lake
  if(shore<6&&rightOnRoad){
    // Ford the smaller tracks on natural bars of sand. Timber only spans
    // sections of the primary roads crossing a stream or an inlet.
    if(climate.kind===1)return (2<<8)|sand+(shade>.22?5:3)
    const stride=(y%7+7)%7
    const nail=path> -3&&path< -1.5&&stride===2
    return (8<<8)|planks+(path> -1.6?1:stride===0?0:stride===1?6:nail?1:stride===6?2:shade>0?4:3)
  }
  if(shore<0){
    const waves=(hash(f.seed,Math.floor(x/7),y)&255)/255
    const edge=-shore+waves*1.45+rough*.4
    const tone=edge<1.6?7:edge<3.2?6:edge<5?5:edge<8?4:edge<13?3:edge<22?2:1
    return (6<<8)|ocean+(waves>.94&&tone<5?tone+1:tone)
  }
  if(shore<6+shade*3){
    const level=shore<1.6?5:shore<4?4:3
    return (2<<8)|sand+(rough>.41?level-1:level)
  }
  const elevation=sample(a.height,b.height,c.height,d.height,u,v)+rough*.008+jitter*.027
  const above=sample(e.height,l.height,g.height,k.height,u,v)
  if(rightOnRoad){
    if(above>0&&elevation<0)return (9<<8)|cliff+((y%4+4)%4===0?2:6)
    return (7<<8)|trail+(path>-2?2:shade>.35?4:shade<-.55?2:3)
  }
  if(above>0&&elevation<=0){
    const stratum=Math.min(1,-elevation/(above-elevation))
    const facet=(hash(f.seed+41,Math.floor(x/6),Math.floor(y/51))>>>30)
    const tone=stratum<.10?1:stratum<.24?4:stratum<.73?facet+1:stratum<.91?2:0
    return (9<<8)|cliff+(rough>.43&&tone>1?tone-1:tone)
  }
  if(elevation>0&&elevation<.027)return (9<<8)|cliff+(elevation<.013?3:7)
  const facet=sample(a.feature,b.feature,c.feature,d.feature,u,v)
  if(facet>.72+rough*.039){
    const moon=f.realm>1
    const split=(Math.floor(x+y*.37)+Math.floor(y/5)*7)%15
    const tone=split===0?3:y%6===0?6:facet>.83?5:facet>.78?6:4
    return ((moon?10:9)<<8)|(moon?lunar:cliff)+tone
  }
  const ground=kind===0&&f.realm===1?5:soil[kind]
  const tint=elevation>0?1:0
  const tone=shade<-.77?1:shade<-.42?2:shade<.13?3:shade<.46?4:shade<.85?5:6
  return (ground<<8)|(kind*8+tone+tint)
}

function point(f,x,y){
  const ax=Math.floor(x/8)*8,ay=Math.floor(y/8)*8,n=f.node
  return classify(f,x,y,n(ax,ay),n(ax+8,ay),n(ax,ay+8),n(ax+8,ay+8),
    n(ax,ay-16),n(ax+8,ay-16),n(ax,ay-8),n(ax+8,ay-8),(x-ax)/8,(y-ay)/8)
}

export function landscape(z,x,y){
  const f=field(z)
  return materials[point(f,f.X+Math.floor(x),f.Y+Math.floor(y))>>8]
}

// Scatter decoration on a global lattice. Include one cell of overscan
// so the two halves of a flower or ripple match at a streaming boundary.
function decorate(f,pixels,left,top){
  const palette=tints[f.realm]
  const light=blend(0xffedb5,0,0)
  const orange=blend(0xffad48,0,0)
  const violet=blend(0xf792ca,0,0)
  const accents=[light,orange,violet,palette[7]]
  function dot(x,y,c){if(x>=0&&x<W&&y>=0&&y<H)pixels[x+y*W]=c}
  function line(x,y,w,c){for(let j=0;j<w;j++)dot(x+j,y,c)}
  function sprig(x,y,d,b,h){
    line(x-2,y,5,d)
    for(let i=0;i<h;i++)dot(x-(i>>1),y-i,d)
    dot(x+1,y-1,d);dot(x+2,y-2,d);dot(x-2,y-1,d)
    dot(x-3,y-2,b);dot(x+2,y-3,b);dot(x-(h>>1),y-h,b)
  }
  function lily(x,y){
    line(x-4,y+1,9,palette[ocean])
    line(x-2,y+2,5,palette[ocean+1])
    line(x-4,y,9,palette[10]);line(x-3,y-1,7,palette[12])
    line(x-2,y-2,5,palette[13]);line(x-2,y+1,5,palette[12])
    line(x-3,y-1,3,palette[14]);line(x+1,y,4,palette[ocean+2])
    line(x-1,y-2,3,violet);dot(x,y-3,light);dot(x,y-2,orange)
  }
  for(let gy=Math.floor(top/10)-1;gy<=(top+H+10)/10;gy++){
    for(let gx=Math.floor(left/12)-1;gx<=(left+W+12)/12;gx++){
      const n=hash(f.seed+306,gx,gy),r=n>>>27
      const wx=gx*12+n%12,wy=gy*10+(n>>>8)%10,x=wx-left,y=wy-top
      const code=point(f,wx,wy),mat=code>>8,ramp=code&248
      const dark=palette[ramp+1],lit=palette[ramp+6],bright=palette[ramp+7]
      if(ramp>=112){
        // Distant clusters of clover and petals keep the pavement legible.
        if(r===1||r===2)sprig(x,y,palette[ramp+2],lit,2)
        if(r===5){
          line(x,y,3,palette[ramp+3]);dot(x+1,y-1,bright)
          dot(x+3,y-2,accents[n%3])
        }else if(r<12)line(x,y,2+(n&1),palette[ramp+3])
      }else if(mat===6){
        if(r<17)continue
        line(x-3,y,3+(n&3),palette[ocean+4])
        dot(x+4,y-1,palette[ocean+5])
        if(r===28||r===25){
          line(x,y-2,4,palette[ocean+5]);line(x+2,y+2,5,palette[ocean+4])
          dot(x+1,y-2,palette[ocean+7]);dot(x-3,y+1,palette[ocean+6])
        }
        if(r===30&&(code&7)>=4){
          sprig(x,y,palette[9],palette[14],5)
          sprig(x+4,y,palette[9],palette[14],7)
          line(x-3,y+1,9,palette[ocean+6])
        }
        if(r===29&&(code&7)<=4&&(n&3)===0)lily(x,y)
      }else if(mat===8){
        if(r>14)line(x,y,3,palette[planks+2])
      }else if(ramp===cliff){
        if(r<12)continue
        line(x,y,2+(n&3),palette[cliff+2]);dot(x,y-1,lit)
        if(r>24){
          for(let j=0;j<(n&7)+4;j++){
            dot(x,y+j,palette[9]);dot(x+(j%2?1:-1),y+j,palette[11+j%3])
          }
        }
      }else if(mat===2||mat===7||mat===4||mat===10){
        if(r>20){
          const w=2+(n&3)
          line(x,y,w,dark);line(x,y-1,w,lit);line(x+1,y-2,w-1,bright)
          dot(x+w+1,y,lit)
        }else{
          line(x,y,1+(n&3),palette[ramp+2]);dot(x+3,y-1,lit)
          if(r>6)line(x-3,y+1,2,lit)
        }
      }else{
        if(r<10){
          sprig(x,y,dark,bright,3+(n&1))
          if(r===1)sprig(x+5,y+2,palette[ramp+2],lit,2)
        }else if(r<28){
          line(x,y,1+(n&3),palette[ramp+2]);dot(x+4,y-1,lit)
          if(n&16){line(x-2,y-1,2,lit);dot(x,y+3,palette[ramp+2])}
        }else{
          const petal=accents[n>>11&3]
          for(let j=0;j<1+(n>>16&3);j++){
            const u=x+(j*5%9)-3,v=y+((n>>(j+9))&7)-4
            line(u,v+1,2,dark);line(u,v,2,petal)
            if(j===0){dot(u,v-1,petal);dot(u+2,v,light)}
          }
        }
      }
    }
  }
  // The fishable pond by Moth has a little patch of lilies and reeds.
  if(f.X===0&&f.Y===0){
    const x=62-left,y=56-top
    for(let i=0;i<3;i++)sprig(x+15+i*3,y+11,palette[9],palette[14],4+(i*3)%5)
    line(x+13,y+12,11,palette[ocean+5])
    lily(x-10,y-4)
    line(x+1,y+4,7,palette[ocean+5]);line(x+6,y+3,4,palette[ocean+6])
    line(x-9,y+6,3,palette[ocean+5]);dot(x+4,y+4,light)
  }
}

// A nearby tile can be drawn a few lattice rows at a time as the player
// approaches. Drop the closure to cancel. No partial tile reaches the GPU.
export function prepareContinent(z){
  const c=document.createElement('canvas')
  c.width=W;c.height=H
  const ctx=c.getContext('2d')
  const image=ctx.createImageData(W,H),pixels=new Uint32Array(image.data.buffer)
  const f=field(z),n=f.node,palette=tints[f.realm]
  const left=f.X-W/2,top=f.Y-H/2
  let next=Math.floor(top/8)*8
  function stripe(by){
    for(let bx=left;bx<left+W;bx+=8){
      const a=n(bx,by),b=n(bx+8,by),d=n(bx,by+8),e=n(bx+8,by+8)
      const g=n(bx,by-16),k=n(bx+8,by-16),q=n(bx,by-8),s=n(bx+8,by-8)
      for(let y=Math.max(top,by);y<by+8&&y<top+H;y++){
        let index=(y-top)*W+bx-left
        for(let x=bx;x<bx+8;x++){
          const code=classify(f,x,y,a,b,d,e,g,k,q,s,(x-bx)*.125,(y-by)*.125)
          pixels[index++]=palette[code&255]
        }
      }
    }
  }
  return function paint(deadline=Infinity){
    while(next<top+H){
      stripe(next)
      next+=8
      if(deadline!==Infinity&&performance.now()>=deadline)return null
    }
    decorate(f,pixels,left,top)
    if(z.streets)streets(pixels,z)
    ctx.putImageData(image,0,0)
    return c
  }
}

export function continent(z){return prepareContinent(z)()}

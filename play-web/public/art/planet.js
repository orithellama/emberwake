import {biomes} from '../frontier.js'

// Equirectangular albedo maps, shaded on a sphere. Clouds drift on a second
// longitude and the terminator stays fixed relative to the sun.
const {min,max,round,floor,sqrt,asin,PI}=Math
const ramps=[
  // Deep sea, shelf, shallows, coast, sand, three land tones, snow, clouds,
  // atmosphere, night, inhabited lights.
  '103e94 1967bf 228eca 52d5e2 decd83 80c958 3da659 23774d e5f7ff ffffff 95dfff 101e44 ffd273',
  '592550 8d3449 cc4937 fd7c31 ffd364 c0523b 8f3446 602539 45223c ffbc75 ff7738 251531 ff823b',
  '3952ae 427fd1 64b4e4 92eeee ffe2b6 a8bce9 8c88d1 bfafee f9faf9 fff4ed 94f7ff 28224b ffe691',
  '261745 3d256e 713995 b254b6 f58bd5 6b3c96 473183 2f215a b68ac2 e9bdf6 d67afb 130f2c 84f6ff',
  '18345d 246b8b 28a9ab 6de1be f8db97 ff9884 eb6968 a33765 ffe1be ffe9c8 77f4da 281840 fe9380',
  '242860 36478c 5977bd 8bccdc c5eef5 9ab6ee 7e8dda b1d6f2 fff5ec fffcff a9ceff 22204e b9ffff',
  '622443 8d414b d47346 f09645 ffd684 f5ba68 dc904c b46542 f9db95 fff3bf ffb67c 2c1937 ffd864',
].map(s=>s.split(' ').map(c=>parseInt(c,16)))
const mix=(a,b,t)=>a+(b-a)*t
// Keep the legacy art indices for the campaign and wiki. Survey worlds
// share their own atmosphere, cloud deck and coast from flight to orbit.
export const surveyOffset=ramps.length
const wash=(rgb,to,t)=>[16,8,0].reduce((v,n)=>v|(round(mix(rgb>>n&255,to>>n&255,t))<<n),0)
const hex=color=>'#'+color.toString(16).padStart(6,'0')
export const surveySky=[],surveyColors=[]
for(const {theme,tint} of biomes){
  if(theme==='Cyberpunk'){
    ramps.push([0x151436,0x252063,0x443fb6,0x2eeedc,0x805dff,0x5434a4,0x302361,0x2c2043,0x8a6fd5,0xf3a8ff,0x4adaff,0x100f2c,0xff55d3])
    surveySky.push(['#252059','#7743be','#ff6dcc','#51eed1'])
    surveyColors.push(['#100f2c','#231d50','#394087','#6251aa','#9862ea','#ff6dcc','#51eed1','#c5ffff'])
    continue
  }
  const hue=parseInt(tint.slice(1),16)
  const dark=t=>wash(hue,0x150e32,t),light=t=>wash(hue,0xfff9df,t)
  const sea=theme==='Green'?[0x193952,0x215468,0x2f8e8a,0x5edabb]:
    [dark(.77),dark(.51),dark(.24),light(.16)]
  const earth=theme==='Ocean'?[0xffe297,0x80cf8d,0x41947a,0x265558,0x8be7c5]:
    [light(.44),light(.2),hue,dark(.34),light(.64)]
  ramps.push([...sea,...earth,light(.85),light(.48),dark(.96),theme==='Dark'?0x8bfff3:0xffd07b])
  surveySky.push([dark(.26),light(.23),light(.6),light(.9)].map(hex))
  surveyColors.push([dark(.9),dark(.65),dark(.37),hue,light(.18),light(.39),light(.64),light(.9)].map(hex))
}
const clamp=t=>max(0,min(1,t))
const W=512,H=256
const maps=new Map()
function color(rgb,to,t,alpha=255){
  return round(mix(rgb>>16,to>>16,t))|round(mix(rgb>>8&255,to>>8&255,t))<<8|
    round(mix(rgb&255,to&255,t))<<16|alpha<<24
}

function geography(seed,r){
  const key=seed+'/'+r
  if(maps.has(key))return maps.get(key)
  const palette=ramps[r]||ramps[0]
  const tones=new Uint32Array(16*16),air=new Uint32Array(16)
  for(let i=0;i<16;i++){
    air[i]=color(palette[10],palette[9],i/30,round(i*i*.82))
    for(let j=0;j<palette.length;j++){
      const c=palette[j]
      tones[i*16+j]=i<=12?color(palette[11],c,.12+i*.073):color(c,r===0?0xe3f8ff:0xfffbd0,(i-12)*.12)
    }
  }
  let n=(seed+Math.imul(r+1,0x45d9f3b))>>>0
  const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  const lattice=Float32Array.from({length:16384},random)
  // Horizontal wrap lets the globe turn through the seam without a jump.
  function noise(x,y,scale){
    const u=x/scale,v=y/scale,i=floor(u),j=floor(v),mask=512/scale-1
    const a=i&mask,b=(i+1)&mask,l=(j&127)*128,k=((j+1)&127)*128
    return mix(mix(lattice[l+a],lattice[l+b],u-i),mix(lattice[k+a],lattice[k+b],u-i),v-j)
  }
  const map=new Uint8Array(W*H),cloud=new Uint8Array(W*H)
  const theme=biomes[r-surveyOffset]?.theme
  const threshold=[.82,.74,.9,.79,.86,.71,.65][r]??(theme==='Ocean'?.99:theme==='Mining'?.68:.79)
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const j=y*W+x,lat=Math.abs(y-H/2)/128
    const hills=noise(x+21,y+76,8),fine=noise(x,y,4)
    const h=noise(x,y+55,64)*.74+noise(x,y,32)*.41+noise(x,y,16)*.29+hills*.16+fine*.09+random()*.036
    let d=theme==='Gas'?.18*Math.sin(y*.26+hills*3)+.12*(h-.5):h-threshold
    if(r===0){
      // Broad continents under the seeded coast noise. Integer harmonics
      // keep the land continuous as the rotating globe wraps in longitude.
      const lon=x*2*PI/W
      d=(h-.86)*.61+.151*Math.sin(3*lon+y*.031)+.069*Math.cos(5*lon-y*.058)-.046
    }
    let c=d<-.145?0:d<-.068?1:d<-.028?2:d<0?3:d<.019?4:d<.124?5:d<.235?6:d<.34?7:8
    if(r===1&&Math.abs(d)<.034)c=Math.abs(d)<.011?4:3
    if(r===0){
      // Reserve the snow tone for polar ice and high-latitude mountains.
      if(c===8&&lat<.52)c=7
      if(lat+hills*.15>(c>=5?.75:.83))c=8
    }else if((r===2||r===5)&&lat+hills*.18>(r===5?.57:.84))c=8
    if(c>=4&&c<8&&fine>.51&&random()<(c===4?.16:.024))c|=16
    if(theme==='Cyberpunk'&&c>=4&&(x%32===0||y%48===0||(x-y)%64===0))c|=16
    map[j]=c
    const row=y*2+noise(x,y,16)*14+hills*10+(r===0?22*Math.sin(x*6*PI/W+y*.017):0)
    const mist=noise(x+84,row,32)*.65+noise(x+70,row,16)*.25+fine*.19
    cloud[j]=mist>.768?2:mist>.703?1:0
  }
  const value={map,cloud,tones,air,rim:color(palette[10],palette[9],.18),ice:color(palette[9],0xffffff,.46)}
  if(maps.size>=7)maps.delete(maps.keys().next().value)
  maps.set(key,value)
  return value
}

// The very same projection handles an enormous, mostly clipped horizon
// and small free-flight sprites. Limit the raster to visible texels.
let scratch
// At low altitude use a flat, sunlit view of the same rivers and coast.
export function aerialTerrain(seed,r){
  const geo=geography(seed,r)
  if(geo.land)return geo.land
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const g=canvas.getContext('2d'),image=g.createImageData(W,H)
  const data=new Uint32Array(image.data.buffer)
  for(let j=0;j<data.length;j++){
    const tile=geo.map[j],c=tile&15
    const shadow=geo.cloud[j]?3:0
    const ridge=(geo.map[j+W+1]&15)<c
    const shade=(ridge?10:12)+((j*13^(j>>8))%7===0?1:0)-shadow
    data[j]=geo.tones[(tile&16?12:c)+16*shade]
  }
  g.putImageData(image,0,0)
  geo.land=canvas
  return canvas
}

export function drawPlanet(ctx,x,y,radius,r=0,time=0,seed=0){
  if(!(radius>0))return
  const halo=max(3,min(32,radius*.116)),edge=radius+halo
  const x0=max(0,floor(x-edge)),x1=min(ctx.canvas.width,Math.ceil(x+edge))
  const y0=max(0,floor(y-edge)),y1=min(ctx.canvas.height,Math.ceil(y+edge))
  if(x1<=x0||y1<=y0)return
  const scale=max(1,(x1-x0)/512,(y1-y0)/340)
  const w=Math.ceil((x1-x0)/scale),h=Math.ceil((y1-y0)/scale)
  if(!scratch||scratch.w<w||scratch.h<h){
    const canvas=document.createElement('canvas')
    canvas.width=max(240,Math.ceil(w/64)*64,scratch?.w||0)
    canvas.height=max(240,Math.ceil(h/64)*64,scratch?.h||0)
    const g=canvas.getContext('2d'),image=g.createImageData(canvas.width,canvas.height)
    scratch={w:canvas.width,h:canvas.height,canvas,g,image,data:new Uint32Array(image.data.buffer)}
  }
  const {map,cloud,tones,air,rim,ice}=geography(seed,r)
  const neon=biomes[r-surveyOffset]?.theme==='Cyberpunk'
  const {data,canvas,g,image,w:stride}=scratch
  const spin=floor(time*3.5)+256,wind=floor(time*5)
  const haloRatio=radius/halo,rimWidth=max(.011,1.2/radius)
  for(let j=0;j<h;j++){
    const ny=(y0+(j+.5)*scale-y)/radius
    const width=sqrt(max(0,1-ny*ny)),lat=min(H-1,floor((.5+asin(max(-1,min(1,ny)))/PI)*H))*W
    for(let i=0;i<w;i++){
      const at=j*stride+i,nx=(x0+(i+.5)*scale-x)/radius
      const d=nx*nx+ny*ny
      if(d>=1){
        data[at]=air[max(0,15-round((sqrt(d)-1)*haloRatio*15))]
        continue
      }
      const z=sqrt(1-d)
      const sun=.4*z-.69*nx-.6*ny
      if(d>1-rimWidth*2&&sun>-.32){
        data[at]=sun>.61?ice:rim
        continue
      }
      const lon=round(asin(max(-1,min(1,nx/width)))*W/(2*PI))
      const tile=map[lat+((lon+spin)&511)],fog=cloud[lat+((lon+wind)&511)]
      const level=clamp((sun+.38)*.83+((i+j)&1)*.034)
      const shade=round(level*15)
      let c=tile&15
      if(fog===2)c=9
      else if(fog)c=10
      else if((neon||sun<-.22)&&tile&16)c=12
      data[at]=tones[c+(c===12?12:shade)*16]
    }
  }
  g.putImageData(image,0,0,0,0,w,h)
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(canvas,0,0,w,h,x0,y0,x1-x0,y1-y0)
  ctx.restore()
}

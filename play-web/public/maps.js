import {charterCity} from './city-charters.js'
import {routeCities,departureIssue,departures} from './passage.js'
import {settlementDirectory} from './settlement-directory.js'
import {cityInfo} from './city-hall.js'
import {currentChapter,firstVisit} from './kingdoms.js'
import {worlds} from './lore.js'
import {pad,launchIssue,reachable} from './airfield.js'
import {outerSystem} from './space.js'
import {access,biomes,onFrontier} from './frontier.js'
import {hubs,surveys} from './starfields.js'
import {gravity} from './orbit.js'
import {cargo,cargoArt} from './cargo.js'
import {deepSky,planet,seal} from './space-chart.js'
import {drawPlanet,surveyOffset} from './art/planet.js'
import {atlasRelief} from './art/atlas.js'
import {nearestSite} from './realms.js'
import {roadShipment,roadLandmark} from './caravan.js'
import {roadOpen} from './provinces.js'
import {regionInfo} from './regions.js'
import {cityOrder,culture} from './cultures.js'
import {publicWorks,skillDestinations} from './skill-map.js'
import {habitat,lairs,speciesHP,trainingGrounds} from './frontier-ecology.js'
import {activeTool,selected} from './disciplines.js'
import {huntDelay} from './respawn.js'
import {ranks,lairState} from './lairs.js'
import {encounterSite,encounterSites,raidQuests,raidEntries,raidComplete} from './encounter-sites.js'
import {raiderGroup,raiderHP} from './raiders.js'
import {vaultHint} from './campaign.js'
import {frontierSprite} from './art/frontier-fauna.js'
import {fishGuide,fishingGround} from './fish-species.js'
import {rodWorld,pinRod} from './fishing.js'
import {fishSprite} from './art/fish.js'
import {waterKind} from './art/continents.js'
import {areaName,areaAt,zoneKey,hash,random,distance,isThreat,W,H,region} from './world.js'
import {walkable,surfaceAt} from './art/terrain.js'
import {previewColor,sampleRows,bloomreach,meadowGreen,biomeInk,planetView} from './map-terrain.js'
import {wards} from './districts.js'
import {icon} from './art/icons.js'
import {revivalHere,discovered,location,exploredPlaces,secondsLeft,travelBlock,unlit} from './waypoints.js'
import {atlasCommand,applyAtlasCommand} from './atlas-input.js'
import {planetBounds,insidePlanet,isGullwake,shoreZone} from './planet-bounds.js'

const ink='#1a122c',cream='#fff5cf',gold='#ffd25d',mint='#7df4e7'
const el=(tag,cls='',text='')=>{
  const n=document.createElement(tag);n.className=cls;n.textContent=text;return n
}
function button(game,label,click,cls='action'){
  const b=el('button',cls,label)
  b.type='button'
  b.onclick=()=>{game.sound('ui');click()}
  return b
}
function canvas(w,h,cls=''){
  const c=el('canvas',cls)
  c.width=w;c.height=h
  c.getContext('2d').imageSmoothingEnabled=false
  return c
}
function box(ctx,x,y,w,h,color){
  ctx.fillStyle=color
  ctx.fillRect(Math.round(x),Math.round(y),w,h)
}
function disk(ctx,x,y,r,color){
  for(let n=-r;n<=r;n++){
    const d=Math.floor(Math.sqrt((r+.36)**2-n*n))
    box(ctx,x-d,y+n,d*2+1,1,color)
  }
}
function diamond(ctx,x,y,r,color){
  for(let i=-r;i<=r;i++){
    const a=r-Math.abs(i)
    box(ctx,x-a,y+i,a*2+1,1,color)
  }
}
function star(ctx,x,y,c){
  box(ctx,x-2,y,5,1,c);box(ctx,x,y-2,1,5,c);box(ctx,x,y,1,1,cream)
}
function beacon(ctx,x,y){
  box(ctx,x-5,y-4,11,11,ink);box(ctx,x-4,y-5,9,10,cream)
  box(ctx,x-4,y-1,9,3,'#d44844')
  box(ctx,x-5,y-10,11,7,ink);box(ctx,x-3,y-8,7,4,gold)
  diamond(ctx,x,y-10,4,ink);diamond(ctx,x,y-10,3,'#ff7151')
  box(ctx,x-6,y-10,13,2,ink);box(ctx,x-1,y-7,3,3,'#fffacc')
}
function stars(ctx,w,h,seed){
  const rng=random(seed)
  for(let i=0;i<w*h/140;i++){
    const x=rng()*w,y=rng()*h
    const tint=['#584367','#71577d','#977497','#e7c1bc'][i%4]
    if(i%43===0)star(ctx,x,y,tint)
    else box(ctx,x,y,1,1,tint)
  }
}
function goalPin(ctx,x,y,pulse){
  diamond(ctx,x,y,5,ink);diamond(ctx,x,y,4,'#c76831')
  diamond(ctx,x,y,3,pulse?'#fff39e':gold);diamond(ctx,x,y,1,cream)
}
function player(ctx,x,y,dir){
  const [dx,dy]=[[0,1],[1,0],[0,-1],[-1,0]][dir]
  disk(ctx,x,y,4,ink);disk(ctx,x,y,3,'#f9ffff')
  disk(ctx,x,y,1,'#23bbbf')
  diamond(ctx,x+dx*5,y+dy*5,2,ink)
  diamond(ctx,x+dx*5,y+dy*5,1,cream)
}
function positionDots(ctx,game,project,all=true,zone=game.zone){
  for(const p of game.peers?.values()||[]){
    if(p.i!==zone.i||p.j!==zone.j||p.r!==zone.r||p.inside!==zone.inside)continue
    const [x,y]=project(p)
    diamond(ctx,x,y,4,ink);diamond(ctx,x,y,3,p.friend?gold:'#a9a2ff')
  }
  for(const o of zone.objects){
    if(o.gone)continue
    const [x,y]=project(o)
    if(o.kind==='cow'){
      box(ctx,x-3,y-2,7,5,ink);box(ctx,x-2,y-1,5,3,cream);box(ctx,x-1,y-1,2,2,'#744550')
    }else if(o.guildOre){
      diamond(ctx,x,y,4,ink);diamond(ctx,x,y,3,o.guildOre==='copper'?'#f98d49':'#adc9dc')
      box(ctx,x-1,y-1,2,1,cream)
    }else if(isThreat(o)){
      const chief=o.boss||o.champion||o.native?.lair
      const size=chief?5:3
      diamond(ctx,x,y,size,ink);diamond(ctx,x,y,size-1,chief?gold:'#ff424e')
      if(chief)diamond(ctx,x,y,size-2,'#b12b49')
      box(ctx,x-1,y-1,2,1,'#ffad7b')
    }else if(o.waystone||o.kind==='waystone'){
      stoneMarker(ctx,x,y)
    }else if(o.kind==='fire'){
      diamond(ctx,x,y,3,ink);diamond(ctx,x,y,2,'#ff9348');box(ctx,x,y-1,1,2,'#ffdf76')
    }else if(o.kind==='bank'){
      disk(ctx,x,y,5,ink);disk(ctx,x,y,4,gold);disk(ctx,x,y,2,'#af5739')
      box(ctx,x-1,y-3,3,1,cream);box(ctx,x,y-1,1,3,gold)
    }else if(o.kind==='console'||o.kind==='shuttle'||o.kind==='relay'){
      diamond(ctx,x,y,4,ink);diamond(ctx,x,y,3,o.exit?'#ffbf6a':'#5ee4fe')
    }else if(['angel','villager','king','lunar','guard'].includes(o.kind)){
      disk(ctx,x,y,3,ink);disk(ctx,x,y,2,mint);box(ctx,x,y-1,1,1,'#eaffff')
    }else if(all&&(o.doorway||['ship','house','market','tower','dungeon','cave','shrine'].includes(o.kind))){
      box(ctx,x-3,y-2,7,5,ink);box(ctx,x-2,y-1,5,3,'#c9946f')
      diamond(ctx,x,y-2,2,o.kind==='ship'?'#fcedcc':'#ffaf62')
    }else if(all&&o.kind==='chest'&&!o.v){
      box(ctx,x-2,y-2,5,4,ink);box(ctx,x-1,y-1,3,2,gold)
    }
  }
}

function stoneMarker(ctx,x,y){
  diamond(ctx,x,y,5,ink);diamond(ctx,x,y,4,'#8440cb')
  diamond(ctx,x,y,2,'#fcc4ff');box(ctx,x,y-2,1,4,cream)
}
function flag(ctx,x,y){
  box(ctx,x-1,y-14,3,15,ink);box(ctx,x,y-13,1,13,cream)
  for(let i=0;i<10;i++){
    const h=10-2*Math.floor(i/2)
    box(ctx,x+1+i,y-9-h/2,1,h,ink)
    box(ctx,x+1+i,y-8-h/2,1,h-2,'#60fff1')
  }
  diamond(ctx,x,y,2,ink);diamond(ctx,x,y,1,mint)
}

// Both charts share a bounded cache of finished pixels. Never keep a live
// zone (and therefore the terrain sampler's elevation lattice) in this cache.
const samples=new Map()
let bytes=0,worker,busy=false
const tileKey=(s,i,j,n,span=1)=>[s.seed,s.r,s.frontier,i,j,n,span].join(':')
const tileSize=sx=>sx<20?7:sx<39?13:sx<80?22:sx<148?36:62
const active={mini:null,chart:null,warm:null}

function install(target,x,y,tile){
  const {n,m,img,marks}=target
  for(let k=0;k<m;k++){
    const start=4*((y+k)*img.width+x)
    img.data.set(tile.subarray(k*n*4,(k+1)*n*4),start)
    if(marks){
      const offset=4*n*m+k*n
      marks.set(tile.subarray(offset,offset+n),start/4)
    }
  }
}
function complete(key,tile){
  while(samples.size>=4096||bytes+tile.byteLength>3*1024*1024){
    const first=samples.keys().next().value
    bytes-=samples.get(first).byteLength
    samples.delete(first)
  }
  samples.set(key,tile)
  bytes+=tile.byteLength
  for(const view of Object.values(active)){
    const job=view?.pending.get(key)
    if(!job)continue
    view.pending.delete(key)
    if(!view.img)continue
    install(view,job.x,job.y,tile)
    view.changed=true
  }
}
function flush(view){
  if(view.changed){
    view.sheet.getContext('2d').putImageData(view.img,0,0)
    view.changed=false
    if(!view.pending.size)view.img=null
  }
}
// Keep at most one batch in flight. A quick pan replaces pending work before
// the worker starts the next batch. A stale result can only populate a view
// with an exact seed, realm, coordinate and resolution match.
function pump(){
  if(busy)return
  if(active.chart&&!active.chart.owner.isConnected)active.chart=null
  const view=active.mini?.pending.size?active.mini:active.chart?.pending.size?active.chart:active.warm
  if(!view?.pending.size)return
  if(worker===undefined){
    try{
      worker=new Worker(new URL('./map-worker.js',import.meta.url),{type:'module'})
    }catch{worker=null}
  }
  if(!worker){
    active.warm=null
    if(view.img){
      busy=true
      requestAnimationFrame(workSlice)
    }
    return
  }
  const {worldSeed,r,n,m,span=1}=view
  const relief=view!==active.mini&&span===1
  const jobs=[]
  for(const item of view.pending){
    jobs.push(item)
    if(jobs.length*n*m>=2200||jobs.length>=100)break
  }
  busy=true
  const failed=()=>{
    worker?.terminate()
    worker=null
    busy=false
    pump()
  }
  worker.onerror=failed
  worker.onmessageerror=failed
  worker.onmessage=({data})=>{
    const size=n*m*(relief?5:4)
    // Copy each entry into its own buffer so eviction releases its memory.
    for(let k=0;k<jobs.length;k++)complete(jobs[k][0],data.slice(k*size,(k+1)*size))
    busy=false
    pump()
  }
  try{
    worker.postMessage({worldSeed,r,frontier:view.frontier,n,m,span,relief,points:jobs.map(([,p])=>[p.i,p.j])})
  }catch{failed()}
}
function workSlice(){
  const deadline=performance.now()+3
  do{
    const view=active.mini?.pending.size?active.mini:active.chart
    if(!view?.pending.size||view.owner&&!view.owner.isConnected)break
    const [key,job]=view.pending.entries().next().value
    const {n,m,worldSeed,r}=view
    if(!job.pixels){
      job.zone={worldSeed,r,frontier:view.frontier,i:job.i,j:job.j,continent:true}
      job.pixels=new Uint8ClampedArray(n*m*(view.marks?5:4))
      job.row=0
    }
    sampleRows(job.zone,n,m,job.pixels,job.row,job.row+1,view.span)
    if(++job.row===m)complete(key,job.pixels)
  }while(performance.now()<deadline)
  busy=false
  pump()
}

// A coarse lattice bridges the few frames before the terrain worker finishes.
// Sampling both edges keeps the interpolation continuous across region seams.
function previewTile(view,z,left,top){
  const {n,m,img,span}=view
  const colors=[]
  for(let v=0;v<4;v++)for(let u=0;u<4;u++)colors.push(previewColor(z,span*u/3-.5,span*v/3-.5))
  for(let y=0;y<m;y++){
    const v=3*(y+.5)/m,j=Math.floor(v),t=v-j
    let p=((top+y)*img.width+left)*4
    for(let x=0;x<n;x++){
      const u=3*(x+.5)/n,i=Math.floor(u),k=4*j+i,f=u-i
      const a=colors[k],b=colors[k+1],c=colors[k+4],d=colors[k+5]
      for(let ch=0;ch<3;ch++){
        const north=a[ch]+f*(b[ch]-a[ch]),south=c[ch]+f*(d[ch]-c[ch])
        img.data[p++]=north+t*(south-north)
      }
      img.data[p++]=255
    }
  }
}

function landSheet(s,i0,j0,i1,j1,n,owner,span=1){
  // Keep coarse tiles on a fixed lattice so adjacent views reuse samples.
  i0=Math.floor(i0/span)*span;j0=Math.floor(j0/span)*span
  i1=Math.ceil((i1+1)/span)*span-1;j1=Math.ceil((j1+1)/span)*span-1
  const m=Math.round(n*H/W),w=(i1-i0+1)*n/span,h=(j1-j0+1)*m/span
  const sheet=canvas(w,h),img=sheet.getContext('2d').createImageData(w,h)
  const view={sheet,img,owner,n,m,span,i0,j0,i1,j1,worldSeed:s.seed,r:s.r,frontier:s.frontier,zones:[],changed:true}
  if(owner&&span===1)view.marks=new Uint8Array(w*h)
  const jobs=[]
  for(let j=j0;j<=j1;j+=span)for(let i=i0;i<=i1;i+=span){
    const z=span===1?region(s.seed,s.r,i,j,s.frontier):{worldSeed:s.seed,r:s.r,frontier:s.frontier,i,j}
    if(span===1)view.zones.push(z)
    const key=tileKey(s,i,j,n,span),tile=samples.get(key)
    const x=(i-i0)*n/span,y=(j-j0)*m/span
    if(tile){
      samples.delete(key);samples.set(key,tile)
      install(view,x,y,tile)
    }else{
      previewTile(view,z,x,y)
      jobs.push([key,{i,j,x,y,d:(x+n/2-w/2)**2+(y+m/2-h/2)**2}])
    }
  }
  view.pending=new Map(jobs.sort((a,b)=>a[1].d-b[1].d))
  if(owner)active.warm=null
  active[owner?'chart':'mini']=view
  pump()
  return view
}

function boundsScale(c){return Math.max(9,c.width/52,c.height/30*W/H)}
function framing(s,landmarks,target,c){
  const points=[[s.i,s.j],...landmarks]
  if(target)points.push(target)
  if(s.pin?.r===s.r)points.push([s.pin.i,s.pin.j])
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1])
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
  const fit=Math.min((c.width-95)/(x1-x0+2),(c.height-66)/(y1-y0+2)*W/H)
  const zoom=Math.max(boundsScale(c),Math.min(96,fit))
  let i=(x0+x1)/2,j=(y0+y1)/2
  if(fit<boundsScale(c)&&(Math.abs(s.i-i)*zoom>c.width*.42||Math.abs(s.j-j)*zoom*H/W>c.height*.41)){
    i=s.i;j=s.j
  }
  return {i,j,zoom}
}

// Warm the first overview once per realm. Only a coarse estimate of the
// panel size is needed since adjacent zoom values use the same tile grid.
// The actual panel always replaces this low-priority request on open.
let warmed=''
function warmMap(game){
  const {s}=game,key=[s.seed,s.r,s.frontier].join(':')
  if(warmed===key||worker===null)return
  warmed=key
  const root=document.getElementById('world')
  const width=Math.min(root.clientWidth*.94,830)-32
  const height=Math.max(125,Math.min(520,root.clientHeight*.57,root.clientHeight*.94-166))
  const {i,j,zoom}=framing(s,[[0,0],[0,-1],...Object.values(game.goals)],game.goal()[1],{width,height})
  const n=tileSize(zoom),m=Math.round(n*H/W)
  const dx=width/(2*zoom)+1.5,dy=height/(2*zoom)*W/H+1.5
  const pending=new Map()
  const bounds=planetBounds(s.seed,s.r,s.frontier)
  for(let a=Math.floor(i-dx);a<=i+dx;a++)for(let b=Math.floor(j-dy);b<=j+dy;b++){
    if(a<bounds.minI||a>bounds.maxI||b<bounds.minJ||b>bounds.maxJ)continue
    const id=tileKey(s,a,b,n)
    if(!samples.has(id))pending.set(id,{i:a,j:b})
  }
  active.warm={worldSeed:s.seed,r:s.r,frontier:s.frontier,n,m,pending}
  pump()
}

const materials={
  grass:'#cf596c',dirt:'#f7b578',water:'#48cad2',sand:'#fcde90',stone:'#938093',
  moonstone:'#b5beed',wood:'#ce885f',ash:'#b04b3d',moss:'#785695',crystal:'#94e7df',
  snow:'#eed8a6',gravel:'#56496b'
}
const bloomMaterials={...materials,grass:meadowGreen,moss:'#417968',snow:'#ebeed9',gravel:'#739597'}
// A map thumbnail samples the same seed, surfaces and coast as the game.
// The cache holds only low-resolution canvases, never live objects.
const stamps=new Map()
const iw=112,ih=88
function island(zone,detail){
  const {seed,r,inside='',type}=zone
  const key=[seed,r,zone.frontier,inside,type,detail].join('.')
  if(stamps.has(key))return stamps.get(key)
  const tile=canvas(iw,ih+4),ctx=tile.getContext('2d')
  const rng=random(seed)
  const palette=!inside&&bloomreach(zone)?bloomMaterials:materials
  const floor=inside?'#625479':bloomreach(zone)?meadowGreen:['#ce5c70','#b64743','#dcc192','#6a4b86'][r]
  for(let v=0;v<ih;v++)for(let u=0;u<iw;u++){
    const x=(u-iw/2)*5,y=(v-ih/2)*5
    if(!walkable(x,y,seed,inside,zone))continue
    if(v<ih-1)box(ctx,u,v+3,1,1,detail?'#603450':'#382b4d')
    const shade=detail?palette[surfaceAt(x,y,seed,r,inside,type==='harbor',zone)]:floor
    const top=!walkable(x,y-5,seed,inside,zone)
    box(ctx,u,v,1,1,top?'#ffe9a9':shade)
    if(!top&&rng()>.84)box(ctx,u,v,1,1,'#ffeabd28')
  }
  if(stamps.size>=72)stamps.delete(stamps.keys().next().value)
  stamps.set(key,tile)
  return tile
}

let mini,miniZone,miniBase,miniSheet
const mid=60
function miniPosition(o){
  return [mid+Math.round(o.x*.18),mid+Math.round(o.y*.20)]
}
function miniGround(z){
  const base=canvas(121,121),ctx=base.getContext('2d')
  disk(ctx,mid,mid,60,ink);disk(ctx,mid,mid,58,'#aa7f96')
  disk(ctx,mid,mid,56,'#513955');disk(ctx,mid,mid,54,ink)
  ctx.save()
  ctx.beginPath();ctx.arc(mid+.5,mid+.5,52,0,Math.PI*2);ctx.clip()
  if(z.shop){
    box(ctx,0,0,121,121,'#2c2145')
    box(ctx,29,39,63,46,'#966550')
    box(ctx,31,42,59,40,'#b67b52')
    box(ctx,49,47,24,29,'#873851')
    box(ctx,36,45,49,5,'#583452')
    box(ctx,54,78,13,7,'#eabb74')
  }else if(!z.continent||z.inside){
    box(ctx,0,0,121,121,'#2c2145');stars(ctx,121,121,z.seed)
    ctx.drawImage(island(z,true),10,16,101,92)
  }
  ctx.restore()
  for(let i=0;i<32;i++){
    const a=Math.PI*i/16,rad=i%8?55:56
    const x=mid+Math.cos(a)*rad,y=mid+Math.sin(a)*rad
    if(i%8===0){diamond(ctx,x,y,3,ink);diamond(ctx,x,y,2,gold)}
    else if(i%2===0)box(ctx,x,y,2,2,'#dab589')
    else box(ctx,x,y,1,1,'#a5828a')
  }
  // North marker remains legible at the smallest supported phone size.
  diamond(ctx,60,6,6,ink);diamond(ctx,60,6,4,'#ff734e')
  box(ctx,59,3,2,5,cream);box(ctx,58,5,4,2,cream)
  return base
}

function localMap(ctx,game){
  const s=game.s
  ctx.save()
  ctx.beginPath();ctx.arc(mid+.5,mid+.5,52,0,Math.PI*2);ctx.clip()
  flush(miniSheet)
  const {sheet,zones,i0,j0,i1,j1}=miniSheet
  const scale=.2
  const x=s.i*W+s.x,y=s.j*H+s.y
  const {size,half}=planetBounds(s.seed,s.r,s.frontier)
  ctx.beginPath()
  ctx.rect(mid-(x+half)*scale,mid-(y+half)*scale,size*scale,size*scale)
  ctx.clip()
  ctx.drawImage(sheet,Math.round(mid+((i0-.5)*W-x)*scale),Math.round(mid+((j0-.5)*H-y)*scale),
    (i1-i0+1)*W*scale,(j1-j0+1)*H*scale)
  for(const z of zones){
    const cx=mid+((z.i-s.i)*W-s.x)*scale,cy=mid+((z.j-s.j)*H-s.y)*scale
    if(Math.abs(cx-mid)>W*scale/2+57||Math.abs(cy-mid)>H*scale/2+57)continue
    const live=game.zones.get(z.key)
    if(!live)continue
    const project=o=>[cx+o.x*scale,cy+o.y*scale]
    if(live.roads){
      for(const [x,y,a,b,size] of live.roads){
        const [u,v]=project({x,y})
        const [tx,ty]=project({x:a,y:b})
        const d=Math.round(scale*size/2)
        box(ctx,Math.min(u,tx)-d,Math.min(v,ty)-d,Math.abs(tx-u)+2*d,Math.abs(ty-v)+2*d,'#e4ab77')
      }
    }
    for(const o of live.objects){
      if(o.gone||o.kind!=='tree')continue
      const [u,v]=project(o)
      disk(ctx,u,v,2,'#26435b');disk(ctx,u,v-1,1,'#76cba9')
    }
    positionDots(ctx,game,project,true,live)
  }
  const target=game.target()
  if(target){
    const dx=(target.x-s.x)*scale,dy=(target.y-s.y)*scale
    const k=Math.min(1,45/(Math.hypot(dx,dy)||1))
    const u=mid+dx*k,v=mid+dy*k
    if(target.pin)flag(ctx,u,v+3)
    else goalPin(ctx,u,v,game.time%1<.5)
  }
  ctx.restore()
  player(ctx,mid,mid,s.dir)
}
export function updateMini(game){
  const b=document.getElementById('minimap')
  if(!b)return
  if(!mini||mini.parentNode!==b){
    mini=canvas(121,121)
    b.replaceChildren(mini)
    miniZone=null
  }
  const z=game.zone,s=game.s
  if(miniZone!==z){
    miniZone=z;miniBase=miniGround(z)
    miniSheet=null
    if(z.continent&&!z.inside){
      const p=planetBounds(s.seed,s.r,s.frontier)
      miniSheet=landSheet(s,Math.max(s.i-1,p.minI),Math.max(s.j-1,p.minJ),Math.min(s.i+1,p.maxI),Math.min(s.j+1,p.maxJ),70)
    }
    if(miniSheet)warmMap(game)
    else active.mini=null
    const label='Open world map · '+areaName(z)
    b.setAttribute('aria-label',label);b.title=label
  }
  const ctx=mini.getContext('2d')
  ctx.clearRect(0,0,121,121);ctx.drawImage(miniBase,0,0)
  if(miniSheet)return localMap(ctx,game)
  for(const o of z.objects){
    if(o.gone||o.kind!=='tree')continue
    const [x,y]=miniPosition(o)
    disk(ctx,x,y,2,'#31536a');disk(ctx,x,y-1,1,'#60c3ac')
  }
  positionDots(ctx,game,miniPosition)
  const target=game.target()
  if(target)goalPin(ctx,...miniPosition(target),game.time%1<.5)
  player(ctx,...miniPosition(s),s.dir)
}

function combat(game){
  // Same detection distances as the enemies' pursuit logic.
  return game.cd>0||game.zone.objects.some(o=>isThreat(o)&&
    (!o.boss||game.p.dungeon)&&distance(o,game.s)<(o.boss?290:game.zone.type==='harbor'?53:97))
}
function titleAt(ctx,text,x,y,tint,size=18){
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font=size+'px Jersey,monospace'
  ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle=ink
  ctx.strokeText(text,Math.round(x),Math.round(y))
  ctx.fillStyle=tint;ctx.fillText(text,Math.round(x),Math.round(y));ctx.restore()
}
function space(w,h,seed){
  const bg=canvas(w,h),ctx=bg.getContext('2d')
  box(ctx,0,0,w,h,'#201833')
  const rng=random(seed)
  for(let x=0;x<w;x+=3){
    const mid=h*(.68-.45*x/w+.08*Math.sin(x/47))
    for(let y=0;y<h;y+=3){
      const drift=Math.sin(x*.038+y*.049)+.67*Math.cos(x*.054-y*.075)
      const f=4-Math.abs(y-mid)/(h*.08)+drift+rng()*.75
      if(f>0)box(ctx,x,y,3,3,['#251c39','#291f3f','#302345','#36264c','#3d2c54','#42315b','#4a3463'][Math.min(6,f|0)])
    }
  }
  stars(ctx,w,h,seed^44814)
  return bg
}

function infoRow(title,detail,actions){
  const row=el('div','atlasInfo'),copy=el('div','atlasCopy')
  copy.append(el('div','atlasName',title),el('small','',detail))
  row.append(copy,...actions)
  return row
}
function checkSize(c){
  const w=Math.round(c.clientWidth),h=Math.round(c.clientHeight)
  if(!w||!h||w===c.width&&h===c.height)return false
  c.width=w;c.height=h;c.getContext('2d').imageSmoothingEnabled=false
  return true
}
function repaint(c,draw){
  // The dialog pauses the game. Keep resize, quest pulses and markers live
  // until the panel is detached, without accumulating timers on reopen.
  let prev=-Infinity
  function loop(now){
    if(!c.isConnected){
      if(active.chart?.owner===c)active.chart=null
      return
    }
    const updated=active.chart?.owner===c&&active.chart.changed
    if(now-prev>125||updated&&now-prev>32){draw(checkSize(c),now);prev=now}
    requestAnimationFrame(loop)
  }
  loop(performance.now())
}
function submitAtlas(game,action,point,name){
  const command=atlasCommand(action,point,name)
  if(!applyAtlasCommand(game,command))return false
  game.emit('atlas',command)
  return true
}
function teleportButton(game,close,point,label='Teleport'){
  const b=button(game,label,()=>{if(submitAtlas(game,'travel',point))close()},label==='Teleport'?'action primary':'action')
  b.dataset.localControl=''
  const reason=travelBlock(game,point)
  if(reason===unlit)b.textContent='Unlit'
  b.title=reason||'Arrive at the lit stone · Shares a 24 minute recharge with Recall'
  b.disabled=!!reason||secondsLeft(game.s)>0
  if(!reason)b.classList.add('atlasTravel')
  return b
}
function chargeClock(game,body,tabs){
  const clock=el('span','atlasCharge')
  clock.title='Shared by Teleport, waystones and Recall · 24 real minutes'
  tabs.append(clock)
  function refresh(){
    if(!clock.isConnected)return
    const sec=secondsLeft(game.s)
    const mm=String(Math.floor(sec/60)).padStart(2,'0'),ss=String(sec%60).padStart(2,'0')
    clock.textContent=sec?'Teleport '+mm+':'+ss:'Teleport ready'
    clock.classList.toggle('charging',sec>0)
    if(sec)setTimeout(refresh,Math.min(1000,game.s.teleportReadyAt-Date.now()))
    else for(const b of body.querySelectorAll('.atlasTravel'))b.disabled=false
  }
  refresh()
}

function placeList(game,body,close,point,quick=false){
  const {s}=game,places=exploredPlaces(s)
  const panel=el('section','atlasPlaces'),form=el('form','atlasEditor'),filters=el('div','tabs placeFilters')
  panel.dataset.localControl=''
  const input=el('input'),search=el('input'),list=el('div','placeList')
  const status=el('small','placeStatus')
  status.setAttribute('role','status')
  input.maxLength=32;input.autocomplete='off';input.setAttribute('aria-label','Point name')
  search.type='search';search.placeholder='Find a place or world';search.setAttribute('aria-label','Find a place or world')
  const submit=el('button','action primary')
  submit.type='submit'
  const cancel=button(game,'Cancel',()=>edit())
  form.append(input,submit,cancel)
  let routes,directory,editing,tab=quick?'Cities':s.waypoints.length?'Saved':'Explored'
  function edit(target){
    editing=target
    const rename=s.waypoints.includes(target)
    input.placeholder=target?.name||location(s,s).name
    input.value=rename?target.name:''
    submit.textContent=rename?'Rename':target?'Save point':'Save here'
    input.disabled=submit.disabled=!target&&!!s.inside
    cancel.hidden=!target
    status.textContent=rename?'Enter a new name.':target?'Save '+target.name+' · '+target.i+', '+(-target.j):
      s.inside?'Step outside to save a point or teleport.':'Save any spot. Teleport to a lit waystone or recall your ship every 24 minutes.'
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const name=(input.value.trim()||input.placeholder).slice(0,32)
    const saved=submitAtlas(game,s.waypoints.includes(editing)?'rename':'save',editing,name)
    if(!saved){status.textContent='This point is unavailable.';return}
    game.sound('ui');search.value='';edit();tab='Saved';draw()
    status.textContent='Saved · '+name
  }
  function pinButton(z){
    const pinned=s.pin?.i===z.i&&s.pin?.j===z.j&&s.pin?.r===z.r
    return button(game,pinned?'Unpin':'Pin',()=>{
      const top=list.scrollTop
      if(submitAtlas(game,pinned?'unpin':'pin',pinned?null:z)){
        draw()
        list.scrollTop=top
      }
    })
  }
  function ticketsFor(z,issue){
    const tickets=el('div','routeTickets'),trips=departures(game,z)
    if(!trips.length)tickets.append(el('small','','Travel via a nearer stop, or follow a pin.'))
    else if(issue&&tab==='Cities')tickets.append(el('small','ticketIssue',issue))
    for(const t of trips){
      const b=button(game,t.name,()=>{if(submitAtlas(game,'passage',z,t.mode))close()})
      b.dataset.mode=t.mode
      b.disabled=!!(issue||t.issue)
      const fare=t.price?t.price+' crowns':'Free'
      b.title=issue||t.issue||t.name
      b.append(el('small','',(t.issue?t.issue+' · ':'')+fare+' · '+t.time+' min'))
      tickets.append(b)
    }
    return tickets
  }
  function timetable(query){
    routes??=routeCities(s)
    const issue=departureIssue(game)
    status.textContent=issue||s.bag.coin+' crowns · Agility '+game.rank('agility')+' · Sailing '+game.rank('sailing')+' · Fares include local tax'
    for(const z of routes){
      const c=cityInfo(s,z),name=location(s,z).name,coords=z.i+', '+(-z.j)
      const role=c?.role||'Landing & ferry',climate=regionInfo(z).climate
      if(query&&![name,role,climate,c?.shop,c?.ruler,coords].join(' ').toLowerCase().includes(query))continue
      const row=el('div','placeRow routeRow'),details=el('div','atlasCopy')
      const here=z.i===s.i&&z.j===s.j
      details.append(el('strong','',name+(here?' · Here':'')),el('small','',role+' · '+climate+' · '+coords))
      if(c)details.append(el('small','',c.shop+' · '+c.duty+'% tax · '+c.state))
      row.append(icon(z.type==='harbor'?'warp':'house'),details)
      if(!here)row.append(pinButton(z),ticketsFor(z,issue))
      list.append(row)
    }
    if(!list.childElementCount)list.append(el('p','','No matching routes.'))
  }
  function cities(query){
    directory??=settlementDirectory(s,places,quick)
    let group
    for(const p of directory){
      const {r,i,j,type,name,route,kind}=p,world=s.planetName||worlds[r].name
      const coords=i+', '+(-j),here=s.r===r&&s.i===i&&s.j===j
      // Match whole word starts so “lit” doesn't also select “unlit”.
      const matches=(' '+p.status.toLowerCase()).includes(' '+query)
      if(query&&!matches&&![name,coords,world,kind].join(' ').toLowerCase().includes(query))continue
      if(group!==p.group){
        group=p.group
        list.append(el('div','directoryGroup',group==='public'?world+' · Public destinations':
          group==='nearby'?'Nearby towns':group==='stones'?'Lit trail waystones':'Other visits'))
      }
      const row=el('div','placeRow cityRow'),details=el('div','atlasCopy')
      row.dataset.group=group
      const status=el('span','',p.status)
      const info=el('small','',(['visited','stones'].includes(group)?world+' · ':'')+kind+' · '+coords+' · ')
      info.append(status)
      details.append(el('strong','',name+(here?' · Here':'')),info)
      row.append(icon(type==='harbor'||type==='waystone'?'warp':'house'),details)
      if(!here&&s.r===r)row.append(pinButton(p))
      if(!quick&&!here&&discovered(s,p))row.append(button(game,'Save',()=>{edit(p);input.focus()}))
      if(!here&&route){
        let tickets
        const show=button(game,'Tickets',()=>{
          if(tickets){tickets.remove();tickets=null}
          else{
            tickets=ticketsFor(route,departureIssue(game))
            row.append(tickets)
            tickets.scrollIntoView({block:'nearest'})
          }
          show.setAttribute('aria-expanded',String(!!tickets))
        })
        show.setAttribute('aria-expanded','false')
        row.append(show)
      }
      if(p.lit){
        status.className='litStone'
        if(!here)row.append(teleportButton(game,close,p))
      }
      list.append(row)
    }
    if(!list.childElementCount)list.append(el('p','',query?'No matching destinations.':'Explore a town to add it here.'))
  }
  function draw(){
    list.replaceChildren()
    for(const b of filters.querySelectorAll('button'))b.classList.toggle('current',b.textContent===tab)
    const query=search.value.trim().toLowerCase()
    if(tab==='Routes')return timetable(query)
    if(tab==='Cities'&&s.continent)return cities(query)
    const items=tab==='Saved'?s.waypoints:tab==='Cities'?places.filter(o=>wards.includes(o.type)):places
    for(const p of items){
      const world=s.planetName||worlds[p.r].name
      const coords=p.i+', '+(-p.j)
      if(query&&!(p.name+' '+world+' '+coords).toLowerCase().includes(query))continue
      const row=el('div','placeRow'),details=el('div','atlasCopy')
      const here=!s.inside&&s.r===p.r&&s.i===p.i&&s.j===p.j&&(tab!=='Saved'||distance(s,p)<2)
      details.append(el('strong','',p.name),el('small','',world+' · '+coords+(here?' · Here':'')))
      row.append(icon(tab==='Saved'?'star':wards.includes(p.type)?'house':p.type==='harbor'?'warp':'compass'),details)
      if(tab==='Saved'){
        const remove=button(game,'Remove',()=>{
          row.replaceChildren(details,button(game,'Cancel',draw),button(game,'Delete',()=>{
            if(editing===p)edit()
            submitAtlas(game,'remove',p);draw()
          }))
        })
        row.append(button(game,'Edit',()=>{edit(p);input.focus();input.select()}),remove)
      }else if(!here)row.append(button(game,'Save',()=>{edit(p);input.focus()}))
      if(tab==='Explored'&&s.seen[zoneKey(p.r,p.i,p.j)]===true){
        const chosen=revivalHere(s,p)
        const bind=button(game,chosen?'Respawn ✓':'Set respawn',()=>{
          if(submitAtlas(game,'respawn',{r:p.r,i:p.i,j:p.j}))draw()
        })
        bind.disabled=chosen
        row.append(bind)
      }
      const go=teleportButton(game,close,p,here?'Here':'Teleport')
      if(here){go.disabled=true;go.classList.remove('atlasTravel')}
      row.append(go);list.append(row)
    }
    if(!list.childElementCount)list.append(el('p','',query?'No matching places.':tab==='Saved'?'Use Save here to remember a favorite spot.':'Explore a town to add it here.'))
  }
  search.oninput=draw
  if(quick){
    panel.classList.add('quickTravel')
    search.placeholder='Find a city or lit waystone'
    filters.append(search)
    panel.append(filters,list)
    body.append(panel)
    draw()
    return
  }
  const names=['Saved','Cities','Explored']
  if(s.continent)names.push('Routes')
  for(const name of names)filters.append(button(game,name,()=>{
    if(tab==='Routes'||tab==='Cities'||name==='Cities')edit()
    tab=name;search.value='';list.scrollTop=0;draw()
    if(tab==='Cities'&&s.continent)status.textContent='Pin a town, buy a ticket or light its waystone in person to teleport.'
  },''))
  filters.append(search);panel.append(form,status,filters,list);body.append(panel)
  edit(point);draw()
}

function atlas(game,body,close,galaxy,point,helm,destinations){
  body.classList.add('atlas')
  const tabs=el('div','tabs atlasTabs')
  const count=el('span','atlasCount')
  const choose=(isGalaxy,point)=>{
    body.replaceChildren()
    atlas(game,body,close,isGalaxy,point,helm,destinations)
  }
  const pages=[['World map',false],['Places','places'],['Galaxy',true]]
  if(destinations)pages.splice(1,0,['Teleports','teleports'])
  for(const [name,value] of pages){
    const b=button(game,name,()=>choose(value),galaxy===value?'current':'')
    b.setAttribute('aria-pressed',String(galaxy===value));tabs.append(b)
  }
  body.append(tabs)
  if(galaxy==='teleports'){
    destinations(body)
    placeList(game,body,close,null,true)
  }
  else if(galaxy==='places')placeList(game,body,close,point)
  else if(galaxy){
    tabs.append(count)
    galaxyChart(game,body,close,count,choose)
  }
  else{
    const field=el('div','atlasStage'),footer=el('div','atlasFooter')
    const c=canvas(1,1,'atlasCanvas')
    tabs.append(count);field.append(c);body.append(field,footer)
    worldChart(game,close,c,field,footer,count,p=>choose('places',p),point)
  }
  if(galaxy!==true)chargeClock(game,body,tabs)
  if(helm)tabs.append(helm)
}

export function mapPanel(game,body,close,destinations,travel=false){atlas(game,body,close,travel?'teleports':false,null,null,destinations)}
export function mapFocus(game,body,close,i,j,destinations){atlas(game,body,close,false,{i,j},null,destinations)}
export function galaxyPanel(game,body,close){atlas(game,body,close,true,null,body.querySelector('.action'))}

// Layer queries use lightweight region descriptors. Opening the atlas must
// never populate a remote area, move its enemies or mark it as explored.
function regionAtlas(game,field,inspect,refresh,threats,rods){
  const {s}=game
  const layers={borders:false,works:false,hunts:false,raids:true,caves:true,towns:true,fishing:!!rods.length,biomes:false,pins:true,quest:true,stones:true,saved:true}
  const stage=el('div','atlasExplorer'),side=el('aside','atlasDetails')
  const bar=el('div','atlasFilters'),legend=el('div','atlasLayers'),facts=el('div','atlasRegion')
  const quick=el('div','atlasQuick'),section=el('div','atlasNotes')
  const roster=el('div','atlasBossIndex'),training=el('div','atlasTraining')
  const water=new Map(),jumps=new Map()
  function shore(z){
    if(water.has(z.key))return water.get(z.key)
    // Sample the same shoreline used for casting. A dry sample is
    // inconclusive, so the key describes likely fishing spots only.
    let point=null
    for(const x of [0,100,-100,200,-200]){
      for(const y of [0,-84,84,-168,168]){
        const kind=waterKind(z,x,y)
        if(kind){point={x,y,kind};break}
      }
      if(point)break
    }
    if(water.size>=384)water.clear()
    water.set(z.key,point)
    return point
  }
  const zone=(i,j)=>region(s.seed,s.r,i,j,s.frontier)
  const works=publicWorks(s)
  let lessons
  function destinations(id){
    if(id==='raids')return encounterSites(s)
    if(id==='pins')return [s.pin,...s.waypoints].filter(p=>p?.r===s.r)
    if(id==='caves')return [zone(...game.goals.cave),zone(...game.goals.dungeon)]
    if(id==='borders')return s.realms[s.r].sites
    if(id==='works')return works.filter(w=>w.open).map(w=>w.site)
    if(jumps.has(id))return jumps.get(id)
    if(id==='towns'){
      const towns=[...s.realms[s.r].sites,...routeCities(s).filter(z=>z.type==='outpost')]
      jumps.set(id,towns)
      return towns
    }
    const spots=[],found=new Set(),limit=id==='biomes'?23:8
    const nearby=[]
    for(let i=-limit;i<=limit;i++)for(let j=-limit;j<=limit;j++){
      if(i||j)nearby.push({i:s.i+i,j:s.j+j,d:i*i*W*W+j*j*H*H})
    }
    for(const {i,j} of nearby.sort((a,b)=>a.d-b.d)){
      if(!insidePlanet(s.seed,s.r,s.frontier,i*W,j*H))continue
      const z=zone(i,j)
      if(id==='hunts'){
        const pack=habitat(z)
        if(!pack.length||found.has(pack)&&!onFrontier(s))continue
        found.add(pack)
      }else if(id==='biomes'){
        if(found.has(z.biome))continue
        found.add(z.biome)
      }else if(!shore(z))continue
      spots.push(z)
      if(spots.length>=8)break
    }
    if(id==='fishing')spots.unshift(...rods)
    jumps.set(id,spots)
    return spots
  }
  function switchView(tab='Region'){
    side.classList.toggle('layersOpen',tab==='Layers')
    side.classList.toggle('indexOpen',tab==='Bosses'||tab==='Train')
    for(const b of bar.children)b.setAttribute('aria-pressed',String(b.textContent===tab))
    roster.hidden=tab!=='Bosses'
    training.hidden=tab!=='Train'
    if(!training.hidden&&!training.childElementCount)listTraining()
    facts.hidden=legend.hidden=!roster.hidden||!training.hidden
    side.scrollTop=0
  }
  const next={},buttons={}
  function jump(id){
    const list=destinations(id)
    if(!list.length)return
    const k=(next[id]||0)%list.length
    next[id]=k+1
    const {i,j}=list[k]
    layers[id]=true
    inspect(i,j,id==='works'?'skill-construction':id)
  }
  function portrait(species){
    const src=frontierSprite(species,2),art=canvas(src.width,src.height)
    art.getContext('2d').drawImage(src,0,0)
    return art
  }
  function listTraining(){
    const fishing=destinations('fishing').find(p=>Number.isInteger(p.i)&&Number.isInteger(p.j))
    lessons=skillDestinations(game,destinations('hunts')[0],fishing&&zone(fishing.i,fishing.j))
    const menu=el('div','atlasSkillNav')
    training.append(menu)
    function group(name,title){
      const header=el('div','atlasBossTitle',title)
      menu.append(button(game,name,()=>header.scrollIntoView({block:'start'}),'atlasFilter'))
      training.append(header)
    }
    group('Skills','Where to train')
    function lessonCard(l,site=false){
      const {id,z,art,level,title,name,work}=l
      const btn=button(game,'',()=>{
        if(work)layers.works=true
        inspect(z.i,z.j,'skill-'+id)
      },'atlasLesson')
      const text=el('div')
      text.append(el('strong','',site?name:title+' · Lv. '+level),
        el('small','',site?(work.open?work.name:work.issue):name+' · '+z.i+', '+(-z.j)))
      btn.append(icon(art),text,el('span','atlasGo','›'))
      btn.dataset.skill=id
      training.append(btn)
    }
    lessons.filter(l=>!l.work||l===lessons[0]).forEach(l=>lessonCard(l))
    group('Works','Construction · Public works')
    training.append(el('small','','Visit the district, then open War & aid → Public works. You can also saw braces at the Guild workshop.'))
    lessons.filter(l=>l.work).forEach(l=>lessonCard(l,true))
    const hunts=button(game,'Hunts',()=>title.scrollIntoView({block:'start'}),'atlasFilter')
    menu.append(hunts)
    const tool=activeTool(s),art=selected(s,tool)
    const hit=game.damageFor(tool,art,s.slot===1||s.slot===2)
    const title=el('div','atlasBossTitle','Veteran hunts')
    title.append(el('small','',huntDelay/60+' min respawn'))
    training.append(title,el('small','',art.name+' · '+hit+' base damage'))
    for(const {name,z,low,high,pack} of trainingGrounds(s)){
      const card=button(game,'',()=>{
        layers.hunts=true
        inspect(z.i,z.j,'hunts')
      },'atlasHuntCard')
      const info=el('div'),lo=Math.ceil(low/hit),hi=Math.ceil(high/hit)
      info.append(el('strong','','Rank '+name+' · '+areaName(z)),
        el('span','',low+'–'+high+' HP · ~'+(lo===hi?lo:lo+'–'+hi)+' hits'),
        el('small','',pack[0].name+' · '+z.i+', '+(-z.j)))
      card.append(portrait(pack[0]),info,el('span','atlasGo','›'))
      card.setAttribute('aria-label','Find veteran rank '+name)
      training.append(card)
    }
    training.append(el('small','','Select a hunt, then set a pin. Elements, gear condition and special attacks can change the hit count.'))
  }
  function bossCard(lair,link){
    const {boss,status,stats}=lair
    const card=link?button(game,'',()=>inspect(lair.i,lair.j,'boss'),'atlasBossCard'):el('div','atlasBossCard')
    const info=el('div'),location=lair.name+' · '+lair.i+', '+(-lair.j)
    const state=status||'Danger'
    card.classList.toggle('defeated',!!status)
    info.append(el('strong','',boss.name),el('span','',stats),el('small','',state+' · '+(link?location:boss.attack)))
    card.append(portrait(boss),info)
    if(link){
      card.setAttribute('aria-label','Find '+boss.name+' · '+stats+' · '+state)
      card.append(el('span','atlasGo','›'))
    }
    return card
  }
  function showPlanet(bounds,isles){
    switchView()
    quick.hidden=bar.hidden=legend.hidden=true
    section.replaceChildren(el('div','atlasRegionTip','Islands · '+isles.length))
    for(const p of isles){
      const find=button(game,'',()=>inspect(p.i,p.j,'island'),'atlasSpecies atlasNearby atlasIsle')
      const text=el('div')
      const detail=p===bounds.gullwake?'Tutorial Island · One way':(p.people?p.people+' · ':'')+p.i+', '+(-p.j)
      text.append(el('span','',p.name),el('small','',detail))
      find.append(icon(p===bounds.gullwake?'sun':p.people?'house':'compass'),text,el('span','','›'))
      section.append(find)
    }
  }
  function update(z,focus,lair,isle,locked){
    bar.hidden=false
    quick.hidden=locked
    for(const [id,b] of Object.entries(buttons)){
      b.setAttribute('aria-pressed',String(layers[id]))
      if(id==='pins'||id==='works')b.nextSibling.disabled=!destinations(id).length
    }
    if(locked){
      section.replaceChildren(el('div','atlasHeading','Gullwake Isle · Tutorial Island'),
        el('div','atlasRegionTip','The ferry takes new couriers to Bloomreach. Once you leave Gullwake, you cannot return.'))
      switchView()
      return
    }
    const raid=encounterSite(z)
    const wild=raid?[]:habitat(z).filter(o=>o!==lair?.boss)
    const info=regionInfo(z),pack=[...(raiderGroup(z,raid)||[]),...wild],water=shore(z)
    const block=el('div','atlasBiome')
    const sea=z.type==='sea',beach=z.type==='coast'&&shoreZone(z)
    block.style.setProperty('--biome',sea?'#84dcff':beach?'#ffe19c':biomeInk(z,info))
    block.append(el('strong','',isle?.name||(sea||beach?areaName(z):info.name)),
      el('small','',isle?.people||(sea?'Deep water':beach?'Sandy coast':info.climate+' · '+info.material)))
    const tip=el('div','atlasRegionTip',sea?'Sail across the sea to reach the outer islands.':info.tip)
    section.replaceChildren(block,tip)
    const province=nearestSite(s,s.r,z.i,z.j),rule=province.v.rule
    const owner=rule==='rival'?culture(z).rival:rule==='crown'?'Your crown':culture(z).kingdom
    section.append(el('div','atlasCivic',province.name+' territory · '+owner))
    const crossing=roadLandmark(z)
    if(crossing){
      const {i,j,x,y,water,name}=crossing
      const link=button(game,'',()=>inspect(i,j,'crossing'),'atlasSpecies atlasNearby')
      const note=el('div')
      note.append(el('span','',name+(water?' · '+water:'')),
        el('small','','Region '+i+', '+(-j)+' · Local '+(x-i*W)+', '+(j*H-y)))
      link.append(icon('compass'),note,el('span','','›'))
      section.append(link)
    }
    const hunting=el('div')
    const rank=pack[0]?.veteran
    const heading=el('div','atlasHeading',lair?'Lair guards':rank?'Danger · Veteran '+ranks[rank-1].name:pack.length?'Hunting':'Nearby hunts')
    hunting.append(heading)
    if(!pack.length){
      // Give safe regions a useful next step without marking the targets as seen.
      for(const target of destinations('hunts').slice(0,2)){
        const b=button(game,'',()=>{
          layers.hunts=true
          inspect(target.i,target.j,'hunts')
        },'atlasSpecies atlasNearby')
        const monster=raiderGroup(target)?.[0]||habitat(target)[0],text=el('div')
        text.append(el('span','',monster.name),el('small','',areaName(target)+' · '+target.i+', '+(-target.j)))
        b.append(portrait(monster),text,el('span','','›'))
        hunting.append(b)
      }
    }
    for(const species of pack){
      const line=el('div','atlasSpecies'),desc=el('div')
      const damage=species.veteran?' · '+(species.damage+z.r*2)+' damage':''
      const hp=species.shape==='raider'?raiderHP(z,species):speciesHP(z,species)
      desc.append(el('span','',species.name),el('small','',hp+' HP'+damage+' · '+species.attack))
      line.append(portrait(species),desc);hunting.append(line)
    }
    if(focus==='hunts')section.prepend(hunting)
    else section.append(hunting)
    if(water){
      const start=fishingGround(z,z)*4
      const row=el('div','atlasCatch')
      const heading=el('div','atlasHeading','Fishing · '+water.kind)
      for(let id=start;id<start+4;id++){
        const name=fishGuide[id][0],item=el('span','',name)
        item.prepend(fishSprite(id));row.append(item)
      }
      if(focus==='fishing')section.prepend(heading,row)
      else section.append(heading,row)
    }
    const work=works.find(w=>w.site.i===z.i&&w.site.j===z.j)
    if(wards.includes(z.type)){
      const city=cityInfo(s,z),order=cityOrder(z),c=culture(z),rule=city?.p.v.rule||work?.site.v.rule
      const town=work?.site.name||areaName(z)
      if(city)section.prepend(
        el('div','atlasCivic',city.ruler+' · '+city.role),
        el('div','atlasCivic',city.state+' · '+city.duty+'% tax · Favor '+city.record.favor+'/20'),
        el('div','atlasRegionTip',city.law+' Ask a guard about '+city.shop+'. Departures in Places → Routes.'))
      section.prepend(el('div','atlasHeading',town+' · '+(rule==='rival'?c.rival:rule==='crown'?'Your realm':c.kingdom)),
        el('div','atlasCivic','Faith · '+order.faith),el('div','atlasCivic','Army · '+order.army))
    }
    if(work&&focus!=='skill-construction'){
      const job=button(game,'',()=>inspect(z.i,z.j,'skill-construction'),'atlasLesson')
      const label=el('div')
      label.append(el('strong','','Construction'),el('small','',work.open?work.name:work.issue))
      job.append(icon('house'),label,el('span','atlasGo','›'))
      section.prepend(job)
    }
    const lesson=lessons?.find(l=>focus==='skill-'+l.id&&z.i===l.z.i&&z.j===l.z.j)
    if(lesson||work&&focus==='skill-construction'){
      const title=el('div','atlasHeading',lesson?lesson.title+' · Lv. '+lesson.level:'Construction')
      const hint=lesson?.hint||work.name+' · '+work.detail+' · War & aid → Public works'
      section.prepend(title,el('div','atlasRegionTip atlasLessonHelp',hint))
    }
    if(lair)section.prepend(bossCard(lair,false),el('div','atlasRegionTip',
      lair.status==='Defeated'?'This boss is gone for good. Only the guards return.':
      lair.status?'Your settlement keeps this boss away.':lair.boss.hint))
    if(raid){
      const job=raidEntries(game).find(e=>e.id===raid.id)
      section.prepend(el('div','atlasHeading',job.type),el('div','atlasCivic',job.title+' · '+job.status),
        el('div','atlasRegionTip',job.objective+' · '+job.detail))
    }
    if(z.type==='dungeon')section.prepend(el('div','atlasHeading',game.w.boss),el('div','atlasRegionTip',vaultHint(game)))
    for(const rod of rods.filter(l=>l.i===z.i&&l.j===z.j)){
      const row=el('div','atlasRod'),label=el('div')
      label.append(el('span','','Rod '+rod.n+' · '+(rod.remaining?Math.ceil(rod.remaining)+'s':'Bite!')),
        el('small','',rod.x+', '+(-rod.y)+(rod.inside?' · '+rod.inside:'')))
      const mark=button(game,s.fishing.track===rod.n?'Unpin rod':'Pin rod',()=>{
        pinRod(game,rod)
        layers.pins=true
        inspect(z.i,z.j,'fishing')
      })
      row.append(label,mark)
      section.prepend(row)
    }
    switchView()
  }
  for(const name of ['Region','Layers'])bar.append(button(game,name,()=>switchView(name),'atlasFilter'))
  const train=button(game,'Train',()=>switchView(training.hidden?'Train':'Region'),'atlasFilter atlasTrainTab')
  train.prepend(icon('sword'))
  bar.append(train)
  if(threats.length){
    const bosses=button(game,'Bosses',()=>switchView(roster.hidden?'Bosses':'Region'),'atlasFilter atlasBossTab')
    bosses.prepend(icon('skull'));bar.append(bosses)
    const title=el('div','atlasBossTitle','World bosses')
    title.append(el('small','',threats.filter(o=>o.status==='Defeated').length+'/'+threats.length+' defeated'))
    roster.append(title)
    for(const lair of threats)roster.append(bossCard(lair,true))
    roster.append(el('small','','Set a pin on a live lair. The mint arrow follows its boss until defeat. Damage is shown before armor.'))
  }
  const layerOptions=[
    ['raids','Raids','skull','raid site'],
    ['works','Public works','hammer','construction project'],['hunts','Hunts','sword','hunting region'],['caves','Caves','crystal','cave or dungeon'],
    ['towns','Towns','house','settlement'],['fishing','Fishing','fish','fishing spot'],
    ['biomes','Biomes','flower','biome'],['pins','Pins','map','pin or saved point'],['borders','Borders','shield','province']
  ]
  for(const [id,name,img,word] of layerOptions){
    const row=el('div','atlasLayerRow')
    const b=button(game,name,()=>{
      layers[id]=!layers[id]
      b.setAttribute('aria-pressed',String(layers[id]))
      refresh()
    },'atlasLayer')
    b.dataset.layer=id;b.prepend(icon(img))
    buttons[id]=b
    const find=button(game,'›',()=>jump(id),'atlasNext')
    find.title='Find next '+word;find.setAttribute('aria-label',find.title)
    row.append(b,find);legend.append(row)
  }
  for(const [id,text,img] of [['hunts','Find hunt','sword'],['caves','Find cave','crystal']]){
    const b=button(game,text,()=>jump(id),'atlasTool')
    b.prepend(icon(img));quick.append(b)
  }
  const guide=el('small','atlasLayerHint','Tap a layer to show or hide it. Use › to find a nearby location.')
  legend.append(guide)
  facts.append(quick,section)
  field.before(stage);stage.append(field,side)
  side.append(bar,legend,facts,roster,training)
  switchView()
  return {layers,shore,update,showPlanet,works}
}

function worldChart(game,close,c,field,footer,count,openPlaces,focus){
  const {s}=game,ctx=c.getContext('2d')
  const continuous=!!s.continent
  const bounds=continuous&&planetBounds(s.seed,s.r,s.frontier)
  const isles=continuous?[bounds.gullwake,...bounds.islands].filter(Boolean):[]
  const locked=(i,j)=>isGullwake(s.seed,s.r,s.frontier,i,j)
  const legal=(i,j)=>insidePlanet(s.seed,s.r,s.frontier,i*W,j*H)
  if(continuous&&focus&&!legal(focus.i,focus.j)&&!locked(focus.i,focus.j))focus=null
  let whole=false
  if(continuous)field.classList.add('atlasLand')
  const visited=Object.keys(s.seen).filter(key=>key.startsWith(s.r+':')&&key.endsWith(':'))
  count.textContent=visited.length+' explored'
  const [mission,target]=game.goal()
  const icons={harbor:'warp',city:'coin',village:'mail',cave:'crystal',dungeon:'skull',outpost:continuous?'house':'fire'}
  const pics=Object.fromEntries([...Object.values(icons),'compass','sword','house','fish','hammer'].map(name=>[name,icon(name)]))
  const center={i:focus?.i??s.i,j:focus?.j??s.j},selected={...center,spot:null}
  let zoom=continuous?(focus?125:0):1,sx=1,sy=1,background,staticLayer,dirty=true,land
  const active=()=>selected.i===s.i&&selected.j===s.j
  const seen=(i,j)=>!!s.seen[zoneKey(s.r,i,j)]
  const quest=(i,j)=>target&&target[0]===i&&target[1]===j
  const known=(i,j)=>seen(i,j)||Math.abs(i)+Math.abs(j)<=1
  const coord=(i,j)=>[Math.round(c.width*.5+(i-center.i)*sx),Math.round(c.height*.5+(j-center.j)*sy)]
  function zone(i,j){
    if(continuous)return region(s.seed,s.r,i,j,s.frontier)
    if(i===s.i&&j===s.j)return game.zone
    return {i,j,r:s.r,seed:hash(s.seed,s.r,i,j,30),type:areaAt(s.seed,s.r,i,j)}
  }
  const pinHere=()=>s.pin?.r===s.r
  const pinned=(i,j)=>pinHere()&&s.pin.i===i&&s.pin.j===j
  const landmarks=continuous?[[0,0],[0,-1],...Object.values(game.goals)]:[]
  const berth=pad(s),hasShip=(i,j)=>i===berth.i&&j===berth.j
  const hatch={...berth,y:berth.y+24}
  if(continuous&&!landmarks.some(([i,j])=>hasShip(i,j)))landmarks.push([berth.i,berth.j])
  const docked=(i,j)=>s.waystones?.[zoneKey(s.r,i,j)]
  const threats=continuous?lairs(s.seed,s.r,s.frontier).map(site=>({
    ...site,status:lairState(s,site),
    stats:site.boss.hp.toLocaleString('en-US')+' HP · '+(site.boss.damage+s.r*2)+' damage'
  })):[]
  const localWorld=onFrontier(s)?'planet'+s.frontier:'realm'+s.r
  const rods=s.fishing.lines.filter(o=>rodWorld(o)===localWorld)
  const lairAt=(i,j)=>threats.find(site=>site.i===i&&site.j===j)
  const raids=encounterSites(s)
  const inspector=continuous&&regionAtlas(game,field,inspect,refresh,threats,rods)
  const layers=inspector.layers
  const markers=[]
  const captions=[]
  function overview(){
    const fit=framing(s,landmarks,target,c)
    zoom=fit.zoom
    center.i=fit.i;center.j=fit.j
  }
  function inspect(i,j,mode){
    zoom=Math.max(zoom,Math.min(140,c.height*.52))
    select(i,j,true,null,mode)
  }
  function continentControls(){
    field.querySelector('.atlasPinFind').hidden=!pinHere()
    if(whole){
      const title=(s.planetName||game.w.name)+' · '+bounds.size.toLocaleString('en-US')+' × '+bounds.size.toLocaleString('en-US')+' px'
      const detail='Select a location to zoom in.'
      inspector.showPlanet(bounds,isles)
      footer.replaceChildren(infoRow(title,detail,[]))
      c.setAttribute('aria-label',title+'. '+detail)
      return
    }
    const {i,j}=selected,z=zone(i,j),home=hasShip(i,j),stone=docked(i,j)
    const tag=home?'Ship':z.type==='village'?'Village':charterCity(z)?'Charter city':z.type==='city'?'City':z.type==='cave'?'Cave':z.type==='dungeon'?'Dungeon':
      z.type==='sea'?'Deep water':z.type==='coast'&&shoreZone(z)?'Sandy coast':regionInfo(z).climate
    const lair=lairAt(i,j)
    const reserved=locked(i,j)
    const isle=reserved?bounds.gullwake:isles.find(p=>p.i===i&&p.j===j)
    inspector.update(z,selected.mode,lair,isle,reserved)
    const bookmark=s.waypoints.find(o=>o.r===s.r&&o.i===i&&o.j===j&&
      (!selected.spot||distance(o,selected.spot)*sx/W<9))
    const title=(isle?.name||lair?.name||bookmark?.name||stone?.name||courtName(z))+'  ·  '+i+', '+(-j)
    const buttons=[]
    const held=pinned(i,j)
    let detail=quest(i,j)?mission:[isle?.people||tag,active()?'Here':stone?'Waystone':seen(i,j)?'Visited':'Unexplored'].join(' · ')
    if(lair)detail=lair.boss.name+' · '+(lair.status||'World boss')
    const raid=encounterSite(z)
    if(raid)detail=raidQuests[raid.kind].type+' · '+raidQuests[raid.kind].title
    if(z.type==='dungeon')detail=game.w.boss+' · '+vaultHint(game)
    if(held)detail='Following pin · '+detail
    const clear=held||active()&&pinHere()
    const setPin=button(game,clear?'Clear pin':'Set pin',()=>{
      if(!submitAtlas(game,clear?'unpin':'pin',clear?null:{r:s.r,i,j}))return
      if(!clear)layers.pins=true
      controls();refresh()
    },clear?'action':'action primary')
    setPin.dataset.localControl=''
    setPin.disabled=!clear&&(!legal(i,j)||!!lair?.status||active()&&!lair)
    if(!reserved)buttons.push(setPin)
    if(reserved)detail='Tutorial Island · One-way ferry'
    else if(s.inside)buttons.push(button(game,game.zone.cabin?'Disembark':game.zone.moon?'Return shuttle':game.zone.shop?'Step outside':'Leave chamber',()=>{close();game.leaveRoom()}))
    else {
      const point=selected.spot||(home?hatch:{r:s.r,i,j})
      if(discovered(s,point)&&insidePlanet(s.seed,s.r,s.frontier,i*W+(point.x||0),j*H+(point.y||0))){
        const here=active()&&!selected.spot
        if(!bookmark||here)buttons.push(button(game,here?'Save here':'Save point',()=>openPlaces(here?undefined:{...location(s,point),...point})))
        if(!here||bookmark&&distance(s,bookmark)>=2)buttons.push(teleportButton(game,close,bookmark||point))
      }
      if(!hasShip(s.i,s.j)&&!home)buttons.push(teleportButton(game,close,hatch,'Recall'))
      if((game.cd>0||!game.canRest())&&buttons.length>1)detail='Leave combat to teleport'
    }
    footer.replaceChildren(infoRow(title,detail,buttons))
    const legend=el('div','atlasLegend')
    for(const [color,label,id] of [[cream,'You'],[gold,'Quest','quest'],[mint,'Pin','pins'],['#e999ff','Waystones','stones'],['#ff8c73','Saved','saved']]){
      const key=button(game,label,()=>{
        if(!id)return inspect(s.i,s.j)
        layers[id]=!layers[id]
        if(id==='saved'&&layers.saved)layers.pins=true
        controls();refresh()
      },'atlasKey')
      key.setAttribute('aria-label',id?'Toggle '+label.toLowerCase()+' markers':'Show my location')
      if(id)key.setAttribute('aria-pressed',String(layers[id]&&(id!=='saved'||layers.pins)))
      const mark=el('i')
      mark.style.background=color;key.prepend(mark);legend.append(key)
    }
    legend.append(el('span','atlasTip','Drag to pan · Tap to select'))
    footer.append(legend)
    c.setAttribute('aria-label',title+'. '+detail+'. Arrow keys select a region. Plus and minus zoom.')
  }
  function controls(){
    if(continuous)return continentControls()
    const {i,j}=selected,z=zone(i,j)
    const here=active(),charted=seen(i,j)
    const title=(known(i,j)?areaName(z):'Uncharted')+'  ·  '+i+', '+(-j)
    const buttons=[]
    let detail=here?'You are here':charted?'Visited':known(i,j)?'Cross a bridge to visit':'Explore this island on foot'
    if(quest(i,j))detail=mission
    if(!here&&charted){
      const blocked=s.inside||combat(game)
      const go=teleportButton(game,close,{r:s.r,i,j})
      if(blocked)detail=s.inside?'Leave the chamber to travel':'Lose nearby enemies to travel'
      buttons.push(go)
    }
    if(s.inside)buttons.push(button(game,'Leave chamber',()=>{close();game.leaveRoom()}))
    else if(!hasShip(s.i,s.j)){
      const recall=teleportButton(game,close,hatch,'Recall to Moth')
      if(combat(game))detail='Lose nearby enemies to travel'
      buttons.push(recall)
    }
    footer.replaceChildren(infoRow(title,detail,buttons))
    const legend=el('div','atlasLegend')
    for(const [color,label] of [[cream,'You'],[gold,'Quest'],[mint,'Ally'],['#ff5362','Foe']]){
      const span=el('span','',label),pin=el('i')
      pin.style.background=color;span.prepend(pin);legend.append(span)
    }
    legend.append(el('span','atlasTip','Drag to pan · Select an island'))
    footer.append(legend)
    c.setAttribute('aria-label',title+'. '+detail+'. Use arrow keys to select islands and plus or minus to zoom.')
  }

  const courtName=z=>s.realms[s.r].sites.find(p=>p.i===z.i&&p.j===z.j)?.name||areaName(z)
  function provinceBorders(b,court){
    // Exactly the same nearest-seat policy governs the tax and raid state.
    const seat=(i,j)=>nearestSite(s,s.r,i,j)
    for(const z of land.zones){
      const {i,j}=z,p=seat(i,j)
      const [x,y]=coord(i-.5,j-.5),[u,v]=coord(i+.5,j+.5)
      const color=p.v.rule==='rival'?'#ff7461':p.v.rule==='crown'?mint:gold
      if(p.v.rule!=='realm')box(b,x,y,u-x,v-y,color+'35')
      if(seat(i+1,j)!==p)box(b,u-1,y,2,v-y,color+'be')
      if(seat(i,j+1)!==p)box(b,x,v-1,u-x,2,color+'be')
    }
    for(const p of court.sites){
      const [x,y]=coord(p.i,p.j)
      diamond(b,x,y,6,ink)
      diamond(b,x,y,4,p.v.rule==='rival'?'#ff7461':p.v.rule==='crown'?mint:gold)
    }
  }
  function mapLayers(b){
    // A loose lattice keeps the overview legible. Zoom in to reveal all
    // regional hunting grounds and individual sampled stretches of water.
    const stride=Math.max(1,Math.ceil(112/sx))
    const blocked=(x,y)=>x<9||x>c.width-9||y<9||y>c.height-12||
      markers.some(m=>Math.abs(x-m.x)<26&&Math.abs(y-m.y)<27)||
      captions.some(l=>Math.abs(x-l.x)<l.r+12&&Math.abs(y-l.y)<22)
    const badge=(name,x,y,z,color,mode,art=pics[name])=>{
      if(blocked(x,y))return
      markers.push({x,y,i:z.i,j:z.j,mode})
      disk(b,x,y,12,ink);disk(b,x,y,10,color)
      const size=name==='sword'?22:16
      b.drawImage(art,x-size/2,y-size/2,size,size)
    }
    const labels=[]
    if(layers.works)for(const {site,open} of inspector.works){
      const [x,y]=coord(site.i,site.j)
      if(!open)continue
      badge('hammer',x,y-32,site,'#237763','skill-construction')
    }
    if(layers.fishing)for(const rod of rods){
      const [x,y]=coord(rod.i+rod.x/W,rod.j+rod.y/H)
      if(blocked(x,y))continue
      badge('fish',x,y,rod,rod.remaining?'#1769a7':'#b26933','fishing')
      titleAt(b,'Rod '+rod.n+(rod.remaining?'':' !'),x,y-18,rod.remaining?mint:gold,16)
    }
    for(const z of land.zones){
      const {i,j}=z,[x,y]=coord(i,j)
      if(z.type==='gullwake'||z.folk)continue
      if(layers.towns&&['borough','hamlet','outpost','garrison','abbey'].includes(z.type)&&sx>=(z.type==='borough'||z.type==='hamlet'||charterCity(z)?24:72)){
        badge('house',x,y,z,'#ae7548')
        if(sx>=70||z.type==='borough'||z.type==='hamlet'||charterCity(z))titleAt(b,courtName(z),x,y+22,cream,15)
        continue
      }
      const selectedHere=i===selected.i&&j===selected.j
      if(!selectedHere&&(i%stride||j%stride))continue
      if(layers.fishing){
        const p=inspector.shore(z)
        if(p){
          const [u,v]=coord(i+p.x/W,j+p.y/H)
          badge('fish',u,v,z,'#15758b','fishing')
        }
      }
      if(layers.biomes&&z.type!=='sea'&&!blocked(x,y-19)){
        const info=regionInfo(z)
        if(!labels.some(m=>Math.abs(x-m.x)<100&&Math.abs(y-m.y)<28||m.id===info.id&&Math.hypot(x-m.x,y-m.y)<159)){
          labels.push({id:info.id,x,y})
          titleAt(b,info.climate,x,y-19,biomeInk(z,info),18)
        }
      }
      if(layers.hunts){
        const creature=raiderGroup(z)?.[0]||habitat(z)[0]
        if(creature)badge('sword',x,y,z,'#a84355','hunts',frontierSprite(creature,2))
      }
    }
  }
  function nameLandmarks(b){
    // Keep labels clear of other markers, zoom controls and the bottom dock.
    // On a very small overview, try shorter names before omitting a label.
    const size=sx<30?15:18
    b.font=size+'px Jersey,monospace'
    const free=(x,y,r)=>x>r+3&&x<c.width-r-3&&y>10&&y<c.height-10&&
      !(x+r>c.width-50&&y<138)&&!(x-r<36&&y<39)&&
      !(x-r<Math.min(262,c.width-35)&&y>c.height-47&&!whole)&&
      !markers.some(m=>Math.abs(x-m.x)<r+m.half&&Math.abs(y-m.y)<10+m.half)&&
      !captions.some(l=>Math.abs(x-l.x)<l.r+r+5&&Math.abs(y-l.y)<size+3)
    for(const m of markers){
      const {x,y,half,name,short,tint}=m
      if(!name||x<0||x>=c.width||y<0||y>=c.height)continue
      for(const word of new Set([name,short])){
        if(!word)continue
        const r=Math.ceil(b.measureText(word).width/2)+3
        const offsets=[[0,half+11],[0,-half-11],[half+r+3,0],[-half-r-3,0]]
        const fit=offsets.find(([u,v])=>free(x+u,y+v,r))
        if(!fit)continue
        const [u,v]=fit
        titleAt(b,word,x+u,y+v,tint,size)
        captions.push({x:x+u,y:y+v,r})
        break
      }
    }
  }
  function islandMarks(b){
    for(const p of isles){
      const [x,y]=coord(p.i,p.j)
      if(x<0||y<0||x>=c.width||y>=c.height)continue
      const tutorial=p===bounds.gullwake
      markers.push({x,y,i:p.i,j:p.j,name:p.name,short:tutorial?'Gullwake':'',
        tint:tutorial?gold:cream,half:tutorial?10:p.people?8:4,mode:'island'})
      if(tutorial)beacon(b,x,y)
      else if(p.people)b.drawImage(pics.house,x-9,y-9,18,18)
      else{diamond(b,x,y,4,ink);diamond(b,x,y,2,mint)}
    }
  }
  function continentChart(){
    const i0=Math.max(bounds.minI,Math.floor(center.i+.5-c.width/(2*sx)))
    const j0=Math.max(bounds.minJ,Math.floor(center.j+.5-c.height/(2*sy)))
    const i1=Math.min(bounds.maxI,Math.floor(center.i+.5+c.width/(2*sx)))
    const j1=Math.min(bounds.maxJ,Math.floor(center.j+.5+c.height/(2*sy)))
    // At continental scales increase the area per tile, keeping the worker
    // queue proportional to the display instead of the size of the planet.
    const span=2**Math.max(0,Math.ceil(Math.log2(boundsScale(c)/sx)))
    const n=span===1?tileSize(sx):24
    if(!land||land.n!==n||land.span!==span||i0<land.i0||j0<land.j0||i1>land.i1||j1>land.j1){
      land=landSheet(s,Math.max(bounds.minI,i0-1),Math.max(bounds.minJ,j0-1),
        Math.min(bounds.maxI,i1+1),Math.min(bounds.maxJ,j1+1),n,c,span)
    }
    flush(land)
    c.setAttribute('aria-busy',String(land.pending.size>0))
    if(!staticLayer||staticLayer.width!==c.width||staticLayer.height!==c.height)
      staticLayer=canvas(c.width,c.height)
    const b=staticLayer.getContext('2d')
    const [left,top]=coord(land.i0-.5,land.j0-.5)
    const [right,bottom]=coord(land.i1+.5,land.j1+.5)
    const [west,north]=coord(-bounds.half/W,-bounds.half/H)
    const [east,south]=coord(bounds.half/W,bounds.half/H)
    if(west>0||north>0||east<c.width||south<c.height){
      if(!background||background.width!==c.width||background.height!==c.height)background=space(c.width,c.height,s.seed)
      b.drawImage(background,0,0)
      b.strokeStyle='#9d7c8f';b.lineWidth=2;b.strokeRect(west,north,east-west,south-north)
    }
    b.save()
    b.beginPath();b.rect(west,north,east-west,south-north);b.clip()
    // Interpolate only the geographic samples. Keep markers and labels sharp.
    b.imageSmoothingEnabled=true
    b.drawImage(land.sheet,left,top,right-left,bottom-top)
    b.imageSmoothingEnabled=false
    b.fillStyle='#160f272a';b.fillRect(0,0,c.width,c.height)
    if(span===1)atlasRelief(b,land,left,top,right-left,bottom-top)
    b.restore()
    markers.length=0;captions.length=0
    islandMarks(b)
    if(whole){
      nameLandmarks(b)
      dirty=false
      return
    }
    const home=s.estates?.[s.r],court=s.realms?.[s.r]
    if(layers.borders&&court)provinceBorders(b,court)
    if(layers.towns&&home&&court){
      b.save()
      b.lineJoin='round';b.lineCap='round'
      for(const p of court.sites){
        if(!p.v.road)continue
        const road=roadShipment(s,home,p,0)
        if(!road)continue
        b.beginPath()
        for(const n of road.route.nodes)b.lineTo(...coord(n.x/W,n.y/H))
        b.strokeStyle='#241732b0';b.lineWidth=4;b.stroke()
        b.strokeStyle=roadOpen(court,p)?'#ffcb72':'#b9868f';b.lineWidth=2;b.stroke()
        const [x,y]=coord(p.i,p.j)
        diamond(b,x,y,5,ink)
        diamond(b,x,y,3,p.v.rule==='rival'?'#ff8359':p.v.rule==='crown'?mint:gold)
      }
      b.restore()
    }
    for(const z of land.zones){
      const {i,j}=z
      const [x,y]=coord(i,j)
      if(seen(i,j)){
        disk(b,x,y,2,'#20183299');disk(b,x,y,1,'#ffecb6')
      }
      if(sx>=148&&!icons[z.type]&&!layers.biomes&&!wards.includes(z.type)&&!lairAt(i,j)&&!encounterSite(z)&&
          !['sea','gullwake'].includes(z.type)&&Math.hypot(i*W,j*H)<bounds.half*.72)titleAt(b,areaName(z),x,y+sy*.30,'#f9dfbe',15)
    }
    const follow=pinHere()?(layers.pins?[s.pin.i,s.pin.j]:null):layers.quest&&target
    if(follow){
      const [x,y]=coord(s.i+(s.inside?0:s.x/W),s.j+(s.inside?0:s.y/H))
      const [a,d]=coord(...follow)
      const length=Math.hypot(a-x,d-y)||1
      // Draw only the visible stretch, including for pins far beyond the viewport.
      const offset=((c.width/2-x)*(a-x)+(c.height/2-y)*(d-y))/length
      const reach=Math.hypot(c.width,c.height)/2
      for(let k=Math.max(9,Math.ceil((offset-reach)/7)*7);k<Math.min(length-6,offset+reach);k+=7){
        const u=x+k*(a-x)/length,v=y+k*(d-y)/length
        disk(b,u,v,2,'#25163780');disk(b,u,v,1,pinHere()?mint:gold)
      }
    }
    const [u,v]=coord(selected.i,selected.j)
    const dx=Math.max(11,Math.round(sx*.47)),dy=Math.max(11,Math.round(sy*.47))
    box(b,u-dx,v-dy,dx*2,dy*2,'#83f5d632')
    for(const a of [-1,1])for(const d of [-1,1]){
      const width=Math.min(10,dx-2),height=Math.min(10,dy-2)
      box(b,u+a*dx-(a>0?width-2:0)-1,v+d*dy-1,width+2,4,ink)
      box(b,u+a*dx-1,v+d*dy-(d>0?height-2:0)-1,4,height+2,ink)
      box(b,u+a*dx-(a>0?width-2:0),v+d*dy,width,2,mint)
      box(b,u+a*dx,v+d*dy-(d>0?height-2:0),2,height,mint)
    }
    for(const [i,j] of landmarks){
      const home=hasShip(i,j),z=zone(i,j)
      if(!home&&sx<8)continue
      if(!home&&(wards.includes(z.type)&&!layers.towns||['cave','dungeon'].includes(z.type)&&!layers.caves))continue
      if(!home&&z.type==='haven'&&sx<78)continue
      const [x,y]=coord(i,j)
      const [px,py]=home?coord(i+berth.x/W,j+berth.y/H):[x,y]
      const size=sx<19?14:sx<48?18:26
      const short={city:'City',village:'Village',cave:'Cave',dungeon:'Vault'}
      markers.push({x:px,y:py,i,j,half:Math.ceil(size*.54),name:home?'Ship':areaName(z),
        short:short[z.type],tint:quest(i,j)?gold:home?mint:cream})
      disk(b,px,py,Math.ceil(size*.54),ink)
      disk(b,px,py,Math.ceil(size*.54)-2,home?'#425784':'#584067')
      b.drawImage(pics[home?'warp':icons[z.type]||'compass'],px-size/2,py-size/2,size,size)
    }
    if(layers.raids&&sx>=8)for(const p of raids){
      const {i,j,name,kind}=p,[x,y]=coord(i,j),size=sx<27?14:22
      const q=raidQuests[kind],tint=raidComplete(s,p)?mint:'#ffae7b'
      const image={bandits:'sword',pirates:'house',island:'compass',graveyard:'skull'}[kind]
      markers.push({i,j,x,y,name,short:q.type,tint,mode:'raids',half:size/2+2})
      disk(b,x,y,size/2+2,ink)
      disk(b,x,y,size/2,tint)
      disk(b,x,y,size/2-2,'#613b54')
      b.drawImage(pics[image],x-size/2,y-size/2,size,size)
    }
    // Boss markers stay visible even when regular hunting grounds are hidden.
    for(const site of threats){
      if(sx<8)break
      const {i,j,boss,status}=site,[x,y]=coord(i,j)
      const defeated=!!status
      if(x< -sx||y< -sy||x>c.width+sx||y>c.height+sy)continue
      const [a,d]=coord(i-.5,j-.5),[u,v]=coord(i+.5,j+.5)
      const accent=defeated?mint:'#ff977e',size=sx<42?20:34
      box(b,a,d,u-a,v-d,defeated?'#3eb7ac50':'#ed20266b')
      markers.push({x,y,i,j,mode:'boss',half:size/2+3})
      disk(b,x,y,size/2+3,ink)
      disk(b,x,y,size/2+1,accent)
      disk(b,x,y,size/2-1,defeated?'#1c605e':'#702033')
      b.drawImage(frontierSprite(boss,2),x-size/2,y-size/2,size,size)
      if(sx>=42){
        b.drawImage(pics.skull,x-23,y-20,16,16)
        titleAt(b,status||boss.hp.toLocaleString('en-US')+' HP',x,y+28,accent,17)
      }
    }
    nameLandmarks(b)
    mapLayers(b)
    if(selected.mode==='crossing'){
      const crossing=roadLandmark(zone(selected.i,selected.j))
      if(crossing){
        const [x,y]=coord(crossing.x/W,crossing.y/H)
        diamond(b,x,y,6,ink)
        diamond(b,x,y,4,mint)
        titleAt(b,crossing.name,x,y-16,mint,16)
      }
    }
    if(layers.stones)for(const z of land.zones){
      const stone=docked(z.i,z.j)
      if(!stone||(!z.i&&!z.j))continue
      const [x,y]=coord(z.i+(stone.x||0)/W,z.j+(stone.y||0)/H)
      stoneMarker(b,x,y)
    }
    dirty=false
  }
  function chart(){
    staticLayer=canvas(c.width,c.height)
    const b=staticLayer.getContext('2d')
    b.drawImage(background,0,0)
    const dx=c.width/(2*sx)+.55,dy=c.height/(2*sy)+.55
    const tiles=[]
    for(let i=Math.ceil(center.i-dx);i<=center.i+dx;i++)for(let j=Math.ceil(center.j-dy);j<=center.j+dy;j++){
      const [x,y]=coord(i,j),z=zone(i,j)
      tiles.push({i,j,x,y,z})
      const visible=known(i,j)
      // Edges beyond explored land fade into a chart of possibilities.
      if(visible||known(i+1,j))for(let u=0;u<sx;u+=5)box(b,x+u,y,3,2,'#b78777')
      if(visible||known(i,j+1))for(let v=0;v<sy;v+=5)box(b,x,y+v,2,3,'#b78777')
    }
    for(const {i,j,x,y,z} of tiles){
      const visible=known(i,j),here=i===s.i&&j===s.j,focus=i===selected.i&&j===selected.j
      const dw=Math.round(sx),dh=Math.round(sy)
      b.globalAlpha=here?1:seen(i,j)?.83:visible?.63:.115
      const tile=island(z,here||seen(i,j)&&zoom>=2)
      b.drawImage(tile,x-Math.round(dw*.5),y-Math.round(dh*.5),dw,Math.round(dh*(1+4/ih)))
      b.globalAlpha=1
      if(focus){
        const x1=Math.round(sx*.43),y1=Math.round(sy*.39)
        for(const a of [-1,1])for(const d of [-1,1]){
          box(b,x+a*x1-(a>0?8:0),y+d*y1,10,2,mint)
          box(b,x+a*x1,y+d*y1-(d>0?8:0),2,10,mint)
        }
      }
      if(!visible){titleAt(b,'?',x,y,'#977caa',18);continue}
      const pin=pics[icons[z.type]||'compass']
      const sz=Math.max(15,Math.min(32,Math.round(sx*.23)))
      if(!here)b.drawImage(pin,x-Math.floor(sz/2),y-Math.round(sz*.79),sz,sz)
      if(sx>85||here||focus||quest(i,j)){
        const text=areaName(z),size=Math.min(21,Math.max(14,Math.floor((sx-4)*2.65/text.length)))
        const limit=Math.min(text.length,Math.floor(sx/(size*.37)))
        const label=limit<text.length?text.slice(0,Math.max(3,limit-1))+'…':text
        titleAt(b,label,x,y+Math.round(sy*(here?.32:.21)),quest(i,j)?gold:here?mint:cream,size)
      }
    }
    dirty=false
  }
  function constrain(resized=false){
    const view=planetView(bounds,c.width,c.height,resized&&whole?0:zoom,center.i,center.j)
    center.i=view.i;center.j=view.j
    zoom=sx=view.zoom
    sy=zoom*H/W
    if(whole!==view.whole){
      whole=view.whole
      field.classList.toggle('atlasWhole',whole)
      field.querySelector('.atlasPlanetFit').setAttribute('aria-pressed',String(whole))
      controls()
    }
  }
  function draw(resized,now){
    if(continuous){
      if(!zoom)overview()
      if(resized)dirty=true
      constrain(resized)
      if(dirty||land?.changed)continentChart()
      ctx.drawImage(staticLayer,0,0)
      const project=o=>coord(s.i+o.x/W,s.j+o.y/H)
      if(sx>=120&&!s.inside)positionDots(ctx,game,project,sx>=180)
      if(target&&layers.quest){
        const [x,y]=coord(...target)
        const same=!s.inside&&!pinHere()&&s.i===target[0]&&s.j===target[1]
        const xy=same&&sx>=100&&game.target()?project(game.target()):[x+7,y-8]
        goalPin(ctx,...xy,now%1000<500)
      }
      if(pinHere()&&layers.pins){
        const mark=game.isPinnedHere()&&!s.inside&&sx>=100&&game.target()
        flag(ctx,...(mark?.pin?project(mark):coord(s.pin.i,s.pin.j)))
      }
      if(layers.pins&&layers.saved)for(const p of s.waypoints){
        if(p.r!==s.r)continue
        const [x,y]=coord(p.i+p.x/W,p.j+p.y/H)
        if(x<0||x>c.width||y<0||y>c.height)continue
        disk(ctx,x,y,5,ink);star(ctx,x,y,'#ff8c73')
        if(sx>=150)titleAt(ctx,p.name,x,y-13,'#ffb3a3',16)
      }
      if(selected.spot){
        const p=selected.spot,[x,y]=coord(p.i+p.x/W,p.j+p.y/H)
        disk(ctx,x,y,5,ink);disk(ctx,x,y,4,mint);disk(ctx,x,y,2,ink)
      }
      player(ctx,...(s.inside?coord(s.i,s.j):project(s)),s.dir)
      return
    }
    if(resized||!background){background=space(c.width,c.height,s.seed);dirty=true}
    sx=Math.max(58,Math.min(c.width/3.23,c.height/2.09)*zoom)
    sy=sx*.67
    if(dirty)chart()
    ctx.drawImage(staticLayer,0,0)
    const [x,y]=coord(s.i,s.j)
    const project=o=>[x+Math.round(sx*o.x/W),y+Math.round(sy*o.y/H)]
    if(sx>=115)positionDots(ctx,game,project,sx>=180)
    if(target){
      const [gx,gy]=coord(...target),same=s.i===target[0]&&s.j===target[1]
      const pin=same&&game.target()?project(game.target()):[gx+sx*.2,gy-sy*.13]
      goalPin(ctx,...pin,now%1000<500)
    }
    player(ctx,...project(s),s.dir)
  }
  // Pinch and drag can produce several pointer events in one frame.
  // Render the last position once, keeping the live zoom for hit testing.
  function refresh(){
    if(continuous)constrain()
    if(dirty)return
    dirty=true
    if(continuous)c.setAttribute('aria-busy','true')
    requestAnimationFrame(now=>{
      if(c.isConnected&&dirty)draw(checkSize(c),now)
    })
  }
  function select(i,j,follow=false,spot=null,mode=''){
    if(continuous&&(i<bounds.minI||i>bounds.maxI||j<bounds.minJ||j>bounds.maxJ))return
    if(continuous&&spot&&!insidePlanet(s.seed,s.r,s.frontier,i*W+spot.x,j*H+spot.y))spot=null
    selected.i=i;selected.j=j;selected.spot=spot;selected.mode=mode
    if(follow){center.i=i;center.j=j}
    controls();refresh()
  }
  function changeZoom(next){
    zoom=continuous?next:Math.min(3.4,Math.max(.58,next));refresh()
  }
  const dock=el('div','atlasDock')
  for(const [text,label,handler] of [
    ['+','Zoom in',()=>changeZoom(zoom*1.33)],['−','Zoom out',()=>changeZoom(zoom/1.33)],
    ['◎','Center on player',()=>continuous?inspect(s.i,s.j):select(s.i,s.j,true)]
  ]){
    const key=button(game,text,handler,'atlasTool')
    key.setAttribute('aria-label',label);key.title=label;dock.append(key)
  }
  field.append(dock,el('div','atlasNorth','N'))
  if(continuous){
    const find=el('div','atlasSearch')
    const pin=button(game,'Pin',()=>{layers.pins=true;if(pinHere())inspect(s.pin.i,s.pin.j)},'atlasTool atlasPinFind')
    const home=button(game,'Ship',()=>inspect(berth.i,berth.j),'atlasTool')
    const all=button(game,'Overview',()=>{overview();select(s.i,s.j)},'atlasTool')
    const planet=button(game,'Planet',()=>changeZoom(0),'atlasTool atlasPlanetFit')
    planet.title='Show the whole planet and island directory'
    planet.setAttribute('aria-pressed','false')
    home.prepend(icon('warp'));find.append(all,planet,home)
    if(rods.length){
      let next=0
      const rodsKey=button(game,'Rods',()=>{
        const rod=rods[next++%rods.length]
        layers.fishing=true
        inspect(rod.i,rod.j,'fishing')
      },'atlasTool')
      rodsKey.prepend(icon('fish'));find.append(rodsKey)
    }
    if(target){
      const quest=button(game,'Quest',()=>{layers.quest=true;inspect(...target)},'atlasTool')
      quest.prepend(icon('star'));find.append(quest)
    }
    const stones=Object.values(s.waystones||{}).filter(o=>o.r===s.r&&(o.i||o.j))
    if(stones.length){
      let next=0
      const stone=button(game,'Stones',()=>{
        const {i,j}=stones[next]
        layers.stones=true;inspect(i,j)
        next=(next+1)%stones.length
      },'atlasTool atlasStones')
      stone.title='Cycle through discovered waystones'
      find.append(stone)
    }
    find.append(pin);field.append(find)
  }else if(target){
    const pin=button(game,'Quest',()=>select(...target,true),'atlasTool atlasFind')
    pin.prepend(icon('star'));field.append(pin)
  }
  c.tabIndex=0
  c.onkeydown=e=>{
    const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(d&&whole)inspect(selected.i+d[0],selected.j+d[1])
    else if(d)select(selected.i+d[0],selected.j+d[1],true)
    else if(['+','=','-'].includes(e.key))changeZoom(zoom*(e.key==='-'?1/1.33:1.33))
    else if(e.key==='Home')whole?inspect(s.i,s.j):select(s.i,s.j,true)
    else return
    e.preventDefault();e.stopPropagation()
  }
  c.addEventListener('wheel',e=>{
    e.preventDefault();changeZoom(zoom*Math.exp(-.002*e.deltaY))
  },{passive:false})
  const pointers=new Map()
  let drag=null
  function point(e){
    const rect=c.getBoundingClientRect()
    const rotated=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    return rotated?[e.clientY-rect.top,rect.right-e.clientX]:[e.clientX-rect.left,e.clientY-rect.top]
  }
  function gap(){
    const [a,b]=pointers.values()
    return Math.max(2,Math.hypot(a[0]-b[0],a[1]-b[1]))
  }
  c.onpointerdown=e=>{
    if(e.button!==0)return
    c.setPointerCapture(e.pointerId)
    const [x,y]=point(e)
    pointers.set(e.pointerId,[x,y])
    if(pointers.size===1)drag={x,y,...center,pan:false}
    if(pointers.size===2)drag={pinch:gap(),zoom,pan:true}
  }
  c.onpointermove=e=>{
    if(!drag||!pointers.has(e.pointerId))return
    const [x,y]=point(e);pointers.set(e.pointerId,[x,y])
    if(pointers.size===2&&drag.pinch){changeZoom(drag.zoom*gap()/drag.pinch);return}
    if(drag.pinch)return
    const dx=x-drag.x,dy=y-drag.y
    if(!drag.pan&&Math.hypot(dx,dy)<5)return
    drag.pan=true
    center.i=drag.i-dx/sx;center.j=drag.j-dy/sy
    refresh()
  }
  c.onpointercancel=c.onpointerup=c.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId)||!drag)return
    if(e.type==='pointerup'&&!drag.pan){
      game.sound('ui')
      const u=center.i+(drag.x-c.width/2)/sx,v=center.j+(drag.y-c.height/2)/sy
      const mark=continuous&&markers.find(m=>Math.hypot(m.x-drag.x,m.y-drag.y)<11)
      const i=mark?.i??Math.round(u),j=mark?.j??Math.round(v)
      const spot=continuous&&sx>=100&&seen(i,j)&&Math.abs(u-i)<=.5&&Math.abs(v-j)<=.5?
        {r:s.r,i,j,x:Math.round((u-i)*W),y:Math.round((v-j)*H)}:null
      if(!continuous||mark||Math.abs(u*W)<bounds.half&&Math.abs(v*H)<bounds.half){
        if(whole)inspect(i,j,mark?.mode)
        else select(i,j,false,spot,mark?.mode)
      }
    }
    if(!pointers.size)drag=null
  }
  controls()
  repaint(c,draw)
}

// Planet names and locks come from the same seeded system as the flight chart.
// Previewing a world never visits its surface or grants its landing clearance.
function galaxyChart(game,body,close,count,choose){
  const {s}=game,away=onFrontier(s),seed=s.campaign?.seed??s.seed
  const entries=outerSystem(seed).filter(o=>o.kind==='planet'||o.kind==='realm')
  const rank=o=>o.index+(o.kind==='planet'?worlds.length:0)
  const mission=currentChapter(s)
  const next=o=>!!mission&&mission.world===rank(o)
  entries.sort((a,b)=>firstVisit(rank(a))-firstVisit(rank(b)))
  const here=o=>o.kind==='realm'?!away&&o.index===s.r:o.index===s.frontier
  const unlocked=o=>here(o)||access(s,o).open
  const status=o=>here(o)?'Here':unlocked(o)?'Unlocked':'Locked'
  const open=entries.filter(unlocked).length
  count.textContent=open+' accessible · '+(entries.length-open)+' locked'
  const panel=el('div','atlasGalaxy'),index=el('section','atlasDirectory')
  const list=el('div','atlasPlanets'),filters=el('div','atlasFilters')
  const profile=el('section','atlasProfile'),details=el('div','atlasFacts')
  const scroll=el('div','atlasDossier')
  const hero=el('div','atlasOrbit'),bg=deepSky(630,240,seed)
  const portrait=canvas(144,144,'atlasGlobe'),title=el('div','atlasIdentity')
  const controls=el('div','atlasCourse')
  const cards=new Map()
  let current=entries.find(next)||entries.find(here)||entries[0],filter='All'
  bg.className='atlasSky'
  hero.append(bg,portrait,title)
  scroll.append(hero,details)
  profile.append(scroll,controls)
  index.append(filters,list);panel.append(index,profile);body.append(panel)
  const items=Object.values(cargo)
  const lines=o=>s.fishing.lines.filter(l=>rodWorld(l)===o.id)
  function command(label,go,primary=false){
    const b=button(game,label,go,primary?'action primary':'action')
    controls.append(b)
    return b
  }
  function paintGlobe(now){
    if(!portrait.isConnected)return
    const g=portrait.getContext('2d')
    g.clearRect(0,0,144,144)
    const art=current.kind==='realm'?current.index:surveyOffset+current.index
    drawPlanet(g,72,72,58,art,now/1000,seed)
  }
  function select(o){
    current=o
    for(const [entry,b] of cards)b.setAttribute('aria-pressed',String(entry===o))
    const i=o.index,story=o.kind==='realm',local=here(o)
    const info=story?worlds[i]:biomes[i],rule=access(s,o)
    const held=story?s.progress[i].boss:(s.frontier===i?s.fieldRecord:s.surfaces?.[i]?.fieldRecord)?.boss
    const tag=el('span','atlasStatus',status(o))
    tag.classList.toggle('sealed',!unlocked(o));tag.prepend(seal(unlocked(o)))
    const sector=(next(o)?'Quest':story?'Realm':'Survey')+' · '+hubs[o.sector][0]
    title.replaceChildren(el('small','',sector),el('strong','',o.name),el('span','',rule.theme),tag)
    paintGlobe(performance.now())
    const facts=el('div','atlasStats')
    function fact(image,key,value){
      const stat=el('div','atlasStat'),text=el('div')
      text.append(el('small','',key),el('span','',value))
      stat.append(image,text);facts.append(stat)
    }
    const item=items[rank(o)]
    fact(icon('house'),'Settlements',info.town+' · '+info.village)
    fact(icon('skull'),held?'Defeated':'Guardian',info.boss)
    fact(cargoArt(item.id),item.node==='tree'?'Harvest':'Mine',item.name)
    fact(icon('compass'),'Gravity',(story?gravity[i]:surveys[i].gravity)+' g')
    const flavour=story?info.subtitle+' · '+info.sigil+(held?' recovered':''):info.hazard+' · '+info.tip
    details.replaceChildren()
    for(const line of lines(o)){
      const state=line.remaining?Math.ceil(line.remaining)+'s':'Bite!'
      const row=el('div','atlasRod','Rod '+line.n+' · '+state+' · '+line.i+', '+(-line.j))
      row.prepend(icon('fish'))
      if(local)row.append(button(game,'Show rod',()=>choose(false,{i:line.i,j:line.j})))
      details.append(row)
    }
    details.append(facts,el('div','atlasBrief',flavour))
    scroll.scrollTop=0
    const issue=launchIssue(game)
    const before=story&&worlds[i-1]
    let reason=rule.reason
    if(before&&!s.progress[i-1].boss)reason='Defeat '+before.boss+' for the '+before.sigil+'.'
    else if(rule.gear==='mask')reason='Buy a gas mask in Ship → Kit.'
    if(!s.gear.warp){
      const need=s.progress[0].boss?'Craft the warp drive to take off.':'Win the Seed Sigil and repair the warp drive.'
      reason=need+(before&&!s.progress[i-1].boss&&i>1||rule.gear==='mask'?' '+reason:'')
    }else if(away&&!local)reason=[reason,issue||'Take off and set a course from the orbit chart.'].filter(Boolean).join(' ')
    else if(local)reason=issue||'You are on this world.'
    else if(!reason)reason=issue||(story?'Take off and warp, or fly to orbit.':'Fly to orbit and select Land to explore.')
    else if(issue)reason+=' '+issue
    if(rule.reason&&!local)reason=rule.reason
    const note=el('div','atlasRouteNote',reason)
    note.setAttribute('role','status')
    controls.replaceChildren(note)
    if(!s.gear.warp)command('Crafting kit',()=>game.emit('panel','craft'),true)
    else if(away&&!local&&!issue)command('Ship controls',()=>game.emit('panel','departure'),true)
    else if(!local&&!away){
      if(story&&rule.open){
        const warp=command('Take off & warp',()=>{
          if(!launchIssue(game)&&reachable(s,i))game.emit('launch',i)
        },true)
        warp.disabled=!!issue
      }
      const fly=command(rule.open?'Fly to orbit':'Orbit only',()=>{
        if(!launchIssue(game))game.emit('plot',o.id)
      },!story&&rule.open)
      fly.disabled=!!issue
    }
    if(local&&away)command('Planet survey',()=>game.emit('panel','survey'),true)
    if(local||issue&&s.gear.warp){
      const {i,j}=pad(s)
      command(local?'Show surface':'Find ship',()=>choose(false,local?undefined:{i,j}))
    }
  }
  for(const o of entries){
    const b=button(game,'',()=>select(o),'atlasPlanet')
    const mark=el('span','atlasPlanetMark'),text=el('span','atlasPlanetText')
    mark.append(planet(o,seed),seal(unlocked(o)))
    const terrain=o.kind==='realm'?access(s,o).theme:biomes[o.index].theme
    const state=el('span','',status(o))
    const rods=lines(o)
    text.append(el('strong','',(next(o)?'★ ':'')+o.name),el('small','',terrain+' · '))
    text.lastChild.append(state)
    b.append(mark,text)
    if(rods.length){
      const tag=el('span','atlasRodTag',String(rods.length))
      tag.prepend(icon('fish'))
      b.append(tag)
    }
    b.classList.toggle('sealed',!unlocked(o))
    b.setAttribute('aria-label',o.name+' · '+status(o)+' · '+terrain+(rods.length?' · Rods '+rods.length:''))
    b.dataset.destination=o.id
    cards.set(o,b)
  }
  const groups={
    All:()=>true,Quest:next,Survey:o=>o.kind==='planet',
    Open:unlocked,Locked:o=>!unlocked(o)
  }
  function show(name){
    filter=name
    for(const b of filters.children)b.setAttribute('aria-pressed',String(name===b.textContent))
    const matches=entries.filter(groups[filter])
    list.replaceChildren(...matches.map(o=>cards.get(o)))
    if(!matches.includes(current))current=matches[0]
    select(current)
    const row=cards.get(current)
    list.scrollTop=row.offsetTop-list.offsetTop-row.clientHeight
  }
  for(const [name,test] of Object.entries(groups)){
    const b=button(game,name,()=>show(name),'atlasFilter')
    b.disabled=!entries.some(test)
    filters.append(b)
  }
  show(filter)
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const tick=()=>{
      if(!portrait.isConnected)return
      paintGlobe(performance.now())
      setTimeout(tick,230)
    }
    setTimeout(tick,230)
  }
}

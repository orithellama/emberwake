import {worlds} from './lore.js'
import {areaName,areaAt,zoneKey,hash,random,distance,monsters,W,H,region} from './world.js'
import {walkable,surfaceAt} from './art/terrain.js'
import {previewColor,sampleRows} from './map-terrain.js'
import {wards} from './districts.js'
import {icon} from './art/icons.js'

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
    if(monsters.includes(o.kind)){
      const size=o.boss?4:3
      diamond(ctx,x,y,size,ink);diamond(ctx,x,y,size-1,'#ff424e')
      box(ctx,x-1,y-1,2,1,'#ffad7b')
    }else if(o.waystone||o.kind==='waystone'){
      stoneMarker(ctx,x,y)
    }else if(o.kind==='fire'){
      diamond(ctx,x,y,3,ink);diamond(ctx,x,y,2,'#ff9348');box(ctx,x,y-1,1,2,'#ffdf76')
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
const tileKey=(s,i,j,n)=>[s.seed,s.r,i,j,n].join(':')
const tileSize=sx=>sx<20?5:sx<39?10:sx<80?20:sx<148?32:56
const active={mini:null,chart:null,warm:null}

function install(target,x,y,tile){
  const {n,m,img}=target
  for(let k=0;k<m;k++){
    const start=4*((y+k)*img.width+x)
    img.data.set(tile.subarray(k*n*4,(k+1)*n*4),start)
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
  const {worldSeed,r,n,m}=view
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
    const size=n*m*4
    // Copy each entry into its own buffer so eviction releases its memory.
    for(let k=0;k<jobs.length;k++)complete(jobs[k][0],data.slice(k*size,(k+1)*size))
    busy=false
    pump()
  }
  try{
    worker.postMessage({worldSeed,r,n,m,points:jobs.map(([,p])=>[p.i,p.j])})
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
      job.zone={worldSeed,r,i:job.i,j:job.j}
      job.pixels=new Uint8ClampedArray(n*m*4)
      job.row=0
    }
    sampleRows(job.zone,n,m,job.pixels,job.row,job.row+1)
    if(++job.row===m)complete(key,job.pixels)
  }while(performance.now()<deadline)
  busy=false
  pump()
}

function landSheet(s,i0,j0,i1,j1,n,owner){
  const m=Math.round(n*H/W),w=(i1-i0+1)*n,h=(j1-j0+1)*m
  const sheet=canvas(w,h),img=sheet.getContext('2d').createImageData(w,h)
  const view={sheet,img,owner,n,m,i0,j0,i1,j1,worldSeed:s.seed,r:s.r,zones:[],changed:true}
  const jobs=[]
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const z=region(s.seed,s.r,i,j)
    view.zones.push(z)
    const key=tileKey(s,i,j,n),tile=samples.get(key)
    const x=(i-i0)*n,y=(j-j0)*m
    if(tile){
      samples.delete(key);samples.set(key,tile)
      install(view,x,y,tile)
    }else{
      const [red,green,blue]=previewColor(z)
      for(let v=y;v<y+m;v++){
        let p=(v*w+x)*4
        for(let u=0;u<n;u++){
          img.data[p++]=red;img.data[p++]=green;img.data[p++]=blue;img.data[p++]=255
        }
      }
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
  const {s}=game,key=s.seed+':'+s.r
  if(warmed===key||worker===null)return
  warmed=key
  const root=document.getElementById('world')
  const width=Math.min(root.clientWidth*.94,830)-32
  const height=Math.max(125,Math.min(520,root.clientHeight*.57,root.clientHeight*.94-166))
  const {i,j,zoom}=framing(s,[[0,0],[0,-1],...Object.values(game.goals)],game.goal()[1],{width,height})
  const n=tileSize(zoom),m=Math.round(n*H/W)
  const dx=width/(2*zoom)+1.5,dy=height/(2*zoom)*W/H+1.5
  const pending=new Map()
  for(let a=Math.floor(i-dx);a<=i+dx;a++)for(let b=Math.floor(j-dy);b<=j+dy;b++){
    const id=tileKey(s,a,b,n)
    if(!samples.has(id))pending.set(id,{i:a,j:b})
  }
  active.warm={worldSeed:s.seed,r:s.r,n,m,pending}
  pump()
}

const materials={
  grass:'#cf596c',dirt:'#f7b578',water:'#48cad2',sand:'#fcde90',stone:'#938093',
  moonstone:'#b5beed',wood:'#ce885f',ash:'#b04b3d',moss:'#785695',crystal:'#94e7df',
  snow:'#eed8a6',gravel:'#56496b'
}
// A map thumbnail samples the same seed, surfaces and coast as the game.
// The cache holds only low-resolution canvases, never live objects.
const stamps=new Map()
const iw=112,ih=88
function island(zone,detail){
  const {seed,r,inside='',type}=zone
  const key=[seed,r,inside,type,detail].join('.')
  if(stamps.has(key))return stamps.get(key)
  const tile=canvas(iw,ih+4),ctx=tile.getContext('2d')
  const rng=random(seed)
  const floor=inside?'#625479':['#ce5c70','#b64743','#dcc192','#6a4b86'][r]
  for(let v=0;v<ih;v++)for(let u=0;u<iw;u++){
    const x=(u-iw/2)*5,y=(v-ih/2)*5
    if(!walkable(x,y,seed,inside,zone))continue
    if(v<ih-1)box(ctx,u,v+3,1,1,detail?'#603450':'#382b4d')
    const shade=detail?materials[surfaceAt(x,y,seed,r,inside,type==='harbor',zone)]:floor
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
  const {sheet,zones}=miniSheet
  const scale=.2
  const x=s.x/W,y=s.y/H
  ctx.drawImage(sheet,Math.round(mid-(x+1.5)*W*scale),Math.round(mid-(y+1.5)*H*scale),
    3*W*scale,3*H*scale)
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
  player(ctx,mid,mid,s.dir)
  ctx.restore()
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
    miniSheet=z.continent&&!z.inside?landSheet(s,s.i-1,s.j-1,s.i+1,s.j+1,70):null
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
  return game.cd>0||game.zone.objects.some(o=>!o.gone&&monsters.includes(o.kind)&&
    (!o.boss||game.p.dungeon)&&distance(o,game.s)<(o.boss?290:game.zone.type==='harbor'?53:97))
}
function titleAt(ctx,text,x,y,tint,size=18){
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font=size+'px Jersey,monospace'
  ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle=ink
  ctx.strokeText(text,Math.round(x),Math.round(y))
  ctx.fillStyle=tint;ctx.fillText(text,Math.round(x),Math.round(y));ctx.restore()
}
function space(w,h,seed,galaxy=false){
  const bg=canvas(w,h),ctx=bg.getContext('2d')
  box(ctx,0,0,w,h,'#201833')
  const rng=random(seed)
  for(let x=0;x<w;x+=3){
    const mid=h*(.68-.45*x/w+.08*Math.sin(x/47))
    for(let y=0;y<h;y+=3){
      const drift=Math.sin(x*.038+y*.049)+.67*Math.cos(x*.054-y*.075)
      const f=4-Math.abs(y-mid)/(h*.08)+drift+rng()*.75
      if(f>0)box(ctx,x,y,3,3,(galaxy?
        ['#261e43','#29244b','#302754','#392c61','#4c346e','#65407d','#804f8f']:
        ['#251c39','#291f3f','#302345','#36264c','#3d2c54','#42315b','#4a3463'])[Math.min(6,f|0)])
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
function atlas(game,body,close,galaxy){
  body.classList.add('atlas')
  const tabs=el('div','tabs atlasTabs')
  const count=el('span','atlasCount')
  const field=el('div','atlasStage'),footer=el('div','atlasFooter')
  const c=canvas(1,1,'atlasCanvas')
  const choose=(isGalaxy)=>{
    body.replaceChildren()
    atlas(game,body,close,isGalaxy)
  }
  for(const [name,value] of [['World map',false],['Galaxy',true]]){
    const b=button(game,name,()=>choose(value),galaxy===value?'current':'')
    b.setAttribute('aria-pressed',String(galaxy===value));tabs.append(b)
  }
  tabs.append(count);field.append(c);body.append(tabs,field,footer)
  if(galaxy)galaxyChart(game,close,c,field,footer,count)
  else worldChart(game,close,c,field,footer,count)
}

export function mapPanel(game,body,close){atlas(game,body,close,false)}
export function galaxyPanel(game,body,close){atlas(game,body,close,true)}

function worldChart(game,close,c,field,footer,count){
  const {s}=game,ctx=c.getContext('2d')
  const continuous=!!s.continent
  if(continuous)field.classList.add('atlasLand')
  const visited=Object.keys(s.seen).filter(key=>key.startsWith(s.r+':')&&key.endsWith(':'))
  count.textContent=visited.length+' explored'
  const [mission,target]=game.goal()
  const icons={harbor:'warp',city:'coin',village:'mail',cave:'crystal',dungeon:'skull',outpost:'fire'}
  const pics=Object.fromEntries([...Object.values(icons),'compass'].map(name=>[name,icon(name)]))
  const selected={i:s.i,j:s.j},center={i:s.i,j:s.j}
  let zoom=continuous?0:1,sx=1,sy=1,background,staticLayer,dirty=true,land
  const active=()=>selected.i===s.i&&selected.j===s.j
  const seen=(i,j)=>!!s.seen[zoneKey(s.r,i,j)]
  const quest=(i,j)=>target&&target[0]===i&&target[1]===j
  const known=(i,j)=>seen(i,j)||Math.abs(i)+Math.abs(j)<=1
  const coord=(i,j)=>[Math.round(c.width*.5+(i-center.i)*sx),Math.round(c.height*.5+(j-center.j)*sy)]
  function zone(i,j){
    if(continuous)return region(s.seed,s.r,i,j)
    if(i===s.i&&j===s.j)return game.zone
    return {i,j,r:s.r,seed:hash(s.seed,s.r,i,j,30),type:areaAt(s.seed,s.r,i,j)}
  }
  const pinHere=()=>s.pin?.r===s.r
  const pinned=(i,j)=>pinHere()&&s.pin.i===i&&s.pin.j===j
  const landmarks=continuous?[[0,0],[0,-1],...Object.values(game.goals)]:[]
  const docked=(i,j)=>s.waystones?.[zoneKey(s.r,i,j)]
  function overview(){
    const fit=framing(s,landmarks,target,c)
    zoom=fit.zoom
    center.i=fit.i;center.j=fit.j
  }
  function inspect(i,j){
    zoom=Math.max(zoom,Math.min(140,c.height*.52))
    select(i,j,true)
  }
  function continentControls(){
    const {i,j}=selected,z=zone(i,j),home=!i&&!j,stone=docked(i,j)
    const tag=home?'Ship':z.type==='village'?'Village':z.type==='city'?'City':z.type==='cave'?'Cave':z.type==='dungeon'?'Dungeon':z.biome[0].toUpperCase()+z.biome.slice(1)
    const title=(stone?.name||areaName(z))+'  ·  '+i+', '+(-j)
    const buttons=[]
    const held=pinned(i,j)
    let detail=quest(i,j)?mission:[tag,active()?'Here':stone?'Waystone':seen(i,j)?'Visited':'Unexplored'].join(' · ')
    if(held)detail='Following pin · '+detail
    const clear=held||active()&&pinHere()
    const setPin=button(game,clear?'Clear pin':'Set pin',()=>{
      s.pin=clear?null:{r:s.r,i,j}
      game.emit('save')
      controls();refresh()
    },clear?'action':'action primary')
    setPin.disabled=active()&&!clear
    buttons.push(setPin)
    if(s.inside)buttons.push(button(game,game.zone.cabin?'Disembark':game.zone.moon?'Return shuttle':game.zone.shop?'Step outside':'Leave chamber',()=>{close();game.leaveRoom()}))
    else {
      const blocked=combat(game)
      if(stone&&!active()){
        const go=button(game,'Travel',()=>{
          if(combat(game))return
          close();game.travel(stone)
        },'action primary')
        go.disabled=blocked;buttons.push(go)
      }
      if((s.i||s.j)&&!home){
        const recall=button(game,'Recall',()=>{
          if(combat(game))return
          close();game.travel(docked(0,0))
        })
        recall.title='Recall to ship'
        recall.disabled=blocked;buttons.push(recall)
      }
      if(blocked&&buttons.length>1)detail='Leave combat to travel'
    }
    footer.replaceChildren(infoRow(title,detail,buttons))
    const legend=el('div','atlasLegend')
    for(const [color,label] of [[cream,'You'],[gold,'Quest'],[mint,'Pin'],['#e999ff','Waystone']]){
      const span=el('span','',label),mark=el('i')
      mark.style.background=color;span.prepend(mark);legend.append(span)
    }
    legend.append(el('span','atlasTip','Drag to pan · Tap to select'))
    footer.append(legend)
    field.querySelector('.atlasPinFind').hidden=!pinHere()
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
      const go=button(game,'Travel',()=>{
        if(s.inside||combat(game)||!seen(i,j))return
        close();game.jump(i,j,0,i===0&&j===0?-42:0)
      },'action primary')
      go.disabled=!!blocked
      if(blocked)detail=s.inside?'Leave the chamber to travel':'Lose nearby enemies to travel'
      buttons.push(go)
    }
    if(s.inside)buttons.push(button(game,'Leave chamber',()=>{close();game.leaveRoom()}))
    else if(s.i||s.j){
      const recall=button(game,'Recall to Moth',()=>{
        if(combat(game))return
        close();game.jump(0,0,0,-42)
      })
      recall.disabled=combat(game)
      if(recall.disabled)detail='Lose nearby enemies to travel'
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

  function continentChart(){
    const i0=Math.floor(center.i+.5-c.width/(2*sx))
    const j0=Math.floor(center.j+.5-c.height/(2*sy))
    const i1=Math.floor(center.i+.5+c.width/(2*sx))
    const j1=Math.floor(center.j+.5+c.height/(2*sy))
    const n=tileSize(sx)
    if(!land||land.n!==n||i0<land.i0||j0<land.j0||i1>land.i1||j1>land.j1){
      land=landSheet(s,i0-1,j0-1,i1+1,j1+1,n,c)
    }
    flush(land)
    c.setAttribute('aria-busy',String(land.pending.size>0))
    if(!staticLayer||staticLayer.width!==c.width||staticLayer.height!==c.height)
      staticLayer=canvas(c.width,c.height)
    const b=staticLayer.getContext('2d')
    const [left,top]=coord(land.i0-.5,land.j0-.5)
    const [right,bottom]=coord(land.i1+.5,land.j1+.5)
    b.drawImage(land.sheet,left,top,right-left,bottom-top)
    b.fillStyle='#160f2738';b.fillRect(0,0,c.width,c.height)
    for(const z of land.zones){
      const {i,j}=z
      const [x,y]=coord(i,j)
      if(wards.includes(z.type)&&sx>=18){
        const d=Math.round(sx*.35),e=Math.round(sy*.31)
        box(b,x-d,y-e,2*d,2*e,'#412f48af')
        box(b,x-d,y-1,d*2,2,'#bf865f')
        box(b,x-1,y-e,2,e*2,'#bf865f')
        for(const a of [-1,1])for(const q of [-1,1]){
          box(b,x+a*d*.5-d*.16,y+q*e*.5-e*.2,d*.32,e*.4,'#dfa46c')
        }
      }
      if(seen(i,j)){
        const [u,v]=coord(i-.5,j-.5),[a,d]=coord(i+.5,j+.5)
        box(b,u,v,a-u,d-v,'#fffada22')
        if(sx<32)disk(b,x,y,1,'#ffecb6')
      }
      if(sx>=52){
        const [u,v]=coord(i-.5,j-.5)
        box(b,u-2,v,5,1,'#ffe9d355');box(b,u,v-2,1,5,'#ffe9d355')
      }
      if(sx>=105 && !icons[z.type])titleAt(b,areaName(z),x,y+sy*.27,'#f9dfbe',15)
    }
    const follow=pinHere()?[s.pin.i,s.pin.j]:target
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
    const dx=Math.max(7,Math.round(sx*.47)),dy=Math.max(7,Math.round(sy*.47))
    for(const a of [-1,1])for(const d of [-1,1]){
      const width=Math.min(10,dx-2),height=Math.min(10,dy-2)
      box(b,u+a*dx-(a>0?width-2:0),v+d*dy,width,2,mint)
      box(b,u+a*dx,v+d*dy-(d>0?height-2:0),2,height,mint)
    }
    for(const [i,j] of landmarks){
      const home=!i&&!j,z=zone(i,j)
      if(z.type==='haven'&&sx<39)continue
      const [x,y]=coord(i,j)
      const [px,py]=home?coord(-94/W,-62/H):[x,y]
      const size=sx<19?14:sx<48?18:26
      disk(b,px,py,Math.ceil(size*.54),ink)
      disk(b,px,py,Math.ceil(size*.54)-2,home?'#425784':'#584067')
      b.drawImage(pics[icons[z.type]||'compass'],px-size/2,py-size/2,size,size)
      if(home||quest(i,j)||sx>=55){
        const name=home?'Ship':areaName(z)
        titleAt(b,name,px,py+size*.5+9,quest(i,j)?gold:home?mint:cream,sx<40?15:18)
      }
    }
    for(const z of land.zones){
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
  function draw(resized,now){
    if(continuous){
      if(!zoom)overview()
      if(resized)dirty=true
      sx=zoom;sy=sx*H/W
      if(dirty||land?.changed)continentChart()
      ctx.drawImage(staticLayer,0,0)
      const project=o=>coord(s.i+o.x/W,s.j+o.y/H)
      if(sx>=120&&!s.inside)positionDots(ctx,game,project,sx>=180)
      if(target){
        const [x,y]=coord(...target)
        const same=!s.inside&&!pinHere()&&s.i===target[0]&&s.j===target[1]
        const xy=same&&sx>=100&&game.target()?project(game.target()):[x+7,y-8]
        goalPin(ctx,...xy,now%1000<500)
      }
      if(pinHere())flag(ctx,...coord(s.pin.i,s.pin.j))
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
    if(continuous){sx=zoom;sy=zoom*H/W}
    if(dirty)return
    dirty=true
    if(continuous)c.setAttribute('aria-busy','true')
    requestAnimationFrame(now=>{
      if(c.isConnected&&dirty)draw(checkSize(c),now)
    })
  }
  function select(i,j,follow=false){
    selected.i=i;selected.j=j
    if(follow){center.i=i;center.j=j}
    controls();refresh()
  }
  function changeZoom(next){
    zoom=continuous?Math.max(boundsScale(c),Math.min(420,next)):Math.min(3.4,Math.max(.58,next));refresh()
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
    const pin=button(game,'Pin',()=>{if(pinHere())inspect(s.pin.i,s.pin.j)},'atlasTool atlasPinFind')
    const home=button(game,'Ship',()=>inspect(0,0),'atlasTool')
    const all=button(game,'Overview',()=>{overview();select(s.i,s.j)},'atlasTool')
    home.prepend(icon('warp'));find.append(all,home)
    if(target){
      const quest=button(game,'Quest',()=>inspect(...target),'atlasTool')
      quest.prepend(icon('star'));find.append(quest)
    }
    const stones=Object.values(s.waystones||{}).filter(o=>o.r===s.r&&(o.i||o.j))
    if(stones.length){
      let next=0
      const stone=button(game,'Stones',()=>{
        const {i,j}=stones[next]
        inspect(i,j)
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
    if(d)select(selected.i+d[0],selected.j+d[1],true)
    else if(['+','=','-'].includes(e.key))changeZoom(zoom*(e.key==='-'?1/1.33:1.33))
    else if(e.key==='Home')select(s.i,s.j,true)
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
      select(Math.round(center.i+(drag.x-c.width/2)/sx),Math.round(center.j+(drag.y-c.height/2)/sy))
    }
    if(!pointers.size)drag=null
  }
  controls()
  repaint(c,draw)
}

const orbs=[
  ['#352950','#444b7d','#326c92','#3aabb8','#67d9c0','#a0f4ca','#edf9c3'],
  ['#39203a','#682541','#a02d43','#d74136','#f67539','#ffb54d','#ffec93'],
  ['#55436c','#8c5883','#bf8097','#f2a88f','#ffd088','#ffefa8','#fffce8'],
  ['#1f183d','#372858','#4a3980','#6c49ad','#9669df','#e094fb','#ffd5fe']
]

function globe(which){
  const c=canvas(108,80),ctx=c.getContext('2d')
  const palette=orbs[which],rng=random(128+which*722)
  const radius=[28,25,26,24][which],cx=54,cy=40
  const ring=(front,angle,color)=>{
    for(let i=0;i<400;i++){
      const t=i*Math.PI/400+(front?0:Math.PI)
      const u=Math.cos(t)*46,v=Math.sin(t)*9
      const x=cx+u*Math.cos(angle)-v*Math.sin(angle),y=cy+u*Math.sin(angle)+v*Math.cos(angle)
      box(ctx,x,y,1,1,color)
      if(i%13>3)box(ctx,x,y+2,1,1,palette[3])
    }
  }
  if(which===2)ring(false,-.37,palette[5])
  if(which===3)ring(false,.46,palette[3])
  disk(ctx,cx,cy,radius+2,ink)
  for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
    const u=x/radius,v=y/radius,d=u*u+v*v
    if(d>1)continue
    const z=Math.sqrt(1-d),light=.55*z-.63*u-.46*v
    const n=Math.sin(6*u+4*v+3*z)+.61*Math.cos(12*v-7*z)+.46*Math.cos(17*u+19*v)
    const band=Math.sin(14*v+3*u+4*z)
    let value=.9+4.4*light+rng()*.55
    if(which===0){
      value+=n>.1?1.1:-.55
      if(Math.abs(band)<.22&&n<-.1)value+=1.3
    }else if(which===1){
      value+=Math.abs(n)<.11?3.5:Math.abs(n)<.25?1.5:-.6
    }else if(which===2)value+=band*.86+Math.sin(27*v+6*u+4*z)*.45
    else{
      value+=n*.5-.4
      if(Math.abs(n)<.13&&Math.cos(6*u+z)<.21)value+=2.9
      if(rng()<.04)value+=2.1
    }
    if(d>.91)value=light>0?6:2
    box(ctx,cx+x,cy+y,1,1,palette[Math.min(6,Math.max(0,Math.floor(value)))])
  }
  if(which===0){
    disk(ctx,85,21,6,ink);disk(ctx,85,21,5,'#b85674')
    disk(ctx,84,20,4,'#ff9874');disk(ctx,82,18,1,'#ffdf95')
    star(ctx,18,52,palette[5])
  }else if(which===1){
    for(let n=0;n<65;n++){
      const angle=rng()*Math.PI*2,r=29+rng()*10
      box(ctx,cx+Math.cos(angle)*r,cy+Math.sin(angle)*r,1+n%2,1+n%2,palette[2+n%5])
    }
    star(ctx,24,17,'#ffb56a')
  }else if(which===2){
    ring(true,-.37,palette[6])
    star(ctx,85,25,'#ffca73');star(ctx,30,15,'#eb95c2')
  }else{
    ring(true,.46,palette[5])
    disk(ctx,88,21,4,palette[5]);disk(ctx,89,20,3,'#30244e')
    star(ctx,29,60,mint)
  }
  return c
}

function galaxyChart(game,close,c,field,footer,count){
  const {s}=game,ctx=c.getContext('2d')
  const complete=s.progress.every(p=>p.boss)
  const atMoth=()=>game.zone.cabin||s.upgrades?.core>=2&&!s.inside&&!combat(game)||game.nearby?.kind==='ship'&&!game.nearby.encounter
  const unlocked=r=>r===s.r||!!s.gear.warp&&(r===0||!!s.progress[r-1].boss)
  count.textContent=s.progress.filter(p=>p.boss).length+' / 4 sigils'
  field.classList.add('atlasGalaxy')
  const positions=[[.145,.65],[.38,.33],[.62,.65],[.855,.33]]
  const dots=[]
  const orbit=([x,y])=>[x*c.width,y*c.height-Math.min(18,c.height*.11)]
  let selected=s.r,bg
  const choose=r=>{
    selected=r
    dots.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===r)))
    const w=worlds[r],here=r===s.r
    const actions=[]
    let detail=w.subtitle
    if(!here&&!unlocked(r))detail=r&&!s.progress[r-1].boss?'Requires the '+worlds[r-1].sigil:'Repair Moth’s warp drive'
    else if(!here&&!atMoth())detail='Board your ship to warp here'
    if(!s.gear.warp){
      if(here)detail=s.progress[0].boss?'Craft a warp drive to take off':'Free the Seed Sigil to repair Moth'
      actions.push(button(game,'Crafting kit',()=>game.emit('panel','craft')))
    }else if(!here){
      const go=button(game,'Warp',()=>{
        if(!atMoth()||!unlocked(r))return
        close();game.warp(r)
      },'action primary')
      go.disabled=!atMoth()||!unlocked(r);actions.push(go)
    }
    if(complete&&!s.ended){
      const bell=button(game,'Ring the bell',()=>{
        if(!atMoth())return
        close();game.finish()
      },'action primary')
      bell.disabled=!atMoth();actions.push(bell)
      if(!atMoth()&&here)detail='Board your ship to ring the bell'
    }
    const readout=el('div','atlasLegend')
    const status=s.progress[r].boss?w.sigil+' recovered':w.boss+'  ·  '+w.sigil
    readout.append(el('span','',status),el('span','',s.gear.warp?'Drive ready':'Drive offline'))
    footer.replaceChildren(infoRow(w.name,detail,actions),readout)
  }
  worlds.forEach((world,r)=>{
    const b=button(game,'',()=>choose(r),'atlasPlanet')
    const state=r===s.r?'Here':unlocked(r)?'Open':'Locked'
    b.classList.toggle('sealed',state==='Locked')
    b.style.left=positions[r][0]*100+'%'
    b.style.top=positions[r][1]*100+'%'
    b.append(globe(r),el('span','',world.name),el('small','',state))
    b.setAttribute('aria-label',world.name+' · '+state)
    field.append(b);dots.push(b)
  })
  choose(selected)
  repaint(c,(resized,time)=>{
    if(!bg||resized)bg=space(c.width,c.height,hash(s.seed,34),true)
    ctx.drawImage(bg,0,0)
    for(let i=1;i<positions.length;i++){
      const [x,y]=orbit(positions[i-1]),[u,v]=orbit(positions[i])
      const steps=Math.round(Math.hypot(u-x,v-y)/7)
      for(let j=1;j<steps;j++){
        const k=j/steps,pass=unlocked(i)
        const hot=pass&&(j-Math.floor(time/150))%5===0
        box(ctx,x+k*(u-x),y+k*(v-y)+Math.sin(k*Math.PI)*9,hot?4:3,2,hot?cream:pass?gold:'#846092')
      }
    }
    const [x,y]=orbit(positions[selected])
    const size=Math.min(c.height*.207,42)
    for(let j=0;j<24;j++){
      const angle=j/12*Math.PI+time*.00024
      box(ctx,x+size*Math.cos(angle),y+size*Math.sin(angle),2,2,j%3?gold:cream)
    }
  })
}

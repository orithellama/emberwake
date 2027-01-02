import {insidePlanet} from './planet-bounds.js'
import {basesOf,baseDistance} from './obstacles.js'
import {clearGallery} from './caverns.js'
import {attackRange} from './combat.js'
import { W, H, solid, monsters, zoneKey } from './world.js'
import { props } from './districts.js'
import { walkable, surfaceAt } from './art/terrain.js'
import { fish, useLine, localLine } from './fishing.js'
import { wildlifeNear, meetCompanion, flying } from './companions.js'
import { riverDepth, bridgeHeight, terrainBlock } from './art/continents.js'
import { canSail } from './ocean.js'

// World coordinates survive a streamed zone change. Keep live object
// references and steering progress out of the player's saved state.
const paths=new WeakMap()
export const hasPath=game=>paths.has(game)
export const cancelPath=game=>paths.delete(game)
// A correction replaces the Game and every actor in it. Keep a deliberate
// attack on the same living spawn, never a target from a different room.
export function resumeFight(previous,game){
  const path=paths.get(previous)
  if(path?.mode!=='fight'||!path.o.id||path.o.gone||game.fallen||game.victory||
     path.cell.key!==game.zone.key||previous.s.seed!==game.s.seed||previous.s.frontier!==game.s.frontier)return
  const target=game.zone.objects.find(o=>o.id===path.o.id&&o.kind===path.o.kind&&!o.gone)
  if(target)pointTo(game,target,target)
}
const {abs,floor,round,hypot,min,max}=Math
const stop=[0,0]
const dirs=[[1,0,1],[0,1,1],[-1,0,1],[0,-1,1],[1,1,Math.SQRT2],[-1,1,Math.SQRT2],[-1,-1,Math.SQRT2],[1,-1,Math.SQRT2]]
const pos=(cell,o)=>({x:cell.i*W+o.x,y:cell.j*H+o.y})
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const tile=(x,size)=>floor((x+size/2)/size)
const isTree=o=>o&&!o.story&&!o.relief&&['tree','ore'].includes(o.kind)
const overlay=Symbol('overlay')

// The fishing and companion renderers paint above the sprite list. Keep
// their targets transient, with the same local coordinates as a zone sprite.
// A raised catch marker can sit over a neighbouring zone near the seam.
export function overlayTarget(game,point,cell=game.zone){
  const {s}=game
  if(!cell||cell.r!==s.r||cell.inside!==s.inside)return null
  let match=null,best=Infinity
  for(const l of s.fishing.lines){
    if(!localLine(s,l))continue
    const dx=cell.i-l.i,dy=cell.j-l.j
    if(abs(dx)>1||abs(dy)>1)continue
    const x=point.x+W*dx,y=point.y+H*dy
    const tip=l.tx>l.x?6:-6
    const a=min(1,max(0,(l.y-y)/18))
    const pole=hypot(x-l.x-a*tip,y-l.y+18*a)
    const badge=!l.remaining||s.fishing.track===l.n?hypot(x-l.x,y-l.y+26):Infinity
    const bob=hypot(x-l.tx,y-l.ty+1)
    const score=min(pole,badge,bob)
    if(score>7||score>=best)continue
    best=score
    const owner=dx||dy?game.at(l.i,l.j):cell
    // A deep float can be farther offshore than the pickup radius.
    // Guide the player back to its accessible pole in that case.
    const target=score===bob&&riverDepth(owner,l.tx,l.ty)!==2?{x:l.tx,y:l.ty}:{x:l.x,y:l.y}
    match=[target,{...target,[overlay]:'line',line:l},owner]
  }
  if(match)return match
  if(cell!==game.zone)return null
  const w=wildlifeNear(game)
  if(!w)return null
  const x=abs(point.x-w.x),y=w.y-point.y,elk=w.kind==='elk'
  const heart=distance(s,w)<95&&x<8&&abs(y-(elk?38:24))<=7
  if(!heart&&(x>(elk?21:15)||y< -3||y>(elk?33:22)))return null
  return [{x:w.x,y:w.y},{...w,[overlay]:'befriend'},cell]
}

function range(game,path) {
  const o=path.o,s=game.s
  // A loose stack has no collision footprint. Approach close enough to
  // reach down without covering it up before the pickup is attempted.
  if(o?.kind==='pickup')return 18
  if(o?.[overlay])return 23
  if(path.mode==='cast')return path.deep?49:14
  if(path.mode==='walk')return 4
  if(path.mode==='approach'){
    const shape=basesOf(o)?.[0]
    return shape?shape.r+shape.span+9:12
  }
  if(path.mode==='fight'){
    return attackRange(s)+(o.boss?10:0)
  }
  return o.doorway?45:(solid[o.kind]||6)+29
}

function reached(path,x,y,radius,target=path.goal){
  const c=path.cell
  if(tile(x,W)!==c.i||tile(y,H)!==c.j)return false
  if(path.o?.doorway&&y<target.y-10)return false
  if((x-target.x)**2+(y-target.y)**2>=radius**2)return false
  if(!c.cavern||!path.o)return true
  return clearGallery(c.cavern,x-c.i*W,y-c.j*H,path.o.x,path.o.y)
}

// Prepare a sparse, local collision index lazily. Most clicks have a direct
// route and need only the current cell. Bases match Game.move exactly,
// with a small buffer so a diagonal steering step can clear a corner.
function geometry(game,path){
  const maps=new Map(),s=game.s
  const start=pos(s,s)
  const airborne=flying(game)&&s.continent&&path.mode!=='cast'
  let barrier=false,cliff=false
  function local(i,j){
    const key=(i-s.i)+9*(j-s.j)
    if(maps.has(key))return maps.get(key)
    const cell=i===s.i&&j===s.j?game.zone:
      i===path.cell.i&&j===path.cell.j?path.cell:game.at(i,j)
    const grid=new Map()
    for(const o of cell.objects){
      const bases=basesOf(o)
      if(!bases||o.gone||o.exit)continue
      for(const base of bases){
        const x=o.x+base.dx,y=o.y-base.lift
        const r=base.r+2.5,span=base.span,w=r+span
        for(let a=floor((x-w)/40);a<=floor((x+w)/40);a++){
          for(let b=floor((y-r)/40);b<=floor((y+r)/40);b++){
            const id=a+50*b
            if(!grid.has(id))grid.set(id,[])
            grid.get(id).push({x,y,r,span})
          }
        }
      }
    }
    const index={cell,grid,skiff:canSail(game,'water',cell)}
    maps.set(key,index)
    return index
  }
  function free(x,y){
    if(s.continent&&!s.inside&&!insidePlanet(s.seed,s.r,s.frontier,x,y))return false
    if(airborne)return true
    const i=tile(x,W),j=tile(y,H)
    if(s.inside&&(i!==s.i||j!==s.j))return false
    const {cell,grid,skiff}=local(i,j)
    const u=x-W*i,v=y-H*j
    if(cell.continent&&!cell.inside){
      const block=terrainBlock(cell,u,v)
      if(block&&!(skiff&&block==='water')){
        barrier=true
        if(block==='cliff')cliff=true
        return false
      }
    }else if(!walkable(floor(u),floor(v),cell.seed,cell.inside,cell)){
      if(cell.cavern)barrier=true
      return false
    }
    // When retries land on the same jagged bank, leave enough room to
    // take a diagonal stride. Still let a stranded foot move away from it.
    if(!skiff&&path.retry>=2&&cell.continent&&!cell.inside&&hypot(start.x-x,start.y-y)>4&&
      (riverDepth(cell,u-2,v)===2||riverDepth(cell,u+2,v)===2||
       riverDepth(cell,u,v-2)===2||riverDepth(cell,u,v+2)===2))return false
    const near=grid.get(floor(u/40)+50*floor(v/40))
    if(!near)return true
    for(const o of near){
      const d=baseDistance(u-o.x,(v-o.y)*1.6,o.span)
      if(d<o.r**2){
        // The player can already be in the buffer when a new route begins.
        // Permit movement away from that object, as the normal controls do.
        const from=baseDistance(start.x-W*i-o.x,(start.y-H*j-o.y)*1.6,o.span)
        if(d<=from+.0001)return false
      }
    }
    return true
  }
  // Movement sweeps X before Y. Check a whole walking stride near ledges
  // and allow for longer strides after a blocked move. Never extend the
  // check behind the start of an edge, so there is still room to back out.
  function clearCorner(x,y,dy,i){
    const limit=min(i,path.retry?5:cliff?3:1)
    for(let k=1;k<=limit;k++)if(!free(x,y-dy*k))return false
    return true
  }
  function trace(a,b,arrival=0){
    const dx=b.x-a.x,dy=b.y-a.y,n=max(1,Math.ceil(hypot(dx,dy)))
    for(let i=1;i<=n;i++){
      const x=a.x+dx*i/n,y=a.y+dy*i/n
      if(!free(x,y)||dx&&dy&&!clearCorner(x,y,dy/n,i))return null
      if(arrival&&reached(path,x,y,arrival))return {x,y}
    }
    return arrival?null:b
  }
  return {free,trace,clearCorner,get barrier(){return barrier},get cliff(){return cliff}}
}

function enqueue(heap,node){
  let k=heap.length
  heap.push(node)
  while(k>0){
    const parent=(k-1)>>1
    if(heap[parent].score<=node.score)break
    heap[k]=heap[parent];k=parent
  }
  heap[k]=node
}
function pop(heap){
  const item=heap[0],last=heap.pop()
  if(heap.length){
    let k=0
    while(k*2+1<heap.length){
      let a=k*2+1
      if(a+1<heap.length&&heap[a+1].score<heap[a].score)a++
      if(last.score<=heap[a].score)break
      heap[k]=heap[a];k=a
    }
    heap[k]=last
  }
  return item
}

function plan(game,path){
  const origin=pos(game.s,game.s)
  const goal=path.goal,reach=range(game,path)
  const terrain=geometry(game,path),{free,trace}=terrain
  const inside=reach>6?reach-5:reach
  const direct=trace(origin,goal,path.mode==='walk'?1:inside)
  if(direct)return [direct]
  function clearStep(x,y,a,b,step){
    const stride=terrain.cliff||path.retry?1:2
    for(let n=stride;n<=step;n+=stride){
      if(n<step&&!free(x+a*n,y+b*n))return false
      if((terrain.cliff||path.retry)&&a&&b&&!terrain.clearCorner(x+a*n,y+b*n,b,n))return false
    }
    return true
  }
  function search(extra,step=5){
    const left=floor((min(origin.x,goal.x)-extra-origin.x)/step)
    const top=floor((min(origin.y,goal.y)-extra-origin.y)/step)
    const w=2+floor((max(origin.x,goal.x)+extra-origin.x)/step)-left
    const h=2+floor((max(origin.y,goal.y)+extra-origin.y)/step)-top
    const index=(i,j)=>(j-top)*w+(i-left)
    const nodes=new Int32Array(w*h),cost=new Float32Array(w*h)
    const blocked=new Uint8Array(w*h)
    const heap=[]
    const id=index(0,0)
    enqueue(heap,{id,i:0,j:0,score:0})
    nodes[id]=id+1
    let best=id,bestDist=Infinity,visits=0
    while(heap.length&&visits<18000){
      const {id:k,i,j}=pop(heap)
      if(blocked[k])continue
      blocked[k]=1;visits++
      const x=origin.x+i*step,y=origin.y+j*step
      const d=hypot(goal.x-x,goal.y-y)
      if(d<bestDist){bestDist=d;best=k}
      if(reached(path,x,y,inside)){best=k;break}
      for(const [a,b,weight] of dirs){
        const u=i+a,v=j+b
        if(u<left||u>=left+w||v<top||v>=top+h)continue
        const m=index(u,v)
        const next=cost[k]+weight
        if(blocked[m]||nodes[m]&&cost[m]<=next+.0001)continue
        const px=origin.x+step*u,py=origin.y+step*v
        if(!free(px,py)){blocked[m]=1;continue}
        if(a&&b&&(!free(px,y)||!free(x,py)))continue
        // Adjacent nodes can straddle the tip of a cliff or channel.
        // Reject this edge only, leaving other approaches open.
        if((terrain.barrier||path.retry)&&!clearStep(x,y,a,b,step))continue
        const dx=abs(goal.x-px),dy=abs(goal.y-py)
        const heuristic=(max(dx,dy)+.4142*min(dx,dy))/step
        cost[m]=next;nodes[m]=k+1
        enqueue(heap,{i:u,j:v,id:m,score:next+heuristic})
      }
    }
    const route=[]
    for(let k=best;k!==id;k=nodes[k]-1)route.push({
      x:origin.x+(k%w+left)*step,y:origin.y+(floor(k/w)+top)*step,
    })
    route.reverse()
    return route
  }
  const complete=route=>route.length&&reached(path,route.at(-1).x,route.at(-1).y,reach)
  let route=search(90)
  // The usual five-pixel grid can miss a gap between ledges. Refine
  // only short, obstructed trips before trying a longer detour.
  if(terrain.cliff&&!complete(route)&&distance(origin,goal)<170)route=search(170,2)
  if(!complete(route))route=search(terrain.barrier?420:240)
  if(!route.length)return []
  // Greedy line of sight removes the staircase from eight-way A*.
  const pathNodes=[]
  let a=origin
  for(let i=0;i<route.length;i++){
    let j=i
    while(j+1<route.length&&trace(a,route[j+1]))j++
    a=route[j];pathNodes.push(a);i=j
  }
  return pathNodes
}

export function pointTo(game,point,object,cell=game.zone){
  cancelPath(game)
  const s=game.s
  if(!cell||cell.r!==s.r||cell.inside!==s.inside||abs(cell.i-s.i)>2||abs(cell.j-s.j)>2)return false
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||abs(point.x)>W||abs(point.y)>H)return false
  if(object?.gone)return false
  const o=object||null
  let mode='walk'
  if(o?.[overlay])mode=o[overlay]
  else if(o){
    if(monsters.includes(o.kind))mode='fight'
    else if(['rock','stump','peak'].includes(o.kind)||props.includes(o.kind)&&!o.caravan&&!o.story&&!o.relief)mode='approach'
    else mode='use'
  }else if(!canSail(game,'water',cell)&&surfaceAt(point.x,point.y,cell.seed,cell.r,cell.inside,cell.type==='harbor',cell)==='water')mode='cast'
  // A tap on the vertical face has no standing position. Avoid searching
  // thousands of nodes for it, while still routing taps above or below it.
  else if(!flying(game)&&terrainBlock(cell,point.x,point.y)==='cliff'){
    game.showBarrier('cliff')
    return false
  }
  const path={cell,o,mode,point:{x:point.x,y:point.y},goal:pos(cell,o||point),r:s.r,inside:s.inside,
    deep:mode==='cast'&&riverDepth(cell,point.x,point.y)===2,
    nodes:[],retry:0,stuck:0,repath:0,failures:0}
  paths.set(game,path)
  if(o?.caravan)o.hailed=game.time+.5
  return true
}

function arrive(game,path,goal,origin){
  const dx=goal.x-origin.x,dy=goal.y-origin.y
  const d=hypot(dx,dy)
  if(d){
    game.face=[dx/d,dy/d]
    game.s.dir=abs(dx)>abs(dy)?dx<0?3:1:dy<0?2:0
  }
  const o=path.o
  if(path.mode==='fight'){
    if(game.cd>0)return
    if(o.boss&&!game.p.dungeon)cancelPath(game)
    game.attack(o)
    if(o.gone)cancelPath(game)
  }else if(path.mode==='use'&&isTree(o)){
    if(game.cd>0)return
    const cuts=o.cuts
    game.use(o)
    if(o.gone||!isTree(o)||cuts===o.cuts)cancelPath(game)
  }else{
    cancelPath(game)
    if(path.mode==='line')useLine(game,o.line)
    else if(path.mode==='befriend')meetCompanion(game)
    else if(path.mode==='cast')fish(game,path.point)
    else if(path.mode==='use')game.use(o)
  }
}

export function follow(game,dt){
  const path=paths.get(game)
  if(!path)return stop
  const {s}=game,o=path.o
  if(game.fallen||game.victory||s.r!==path.r||s.inside!==path.inside||o?.gone||
    abs(s.i-path.cell.i)>2||abs(s.j-path.cell.j)>2){
    cancelPath(game);return stop
  }
  if(path.mode==='line'){
    if(!s.fishing.lines.includes(o.line)){cancelPath(game);return stop}
  }else if(path.mode==='befriend'){
    const w=path.cell===game.zone?wildlifeNear(game):null
    if(!w||w.kind!==o.kind){cancelPath(game);return stop}
    o.x=w.x;o.y=w.y
  }else if(o){
    if(o.caravan)o.hailed=game.time+.5
    if(path.cell!==game.zone&&game.zone.objects.includes(o))path.cell=game.zone
    if(!path.cell.objects.includes(o)){cancelPath(game);return stop}
  }
  const origin=pos(s,s),goal=pos(path.cell,o||path.point)
  // A moving foe may enter or leave firing range before we replan.
  if(reached(path,origin.x,origin.y,range(game,path),goal)){
    path.nodes=[];path.stuck=0;path.retry=0;path.last=null
    arrive(game,path,goal,origin)
    return stop
  }
  path.repath-=dt
  if(path.last&&distance(path.last,origin)<.025)path.stuck+=dt
  else path.stuck=0
  path.last=origin
  if(path.stuck>.28){
    path.nodes=[];path.stuck=0;path.retry++
  }
  if(path.retry>=3){
    cancelPath(game);game.emit('toast','No clear route');return stop
  }
  if(!path.nodes.length||path.repath<=0&&distance(goal,path.goal)>7){
    path.goal=goal;path.nodes=plan(game,path);path.repath=.18
    if(!path.nodes.length){
      cancelPath(game);game.emit('toast','No clear route');return stop
    }
  }
  const nodes=path.nodes
  while(nodes.length>1&&distance(nodes[0],origin)<max(1.7,dt*62))nodes.shift()
  const next=nodes[0],d=distance(next,origin)
  // Take the final stride when the waypoint is just inside the interaction
  // radius but our feet are still outside it.
  if(d<.001||d<max(1.2,dt*58)&&!reached(path,next.x,next.y,range(game,path))){
    path.nodes=[];path.retry++
    return stop
  }
  return [(next.x-origin.x)/d,(next.y-origin.y)/d]
}

export function pathFX(g,game,ox,oy){
  const path=paths.get(game)
  if(!path)return
  const s=game.s
  const x0=ox-s.i*W,y0=oy-s.j*H
  const goal=pos(path.cell,path.o||path.point)
  const color=path.mode==='fight'?'#ff686a':path.mode==='cast'||path.mode==='line'?'#86f9ef':path.mode==='befriend'?'#ff938c':'#ffda69'
  const draw=(x,y,n)=>{
    if(s.continent&&!s.inside){
      const i=tile(x,W),j=tile(y,H)
      const z=i===s.i&&j===s.j?game.zone:game.zones.get(zoneKey(s.r,i,j))
      if(z)y-=bridgeHeight(z,x-i*W,y-j*H)
    }
    g.fillStyle='#1f1431bb';g.fillRect(round(x0+x)-1,round(y0+y)-1,n+2,n+2)
    g.fillStyle=color;g.fillRect(round(x0+x),round(y0+y),n,n)
  }
  let a=pos(s,s),offset=6+game.time*14%8
  for(const b of path.nodes){
    const len=distance(a,b)
    while(offset<len){
      draw(a.x+(b.x-a.x)*offset/len,a.y+(b.y-a.y)*offset/len,2)
      offset+=9
    }
    offset-=len;a=b
  }
  const radius=(path.o?min(26,max(11,solid[path.o.kind]||9)):7)+Math.sin(game.time*6)*1.3
  for(let k=0;k<12;k++){
    const angle=Math.PI*k/6+game.time*.45
    draw(goal.x+Math.cos(angle)*radius,goal.y+Math.sin(angle)*radius*.56,2)
  }
}

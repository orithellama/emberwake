import {planetBounds} from './planet-bounds.js'
import {townGuards,guardSprite,observedGuards} from './town-defense.js'
import {bedSprite} from './art/seedbeds.js'
import {seamSprite} from './art/guild-veins.js'
import {mythicGear} from './mythics.js'
import {heirloomFor} from './heirlooms.js'
import {combatLevel} from './hero.js'
import {marked,markLabel,refugeRadius} from './city-watch.js'
import {icon} from './art/icons.js'
import {paintPlayerLabels,playerAt} from './player-labels.js'
import {threatFX,threatLabel,relicLight} from './art/bloodsteel.js'
import {sealCircle,courtAura,relicBurst} from './art/thrones.js'
import {trailSprite,cistern,trailGlint} from './art/expeditions.js'
import {raidSprite} from './art/raid-sites.js'
import {footfalls} from './art/footfalls.js'
import {abyss,caveEffects,cavernGate,caveObject} from './art/caverns.js'
import {fieldMaterials} from './regions.js'
import {ventArt,veil} from './high-country.js'
import {afloat,skiffSprite} from './ocean.js'
import {frontierSprite} from './art/frontier-fauna.js'
import {biomeSprite} from './art/biome-sprites.js'
import {GraphicsBudget,SpriteCache,approachDistance} from './art/budget.js'
import {projectile,hostileBolt} from './art/ballistics.js'
import {courierFX,enemyFX,impactFX,bladeFX,burnFX,guardFX,deflectFX,shockFX,damageLabels} from './art/battle.js'
import {battleGround,battleLight,cameraOrigin} from './art/combat-light.js'
import {paintEnvironment} from './art/environment.js'
import {fireSprite,hearth,daylight,nightfall,castShadows,atmosphere,streetLight,movingTree,shakingLeaves,fallingTree} from './art/lighting.js'
import {oreMotion,harvestFX} from './art/harvest-motion.js'
import {paintCompanions,ridingSprite} from './companions.js'
import {paintAdventure,colors,weaknessOf} from './adventure.js'
import {rollWindow} from './counterplay.js'
import {paintFishing} from './fishing.js'
import {pathFX,overlayTarget} from './path.js'
import {campArt} from './build.js'
import {itemArt} from './pack-art.js'
import {cabinStyle,decorateCabin} from './space.js'
import {nightState} from './night.js'
import {facades,shops,titles,wards} from './districts.js'
import {townSprite} from './art/town-life.js'
import {townscape} from './art/townscape.js'
import {coachSprite} from './art/coach.js'
import {room} from './art/rooms.js'
import * as THREE from './three.module.js'
import {sky} from './art/sky.js'
import {terrain} from './art/terrain.js'
import {prepareContinent,bridgeHeight} from './art/continents.js'
import {actor} from './art/actors.js'
import {scenery} from './art/scenery.js'
import {wildlife} from './art/wildlife.js'
import {mountains,peak} from './art/mountains.js'
import {weatherFX,firePower} from './climate.js'
import {paintWarning} from './bosses.js'
import {guardianSprite} from './art/guardians.js'
import {vessel} from './flight.js'
import {W,H,monsters,random,region,zoneKey} from './world.js'
import {peerPosition} from './peer-motion.js'
import {observedPosition} from './living.js'
import {royal,lunarGround} from './art/royal.js'
import {cabin} from './art/cabin.js'
import {heroMotion,monsterMotion,paintDefeat} from './art/motion.js'

const round=Math.round
const tileKey=z=>[z.key,z.seed,z.frontier,z.continent,z.estateSize||0].join('/')
const enemies=new Set(monsters)
const smallScenery=new Set(['bush','rock','ore','shroom','flower','log','stump','cactus'])
const plants=new Set([...smallScenery,'tree','house','market','tower','cave','dungeon'])
const court=['palace','king','guard','lunar','relay','spire','shuttle']
const overhead=['tree','peak','tower','ship','palace','relay','spire','shuttle']
const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
// Direction, gear, poses and moving foliage create many distinct frames on
// a long journey. Retain recent sprites independently of the GPU budget.
const cache=new SpriteCache(1024,6*1024*1024)
// One tiny nearest-neighbor texture per stack type. Reuse it for every
// copy, including the alpha test performed when clicking a painted pixel.
function floorIcon(id){
  const key='pickup/'+id
  if(!cache.has(key)){
    const art=itemArt(id),size=16,scale=size/Math.max(art.width,art.height)
    const w=round(art.width*scale),h=round(art.height*scale)
    const image=makeCanvas(w,h),g=image.getContext('2d')
    g.imageSmoothingEnabled=false
    g.drawImage(art,0,0,w,h)
    cache.set(key,image)
  }
  return cache.get(key)
}
function lootPool(g,item){
  const key='pickupHalo'
  if(!cache.has(key)){
    const image=makeCanvas(30,30),brush=image.getContext('2d')
    const light=brush.createRadialGradient(15,15,0,15,15,15)
    light.addColorStop(0,'#fff493e0');light.addColorStop(.56,'#ffbb527d');light.addColorStop(1,'#ffad4700')
    brush.fillStyle=light;brush.fillRect(0,0,30,30)
    cache.set(key,image)
  }
  g.save()
  g.globalAlpha=.82+.18*item.pulse
  g.drawImage(cache.get(key),item.x-15,item.y-8,30,13)
  g.restore()
}
function art(kind,v,frame,dir,r,pose=''){
  if(court.includes(kind)){
    const key=[kind,r,v,frame].join('/')
    if(!cache.has(key))cache.set(key,royal(kind,r,v,frame))
    return cache.get(key)
  }
  if(kind==='peer'){
    const key=[kind,v,frame,dir,pose].join('/')
    if(!cache.has(key)){
      const source=art('hero',0,frame,dir,r,pose)
      const c=makeCanvas(source.width,source.height),g=c.getContext('2d')
      g.drawImage(source,0,0)
      g.globalCompositeOperation='source-atop'
      g.fillStyle=v?'#31ffba59':'#56baff55'
      g.fillRect(0,0,c.width,c.height)
      cache.set(key,c)
    }
    return cache.get(key)
  }
  if(facades.includes(kind)){
    const animated=shops.includes(kind)||['fountain','lantern','banner','gate'].includes(kind)
    const key=[kind,r,v,animated?frame:0].join('/')
    if(!cache.has(key))cache.set(key,townscape(kind,r,v,frame))
    return cache.get(key)
  }
  const tree=plants.has(kind)
  // Regional recoloring, moving ore and vegetation use the full frame
  // after this pass. Their base sprite has no orientation or pose.
  if(tree){
    v&=3;dir=0;pose=''
    if(smallScenery.has(kind))frame=0
    else if(kind!=='cave'&&kind!=='dungeon')frame>>=1
  }
  if(kind==='peak'){
    const key='peak/'+r+'/'+v
    if(!cache.has(key))cache.set(key,peak(r,v))
    return cache.get(key)
  }
  const key=[kind,v,frame,dir,tree?r:0,pose].join('/')
  if(!cache.has(key))cache.set(key,kind==='ship'?vessel(v,frame):tree?scenery(kind,v,r,frame):actor(kind,v,frame,dir,pose))
  return cache.get(key)
}
function nearbyPilots(game,list,ox,oy,w,h,now){
  if(!game.peers?.size)return
  const {s}=game
  for(const [id,pilot] of game.peers){
    const {r,i,j,inside,dir,walking,swing,friend,name}=pilot
    if(s.r!==r||s.inside!==inside||(inside&&(s.i!==i||s.j!==j)))continue
    const pos=peerPosition(pilot,now)
    const x=round(ox+(i-s.i)*W+pos.x)
    const y=round(oy+(j-s.j)*H+pos.y)
    if(x< -25||x>w+25||y<0||y>h+44)continue
    const tool=['axe','pick','bow','staff','gun'].includes(pilot.style)?pilot.style:'sword'
    // Consecutive strikes can span many updates. Keep their animation
    // independent of movement cadence and stop if packets dry up.
    const age=now-(pilot.swingAt??pilot.at)
    const attack=swing&&now-pilot.at<240
    const pose=(attack?'strike':walking?'walk':'idle')+':'+tool
    const phase=attack?Math.floor(age/20)%12:walking?Math.floor(game.time*27)%12:Math.floor(game.time*4)%12
    list.push({x,y,o:{kind:'peer',id,v:friend?1:0,facing:dir,name,pose,phase,skulled:pilot.skulled||marked(pilot)}})
  }
}

function paintWatch(g,game,ox,oy,text){
  const {aim}=game.cityWatch
  const t=game.time
  g.save()
  for(const bank of game.zone.objects)if(bank.kind==='bank'&&!bank.gone){
    const x=ox+bank.x,y=oy+bank.y
    g.beginPath();g.arc(x,y,refugeRadius,0,Math.PI*2)
    g.fillStyle='#78ffcf1a';g.fill()
    g.strokeStyle='#7bffd7';g.stroke()
    text('Safe · Bank',x,y+refugeRadius-9,'#b3ffde',12)
  }
  if(aim){
    const x=ox+aim.x,y=oy+aim.y,remaining=aim.until-t
    const radius=aim.radius
    g.setLineDash([4,3])
    g.strokeStyle='#ffdc99'
    g.beginPath();g.moveTo(ox+aim.guard.x,oy+aim.guard.y-17);g.lineTo(x,y);g.stroke()
    g.setLineDash([])
    g.strokeStyle='#ff8d70';g.lineWidth=2
    g.beginPath();g.arc(x,y,radius,0,Math.PI*2)
    g.fillStyle=remaining<.34?'#ff3e4666':'#ff3e4633';g.fill();g.stroke()
    g.strokeStyle='#fff5b2'
    g.beginPath();g.arc(x,y,radius,-Math.PI/2,Math.PI*(1.5-2*remaining/1.15));g.stroke()
    text('Move!',x,y+radius+7,'#ffb17a',14)
  }
  g.restore()
}

function moonSector(z){
  const c=lunarGround(z),g=c.getContext('2d')
  if(z.rim){
    g.fillStyle='#160f344d';g.fillRect(0,0,W,H)
    return c
  }
  // The moon continues beyond the pressure rail. Its lamps mark the actual
  // walkable boundary rather than exposing the edges of the terrain texture.
  for(const x of [9,W-11]){
    g.fillStyle='#24203e';g.fillRect(x-2,14,6,H-27)
    g.fillStyle='#477197';g.fillRect(x-1,15,4,H-29)
    g.fillStyle='#87f6fb';g.fillRect(x,16,1,H-31)
    for(let y=16;y<H-15;y+=34){
      g.fillStyle='#383156';g.fillRect(x-4,y-4,9,10)
      g.fillStyle='#8cdbed';g.fillRect(x-2,y-2,5,3)
    }
  }
  for(const y of [15,H-16]){
    g.fillStyle='#24203e';g.fillRect(8,y-2,W-16,6)
    g.fillStyle='#477197';g.fillRect(9,y-1,W-18,4)
    g.fillStyle='#87f6fb';g.fillRect(10,y,W-20,1)
    for(let x=10;x<W-8;x+=36){
      g.fillStyle='#383156';g.fillRect(x-4,y-4,9,10)
      g.fillStyle='#8cdbed';g.fillRect(x-2,y-2,5,3)
    }
  }
  return c
}
// One orthographic world unit is a single sprite texel. Keep a pool of planes
// and reuse materials between frames, including identical trees and shadows.
class Stage {
  constructor(canvas){
    this.canvas=canvas
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'})
    if(!gl){this.ctx=canvas.getContext('2d');return}
    this.renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:false})
    this.scene=new THREE.Scene()
    this.camera=new THREE.OrthographicCamera(0,1,1,0,.1,10)
    this.camera.position.z=5
    this.quad=new THREE.PlaneGeometry(1,1)
    this.planes=[];this.materials=new Map();this.frame=0;this.pixels=0
    this.limit=(matchMedia('(pointer:coarse)').matches?8:12)*1024*1024
    this.output=new THREE.Scene()
    this.screen=new THREE.OrthographicCamera(-1,1,1,-1,0,1)
    this.filter=new THREE.ShaderMaterial({
      uniforms:{sunset:{value:0},source:{value:null},dims:{value:new THREE.Vector2()},ultra:{value:false}},
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=vec4(position.xy*2.,0.,1.);}`,
      fragmentShader:`uniform sampler2D source;
        uniform vec2 dims;
        uniform bool ultra;
        uniform float sunset;
        varying vec2 v;
        // Only round corners where adjacent edges agree. Flat fields and
        // isolated details keep their original texels.
        void main(){
          vec2 offset=fract(v*dims)-.5;
          vec2 center=v-offset/dims;
          vec2 side=sign(offset)/dims;
          vec3 c=texture2D(source,center).rgb;
          vec3 a=texture2D(source,center+vec2(side.x,0.)).rgb;
          vec3 b=texture2D(source,center+vec2(0.,side.y)).rgb;
          vec3 d=texture2D(source,center+side).rgb;
          float blend=(1.-smoothstep(.035,.22,length(a-b))) *
            smoothstep(.04,.32,length(c-a)) *
            (1.-smoothstep(.08,.38,length(d-a)));
          float radius=smoothstep(.35,.76,abs(offset.x)+abs(offset.y));
          c=mix(c,(a+b)*.5,blend*radius*(ultra?.88:.58));
          if(ultra){
            vec3 halo=vec3(0.);
            for(int j=0;j<4;j++){
              float t=float(j)*1.57079633;
              vec2 ray=vec2(cos(t),sin(t))/dims;
              halo+=max(vec3(0.),texture2D(source,v+ray*2.).rgb-.69);
              halo+=max(vec3(0.),texture2D(source,v+ray*4.).rgb-.73)*.45;
            }
            c+=halo*.09;
          }
          // Warm sunlit stone and leaves while keeping the dark ink violet.
          float luma=dot(c,vec3(.2126,.7152,.0722));
          c+=sunset*mix(vec3(.014,.001,.023),vec3(.19,.061,-.043),smoothstep(.03,.75,luma));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    })
    this.output.add(new THREE.Mesh(this.quad,this.filter))
  }
  size(w,h,q){
    if(this.w===w&&this.h===h&&this.q===q)return
    this.w=w;this.h=h;this.q=q
    if(this.ctx){this.canvas.width=w;this.canvas.height=h;return}
    this.target?.dispose()
    this.target=null
    if(q>1){
      this.target=new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,magFilter:THREE.NearestFilter,minFilter:THREE.NearestFilter,colorSpace:THREE.SRGBColorSpace})
      this.filter.uniforms.source.value=this.target.texture
      this.filter.uniforms.dims.value.set(w,h)
      this.filter.uniforms.ultra.value=q===3
    }
    this.renderer.setSize(w*q,h*q,false)
    Object.assign(this.camera,{right:w,top:h})
    this.camera.updateProjectionMatrix()
  }
  release(c){
    const material=this.materials?.get(c)
    if(material){
      this.pixels-=material.pixels
      material.map.dispose();material.map=null;material.dispose()
      this.materials.delete(c)
    }
  }
  draw(image,x,y){
    x=round(x);y=round(y)
    if(x>=this.w||y>=this.h||x+image.width<=0||y+image.height<=0)return
    if(this.ctx){this.ctx.drawImage(image,x,y);return}
    if(!this.materials.has(image)){
      const tex=new THREE.CanvasTexture(image)
      tex.colorSpace=THREE.SRGBColorSpace
      tex.magFilter=tex.minFilter=THREE.NearestFilter
      tex.generateMipmaps=false
      const material=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false})
      material.pixels=image.width*image.height
      this.pixels+=material.pixels
      this.materials.set(image,material)
    }
    const mat=this.materials.get(image)
    mat.lastUse=this.frame
    let mesh=this.planes[this.n]
    if(!mesh){
      mesh=new THREE.Mesh(this.quad,mat)
      mesh.renderOrder=this.n
      this.planes.push(mesh)
      this.scene.add(mesh)
    }
    this.n++
    mesh.visible=true;mesh.material=mat
    mesh.scale.set(image.width,image.height,1)
    mesh.position.set(x+image.width/2,this.h-y-image.height/2,0)
  }
  ground(canvas,sunset){
    this.draw(canvas,0,0)
    if(this.ctx)return
    this.materials.get(canvas).map.needsUpdate=true
    this.filter.uniforms.sunset.value=sunset
  }
  finish(){
    if(this.ctx)return
    for(let i=this.n;i<this.planes.length;i++)this.planes[i].visible=false
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.scene,this.camera)
    if(this.target){
      this.renderer.setRenderTarget(null)
      this.renderer.render(this.output,this.screen)
    }
    if(this.materials.size>512||this.pixels>this.limit){
      // Evict cold areas first. Keep every currently visible texture and
      // prefer to retain nearby animation frames for another second.
      prune:for(const age of [60,1])for(const [image,mat] of this.materials){
        if(this.frame-mat.lastUse>=age)this.release(image)
        if(this.materials.size<=448&&this.pixels<=this.limit*.9)break prune
      }
    }
    this.frame++
  }
}

export class View{
  constructor(){
    this.stage=new Stage(document.querySelector('#scene'))
    this.layer=document.querySelector('#effects')
    this.g=this.layer.getContext('2d')
    this.tiles=new Map()
    this.pendingTiles=new Map()
    const rand=random(721)
    this.motes=Array.from({length:52},()=>[rand(),rand(),rand()])
    this.updateSize()
  }
  updateSize(){
    const root=document.querySelector('#world')
    const a=root.clientWidth/root.clientHeight
    const zoom=+(localStorage.getItem('ember:zoom')||1)
    const phone=matchMedia('(pointer:coarse)').matches
    this.touch=phone
    const w=round((a<1?Math.max(230,a*395):Math.min(700,Math.max(410,a*(phone?266:325))))/zoom)
    const h=round(w/a),resize=this.w!==w||this.h!==h
    this.w=w;this.h=h
    this.quality=Number(localStorage.getItem('ember:quality'))||2
    this.budget=new GraphicsBudget(this.quality,localStorage.getItem('ember:adaptive')!=='off')
    this.stage.size(this.w,this.h,this.quality)
    if(!resize)return
    this.groundLayer??=makeCanvas(this.w,this.h).getContext('2d')
    this.waterLight={}
    this.shadowMask??=makeCanvas(this.w,this.h).getContext('2d')
    for(const g of [this.groundLayer,this.shadowMask]){
      this.stage.release(g.canvas)
      g.canvas.width=this.w;g.canvas.height=this.h
      g.imageSmoothingEnabled=false
    }
    this.layer.width=this.w;this.layer.height=this.h
    this.skyRealm=null
  }
  frameTime(ms){
    if(this.budget.observe(ms))this.stage.size(this.w,this.h,this.budget.detail)
  }
  // Fill the title's idle time with the exact tiles needed at spawn. Never
  // call game.at here. Generating neighbours can wake encounters or mutate
  // a saved hunt. Wilderness only needs a read-only terrain description.
  warmTitle(game,active){
    const {s,zone}=game
    const token=this.warmup={}
    if(!s.continent||s.inside||s.inOrbit)return
    const queue=[zone]
    const [ox,oy]=cameraOrigin(game,this.w,this.h,true)
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      if(!i&&!j)continue
      const x=ox+i*W,y=oy+j*H
      if(x+W/2<0||x-W/2>this.w||y+H/2<0||y-H/2>this.h)continue
      const next=region(s.seed,s.r,s.i+i,s.j+j,s.frontier)
      // Paving for neighbouring towns needs their live building footprints.
      if(next.type!=='harbor'&&!wards.includes(next.type))queue.push(next)
    }
    const schedule=()=>globalThis.requestIdleCallback?
      requestIdleCallback(slice):requestAnimationFrame(()=>slice())
    const slice=idle=>{
      if(this.warmup!==token||game.zone!==zone||!active()||document.hidden)return
      const budget=idle?Math.min(8,idle.timeRemaining()):3
      if(budget>=1&&this.tile(queue[0],true,budget))queue.shift()
      if(queue.length)schedule()
    }
    schedule()
  }
  tile(z,ahead=false,budget=1.25){
    const k=tileKey(z)
    const hit=this.tiles.get(k)
    if(hit){
      // Keep visible tiles resident during repeated walks across a seam.
      this.tiles.delete(k)
      this.tiles.set(k,hit)
      return hit
    }
    let paint=this.pendingTiles.get(k)
    if(paint)this.pendingTiles.delete(k)
    else if(ahead)paint=prepareContinent(z)
    let t
    if(paint){
      t=paint(ahead?performance.now()+budget:Infinity)
      if(!t){
        if(this.pendingTiles.size>=2)this.pendingTiles.delete(this.pendingTiles.keys().next().value)
        this.pendingTiles.set(k,paint)
        return
      }
    }else t=z.moon?moonSector(z):terrain(z.seed,z.r,z.inside,z.type==='harbor',z)
    if(this.tiles.size>=12){
      const id=this.tiles.keys().next().value
      this.stage.release(this.tiles.get(id));this.tiles.delete(id)
    }
    this.tiles.set(k,t)
    return t
  }
  screenPoint(e){
    const b=this.layer.getBoundingClientRect()
    const portrait=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    const px=(portrait?(e.clientY-b.top)/b.height:(e.clientX-b.left)/b.width)*this.w
    const py=(portrait?(b.right-e.clientX)/b.width:(e.clientY-b.top)/b.height)*this.h
    return {px,py}
  }
  pickPilot(e){
    const {px,py}=this.screenPoint(e)
    const label=playerAt(this.playerLabels,px,py)
    if(label)return {id:label.id,name:label.name}
    for(let i=this.list.length-1;i>=0;i--){
      const {x,y,o}=this.list[i]
      if(o.kind==='peer'&&Math.abs(x-px)<=15&&py>=y-40&&py<=y+3)return {id:o.id,name:o.name}
    }
  }
  pick(game,e){
    const {px,py}=this.screenPoint(e)
    const x=px-this.ox,y=py-this.oy,{s}=game
    const i=s.inside?0:Math.floor((x+W/2)/W),j=s.inside?0:Math.floor((y+H/2)/H)
    const cell=i||j?game.at(s.i+i,s.j+j):game.zone
    const point={x:x-i*W,y:y-j*H}
    const overlay=overlayTarget(game,point,cell)
    if(overlay)return overlay
    // Select the frontmost painted pixel. Transparent corners of tall roofs
    // and treetops should leave the street behind them selectable.
    let near=null,dist=e.pointerType==='touch'?8:4
    for(let n=(this.list?.length||0)-1;n>=0;n--){
      const item=this.list[n],{o,image}=item
      if(!item.cell||o.gone||o.kind==='peer')continue
      const u=Math.floor(px-item.x+Math.floor(image.width/2)),v=Math.floor(py-item.y+image.height-(item.bob||0))
      if(u>=0&&v>=0&&u<image.width&&v<image.height&&image.getContext('2d').getImageData(u,v,1,1).data[3]>15)
        return [{x:o.x,y:o.y},o,item.cell]
      const d=o.kind==='pickup'?Math.hypot(px-item.x,py-item.y+image.height*.5-item.bob)-4:Math.hypot(px-item.x,py-item.y+5)
      if(d<dist){near=[{x:o.x,y:o.y},o,item.cell];dist=d}
    }
    // The deck is drawn above the water under it. Match the uppermost
    // visible plank, even when the projected deck crosses a region seam.
    if(s.continent&&!s.inside)for(let rise=6;rise>0;rise--){
      const next=point.y+rise>=H/2
      const target=next?game.at(s.i+i,s.j+j+1):cell
      const v=point.y+rise-(next?H:0)
      if(bridgeHeight(target,point.x,v)===rise)return [{x:point.x,y:v},null,target]
    }
    // The bank's wall vaults sit above their walkable interaction points.
    if(cell.shop==='bank'){
      const vault=cell.objects.find(o=>o.kind==='display'&&Math.abs(point.x-o.x)<=26&&Math.abs(point.y+65)<=32)
      if(vault)return [point,vault,cell]
    }
    const station=cell.objects.find(o=>!o.gone&&['console','door','display'].includes(o.kind)&&Math.hypot(point.x-o.x,point.y-o.y+7)<20)
    return station?[point,station,cell]:near||[point,null,cell]
  }
  render(game,conversing=false,aerial=false){
    cache.frame++
    const {w,h,stage,g}=this, s=game.s,t=game.time,z=game.zone
    const roomView=z.shop||z.cabin
    const day=daylight(s),q=this.budget.detail
    const [ox,oy]=cameraOrigin(game,w,h,conversing||aerial)
    this.ox=ox;this.oy=oy
    const skyR=s.inside?4:s.r
    const backdrop=!z.moon&&(!s.continent||s.inside||w>2*W||h>1.85*H)
    if(!roomView&&!z.cavern&&backdrop&&this.skyRealm!==skyR){
      stage.release(this.sky)
      stage.release(this.ridges)
      this.ridges=mountains(w+36,h+24,skyR)
      this.sky=sky(w+10,h+10,skyR);this.skyRealm=skyR
    }
    stage.n=0
    const list=[],now=performance.now()
    if(roomView){
      const f=Math.floor(t*4)%4
      const key=z.cabin?['cabin',s.shipIndex,f,cabinStyle(s)].join('/'):['interior',z.crypt?'cistern':z.shop,s.r,s.frontier,f].join('/')
      if(!cache.has(key)){
        const art=z.cabin?cabin(s.shipIndex,f):z.crypt?cistern(s.r,f):room(z.shop,s.r,f,s.frontier)
        if(z.cabin)decorateCabin(art.getContext('2d'),s,art.width/2,art.height/2,f)
        cache.set(key,art)
      }
      const deck=cache.get(key)
      const bgKey=z.cabin?'space':'backdrop'
      if(!cache.has(bgKey)){
        const bg=makeCanvas(1024,840),ctx=bg.getContext('2d')
        ctx.fillStyle=z.cabin?'#100e23':'#140e22';ctx.fillRect(0,0,bg.width,bg.height)
        if(z.cabin){
          const rand=random(721)
          for(let j=0;j<620;j++){
            ctx.fillStyle=['#302347','#413460','#665888','#948db4'][j%4]
            ctx.fillRect(Math.floor(rand()*bg.width),Math.floor(rand()*bg.height),1,1)
          }
        }
        cache.set(bgKey,bg)
      }
      stage.draw(cache.get(bgKey),w/2-512,h/2-420)
      stage.draw(deck,ox-deck.width/2,oy-deck.height/2)
    }else if(z.cavern){
      if(!cache.has(abyss)){
        const bg=makeCanvas(1024,840),ctx=bg.getContext('2d')
        ctx.fillStyle=abyss;ctx.fillRect(0,0,bg.width,bg.height);cache.set(abyss,bg)
      }
      stage.draw(cache.get(abyss),w/2-512,h/2-420)
    }else if(backdrop){
      stage.draw(this.sky,-5-4*Math.sin((s.i*W+s.x)/270),-5-4*Math.sin((s.j*H+s.y)/260))
      stage.draw(this.ridges,-18-17*Math.sin((s.i*W+s.x)/230),-12-10*Math.sin((s.j*H+s.y)/180))
    }
    // Prefer the first crossing along the heading. Two partial tiles
    // survive turns at a corner, but only one receives work per frame.
    const walking=s.continent&&!s.inside&&game.walking
    if(this.previewZone!==z){
      this.previewZone=z
      this.preview=new Map()
    }
    const visible=[]
    let ahead=null,nearestEdge=160
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const a=ox+i*W,b=oy+j*H
      const l=a-W/2,top=b-H/2
      const onscreen=l+W>0&&l<w&&top+H>0&&top<h
      const overhang=l+W>=-73&&l<=w+73&&top+H>=-5&&top<=h+128
      const cell=!i&&!j?z:overhang&&!s.inside?game.at(s.i+i,s.j+j):null
      if(walking&&!onscreen){
        const distance=approachDistance(l,top,l+W,top+H,w,h,game.face[0],game.face[1])
        if(distance<nearestEdge){
          let next=cell
          if(!next){
            // Speculation must never spawn a hunt, loot or residents.
            const key=zoneKey(s.r,s.i+i,s.j+j)
            next=game.zones.get(key)||this.preview.get(key)
            if(!next){
              next=region(s.seed,s.r,s.i+i,s.j+j,s.frontier)
              this.preview.set(key,next)
            }
            const t=s.estates?.[s.r]
            if(!next.objects&&(next.type==='harbor'||wards.includes(next.type)||t&&t.i===next.i&&t.j===next.j))continue
          }
          if(!this.tiles.has(tileKey(next))){ahead=next;nearestEdge=distance}
        }
      }
      if(!overhang)continue
      if((i||j)&&s.inside){
        if(z.moon&&onscreen){
          const rim={...z,key:z.key+'/rim/'+i+'/'+j,i:z.i+i,j:z.j+j,rim:true}
          stage.draw(this.tile(rim),a-W/2,b-H/2)
        }
        continue
      }
      if(!roomView&&onscreen){
        stage.draw(this.tile(cell),l,top)
        if(!s.inside)visible.push({z:cell,l,b:top})
      }
      for(const o of cell.objects){
        if(aerial&&o.kind==='ship'&&!o.encounter)continue
        if(o.gone||o.kind==='console'||o.kind==='door'||o.kind==='display')continue
        const pos=o.observing?observedPosition(o,now):o
        const x=a+pos.x,y=b+pos.y
        if(!aerial&&o.observing&&o.patrol)for(const guard of observedGuards(o,t))
          list.push({o:guard,x:round(x+guard.x),y:round(y+guard.y)})
        // On a phone an enemy can start a charge outside the viewport
        // while the landing marker is already under the player.
        const warning=cell===z&&o.aim&&(o.state==='windup'||o.state==='rush')
        if(!warning&&(x< -73||x>=w+73||y< -5||y>=h+128))continue
        // Short plants and stones have no tall canopy. Keep a margin for
        // directional shadows, reflections and animated harvest effects.
        if((y>=h+48||x< -55||x>=w+55)&&smallScenery.has(o.kind)&&
          !o.vent&&!o.story&&!o.shake&&!o.trail&&!o.lift&&!o.echo&&!o.incident&&!o.guildOre)continue
        list.push({o,x:round(x),y:round(y),cell})
      }
    }
    if(z.type==='gullwake'&&!s.inside){
      const p=planetBounds(s.seed,s.r,s.frontier).gullwake
      if(!this.islandLoad)this.islandLoad=import('./art/gullwake-view.js')
        .then(m=>{this.island=m.distantIsland()}).catch(()=>{})
      if(this.island)stage.draw(this.island,ox+p.x-s.i*W-352,oy+p.y-s.j*H-240)
    }
    this.list=list
    nearbyPilots(game,list,ox,oy,w,h,now)
    const skull=marked(s)
    const watch=skull&&!aerial&&game.cityWatch
    if(watch)for(const o of watch.guards)list.push({o,x:round(ox+o.x),y:round(oy+o.y)})
    if(!aerial)for(const o of townGuards(game))list.push({o,x:round(ox+o.x),y:round(oy+o.y)})
    if(!game.fallen&&!aerial)list.push({o:{kind:'hero',v:s.gear.blade},x:round(ox+s.x),y:round(oy+s.y)})
    list.sort((a,b)=>a.y-b.y)
    const frame=Math.floor(t*5)%4
    let courier
    for(const item of list){
      const {x,y,o}=item,hero=o.kind==='hero',enemy=enemies.has(o.kind)
      let f=o.kind==='peer'?o.phase:(frame+Math.floor(o.phase||0))%4
      if(o.citizen)f=(f+(o.citizen.variant&3))%4
      let dir=hero?s.dir:enemy?o.facing||(x>w/2?3:1):o.facing||0
      if(o.bargaining)dir=o.chatFacing
      let pose=o.pose||(o.warning?'windup':o.walking?'walk':'')
      if(hero){
        courier=item
        ;({f,dir,pose}=heroMotion(game,item))
      }else if(enemy){
        ;({f,dir,pose}=monsterMotion(game,item,dir))
      }
      const lift=hero||enemy||o.caravan||o.kind==='villager'||o.kind==='peer'||o.kind==='pickup'?
        bridgeHeight(item.cell||z,hero?s.x:o.x??(x-ox),hero?s.y:o.y??(y-oy)):0
      item.y-=lift
      if(o.lift)item.y-=round(o.lift)
      if(o.shake>t&&o.kind!=='tree'&&o.kind!=='stump')item.x+=round(Math.sin((o.shake-t)*52)*2)
      if(o.walking&&!enemy){
        const offset=o.citizen?.variant??0
        const rate=o.resident ? 9+(offset%5-2)*.35 : 9
        f=(Math.floor(t*rate)+(offset&3))%4
        item.y-=f%2
      }
      if(o.kind==='watch'){
        const aiming=watch.aim?.guard===o
        const stance=aiming?'strike:bow':'idle:bow'
        const phase=aiming?Math.max(0,Math.floor((1.15-watch.aim.until+t)*8)):Math.floor(t*4)%12
        item.image=art('hero',3,phase,s.x<o.x?3:1,s.r,stance)
      }
      else if(o.kind==='reinforcement')item.image=guardSprite(art,o,t,s.r)
      else if(hero&&afloat(game))item.image=skiffSprite(game)
      else if(hero&&s.companions.riding&&!s.inside)item.image=ridingSprite(game,item,f,dir,pose,art)
      else if(o.bed)item.image=bedSprite(s,o,item.cell,art)
      else if(o.siteObject)item.image=raidSprite(o,s.r,f)
      else if(o.trail)item.image=trailSprite(o,s,f)
      else if(o.caravan)item.image=coachSprite(o.facing,o.wheel,s.r)
      else if(o.kind==='peak'&&(o.habitat==='tundra'||o.habitat==='highlands'&&!s.r)){
        const key='glacier/'+o.v
        if(!cache.has(key))cache.set(key,peak(0,o.v,true))
        item.image=cache.get(key)
      }
      else if(o.echo||item.cell?.continent&&(o.kind==='cave'||o.kind==='dungeon'))item.image=cavernGate(o,item.cell,f)
      else if(o.profile)item.image=guardianSprite(o.profile,f,dir,pose)
      else if(o.native)item.image=frontierSprite(o.native,f,dir,pose)
      else if(o.kind==='pickup'){
        item.image=floorIcon(o.item)
        item.pulse=Math.sin(t*3+o.x*.11+o.y*.17)
      }else item.image=o.camp?campArt(o,f,t):art(o.crawler?'crawler':o.kind,o.kind==='ship'&&!o.encounter?s.shipIndex:o.v||0,f,dir,s.inside?4:s.r,pose)
      if(item.cell?.cavern&&!o.native&&!o.profile&&['ore','rock','shroom','guardian','shrine','chest'].includes(o.kind))
        item.image=caveObject(item.image,item.cell.cavern,o.kind)
      if(o.kind==='fire'){
        item.heat=firePower(s,o,item.cell)
        item.image=fireSprite(item.image,item.heat)
      }
      if(o.kind==='villager'||o.kind==='market'||o.citizen)item.image=townSprite(item.image,o.bargaining?{...o,facing:dir}:o,game,f)
      if(item.cell&&!item.cell.inside&&!o.camp&&!o.native&&!o.trail)item.image=biomeSprite(item.image,o,item.cell,f)
      if(o.kind==='tree')item.image=movingTree(item.image,o,t,day.sky,q,item.cell,day.breeze)
      else if(o.kind==='ore')item.image=oreMotion(o.guildOre?seamSprite(item.image,o.guildOre):item.image,o,t,q,item.cell)
      if(!aerial&&(o.doorway||overhead.includes(o.kind))&&Math.abs(x-ox-s.x)<item.image.width*.46&&y>=oy+s.y&&y<oy+s.y+item.image.height-10){
        const original=item.image
        if(!cache.has(original)){
          const c=makeCanvas(original.width,original.height),ctx=c.getContext('2d')
          ctx.globalAlpha=.44;ctx.drawImage(original,0,0)
          cache.set(original,c)
        }
        item.image=cache.get(original)
      }
      item.footX=x;item.footY=y-lift
    }
    const ground=this.groundLayer
    ground.clearRect(0,0,w,h)
    if(!s.inside)paintEnvironment(ground,game,w,h,ox,oy,list,q,day.sky,this.waterLight,visible)
    if(z.cavern)caveEffects(ground,z.cavern,ox,oy,t,q)
    if(!aerial)footfalls(ground,game.fx,ox,oy,w,h,q)
    castShadows(ground,this.shadowMask,list,day,w,h,t,q)
    // Fallen crowns belong underneath characters and the night/weather pass.
    for(const fx of game.fx)if(fx.fall){
      const tree=fx.tree
      const sprite=biomeSprite(art('tree',tree.v,0,0,tree.r),tree,tree)
      const behind=Math.abs(fx.x-s.x)<sprite.width*.46&&fx.y>=s.y&&fx.y<s.y+sprite.height-10
      fallingTree(ground,fx.x+ox,fx.y+oy,sprite,fx,1-fx.life/fx.ttl,q,behind)
    }
    for(const item of list)if(item.o.kind==='pickup')lootPool(ground,item)
    for(const {o,x,y} of list)if(o.throne!=null&&!o.gone)sealCircle(ground,o,x,y,t)
    if(!aerial)battleGround(ground,game,courier,ox,oy,colors,q)
    stage.ground(ground.canvas,day.golden)
    for(const item of list){
      const {x,y,image}=item
      item.offscreen=y<0||y-image.height>h||x+image.width/2<0||x-image.width/2>w
      if(item.offscreen)continue
      const {o}=item
      const bob=item.bob=o.kind==='pickup'?round(item.pulse)-1:['angel','bat','wraith','duskwing','letter'].includes(o.kind)?Math.round(2*Math.sin(t*3)):0
      stage.draw(image,x-Math.floor(image.width/2),y-image.height+bob)
    }
    stage.finish()
    if(ahead)this.tile(ahead,true,nearestEdge<38?2:this.touch?1:1.25)
    g.clearRect(0,0,w,h)
    g.imageSmoothingEnabled=false
    const rect=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),a,b)}
    const glow=(x,y,size,color)=>{
      const grad=g.createRadialGradient(x,y,0,x,y,size)
      grad.addColorStop(0,color);grad.addColorStop(1,'transparent')
      g.fillStyle=grad;g.fillRect(x-size,y-size,size*2,size*2)
    }
    const cx=ox+s.x,cy=oy+s.y
    const light=nightState(game),night=light.phase
    if(!roomView&&!z.moon)nightfall(g,game,light,list,w,h,cx,cy,glow,day)
    if(!aerial)battleLight(g,game,ox,oy,glow,q)

    atmosphere(g,game,day,w,h,q)
    this.playerLabels=null
    if(aerial)return
    this.signs=game.peers?.size?[]:null
    // Keep warnings, target bars and the quest marker above the weather.
    if(!roomView&&!z.moon){
      veil(g,game,w,h,cx,cy,night,day.sky)
      weatherFX(g,game,w,h,q,night,day.sky,ox,oy)
    }
    paintAdventure(g,game,w,h,ox,oy,courier)
    game.paintMission?.(g,ox,oy)
    if(z.cavern){
      for(const {o,x,y} of list)if(o.echo||o.kind==='shrine'||o.deeper||o.kind==='ore'){
        const ore=o.kind==='ore'
        glow(x,y-(o.deeper?42:15),(ore?18:31)+Math.sin(t*3+x)*3,z.cavern.style.glass+(ore?'42':'64'))
      }
    }
    const nearest=game.nearby
    if(z.shop){
      this.text('▼  Exit',ox,oy+105,'#ffe7a4',13)
      if(!z.crypt)for(const x of [-99,98])this.text('✦',ox+x,oy-40+Math.sin(t*2)*2,'#ffd487',11)
    }else if(z.cabin){
      for(const station of z.objects){
        if(station.kind!=='console')continue
        const x=ox+station.x,y=oy+station.y
        if(station===nearest)glow(x,y,23,'#64ffd93e')
        if(station.station==='upgrades')glow(x,y-28,21+Math.sin(t*4)*3,'#8fe7ff36')
      }
    }else if(!z.moon){
      wildlife(g,game,w,h,ox,oy,q)
    }
    trailGlint(g,list,s,t,glow,q)
    paintCompanions(g,game,ox,oy)
    paintFishing(g,game,ox,oy)
    if(watch)paintWatch(g,game,ox,oy,this.text.bind(this))
    pathFX(g,game,ox,oy)
    const fightingLevel=combatLevel(s)
    if(courier&&!afloat(game))relicLight(rect,glow,courier,s,t,q)
    if(courier&&game.guardUntil>t)guardFX(rect,game,courier.x,courier.y-10)
    if(!afloat(game))courierFX(rect,glow,courier?.riderLift?{...courier,y:courier.y-courier.riderLift}:courier,game,colors,q)
    const inquiry=['king','guard','archive','archive','lunar','relay','lunar','king'][s.crown?.stage??0]
    const pilots=[]
    for(const item of list){
      const {o,x,y,image,cell}=item
      if(o.kind==='pickup'){
        if(item.offscreen)continue
        const top=y-image.height+item.bob
        const id=o.item.startsWith('gear:')?Number(o.item.slice(5)):-1
        const relic=heirloomFor(id)||mythicGear[id-mythicGear[0].id]
        const tint=relic?.color||(o.item==='escapeScroll'?'#6dfbea':'')
        if(tint){
          glow(x,top+6,19+item.pulse*2,tint+'75')
          for(let k=0;k<6;k++){
            const rise=(t*13+k*4)%24
            const rx=x+Math.sin(k*11+t+rise*.1)*7
            rect(rx,top-rise,1,1+(k%2),rise<13?'#fff9d3':tint)
          }
        }else if(q>1)glow(x,top+6,13+item.pulse*2,'#ffe57c47')
        const ray=round(1+item.pulse)
        if(ray){
          rect(x+5-ray,top,ray*2+1,1,'#ffda69')
          rect(x+5,top-ray,1,ray*2+1,'#fffbd2')
        }
        if(o.count>1&&Math.hypot(x-cx,y-cy)<84)this.text(String(o.count),x+8,y-3,'#fff7bd',11)
        continue
      }
      if(o.story||o.relief){
        const top=y-image.height-7+Math.sin(t*3)*2
        glow(x,top,15,'#96fcdf60')
        this.text('◆',x,top,'#72ffdb',11)
        if(cell===z&&Math.hypot(x-cx,y-cy)<100)this.text(o.prompt,x,top-12,'#b3ffea',13)
      }
      if(o.nightborn){
        glow(x,y-13,25+2*Math.sin(t*8),'#fc46744c')
        for(let i=0;i<4;i++){
          const a=(i*8+t*15)%32
          rect(x+Math.cos(i*2.7+t*2)*10,y-a,1,2,i%2?'#ff6487':'#ce86ff')
        }
        if(!o.state)this.text('☾',x,y-image.height-7,'#ffb2b4',13)
      }
      if(o.kind==='peer'){
        // The extra 18 pixels in an equipped sprite are for weapon swings.
        if(!item.offscreen)pilots.push({id:o.id,name:o.name,x,y,head:y-29,friend:o.v,
          skull:o.skulled&&(this.skullIcon??=icon('skull'))})
        continue
      }
      if(o.kind==='watch'){
        this.text('Guard · Lv. '+s.level,x,y-38,watch.aim?.guard===o?'#ffa28f':'#ffea9d',12)
        continue
      }
      if(o.kind==='reinforcement'){this.text('Town guard',x,y-38,'#93ffd1',12);continue}
      if(o.kind==='relay'||o.kind==='lunar'||o.kind==='palace'){
        const lamp=o.kind==='relay'?54:o.kind==='lunar'?36:117
        glow(x,y-lamp,14+Math.sin(t*5)*3,o.kind==='palace'?'#ffcb6852':'#82faff4a')
      }
      if((o.role&&o.role===inquiry&&o.kind!=='palace')||o.station==='moon'&&s.crown?.stage===4){
        this.text('!',x,y-image.height-7+Math.sin(t*3)*2,'#ffde81',16)
      }
      if(o.kind==='lantern'||o.doorway||o.kind==='gate'||o.kind==='market'||o.kind==='palace'||o.kind==='spire'){
        streetLight(g,item,day,t,night,glow,q)
        if(o.doorway&&o===nearest)this.text(titles[o.kind],x,y-image.height-5,'#ffebbb',13)
      }
      if(o.kind==='tree'&&!item.offscreen)shakingLeaves(g,x,y,item,t,q,day)
      if((o.kind==='tree'||o.kind==='ore')&&o.cuts&&cell===z){
        const xx=x-o.hardness*3,yy=y-image.height-3
        rect(xx-1,yy-1,o.hardness*6+1,5,'#251935')
        for(let i=0;i<o.hardness;i++)rect(xx+i*6,yy,5,3,i<o.cuts?'#ffcd79':'#665471')
      }
      if(!conversing&&o.resident&&o.activity&&o===nearest&&Math.hypot(x-w/2,y-h*.53)<40){
        this.text(o.activity,x,y-image.height-5,'#fff6d5',12)
      }
      if(o.elite||o.venom||o.bleed)threatFX(rect,glow,item,t,q)
      if(o.burn?.remaining>0)burnFX(rect,glow,item,t,q)
      if(o.aim||o.chilledUntil>t)enemyFX(rect,item,t,q)
      if(o.stunned>0){
        for(let k=0;k<3;k++)rect(x+Math.cos(k*2+t*7)*9,y-image.height+Math.sin(k*2+t*7)*3,2,2,'#a4fcff')
      }else if(o.state==='windup'&&o.aim){
        const danger=o.nightborn||o.elite||o.raider||o.native?.veteran||o.native?.lair||o.guardPost
        if(danger){
          // Follow the actual wind-up, including quick second strikes.
          const left=Math.max(0,Math.min(1,(o.until-t)/Math.max(.01,o.until-o.windup)))
          const top=y-image.height-12
          rect(x-14,top-1,28,5,'#241328')
          rect(x-13,top,26,3,'#7a3141')
          rect(x-13,top,Math.ceil(26*(1-left)),3,left<.27?'#fff4c1':'#ff9444')
          this.text(o.aim.attack||o.native?.attack||o.elite?.name||'Strike',x,top-6,'#ffdeb0',11)
        }else this.text('!',x,y-image.height-(o.hp<o.max?13:3),'#ff836f',17)
      }
      if(o.waystone){
        const active=!!s.waystones[cell.key],col=active?'#a0ffeb':'#ecacff'
        const yy=y-image.height-5+Math.round(Math.sin(t*3)*2)
        glow(x,yy,21,active?'#81ffe583':'#df7aff73')
        for(let i=-5;i<=5;i++){
          const a=Math.round((5-Math.abs(i))*.7)
          rect(x-a,yy+i,a*2+1,1,'#392051')
          if(a)rect(x-a+1,yy+i,a*2-1,1,i<0?'#fff5cd':col)
        }
      }else if(o.encounter&&!o.memorial&&!s.discoveries?.[o.id]){
        this.text('?',x,y-image.height-4+Math.sin(t*3)*2,'#9bffe9',19)
      }
      if(o.specialty&&o.kind!=='stump'&&q>1&&Math.hypot(x-cx,y-cy)<107){
        const tint=fieldMaterials[o.specialty].color
        const h=y-Math.min(image.height-4,16)-Math.round(2*Math.sin(t*3+o.x))
        const px=x+6
        glow(px,h,10,tint+'86')
        rect(px-2,h,5,1,tint);rect(px,h-2,1,5,tint);rect(px,h,1,1,'#fffeed')
      }
      if(o.vent)ventArt(rect,glow,x,y,o,game.time)
      if(o.kind==='fire')hearth(g,item,t,q,glow,rect)
      if(o.kind==='chest'&&!o.v||o.kind==='ore'||o.kind==='letter'){
        const v=Math.floor(t*3+x)%5
        if(v<3){
          const xx=x+9,yy=y-image.height+3
          rect(xx-v,yy,v*2+1,1,'#fffaaf');rect(xx,yy-v,1,v*2+1,'#fffce8')
        }
      }
      if(enemies.has(o.kind)&&o.kind!=='cow'&&!o.profile&&!o.cuts&&!(o.stunned>0)&&o.state!=='windup'&&Math.hypot(x-cx,y-cy)<(o.elite||o.raider?.leader?140:78)){
        const {text,color,weak}=threatLabel(game,o,fightingLevel)
        const top=y-image.height-(o.hp<o.max?12:6)
        this.text(text,x,top,color,11)
        if(weak&&Math.hypot(x-cx,y-cy)<50)this.text('Weak to '+weak,x,top-10,'#a2eeff',10)
      }
      if(o.profile&&cell===z){
        if(o.throne!=null)courtAura(rect,glow,o,x,y,t)
        const wave=o.warning,open=o.exposed>t,top=round(oy+o.y)-81
        if(wave?.clone){
          g.save();g.globalAlpha=.64
          g.drawImage(image,round(ox+wave.clone.x-image.width/2),round(oy+wave.clone.y-image.height))
          g.restore()
        }
        const label=wave?.label||(open?'Exposed':o.boss&&!game.p.dungeon?'Sealed':threatLabel(game,o,fightingLevel).text)
        if(label)this.text(label,x,top,wave?'#ffe3ab':open?'#92ffe1':o.profile.color,12)
        const weak=weaknessOf(game,o)
        if(weak&&!o.sealed&&(!o.boss||game.p.dungeon)&&!wave){
          this.text(['','I','II','III'][o.stage||1]+' · Weak to '+weak,x,top-11,colors[weak],11)
        }
        if(wave){
          rect(x-22,top+4,44,3,'#33182e')
          const ready=wave.life<=rollWindow
          const zone=round(42*rollWindow/wave.ttl)
          rect(x+21-zone,top+5,zone,1,'#397b85')
          rect(x-21,top+5,round(42*(1-wave.life/wave.ttl)),1,ready?'#89fff0':'#ff9156')
          if(ready&&!game.dashCD)this.text('Roll',x,top-11,'#89fff0',11)
        }
      }
      if(o.hp&&o.hp<o.max){
        const width=o.native?.lair||o.profile||o.boss||o.raider?.leader?42:o.elite||o.native?.veteran?28:19,xx=x-Math.floor(width/2),yy=y-image.height-5
        rect(xx-1,yy-1,width+2,4,'#29132d');rect(xx,yy,round(width*o.hp/o.max),2,'#ff465b')
      }
      if(o.service||o.merchant||o.kind==='letter'||(o.kind==='angel'&&!game.p.letter)||(o.kind==='villager'&&z.type==='village'&&!o.resident&&!game.p.job?.done)){
        this.text(o.merchant?'$':'!',x,y-image.height-6+Math.sin(t*3)*2,'#ffdf67',15)
      }
    }
    if(!roomView)for(const [a,b,c] of this.motes){
      if(a>q*.34)continue
      const x=(a*w+t*(2+c*6)+Math.sin(3*t*c)*2)%w,y=(b*h+h-(t*(3+c*4))%h)%h
      if(c>.6){
        const glow= Math.sin(t*2+a*66)>.84
        rect(x,y,glow?3:1,1,glow?'#ffe89c':'#fff3ba99')
        if(glow)rect(x+1,y-1,1,3,'#fff8cd')
      }else rect(x,y,c>.4?2:1,1,['#ffa2aabb','#ff8534','#fff4d8','#e567f4','#58d1f6'][skyR])
    }
    if(pilots.length){
      if(courier)pilots.push({x:courier.x,y:courier.y,
        head:courier.y-(skull?55:33)-(courier.riderLift||0)})
      this.playerLabels=paintPlayerLabels(g,pilots,36,this.signs)
    }
    this.signs=null
    for(const o of game.fx){
      const x=o.x+ox,y=o.y+oy,f=1-o.life/o.ttl
      if(o.sigil!=null){
        g.globalAlpha=1-f**3
        relicBurst(rect,glow,o,x,y,f)
        g.globalAlpha=1
      }else if(o.defeat){
        const sprite=o.profile?guardianSprite(o.profile,1,o.dir):o.native?frontierSprite(o.native,1,o.dir):art(o.defeat,o.v,1,o.dir,s.r)
        paintDefeat(g,sprite,o,x,y,f)
      }else if(o.guardShot){
        projectile(rect,glow,{...o,shot:o.guardShot},x,y-10,t,q)
      }else if(o.shot){
        projectile(rect,glow,o,x,y-10,t,q)
      }else if(o.bolt){
        hostileBolt(rect,glow,o,x,y,t,q)
      }else if(o.deflect){
        g.globalAlpha=1-f*f
        deflectFX(rect,glow,o,x,y,f,q)
        g.globalAlpha=1
      }else if(o.chips){
        harvestFX(g,x,y,o,f,q)
      }else if(o.dust){
        g.globalAlpha=1-f*f
        for(let i=0;i<8;i++){
          const dx=Math.cos(i*2.4)*f*(11+i*2),dy=Math.sin(i*2.4)*f*9
          rect(x+dx,y+dy,i%3+1,2,i%2?'#f8bc73':'#ffedb9')
        }
        g.globalAlpha=1
      }else if(o.incoming||o.nova&&o.weapon){
        g.globalAlpha=1-f*f
        if(o.art?.school&&q>1)glow(x,y,(o.special?31:21)+o.art.rank,o.color+'85')
        impactFX(rect,o,x,y,f,q,cx,cy)
        g.globalAlpha=1
      }else if(o.nova){
        g.globalAlpha=1-f
        shockFX(rect,o,x,y,f,q)
        g.globalAlpha=1
      }else if(o.text){
        if(!conversing&&!o.damage)this.text(o.text,x,y-f*19,o.color,12)
      }
      else if(o.zones)paintWarning(g,o.zones,ox,oy,f,o.hot)
      else if(o.fromX!==undefined){
        g.globalAlpha=1-f*f
        bladeFX(rect,o,x,y-8,ox+o.fromX,oy+o.fromY-12,f,q)
        g.globalAlpha=1
      }
    }
    if(!conversing)for(const label of damageLabels(game.fx,list,z,ox,oy)){
      g.globalAlpha=label.alpha
      this.text(label.text,label.x,label.y,label.color,label.size)
      g.globalAlpha=1
    }
    if(skull){
      if(courier)g.drawImage(this.skullIcon??=icon('skull'),courier.x-11,courier.y-55-(courier.riderLift||0))
      if(!this.skullBadge){
        this.skullBadge=document.createElement('span')
        this.skullBadge.id='skullBadge'
        document.querySelector('#region')?.append(this.skullBadge)
      }
      const notice=markLabel(game)
      if(this.skullBadge.textContent!==notice)this.skullBadge.textContent=notice
      this.skullBadge.hidden=false
    }else if(this.skullBadge)this.skullBadge.hidden=true
    const target=game.target()
    if(target&&!z.shop){
      const dx=target.x-s.x,dy=target.y-s.y
      const a=Math.atan2(dy,dx)
      const d=Math.min(Math.abs((w/2-18)/Math.cos(a)),Math.abs((h*.45-18)/Math.sin(a)))
      if(Math.hypot(dx,dy)>d){
        const x=round(w/2+Math.cos(a)*(d+Math.sin(t*3)*2)), y=round(h*.53+Math.sin(a)*(d+Math.sin(t*3)*2))
        g.save();g.translate(x,y);g.rotate(a)
        g.beginPath();g.moveTo(6,0);g.lineTo(-4,-6);g.lineTo(-2,0);g.lineTo(-4,6);g.closePath()
        g.lineWidth=3;g.strokeStyle='#271930';g.stroke();g.fillStyle=target.pin?'#7df4e7':'#ffda55';g.fill();g.restore()
      }else if(target.kind&&Math.hypot(dx,dy)>36){
        const yy=target.y+oy-(target.kind==='ship'?84:target.kind==='dungeon'?83:target.kind==='letter'?41:57)
        this.text('▼',target.x+ox,yy+Math.sin(t*3)*2,target.pin?'#7df4e7':'#ffdd61',10)
      }
    }
  }
  text(label,x,y,color,size){
    const g=this.g
    g.textAlign='center';g.textBaseline='middle'
    g.font=size+'px Jersey, monospace';g.lineWidth=2;g.strokeStyle='#22162e'
    if(this.signs){
      const half=g.measureText(label).width/2
      this.signs.push({left:x-half,right:x+half,top:y-size/2,bottom:y+size/2})
    }
    g.strokeText(label,round(x),round(y));g.fillStyle=color;g.fillText(label,round(x),round(y))
  }
}

import {gameKey} from './game-keys.js'
import {W,H,distance,hash} from './world.js'
import {icon} from './art/icons.js'
import {footprint} from './art/footprints.js'
import {scenery} from './art/scenery.js'
import {townscape} from './art/townscape.js'
import {ingredientPlan,raw} from './harvests.js'
import {cargoArt} from './cargo.js'
import {campLock,plotLock} from './charters.js'
import {
  catalog,layout,campBoxes,campArt,campType,supplyNames,buildIssue,siteIssue,placeCamp,
  campRefund,packCamp,packCampIssue,moveCamp,moveCampIssue,obstacles,clearable,clearingIssue,clearObstacle
} from './build.js'
import {
  townPlans,estateReady,estateCost,estateSiteIssue,estateIssue,buildEstate,moveEstate,removeEstate,removalIssue,estateRefund
} from './homestead.js'

const camps={camp:'Quick camp',fire:'Fire',tent:'Tent',chest:'Chest',rack:'Rack',bench:'Bench',snare:'Snare'}
const village=['house','well','market','garden','bank','forge','bakery','inn','chapel','library','guild']
const names={...supplyNames,coin:'Crowns'}
const clamp=(n,limit)=>Math.max(-limit,Math.min(limit,n))
const kindOf=o=>o?.fortified?'wall':o?.kind
const planName=(m,kind)=>kind==='wall'?'City walls':(m.village?townPlans:catalog)[kind]?.name
const editing=m=>m.tool==='pack'||m.tool==='move'
const typeOf=m=>editing(m)?(m.village?kindOf(m.target):campType(m.target)):m.type
const buildings=new Map()
function building(kind,r,v=0){
  const key=kind+'/'+r+'/'+v
  if(!buildings.has(key))buildings.set(key,['house','market'].includes(kind)?scenery(kind,v,r):townscape(kind,r,v))
  return buildings.get(key)
}
function box(m,o){
  if(m.tool==='clear'||o.fortified)return footprint(o)
  if(!m.village)return campBoxes[campType(o)]
  const image=building(o.kind,m.game.s.r,o.v)
  return [Math.ceil(image.width/2),image.height]
}
function targets(m){
  const {s,zone:z}=m.game
  return z.objects.filter(o=>{
    if(o.gone)return false
    if(m.tool==='clear')return clearable(z,o)&&distance(o,s)<=128
    if(!m.village)return campType(o)&&distance(o,s)<=128
    return o.estate&&(Object.hasOwn(townPlans,o.kind)||m.tool==='pack'&&o.fortified)
  }).sort((a,b)=>distance(a,s)-distance(b,s))
}
function atPoint(m,x,y){
  return targets(m).filter(o=>{
    const [w,h]=box(m,o)
    return Math.abs(x-o.x)<=w+4&&y>=o.y-h-4&&y<=o.y+6
  }).sort((a,b)=>b.y-a.y)[0]
}
// Move the camera, never the character. The toolbar covers more of the
// ground on phones, so centre a suggested lot between the two bars.
function reveal(m){
  const {w,h}=m.view,focus=m.game.buildCamera||m.game.s
  const height=m.village&&m.tool!=='clear'&&typeOf(m)&&typeOf(m)!=='wall'?building(typeOf(m),m.game.s.r).height:24
  const centre=m.y-height/2+h*.1
  if(Math.abs(m.x-focus.x)>w*.38||m.y-focus.y< -h*.31||m.y-focus.y>h*.16){
    m.game.buildCamera={x:clamp(m.x,W/2),y:clamp(centre,H/2)}
  }
}
function selectTarget(m,o){
  m.confirmed=null
  m.sites=null
  m.target=o
  m.message=''
  m.flip=!!o?.camp?.flip
  if(o){
    Object.assign(m,{x:o.x,y:o.y})
    reveal(m)
  }
}
function uniqueTargets(m){
  const all=targets(m)
  // All perimeter pieces represent a single wall upgrade.
  const wall=all.find(o=>o.fortified)
  const list=all.filter(o=>!o.fortified||o===wall)
  // Cliffs and water can block every fence segment. Keep the upgrade
  // selectable even when the perimeter has no visible sections.
  if(!wall&&m.tool==='pack'&&m.village&&m.game.s.realms[m.game.s.r].d.wall){
    const house=all.find(o=>o.kind==='house')
    if(house)list.push({kind:'fence',fortified:true,id:'wall',x:house.x,y:house.y+26})
  }
  return list
}
function cycle(m,step=1){
  const list=uniqueTargets(m)
  const i=m.target?.fortified?list.findIndex(o=>o.fortified):list.indexOf(m.target)
  selectTarget(m,list[(i+step+list.length)%list.length])
}

const offsets=[]
for(let dx=-128;dx<=128;dx+=8)for(let dy=-128;dy<=128;dy+=8){
  const d=Math.hypot(dx,dy)
  if(d>=24&&d<=128)offsets.push({dx,dy,score:d+Math.abs(dy)*.4+Math.max(0,Math.abs(dy)-48)*3})
}
offsets.sort((a,b)=>a.score-b.score)
const plots=[]
for(let y=60-H/2;y<=H/2-55;y+=8)for(let x=60-W/2;x<=W/2-58;x+=8)plots.push({x,y})

function locationIssue(m,x,y,flip=m.flip,search=false){
  const {game,target,tool}=m,type=typeOf(m)
  if(!type)return 'Choose a structure first'
  if(m.village)return (search?estateSiteIssue:estateIssue)(game,type,x,y,tool==='move')
  if(tool==='move')return moveCampIssue(game,target,x,y,flip)
  return (search?siteIssue:buildIssue)(game,type,x,y,flip)
}
// Search is only a preview. Every committed operation validates the exact
// highlighted lot again and must never fall back to a different location.
function findSpot(m,next=false){
  if(m.tool==='clear'||m.tool==='pack')return cycle(m)
  const {game,village}=m,type=typeOf(m),s=game.s
  m.message=''
  m.confirmed=null
  m.aimed=true
  if(!type||village&&estateReady(game,type,m.tool==='move')||!village&&m.tool==='build'&&campLock(s,type))return
  if(!m.sites){
    const centre=m.target||game.buildCamera||s
    m.sites=village?[...plots].sort((a,b)=>distance(a,centre)-distance(b,centre)):
      offsets.map(p=>({x:Math.round(s.x)+p.dx,y:Math.round(s.y)+p.dy}))
    m.spot=-1
  }
  const sites=m.sites,start=next?m.spot+1:0
  let fallback
  for(let n=0;n<sites.length;n++){
    const spot=(start+n)%sites.length,{x,y}=sites[spot]
    for(const flip of type==='camp'?[m.flip,!m.flip]:[m.flip]){
      if(locationIssue(m,x,y,flip,true))continue
      const point={x,y,spot,flip}
      if(next&&distance(m,point)<(village?55:24)){fallback??=point;continue}
      Object.assign(m,point)
      return reveal(m)
    }
  }
  if(fallback){Object.assign(m,fallback);reveal(m)}
  else m.message=village?'No open plot · Clear obstacles or move a building':'No open spot nearby · Try another area'
}

let current
const el=(tag,cls,text='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
}
function control(label,onclick,cls=''){
  const b=el('button',cls,label)
  b.type='button';b.onclick=onclick
  return b
}
export function endBuild(){
  if(!current)return
  const {game,root,abort}=current
  abort.abort()
  root.remove()
  delete game.building
  delete game.buildCamera
  current=null
  game.emit('freeze')
}

function showPlans(m){
  const {palette}=m.ui
  palette.replaceChildren()
  const group=m.village?village.slice(m.page*6,m.page*6+6):Object.keys(camps)
  for(const type of group){
    const number=m.village?group.indexOf(type)+1:Object.keys(catalog).indexOf(type)+1
    const plan=(m.village?townPlans:catalog)[type]
    const b=control('',()=>choose(m,type),'campPlan')
    b.dataset.hint=plan.name+' ('+number+') · '+plan.help
    b.setAttribute('aria-label',plan.name)
    b.dataset.plan=type
    b.dataset.key=number
    const art=el('span','campMini')
    const images=m.village?[building(type,m.game.s.r)]:layout(type,0,0,false).map(part=>
      campArt({camp:{type:part.type,armed:type==='snare',ready:type==='rack'}},1))
    for(const mini of images){
      const picture=mini.cloneNode()
      picture.getContext('2d').drawImage(mini,0,0)
      art.append(picture)
    }
    b.append(art,el('span','campLabel',m.village?type==='bank'?'Bank':plan.name:camps[type]),el('small','',number))
    palette.append(b)
  }
  if(m.village){
    const more=control(m.page?'‹ 1/2':'2/2 ›',()=>{m.page=1-m.page;showPlans(m)},'campPlan morePlans')
    more.title=m.page?'Previous plans':'More plans'
    palette.append(more)
  }
  m.last=null
}
function choose(m,type){
  const existing=m.village&&m.game.zone.objects.find(o=>o.estate&&o.kind===type)
  if(existing)return setTool(m,'move',existing)
  const cleared=m.tool==='clear'&&m.message
  Object.assign(m,{type,tool:'build',target:null,sites:null,confirmed:null,message:'',last:null})
  m.aimed=!m.village||!!cleared
  if(!cleared&&!m.village&&locationIssue(m,m.x,m.y,m.flip,true))findSpot(m)
  m.game.sound('ui')
}
function switchMode(m,villageMode,kind){
  const {game}=m
  delete game.buildCamera
  const type=villageMode?kind||village.find(k=>!estateReady(game,k))||'house':'fire'
  Object.assign(m,{village:villageMode,tool:'build',page:village.indexOf(type)>=6?1:0,flip:false,
    x:Math.round(game.s.x)+40,y:Math.round(game.s.y),type})
  m.root.classList.toggle('villageMode',villageMode)
  showPlans(m)
  choose(m,type)
}
function cancelTool(m){
  m.tool='build'
  m.aimed=!m.village
  m.target=null
  m.sites=null
  m.last=m.confirmed=null
  m.message=''
}
function setTool(m,tool,o){
  if(m.tool===tool&&!o)return cancelTool(m)
  m.tool=tool
  m.aimed=true
  m.sites=null
  m.last=null
  if(tool==='clear')delete m.game.buildCamera
  selectTarget(m,o||targets(m)[0])
  m.game.sound('ui')
}
function apply(m){
  const {tool,target,game,x,y,flip,village,name}=m,type=typeOf(m)
  if(!m.confirmed||m.confirmed!==signature(m))return
  m.confirmed=null
  let error
  if(tool==='clear')error=clearObstacle(game,target)
  else if(tool==='move')error=village?moveEstate(game,type,x,y):moveCamp(game,target,x,y,flip)
  else if(tool==='pack')error=village?removeEstate(game,type):packCamp(game,target)
  else error=village?buildEstate(game,type,{x,y,name}):placeCamp(game,type,x,y,flip)
  if(error){m.message=error;return}
  if(tool==='build'&&type==='camp')return endBuild()
  if(tool==='build')m.aimed=false
  m.ui.place.disabled=true
  m.last=null
  m.sites=null
  if(tool==='clear'){
    selectTarget(m,null)
    m.message='Cleared · Choose another target or a building plan'
  }else{
    if(tool==='build'&&type==='house')m.name=''
    m.target=null
    m.message=planName(m,type)+(tool==='build'?' built':tool==='move'?' moved':' removed')+' · Choose another '+(tool==='build'?'plan':'target')
  }
}
function signature(m){
  return [m.tool,m.village,typeOf(m),m.x,m.y,m.flip,m.target?.id,m.target?.kind].join('/')
}
export function startBuild(game,view,{village:villageMode=false,kind,name,walls}={}){
  endBuild()
  if(game.s.inside||game.fallen||game.victory)return game.emit('toast','Find open ground outdoors')
  game.emit('freeze')
  if(!document.getElementById('camp-style')){
    const link=el('link','')
    link.id='camp-style';link.rel='stylesheet';link.href='./build.css'
    document.head.append(link)
  }
  const root=el('section','buildMode'),abort=new AbortController()
  const m={game,view,root,abort,name}
  current=m
  game.building=true
  root.setAttribute('aria-label','Build mode')
  const header=el('div','campHeader'),bar=el('div','campPlans frame')
  const tray=el('div','campTray'),title=el('span','campTitle'),cost=el('span','campCost')
  const turn=()=>{m.flip=!m.flip;m.message='';m.confirmed=null}
  const camp=control('Camp',()=>switchMode(m,false)),town=control('Settlement',()=>switchMode(m,true))
  const rotate=control('Turn',turn)
  const manage=control('Manage',()=>{endBuild();game.emit('panel','estate')})
  manage.title='Buy land, name your settlement and manage residents'
  const move=control('Move',()=>setTool(m,'move')),remove=control('Dismantle',()=>setTool(m,'pack'))
  const clear=control('Clear land',()=>setTool(m,'clear'),'campClear')
  clear.title='Remove stumps, rocks, ore and logs for crowns (C)'
  const find=control('Find spot',()=>findSpot(m,true),'campFind')
  const place=control('Place',()=>apply(m),'campPlace')
  place.disabled=true
  const exit=control('Done',endBuild,'campDone'),close=el('span','','×')
  close.setAttribute('aria-hidden','true')
  exit.prepend(close)
  exit.title='Exit build mode (Esc or Z)'
  const status=el('div','campStatus')
  status.setAttribute('role','status')
  const modes=el('div','campActions'),materials=el('div','campMaterials frame'),actions=el('div','campActions')
  const palette=el('div','campPalette'),selector=el('div','campSelection'),tools=el('div','campTools')
  const previous=control('‹',()=>cycle(m,-1)),next=control('Next target',()=>cycle(m))
  previous.setAttribute('aria-label','Previous target')
  selector.append(previous,next,control('Cancel',()=>cancelTool(m)))
  m.ui={title,cost,camp,town,palette,selector,rotate,manage,move,remove,clear,place,status,find}
  modes.append(camp,town)
  materials.append(icon('hammer'),title,cost)
  actions.append(rotate,manage,exit)
  header.append(modes,materials,actions)
  tools.append(move,remove,find,clear)
  bar.append(palette,selector,tools,place)
  tray.append(status,bar)
  root.append(header,tray)
  document.getElementById('world').append(root)
  root.tabIndex=-1
  root.focus({preventScroll:true})
  switchMode(m,villageMode,kind)
  if(walls){
    setTool(m,'pack')
    selectTarget(m,uniqueTargets(m).find(o=>o.fortified))
  }
  function point(e){
    const b=root.getBoundingClientRect()
    const spun=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    const px=spun?(e.clientY-b.top)/b.height:(e.clientX-b.left)/b.width
    const py=spun?(b.right-e.clientX)/b.width:(e.clientY-b.top)/b.height
    return {x:Math.round(px*view.w),y:Math.round(py*view.h)}
  }
  function aim(x,y){
    m.x=x;m.y=y;m.confirmed=null;m.message='';m.aimed=true
    place.disabled=true
  }
  // Drag the village view to reach distant lots. A click only sets the
  // blueprint or picks a structure. Spending always needs confirmation.
  let drag
  root.onpointerdown=e=>{
    if(e.target!==root||!e.isPrimary)return
    if(e.button===2){if(!rotate.hidden&&!rotate.disabled)turn();return}
    if(e.button!==0)return
    const {x,y}=game.buildCamera||game.s
    drag={start:point(e),x,y}
    root.setPointerCapture(e.pointerId)
  }
  root.onpointercancel=()=>{drag=null}
  root.onpointermove=e=>{
    if(!drag||!e.isPrimary||!m.village||m.tool==='clear')return
    const p=point(e)
    if(!drag.pan&&distance(p,drag.start)<5)return
    drag.pan=true
    m.confirmed=null
    game.buildCamera={x:clamp(drag.x+drag.start.x-p.x,W/2),y:clamp(drag.y+drag.start.y-p.y,H/2)}
  }
  root.onpointerup=e=>{
    if(!drag||!e.isPrimary)return
    const {pan}=drag
    drag=null
    if(pan)return
    const p=point(e),x=p.x-view.ox,y=p.y-view.oy
    if(m.tool!=='build'){
      const o=atPoint(m,x,y)
      if(o||m.tool!=='move'||!m.target){m.sites=null;selectTarget(m,o);return}
    }
    aim(x,y)
  }
  root.oncontextmenu=e=>e.preventDefault()
  const keys={a:[-1,0],arrowleft:[-1,0],d:[1,0],arrowright:[1,0],w:[0,-1],arrowup:[0,-1],s:[0,1],arrowdown:[0,1]}
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return
    const k=gameKey(e).toLowerCase()
    if(!k)return
    e.stopPropagation()
    if(k==='tab'||!e.repeat&&(k==='enter'||k===' ')&&e.target.matches('button:focus-visible')&&root.contains(e.target))return
    e.preventDefault()
    if(Object.hasOwn(keys,k)){
      const [x,y]=keys[k],step=e.shiftKey?1:6
      if(m.tool==='pack'||m.tool==='clear'){
        if(!e.repeat)cycle(m,x+y)
      }else{
        aim(m.x+x*step,m.y+y*step)
        reveal(m)
      }
    }else if(!e.repeat){
      if(['enter',' ','e'].includes(k))apply(m)
      else if(k==='escape'||k==='z')endBuild()
      else if(k==='r'&&!rotate.hidden&&!rotate.disabled)turn()
      else if(k==='f')findSpot(m,true)
      else if(k==='x')setTool(m,'pack')
      else if(k==='m')setTool(m,'move')
      else if(k==='c')setTool(m,'clear')
      else if(k==='v')switchMode(m,!m.village)
      else if(/^[1-7]$/.test(k))palette.querySelector('[data-key="'+k+'"]')?.click()
    }
  },{capture:true,signal:abort.signal})
}

function quote(m){
  const {game,tool,village,target,x,y}=m,type=typeOf(m)
  if(tool==='clear'){
    const spec=target&&obstacles[target.kind]
    return {issue:clearingIssue(game,target),label:spec?.name||'Clear land',button:spec?'Pay '+spec.price:'Pay',
      hint:spec&&'Remove '+spec.name.toLowerCase()+' for '+spec.price+' crowns? · Permanent · No loot'}
  }
  const packing=tool==='pack',moving=tool==='move'
  const button=packing?village?'Remove':'Pack up':moving?'Move here':'Place'
  if(!type)return {button,label:packing?'Dismantle':'Move',issue:village?'Select one of your buildings':'Select a nearby camp structure'}
  const label=planName(m,type)
  if(packing){
    const bill=village?estateRefund(game,type):campRefund(game,target)
    const issue=village?removalIssue(game,type):packCampIssue(game,target)
    const hint=type==='wall'?'Remove the entire perimeter?':type==='house'?'Remove house and waystone? Hires pause until you rebuild.':
      'Dismantle '+label+'? · Recover materials shown'
    return {issue,label,bill,button,hint}
  }
  let issue
  if(!m.aimed)issue=village?estateReady(game,type)||'Tap a site or use Find spot · Drag to pan':campLock(game.s,type)||'Tap a site or use Find spot'
  else issue=locationIssue(m,x,y)
  if(moving)return {issue,label,button,hint:'Move '+label+' here for free? · Confirm to finish'}
  const cost=village?estateCost(type):catalog[type].cost
  const hint=type==='camp'?'Tent + fire · Place to set your checkpoint and exit':village?
    'Tap to aim · Drag to pan · Place to build':'Tap to aim · Turn to flip · Place to build'
  return {issue,label,bill:ingredientPlan(game.s,cost),button,hint}
}
function updateToolbar(m,q){
  const {game,tool,village,ui}=m
  const {camp,town,palette,selector,title,cost,move,remove,clear,rotate,manage,place,find,status}=ui
  const packing=tool==='pack',clearing=tool==='clear'
  const {label,issue,bill,button,hint}=q
  const key=[tool,village,m.type,m.flip,m.aimed,issue,label,m.message,button,JSON.stringify(bill),game.s.bag.coin,
    ...Object.keys(bill||{}).map(k=>game.s.bag[k])].join()
  m.confirmed=issue?null:signature(m)
  place.disabled=!!issue
  if(m.last===key)return
  m.last=key
  m.root.classList.toggle('clearing',clearing)
  palette.hidden=editing(m)
  selector.hidden=!palette.hidden
  selector.children[1].hidden=packing
  selector.children[0].hidden=packing
  manage.hidden=!village
  rotate.hidden=village
  rotate.disabled=packing||clearing||!!m.target?.placed
  for(const [b,on] of [[camp,!village],[town,village],[rotate,!rotate.disabled&&m.flip],[remove,packing],[clear,clearing],[move,tool==='move']]){
    b.setAttribute('aria-pressed',String(on))
  }
  for(const b of palette.querySelectorAll('[data-plan]')){
    const kind=b.dataset.plan
    b.setAttribute('aria-pressed',String(kind===m.type&&tool==='build'))
    const built=village&&game.zone.objects.some(o=>o.estate&&o.kind===kind)
    const locked=!built&&(village?plotLock(game.s,kind):campLock(game.s,kind))
    b.title=locked||b.dataset.hint
    b.classList.toggle('isBuilt',!!built)
    b.querySelector('small').textContent=built?'✓':locked?'–':b.dataset.key
  }
  title.textContent=label
  cost.replaceChildren()
  cost.classList.toggle('compact',Object.keys(bill||{}).length>=3)
  if(clearing){
    const coins=el('span',m.target&&issue?'short':'')
    coins.append(icon('coin'),String(game.s.bag.coin),el('small','','crowns'))
    cost.append(coins)
  }else if(tool==='move')cost.append(el('span','','Free'))
  else for(const [k,n] of Object.entries(bill||{})){
    if(!n)continue
    const held=game.s.bag[k]||0,price=el('span',held<n&&!packing?'short':'')
    price.append(raw[k]?cargoArt(k,raw):icon(k),el('small','',names[k]),packing?'+'+n:held+'/'+n)
    price.title=names[k]
    cost.append(price)
  }
  find.textContent=packing||clearing?'Next target':'Find spot'
  find.title=find.textContent+' (F)'
  place.textContent=button
  status.style.color=m.message||!m.aimed?'#91ffcf':issue?'#ffa299':packing||clearing?'#ffdb8c':'#80ffd0'
  status.textContent=m.message||issue||hint
}
function brackets(g,x,y,w,h,color){
  for(const dx of [-1,1])for(const dy of [-1,1]){
    const u=x+dx*(w+1),v=dy>0?y+3:y-h-2
    g.fillStyle='#27172f'
    g.fillRect(u-1,v-1,-dx*7,3);g.fillRect(u-1,v-1,3,-dy*7)
    g.fillStyle=color
    g.fillRect(u,v,-dx*6,2);g.fillRect(u,v,2,-dy*6)
  }
}
function markTargets(m,{g,ox,oy}){
  for(const item of targets(m)){
    const [w,h]=box(m,item),x=Math.round(item.x+ox),y=Math.round(item.y+oy)
    if(item===m.target||item.fortified&&m.target?.fortified){
      const color=m.tool==='move'?'#94deff':'#ffdf82'
      brackets(g,x,y,w,h,color)
      const top=y-h-9+Math.round(Math.sin(m.game.time*5))
      for(let n=0;n<4;n++){
        g.fillStyle='#311e36';g.fillRect(x-4+n,top+n,9-n*2,3)
        g.fillStyle=color;g.fillRect(x-3+n,top+n,7-n*2,1)
      }
    }else{
      g.fillStyle='#27172f';g.fillRect(x-2,y-h-3,5,5)
      g.fillStyle='#ffcf6f';g.fillRect(x-1,y-h-2,3,3)
    }
  }
}
function blueprint(m,{g,ox,oy},issue){
  const {game,x,y,flip}=m,type=typeOf(m),time=game.time
  const color=issue?'#ff8b89':'#80ffd0'
  const parts=m.village?[{type,x,y}]:layout(type,x,y,flip)
  for(const p of parts){
    const u=p.x+ox,v=p.y+oy
    const image=m.village?building(p.type,game.s.r,hash(game.zone.seed,p.x,p.y)%3):
      campArt({camp:{...m.target?.camp,type:p.type,flip}},Math.floor(time*5)%4,time)
    const w=m.village?Math.ceil(image.width/2):catalog[p.type].size+3
    g.fillStyle=issue?'#ff485a55':'#75ffe377'
    g.beginPath();g.ellipse(u,v,w,8,0,0,2*Math.PI);g.fill()
    g.strokeStyle=color;g.lineWidth=1.5;g.stroke()
    g.globalAlpha=issue ? .48 : .77
    g.drawImage(image,u-Math.floor(image.width/2),v-image.height)
    g.globalAlpha=1
    brackets(g,u,v,w,m.village?image.height:campBoxes[p.type][1],color)
  }
}
export function drawBuild(game,view){
  const m=current
  if(!m||m.game!==game)return
  if(game.s.inside||game.fallen||game.victory||!m.root.isConnected)return endBuild()
  const q=quote(m),{g,ox,oy}=view
  if(m.village&&!q.issue&&(m.x+ox<0||m.x+ox>view.w||m.y+oy<0||m.y+oy>view.h))q.issue='Drag back to see your target or choose a new site'
  updateToolbar(m,q)
  g.save()
  if(m.village&&m.tool!=='clear'){
    g.fillStyle='#160f2a6e'
    g.beginPath();g.rect(0,0,view.w,view.h);g.rect(ox-W/2,oy-H/2,W,H);g.fill('evenodd')
    g.strokeStyle='#ffdc8a99';g.setLineDash([4,4]);g.strokeRect(ox-W/2,oy-H/2,W,H);g.setLineDash([])
  }
  if(m.tool!=='build')markTargets(m,view)
  const relocating=m.tool==='move'&&m.target&&(m.x!==m.target.x||m.y!==m.target.y||m.flip!==!!m.target.camp?.flip)
  if(m.tool==='build'&&m.aimed||relocating)blueprint(m,view,q.issue)
  g.restore()
}

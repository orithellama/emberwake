import {guildAction} from './guild.js'
import {fishGuide as guide,shoals,fishingGround} from './fish-species.js'
import {fishSprite} from './art/fish.js'
import { icon } from './art/icons.js'
import { worlds } from './lore.js'
import { distance, hash, random, W, H } from './world.js'
import { surfaceAt, walkable } from './art/terrain.js'
import { waterKind } from './art/continents.js'
import { afloat } from './ocean.js'
import { nourish } from './adventure.js'
import { fitsPack, packFull } from './pack.js'
import { available as inPack, costPlan, ingredientPlan, raw } from './harvests.js'
import { afford, transfer } from './professions.js'
import { skillLevel, skillProgress } from './progression.js'

const rarity = ['Common', 'Uncommon', 'Rare', 'Legendary']
const value = [1, 2, 4, 9]
const dishes = [
  ['Grilled fillet', 18], ['Crisp skewers', 24], ['Salt roast', 30], ['Feast platter', 40], ['Glow stew', 48],
]
export function eatMeal(game,id){
  const {s}=game
  if(!s.fishing.meals[id]||!dishes[id]||(s.hp>=game.max&&s.adventure.hunger<1))return false
  s.fishing.meals[id]--
  nourish(game,35+id*10)
  if(s.hp<game.max)game.heal(Math.min(dishes[id][1],game.max-s.hp))
  game.emit('save')
  return true
}
// Surplus catches can supply longer journeys or lure the next shoal.
export const fishByproduct=id=>[(id+Math.floor(id/4))%2?'rations':'bait',1+Math.floor(id%4/2)]
const hasFire = game => game.zone.objects.some(o => o.kind === 'fire' && !o.gone && distance(o, game.s) < 35)
const total = list => list.reduce((sum, n) => sum + n, 0)
const tabs = new WeakMap()
const journalPages=new WeakMap()
const capacity=f=>3-f.lost
const available=f=>f.lines.length<capacity(f)
const replacementCost={wood:2,ore:1},springCost={wood:3,ore:1},stewCost={shroom:1,flower:1}
function ingredients(game,cost,counts=false){
  return Object.entries(ingredientPlan(game.s,cost)).map(([id,n])=>
    counts?game.itemName(id)+' '+game.s.bag[id]+'/'+n:n+' '+game.itemName(id)).join(' · ')
}

export function initFishing(s) {
  const saved = s.fishing || {}
  const count = v => Number.isSafeInteger(v) && v > 0 ? Math.min(v, 1e9) : 0
  const counts = (records, list) => list.map((_, i) => count(records?.[i]))
  const held = counts(saved.held, guide)
  s.fishing = {
    casts: count(saved.casts), rod: saved.rod === true,
    xp: count(saved.xp), cooking: count(saved.cooking),
    held, caught: held.map((qty, i) => Math.max(qty, count(saved.caught?.[i]))),
    best: counts(saved.best, guide), meals: counts(saved.meals, dishes),
  }
  const f=s.fishing
  f.lost=Math.min(3,count(saved.lost))
  f.bait=typeof saved.bait==='string'&&Object.hasOwn(baits,saved.bait)?saved.bait:'bare'
  f.lines=[]
  // Old profiles stored up to three rods per planet. Keep each genuine
  // deployment until retrieved. Only three rods can be recast from now on.
  const stores=[[saved,s.frontier],[s.campaign,null]]
  for(const [i,data] of Object.entries(s.surfaces||{}))stores.push([data,Number(i)])
  for(const [data,planet] of stores){
    if(!Array.isArray(data?.lines))continue
    const lines=data.lines
    if(data!==saved){delete data.lines;delete data.track}
    const max=data===saved&&saved.globalRods===true?48:3
    for(const l of lines.slice(0,max)){
      if(!l||!Number.isInteger(l.n)||l.n<1||l.n>max||f.lines.some(o=>o.cast===l.cast)||
        !Number.isInteger(l.r)||l.r<0||l.r>3||![l.i,l.j].every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=1e7)||
        !Number.isSafeInteger(l.cast)||l.cast<1||l.cast>f.casts||typeof l.bait!=='string'||!Object.hasOwn(baits,l.bait)||
        typeof l.inside!=='string'||!/^(|cave|dungeon|deep[1-5])$/.test(l.inside)||
        ![l.x,l.y,l.tx,l.ty,l.remaining,l.duration,l.rank].every(Number.isFinite)||
        Math.max(Math.abs(l.x),Math.abs(l.tx))>W/2||Math.max(Math.abs(l.y),Math.abs(l.ty))>H/2||
        Math.hypot(l.x-l.tx,l.y-l.ty)>68||l.duration<10||l.duration>120||l.remaining<0||l.remaining>l.duration)continue
      const {r,i,j,x,y,tx,ty,inside,cast,bait,duration,remaining}=l
      let n=l.n
      if(f.lines.some(o=>o.n===n)){
        if(data===saved)continue
        n=1
        while(f.lines.some(o=>o.n===n))n++
      }
      if(n>48)continue
      const world=Number.isInteger(planet)?shoals.findIndex(o=>o.key==='planet'+planet):-1
      const ground=Number.isInteger(l.ground)&&shoals[l.ground]?l.ground:world>=0?world:r
      const name=l.planet??data.planetName??(data===saved?s.planetName:'')
      const origin=typeof name==='string'&&name?{planet:name.slice(0,60)}:{}
      if(bait==='shroom'&&typeof l.baitId==='string'&&raw[l.baitId]?.base==='shroom')origin.baitId=l.baitId
      f.lines.push({n,r,i,j,x,y,tx,ty,inside,cast,bait,duration,remaining,ground,...origin,rank:Math.min(99,Math.max(1,Math.floor(l.rank))),rod:l.rod===true})
    }
  }
  f.globalRods=true
  f.track=f.lines.some(l=>l.n===saved.track)?saved.track:null
  return f
}

export function openFishing(game, tab) {
  tabs.set(game, tab)
  game.emit('panel', 'fish')
}

// A choice can settle only once, including a double tap on a recipe.
function choices(options) {
  let used = false
  return options.map(([name, select]) => [name, () => {
    if (used) return
    used = true
    select()
  }])
}

// A line stores its own origin, bait and skill snapshot. Once it bites it
// holds one catch indefinitely. Only a pickup at the rod awards loot and XP.
const baits={
  bare:{name:'Plain hook',boost:0,pace:1},
  shroom:{name:'Glowshroom',boost:.035,pace:.9},
  bait:{name:'Trail bait',boost:.07,pace:.8}
}
const stock=(s,key)=>key==='bare'?Infinity:key==='shroom'?inPack(s,'shroom'):s.workshop.bait
const worldKey=l=>shoals[l.ground]?.key?.startsWith('planet')?shoals[l.ground].key:'campaign'
export const rodWorld=l=>worldKey(l)==='campaign'?'realm'+l.r:worldKey(l)
const worldName=l=>worldKey(l)==='campaign'?worlds[l.r].name:l.planet||shoals[l.ground].label
const sameWorld=(s,l)=>worldKey(l)===(Number.isInteger(s.frontier)?'planet'+s.frontier:'campaign')
export const localLine=(s,l)=>sameWorld(s,l)&&s.r===l.r&&s.inside===l.inside&&(!s.inside||s.i===l.i&&s.j===l.j)
function location(s,l){
  return {x:l.x+(l.i-s.i)*W,y:l.y+(l.j-s.j)*H,tx:l.tx+(l.i-s.i)*W,ty:l.ty+(l.j-s.j)*H}
}
const lineDistance=(p,point)=>Math.min(distance(p,point),Math.hypot(p.tx-point.x,p.ty-point.y))
const withinReach=(s,l)=>localLine(s,l)&&lineDistance(location(s,l),s)<=24
const atWater=(z,x,y)=>x>=-W/2&&x<W/2&&y>=-H/2&&y<H/2&&surfaceAt(x,y,z.seed,z.r,z.inside,z.type==='harbor',z)==='water'
const shoreCache=new WeakMap()
function shoreline(game){
  const z=game.zone,x=Math.floor(game.s.x),y=Math.floor(game.s.y)
  const old=shoreCache.get(game)
  if(old&&old.z===z&&old.x===x&&old.y===y)return old.near
  let near=null
  for(const [a,b] of [[0,0],[11,0],[-11,0],[0,11],[0,-11],[8,8],[8,-8],[-8,8],[-8,-8]]){
    if(atWater(z,x+a,y+b)){near={x:x+a,y:y+b};break}
  }
  shoreCache.set(game,{x,y,z,near})
  return near
}
export function nearestLine(game,point){
  const s=game.s
  let best,score=Infinity
  for(const l of s.fishing.lines){
    if(!withinReach(s,l))continue
    const d=lineDistance(location(s,l),point||s)
    // E collects a bite first. Explicit taps always choose the pointed line.
    if(point&&d>7)continue
    const rank=d+(!point&&l.remaining?25:0)
    if(rank<score){best=l;score=rank}
  }
  return best
}
const wait=l=>Math.ceil(l.remaining)+'s'
// Quick repeated presses cast up to three lines. Moving or returning to a
// saved rod always switches back to retrieval, even on the same shoreline.
function quickCast(game){
  const {s,angling:a}=game
  return available(s.fishing)&&a&&!a.reel&&a.key===game.zone.key&&
    game.time-a.start<1.4&&distance(s,a)<3&&
    s.fishing.lines.some(l=>l.cast===a.cast&&l.duration-l.remaining<1.4)
}
const castLabel=f=>f.lines.length?'Cast another · '+f.lines.length+'/'+capacity(f)+' out':'Cast a line'
export function fishPrompt(game){
  const nearest=nearestLine(game),f=game.s.fishing
  if(nearest&&!nearest.remaining)return 'Collect catch · '+nearest.n
  if(nearest&&(!quickCast(game)||!shoreline(game)))return 'Reel in · Line '+nearest.n+' · '+wait(nearest)
  if(!shoreline(game))return ''
  return available(f)?castLabel(f):!capacity(f)?'Craft a replacement rod':'Manage lines · '+f.lines.length+'/'+capacity(f)+' out'
}

function castPoint(game,point){
  const {s,zone:z}=game
  if(point){
    if(!Number.isFinite(point.x)||!Number.isFinite(point.y)||distance(s,point)>50||!atWater(z,point.x,point.y))return null
    return {x:Math.floor(point.x),y:Math.floor(point.y)}
  }
  const bank=shoreline(game)
  if(!bank)return null
  const lines=s.fishing.lines.filter(l=>localLine(s,l)).map(l=>location(s,l))
  let best=-Infinity,spot=bank
  const dir=Math.atan2(game.face[1],game.face[0])
  for(const r of [32,24,16,10])for(let n=0;n<16;n++){
    const a=dir+n*Math.PI/8,x=Math.round(s.x+Math.cos(a)*r),y=Math.round(s.y+Math.sin(a)*r)
    if(!atWater(z,x,y))continue
    const spread=Math.min(21,...lines.map(l=>Math.hypot(l.tx-x,l.ty-y)))
    const score=Math.cos(a-dir)*11+spread+r*.26
    if(score>best){best=score;spot={x,y}}
  }
  return spot
}

export function fish(game,point){
  const near=nearestLine(game,point)
  if(near&&(point||!near.remaining||!quickCast(game)||!shoreline(game)))return useLine(game,near)
  return castLine(game,point)
}

function castLine(game,point){
  const s=game.s,f=s.fishing
  if(!available(f)){
    openFishing(game,'Lines')
    return false
  }
  if(!afloat(game)&&!walkable(s.x,s.y,game.zone.seed,s.inside,game.zone)){
    game.emit('toast','Find a bank or bridge to set your pole.')
    return false
  }
  const spot=castPoint(game,point)
  if(!spot){
    game.emit('toast','Stand on the shore or tap nearby water.')
    return false
  }
  const bait=stock(s,f.bait)>0?f.bait:'bare'
  const baitId=bait==='shroom'?Object.keys(costPlan(s,{shroom:1}))[0]:null
  if(baitId)game.gain(baitId,-1)
  if(bait==='bait')s.workshop.bait--
  if(!stock(s,f.bait))f.bait='bare'
  const cast=++f.casts,n=[1,2,3].find(v=>!f.lines.some(l=>l.n===v))
  const {r,i,j,inside}=s
  const dx=spot.x-s.x,dy=spot.y-s.y
  const offset=[0,-10,11,0][n]
  let x=Math.max(-W/2,Math.min(W/2-1,Math.round(s.x+offset)))
  let y=Math.max(-H/2,Math.min(H/2-1,Math.round(s.y+(n===3?8:3))))
  // Keep the pole accessible even when the float lands in the channel.
  if(!walkable(x,y,game.zone.seed,inside,game.zone)){
    x=Math.floor(s.x)
    y=Math.floor(s.y)
  }
  const duration=Math.round((34+hash(s.seed,r,i,j,cast,183)%44)*baits[bait].pace*(f.rod?.8:1))
  const rank=skillLevel(f.xp)
  const l={n,r,i,j,x,y,tx:spot.x,ty:spot.y,inside,cast,bait,duration,remaining:duration,ground:fishingGround(s,game.zone),rank,rod:f.rod}
  if(raw[baitId])l.baitId=baitId
  if(Number.isInteger(s.frontier)&&s.planetName)l.planet=s.planetName
  f.lines.push(l)
  game.angling={start:game.time,key:game.zone.key,ttl:.55,reel:false,cast,x:s.x,y:s.y}
  if(dx||dy){
    const d=Math.hypot(dx,dy)
    game.face=[dx/d,dy/d];s.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?0:2)
  }
  game.sound('swipe')
  const waters=waterKind(game.zone,spot.x,spot.y)
  const name=waters?waters[0].toUpperCase()+waters.slice(1)+' · ':''
  game.emit('toast',name+'Line '+n+' set · '+duration+'s · You can leave')
  game.emit('save')
  return true
}

function clearRodPins(s,cast){
  for(const store of [s,s.campaign,...Object.values(s.surfaces||{})]){
    if(store?.pin?.fish&&(cast==null||store.pin.fish===cast))store.pin=null
  }
}

export function pinRod(game,l){
  const {s}=game,f=s.fishing
  if(!f.lines.includes(l)||!sameWorld(s,l))return false
  const pin=f.track!==l.n
  clearRodPins(s)
  f.track=pin?l.n:null
  if(pin)s.pin={r:l.r,i:l.i,j:l.j,fish:l.cast}
  game.emit('save')
  return pin
}

function clearLine(s,l){
  const f=s.fishing,index=f.lines.indexOf(l)
  if(index<0)return false
  f.lines.splice(index,1)
  if(f.track===l.n)f.track=null
  clearRodPins(s,l.cast)
  return true
}
function reelIn(game,l){
  const {s}=game
  // A stale button must never discard a fish that has since bitten.
  if(!l.remaining||!withinReach(s,l)||!clearLine(s,l))return false
  game.angling={start:game.time,key:game.zone.key,ttl:.64,reel:true,cast:l.cast}
  game.sound('swipe')
  game.emit('save')
  game.emit('toast','Line '+l.n+' retrieved · '+s.fishing.lines.length+'/'+capacity(s.fishing)+' out')
  return true
}

export function ditchRod(game,l){
  const f=game.s.fishing
  if(!f.lines.includes(l))return false
  game.dialog('Ditch rod '+l.n+'?',worldName(l)+' · '+(l.remaining?'Line still fishing':'Fish on the hook')+
    '\n\nLose this rod, its bait and any catch permanently. Craft a replacement in Lines with '+ingredients(game,replacementCost)+'.',
    choices([['Keep rod',()=>openFishing(game,'Lines')],['Ditch rod',()=>{
      if(game.s.fishing!==f||!clearLine(game.s,l))return
      f.lost=Math.min(3,f.lost+1)
      game.emit('save')
      openFishing(game,'Lines')
      game.emit('toast','Rod lost · '+capacity(f)+'/3 rods left')
    }]]),{scene:{kind:'fishing',label:'Fishing',phase:'Line '+l.n}})
  return true
}

export function craftRod(game){
  const {s}=game,f=s.fishing
  if(!f.lost||!transfer(s,replacementCost))return false
  f.lost--
  game.sound('mine')
  game.emit('save')
  return true
}

export function useLine(game,l){
  const {s}=game
  if(!s.fishing.lines.includes(l)||!withinReach(s,l))return false
  if(!l.remaining)return collectLine(game,l)
  const options=[['Reel in',()=>reelIn(game,l)]]
  if(available(s.fishing)&&shoreline(game))options.push(['Cast another',()=>castLine(game)])
  options.push(['All lines',()=>openFishing(game,'Lines')],['Keep fishing',()=>{}])
  game.dialog('Line '+l.n+' · '+wait(l)+' until a bite',
    'Reel in now to free the line, or leave it fishing while you explore.'+
    (l.bait==='bare'?'':' The bait is already spent.'),choices(options),{scene:{kind:'fishing',label:'Fishing',phase:'Line set'}})
  return false
}
function collectLine(game,l){
  const s=game.s,f=s.fishing
  if(l.remaining||!withinReach(s,l))return false
  const rng=random(hash(s.seed,l.r,l.i,l.j,l.cast,184))
  const boost=(l.rod?.025:0)+baits[l.bait].boost+Math.min(.055,(l.rank-1)*.006)
  const roll=rng()
  const rank=roll<.018+boost*.5?3:roll<.115+1.25*boost?2:roll<.43+boost?1:0
  const id=l.ground*4+rank
  // The same cast always yields the same fish. Leave it hooked until it fits.
  if(!fitsPack(s,{['fish:'+id]:1})){
    game.emit('toast',packFull+'. Catch held on line '+l.n+'.')
    return false
  }
  if(!clearLine(s,l))return false
  const [name,length]=guide[id]
  const size=Math.round(length*(.75+rng()*.65))
  const record=!f.caught[id]?'New species':size>f.best[id]?'New record':rarity[rank]
  f.held[id]++;f.caught[id]++
  f.best[id]=Math.max(size,f.best[id])
  game.recordCatch?.(id,size)
  game.train('fishing',8+rank*4)
  game.xp(3+rank)
  game.sound(rank===3?'level':'loot')
  const p=location(s,l)
  game.landed={x:p.tx,y:p.ty,key:game.zone.key,color:lineColors[1+(l.n-1)%3],start:game.time}
  game.angling={start:game.time,key:game.zone.key,ttl:.64,reel:true,cast:l.cast}
  if(p.tx!==s.x)s.dir=p.tx>s.x?1:3
  game.emit('toast',record+' · '+name+' · '+size+' cm')
  game.emit('save')
  return true
}

export function fishingTick(game,dt){
  if(!(dt>0&&Number.isFinite(dt)))return
  const s=game.s
  for(const l of s.fishing.lines){
    if(!l.remaining)continue
    const before=l.remaining
    l.remaining=Math.max(0,before-dt)
    if(before>l.duration-.5&&l.remaining<=l.duration-.5&&localLine(s,l)&&distance(s,location(s,l))<115){
      game.emit('step',{surface:'water',foot:1,speed:.9})
    }
    if(!l.remaining){
      game.sound('ui')
      game.emit('toast','Bite on line '+l.n+' · '+worldName(l)+' · Backpack → Fish')
      game.emit('save')
    }
  }
}

export function cook(game) {
  const f = game.s.fishing
  if (!hasFire(game)) return game.emit('toast', 'Stand by a campfire to cook.')
  if (!total(f.held)) return game.dialog('The pan is empty', 'Wade into a pool and cast a line. Bring a fish back to any campfire to pack a meal for the road.')
  const options = []
  f.held.forEach((n, id) => {
    if (n) options.push([`${guide[id][0]} × ${n}`, () => recipe(game, id)])
  })
  game.dialog('Camp kitchen', 'Choose one fish to cook. Rare catches make heartier meals.', choices(options),{scene:{kind:'camp',label:'Campfire',phase:'Cooking'}})
}

function recipe(game, id) {
  const s = game.s, f = s.fishing, rank = id % 4
  const stew = () => skillLevel(f.cooking) >= 2 && afford(s,stewCost)
  function prepare(dish) {
    if (!hasFire(game) || !f.held[id] || (dish === 4 && !stew())) return
    const extras = dish===4?costPlan(s,stewCost):{}
    const cost = {['fish:'+id]:1,...extras}
    if (!fitsPack(s, {['meal:'+dish]:1}, cost)) return game.emit('toast', packFull)
    for(const [item,n] of Object.entries(extras))game.gain(item,-n)
    f.held[id]--
    f.meals[dish]++
    game.train('cooking', 12 + dish * 3)
    guildAction(game,'cook',dish)
    game.xp(4)
    game.sound('loot')
    game.emit('save')
    game.dialog('Packed for the road', `${dishes[dish][0]} · +${dishes[dish][1]} HP\n+${12 + dish * 3} cooking XP`, choices([
      ['View meals', () => openFishing(game, 'Meals')],
      ...(total(f.held) ? [['Cook another', () => cook(game)]] : []),
      ['Done', () => {}],
    ]))
  }
  const options = [[`${dishes[rank][0]} · +${dishes[rank][1]} HP`, () => prepare(rank)]]
  if (stew()) options.push(['Glow stew · +48 HP', () => prepare(4)])
  options.push(['Back', () => cook(game)])
  game.dialog(guide[id][0], 'Roast one fish over the coals. Glow stew unlocks at Cooking Lv. 2.\n\nExtra ingredients · '+ingredients(game,stewCost), choices(options),{scene:{kind:'camp',label:'Campfire',phase:'Recipe'}})
}

function makeRod(game) {
  const s = game.s
  if (s.fishing.rod || !transfer(s,springCost)) return
  s.fishing.rod = true
  game.xp(12, 'craft')
  game.sound('mine')
  game.emit('save')
  game.emit('toast', 'Spring rod equipped')
}

function node(tag, cls, label = '') {
  const n = document.createElement(tag)
  n.className = cls
  n.textContent = label
  return n
}
function button(text, fn, disabled = false, cls = 'action') {
  const b = node('button', cls, text)
  b.onclick = fn
  b.disabled = disabled
  return b
}
function row(img, label, detail, action, id = 0) {
  const n = node('div', 'row'), info = node('div', 'info', label), pic = img==='specimen'?fishSprite(id):icon(img)
  if (img === 'fish') pic.style.filter = `hue-rotate(${(id % 4) * 21 - Math.floor(id / 4) * 93}deg)`
  info.append(node('div', 'desc', detail))
  if (action?.className === 'actions')info.append(action)
  n.append(pic, info)
  if (action && action.className !== 'actions') n.append(action)
  return n
}

export function fishPanel(game, body, show, close=show) {
  const s = game.s, f = s.fishing, tab = tabs.get(game) || (f.lines.length||f.lost?'Lines':'Catch')
  const nav = node('div', 'tabs')
  for (const name of ['Lines', 'Catch', 'Meals', 'Journal']) {
    nav.append(button(name, () => { tabs.set(game, name); show() }, false, name === tab ? 'current' : ''))
  }
  const progress = (name, total) => {
    const { level, xp, toNext } = skillProgress(total)
    return `${name} Lv. ${level} · ` + (toNext ? `${xp}/${xp + toNext} XP` : 'Mastered')
  }
  body.append(nav, node('div', 'price', progress('Fishing', f.xp) + '   ·   ' + progress('Cooking', f.cooking)))
  if(tab==='Lines'||tab==='Catch'){
    const canCast=available(f)&&shoreline(game)
    if(canCast)body.append(button(castLabel(f),()=>{
      if(castLine(game)){tabs.set(game,'Lines');close()}
    },false,'action primary'))
    else if(!f.lines.length&&!f.lost)body.append(node('p','','Stand near water and tap the surface or press E. Leave up to three lines fishing while you explore.'))
    if(tab==='Catch'&&f.lines.length){
      const readyCount=f.lines.filter(l=>!l.remaining).length
      body.append(button(f.lines.length+' lines · '+readyCount+' ready',()=>{tabs.set(game,'Lines');show()}))
    }
  }
  if(tab==='Lines'){
    body.append(node('h3','','Rods · '+capacity(f)+'/3 owned · '+f.lines.length+' out'))
    if(f.lost)body.append(row('hammer','Replacement rod',ingredients(game,replacementCost,true),
      button('Craft replacement',()=>{
        if(craftRod(game))show()
      },!afford(s,replacementCost),'action primary')))
    if(f.lines.length>capacity(f))body.append(node('p','desc','Older lines are still fishing. Retrieve them to free space for new casts.'))
    for(const l of [...f.lines].sort((a,b)=>a.n-b.n)){
      const here=withinReach(s,l),tracking=f.track===l.n
      const status=!l.remaining?(here?'Bite!':'Bite! Return to rod'):wait(l)+' left'
      const place=worldName(l)+' ('+l.i+', '+(-l.j)+')'+(l.inside?' · '+l.inside:'')
      const detail=place+' · Rod '+l.x+', '+(-l.y)+' · '+(l.baitId?game.itemName(l.baitId):baits[l.bait].name)
      const label='Line '+l.n+' · '+status
      const acts=node('div','actions')
      if(!l.remaining)acts.append(button('Collect',()=>{
        if(collectLine(game,l))close()
      },!here,'action primary'))
      else if(here)acts.append(button('Reel in',()=>{
        if(reelIn(game,l))show()
      }))
      if(sameWorld(s,l))acts.append(button(tracking?'Unpin':'Pin rod',()=>{
        if(!pinRod(game,l))return show()
        game.emit('toast',l.r!==s.r?'Travel to '+worldName(l):'Follow the mint pin to line '+l.n)
        close()
      }))
      acts.append(button('Ditch rod',()=>ditchRod(game,l),false,'action ditchRod'))
      body.append(row('fish',label,detail,acts,l.n-1))
    }
    body.append(node('p','desc','Return to a rod to collect a bite or reel in a waiting line for free. Ditching a rod from anywhere loses it and the catch. Craft a replacement here.'))
    body.append(node('h3','','Bait for new casts'))
    const bar=node('div','actions')
    for(const [key,b] of Object.entries(baits)){
      const qty=stock(s,key)
      const next=key==='shroom'?Object.keys(ingredientPlan(s,{shroom:1}))[0]:null
      const name=next?game.itemName(next):b.name
      const count=next&&qty>s.bag[next]?' next · '+qty+' total':' × '+qty
      bar.append(button(name+(key==='bare'?'':count),()=>{
        if(!stock(s,key))return
        f.bait=key;game.emit('save');show()
      },!qty,f.bait===key?'action primary':'action'))
    }
    body.append(bar,node('p','desc','Each cast uses one chosen bait. Mushrooms attract rarer fish. Mix trail bait in Companions for faster bites and better odds.'))
  }else if(tab==='Catch'){
    const ground=fishingGround(s,game.zone)
    const here=node('div','fishingLocal')
    here.append(node('div','',shoals[ground].label),button('Local fish',()=>{
      journalPages.set(game,ground)
      tabs.set(game,'Journal');show()
    }))
    body.append(here)
    const rod = f.rod ? null : button('Craft', () => { makeRod(game); show() }, !afford(s,springCost))
    body.append(row(f.rod ? 'star' : 'hammer', f.rod ? 'Spring rod equipped' : 'Spring rod',
      '20% faster bites and better odds of rare fish.' + (f.rod ? '' : ' '+ingredients(game,springCost,true)), rod))
    body.append(node('h3', '', `${total(f.held)} fish · ${s.bag.coin} crowns`))
    f.held.forEach((n, id) => {
      if (!n) return
      const price = value[id % 4]
      const sell = button('Sell · ' + price, () => {
        if (!f.held[id]) return
        f.held[id]--
        game.gain('coin', price)
        game.sound('loot')
        game.emit('save')
        show()
      })
      const actions=node('div','actions')
      actions.append(sell,button('Cook',()=>recipe(game,id),!hasFire(game)))
      const [item,qty]=fishByproduct(id)
      actions.append(button('Make '+qty+' '+item,()=>{
        if(!f.held[id]||!hasFire(game))return
        if(!fitsPack(s,{[item]:qty},{['fish:'+id]:1}))return game.emit('toast',packFull)
        f.held[id]--;s.workshop[item]+=qty
        game.sound('loot');game.emit('save')
        game.emit('toast','Packed '+qty+' '+item)
        show()
      },!hasFire(game)))
      body.append(row('specimen',guide[id][0]+' × '+n,rarity[id%4]+' · '+dishes[id%4][0]+(hasFire(game)?'':' · Prepare at a fire'),actions,id))
    })
  } else if (tab === 'Meals') {
    body.append(row('fire', 'Camp kitchen', 'Stand by a fire with a fresh catch to cook a meal.',
      button('Cook', () => cook(game), !hasFire(game) || !total(f.held))))
    body.append(node('h3', '', `${total(f.meals)} meals · ${s.hp}/${game.max} HP`))
    f.meals.forEach((n, id) => {
      if (!n) return
      const [name, hp] = dishes[id]
      const eat = button('Eat', () => {
        if(eatMeal(game,id))show()
      }, s.hp >= game.max && s.adventure.hunger < 1)
      body.append(row('heart', `${name} × ${n}`, `Restores ${hp} HP · −${35+id*10} hunger`, eat))
    })
  } else {
    const current=fishingGround(s,game.zone),page=journalPages.get(game)??current
    const choose=index=>{journalPages.set(game,index);show()}
    const count=i=>f.caught.slice(i*4,i*4+4).filter(Boolean).length
    const picker=node('div','fishingLocal'),select=node('select','fishHabitat')
    select.setAttribute('aria-label','Fishing grounds')
    shoals.forEach(({label},i)=>{
      const opt=node('option','',label+' · '+count(i)+'/4')
      opt.value=i
      select.append(opt)
    })
    select.value=page
    select.onchange=()=>choose(Number(select.value))
    picker.append(select,button('Here',()=>choose(current),page===current))
    body.append(picker,node('div','price',f.caught.filter(Boolean).length+'/'+guide.length+' species · '+total(f.caught)+' catches'))
    for(let rank=0;rank<4;rank++){
      const id=page*4+rank,[name,,lore]=guide[id],caught=f.caught[id]
      const entry=row('specimen',name,(caught?'Best '+f.best[id]+' cm · '+caught+' caught. '+lore:'Uncaught · '+dishes[rank][0]),null,id)
      entry.append(node('span','fishGrade grade'+rank,rarity[rank]))
      body.append(entry)
    }
  }
}

// The field guide and the wiki use the same species and recipe records.
export { guide as fishGuide, rarity as fishRarity, value as fishValue, dishes }

const lineColors=['','#ff796b','#61ffe1','#ffdc54']
const motion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)')
const {round,sin,cos}=Math
function pixel(g,x,y,w,h,c){
  g.fillStyle=c
  g.fillRect(round(x),round(y),w,h)
}
// The tip leads on the cast and trails when the fish pulls. Paint the
// outline first so the line of cane stays unbroken around the bend.
function rod(g,x1,y1,x2,y2,tint,tension=0){
  const n=Math.ceil(Math.max(Math.abs(x2-x1),Math.abs(y2-y1),12)+Math.abs(tension))
  for(const outline of [true,false])for(let i=0;i<=n;i++){
    const p=i/n,bend=4*p*(1-p)*tension
    const x=x1+(x2-x1)*p-bend*.6*Math.sign(x2-x1),y=y1+(y2-y1)*p-bend
    if(outline)pixel(g,x-1,y-1,3,3,'#24172f')
    else pixel(g,x,y,1,1,p<.23?'#a65948':i%5?tint:'#ffebbe')
  }
}
function reel(g,x,y,angle){
  pixel(g,x-2,y-2,5,5,'#261831')
  pixel(g,x-1,y-1,3,3,'#e29458')
  pixel(g,x,y,1,1,'#fff1b3')
  pixel(g,x+1.8*cos(angle),y+1.8*sin(angle),2,2,'#feefbe')
}
function ring(g,x,y,t){
  const r=2+10*t
  g.strokeStyle='rgba(190,255,255,'+(.82-t*.82)+')'
  g.beginPath();g.ellipse(x,y,r,r*.44,0,0,2*Math.PI);g.stroke()
}
function leapingFish(g,x,y,c){
  pixel(g,x-4,y-2,7,5,'#2d2040');pixel(g,x+3,y-1,2,3,'#2d2040')
  pixel(g,x-3,y-3,5,1,'#2d2040');pixel(g,x-6,y-2,2,5,c)
  pixel(g,x-3,y-2,5,3,c);pixel(g,x-1,y-1,5,2,c)
  pixel(g,x-3,y+1,6,1,'#ffffcd');pixel(g,x+2,y-1,1,1,'#2d2040')
}
export function paintFishing(g,game,ox,oy){
  const {s,time,landed}=game,f=s.fishing
  if(!f.lines.length&&!landed)return
  const t=motion?.matches?0:time
  g.save()
  g.lineWidth=1
  for(const l of f.lines){
    if(!localLine(s,l))continue
    const p=location(s,l),x=round(p.x+ox),y=round(p.y+oy),dx=p.tx+ox,dy=p.ty+oy
    const tracked=f.track===l.n,ready=!l.remaining
    const tint=lineColors[1+(l.n-1)%3],phase=t*2.7+l.n
    const px=round(s.x+ox),py=round(s.y+oy)
    if(tracked&&Math.hypot(x-px,y-py)>50&&l.i===s.i&&l.j===s.j){
      const a=Math.atan2(y-py,x-px)
      g.save();g.translate(px+52*cos(a),py+52*sin(a));g.rotate(a)
      g.beginPath();g.moveTo(6,0);g.lineTo(-4,-5);g.lineTo(-2,0);g.lineTo(-4,5);g.closePath()
      g.strokeStyle='#281730';g.lineWidth=2;g.stroke();g.fillStyle='#72ffe0';g.fill();g.restore()
    }
    if(x<-60||y<-60||x>g.canvas.width+60||y>g.canvas.height+60)continue
    const age=l.duration-l.remaining
    const flight=motion?.matches?1:Math.min(1,age*2)
    const tug=motion?.matches?0:ready?Math.max(0,sin(phase*2))**2:l.remaining<3?.68*Math.max(0,sin(phase*4)):0
    const bob=sin(phase)+4*tug
    const side=dx>x?1:-1
    const flick=sin(flight*Math.PI)
    const casting=flight<1&&game.angling?.cast===l.cast&&!game.walking
    const hand=casting?1-flight**3:0
    const bx=round(x+(px+side*6-x)*hand),by=round(y-2+(py-10-y+2)*hand)
    const ax=bx+side*round(6+6*tug+11*flick-13*(1-flight)**4)
    const ay=by-17+round(5*tug+3*flick)
    const tx=round(ax+(dx-ax)*flight+side*tug*3)
    const ty=round(ay+(dy+Math.round(bob)-ay)*flight-17*sin(flight*Math.PI))
    pixel(g,x-5,y-1,11,2,'#28143872')
    rod(g,bx,by,ax,ay,l.rod?'#b5f6ef':'#ffc484',tug*4+flick*3)
    if(casting)reel(g,bx,by,flight*12)
    pixel(g,x-3,y-5,7,4,'#291632')
    pixel(g,x-2,y-5,5,2,tint)
    pixel(g,x-2,y-2,2,2,'#c38b62');pixel(g,x+1,y-2,2,2,'#c38b62')
    g.strokeStyle='#fff7e2cc'
    g.beginPath();g.moveTo(ax+.5,ay+.5)
    g.quadraticCurveTo((ax+tx)*.5,(ay+ty)*.5+(ready?1:6),tx,ty-1);g.stroke()
    if(flight===1){
      ring(g,tx,ty+1,(phase*(ready?.5:.2))%1)
      if(age<1.6&&!motion?.matches)ring(g,tx,ty+1,(age-.5)/1.1)
      if(ready){
        ring(g,tx,ty+1,(phase*.5+.5)%1)
        if(sin(phase*2)>.15){
          pixel(g,tx-4,ty-3,1,2,'#b7ffff');pixel(g,tx+4,ty-2,2,1,'#ffffff')
        }
        const tail=sin(phase*4)
        const fx=tx+cos(phase)*3,fy=ty+3
        pixel(g,fx-4,fy,8,2,'#1d244c9e')
        pixel(g,fx+3,fy+tail,2,3,'#243352aa')
        if(tug>.72){
          pixel(g,fx-2,fy-2,5,2,tint)
          pixel(g,fx+3,fy-3,1,1,'#fffacd')
          pixel(g,fx-5,fy-2,2,1,'#c8ffff')
        }
      }
    }
    pixel(g,tx-2,ty-4,5,5,'#281632')
    pixel(g,tx-1,ty-4,3,2,tint)
    pixel(g,tx-1,ty-2,3,2,'#fff8df')
    if(ready||tracked){
      const q=round(y-31+sin(phase))
      pixel(g,x-4,q,9,11,'#251637')
      pixel(g,x-3,q+1,7,9,ready?'#ffe87e':'#8cffe3')
      pixel(g,x-1,q+2,3,4,'#602033');pixel(g,x-1,q+7,3,2,'#602033')
      if(!ready){pixel(g,x-1,q+4,3,4,'#8cffe3');pixel(g,x,q+4,1,4,'#602033')}
    }
  }
  if(landed){
    const p=(time-landed.start)/.64
    if(p>=1||game.zone.key!==landed.key)game.landed=null
    else if(!motion?.matches){
      const pull=p*p*(3-2*p),lift=sin(p*Math.PI)
      const side=landed.x>s.x?1:-1
      const x=ox+landed.x*(1-pull)+s.x*pull
      const y=oy+landed.y*(1-pull)+(s.y-11)*pull-23*lift
      if(!game.walking&&p<.82){
        const u=ox+s.x+side*6,v=oy+s.y-10
        const a=u+side*(11-15*pull),b=v-12-7*lift
        rod(g,u,v,a,b,'#ffc484',5*(1-p))
        reel(g,u,v,p*29)
        g.strokeStyle='#fff7e2c0'
        g.beginPath();g.moveTo(a,b);g.lineTo(x,y);g.stroke()
      }
      if(p<.45)ring(g,landed.x+ox,landed.y+oy,p/.45)
      g.save();g.translate(round(x),round(y));g.scale(-side,1);g.rotate(.45*sin(24*p))
      leapingFish(g,0,0,landed.color)
      g.restore()
    }
  }
  g.restore()
}

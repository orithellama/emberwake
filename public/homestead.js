import {footprint,onStreet} from './art/footprints.js'
import { W, H, hash, region, zoneKey, monsters, distance } from './world.js'
import { shops } from './districts.js'
import { townscape } from './art/townscape.js'
import { scenery } from './art/scenery.js'
import { landscape, terrainBlock, onRoute } from './art/continents.js'
import { icon } from './art/icons.js'

// Income accrues per plot. A shop built just before payday starts its own clock.
const plans = {
  house:   { name:'House', cost:[6,2,10], worker:5, help:'Your own bed, a waystone and a safe return point.' },
  well:    { name:'Well', cost:[2,3,6], worker:2, help:'Draw ore from the well. Opens the inn and garden.' },
  garden:  { name:'Garden', cost:[3,0,4], worker:3, needs:'well', yield:{flower:2,shroom:2}, help:'Grow 2 sunleaf and 2 glowshrooms.' },
  market:  { name:'Market', cost:[5,1,14], worker:1, yield:{coin:2}, help:'Trade supplies with traveling merchants.' },
  forge:   { name:'Forge', cost:[4,5,18], worker:7, needs:'market', yield:{ore:1,coin:1}, help:'Temper weapons and collect 1 star ore.' },
  bakery:  { name:'Bakery', cost:[6,2,16], worker:5, needs:'garden', yield:{coin:2}, help:'Pack stew and buy moon buns.' },
  inn:     { name:'Inn', cost:[8,3,22], worker:4, needs:'well', yield:{coin:3}, help:'Welcome guests for supper and a bed.' },
  chapel:  { name:'Chapel', cost:[6,4,20], worker:2, needs:'inn', yield:{potion:1}, help:'Receive a ward and collect 1 tonic.' },
  library: { name:'Library', cost:[8,2,24], worker:6, needs:'bakery', yield:{crystal:1}, help:'Solve riddles and collect 1 aether.' },
  guild:   { name:'Guild', cost:[8,6,36], worker:4, needs:'forge', yield:{coin:4}, help:'Train, sign patrols and collect guild dues.' },
}
const names = ['Willow Post','Goldfinch','Bellflower','Lark Vale','Hearthpine','Fox Hollow','Lantern Hill','Mossbank','Gilded Glen','Applewick','Copper Vale','Morningstar']
const units = {wood:'heartwood',ore:'star ore',coin:'crowns',flower:'sunleaf',shroom:'glowshrooms',potion:'tonics',crystal:'aether'}
const costs = ['wood','ore','coin']
const cycle = 360
const terrain = new Set(['forest','meadow','wetlands','coast','highlands','desert','badlands','tundra','rainforest','elfwood','obsidian','sulfur'])
const wilderness = z => z.continent && !z.inside && terrain.has(z.type)
const integer = (n,bound) => Number.isInteger(n) && Math.abs(n) <= bound
const siteKey = (s,t) => zoneKey(s.r,t.i,t.j)
const atTown = (s,t) => t && s.i === t.i && s.j === t.j
const title = t => ['Homestead','Hamlet','Village','Town','Borough'][[1,3,5,8,10].filter(n => n <= t.plots.length).length-1]
const has = (t,kind) => t?.plots.some(p => p.kind === kind)
const ready = (t,kind) => kind === 'house' ? !t : has(t,plans[kind].needs || 'house')
const extent = kind => ['garden','well'].includes(kind) ? 25 : kind === 'house' || kind === 'market' ? 39 : 47
const now = s => Math.max(0, Math.floor(s.workMinutes??s.minutes))
const position = (r,t) => ({r,i:t.i,j:t.j,x:t.plots[0].x,y:t.plots[0].y+22,inside:''})
const dry = (z,x,y) => !['wood','water'].includes(landscape(z,x,y))
const oldBank = (z,x,y) => !['wood','water'].includes(landscape.placement(z,x,y))
const levelGround = (z,x,y) => dry(z,x,y) && !terrainBlock(z,x,y)
const vacantPlot = (z,x,y) => levelGround(z,x,y) && !onRoute(z,x,y)

function fits(z,plots,p,clear=dry) {
  const {kind,x,y} = p
  if (!integer(x,W/2-58) || !integer(y,H/2-55)) return false
  for (const q of plots) {
    if (q.kind === kind) return false
    const width = extent(q.kind)+extent(kind)
    if (Math.abs(q.x-x)<width && Math.abs(q.y-y)<Math.min(width,80)) return false
  }
  const span = Math.floor(extent(kind)*.64)
  for (const dx of [0,-span,span]) for (const dy of [0,-17,12]) if (!clear(z,x+dx,y+dy)) return false
  return clear(z,x,y+22)
}

// A save supplies just a bounded list of plot coordinates, timestamps and
// known plan IDs. Construct every runtime object from scratch.
const loaded = new WeakMap()
function estates(s) {
  if (s.estates && loaded.get(s) === s.estates) return s.estates
  const saved = s.estates, clean = {}
  for (let r=0;r<4;r++) {
    const t = saved?.[r]
    if (!Array.isArray(t?.plots) || !integer(t.i,1e7) || !integer(t.j,1e7)) continue
    const z = region(s.seed,r,t.i,t.j)
    if (!wilderness(z)) continue
    const town = {i:t.i,j:t.j,name:names.includes(t.name) ? t.name : names[0],plots:[]}
    for (const p of t.plots.slice(0,Object.keys(plans).length)) {
      if (typeof p?.kind !== 'string' || !Object.hasOwn(plans,p.kind) || !ready(town.plots.length ? town : null,p.kind)) continue
      // Keep a previously valid building when a river widens. New builds
      // must still pass the live shoreline check in site().
      if (!fits(z,town.plots,p) && !fits(z,town.plots,p,oldBank)) continue
      const last = Number.isSafeInteger(p.last) && p.last >= 0 && p.last <= now(s) ? p.last : now(s)
      town.plots.push({kind:p.kind,x:p.x,y:p.y,last})
    }
    if (town.plots.length) clean[r] = town
  }
  s.estates = clean
  loaded.set(s,clean)
  return clean
}

export function populateEstate(s,z) {
  const t = estates(s)[z.r]
  if (!t || !wilderness(z) || !atTown(z,t) || z.estateSize === t.plots.length) return
  const home = t.plots[0]
  z.estateName = t.name
  z.estateSize = t.plots.length
  z.objects = z.objects.filter(o => !o.estate)
  z.streets = z.rural = true
  z.plaza = [home.x,home.y+26,32,18]
  z.roads = []
  function add(kind,x,y,v,id,fields={}) {
    z.objects.push({kind,x,y,v,id:z.key+'@estate-'+id,estate:true,...fields})
  }
  for (const o of z.objects) {
    if (monsters.includes(o.kind)) o.gone = true
    if (['flower','tree','shroom','ore','log','bush','rock','cactus','stump'].includes(o.kind) &&
        t.plots.some(p => Math.abs(o.x-p.x)<extent(p.kind)+12 && Math.abs(o.y-p.y+4)<49)) o.gone = true
  }
  for (const [i,p] of t.plots.entries()) {
    const {x,y,kind} = p, worker = plans[kind].worker
    // The same paving mask is used by the town painter and by collision.
    if (!fits(z,[],p,levelGround)) z.roads.push([x-11,y+4,x+11,y+4,56])
    const v = hash(z.seed,x,y)%3
    add(kind,x,y,v,kind,{doorway:shops.includes(kind)})
    const u = x+(x>0?-26:26), b = y+26
    add('villager',u,b,(worker+z.r)%4,kind+'-resident',{resident:worker,homeX:u,homeY:b})
    if (kind === 'house') add('shrine',x-34,y+19,z.r,'waystone',{waystone:true})
    if (shops.includes(kind)) add('lantern',x+extent(kind)-6,y+9,z.r,kind+'-lamp')
    if (kind === 'garden') add('flowers',x-12,y+13,v,'sprouts')
    if (kind === 'market') add('awning',x-29,y+7,v,'stall')
    if (!i) continue
    let near = home
    for (let n=1;n<i;n++) if (distance(t.plots[n],p)<distance(near,p)) near = t.plots[n]
    z.roads.push([x,b,near.x,b,15],[near.x,b,near.x,near.y+26,15])
  }
  // A new lane can cross earlier scenery even far from the house plots.
  for(const o of z.objects){
    if(o.gone||o.estate||o.kind==='chest')continue
    if(onStreet(z,o.x,o.y,footprint(o)))o.gone=true
  }
}

function site(game,kind) {
  const {s,zone:z} = game, town = estates(s)[s.r]
  if (town && !atTown(s,town)) return 'Return to '+town.name+' to expand.'
  if (s.inside) return 'Step outside to build.'
  if (!wilderness(z)) return 'Leave town and find open wilderness away from landmarks.'
  if (!levelGround(z,s.x,s.y)) return 'Step onto level, dry land to build.'
  if (z.objects.some(o => !o.gone && monsters.includes(o.kind) && o.alert>game.time && distance(s,o)<80)) return 'Finish the fight first.'
  if (has(town,kind)) return 'Already built.'
  if (!ready(town,kind)) return 'Build the '+plans[plans[kind].needs || 'house'].name.toLowerCase()+' first.'
  // Search above the player, with a little room to step around a blocked plot.
  for (const dy of [32,48,68,88]) for (const dx of [0,-9,9,-18,18,-27,27,-36,36,-45,45,-56,56]) {
    const p = {kind,x:Math.round(s.x)+dx,y:Math.round(s.y)-dy,last:now(s)}
    if (!fits(z,town?.plots || [],p,vacantPlot)) continue
    if (z.objects.some(o => !o.gone && (o.camp || ['chest','peak','fire'].includes(o.kind)) &&
      Math.abs(o.x-p.x)<extent(kind)+24 && Math.abs(o.y-p.y)<62)) continue
    return p
  }
  return 'No clear plot to the north. Walk closer to open ground.'
}

export function buildEstate(game,kind) {
  if (typeof kind !== 'string' || !Object.hasOwn(plans,kind)) return 'Unknown plan.'
  const {s,zone} = game, plot = site(game,kind)
  if (typeof plot === 'string') return plot
  const plan = plans[kind]
  if (costs.some((k,i) => s.bag[k]<plan.cost[i])) return 'Gather the missing supplies first.'
  const list = estates(s)
  const town = list[s.r] ??= {i:s.i,j:s.j,name:names[hash(s.seed,s.r,s.i,s.j)%names.length],plots:[]}
  for (const [i,k] of costs.entries()) game.gain(k,-plan.cost[i])
  town.plots.push(plot)
  // Refresh the navigation grid for townspeople without regenerating
  // harvested trees, collected chests or the player's current campfire.
  const next = {...zone}
  populateEstate(s,next)
  game.current = next
  game.zones.set(next.key,next)
  if (kind === 'house') {
    s.respawn = position(s.r,town)
    s.waystones[next.key] = {...s.respawn,name:town.name}
  }
  game.train?.('construction',32)
  game.xp(20,'craft')
  game.sound('level')
  game.emit('save')
  game.emit('toast',plan.name+' built · '+town.name+' · '+title(town))
  return ''
}

function earnings(s,t,collect=false) {
  const total = {}
  for (const p of t.plots) {
    const periods = Math.min(4,Math.floor((now(s)-p.last)/cycle))
    if (periods < 1) continue
    for (const [id,n] of Object.entries(plans[p.kind].yield || {})) total[id] = (total[id] || 0)+periods*n
    if (collect) p.last = now(s)-(now(s)-p.last)%cycle
  }
  return total
}

export function collectEstate(game) {
  const {s} = game, t = estates(s)[s.r]
  if (!atTown(s,t)) return {}
  const total = earnings(s,t,true)
  if (Object.keys(total).length) {
    for (const [id,n] of Object.entries(total)) game.gain(id,n)
    game.sound('loot')
    game.emit('save')
  }
  return total
}

function camps(s) {
  const found = []
  for (const [key,c] of Object.entries(s.camps)) {
    const [realm,a,b,inside] = key.split(':'), i = Number(a), j = Number(b)
    if (realm !== String(s.r) || !integer(i,1e7) || !integer(j,1e7) ||
        !/^(|cave|dungeon|deep[1-5])$/.test(inside) || key !== zoneKey(s.r,i,j,inside)) continue
    if (!Number.isFinite(c?.x) || !Number.isFinite(c.y) || Math.abs(c.x)>W/2 || Math.abs(c.y)>H/2) continue
    found.push({r:s.r,i,j,x:c.x,y:Math.min(H/2-1,c.y+3),inside})
  }
  return found
}

export function setReturn(game,choice) {
  const {s} = game, t = estates(s)[s.r]
  if (choice === 'ship') s.respawn = null
  else if (choice === 'home' && t) s.respawn = position(s.r,t)
  else {
    const camp = camps(s).find(c => zoneKey(c.r,c.i,c.j,c.inside) === choice)
    if (!camp) return false
    s.respawn = camp
  }
  game.emit('save')
  return true
}

function el(tag,css='',text='') {
  const node = document.createElement(tag)
  node.className = css
  node.textContent = text
  return node
}
function button(label,fn,primary=false) {
  const b = el('button',primary?'action primary':'action',label)
  b.onclick = fn
  return b
}
function row(image,title,text,action) {
  const line = el('div','row'), info = el('div','info',title)
  info.append(el('div','desc',text))
  line.append(image,info)
  if (action) line.append(action)
  return line
}
const labels = obj => Object.entries(obj).map(([k,n])=>n+' '+units[k]).join(' · ')
const art = (kind,r) => ['house','market'].includes(kind) ? scenery(kind,r%3,r) : townscape(kind,r)
const tabs = new WeakMap()

export function estatePanel(game,body,show,close) {
  const {s} = game, town = estates(s)[s.r], local = atTown(s,town)
  const page = tabs.get(game) || 'Build'
  const nav = el('div','tabs')
  for (const label of ['Build','Ledger','Respawn']) {
    const b = el('button',page===label?'current':'',label)
    b.onclick = () => { tabs.set(game,label); show() }
    nav.append(b)
  }
  body.append(nav)
  if (page === 'Respawn') {
    const home = town && position(s.r,town), current = s.respawn?.r === s.r ? s.respawn : null
    function choice(image,label,detail,key,point) {
      const active = point ? current && current.i===point.i && current.j===point.j && current.inside===point.inside && distance(current,point)<4 : !current
      const b = button(active?'Selected':'Set',()=>{ if (setReturn(game,key)) show() },!active)
      b.disabled = !!active
      body.append(row(image,label,detail,b))
    }
    body.append(el('p','','Choose where to wake after falling in '+game.w.name+'. Resting at a fire changes this point.'))
    if (home) choice(art('house',s.r),town.name,'Your front door','home',home)
    choice(icon('warp'),'Moth','Landing site','ship',null)
    for (const c of camps(s)) choice(icon('fire'),'Camp · '+c.i+', '+(-c.j),c.inside || 'Wilderness',zoneKey(c.r,c.i,c.j,c.inside),c)
    if (!Object.keys(s.camps).length) body.append(el('small','','Craft a campfire to add another return point.'))
    return
  }
  if (town) {
    const data = title(town)+' · '+town.plots.length+' residents · '+town.i+', '+(-town.j)
    const go = !local && button('Pin',()=>{
      s.pin = {r:s.r,i:town.i,j:town.j}
      game.emit('save')
      close()
      game.emit('toast',town.name+' marked on your map.')
    })
    body.append(row(art('house',s.r),town.name,data,go))
  }
  if (page === 'Ledger') {
    if (!town) {
      body.append(el('p','','Build a house in the wilderness to start a settlement. Each realm has room for one.'))
      return
    }
    const total = earnings(s,town)
    const collect = button('Collect',()=>{collectEstate(game);show()},true)
    collect.disabled = !local || !Object.keys(total).length
    body.append(row(icon('coin'),'Town stores',labels(total) || 'Nothing ready yet',collect))
    body.append(el('small','', 'Each business produces every three minutes of active play. Stores hold four deliveries. Collect in town.'))
    if (local && s.inside === 'room-house') {
      body.append(button('Sleep at home',()=>{
        s.minutes += 480
        s.hp = game.max
        game.sound('heal')
        game.emit('save')
        close()
        game.emit('toast','Eight hours of rest · Full health')
      }))
    }
    for (const p of town.plots) {
      const output = plans[p.kind].yield
      const until = Math.max(0,p.last+cycle-now(s))
      const status = output ? labels(output)+' · '+(until ? until+' min left' : 'Ready') : plans[p.kind].help
      body.append(row(art(p.kind,s.r),plans[p.kind].name,status))
    }
    return
  }
  const money = el('div','goods')
  for (const id of costs) {
    const n = el('span','',s.bag[id]+' '+units[id])
    n.prepend(icon(id))
    money.append(n)
  }
  body.append(money)
  if (town && !local) {
    body.append(el('p','','Return to '+town.name+' to build. Use the waystone on your map for fast travel.'))
    return
  }
  const issue = site(game,town?'well':'house')
  const message = s.inside ? 'Step outside to build.' : !wilderness(game.zone) ? 'Find a wild meadow, forest or other open country outside town.' :
    'Stand south of a dry plot. Builders clear nearby trees and brush.'+(town?'':' Your first house sets your respawn and unlocks fast travel.')
  body.append(el('p','',message))
  if (!town && typeof issue === 'string' && wilderness(game.zone)) body.append(el('b','',issue))
  for (const [kind,plan] of Object.entries(plans)) {
    if (has(town,kind)) continue
    const missing = !ready(town,kind)
    const canPay = costs.every((id,i)=>s.bag[id]>=plan.cost[i])
    const action = button(missing?'Locked':'Build',()=>{
      const error = buildEstate(game,kind)
      if (error) game.emit('toast',error)
      else close()
    },canPay && !missing)
    action.disabled = !!(missing || !canPay || !wilderness(game.zone))
    const info = plan.help+(plan.yield?.coin?' +'+plan.yield.coin+' crowns.':'')
    const line = row(art(kind,s.r),plan.name,info,action)
    const cost = el('div','price')
    for (const [i,id] of costs.entries()) {
      if (!plan.cost[i]) continue
      const span = el('span','',plan.cost[i]+' '+units[id])
      if (s.bag[id] < plan.cost[i]) span.style.color = '#ffa28e'
      cost.append(span)
    }
    line.children[1].append(cost)
    if (missing) line.children[1].append(el('small','','Needs '+plans[plan.needs || 'house'].name))
    body.append(line)
  }
  if (town?.plots.length===Object.keys(plans).length) body.append(el('p','','Every workshop has a light in the window. Visit the ledger to collect your town’s produce.'))
}

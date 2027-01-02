import {portJob} from './port-jobs.js'
import {islandTowns} from './island-towns.js'
import {hasCouncil,councilDialog} from './city-hall.js'
import {localIngredient,raw} from './harvests.js'
import {letterOption} from './field-jobs.js'
import {cityOrder,culture,civicPlace,speakerFor,customs} from './cultures.js'
import {basesOf,baseDistance,occupiedBase} from './obstacles.js'
import {hire} from './companions.js'
import {realm,nearestSite} from './realms.js'
import {fair} from './calendar.js'
import { W, H, hash, distance } from './world.js'
import { weather } from './climate.js'
import {guardStrike} from './provinces.js'
import {raidKill} from './villages.js'
import { terrainBlock } from './art/continents.js'

const people = [
  {
    names: ['Elm', 'Wren'], trade: 'Glassblower', work: 'Blowing glass', sites: ['fire', 'market'], speed: 15,
    line: 'I blew windows for the houses in Lowbell. Every pane survived the fall. I keep thinking about that.',
    tips: ['Store spare equipment at Crown Bank. A teller in any town with a bank can fetch it for you.', 'Take the glowshrooms to a campfire. Once you know your way around a pan, you can make glow stew with a fish and sunleaf.'],
    nell: 'She made me a little glass bird. It whistles when the kettle boils.',
    call: 'Hot glass!',
  },
  {
    names: ['Luma', 'Reed'], trade: 'Ferryman', work: 'Hauling cargo', sites: ['ship', 'market'], speed: 19,
    line: 'I once carried a wedding party across a flooded meadow. The groom got seasick before we left the gate.',
    tips: ['Set three lines by the bank. Come back when you see a bite.', 'Every realm has four local fish. Sell the extras from your pack or take them to the fire.'],
    nell: 'She booked a seat for a sack of pears. Said they bruised easily. She stood the whole way.',
    call: 'Last load!',
  },
  {
    names: ['Jun', 'Sorrel'], trade: 'Gardener', work: 'Tending beds', sites: ['flower', 'bush', 'tree'], speed: 13,
    line: 'Did you know a glowshroom can remember where the sun went down? Mine all lean west in the dark.',
    tips: ['Pick the little flowers for sunleaf. The berries on those bushes are different on every world. Try one from your backpack.', 'See the purple canopy? That’s Gloamwood. Each tree gives one piece. A good axe earns more Woodcutting XP.'],
    nell: 'She carried a whole orchard in one pocket. Apple pips in wax paper, with all the names written in tiny letters.',
    call: 'Fresh herbs!',
  },
  {
    names: ['Hedda', 'Finch'], trade: 'Trail guard', work: 'On patrol', sites: ['shrine', 'tower', 'sign'], speed: 23,
    line: 'I took this post when the night patrol lost its way. I still tell the recruits to count their steps in fog.',
    tips: ['When a guardian raises a red circle, blink clear of it. Come back swinging after the blast.', 'Deep vaults hold five floors of trouble. Clear a floor before you try the next stair.'],
    nell: 'The last time I stood here with Nell, she was teaching a slime to fetch. It swallowed the stick.',
    call: 'Road clear!',
  },
  {
    names: ['Ori', 'Puck'], trade: 'Tinkerer', work: 'Mending tools', sites: ['market', 'ship', 'house'], speed: 18,
    line: 'I built the starboard engine on that ship of yours. I’d know that lopsided landing anywhere.',
    tips: ['Look at the engraving before choosing a weapon. Sparks adds punch to your gun.', 'Open your backpack and refine timber or ore for the forge. Monsters carry the stones.'],
    nell: 'She had a spare bolt after every repair. We kept them all in a biscuit tin marked “Probably important”.',
    call: 'All fixed!',
  },
  {
    names: ['Ivo', 'Dot'], trade: 'Cartographer', work: 'Surveying', sites: ['tower', 'sign', 'shrine'], speed: 20,
    line: 'I draw the roads in ink and the rivers in pencil. You only make that mistake once.',
    tips: ['If you see a strange landmark, look closer. Find eight different kinds and your fieldbook will tell a story.', 'The gold marker on your map points toward your next objective. You can follow it across open country.'],
    nell: 'She kept asking where the roads went after my paper ran out. I gave her the pencil.',
    call: 'New charts!',
  },
  {
    names: ['Bram', 'Aster'], trade: 'Bellsmith', work: 'Tuning bells', sites: ['tower', 'fire', 'ore'], speed: 14,
    line: 'Someone rang a chapel bell through my anvil last night. Two little knocks.',
    tips: ['The special stones in your forge come from defeated monsters. Guardians carry a whole handful.', 'A torch won’t set a checkpoint. Rest beside a campfire, or make your own from any two pieces of wood.'],
    nell: 'Nell put her ear to a bell I hadn’t cast yet and told me what note it would ring. She was right.',
    call: 'Mind your ears!',
  },
]
const greetings = {
  clear: 'Beautiful light today. You can see the seams in the sky.',
  rain: 'You’re soaked! Come in out of the rain.',
  wind: 'Hold on to that scarf. The wind stole my hat twice today.',
  snow: 'The snow muffles every step. I barely heard you coming.',
  ash: 'Ash in my tea again. Keep your water bottle corked.',
  mist: 'Even our lamplighters go out in pairs when the mist rolls in.',
}
// Navigation grids and dialogue are transient. The campaign keeps just the
// current stride, goal and errand for each resident that actually moved.
const neighborhoods = new WeakMap()
let streetTerrain
export function useStreetTerrain(read){streetTerrain=read}
const residents = new WeakMap()
export function invalidateStreets(zone) {
  if (!neighborhoods.delete(zone)) return
  for (const o of zone.objects) if (o.resident) residents.delete(o)
}
const step = 8, cols = Math.floor(W / step) + 1, rows = Math.floor(H / step) + 1
const cellX = cell => (cell % cols) * step - W / 2
const cellY = cell => Math.floor(cell / cols) * step - H / 2
const xIndex = x => Math.max(1, Math.min(cols - 2, Math.round((x + W / 2) / step)))
const yIndex = y => Math.max(1, Math.min(rows - 2, Math.round((y + H / 2) / step)))
const facing = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 0 : 2)

// Object IDs are local to a planet. Never create records in this reader:
// drawing neighboring regions can generate them only in the browser.
const walkKey = (zone, e) => zone.seed + '/' + e.id
export function restoreResidents(s, zone, rebuilt = false) {
  if (!s.townWalks) return
  for (const e of zone.objects) {
    if (!e.resident || e.guest || !e.id) continue
    const m = s.townWalks[walkKey(zone,e)]
    if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y) || Math.abs(m.x)>W/2 || Math.abs(m.y)>H/2) continue
    // A newly placed house can occupy a previously valid street.
    if (rebuilt && occupiedBase(zone,m.x,m.y)) continue
    e.x=m.x; e.y=m.y; e.facing=m.facing; e.walking=m.walking; e.activity=m.activity
  }
}

function streets(zone) {
  if (neighborhoods.has(zone)) return neighborhoods.get(zone)
  const walls = new Uint8Array(cols * rows)
  for (let i = 0; i < walls.length; i++) {
    if (i < cols || i >= walls.length - cols || i % cols === 0 || i % cols === cols - 1 ||
        (!zone.continent && (cellX(i) / 216) ** 2 + (cellY(i) / 131) ** 2 > 1)) walls[i] = 1
  }
  const places = {}
  for (const o of zone.objects) {
    if (o.gone) continue
    places[o.kind] ??= []
    places[o.kind].push(o)
    const shapes = basesOf(o) || (!o.resident && ['villager', 'angel', 'letter'].includes(o.kind)
      ? [{r:10, span:0, dx:0, lift:3}] : [])
    for (const {r, span, dx, lift} of shapes) {
      const x = o.x+dx, y = o.y-lift, w = r+span+6
      for (let j = yIndex(y-r-6); j <= yIndex(y+r+6); j++) {
        for (let i = xIndex(x-w); i <= xIndex(x+w); i++) {
          const k = j * cols + i
          if (baseDistance(cellX(k)-x, (cellY(k)-y)*1.6, span) < (r+6)**2) walls[k] = 1
        }
      }
    }
  }
  const population = places.villager?.filter(o => o.resident).length ?? 0
  const map = { zone, walls, places, population, queue: new Int16Array(walls.length), parent: new Int16Array(walls.length), nextCall: 0 }
  map.terrain=streetTerrain?.(zone,walls.length)
  neighborhoods.set(zone, map)
  return map
}

function openCell(map,n) {
  const {walls,zone}=map
  if (!Number.isInteger(n) || n<0 || n>=walls.length) return false
  // Cache river and ledge collisions only for squares visited.
  if (!walls[n] && zone.worldSeed != null) walls[n] = terrainBlock(zone,cellX(n),cellY(n),map.terrain,n) ? 1 : 2
  return walls[n] !== 1
}

// Plan only when starting a new errand. A blocked destination falls back to
// the closest reachable point, so villagers never keep pushing into a wall.
function route(map, e, x, y) {
  const { parent, queue } = map
  const first = xIndex(e.x) + cols * yIndex(e.y)
  parent.fill(-1)
  parent[first] = first
  queue[0] = first
  let end = 1, best = first, score = Infinity
  for (let pos = 0; pos < end; pos++) {
    const k = queue[pos]
    const d = (cellX(k) - x) ** 2 + (cellY(k) - y) ** 2
    if (d < score) { score = d; best = k }
    if (d <= step ** 2 / 2) break
    for (const n of [k + 1, k - 1, k + cols, k - cols]) {
      if (parent[n] !== -1 || !openCell(map,n)) continue
      queue[end++] = n
      parent[n] = k
    }
  }
  const path = []
  for (let k = best; k !== first; k = parent[k]) path.push(k)
  return path
}

// Visiting patrols can use the same streets without becoming saved residents.
export function streetRoute(zone,from,to){
  return route(streets(zone),from,to.x,to.y).map(k=>({x:cellX(k),y:cellY(k)}))
}

const placeKey = o => o ? o.id ?? [o.kind,o.x,o.y].join('/') : null
function resume(game, e, p, map) {
  const key = e.id && walkKey(game.zone,e)
  const saved = key && game.s.townWalks?.[key]
  p.walk = saved && saved.x===e.x && saved.y===e.y ? saved : {}
  if (key) (game.s.townWalks ??= {})[key] = p.walk
  const {trip,target,next,goal} = p.walk
  if (!Number.isSafeInteger(trip)) return
  p.trip = trip
  p.alarm = p.walk.alarm
  p.target = target && game.zone.objects.find(o=>placeKey(o)===target && !o.gone)
  if (!Number.isInteger(goal) || goal<0 || goal>=map.walls.length) return
  // Finish the exact partial step before planning the rest. Rounding the
  // moving actor to a grid square would sometimes make it turn around.
  if (openCell(map,next) && Math.hypot(cellX(next)-e.x,cellY(next)-e.y)<=step*2) {
    p.route=route(map,{x:cellX(next),y:cellY(next)},cellX(goal),cellY(goal))
    p.route.push(next)
  } else p.route=route(map,e,cellX(goal),cellY(goal))
}

function profile(game, e) {
  const identity=e.citizen?.variant
  if (residents.has(e) && residents.get(e).identity===identity) return residents.get(e)
  const base = people[(e.resident - 1) % people.length]
  const person = e.duty ? {...base,...e.duty,trade:e.duty.name} : base
  const objects = game.zone.objects
  const index = objects.indexOf(e)
  const duplicate = objects.slice(0, index).some(o => o.resident === e.resident)
  const id = (e.guest||e.civic) && identity!=null ? identity : hash(game.zone.seed, e.resident, index)
  const homes=objects.filter(o=>o.kind==='house'&&!o.gone)
  const home=homes[id%homes.length]
  const p = {
    id, identity, address:home?'door '+(homes.indexOf(home)+1):'the travelers’ lodge', person, name: e.citizen?.name || person.names[duplicate ? 1 : 0], homeX: home?.x ?? e.homeX ?? e.x, homeY: home?home.y+19:e.homeY ?? e.y,
    slot: objects.slice(0, index).filter(o => o.resident).length,
    nextCall: 0, near: false, route: [], trip: 0,
  }
  residents.set(e, p)
  return p
}

// A resident chooses the next stop from this district, not a repeating
// waypoint list. Use the same roll on the predicted and authoritative games.
const commons = ['bench','well','fountain','inn','bakery','garden','awning']
const checkpoints = ['gate','lantern','bank','tower','sign','fountain','well']
function chooseStop(map,e,p,sites,n) {
  const options=sites.flatMap(k=>map.places[k]??[]).filter(o=>!o.gone)
  const fresh=options.filter(o=>o!==p.target && placeKey(o)!==p.walk.previous)
  const choices=fresh.length ? fresh : options.filter(o=>o!==p.target)
  if (!choices.length) return options[0]
  // Favor meaningful walks over shuffling between neighboring doorsteps.
  const farther=choices.filter(o=>distance(e,o)>44)
  const pool=farther.length ? farther : choices
  return pool[n%pool.length]
}

function errand(game, e, p, map, shift, sky) {
  const { person, id, homeX, homeY } = p
  const hour = (game.s.minutes % 1440) / 60
  const guard = e.patrol || person.trade === 'Trail guard' || person.trade === 'Sentry'
  // Limit each market visit to six shoppers. In a busy district half of
  // the residents keep working while the first lunch group is out.
  const busy = map.population > 6 && map.places.market?.length === 1
  const early = p.slot < 6
  let activity, sites
  const alarm=game.zone.alarm||''
  const alerted=p.alarm!==alarm
  p.alarm=alarm
  if (e.patrol||e.sentry) {
    activity=hour<5||hour>=21?'Night watch':'On patrol'
    sites=person.sites
  } else if (alarm) {
    activity='Sheltering'
    sites=['house','inn','bank','chapel','tower','bakery','guild']
  } else if (sky === 'rain' || ((sky === 'snow' || sky === 'ash') && (shift + id) % 3 === 0)) {
    activity = 'Sheltering'
    sites = ['house', 'market', 'tower', 'ship', 'inn', 'awning', 'bakery']
  } else if (hour < 5 || hour >= 21) {
    activity = guard ? 'Night watch' : 'Resting'
    sites = guard ? person.sites : []
  } else if (hour < 8) {
    activity = 'Breakfast'
    sites = ['fire', 'market', 'bakery']
  } else if (hour >= 12 && hour < 14 && (!busy || early === (hour < 13))) {
    activity = 'At market'
    sites = ['market']
  } else if (!guard && map.fair?.festive && hour>=14 && hour<17 && (!busy || early===(hour<15.5))) {
    activity=map.fair.activity
    sites=map.fair.sites
  } else if (hour >= 17.5 && hour < 18.5 && !guard && map.places.market && (!busy || early === (hour < 18))) {
    activity = 'Packing up'
    sites = ['market']
  } else if (hour >= 18.5) {
    activity = guard ? 'Night watch' : 'Supper'
    sites = guard ? person.sites : ['fire', 'inn', 'bench']
  } else {
    activity = person.work
    sites = person.sites
  }
  p.shift = shift
  // Keep a seat until the next activity. A clock tick should never send
  // somebody wandering out of bed or out from under an awning.
  const settled = ['Resting', 'Sheltering', 'Supper', 'Breakfast', 'Packing up'].includes(activity)
  const same = activity === e.activity
  const onBreak = activity===person.work && e.activity==='Taking a break'
  if (!alerted && (same || onBreak) && (p.route.length || settled || p.walk.pause>0)) return
  e.activity = activity
  p.chat = null
  const n = hash(id, shift, p.trip++)
  const market = sites[0] === 'market' && sites.length === 1
  const watch = activity==='On patrol'||activity==='Night watch'
  const working = activity===person.work && !watch
  if (watch) sites=[...new Set([...sites,...checkpoints])]
  let target=chooseStop(map,e,p,sites,n)
  if (working && same && (n%4===0 || !target || target===p.target || placeKey(target)===p.walk.previous)) {
    // Break up a two-stop commute with a delivery or a visit to the square.
    target=chooseStop(map,e,p,commons,hash(n,11)) ?? target
    if (target && commons.includes(target.kind) && !sites.includes(target.kind)) e.activity='Taking a break'
  }
  if (market && target) {
    const markets=map.places.market.filter(o=>!o.gone)
    target=markets[Math.floor(p.slot/6)%markets.length]
  }
  const seat = p.slot % 6
  let x,y
  if (market && target) {
    x=target.x+(seat%3-1)*24-5
    y=target.y+(seat<3?23:44)
  } else if (target) {
    x=target.x+((settled ? id : n)%5-2)*9
    y=target.y+17+((n>>8)&3)*6
  } else {
    x=homeX+(seat%3-1)*19
    y=homeY+(seat<3?0:14)
  }
  if (!settled && !market && (!target || target===p.target || Math.hypot(e.x-x,e.y-y)<22)) {
    // Sparse settlements still have a neighborhood to explore. Sample
    // around a stable anchor so successive outings cannot drift off-map.
    const radius=watch?120:target?50:84
    const cx=target?.x??e.homeX??homeX,cy=target?.y??e.homeY??homeY
    for (let i=0;i<8;i++) {
      const roll=hash(n,i,27)
      const u=cx+roll%(2*radius+1)-radius,v=cy+(roll>>>16)%radius-Math.floor(radius/2)
      if (Math.hypot(e.x-u,e.y-v)<28 || Math.abs(u)>W/2-step || Math.abs(v)>H/2-step) continue
      if (!openCell(map,xIndex(u)+cols*yIndex(v))) continue
      x=u;y=v;break
    }
  }
  p.route = route(map, e, x, y)
  p.walk.previous = placeKey(p.target)
  p.target = target
  p.walk.pause = settled ? null : p.route.length ? 0 : restTime(e,p)
}

function restTime(e,p) {
  const roll=hash(p.id,p.trip,43)
  if (e.patrol || e.activity==='On patrol'||e.activity==='Night watch') return 1+roll%4
  if (e.activity==='At market') return 8+roll%6
  return 4+roll%9
}

const bargains = [
  ['Five for a pear?', 'It’s the last one!'],
  ['Those are my boots!', 'Then pay the cobbler!'],
  ['Half that price!', 'Take it up with the king!'],
]
// Only one exchange on screen at a time. Keep the actual trader at the
// counter so the player can still reach them during the bustle.
function barter(game, map, e, p, d) {
  const now = game.time
  if (!p.chat && now >= map.nextCall && d < 145 && p.walk.pause>=4) {
    const other = map.places.villager.find(o => {
      const partner=residents.get(o)
      return o!==e && !o.gone && !o.walking && o.activity==='At market' &&
        partner?.walk?.pause>=4 && !partner.near && distance(o,e)<44
    })
    if (other) {
      const reply = residents.get(other)
      const lines = bargains[(p.id + p.trip) % bargains.length]
      p.chat = { other, until: now + 4 }
      reply.chat = { other: e, until: now + 4, line: lines[1] }
      game.pop(e, lines[0], '#fff3bb')
      map.nextCall = now + 14
    }
  }
  const chat = p.chat
  if (!chat) return
  if (now >= chat.until || chat.other.activity !== 'At market') {
    p.chat = null
    return
  }
  e.bargaining = true
  e.chatFacing = facing(chat.other.x - e.x, chat.other.y - e.y)
  if (chat.line && now >= chat.until - 2) {
    game.pop(e, chat.line, '#ffc78a')
    chat.line = ''
  }
}

export function roam(game, e, dt) {
  const p = profile(game, e), map = streets(game.zone)
  if (!p.walk) resume(game,e,p,map)
  // Only the active region ticks. A cached town and one reloaded from disk
  // must spend the same amount of time at each stop.
  if (p.walk.pause>0) p.walk.pause=Math.max(0,p.walk.pause-dt)
  moveResident(game,e,p,map,dt)
  const m=p.walk
  m.x=e.x; m.y=e.y; m.facing=e.facing; m.walking=e.walking
  m.activity=e.activity; m.trip=p.trip; m.target=placeKey(p.target); m.alarm=p.alarm
  m.next=p.route.at(-1)??null; m.goal=p.route[0]??null
}

function moveResident(game, e, p, map, dt) {
  const now = game.time, s = game.s, shift = Math.floor(s.minutes / 30)
  if (map.shift !== shift) {
    map.shift = shift
    map.sky = weather(s)
    map.fair=s.realms&&fair(s)
  }
  if((e.patrol||e.sentry)&&game.zone.alarm==='defend'){
    if(!p.enemy||p.enemy.gone||now>=p.pursueAt||!game.zone.objects.includes(p.enemy)){
      p.enemy=game.zone.objects.filter(o=>o.raid&&!o.gone).sort((a,b)=>distance(e,a)-distance(e,b))[0]
      if(p.enemy)p.route=route(map,e,p.enemy.x,p.enemy.y)
      p.pursueAt=now+1.2;p.alarm='defend';e.activity='Defending'
    }
    guardStrike(game,e,p.enemy,raidKill)
  }else if ((game.zone.alarm||'') !== p.alarm || shift !== p.shift || (!p.route.length && p.walk.pause===0)) errand(game, e, p, map, shift, map.sky)
  const d = distance(e, s)
  e.walking = false
  e.bargaining = false
  if (d < 80 && now >= map.nextCall && now >= p.nextCall) {
    const greeting = d < 32 && !p.near
    const phrase = game.zone.alarm ? (game.zone.alarm==='defend'?'Bandits!':'To shelter!') :
      greeting ? ((s.realms&&realm(s).memory[p.id]?.trust<0)?'Keep away!':'Courier!') : e.activity === 'Sheltering' ? 'Under here!' :
      e.activity === p.person.work && !p.route.length ? p.person.call :
      e.activity === 'Packing up' ? 'Last orders!' : e.activity === 'Supper' ? 'Soup’s on!' : ''
    if (phrase) {
      game.pop(e, phrase, '#fff3bb')
      p.nextCall = now + 22 + p.id % 17
      map.nextCall = now + 7
    }
  }
  // Give the courier time to interact, then carry on. An idle player in a
  // busy intersection should not collect a permanent ring of villagers.
  if (d>=42) delete p.walk.greeting
  p.near = d < 32
  if (p.near && !game.zone.alarm) {
    p.walk.greeting ??= 5 + hash(p.id,p.trip,93)%3
    p.walk.greeting = Math.max(0,p.walk.greeting-dt)
  }
  if (p.near && p.walk.greeting>1e-8 && !game.zone.alarm) {
    e.facing = facing(s.x - e.x, s.y - e.y)
    return
  }
  const cell = p.route.at(-1)
  if (cell == null) {
    e.facing = p.target ? facing(p.target.x - e.x, p.target.y - e.y) : 0
    if (e.activity === 'At market') barter(game, map, e, p, d)
    return
  }
  const dx = cellX(cell) - e.x, dy = cellY(cell) - e.y
  const length = Math.hypot(dx, dy), travel = dt * p.person.speed * (e.activity === 'Sheltering' ? 1.55 : 1)
  const step = length ? Math.min(1, travel / length) : 0
  e.x += dx * step
  e.y += dy * step
  e.walking = step > 0
  e.facing = facing(dx, dy)
  if (length <= travel) {
    p.route.pop()
    if (!p.route.length && p.walk.pause!==null) p.walk.pause=restTime(e,p)
  }
}

// Some locals are devout, others question the rites or keep them for family.
function recollection(c,e,person){
  const memories=[
    'I blow the glass for the temple lamps. Every bubble carries a wish from my apprentices.',
    'I ferry pilgrims for free. I make my living carrying their luggage.',
    'I tend a little garden behind the altar. Every last stem grew from an offering.',
    'My first patrol was a funeral procession. We marched all night to bring a stranger home.',
    'I repair the oldest machines in town. Half of them still print letters addressed to Lowbell.',
    'My mother drew the first map of this place on the lining of her coat. I still wear it.',
    'I cast two bells from a wrecked mailship. One rings on its own whenever a courier arrives.'
  ]
  const voices=[
    'I took my vows with the '+c.faith.replace(/^The /,'')+'. My father was so proud.',
    'My mother swore by the old rites. I still have my doubts.',
    'My sister left the '+c.faith.replace(/^The /,'')+'. We still share supper every week.',
    'I joined the temple for the free supper. Somehow I ended up cooking it.',
    'I’d take a village vote over another decree from the capital.',
    'I sent a petition to the court last year. Do you have a reply for me?'
  ]
  const n=e.citizen.variant
  const memory=c.id===0&&n%2 ? person.line : memories[(e.resident-1)%memories.length]
  return memory+'\n\n'+voices[(n>>>4)%voices.length]
}

export function talk(game, e) {
  const citizen=profile(game,e)
  const { person, name } = citizen
  const s = game.s, p = game.p
  const title = name + ' · ' + (e.citizen?.trade||person.trade)
  const court=culture(s), speaker={...speakerFor(e,'villager'),name}
  const say = (text, buttons) => game.dialog(title, text, buttons, {speaker})
  const village=civicPlace(game.zone)?[['Village',()=>game.emit('panel','village')]]:[]
  if(game.zone.alarm){
    const line=game.zone.alarm==='defend'?'Get the children inside! You can still stop the raiders.':'Leave us in peace! We need those stores for winter.'
    return say(line,[...village,['Leave',()=>{}]])
  }
  if(e.sentry){
    const {army,faith}=cityOrder(game.zone)
    const district=nearestSite(s)
    const orders=district?.v?.rule==='rival'?court.rival:district?.v?.rule==='crown'?'your crown':court.kingdom
    const show=()=>say(army+' · '+orders+'\nWe patrol the gates and defend the streets during raids. Anyone bearing a skull must stay inside the bank refuge.',[
      ...(hasCouncil(game.zone)?[['City hall',()=>councilDialog(game,speaker,show)]]:[]),
      [faith,()=>customs(game,speaker,show)],...village,['Leave',()=>{}]
    ])
    return show()
  }
  const hour = s.minutes % 1440 / 60
  const time = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  if (!Array.isArray(p.friends)) p.friends = []
  const familiar = p.friends.includes(name)
  if (!familiar) {
    p.friends.push(name)
    game.xp(3)
    game.emit('save')
  }
  const sky = weather(s)
  const after = p.boss ? 'I heard the guardian fall. The sky feels a little closer now.' :
    sky === 'clear' && familiar ? court.rumor : greetings[sky]
  const hello = familiar ? 'Good to see you again.' : 'I’m ' + name + '.'
  const note = p.letter ? person.nell : 'Look in ' + game.w.village + ' for a letter tied with yellow ribbon. ' + person.nell
  const tip = (Math.floor(s.minutes / 360) + Number(familiar)) % 2
  const goodbye = ['Goodbye', () => {}]
  const answer = text => say(text, [['Ask more', menu], goodbye])
  function advice(index) {
    say(person.tips[index], [['Another tip', () => advice(1 - index)], ['Ask more', menu], goodbye])
  }
  function affairs(){
    const a=realm(s),id=citizen.id,day=Math.floor(s.minutes/1440)
    const memory=a.memory[id]??={trust:0,last:-1,act:0,hired:false}
    const town=nearestSite(s)
    const options=[]
    const finish=(change,trust,act,text)=>{
      a.rep=Math.min(100,Math.max(-100,a.rep+change))
      memory.last=day;memory.act=act;memory.trust=Math.max(-8,Math.min(8,trust))
      game.train(act===2?'stealth':'diplomacy',12)
      game.emit('save')
      answer(text+'\nStanding '+(change>0?'+':'')+change+' · Trust '+memory.trust)
    }
    const news=a.news[0]
    const gift=localIngredient(s,'flower'),bloom=raw[gift]?.name||'sunleaf'
    const story=memory.hired?'I’m on your crew. Find me in Companions.':
      memory.trust<0?memory.act===3?'I called you a friend. Then you sold our names.':'I saw you take those coins.':
      memory.trust>0?'That '+bloom+' you brought helped my whole household.':'My family could use '+bloom+' for the fever.'
    if(!memory.hired&&memory.last!==day){
      if(memory.trust<0)options.push(['Make amends · 12 crowns',()=>{
        if(s.bag.coin<12)return answer('My family is still out of pocket.')
        game.gain('coin',-12)
        finish(3,0,4,'You’ve made good on the debt. We can start over.')
      }])
      else{
        options.push(['Give '+bloom,()=>{
          if(!s.bag[gift])return answer('Gather '+bloom+' in the wild or try the local market.')
          game.gain(gift,-1)
          finish(2,memory.trust+1,1,'I’ll steep these tonight. Thank you, Courier.')
        }])
        options.push([memory.trust>=2?'Betray family · 9 crowns':'Steal purse · 3 crowns',()=>{
          const betrayed=memory.trust>=2
          game.gain('coin',betrayed?9:3)
          finish(betrayed?-18:-8, -3, betrayed?3:2, betrayed?'You sold our names to the collectors. I’ll warn the market.':'You stole my purse! The merchants will hear about this.')
        }])
      }
    }
    if(!memory.hired&&memory.trust>=2)options.push(['Recruit · 32 crowns',()=>{
      if(hire(game,citizen)){memory.hired=true;game.emit('save')}
    }])
    const event=fair(s)
    options.push(['Local news',()=>answer((news?.line||court.rumor)+'\n\n'+event.name+' in '+event.host.name+
      ' · Day '+event.day+' of 3. We gather on day 3 at 14:00 if the weather holds. Your pledge goes through Realm → Reports.')],['Back',menu])
    say(story+'\nI live at '+citizen.address+' near '+town.name+'.\nTrust '+memory.trust+' · '+a.name+' standing '+a.rep+
      (memory.hired?'':memory.last===day?'\nVisit again tomorrow.':'\nTwo favors earn a chance to recruit me.'),options)
  }
  function menu() {
    const festival=s.realms&&fair(s)
    const detail=festival?.festive?'Today is '+festival.name+'! '+court.custom:after
    say(`${time}, Courier. ${hello} ${detail}`, [
      ...portJob(game,e,menu),
      ...(e.folk?[['About '+game.zone.placeName,()=>answer(islandTowns[e.folk].story)]]:[]),
      ['Your story', () => answer(e.citizen ? recollection(court,e,person) : person.line)],
      ['Any advice?', () => advice(tip)],
      Number.isInteger(s.frontier)?['About this world', () => answer(game.w.tip)]:['About Nell', () => answer(note)],
      ...(s.realms?[['Family & favors',affairs]]:[]),
      ...letterOption(game,speaker,menu),
      ['Faith & crown',()=>customs(game,speaker,menu)],
      ...village,
      goodbye,
    ])
  }
  e.facing = facing(s.x - e.x, s.y - e.y)
  e.walking = false
  menu()
}

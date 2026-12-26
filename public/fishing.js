import { icon } from './art/icons.js'
import { worlds } from './lore.js'
import { distance, hash, random } from './world.js'

// Each page of the field guide belongs to one realm. Position on a page
// determines rarity. Keep those positions stable across exported saves.
const guide = [
  ['Pollen minnow', 8, 'A shoal can turn a pond the color of honey.'],
  ['Orchard perch', 19, 'It waits under low branches for fallen fruit.'],
  ['Ribbon koi', 34, 'Two golden fins trail behind it like a very long scarf.'],
  ['Postmaster pike', 67, 'Carried a letter all the way upstream in its teeth.'],
  ['Kiln goby', 11, 'It sleeps on a pillow of warm stone.'],
  ['Pepper bream', 23, 'Sparks fly from its gills when it sneezes.'],
  ['Scoria eel', 53, 'Smiths used to mistake its eggs for hot coals.'],
  ['Ironjaw gar', 87, 'One bite left a permanent dent in the town bell.'],
  ['Cloud dace', 13, 'Its scales hold a drop of the morning sky.'],
  ['Halo trout', 29, 'A ring of light hangs above its dorsal fin.'],
  ['Kite ray', 52, 'Angels taught it to glide between pools.'],
  ['Cathedral sturgeon', 95, 'It keeps time with the bells of Aureole.'],
  ['Wick smelt', 9, 'It glows just long enough to light a match.'],
  ['Hollow bass', 32, 'An echo bubbles up behind every fin stroke.'],
  ['Velvet angler', 44, 'Its lure looks exactly like a yellow kitchen window.'],
  ['Lowbell oarfish', 134, 'Thirty-one points of light run down its back.'],
]
const rarity = ['Common', 'Uncommon', 'Rare', 'Legendary']
const value = [3, 5, 10, 22]
const dishes = [
  ['Grilled fillet', 18], ['Crisp skewers', 24], ['Salt roast', 30], ['Feast platter', 40], ['Glow stew', 48],
]
const level = xp => 1 + Math.floor(Math.sqrt(xp / 24))
const hasFire = game => game.zone.objects.some(o => o.kind === 'fire' && !o.gone && distance(o, game.s) < 35)
const total = list => list.reduce((sum, n) => sum + n, 0)
const tabs = new WeakMap()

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
  return s.fishing
}

function open(game, tab) {
  tabs.set(game, tab)
  game.emit('panel', 'fish')
}

// A choice can settle only once. This also prevents double taps from landing
// the same fish or cooking a second portion from an old menu.
function choices(options) {
  let used = false
  return options.map(([name, select]) => [name, () => {
    if (used) return
    used = true
    select()
  }])
}

const casts = [
  ['A silver wake cuts from the middle toward the reeds. Drop the hook ahead of it.', 'The reeds'],
  ['A shadow leaves the reeds and heads for the rocks. Aim just ahead of its nose.', 'The rocks'],
  ['Two little wakes are racing in from opposite banks. Cast where they meet.', 'The middle'],
  ['The sun has warmed the stones. A bright tail flicks between them.', 'The rocks'],
  ['A ring spreads out from the deepest point, halfway between both banks.', 'The middle'],
  ['A stalk moves against the wind. Something is feeding among the roots.', 'The reeds'],
]
const bites = [
  ['The line hums like a harp string. Another tug will snap it.', 'Give slack'],
  ['The fish is swimming toward you. Loose line coils on the water.', 'Reel in'],
  ['The float barely trembles. The fish is still tasting the bait.', 'Wait'],
  ['The float sinks and the line goes limp. Take up the loose line.', 'Reel in'],
  ['A sudden dive bends the hook. Let the fish run a little.', 'Give slack'],
  ['Tiny nibbles, then a pause. Let it take a proper bite.', 'Wait'],
]

export function fish(game) {
  if (game.ground !== 'water') return game.emit('toast', 'Wade into a pool to cast.')
  const s = game.s, f = s.fishing
  const cast = ++f.casts
  const rng = random(hash(s.seed, s.r, s.i, s.j, cast, 184))
  const place = casts[Math.floor(rng() * casts.length)]
  const hook = bites[Math.floor(rng() * bites.length)]
  let retry = f.rod
  game.emit('save')
  function ask(stage, hint = '') {
    const [clue, answer] = stage === 1 ? place : hook
    const options = stage === 1 ? ['The reeds', 'The middle', 'The rocks'] : ['Reel in', 'Wait', 'Give slack']
    const solve = choice => {
      if (cast !== f.casts || game.ground !== 'water') return
      if (choice !== answer) {
        if (retry) {
          retry = false
          ask(stage, 'The spring rod bends and holds. Try again.\n\n')
        } else {
          game.dialog('Slipped away', `The water settles. The right move was “${answer}”.`, choices([
            ['Cast again', () => fish(game)], ['Pack up', () => {}],
          ]))
        }
      } else if (stage === 1) {
        game.sound('ui')
        ask(2)
      } else {
        land(game, rng)
      }
    }
    game.dialog(stage === 1 ? 'Read the water' : 'On the line', hint + clue,
      choices(options.map(name => [name, () => solve(name)])))
  }
  ask(1)
}

function land(game, rng) {
  const s = game.s, f = s.fishing
  const boost = (f.rod ? .045 : 0) + Math.min(.09, (level(f.xp) - 1) * .012)
  const roll = rng()
  const rank = roll < .045 + boost ? 3 : roll < .18 + 1.5 * boost ? 2 : roll < .5 + boost ? 1 : 0
  const id = s.r * 4 + rank
  const [name, length, lore] = guide[id]
  const size = Math.round(length * (.75 + rng() * .65))
  const record = !f.caught[id] ? 'New species' : size > f.best[id] ? 'New record' : rarity[rank]
  const xp = 8 + rank * 4
  f.held[id]++
  f.caught[id]++
  f.best[id] = Math.max(size, f.best[id])
  f.xp += xp
  game.xp(3 + rank)
  game.sound(rank === 3 ? 'level' : 'loot')
  game.emit('save')
  game.dialog(name, `${record} · ${size} cm · +${xp} fishing XP\n\n${lore}`, choices([
    ['Cast again', () => fish(game)], ['View catch', () => open(game, 'Catch')], ['Done', () => {}],
  ]))
}

export function cook(game) {
  const f = game.s.fishing
  if (!hasFire(game)) return game.emit('toast', 'Stand by a campfire to cook.')
  if (!total(f.held)) return game.dialog('The pan is empty', 'Wade into a pool and cast a line. Bring a fish back to any campfire to pack a meal for the road.')
  const options = []
  f.held.forEach((n, id) => {
    if (n) options.push([`${guide[id][0]} × ${n}`, () => recipe(game, id)])
  })
  game.dialog('Camp kitchen', 'Choose one fish to cook. Rare catches make heartier meals.', choices(options))
}

function recipe(game, id) {
  const s = game.s, f = s.fishing, rank = id % 4
  const stew = () => level(f.cooking) >= 2 && s.bag.shroom && s.bag.flower
  function prepare(dish) {
    if (!hasFire(game) || !f.held[id] || (dish === 4 && !stew())) return
    if (dish === 4) {
      game.gain('shroom', -1)
      game.gain('flower', -1)
    }
    f.held[id]--
    f.meals[dish]++
    f.cooking += 12 + dish * 3
    game.xp(4)
    game.sound('loot')
    game.emit('save')
    game.dialog('Packed for the road', `${dishes[dish][0]} · +${dishes[dish][1]} HP\n+${12 + dish * 3} cooking XP`, choices([
      ['View meals', () => open(game, 'Meals')],
      ...(total(f.held) ? [['Cook another', () => cook(game)]] : []),
      ['Done', () => {}],
    ]))
  }
  const options = [[`${dishes[rank][0]} · +${dishes[rank][1]} HP`, () => prepare(rank)]]
  if (stew()) options.push(['Glow stew · +48 HP', () => prepare(4)])
  options.push(['Back', () => cook(game)])
  game.dialog(guide[id][0], 'Roast one fish over the coals. At cooking level 2, add one glowshroom and one sunleaf for glow stew.', choices(options))
}

function makeRod(game) {
  const s = game.s
  if (s.fishing.rod || s.bag.wood < 3 || s.bag.ore < 1) return
  game.gain('wood', -3)
  game.gain('ore', -1)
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
  const n = node('div', 'row'), info = node('div', 'info', label), pic = icon(img)
  if (img === 'fish') pic.style.filter = `hue-rotate(${(id % 4) * 21 - Math.floor(id / 4) * 93}deg)`
  info.append(node('div', 'desc', detail))
  n.append(pic, info)
  if (action) n.append(action)
  return n
}

export function fishPanel(game, body, show) {
  const s = game.s, f = s.fishing, tab = tabs.get(game) || 'Catch'
  const nav = node('div', 'tabs')
  for (const name of ['Catch', 'Meals', 'Journal']) {
    nav.append(button(name, () => { tabs.set(game, name); show() }, false, name === tab ? 'current' : ''))
  }
  const progress = (name, xp) => `${name} Lv. ${level(xp)} · ${xp}/${24 * level(xp) ** 2} XP`
  body.append(nav, node('div', 'price', progress('Fishing', f.xp) + '   ·   ' + progress('Cooking', f.cooking)))
  if (tab === 'Catch') {
    if (game.ground === 'water') body.append(button('Cast a line', () => fish(game), false, 'action primary'))
    else body.append(node('p', '', 'Wade into the pool southeast of Moth and use the action button to fish. A handline is enough.'))
    const rod = f.rod ? null : button('Craft', () => { makeRod(game); show() }, s.bag.wood < 3 || s.bag.ore < 1)
    body.append(row(f.rod ? 'star' : 'hammer', f.rod ? 'Spring rod equipped' : 'Spring rod',
      'One retry per cast and better odds of rare fish.' + (f.rod ? '' : ` Wood ${s.bag.wood}/3 · Ore ${s.bag.ore}/1`), rod))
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
      body.append(row('fish', `${guide[id][0]} × ${n}`, rarity[id % 4], sell, id))
    })
  } else if (tab === 'Meals') {
    body.append(row('fire', 'Camp kitchen', 'Stand by a fire with a fresh catch to cook a meal.',
      button('Cook', () => cook(game), !hasFire(game) || !total(f.held))))
    body.append(node('h3', '', `${total(f.meals)} meals · ${s.hp}/${game.max} HP`))
    f.meals.forEach((n, id) => {
      if (!n) return
      const [name, hp] = dishes[id]
      const eat = button('Eat', () => {
        if (s.hp >= game.max || !f.meals[id]) return
        f.meals[id]--
        game.heal(Math.min(hp, game.max - s.hp))
        game.emit('save')
        show()
      }, s.hp >= game.max)
      body.append(row('heart', `${name} × ${n}`, `Restores ${hp} HP`, eat))
    })
  } else {
    body.append(node('h3', '', `${f.caught.filter(Boolean).length}/${guide.length} species · ${total(f.caught)} caught`))
    guide.forEach(([name, , lore], id) => {
      if (id % 4 === 0) body.append(node('h3', '', worlds[id / 4].name))
      const caught = f.caught[id]
      body.append(row(caught ? 'fish' : 'moon', caught ? name : 'Undiscovered',
        caught ? `${rarity[id % 4]} · Best ${f.best[id]} cm · ${caught} caught. ${lore}` : rarity[id % 4], null, id))
    })
  }
}

// The field guide and the wiki use the same species and recipe records.
export { guide as fishGuide, rarity as fishRarity, value as fishValue, dishes }

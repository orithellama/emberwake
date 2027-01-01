import {localYield,raw} from './harvests.js'
import {skillThreshold} from './progression.js'

// The same spot always has the same puzzle, even if the player leaves or
// loads a save. Individual sites pay once. Each kind adds a page to the book.
const routes = {
  caravan: {
    name: 'Caravan', skill: 'wood', shortcut: 'Cut a new axle',
    places: ['Thistle & Sons', 'The Seven Wagons', 'The Scarlet Convoy'],
    opening: 'A wagon carrying winter coats lists badly. The axle creaks. Its two baskets must balance before the caravan can set off.',
    challenge(n) {
      const left = 5 + n % 6, right = 1 + (n >> 4) % 4, missing = left - right
      return {
        text: `The left basket weighs ${left} stones. The right weighs ${right}. Which parcel goes on the right?`,
        answers: [missing, missing + 2, left + right + 1].map(x => x + (x === 1 ? ' stone' : ' stones')),
        hint: 'Subtract the weight on the right from the weight on the left.',
      }
    },
    done: 'The cart rolls on. From the last wagon, a child in a coat two sizes too big waves both sleeves at you.',
    loot: { wood: 4, coin: 14 },
    fragment: 'Dear little bird, I tried to send you a map.',
  },
  observatory: {
    name: 'Observatory', skill: 'craft', shortcut: 'Fix the gears',
    places: ['The Tin Telescope', 'Pilgrim’s Eye', 'Evensong Dome'],
    opening: 'The astronomer has gone blind. She asks you to turn her great brass telescope until it catches the sound of the morning star.',
    challenge(n) {
      const directions = ['North', 'East', 'South', 'West']
      const start = n % 4, turns = 1 + (n >> 5) % 3
      return {
        text: `Start facing ${directions[start].toLowerCase()}. Turn clockwise by ${turns} quarter-turn${turns === 1 ? '' : 's'}. Where does the lens point?`,
        answers: [turns, 0, turns % 3 + 1].map(step => directions[(start + step) % 4]),
        hint: 'The dial runs north, east, south, west, then north again.',
      }
    },
    done: 'The great lens sings a clear high note. The astronomer laughs. “Still a little flat after all these years.”',
    loot: { crystal: 2, coin: 8 },
    fragment: 'By morning the stars had moved and every line was wrong.',
  },
  shipwreck: {
    name: 'Shipwreck', skill: 'ore', shortcut: 'Split the iron hatch',
    places: ['Wreck of the Swift', 'The Salt Finch', 'The Lost Meridian'],
    opening: 'A tiny metal voice under the hull asks for help. Three salvage hatches remain intact. One opens into the engine room.',
    challenge(n) {
      const doors = ['Brass', 'Iron', 'Copper']
      const first = doors[n % 3], second = doors[(n + 1) % 3], last = doors[(n + 2) % 3]
      return {
        text: `The log marks the ${first.toLowerCase()} hatch as the hold. A spoon is stamped on the ${second.toLowerCase()} hatch. Which hatch leads to the engine?`,
        answers: [last, first, second], hint: 'A spoon marks the galley. Rule out the kitchen and the hold.',
      }
    },
    done: 'The mailship’s clockwork cat springs free. It brings you three bolts, a glowing bearing and a small dead battery.',
    loot: { ore: 3, crystal: 1 },
    fragment: 'So I took the thread out of my coat, one stitch at a time.',
  },
  sanctuary: {
    name: 'Sanctuary', skill: 'fire', shortcut: 'Kindle sacred fire',
    places: ['The Quiet Hearth', 'Chapel of Embers', 'The Three Wicks'],
    opening: 'The hearth keeper hands you a taper. Three candles stand in a row. At this hour the travelers’ blessing begins with the middle flame.',
    challenge(n) {
      const colors = ['Gold', 'Rose', 'Blue']
      const left = colors[n % 3], middle = colors[(n + 1) % 3], right = colors[(n + 2) % 3]
      return {
        text: `${left} stands left of ${middle}. ${right} stands right of ${middle}. Which flame do you light first?`,
        answers: [middle, left, right], hint: 'Choose the candle that has a neighbor on both sides.',
      }
    },
    done: 'The hearth keeper passes the light along. Every traveler in the room moves over a little to make space for one more.',
    loot: { potion: 2 }, rest: true,
    fragment: 'I laid it over every road that brought me somewhere kind.',
  },
  graveyard: {
    name: 'Graveyard', skill: 'gather', shortcut: 'Read the grave flowers',
    places: ['Orchard of Names', 'The Hushed Acre', 'Westward Stones'],
    opening: 'A ghost waits beside a blank headstone. She remembers the first letter of each line of a song her mother sang for her.',
    challenge(n) {
      const songs = [
        ['May', 'Morning lifts the veil.\nAll the sparrows rise.\nYou are still asleep.'],
        ['Pip', 'Petals cross the bay.\nIn the quiet water,\nPaper boats turn home.'],
        ['Sol', 'Sail the silver river.\nOver fields of stars,\nLove will call you home.'],
      ]
      const index = n % songs.length
      return {
        text: songs[index][1] + '\n\nWhat was her name?',
        answers: [0, 1, 2].map(i => songs[(index + i) % 3][0]),
        hint: 'Read the three capital letters down the left side.',
      }
    },
    done: 'Her name shines on the stone. The ghost finishes the song and leaves a little bouquet tucked under your belt.',
    loot: { flower: 5, crystal: 1 },
    fragment: 'The whole thing fit inside the pocket of a child’s coat.',
  },
  oasis: {
    name: 'Oasis', skill: 'fish', shortcut: 'Follow the shoal',
    places: ['Mirrorwater', 'The Blue Well', 'Singing Reeds'],
    opening: 'A shoal of glass minnows waits in a pool cut off from the spring. The sluice has a wheel with three settings.',
    challenge(n) {
      const start = 2 + n % 5, end = start + 3 + (n >> 4) % 4
      return {
        text: `The wheel doubles each turn’s mark. Its last marks read ${start}, ${start * 2}, ${start * 4}. Which mark comes next?`,
        answers: [start * 8, start * 6, end * 4 + 1].map(String),
        hint: 'Double the final number, just as the first two doubled.',
      }
    },
    done: 'The gate lifts. The minnows pour through in a bright ribbon. The keeper fills your flask with sweet spring water.',
    loot: { shroom: 4, potion: 1 }, rest: true,
    fragment: 'When I was afraid, I ran the little roads through my fingers.',
  },
  watchpost: {
    name: 'Watchpost', skill: 'combat', shortcut: 'Signal the patrol',
    places: ['Hawk’s Rest', 'The High Lookout', 'Lantern Ridge'],
    opening: 'A distant courier is lost in the fog. The last watchman scratched a signal code into the wood beneath the shutters.',
    challenge(n) {
      const short = 2 + n % 4, long = 1 + (n >> 3) % 3
      const count = short + 3 * long
      return {
        text: `A short flash lasts one beat. A long flash lasts three. The home signal uses ${short} short and ${long} long. How many beats of light?`,
        answers: [count, short + long, count + 1].map(String),
        hint: 'Count three beats for each long flash, then add the short ones.',
      }
    },
    done: 'Two taps answer from the fog. A battered mailboat dips its wings and turns toward home.',
    loot: { coin: 20, ore: 2 },
    fragment: 'Most of them led back to our kitchen.',
  },
  fair: {
    name: 'Fair', skill: 'craft', shortcut: 'Spot the marked cup',
    places: ['The Moonlit Midway', 'The Penny Fair', 'The Paper Carnival'],
    opening: 'A child in a paper crown invites you to play the shell game. “One little bell, three cups. Ready?”',
    challenge(n) {
      const colors = ['Red', 'Gold', 'Blue']
      const a = colors[n % 3], b = colors[(n + 1) % 3], c = colors[(n + 2) % 3]
      const follows = Boolean(n & 8)
      return {
        text: `The bell starts in ${a}. Swap the contents of ${a} and ${b}. Then swap ${follows ? b : a} and ${c}. Which cup holds the bell?`,
        answers: follows ? [c, a, b] : [b, a, c],
        hint: `After the first swap, the bell is in ${b}. Does that cup take part in the second swap?`,
      }
    },
    done: 'The child crowns you champion. For a moment every stall on the midway rings its little bell.',
    loot: { coin: 26, shroom: 2 },
    fragment: 'I’ve left the last stitch for you.\n\nAll my love, Nell',
  },
}

const kinds = Object.keys(routes)
const skills = { wood: 'Woodcutting', craft: 'Crafting', ore: 'Mining', fire: 'Firemaking', gather: 'Herbalism', fish: 'Fishing', combat: 'Combat' }
const labels = { wood: 'heartwood', coin: 'crowns', crystal: 'aether', ore: 'star ore', potion: 'tonic', flower: 'sunleaf', shroom: 'glowshrooms' }

function stamps(s) {
  return new Set(Object.values(s.discoveries || {}).map(site => site?.kind).filter(kind => Object.hasOwn(routes, kind)))
}

export function fieldbookData(game) {
  const found = stamps(game.s)
  const text = kinds.map(kind => found.has(kind) ? routes[kind].fragment : '… ' + routes[kind].name + ' …').join('\n')
  const note = found.size === kinds.length
    ? 'Letter restored · +24 mastery XP in all four weapon styles.'
    : 'Finish one encounter of each kind to restore Nell’s letter and earn 24 XP in each weapon style.'
  const sites=kinds.map(kind=>{
    const {name,skill,opening,loot,shortcut,fragment,rest}=routes[kind]
    const xp=skill==='fish'?game.s.fishing?.xp:game.s.skill[skill]
    const rewards=Object.entries(loot).map(([key,n])=>n+' '+labels[key])
    rewards.push('16 '+skills[skill]+' XP')
    if(rest)rewards.push('Full heal')
    return {kind,name,opening,rewards,shortcut,skill:skills[skill],xp:xp||0,
      fragment:found.has(kind)?fragment:''}
  })
  return {sites,title:`Fieldbook · ${found.size}/${kinds.length}`,text,note,found:found.size}
}

export function fieldbook(game) {
  game.emit('panel','fieldbook')
}

// Hearsay from a city guard and a visit to the encounter must give the
// landmark the same name, without loading a remote region to preview it.
export function landmark(s,kind,id){
  if(!Object.hasOwn(routes,kind))return
  let seed=s.seed>>>0
  for(const c of String(id))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0
  return {name:routes[kind].places[(seed>>>12)%routes[kind].places.length],seed}
}

export function discover(game, o) {
  const s = game.s, kind = o.encounter, id = o.id
  if (!Object.hasOwn(routes, kind)) return
  const site = routes[kind]
  if (!s.discoveries || typeof s.discoveries !== 'object' || Array.isArray(s.discoveries)) s.discoveries = {}
  const {name,seed}=landmark(s,kind,id)
  const host = {observatory:'Astronomer',sanctuary:'Hearth keeper',graveyard:'Restless spirit',fair:'Paper prince'}[kind]
  const speaker = host && {name:host,role:kind==='sanctuary'?'chapel':kind==='graveyard'?'angel':'villager',variant:seed%4}
  const show = (text,buttons,phase='Complete') => game.dialog(name,text,buttons,
    {speaker,scene:{kind,label:site.name,phase}})
  const question = site.challenge(seed >>> 1)
  const book = ['Fieldbook', () => fieldbook(game)]
  const exit = ['Leave', () => {}]
  if (Object.hasOwn(s.discoveries, id)) {
    show(site.done + '\n\nDiscovery complete.', [book, exit])
    return
  }

  const skill = skills[site.skill]
  const experienced = () => (site.skill === 'fish' ? s.fishing?.xp : s.skill[site.skill]) >= skillThreshold(2)
  function resolve(special) {
    if (game.s !== s || Object.hasOwn(s.discoveries, id) || (special && !experienced())) return
    const found = stamps(s), fresh = !found.has(kind)
    s.discoveries[id] = { kind, special }
    const loot = localYield(s,site.loot)
    if (special) loot.coin = (loot.coin || 0) + 10
    for (const [k, n] of Object.entries(loot)) game.gain(k, n)
    const reward = Object.entries(loot).map(([k, n]) => `+${n} ${raw[k]?.name||labels[k]}`)
    if (site.rest && s.hp < game.max) {
      game.heal(game.max - s.hp)
      reward.push('Health restored')
    }
    if (site.skill === 'fish') s.fishing.xp += 16
    game.xp(16, site.skill === 'fish' ? undefined : site.skill)
    reward.push(`+16 ${skill} XP`)
    if (fresh && found.size + 1 === kinds.length) {
      for (const id of ['swordsmanship','archery','magic','marksmanship'])game.train(id,24)
      reward.push('Letter restored · +24 XP in every weapon style')
    } else if (fresh) reward.push(`Letter fragment ${found.size + 1}/${kinds.length}`)
    game.sound(fresh ? 'level' : 'loot')
    game.emit('save')
    show(site.done + '\n\n' + reward.join(' · '), [book, ['Continue', () => {}]])
  }
  function puzzle(hint = false) {
    const options = [0, 1, 2].map(n => {
      const i = (n + (seed >>> 8)) % 3
      return [question.answers[i], () => i === 0 ? resolve(false) : puzzle(true)]
    })
    show(question.text + (hint ? '\n\n' + question.hint : ''), options,hint?'Try again':'Puzzle')
  }
  const options = [['Take a look', () => puzzle()]]
  if (experienced()) options.push([site.shortcut + ' · +10 crowns', () => resolve(true)])
  options.push(book, exit)
  const bonus=experienced() ? skill+' Lv. 2 · Shortcut ready' : skill+' Lv. 2 unlocks “'+site.shortcut+'”.'
  show(site.opening + '\n\n' + bonus, options,'Encounter')
}

import {citizenSprite,livery} from './citizens.js'
import {folkStyle} from './island-folk.js'

// Compose props once per actor frame. The completed sprite goes through the
// regular depth, picking and batching paths, including on the low preset.
const composites = new WeakMap()
const ink = '#24172f', plum = '#633147', oak = '#b15b47'
const cream = '#fff5bd', red = '#e54c51'
const chores = {
  'Blowing glass': 'glass', 'Hauling cargo': 'crate', 'Tending beds': 'water',
  'On patrol': 'watch', 'Night watch': 'watch', 'Mending tools': 'hammer',
  'Surveying': 'map', 'Tuning bells': 'bell', Breakfast: 'eat', Supper: 'eat',
  'At market': 'basket', 'Packing up': 'crate', Resting: 'sleep', Sheltering: 'umbrella'
}
const service = { inn: 'drink', bakery: 'eat', library: 'map', guild: 'map', forge: 'hammer', chapel: 'bell', tower: 'glass' }
function task(o, game, m) {
  if (o.sentry) return 'sentry'
  if (o.kind === 'market') {
    if (o.encounter) return ''
    // The shutters slide down at dusk. Leave a lit window for late trade.
    return Math.max(0, Math.min(5, Math.ceil(Math.max(360 - m, m - 1050) / 6)))
  }
  if (o.merchant) return m >= 1050 && m < 1110 ? 'crate' : m >= 1110 || m < 360 ? 'watch' : 'basket'
  if (o.smith) return 'hammer'
  if (o.service) return service[o.service]
  if (o.guest) {
    if (game.s.inside === 'room-inn') return o.homeX < 0 ? 'eat' : 'lute'
    if (game.s.inside === 'room-house' && (m < 300 || m >= 1260)) return 'sleep'
    return service[game.s.inside?.slice(5)]
  }
  if (o.bargaining) return 'haggle'
  const prop = chores[o.activity]
  if (o.walking && prop !== 'umbrella' && prop !== 'watch' && prop !== 'crate') return ''
  return prop
}

export function townSprite(image, o, game, f) {
  if (o.citizen||o.folk) image=citizenSprite(image,o,f)
  const prop = task(o, game, game.s.minutes % 1440)
  if (!prop) return image
  let frames = composites.get(image)
  if (!frames) {
    frames = new Map()
    composites.set(image, frames)
  }
  // Source frames already encode direction, stride and blink.
  if (frames.has(prop)) return frames.get(prop)
  const out = document.createElement('canvas')
  const stall = o.kind === 'market'
  const dx = stall ? 0 : 3, dy = stall ? 0 : 7
  out.width = image.width + dx * 2
  out.height = image.height + dy
  const g = out.getContext('2d')
  const reverse = o.facing === 3
  const wave = [0, -1, 0, 1][f & 3]
  const local=folkStyle(o.folk||o.citizen?.folk)||(o.citizen?livery(o.citizen):null)
  const teal=local?.glass||'#298e91',mint=local?.glow||'#81f5d3',gold=local?.trim||'#ffa53b'
  const box = (x, y, w, h, color) => {
    g.fillStyle = color
    g.fillRect(dx + (reverse ? image.width - x - w : x), dy + y, w, h)
  }
  const dot = (x, y, color) => box(x, y, 1, 1, color)
  const rim = (x, y, w, h, color, lip) => {
    box(x, y, w, h, ink)
    box(x + 1, y + 1, w - 2, h - 2, color)
    box(x + 1, y + 1, w - 2, 1, lip)
  }
  const sleep = prop === 'sleep'
  g.drawImage(image, dx, dy + (sleep ? 3 : 0))
  if (stall) {
    for (let i = 0; i < prop; i++) {
      const y = 22 + i * 3
      box(10, y, 41, 3, plum)
      box(10, y, 41, 1, oak)
      box(11 + i % 2 * 12, y, 9, 1, '#e98f63')
      for (const x of [13, 47]) dot(x, y + 1, gold)
    }
    if (prop === 5) {
      rim(21, 24, 19, 12, plum, gold)
      box(23, 26, 15, 8, ink)
      box(24, 32, 13, 2, oak)
      for (const x of [25, 29, 33]) {
        box(x, 29, 3, 3, teal)
        dot(x + 1, 28, mint)
        dot(x, 29, cream)
      }
      rim(44, 27, 5, 8, gold, cream)
      box(46, 29, 1, 3 + (f & 1), cream)
    }
  } else if (prop === 'umbrella') {
    box(20, 0, 1, 20, ink)
    box(11, -7, 2, 3, gold)
    for (let y = 0; y < 6; y++) {
      const r = [4, 8, 11, 12, 13, 14][y]
      box(12-r, y-5, r*2, 2, ink)
      box(13-r, y-5, r*2-2, 1, teal)
      box(10-y, y-5, 4+y, 1, mint)
    }
    for (let x = -1; x <= 20; x += 7) {
      box(x, 1, 5, 2, ink)
      box(x, 1, 5, 1, teal)
    }
    dot(-2, 3 + f, mint)
    dot(25, 7 - f, mint)
  } else if (sleep) {
    box(8, 15, 8, 4, ink)
    for (const x of [9, 13]) box(x, 17, 2, 1, mint)
    rim(4, 25, 16, 5, plum, red)
    for (let i = 0; i < 2; i++) {
      const x = 16 + 5*i, y = 1 - i*6 + wave
      box(x, y, 4, 1, cream)
      dot(x+2, y+1, cream)
      dot(x+1, y+2, cream)
      box(x, y+3, 4, 1, cream)
    }
  } else if (prop === 'basket' || prop === 'crate') {
    const y = 17 + wave
    rim(10, y, 13, 9, oak, gold)
    if (prop === 'basket') {
      for (let i = 0; i < 3; i++) {
        box(11+i*4, y-2, 3, 3, [red, gold, teal][i])
        dot(12+i*4, y-3, mint)
        dot(11+i*4, y-2, cream)
      }
      for (let i = 0; i < 3; i++) box(11, y+2+i*2, 11, 1, plum)
    } else {
      for (let i = 0; i < 7; i++) {
        dot(13+i, y+1+i, gold)
        dot(19-i, y+1+i, gold)
      }
    }
    for (const x of [9, 21]) box(x, y+3, 3, 2, cream)
  } else if (prop === 'lute') {
    for (let i = 0; i < 13; i++) {
      const y = 19 - (i >> 1)
      box(11+i, y, 1, 5, ink)
      box(11+i, y+1, 1, 2, gold)
      dot(11+i, y+3, oak)
    }
    rim(4, 18, 11, 9, oak, gold)
    box(6, 17, 7, 1, gold)
    box(10, 20, 3, 3, plum)
    box(6, 20+wave, 4, 2, cream)
    box(20, 12, 5, 3, plum)
    dot(21, 12, gold)
    dot(23, 12, gold)
    box(21, 6-f, 3, 2, mint)
    box(23, 3-f, 1, 4, mint)
    dot(24, 3-f, mint)
  } else if (prop === 'eat' || prop === 'drink') {
    const y = 18 + 2*wave
    if (prop === 'drink') {
      rim(18, y+1, 5, 5, plum, gold)
      rim(12, y, 8, 7, oak, cream)
      box(13, y, 6, 2, cream)
      box(14, y+3, 4, 1, gold)
      dot(17+wave, y-3, cream)
    } else {
      rim(9, y+1, 12, 5, oak, gold)
      box(11, y, 8, 3, gold)
      for (const x of [12, 15, 18]) dot(x, y+1, cream)
    }
    box(17, y+4, 3, 2, cream)
  } else if (prop === 'map' && local && [0,8,11,14,19].includes(local.id)) {
    // Surveyors on worlds with working electronics trace a live route.
    rim(8, 17+wave, 14, 9, local.ink, teal)
    box(10, 19+wave, 10, 5, local.shade)
    for (let i = 0; i < 8; i++) dot(11+i, 22+wave-(i>>1), mint)
    dot(11+2*f, 22+wave-f, gold)
    box(19, 23+wave, 2, 1, gold)
  } else if (prop === 'map') {
    rim(8, 16+wave, 14, 10, cream, gold)
    for (const x of [10, 16]) {
      box(x, 19+wave, 4, 1, oak)
      box(x, 21+wave, 3, 1, teal)
    }
    box(14, 17+wave, 1, 8, oak)
    dot(11+f, 23+wave, red)
  } else if (prop === 'sentry') {
    // A steel spear and a kite shield in the local livery.
    box(4,8+wave,2,21,ink)
    box(5,9+wave,1,19,oak)
    for(let i=0;i<4;i++)box(5-(i>>1),4+i+wave,1+2*(i>>1),i===3?2:1,cream)
    rim(16,16+wave,9,8,local?.trim||gold,local?.fabric||teal)
    box(17,24+wave,7,1,local?.trim||gold)
    box(19,25+wave,3,1,local?.trim||gold)
    box(20,17+wave,1,7,cream)
    box(18,19+wave,5,1,cream)
  } else if (prop === 'watch') {
    rim(17, 17+wave, 7, 9, gold, oak)
    box(19, 19+wave, 3, 4, cream)
    box(20, 16+wave, 1, 2, gold)
    box(19, 26+wave, 3, 1, oak)
  } else if (prop === 'water') {
    rim(11, 18+wave, 8, 7, teal, mint)
    box(18, 19+wave, 5, 2, teal)
    box(22, 18+wave, 2, 4, mint)
    for (let i = 0; i < 3; i++) dot(23+i, 22+(f+2*i)%7, mint)
  } else if (prop === 'glass') {
    box(12, 16+wave, 11, 2, ink)
    box(12, 16+wave, 11, 1, gold)
    const r = 1 + f
    box(22-r, 17-r+wave, r*2, r*2, red)
    box(23-r, 18-r+wave, r, r, gold)
    dot(23-r, 18-r+wave, cream)
  } else if (prop === 'haggle') {
    const y = 13 + wave*3
    rim(18, y, 6, 5, oak, cream)
    box(21, y-3, 2, 4, cream)
    box(20, 0, 2, 5, red)
    box(20, 6, 2, 2, gold)
  } else {
    const y = 10 + [1, 0, 7, 4][f]
    box(17, y+2, 2, 21-y, oak)
    rim(14, y, 9, 5, '#79738b', '#cfcbdf')
    rim(13, 22, 11, 5, prop === 'bell' ? gold : plum, cream)
    if (f >= 2) {
      dot(24, 21-f, gold)
      dot(21+f, 16-f, cream)
    }
  }
  frames.set(prop, out)
  return out
}

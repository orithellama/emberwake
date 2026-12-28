import { W, H, hash, random } from './world.js'
import {climateSample,terrains} from './geography.js'
import { walkable, surfaceAt } from './art/terrain.js'
import { waterKind } from './art/continents.js'
import { mistBanks, flurry } from './art/weather.js'

// Follow the player across the landscape. A streamed region edge is
// neither a climate boundary nor a reason to switch fog on all at once.
export function climateUnderfoot(s){
  return climateSample(s.seed,s.r,s.i+(s.x??0)/W,s.j+(s.y??0)/H)
}
export function localBiome(s,z){
  return s.continent&&!s.inside&&!Number.isInteger(s.frontier)?
    terrains[climateUnderfoot(s)&15]:z?.biome
}

// Sample at the existing audio update rate, including just off either
// side of a bridge. No neighbouring region or canvas needs to be loaded.
export function nearbyWater(game) {
  const {s,zone:z}=game
  if (z.inside) return ''
  if (!z.continent) return game.ground==='water'?'lake':''
  const {x,y}=s
  return waterKind(z,x,y)||waterKind(z,x+18,y)||waterKind(z,x-18,y)||
    waterKind(z,x,y+18)||waterKind(z,x,y-18)
}

// All regions of a planet share a weather system. The local climate decides
// how it feels. Changes fall at 03:00, 09:00, 15:00 and 21:00 on the world clock.
export const forecastMinutes=360
export const forecastWatch=s=>Math.floor((s.minutes+180)/forecastMinutes)
export const forecastAge=s=>s.minutes+180-forecastWatch(s)*forecastMinutes
export function forecastRoll(s,salt){
  return hash(s.seed,forecastWatch(s),Number.isInteger(s.frontier)?s.frontier+4:s.r,salt)
}
export function forecastLabel(s){
  const sky=weather(s)
  const label=sky[0].toUpperCase()+sky.slice(1)
  if(s.inside)return label
  const biome=localBiome(s)
  if([1,6,7,10].includes(s.frontier)||(!s.r&&['tundra','desert','highlands'].includes(biome)))return label+' · Local climate'
  const hour=((forecastWatch(s)+1)*forecastMinutes-180)%1440/60
  return label+' · Next forecast '+String(hour).padStart(2,'0')+':00'
}
export function weather(s) {
  if (s.inside) return 'cave'
  if(s.frontier===15)return forecastWatch(s)%3===2?'mist':'rain'
  if(s.frontier===7||s.frontier===10)return 'mist'
  if(s.frontier===6)return 'rain'
  if(s.frontier===1)return 'snow'
  if(s.frontier===0)return forecastWatch(s)%4===0?'rain':'wind'
  const roll = forecastRoll(s,811) % 100
  if(s.continent&&!s.r&&!Number.isInteger(s.frontier)){
    const zone=localBiome(s)
    if(zone==='rainforest')return roll<68?'rain':roll<89?'mist':'clear'
    if(zone==='tundra')return 'snow'
    if(zone==='elfwood')return roll<30?'rain':'mist'
    if(zone==='desert'||zone==='highlands')return 'wind'
  }
  if (!s.r && !Number.isInteger(s.frontier) && s.minutes < 540) return 'clear'
  if (s.r === 1) return roll < 75 ? 'ash' : roll < 90 ? 'wind' : 'clear'
  if (s.r === 2) return roll < 72 ? 'snow' : roll < 90 ? 'wind' : 'clear'
  if (s.r === 3) return roll < 81 ? 'mist' : 'clear'
  return roll < 30 ? 'rain' : roll < 62 ? 'wind' : 'clear'
}

// Look back only one weather watch. This is long enough for coals to soak
// or dry in any region, including while offscreen or across a save/reload.
// At two game minutes per second a fresh fire fades over 18 seconds.
export function firePower(s,o,z=s){
  if(z.inside||z.r!==0)return 1
  const {i,j}=z
  const local={seed:s.seed,r:z.r,i,j,x:o.x,y:o.y,continent:s.continent,frontier:s.frontier,minutes:s.minutes}
  const elapsed=forecastAge(s)
  const stamp=o.camp?.litAt??o.litAt
  const age=Number.isFinite(stamp)&&stamp<=s.minutes?s.minutes-stamp:Infinity
  const wet=weather(local)==='rain'
  if(!wet&&elapsed>=24)return 1
  local.minutes-=elapsed+1
  const before=weather(local)==='rain'
  const amount=wet?Math.min(1,Math.min(age,before?forecastMinutes:elapsed)/36):
    before?Math.min(1,Math.max(0,age-elapsed)/36)*(1-elapsed/24):0
  return 1-.68*amount*amount*(3-2*amount)
}

// Fixed particle samples keep motion continuous across zoom, quality and frame
// rate changes. Only elapsed game time advances them, so pausing freezes them.
const rand = random(0x74f101)
const grains = Array.from({ length: 256 }, () => ({
  x: rand(), y: rand(), depth: rand(), phase: rand() * 6.2832, turn: rand(),
}))
const petals = [
  ['#fffbe1', '#f5df7f', '#a3da6b', '#c7f7b6'],
  ['#ffd276', '#f79855', '#ab4764', '#b5a2a3'],
  ['#fff8ce', '#f8d375', '#bb8dc8', '#cff5ff'],
  ['#e7bffc', '#b984db', '#6f60af', '#a8ebee'],
]
const motion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)')
const wrap = (n, length) => n - Math.floor(n / length) * length
const { round, floor, sin, cos } = Math

function glint(g, x, y, light, tint) {
  g.fillStyle = tint
  g.fillRect(x - 1, y, 3, 1)
  g.fillRect(x, y - 2, 1, 5)
  g.fillStyle = light
  g.fillRect(x, y, 1, 1)
}

function rain(g, game, w, h, count, t, quality, ox, oy) {
  const { s, zone } = game
  const neon=s.frontier===15
  g.fillStyle = neon?'#270b584a':'#2424592b'
  g.fillRect(0, 0, w, h)

  // One soft, far-off sheet of lightning. Keep the flash in the upper sky.
  if (!motion?.matches && quality > 1) {
    const pulse = wrap(t + s.seed % 23, 27 + s.seed % 11)
    if (pulse < .85) {
      g.fillStyle = neon?'#ff94e9':'#b7dfff'
      for (let i = 0; i < 10; i++) {
        g.globalAlpha = (.17 - i * .017) * sin(pulse / .85 * Math.PI) ** 2
        g.fillRect(0, i * 14, w, 14)
      }
    }
  }
  for (let i = 0; i < count; i++) {
    const p = grains[i]
    const depth = .55 + p.depth * .6
    // Let each streak fall all the way to its own landing point. When its
    // cycle repeats, shift the landing site to avoid a fixed wall of rain.
    const cycle = t * (.89 + p.depth * .56) + p.turn
    const lap = floor(cycle), f = cycle - lap
    const dx = wrap((p.x + lap * .38197) * (w + 96) - s.x, w + 96) - 48
    const dy = wrap((p.y + lap * .61803) * (h + 180) - s.y, h + 180) - 8
    const landX = round(dx), landY = round(dy)
    if (f < .76) {
      const fall = (1 - f / .76) * 185 * depth
      const x = round(dx + fall * .32), y = round(dy - fall)
      if (x < -4 || x > w || y < 0 || y > h + 10) continue
      g.globalAlpha = .24 + p.depth * .35
      g.fillStyle = neon?(i%4?'#62faff':'#ff65de'):'#b6e4ff'
      g.fillRect(x + 1, y - 5, 1, 3)
      if (depth > .9) g.fillRect(x + 2, y - 8, 1, 3)
      g.fillStyle = '#dbfaff'
      g.fillRect(x, y - 2, 1, 3)
    } else {
      if (!zone || landX < 0 || landY < 0 || landX >= w || landY >= h) continue
      const x = landX - ox, y = landY - oy
      if (Math.hypot(x - s.x, y - s.y + 12) < 14) continue
      const wet = surfaceAt(x, y, zone.seed, s.r, '', zone.type === 'harbor',zone) === 'water'
      if (!wet && !walkable(x, y, zone.seed, '',zone)) continue
      const age = (f - .76) / .24
      const radius = 1 + round(age * (wet ? 8 : 4))
      g.globalAlpha = (1 - age) * (wet ? .95 : .7)
      g.fillStyle = '#ccf5ff'
      g.fillRect(landX - radius, landY, 2, 1)
      g.fillRect(landX + radius - 1, landY, 2, 1)
      if (age < .48) {
        const lift = round(sin(age * 6.55) * 3)
        g.fillRect(landX - radius, landY - lift, 1, 1)
        g.fillRect(landX + radius, landY - lift - 1, 1, 1)
      }
      if (wet || quality === 3) {
        const half = Math.max(1, radius >> 1)
        g.fillRect(landX - half, landY + round(radius * .35), half * 2, 1)
        g.fillRect(landX - half, landY - round(radius * .35), half * 2, 1)
      }
    }
  }
}

function breeze(g, p, x, y, a, wind, palette) {
  if (wind && p.depth > .8) {
    g.fillStyle = '#fff2de57'
    g.fillRect(x - 26, y + 1, 9, 1)
    g.fillRect(x - 17, y, 13, 1)
    g.fillRect(x - 35, y + 2, 5, 1)
  }
  const edge = sin(a)
  const color = p.turn > .58 ? 3 : edge > 0 ? 1 : 0
  g.fillStyle = palette[color]
  g.fillRect(x, y, 2, 1)
  if (Math.abs(edge) < .24 || p.depth < .35) return
  const offset = cos(a) < 0 ? 1 : -1
  g.fillRect(x + offset, y - 1, 2, 1)
  g.fillStyle = edge > 0 ? palette[2] : palette[1]
  g.fillRect(x - offset, y + 1, 2, 1)
  g.fillStyle = '#fff4c9'
  g.fillRect(x + offset, y - 1, 1, 1)
}

const density = { clear: 16, wind: 43, rain: 174, snow: 124, ash: 58, mist: 23, cave: 26 }
export function weatherFX(g, game, w, h, quality = 2, night = 0, kind = weather(game.s), ox = round(w / 2 - game.s.x), oy = round(h * .53 - game.s.y)) {
  const { s } = game
  const t = game.time * (motion?.matches ? .42 : 1)
  const scale = motion?.matches ? .35 : quality === 1 ? .57 : quality === 3 ? 1.24 : 1
  const count = Math.min(grains.length, Math.ceil(density[kind] * scale * w * h / (520 * 320)))
  const cx = w/2 - ox + s.i * W, cy = h*.53 - oy + s.j * H
  g.save()
  if (kind === 'rain') {
    rain(g, game, w, h, count, t, quality, ox, oy)
    g.restore()
    return
  }
  if (kind === 'mist' || kind === 'snow') {
    if (kind === 'mist') {
      g.fillStyle = s.frontier === 15 ? '#ae1ef320' : s.frontier === 7 ? '#8bb72019' :
        s.frontier === 10 ? '#ffbe2022' : '#52338416'
      g.fillRect(0, 0, w, h)
    }
    const drift = motion?.matches ? 0 : t
    mistBanks(g, game, w, h, drift, cx, cy, quality, night, kind)
    if (kind === 'snow') {
      flurry(g, game, w, h, drift, cx, cy, grains, count, night, motion?.matches)
      g.restore()
      return
    }
  }
  if (kind === 'ash') {
    g.fillStyle = '#fa643011'
    g.fillRect(0, 0, w, h)
  }
  const wind = kind === 'wind'
  const gust = (wind ? 76 : 11) * t + (wind ? 22 : 4) * sin(t * 1.35)
  for (let i = 0; i < count; i++) {
    const p = grains[i]
    const a = p.phase + t * (1 + p.turn)
    const d = .42 + .77 * p.depth
    let x = p.x * (w + 80) - cx * d, y = p.y * (h + 36) - cy * d
    if (wind || kind === 'clear') {
      x += gust * d + 6 * cos(a)
      y += (wind ? 12 : 8) * d * t + (wind ? 11 : 6) * sin(a)
    } else {
      x += gust * d * (kind === 'ash' ? 1.5 : .32) + 5 * sin(a)
      y -= (kind === 'ash' ? 22 : 5) * t * d + 5 * cos(a)
    }
    x = round(wrap(x, w + 80)) - 40
    y = round(wrap(y, h + 36)) - 18
    if (x < -4 || x > w + 36 || y < -4 || y > h + 4) continue
    g.globalAlpha = .38 + .47 * p.depth
    if (wind || kind === 'clear') breeze(g, p, x, y, a, wind, petals[s.r])
    else if (kind === 'ash') {
      if (p.turn > .56) {
        g.fillStyle = '#ff6745a0'
        g.fillRect(x - 1, y, 3, 3)
        g.fillStyle = sin(a * 2) > 0 ? '#fff29f' : '#ffae4f'
        g.fillRect(x, y, 1, 2)
      } else {
        g.fillStyle = p.depth > .52 ? '#503346' : '#f7c0a3'
        g.fillRect(x, y, 2, 1)
      }
    } else {
      g.globalAlpha = .44 + .4 * sin(a)
      const glow = kind === 'mist' ? (s.frontier===7?'#caff43':s.frontier===10?'#ffde7b':'#ebafff') : '#a9fff9'
      if (p.depth > .72 && sin(a) > .75) glint(g, x, y, '#fffbea', glow)
      else { g.fillStyle = glow; g.fillRect(x, y, 1, 2) }
    }
  }
  g.restore()
}

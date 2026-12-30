import { W, H, random } from './world.js'
import { walkable, surfaceAt } from './art/terrain.js'
import { waterKind } from './art/continents.js'
import { mistBanks, flurry, stormSky, weatherStrikes } from './art/weather.js'
import { weather, weatherLayers, forecastAge, forecastMinutes } from './forecast.js'
export {climateUnderfoot,localBiome,weather,forecastLabel,forecastMinutes,forecastWatch,forecastAge,conditions,outlook} from './forecast.js'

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

function rain(g,game,w,h,count,t,q,ox,oy,cx,cy,layer){
  const {s,zone}=game
  const {effect,intensity,wind,direction,opacity}=layer
  const neon=effect==='electric'
  const slope=direction*(.05+.57*wind)
  for(let i=0;i<count;i++){
    const p=grains[i],depth=.55+p.depth*.6
    // A change in gust strength tilts the drops towards a fixed splash
    // point. Advancing the lap moves that point for the next drop only.
    const cycle=t*(.89+p.depth*.56)+p.turn
    const lap=floor(cycle),f=cycle-lap
    const dx=wrap((p.x+lap*.38197)*(w+224)-cx,w+224)-112
    const dy=wrap((p.y+lap*.61803)*(h+180)-cy,h+180)-8
    if(f<.76){
      const fall=(1-f/.76)*185*depth
      const x=round(dx-fall*slope),y=round(dy-fall)
      if(x< -8||x>w+8||y<0||y>h+12)continue
      const len=round(2+intensity*8*depth)
      g.globalAlpha=opacity*(.16+.36*p.depth)*(.6+.4*intensity)
      g.fillStyle=neon?(i%4?'#62faff':'#ff65de'):'#a6dafa'
      for(let j=2;j<len;j+=2)g.fillRect(x-round(j*slope),y-j-1,1,2)
      g.fillStyle='#dbfaff'
      g.fillRect(x,y-1,1,2)
      continue
    }
    const landX=round(dx),landY=round(dy)
    if(!zone||landX<0||landY<0||landX>=w||landY>=h)continue
    const x=landX-ox,y=landY-oy
    if(Math.hypot(x-s.x,y-s.y+12)<14)continue
    const wet=surfaceAt(x,y,zone.seed,s.r,'',zone.type==='harbor',zone)==='water'
    if(!wet&&!walkable(x,y,zone.seed,'',zone))continue
    const age=(f-.76)/.24
    const radius=1+round(age*(wet?8:4)*(.5+.5*intensity))
    g.globalAlpha=opacity*(1-age)*(wet?.95:.7)*(.48+.52*intensity)
    g.fillStyle='#ccf5ff'
    g.fillRect(landX-radius,landY,2,1)
    g.fillRect(landX+radius-1,landY,2,1)
    if(age<.48){
      const lift=round(sin(age*6.55)*3)
      g.fillRect(landX-radius,landY-lift,1,1)
      g.fillRect(landX+radius,landY-lift-1,1,1)
    }
    if(wet||q===3){
      const half=Math.max(1,radius>>1)
      g.fillRect(landX-half,landY+round(radius*.35),half*2,1)
      g.fillRect(landX-half,landY-round(radius*.35),half*2,1)
    }
  }
}

function breeze(g,p,x,y,a,palette){
  const edge=sin(a)
  const color=p.turn>.58?3:edge>0?1:0
  g.fillStyle=palette[color]
  g.fillRect(x,y,2,1)
  if(Math.abs(edge)<.24||p.depth<.35)return
  const offset=cos(a)<0?1:-1
  g.fillRect(x+offset,y-1,2,1)
  g.fillStyle=edge>0?palette[2]:palette[1]
  g.fillRect(x-offset,y+1,2,1)
  g.fillStyle='#fff4c9'
  g.fillRect(x+offset,y-1,1,1)
}

const flecks={dust:'#ffcc88',solar:'#ffe16c',toxic:'#d0f964',electric:'#67ecff',
  sea:'#c4f8ff',ember:'#ff9957',frost:'#e4f8ff',plain:'#fff1dc'}
const veils={dust:'#ac532b',solar:'#ffae49',toxic:'#94ad22',electric:'#8620ca',
  sea:'#5497bb',ember:'#df4c26',frost:'#95b9db',plain:'#533786'}
function currents(g,game,w,h,count,t,cx,cy,layer){
  const {sky,effect,opacity,wind,direction,drift}=layer
  const loose=sky==='wind'||sky==='clear'
  const ash=sky==='ash'||effect==='ember'
  const color=flecks[effect]
  for(let i=0;i<count;i++){
    const p=grains[i],a=p.phase+t*(1+p.turn),d=.42+.77*p.depth
    let x=p.x*(w+96)+(drift-cx)*d+6*cos(a)
    let y=p.y*(h+36)-cy*d
    if(ash||effect==='solar')y-=(ash?22:13)*t*d+5*cos(a)
    else if(loose)y+=9*d*t+(6+wind*5)*sin(a)
    else y-=5*t*d+5*cos(a)
    x=round(wrap(x,w+96))-48
    y=round(wrap(y,h+36))-18
    if(x< -42||x>w+42||y< -4||y>h+4)continue
    if(wind>.37&&p.depth>.64&&loose&&!motion?.matches){
      const length=round(wind*33),offset=round(cos(a)*2)
      const u=x-direction*length
      g.fillStyle=color
      g.globalAlpha=opacity*wind*(.2+.13*sin(a))
      g.fillRect(Math.min(u,x),y,length,1)
      g.fillRect(u-direction*6,y+offset,6,1)
      if(wind>.8)g.fillRect(u-direction*10,y+2*offset,4,1)
    }
    g.globalAlpha=opacity*(.38+.47*p.depth)
    if(ash){
      if(p.turn>.56){
        g.fillStyle='#ff6745a0'
        g.fillRect(x-1,y,3,3)
        g.fillStyle=sin(a*2)>0?'#fff29f':'#ffae4f'
        g.fillRect(x,y,1,2)
      }else{
        g.fillStyle=p.depth>.52?'#503346':'#f7c0a3'
        g.fillRect(x,y,2,1)
      }
    }else if(effect==='dust'||effect==='sea'){
      g.fillStyle=p.turn>.3?color:effect==='dust'?'#bc5f36':'#86deea'
      g.fillRect(x,y,1+round(3*wind*p.depth),1)
      if(p.depth>.75)g.fillRect(x-direction*3,y+1,1,1)
    }else if(loose&&effect==='plain'){
      breeze(g,p,x,y,a,petals[game.s.r]||petals[0])
    }else{
      g.globalAlpha=opacity*(.44+.4*sin(a))
      const tint=sky==='cave'?'#a9fff9':effect==='plain'?'#ebafff':color
      if(p.depth>.72&&sin(a)>.75)glint(g,x,y,'#fffbea',tint)
      else if(effect==='toxic'&&p.depth>.65){
        g.fillStyle=tint
        g.fillRect(x-1,y-2,3,1);g.fillRect(x-1,y+2,3,1)
        g.fillRect(x-2,y-1,1,3);g.fillRect(x+2,y-1,1,3)
      }else{
        g.fillStyle=tint
        g.fillRect(x,y,1,2)
      }
    }
  }
}

// Density changes with the weather independently of the graphics setting.
// During a regional or hourly transition each sample fades in its own layer.
const density={clear:16,wind:68,rain:235,snow:196,ash:114,mist:31,cave:26}
export function weatherFX(g,game,w,h,quality=2,night=0,kind=weather(game.s),ox=round(w/2-game.s.x),oy=round(h*.53-game.s.y)){
  const {s}=game,still=motion?.matches
  const t=still?0:game.time
  const scale=(still?.34:quality===1?.55:quality===3?1.19:1)*w*h/(520*320)
  const cx=w/2-ox+s.i*W,cy=h*.53-oy+s.j*H
  const layers=weatherLayers(s)
  g.save()
  for(const region of layers){
    if(region.opacity<.004)continue
    const layer=still?{...region,drift:0}:region
    const {sky,effect,opacity,intensity,surge,hazard}=layer
    const strength=sky==='clear'||sky==='cave'?1:.18+.82*intensity
    const count=Math.min(grains.length,Math.ceil(density[sky]*scale*strength))
    const tint=sky==='rain'?.2:sky==='mist'||sky==='ash'?.09+.04*surge:.13*surge
    if(tint){
      g.fillStyle=sky==='rain'?(effect==='electric'?'#270b58':'#242459'):veils[effect]
      g.globalAlpha=opacity*strength*tint
      g.fillRect(0,0,w,h)
    }
    if(sky==='mist'||sky==='snow'||sky==='ash'||effect==='dust'||effect==='toxic'||(surge&&hazard==='Gale'))
      mistBanks(g,game,w,h,t,cx,cy,quality,night,sky,layer)
    if(sky==='snow')flurry(g,game,w,h,t,cx,cy,grains,count,night,still,layer)
    else if(sky==='rain')rain(g,game,w,h,count,t,quality,ox,oy,cx,cy,layer)
    else currents(g,game,w,h,count,t,cx,cy,layer)
    if(surge)stormSky(g,w,h,t,layer,quality,still,cx,cy)
  }
  if(game.starfall&&!still&&!s.inside){
    // Sparse gold sparks behind the combat warnings. Use the render clock
    // only. A pilot's current weather and simulation RNG stay untouched.
    for(let i=0;i<(quality===1?3:7);i++){
      const phase=(t*.28+i*.617)%1
      const x=round(((i*.38197+.18)%1)*w+44-95*phase),y=round(h*phase)
      const alpha=.8*Math.sin(Math.PI*phase)
      g.globalAlpha=alpha
      g.fillStyle='#ffdb72'
      g.fillRect(x-2,y,5,1)
      g.fillRect(x,y-2,1,5)
      g.fillStyle='#fffbd2'
      g.fillRect(x,y,1,1)
      for(let j=1;j<=5;j++){
        g.globalAlpha=alpha*(1-j/6)
        g.fillRect(x+j,y-3*j,1,2)
      }
    }
  }
  if(game.fx?.length)weatherStrikes(g,game.fx,w,h,ox,oy,quality,still)
  g.restore()
}

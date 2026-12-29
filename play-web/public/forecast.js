import {W,H,hash} from './world.js'
import {climateSample,terrains} from './geography.js'

// The clock and the world seed are sufficient to reconstruct the sky. A watch
// lasts three minutes of active play, including in a save made mid-storm.
export const forecastMinutes=360
export const stormChance=32
export const forecastWatch=s=>Math.floor((s.minutes+180)/forecastMinutes)
const watchStart=s=>forecastWatch(s)*forecastMinutes-180
export const forecastAge=s=>s.minutes-watchStart(s)
const planet=s=>Number.isInteger(s.frontier)?s.frontier+4:s.r
export function climateUnderfoot(s){
  return climateSample(s.seed,s.r,s.i+(s.x??0)/W,s.j+(s.y??0)/H)
}
export function localBiome(s,z){
  return s.continent&&!s.inside&&!Number.isInteger(s.frontier)?
    terrains[climateUnderfoot(s)&15]:z?.biome
}

// All areas see the same pressure system. Turn a single percentile into
// different skies at different elevations, coastlines and rain shadows.
// The balance after the listed percentages is clear weather.
function climate(effect,skies,storms={},exposure=1){
  let end=0
  const bands=Object.entries(skies).map(([sky,chance])=>({sky,end:end+=chance}))
  return {effect,bands,storms,exposure}
}
const thunder='Thunderstorm',blizzard='Blizzard',ash='Cinder storm',dust='Dust storm'
const meadow=climate('plain',{rain:30,wind:24,mist:8},{rain:thunder,wind:'Gale'})
const woods=climate('plain',{rain:36,wind:14,mist:22},{rain:thunder},.64)
const jungle=climate('plain',{rain:68,mist:21,wind:5},{rain:thunder},.8)
const marsh=climate('plain',{rain:42,mist:41,wind:8},{rain:thunder},.75)
const shore=climate('sea',{rain:32,wind:38,mist:19},{rain:thunder,wind:'Gale'},1.16)
const peaks=climate('frost',{snow:38,wind:32,mist:14},{snow:blizzard,wind:'Gale'},1.19)
const ice=climate('frost',{snow:72,wind:12,mist:8},{snow:blizzard},1.12)
const desert=climate('dust',{wind:46,mist:9},{wind:dust},1.18)
const furnace=climate('ember',{ash:65,wind:18,mist:8},{ash},1.06)
const shadow=climate('plain',{rain:21,mist:62,wind:9},{rain:thunder},.56)
const twilight=climate('plain',{mist:64,wind:11,rain:15},{wind:'Gale'},.76)
const salt=climate('solar',{wind:48,mist:28},{wind:'Solar flare'},1.08)
const campaign=[
  {default:meadow,forest:woods,rainforest:jungle,wetlands:marsh,elfwood:shadow,
    desert,highlands:peaks,tundra:ice,coast:shore},
  {default:furnace,desert,obsidian:climate('ember',{ash:44,wind:32},{ash,wind:'Gale'}),
    sulfur:climate('toxic',{ash:35,mist:54,wind:7},{ash}),highlands:climate('ember',{ash:48,wind:35},{ash})},
  {default:ice,forest:climate('frost',{snow:43,mist:28,wind:12},{snow:blizzard},.7),
    coast:climate('sea',{snow:28,mist:33,wind:26},{wind:'Gale'}),meadow:peaks},
  {default:twilight,forest:shadow,tundra:ice,highlands:peaks,badlands:climate('ember',{mist:43,ash:31,wind:16},{ash})}
]
// Permanent survey indices from starfields.js. For example, an arid salt
// planet and an active caldera share art colours but have unrelated weather.
const survey=[
  shore,ice,desert,furnace,
  climate('frost',{snow:47,mist:28,wind:14},{snow:blizzard}),
  woods,climate('plain',{rain:75,mist:17,wind:5},{rain:thunder},.9),
  climate('toxic',{mist:72,wind:22},{wind:'Gale'},.82),
  peaks,shadow,salt,marsh,twilight,
  climate('dust',{wind:42,rain:15,mist:6},{wind:dust,rain:thunder},1.1),
  climate('sea',{mist:51,wind:19,rain:25},{rain:thunder,wind:'Gale'}),
  climate('electric',{rain:64,mist:24,wind:6},{rain:'Ion storm'})
]
function region(s,biome){
  const realm=campaign[s.r]
  return survey[s.frontier]||realm?.[biome]||realm?.default||meadow
}
// The field guide reports the same integer roll bands as the simulation.
export function forecastOdds(index,biome){
  const profile=region(index<campaign.length?{r:index}:{frontier:index-campaign.length},biome)
  let previous=0
  const chances={}
  for(const {sky,end} of profile.bands){
    chances[sky]=end-previous
    previous=end
  }
  chances.clear=100-previous
  return {chances,storms:{...profile.storms}}
}
function skyFor(s,profile,watch){
  if(s.inside)return 'cave'
  if(planet(s)===0&&watch<2&&(profile===meadow||profile===woods))return 'clear'
  const roll=hash(s.seed,watch,planet(s),811)%100
  for(const band of profile.bands)if(roll<band.end)return band.sky
  return 'clear'
}
export function weather(s){
  return skyFor(s,region(s,localBiome(s)),forecastWatch(s))
}

const {sin,cos,PI,min,max}=Math
function smooth(n){
  const x=min(1,max(0,n))
  return x*x*(3-2*x)
}
const skies={
  clear:['Clear','Clear','Clear'],rain:['Drizzle','Rain','Downpour'],
  mist:['Light mist','Mist','Dense fog'],snow:['Flurries','Snow','Heavy snow'],
  wind:['Breeze','Wind','Strong wind'],ash:['Drifting ash','Ashfall','Heavy ash'],
  cave:['Indoors','Indoors','Indoors']
}
function describe(sky,effect,intensity){
  if(sky==='mist'){
    if(effect==='solar')return 'Sulfur haze'
    if(effect==='dust')return 'Dust haze'
    if(effect==='sea')return 'Sea fog'
    if(effect==='toxic')return 'Gas mist'
    if(effect==='electric')return 'Neon mist'
  }
  if(sky==='wind'&&effect==='dust')return 'Blowing sand'
  if(sky==='wind'&&effect==='solar')return 'Solar wind'
  if(sky==='rain'&&effect==='electric')return intensity<.34?'Neon drizzle':'Ion rain'
  return skies[sky][intensity<.34?0:intensity<.67?1:2]
}

// Use a single timestamp for each flash, its delayed rumble and its position.
// The interval jitter still leaves at least eight seconds between flashes.
function lightningAt(seed,sec,start){
  const age=sec-start
  const slot=Math.floor(age/14),id=hash(seed,slot,821)
  const elapsed=age-slot*14-1-(id%50)/10
  return elapsed>=0&&elapsed<3?{id,age:elapsed,x:.12+((id>>>8)%761)/1000}:null
}
function sample(s,profile,watch,sec,opacity){
  const sky=skyFor(s,profile,watch)
  const effect=sky==='cave'?'plain':profile.effect
  const key=hash(s.seed,planet(s),watch,825)
  const direction=(key&1)?1:-1
  const phase=(key>>>4)%628/100
  // Storms occupy just the middle of a minority of eligible forecasts.
  // Even a stormy watch has a long lead-in and a quiet tail.
  const start=34+(key>>>12)%46, duration=34+(key>>>21)%28
  const hazard=(key%100)<stormChance?profile.storms[sky]||'':''
  const storm=hazard&&sec>=start&&sec<start+duration?hazard:''
  const surge=hazard?smooth((sec-start+19)/23)*smooth((start+duration+19-sec)/23):0
  const mild=.2+(hash(key,832)%42)*.01
  // Heavier bands drift through single-climate surveys too. Use continuous
  // world coordinates so the rain on a road never jumps at a streaming edge.
  const x=(s.i||0)+(s.x||0)/W,y=(s.j||0)+(s.y||0)/H
  const front=sin(x*.93+y*.62-direction*sec*.045+phase)
  const swell=.09*sin(sec*.077+phase)+.048*cos(sec*.161+phase)+.115*front
  const intensity=sky==='cave'?0:sky==='clear'?.08:min(1,max(.12,mild+swell+.67*surge))
  // Gusts move through canopies and across the sprite field. Integrate the
  // gust wave for travel instead of multiplying a varying speed by time.
  const base=({clear:.15,mist:.13,rain:.36,wind:.69,ash:.34,snow:.3,cave:0})[sky]*profile.exposure
  const wave=sec*.67+phase, ripple=sec*1.59-phase
  const gust=1+.21*sin(wave)+.08*sin(ripple)+.12*front
  const wind=min(1,base*gust+surge*.58)
  const integral=x=>x<=0?0:x>=23?x-11.5:x**3/529*(1-x/46)
  const burst=hazard?integral(sec-start+19)-integral(sec-start-duration+4):0
  const drift=direction*86*(base*(sec-.21/.67*cos(wave)-.08/1.59*cos(ripple))+.58*burst)
  const lightning=(storm===thunder||storm==='Ion storm')?lightningAt(key,sec,start):null
  const name=storm||describe(sky,effect,intensity)
  return {sky,effect,name,wind,direction,drift,intensity,surge,storm,lightning,opacity,
    approaching:hazard&&sec>=start-16&&sec<start?hazard:'',hazard,start,duration}
}

// A twelve-second dissolve spans a forecast boundary. The map's existing
// climate gradient mixes adjacent skies in the same band as their terrain.
const cache=new WeakMap()
export function weatherLayers(s){
  const {minutes,seed,r,i,j,x,y,continent,frontier,inside}=s
  const prev=cache.get(s)
  if(prev&&prev.minutes===minutes&&prev.seed===seed&&prev.r===r&&prev.i===i&&prev.j===j&&
    prev.x===x&&prev.y===y&&prev.continent===continent&&prev.frontier===frontier&&prev.inside===inside)return prev.layers
  const terrain=continent&&!inside&&!Number.isInteger(frontier)
  const packed=terrain?climateUnderfoot(s):0
  const near=region(s,terrain?terrains[packed&15]:undefined),far=region(s,terrains[packed>>4&15])
  const edge=near===far?0:(packed>>8)/14
  const watch=forecastWatch(s),sec=forecastAge(s)/2
  const neighbor=sec<90?-1:1
  const cross=inside?0:smooth((6-min(sec,180-sec))/12)
  const layers=[]
  function add(profile,weight){
    layers.push(sample(s,profile,watch,sec,weight*(1-cross)))
    if(cross)layers.push(sample(s,profile,watch+neighbor,sec-neighbor*180,weight*cross))
  }
  add(near,1-edge)
  if(edge)add(far,edge)
  cache.set(s,{minutes,seed,r,i,j,x,y,continent,frontier,inside,layers})
  return layers
}
export const conditions=s=>weatherLayers(s)[0]

export function skyIcon(state,night=false){
  if(state.storm==='Thunderstorm'||state.storm==='Ion storm')return 'lightning'
  if(state.storm==='Solar flare')return 'sun'
  if(state.storm==='Dust storm')return 'earth'
  return {rain:'shower',snow:'ice',mist:'haze',wind:'air',ash:'fire'}[state.sky]||(night?'moon':'sun')
}

const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.floor(m%60)).padStart(2,'0')
export function forecastLabel(s){
  if(s.inside)return 'Indoors'
  const now=conditions(s)
  const next=watchStart(s)+forecastMinutes
  return now.name+' · '+(now.approaching?now.approaching+' approaching':'Next forecast '+clock(next))
}
export function outlook(s){
  const start=watchStart(s)
  const profile=region(s,localBiome(s))
  return [0,1,2].map(offset=>{
    const first=start+offset*forecastMinutes
    const state=offset?sample(s,profile,forecastWatch(s)+offset,90,1):conditions(s)
    return {...state,time:offset?clock(first):'Now',strikeAt:clock(first+state.start*2),ends:clock(first+(state.start+state.duration)*2),
      name:offset&&state.storm?describe(state.sky,state.effect,.5):state.name,
      hazard:offset||forecastAge(s)/2<state.start+state.duration?state.hazard:''}
  })
}

import {climateSample,terrains} from './geography.js'
import {biomes} from './frontier.js'
import {surveys} from './starfields.js'
import {W,H,biomeAt} from './world.js'
import {mapMaterial,waterKind} from './art/continents.js'
import {coastDistance,planetBounds} from './planet-bounds.js'

// The planet is square in world pixels. Its streaming cells are rectangular.
// Fit the whole surface when zoomed out. A small gutter keeps the last
// strip of water reachable without panning the planet off the canvas.
export function planetView(bounds,width,height,zoom,i,j){
  const fit=Math.max(1,Math.min(width,height)-12)*W/bounds.size
  zoom=Math.max(fit,Math.min(420,zoom))
  const diameter=bounds.size*zoom/W
  const limit=(position,length,unit)=>{
    if(diameter<=length)return 0
    const edge=(diameter-length+16)/(2*unit)
    return Math.max(-edge,Math.min(edge,position))
  }
  return {i:limit(i,width,zoom),j:limit(j,height,zoom*H/W),zoom,whole:zoom===fit}
}

// Bloomreach and several survey planets share palette 0. Only the home
// world uses the new meadow tint. Survey colors retain their original base.
export const bloomreach=z=>z.r===0&&!Number.isInteger(z.frontier)
export const meadowGreen='#86bd61'
export const biomeInk=(z,info)=>bloomreach(z)&&info.id==='meadow'?'#b8e77c':info.color

const mapColors={
  rainforest:'#4baf52',elfwood:'#76509a',obsidian:'#513b58',sulfur:'#c29139',
  grass:['#d86677','#ad533c','#a0b590','#69558a'],
  deep:['#1d567f','#30365c','#375396','#281c51'],
  water:['#3198a5','#497591','#4985b6','#343466'],
  sand:['#e8bc78','#ea8650','#f4dd9e','#bc98af'],beach:['#ffe49e','#ffc785','#fff5c9','#ffd4ca'],
  moss:['#417968','#7e4943','#629987','#413e76'],
  dirt:['#f5b572','#ce7340','#dec28c','#b58598'],
  stone:'#8c7c88',gravel:['#739597','#756875','#a6b8b3','#615675'],ash:'#664652',snow:'#ebeed9',moonstone:'#bdb5de',
  crystal:'#75dbda',wood:'#ffda8e',lava:'#fb6b36',road:'#ffda96',mud:'#88645f'
}
// Keep depth legible at atlas scale, with a separate hue for each basin.
for(const [kind,shallow,deep] of [
  ['river','#3899af','#1d567f'],['sea','#397db7','#193e75'],
  ['lake','#50a892','#245e5f'],['stream','#79cfbf','#2b717f']
]){
  mapColors[kind]=[shallow,...mapColors.water.slice(1)]
  mapColors['deep-'+kind]=[deep,...mapColors.deep.slice(1)]
}
function ramp(hex){
  const n=parseInt(hex.slice(1),16)
  return Array.from({length:5},(_,i)=>{
    const v=(i-2)*6
    return [n>>16,(n>>8)&255,n&255].map(t=>Math.max(0,Math.min(255,t+v)))
  })
}
const inks=[0,1,2,3].map(r=>Object.fromEntries(Object.entries(mapColors).map(([k,c])=>
  [k,ramp(Array.isArray(c)?c[r]:c)])))
const meadowInks={...inks[0],grass:ramp(meadowGreen)}

// The preview uses broad biome colors while the exact sample lattice fills in.
// It has the same bounds as the final tile so labels and hit areas never shift.
const planetInks=biomes.map(({tint},index)=>{
  const n=parseInt(tint.slice(1),16),rgb=[n>>16,(n>>8)&255,n&255]
  const palette=inks[surveys[index].palette]
  return Object.fromEntries(Object.entries(palette).map(([key,row])=>[key,
    ['grass','moss','gravel','ash','snow','sand'].includes(key)?
      row.map(c=>c.map((v,ch)=>Math.round(v*.45+rgb[ch]*.55))):row]))
})
const floors={rainforest:'rainforest',elfwood:'elfwood',obsidian:'obsidian',sulfur:'sulfur',meadow:'grass',forest:'moss',desert:'sand',wetlands:'moss',highlands:'gravel',coast:'grass',badlands:'ash',tundra:'snow'}
const gradients=new Map([...inks,meadowInks].map(p=>[p,[]]))
const realmInks=z=>bloomreach(z)?meadowInks:inks[z.r]
function climateColor(z,code,level){
  const ramps=realmInks(z)
  const color=(b,i)=>ramps[floors[terrains[b]]||'grass'][i]
  const weight=code>>>8
  const p=code&15,q=code>>4&15
  if(!weight)return color(p,level)
  const key=code*5+level
  return gradients.get(ramps)[key]??=color(p,level).map((v,c)=>Math.round((v*(14-weight)+color(q,level)[c]*weight)/14))
}
// Whole-planet tiles span several regions. They only need the shared
// coastline and climate field, never streets, bridges or a generated town.
function broadColor(z,a,b,level,coastWidth=48){
  const gap=coastDistance(planetBounds(z.worldSeed,z.r,z.frontier),a*W,b*H)
  if(gap<=coastWidth)return realmInks(z)[gap< -coastWidth?'deep-sea':gap<0?'sea':'beach'][level]
  if(!Number.isInteger(z.frontier))return climateColor(z,climateSample(z.worldSeed,z.r,a,b),level)
  const biome=biomeAt(z.worldSeed,z.r,a,b,z.frontier)
  return planetInks[z.frontier][floors[biome]||'grass'][level]
}
export function previewColor(z,u=0,v=0){
  return broadColor(z,z.i+u,z.j+v,2)
}

// Use the world's actual surface query for every pixel. A worker completes
// whole tiles. Browsers without workers can yield between rows of the same tile.
const terrainMarks={highlands:1,tundra:2,forest:3,elfwood:4,rainforest:5}
const narrow=new Set(['dirt','road','stone','wood'])
export function sampleRows(z,n,m,tile,start=0,end=m,span=1){
  const palette=planetInks[z.frontier]||realmInks(z)
  const local=span===1&&Number.isInteger(z.frontier)?z.biome||biomeAt(z.worldSeed,z.r,z.i,z.j,z.frontier):null
  // Emphasize beaches and surf without covering the smaller islands.
  const coastWidth=Math.max(48,Math.min(400,W*span/n*1.5))
  const markOffset=n*m*4
  for(let y=start;y<end;y++)for(let x=0;x<n;x++){
    const u=(x+.5)*span/n-.5,v=(y+.5)*span/m-.5
    let type=span===1?mapMaterial(z,u*W,v*H,true,true):null
    const a=z.i+u,b=z.j+v
    // Optional fifth plane for atlas decoration. Never mark a road,
    // bridge, town courtyard or shore, even below their display scale.
    if(tile.length>markOffset){
      const climate=typeof type==='number'?terrains[type&15]:
        type==='snow'?'tundra':type==='gravel'?'highlands':type==='moss'?local:null
      tile[markOffset+y*n+x]=terrainMarks[climate]||0
    }
    // A narrow path or bank gets less than one texel at overview scale.
    // Preserve the water under bridges and defer paths until closer zoom.
    if(n<=22&&typeof type==='string'&&narrow.has(type)){
      const flow=type==='wood'&&waterKind(z,u*W,v*H,true)
      type=flow||(local?floors[local]:climateSample(z.worldSeed,z.r,a,b))
    }
    const h=span===1?Math.sin(a*4+b*2.7)+Math.cos(b*7-a*3)+.48*Math.sin(a*13+b*15):
      Math.sin(a*.48+b*.21)+Math.cos(b*.83-a*.39)+.48*Math.sin(a*1.5+b*1.07)
    const level=Math.min(4,Math.max(0,Math.round(h+2)))
    const beach=type==='sand'&&coastDistance(planetBounds(z.worldSeed,z.r,z.frontier),a*W,b*H)<80
    const rgb=span>1?broadColor(z,a,b,level,coastWidth):typeof type==='number'?climateColor(z,type,level):
      beach?realmInks(z).beach[level]:(palette[type]||palette.grass)[level]
    const p=(y*n+x)*4
    tile[p]=rgb[0];tile[p+1]=rgb[1];tile[p+2]=rgb[2];tile[p+3]=255
  }
}

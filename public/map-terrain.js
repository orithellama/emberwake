import {W,H} from './world.js'
import {mapMaterial} from './art/continents.js'

const mapColors={
  grass:['#d86677','#ad533c','#a0b590','#69558a'],
  deep:['#1d567f','#30365c','#375396','#281c51'],
  water:['#3198a5','#497591','#4985b6','#343466'],
  sand:['#e8bc78','#ea8650','#f4dd9e','#bc98af'],
  moss:['#417968','#7e4943','#629987','#413e76'],
  dirt:['#f5b572','#ce7340','#dec28c','#b58598'],
  stone:'#8c7c88',gravel:'#756875',ash:'#664652',snow:'#ebeed9',moonstone:'#bdb5de',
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
const inks=[0,1,2,3].map(r=>Object.fromEntries(Object.entries(mapColors).map(([k,c])=>{
  const hex=Array.isArray(c)?c[r]:c
  const n=parseInt(hex.slice(1),16)
  return [k,Array.from({length:5},(_,i)=>{
    const v=(i-2)*6
    return [n>>16,(n>>8)&255,n&255].map(t=>Math.max(0,Math.min(255,t+v)))
  })]
})))

// The preview uses broad biome colors while the exact sample lattice fills in.
// It has the same bounds as the final tile so labels and hit areas never shift.
const floors={meadow:'grass',forest:'moss',desert:'sand',wetlands:'moss',highlands:'gravel',coast:'grass',badlands:'ash',tundra:'snow'}
export function previewColor(z){
  return inks[z.r][floors[z.biome]||'grass'][2]
}

// Use the world's actual surface query for every pixel. A worker completes
// whole tiles. Browsers without workers can yield between rows of the same tile.
export function sampleRows(z,n,m,tile,start=0,end=m){
  const palette=inks[z.r]
  for(let y=start;y<end;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n-.5,v=(y+.5)/m-.5
    const type=mapMaterial(z,u*W,v*H,true)
    const a=z.i+u,b=z.j+v
    const h=Math.sin(a*4+b*2.7)+Math.cos(b*7-a*3)+.48*Math.sin(a*13+b*15)
    const rgb=(palette[type]||palette.grass)[Math.min(4,Math.max(0,Math.round(h+2)))]
    const p=(y*n+x)*4
    tile[p]=rgb[0];tile[p+1]=rgb[1];tile[p+2]=rgb[2];tile[p+3]=255
  }
}

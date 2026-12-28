import {raw} from './harvests.js'
import {fieldMaterials} from './regions.js'
import {cargo,cargoArt} from './cargo.js'
import {gearArt,specimen} from './wiki-art.js'
import {gearInfo} from './gear.js'
import {icon} from './art/icons.js'
import {rareArt,rares} from './scarcity.js'

const guildIcons={
  copperOre:{color:'#ed8d45',shape:'ore'},ironOre:{color:'#abbcda',shape:'ore'},
  copperBar:{color:'#ed8d45',shape:'ingot'},ironBar:{color:'#abbcda',shape:'ingot'},
  roseOil:{color:'#e6607e',shape:'sap'},glowSalt:{color:'#50dbe6',shape:'ore'},
  leather:{color:'#c88d54',shape:'fiber'}
}

// A stack looks the same in the bag, the bank, and on the ground.
export function itemArt(id){
  if(id==='escapeScroll'){
    const c=document.createElement('canvas')
    c.width=c.height=20
    const g=c.getContext('2d')
    const shades={x:'#241533',b:'#c78356',w:'#fff5cb',o:'#f8ce86',a:'#368296',m:'#b2ffeb'}
    const paper=['  xxxxxxxxxxxxx',' xwwwwwwwwwwwobx',' xobbbbbbbboxobx','  xwwwwwwwooxxx','  xwobobowwox','  xwwwwwwwwox','  xwwwaawwwox','  xwwammawwox','  xwamwwmawox','  xwwammawwox','  xwwwaawwbox','  xwwwwwwwbox',' xxxxxxxxxxox','xwwwwwwwwwwbox','xobbbbbbbbboox',' xxxxxxxxxxxx']
    paper.forEach((line,y)=>[...line].forEach((char,x)=>{
      if(shades[char]){g.fillStyle=shades[char];g.fillRect(x+2,y+2,1,1)}
    }))
    return c
  }
  if(guildIcons[id])return cargoArt(id,guildIcons)
  if(id==='cowhide')return icon('hide')
  if(raw[id])return cargoArt(id,raw)
  if(fieldMaterials[id])return cargoArt(id,fieldMaterials)
  if(cargo[id])return cargoArt(id)
  const [kind,index]=id.split(':')
  if(kind==='gear')return gearArt(gearInfo(Number(index)))
  if(kind==='metal')return specimen('material',Number(index))
  if(kind==='fish'||kind==='meal')return specimen(kind,Number(index))
  return Object.hasOwn(rares,id)?rareArt(id):icon(id)
}

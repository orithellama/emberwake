import {raw} from './harvests.js'
import {fieldMaterials} from './regions.js'
import {cargo,cargoArt} from './cargo.js'
import {gearArt,specimen} from './wiki-art.js'
import {gearInfo} from './gear.js'
import {icon} from './art/icons.js'
import {rareArt,rares} from './scarcity.js'

// A stack looks the same in the bag, the bank, and on the ground.
export function itemArt(id){
  if(raw[id])return cargoArt(id,raw)
  if(fieldMaterials[id])return cargoArt(id,fieldMaterials)
  if(cargo[id])return cargoArt(id)
  const [kind,index]=id.split(':')
  if(kind==='gear')return gearArt(gearInfo(Number(index)))
  if(kind==='metal')return specimen('material',Number(index))
  if(kind==='fish'||kind==='meal')return specimen(kind,Number(index))
  return Object.hasOwn(rares,id)?rareArt(id):icon(id)
}

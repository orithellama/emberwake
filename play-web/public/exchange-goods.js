import {harvestCatalogue} from './harvests.js'
import {gearInfo,design,materials,slots,tiers,nightWeapons} from './gear.js'
import {adjustStack,fitsPack,stacks} from './pack.js'
import {recordDesign} from './heirlooms.js'

// Prefix every adventure stack, especially wood and ore. Quay oak and Tide
// iron already use those keys in existing banks, projects and open orders.
const names=new Map(harvestCatalogue.map(({id,name})=>['pack:'+id,name]))
names.set('pack:potion','Health tonic')
names.set('pack:manaPotion','Mana potion')
const last=design(materials.length-1,slots.length-1,tiers.length-1,7)
function tradeName(item){
  if(typeof item!=='string')return
  if(names.has(item))return names.get(item)
  if(!/^pack:gear:(0|[1-9]\d{0,3})$/.test(item))return
  const id=Number(item.slice(10))
  // The forge ranges straddle a set of untradeable night weapons.
  if(id>last||nightWeapons.some(n=>n.id===id))return
  const gear=gearInfo(id)
  return gear.name+' · '+gear.rarity+' · Lv. '+gear.level
}

export function applyExchange(s,{item,qty}){
  if(!s?.pack||!tradeName(item)||!Number.isInteger(qty)||!qty||Math.abs(qty)>999)return false
  const key=item.slice(5)
  // Two free tonics at character creation cannot be farmed as sale income.
  if(key==='potion'&&qty<0&&s.bag.potion+qty<2)return false
  if(qty>0&&key.startsWith('gear:')){
    // The hosted simulation has its own bundled pack module and catalogue
    // WeakMap. The verified forge range above is the allowlist here.
    if(!fitsPack(s,{[key]:qty}))return false
    const id=Number(key.slice(5))
    const owned=s.armory.owned.find(g=>g.id===id)
    if(owned)owned.count+=qty
    else s.armory.owned.unshift({id,count:qty})
    recordDesign(s.armory,id)
    return true
  }
  return adjustStack(s,key,qty)
}

export const exchange={
  name:tradeName,
  move:applyExchange,
  pack(s){
    const goods={}
    if(s?.pack)for(const {id,count} of stacks(s)){
      const key='pack:'+id,qty=id==='potion'?count-2:count
      if(qty>0&&tradeName(key))goods[key]=qty
    }
    return goods
  }
}

// Populate buy orders lazily. Never send the entire forge catalogue, or add
// thousands of options to a phone's select control.
let designs
export function requestGoods(search=''){
  const term=search.trim().toLowerCase()
  const matches=o=>o[1].toLowerCase().includes(term)
  const options=Array.from(names).filter(matches)
  if(term.length>=2){
    designs??=Array.from({length:last+1},(_,id)=>{
      const key='pack:gear:'+id
      return [key,tradeName(key)]
    }).filter(o=>o[1])
    for(const entry of designs)if(matches(entry)){
      options.push(entry)
      if(options.length>=90)break
    }
  }
  return options
}

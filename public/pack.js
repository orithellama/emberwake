import {recordDesign} from './heirlooms.js'
import {fieldMaterials} from './regions.js'
import {raw} from './harvests.js'
import {cargo} from './cargo.js'
import {plants} from './botany.js'
import {rares} from './scarcity.js'
import {W,H} from './world.js'

export const packFull='Backpack full · Drop a stack or visit a bank'
export const packUpgrades=[
  {name:'Trail pack',level:3,coin:260},
  {name:'Ranger pack',level:6,coin:640},
  {name:'Voyager pack',level:10,coin:1400},
  {name:'Starfarer pack',level:15,coin:2800},
  {name:'Voidrunner pack',level:20,coin:4600},
  {name:'Astral pack',level:25,coin:7200},
]
export const capacity=s=>28+7*(s.pack?.tier||0)
const staples=['potion','manaPotion','shroom','crystal','wood','ore','flower',...Object.keys(plants),...Object.keys(cargo),...Object.keys(raw),...Object.keys(fieldMaterials).filter(id=>!raw[id])]
// Permanent bonuses live on the character. Only expendable supplies take space.
const fixed=new Set(['lining','rune','sentinel'])
const previous=new WeakMap()
const catalogueSize=new WeakMap()
// Match the existing save validator and the lower cap in initScarcity.
// A large vault balance can be withdrawn in smaller portions.
const carryLimit=id=>Object.hasOwn(rares,id)?1e6:1e9

// Keep one source of truth for each quantity. Crafting, hotkeys, fishing and
// the market all read these same records. A slot is keyed by identity, never name.
function ledgers(s){
  return [
    ['',s.bag,staples],
    ['',s.drops,Object.keys(rares)],
    ['',s.workshop,Object.keys(s.workshop).filter(id=>!fixed.has(id))],
    ['metal:',s.armory.stock],
    ['fish:',s.fishing.held],
    ['meal:',s.fishing.meals],
  ]
}
export function stacks(s){
  const result=[]
  for(const [prefix,data,keys] of ledgers(s)){
    for(const key of keys||data.keys()){
      if(data[key]>0)result.push({id:prefix+key,count:data[key]})
    }
  }
  // The save records total ownership. Each occupied socket reserves one
  // copy outside the bag, leaving only spares available to trade or drop.
  const worn=new Set(Object.values(s.armory.equipped))
  for(const item of s.armory.owned){
    const count=item.count-(worn.has(item.id)?1:0)
    if(count>0)result.push({id:'gear:'+item.id,count})
  }
  return result
}

export function initPack(s,gearCount){
  catalogueSize.set(s,gearCount)
  const saved=s.pack, tier=saved?.tier
  s.pack={tier:Number.isInteger(tier)&&tier>=0&&tier<=packUpgrades.length?tier:0,locker:{},floor:{}}
  if(saved){
    const allowed=new Set()
    for(const [prefix,data,keys] of ledgers(s)){
      for(const key of keys||data.keys())allowed.add(prefix+key)
    }
    const valid=(id,n)=>typeof id==='string'&&Number.isSafeInteger(n)&&n>0&&(
      allowed.has(id)||/^gear:(0|[1-9]\d*)$/.test(id)&&Number(id.slice(5))<gearCount)
    for(const [id,n] of Object.entries(saved.locker||{})){
      if(valid(id,n)){
        s.pack.locker[id]=n
        if(id.startsWith('gear:'))recordDesign(s.armory,Number(id.slice(5)))
      }
    }
    for(const [key,list] of Object.entries(saved.floor||{})){
      if(!/^[0-3]:-?\d+:-?\d+:[a-z0-9-]*$/.test(key)||!Array.isArray(list))continue
      for(const p of list){
        if(!valid(p?.item,p?.count)||p.count>carryLimit(p.item)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>W/2||Math.abs(p.y)>H/2)continue
        ;(s.pack.floor[key]??=[]).push({item:p.item,count:p.count,x:p.x,y:p.y})
      }
    }
  }
  previous.delete(s)
  return settlePack(s)
}

// Spend ingredients before checking the output. A recipe can replace the
// last unit of an ingredient even when the pack is completely full.
export function fitsPack(s,gain,cost={}){
  if(!s.pack)return true
  const counts=new Map(stacks(s).map(({id,count})=>[id,count]))
  for(const [id,n] of Object.entries(cost)){
    if(!counts.has(id))continue
    if(n>=counts.get(id))counts.delete(id)
    else counts.set(id,counts.get(id)-n)
  }
  for(const [id,n] of Object.entries(gain)){
    if(n<=0||id==='coin'||fixed.has(id))continue
    const next=(counts.get(id)||0)+n
    if(next+(worn(s,id)?1:0)>carryLimit(id))return false
    counts.set(id,next)
  }
  return counts.size<=capacity(s)
}

export function knownStack(s,id){
  if(typeof id!=='string')return false
  if(id.startsWith('gear:'))return /^gear:(0|[1-9]\d*)$/.test(id)&&Number(id.slice(5))<catalogueSize.get(s)
  return ledgers(s).some(([prefix,data,keys])=>keys?keys.includes(id):
    id.startsWith(prefix)&&/^(0|[1-9]\d*)$/.test(id.slice(prefix.length))&&Number(id.slice(prefix.length))<data.length)
}

// Only move exact backpack stacks. Sales and exchange orders must never
// substitute a different kind of wood or consume the copy being worn.
export function adjustStack(s,id,delta){
  if(typeof id!=='string'||!Number.isSafeInteger(delta)||!delta)return false
  if(delta<0){
    const held=stacks(s).find(item=>item.id===id)
    if(!held||held.count< -delta)return false
  }else{
    if(!knownStack(s,id)||!fitsPack(s,{[id]:delta}))return false
  }
  change(s,id,delta)
  return true
}
function change(s,id,delta){
  if(id.startsWith('gear:')){
    const code=Number(id.slice(5)), entries=s.armory.owned
    if(delta>0)recordDesign(s.armory,code)
    const item=entries.find(entry=>entry.id===code)
    if(!item)entries.unshift({id:code,count:delta})
    else if(!(item.count+=delta))entries.splice(entries.indexOf(item),1)
    return
  }
  for(const [prefix,data,keys] of ledgers(s)){
    if(keys?keys.includes(id):id.startsWith(prefix)){
      data[id.slice(prefix.length)]+=delta
      return
    }
  }
}
function store(s,id,count){
  change(s,id,-count)
  s.pack.locker[id]=(s.pack.locker[id]||0)+count
}
const worn=(s,id)=>id.startsWith('gear:')&&Object.values(s.armory.equipped).includes(Number(id.slice(5)))

// Only a one-time migration of an overfull legacy save uses the bank.
// New rewards beyond capacity fall to the ground beside the player.
export function settlePack(s,game){
  const list=stacks(s), limit=capacity(s), before=previous.get(s)
  if(list.length>limit){
    const priority=({id})=>before?.has(id)?1:0
    list.sort((a,b)=>priority(b)-priority(a))
    for(const {id,count} of list.slice(limit)){
      if(game){
        placeLoot(game,id,count)
        change(s,id,-count)
      }else store(s,id,count)
    }
  }
  previous.set(s,new Set(list.slice(0,limit).map(item=>item.id)))
  return Math.max(0,list.length-limit)
}

export function atLocker(game){
  return game.s.inside==='room-bank'
}

// Never give a serialized object a live interaction handler or trust its
// name. A live pickup refers to exactly one saved record in its own zone.
function attach(game,z,record){
  const {item,x,y,count}=record
  const id=z.key+'@pickup'+z.objects.length
  z.objects.push({id,kind:'pickup',item,count,x,y,name:game.itemName(item),record})
}
export function populateLoot(game,z){
  for(const p of game.s.pack.floor[z.key]||[])attach(game,z,p)
}
export function placeLoot(game,item,count,at=game.s){
  const {s,zone:z}=game,list=s.pack.floor[z.key]??=[]
  const near=z.objects.filter(o=>!o.gone&&o.kind==='pickup')
  const prior=near.find(o=>o.item===item&&o.count+count<=carryLimit(item)&&Math.hypot(o.x-at.x,o.y-at.y)<26)
  if(prior){
    prior.count+=count
    prior.record.count=prior.count
    return
  }
  // Ground loot stays at the victim, even on a long ranged kill. If a
  // flying enemy died over an obstacle, keep an accessible fallback.
  let x=s.x,y=s.y
  if(at!==s&&game.clearDropSpot(at.x,at.y)){x=at.x;y=at.y}
  for(const [dx,dy] of [[15,9],[-15,9],[0,19],[21,-6],[-21,-6],[0,-16],[28,9],[-28,9]]){
    const a=Math.round(at.x+dx),b=Math.round(at.y+dy)
    if(!game.clearDropSpot(a,b))continue
    if(near.some(o=>Math.hypot(o.x-a,o.y-b)<13))continue
    x=a;y=b;break
  }
  const record={item,count,x,y}
  list.push(record)
  attach(game,z,record)
}
export function dropStack(game,id,n=1){
  const item=stacks(game.s).find(o=>o.id===id)
  if(!item||!Number.isSafeInteger(n)||n<1||n>item.count)return false
  placeLoot(game,id,n)
  change(game.s,id,-n)
  game.sound('loot')
  game.emit('save')
  game.emit('toast','Dropped '+n+' × '+game.itemName(id))
  return true
}
export function takeLoot(game,o){
  const {s,zone:z}=game,list=s.pack.floor[z.key]
  if(o.gone||!list?.includes(o.record)||!z.objects.includes(o))return false
  if(!fitsPack(s,{[o.item]:o.count})){
    game.emit('toast',packFull)
    return false
  }
  change(s,o.item,o.count)
  list.splice(list.indexOf(o.record),1)
  if(!list.length)delete s.pack.floor[z.key]
  o.gone=true
  game.gesture('gather',o,.23)
  game.pop(o,'+'+o.count+' '+o.name)
  game.sound('loot')
  game.emit('save')
  return true
}
export function moveStack(game,id,withdraw=false,quantity=Infinity){
  const s=game.s, locker=s.pack.locker
  if(typeof id!=='string'||!game.canRest()||!atLocker(game)||quantity!==Infinity&&(!Number.isSafeInteger(quantity)||quantity<1))return false
  if(withdraw){
    if(!Object.hasOwn(locker,id))return false
    const n=Math.min(quantity,locker[id])
    if(!fitsPack(s,{[id]:n}))return false
    change(s,id,n)
    locker[id]-=n
    if(!locker[id])delete locker[id]
  }else{
    const item=stacks(s).find(item=>item.id===id)
    const available=item?.count||0
    const n=Math.min(available,quantity)
    if(n<1||!Number.isSafeInteger((locker[id]||0)+n))return false
    store(s,id,n)
  }
  game.emit('save')
  return true
}

export function upgradePack(game){
  const s=game.s, next=packUpgrades[s.pack.tier]
  if(!next||s.level<next.level||s.bag.coin<next.coin)return false
  s.bag.coin-=next.coin
  s.pack.tier++
  game.sound('level')
  game.emit('save')
  game.emit('toast',next.name+' · '+capacity(s)+' slots')
  return true
}

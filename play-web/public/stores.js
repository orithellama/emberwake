import {timberOffer,timberValue} from './harvest-levels.js'
import {hash} from './world.js'
import {raw,planetIndex} from './harvests.js'
import {cargo} from './cargo.js'
import {fieldMaterials} from './regions.js'
import {rares} from './scarcity.js'
import {plants} from './botany.js'
import {adjustStack,fitsPack,packFull,stacks} from './pack.js'
import {design,slots,gearInfo,gearCount,equipLabel,bonuses,tiers} from './gear.js'
import {goods,localSupply,nearestSite,quoteTrade} from './realms.js'
import {shopDay as day,shopKey,purseBalance,payShop,shortPurse} from './shop-purse.js'
import {negotiatedSale} from './bargain.js'

export {shopKey}

const departments={
  general:['General store','bag'],
  smith:['Blacksmith','hammer','armor','helmet','shield','pick','axe','legs'],
  weapons:['Weaponsmith','sword','sword','gun','sword','gun'],
  archery:['Archery','bow','crossbow','band','crossbow','boots'],
  magic:['Arcane shop','staff','staff','wand','ring','charm'],
  outfitter:['Outfitter','boots','boots','armor','band','helmet','legs']
}
export const storeName=id=>departments[id][0]
export const storeIcon=id=>departments[id][1]
export const shopFunds=(s,store='general')=>Object.hasOwn(departments,store)?purseBalance(s,store,nearestSite(s)):0
const lot=s=>hash(s.seed,planetIndex(s),s.i,s.j,177)
const materialsWanted={
  smith:['ore','copperOre','ironOre','copperBar','ironBar','coalheart','skyflint','parts'],
  weapons:['parts','ironBar','copperBar','skyflint'],
  archery:['wood','planks','quiver','leather','ironbark','resin'],
  magic:['crystal','essence','focus','ward','potion','manaPotion','glowSalt','roseOil','starheart','pearl','riftstone'],
  outfitter:['hide','cowhide','leather','nightlace','rainvine']
}
export function accepts(store,id){
  if(!Object.hasOwn(departments,store)||typeof id!=='string')return false
  if(store==='general')return true // Only spare inventory stacks can be quoted.
  if(id.startsWith('gear:')){
    const index=Number(id.slice(5))
    if(!Number.isInteger(index)||index<0||index>=gearCount||id!=='gear:'+index)return false
    const {slot}=gearInfo(index)
    return departments[store].includes(slot,2)||(store==='archery'&&slot==='bow')
  }
  if(/^metal:(0|[1-9]\d*)$/.test(id))return store===['archery','smith','magic'][Number(id.slice(6))%3]
  return materialsWanted[store].includes(raw[id]?.base||id)
}
export function storesAt({s,zone}){
  const types=['general'],type=zone.type
  if(s.inside==='moon')return [...types,'magic','weapons']
  if(type==='city')return [...types,'smith','weapons',lot(s)%2?'magic':'outfitter']
  if(type==='village')return [...types,'archery',lot(s)%2?'outfitter':'magic']
  if(type==='quays')return [...types,'archery','weapons']
  if(type==='borough'||type==='haven'||type==='fair')return [...types,'smith','magic']
  if(type==='harbor')return [...types,'outfitter']
  if(type==='caravan')return types
  return [...types,['smith','weapons','archery','magic','outfitter'][lot(s)%5]]
}

// The merchant beside each extra stall opens its own shop first. A single
// town counter doubles as the directory for that town's other merchants.
export function stallStore(game,o){
  if(!o||o.caravan||!game.zone.objects.includes(o))return 'general'
  const stalls=game.zone.objects.filter(p=>p.kind==='market'&&!p.gone&&!p.story)
  const near=p=>Math.hypot(p.x-o.x,p.y-o.y)
  const best=stalls.reduce((a,p)=>!a||near(p)<near(a)?p:a,null)
  return storesAt(game)[stalls.indexOf(best)]||'general'
}
export const storePrompt=(game,o)=>o.story&&o.prompt?o.prompt:'Trade · '+storeName(stallStore(game,o))

const value={resin:9,starheart:19,pearl:14,parts:4,hide:3,planks:1,rations:1,ward:4,essence:6,chart:9,pilot:16}
export function appraisal(id){
  if(typeof id!=='string')return 0
  const [kind,n]=id.split(':')
  if(kind==='gear'){
    const index=Number(n)
    if(!Number.isInteger(index)||index<0||index>=gearCount)return 0
    const item=gearInfo(index)
    if(item.infernal)return 3600
    return item.heirloom?(item.rarity==='Celestial'?2400:1200):item.nightfire?560:[5,14,40,110,345][item.tier]+item.realm*2
  }
  if(kind==='metal')return [2,4,7][n%3]
  if(kind==='fish')return [1,2,4,9][n%4]
  if(kind==='meal')return [2,3,5,10,5][n]
  if(Object.hasOwn(cargo,id))return Math.floor(cargo[id].base*.5)
  if(raw[id]?.node==='tree')return timberValue(id)
  if(Object.hasOwn(fieldMaterials,id))return 3
  const key=raw[id]?.base||id
  if(Object.hasOwn(goods,key))return Math.max(1,Math.floor(goods[key]*.32))
  return Object.hasOwn(value,id)?value[id]:1
}
export function category(id){
  if(id.startsWith('gear:'))return 'Gear'
  const key=raw[id]?.base||id
  if(id.startsWith('fish:')||id.startsWith('meal:')||plants[key]||['shroom','rations','potion','manaPotion'].includes(key))return 'Food'
  return 'Goods'
}
export function details(id){
  if(id.startsWith('gear:')){
    const item=gearInfo(Number(id.slice(5)))
    return item.rarity+' · '+item.type+' · '+equipLabel(item)+' · '+bonuses(item.bonus)
  }
  if(cargo[id])return 'Cargo from '+cargo[id].origin+'. Check Planet cargo for premium buyers.'
  if(raw[id])return raw[id].source
  if(fieldMaterials[id])return fieldMaterials[id].source
  if(rares[id])return rares[id].source
  if(id.startsWith('metal:'))return 'A forge material for crafting equipment.'
  return category(id)==='Food'?'From your food supplies.':'From your backpack.'
}

// A design is drawn from the existing catalogue. Never sell the exclusive
// night weapons. A town's finite allotment refreshes at in-game midnight.
export function specialty(game,store){
  const {s}=game
  if(store==='general'||!storesAt(game).includes(store))return []
  const key=shopKey(s,store),ledger=s.shopOrders
  const bought=ledger?.day===day(s)?ledger.sold?.[key]:null
  return departments[store].slice(2).map((slot,i)=>{
    const rng=hash(lot(s),day(s),i,departments[store].length)
    const material=3*s.r+(rng%3)
    const tier=i===0?0:i===1?1:1+(rng>>>4)%2
    const code=design(material,slots.findIndex(o=>o.id===slot),tier,((rng>>>31)*4+i)%8)
    const art='gear:'+code,item=gearInfo(code)
    const supply=tier===0?3:tier===1?2:1
    const used=Number.isSafeInteger(bought?.[code])?Math.max(0,bought[code]):0
    const unit=tiers[tier].coin*2+8+item.realm*5
    return {art,label:item.name,detail:details(art),unit,stock:Math.max(0,supply-used)}
  })
}
const invalid=error=>({max:0,total:0,unit:0,error})
export function quoteSpecial(game,store,id,count=1){
  const {s}=game
  const offer=specialty(game,store).find(item=>item.art===id)
  if(!offer||!Number.isSafeInteger(count)||count<1||count>1e9)return invalid('Invalid order.')
  if(!nearestSite(s).health)return invalid('Market closed.')
  const {stock,unit}=offer,total=unit*count
  const fits=fitsPack(s,{[id]:1})
  const max=fits?Math.min(stock,Math.floor(s.bag.coin/unit)):0
  const error=count>stock?'Restocks at midnight.':!fits?packFull:count>max?'Not enough crowns.':''
  return {max,total,unit,error}
}
export function buySpecial(game,store,id,count,expected){
  const {s}=game,q=quoteSpecial(game,store,id,count)
  if(q.error)return q.error
  if(q.total!==expected)return 'Offer changed. Review your order.'
  if(!adjustStack(s,id,count))return packFull
  s.bag.coin-=q.total
  payShop(s,store,nearestSite(s),q.total)
  const key=shopKey(s,store),code=id.slice(5)
  const sold=s.shopOrders.sold={...s.shopOrders.sold}
  const shop=sold[key]={...sold[key]}
  shop[code]=(Number.isSafeInteger(shop[code])?Math.max(0,shop[code]):0)+count
  game.train('diplomacy',2*count)
  game.sound('loot');game.emit('save')
  return ''
}

// Local staples follow the demand curve up to the storehouse limit. Beyond
// that, the buyer can recycle the surplus for one crown per item.
export function quoteSale(s,id,count=1,store='general'){
  if(!Number.isSafeInteger(count)||count<1||count>1e9)return invalid('Invalid quantity.')
  if(!accepts(store,id))return invalid('Try the general store for this item.')
  const held=stacks(s).find(entry=>entry.id===id)?.count
  if(!held)return invalid('No spare copies in your pack.')
  const site=nearestSite(s)
  if(!site.health)return invalid('Market closed.')
  const staple=Object.keys(goods).find(key=>localSupply(s,key)===id)
  const room=staple?96-site.stock[staple]:0
  const spare=1e9-s.bag.coin,funds=shopFunds(s,store),budget=Math.min(spare,funds)
  const value=raw[id]?.node==='tree'||id==='wood'?timberOffer(s,id,site):appraisal(id)
  let unit=Math.ceil(value*(store==='general'?1:1.6))
  let max=Math.min(held,Math.floor(budget/unit)),total=count*unit
  if(staple){
    if(room>0){
      const first=quoteTrade(s,id,false,1,store)
      unit=first.total
      max=first.max
      if(max===room)max+=Math.min(held-room,budget-quoteTrade(s,id,false,room,store).total)
      total=quoteTrade(s,id,false,Math.min(count,room),store).total+Math.max(0,count-room)
    }else{
      unit=1;max=Math.min(held,budget);total=count
    }
  }
  const error=count>held?'Not enough items.':total>spare?'Purse full.':total>funds?shortPurse:''
  return {max,total,unit,error,staple,restock:Math.min(room,count)}
}
export function sellStack(game,id,count,expected,store='general',deal){
  const {s}=game,base=quoteSale(s,id,count,store)
  if(base.error)return base.error
  if(store!=='general'&&!storesAt(game).includes(store))return 'Shop unavailable here.'
  const q=deal?negotiatedSale(game,store,id,count,base,deal):base
  if(q?.error)return q.error
  if(!Number.isSafeInteger(q?.total)||q.total<1||q.total!==expected)return 'Offer changed. Review your order.'
  if(q.total>shopFunds(s,store))return shortPurse
  if(q.total>1e9-s.bag.coin)return 'Purse full.'
  if(!adjustStack(s,id,-count))return 'Not enough items.'
  const site=nearestSite(s)
  payShop(s,store,site,-q.total)
  if(base.staple)site.stock[base.staple]+=base.restock
  s.bag.coin+=q.total
  game.train('diplomacy',2*Math.min(count,10)+(q.xp||0))
  game.sound('loot');game.emit('save')
  return ''
}

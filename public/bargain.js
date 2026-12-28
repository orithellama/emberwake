import {gearInfo} from './gear.js'
import {points,rank} from './professions.js'
import {nearestSite,price} from './realms.js'
import {shopKey,shopDay,purseBalance} from './shop-purse.js'

export const argumentsByLevel=[
  {level:5,id:'route',name:'Trade routes',line:'I can save you a supply run.'},
  {level:25,id:'contacts',name:'Guild contacts',line:'My guild can find a buyer for this.'},
  {level:60,id:'broker',name:'Royal broker',line:'The court pays a premium for my seal.'}
]

// The item and size of the lot determine which claims the buyer believes.
// Evaluate the same facts at checkout. Browsing and pitching spend nothing.
export function pitches(s,id,count,q){
  const reasons=[{id:'resale',name:'Quick resale',line:'You can put this on the shelf today.',bonus:10}]
  if(id.startsWith('gear:')){
    const item=gearInfo(Number(id.slice(5)))
    reasons.push({id:'quality',name:'Workmanship',line:'Look at the finish. '+item.rarity+' gear holds its value.',bonus:30+item.tier*3})
  }else if(q.staple){
    const low=nearestSite(s).stock[q.staple]<15
    reasons.push(low?{id:'shortage',name:'Local shortage',line:'Your shelves are nearly empty.',bonus:36}:
      {id:'supply',name:'Steady supply',line:'Keep a little extra for the next caravan.',bonus:16})
  }else reasons.push({id:'delivery',name:'Delivery costs',line:'I brought it all the way to your counter.',bonus:22})
  if(count>=3)reasons.push({id:'bulk',name:'Bulk lot',line:'One deal saves you buying each piece separately.',bonus:40})
  const level=rank(s,'diplomacy')
  const best=argumentsByLevel.filter(a=>level>=a.level).at(-1)
  if(best)reasons.push({...best,bonus:30+Math.floor(best.level/3)})
  const next=argumentsByLevel.find(a=>level<a.level)
  if(next)reasons.push({...next,locked:true})
  return reasons
}

export function askFor(s,store,id,count,q,ask,reason){
  return {shop:shopKey(s,store),day:shopDay(s),id,count,base:q.total,ask,reason}
}

export function negotiatedSale({s},store,id,count,q,deal){
  const fail=error=>({...q,error,xp:0})
  if(q.error)return fail(q.error)
  const {ask,reason}=deal
  if(deal.shop!==shopKey(s,store)||deal.day!==shopDay(s)||id!==deal.id||count!==deal.count||deal.base!==q.total)
    return fail('Offer changed. Start a new negotiation.')
  if(!Number.isSafeInteger(ask)||ask<=q.total||ask>1e9)return fail('Ask for more than the opening bid.')
  const pitch=pitches(s,id,count,q).find(p=>p.id===reason)
  if(!pitch||pitch.locked)return fail('Choose an available argument.')
  const level=rank(s,'diplomacy'),site=nearestSite(s)
  const extra=Math.round(q.total*(pitch.bonus+Math.floor(level/5))/100)
  let limit=Math.min(purseBalance(s,store,site),1e9-s.bag.coin,q.total+extra)
  // A merchant won't exceed their replacement cost on local supplies.
  if(q.staple){
    const full={...site,stock:{...site.stock,[q.staple]:site.stock[q.staple]+q.restock}}
    const preview={...s,professions:{...s.professions,diplomacy:points(s,'diplomacy')+2*Math.min(count,10)+12}}
    limit=Math.min(limit,(price(preview,id,full).buy-1)*count)
    if(q.restock<count)limit=q.total
  }
  if(limit<=q.total)return fail('My opening bid is as high as I can go.')
  if(ask>limit+Math.max(2,Math.ceil(q.total/2)))return fail('That’s far too steep. Come back with a smaller ask.')
  const total=Math.min(ask,limit)
  return {...q,total,xp:Math.min(12,2+total-q.total),counter:total<ask}
}

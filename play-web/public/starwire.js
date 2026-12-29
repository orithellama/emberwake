import {hash} from './world.js'
import {planetIndex,rawId} from './harvests.js'
import {localCargo} from './cargo.js'
import {design} from './gear.js'
import {industry,present} from './villages.js'
import {appraisal} from './stores.js'
import {adjustStack,knownStack,packFull} from './pack.js'

// Eight three-hour trading rounds. A ticket lives for one in-game day.
// Each planet clears its own orders only when its book is next consulted.
const round=s=>Math.floor(s.minutes/180)
const valid=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const size=6
export function connected({s,zone}){
  return s.inside==='moon'||(!s.inside&&!s.flight&&!s.inOrbit&&(
    s.realms[s.r].sites.some(p=>present(s,p))||zone.type==='harbor'||
    zone.objects.some(o=>!o.gone&&!o.story&&(o.kind==='market'||o.merchant&&!o.caravan))))
}
export function listings(s){
  const n=planetIndex(s),variant=hash(s.seed,n,72)
  const gear=slot=>'gear:'+design(s.r*3+(slot+n)%3,slot,(variant+slot)%2,(variant+slot)%8)
  return [...['tree','ore','flower','shroom'].map(node=>rawId(s,node)),s.inside==='moon'?'crystal':localCargo(s).id,'potion','manaPotion',gear(0),gear(1),gear(2)]
}
function price(s,id,turn){
  const n=planetIndex(s),base=appraisal(id),wear=id.startsWith('gear:')
  let code=0
  for(let i=0;i<id.length;i++)code=Math.imul(code,31)+id.charCodeAt(i)
  const roll=hash(s.seed,n,turn,code)
  const [,surplus,short]=industry(s)
  const premium=id===rawId(s,short)?1.35:id===rawId(s,surplus)?0.85:1
  const bid=Math.max(1,Math.round(base*premium*(.82+roll%42/100)))
  return {bid,ask:Math.max(bid+2,Math.ceil(base*(wear?6:2.7)*(1+(roll%7)/12))),depth:wear?1:3+roll%8}
}
function validTicket(s,t){
  return t&&knownStack(s,t.id)&&['buy','sell'].includes(t.side)&&valid(t.qty,99)&&t.qty&&
    valid(t.left,t.qty)&&valid(t.limit,99999)&&t.limit&&valid(t.start,round(s))&&
    valid(t.total,(t.qty-t.left)*99999)&&(t.side!=='buy'||t.total<=(t.qty-t.left)*t.limit)
}
function match(s,b,t){
  if(!t.left||b.turn>=t.start+8)return
  const buy=t.side==='buy'
  const q=price(s,t.id,b.turn),unit=buy?q.ask:q.bid
  if(buy?unit>t.limit:unit<t.limit)return
  const key=t.side+':'+t.id,filled=b.used[key]||0
  const amount=Math.min(t.left,Math.max(0,q.depth-filled))
  t.left-=amount
  t.total+=unit*amount
  b.used[key]=filled+amount
}
export function book(s){
  const n=planetIndex(s),now=round(s)
  if(!s.starwire||typeof s.starwire!=='object'||Array.isArray(s.starwire))s.starwire={}
  let b=s.starwire[n]
  if(!Array.isArray(b?.orders)||!valid(b.turn,now))b=s.starwire[n]={turn:now,orders:[],used:{},history:[]}
  b.orders=b.orders.filter(t=>validTicket(s,t)).slice(0,size)
  b.history=Array.isArray(b.history)?b.history.filter(t=>validTicket(s,t)).slice(0,8):[]
  b.used=Object.fromEntries(Object.entries(b.used||{}).filter(([k,v])=>valid(v,10)&&/^(buy|sell):/.test(k)))
  // A long absence can never require more than eight iterations.
  for(let i=0;i<8&&b.turn<now;i++){
    b.turn++
    b.used={}
    for(const t of b.orders)match(s,b,t)
  }
  if(b.turn<now){b.turn=now;b.used={}}
  return b
}
export function prices(s,b,id,side){
  const field=side==='buy'?'ask':'bid'
  return Array.from({length:8},(_,i)=>price(s,id,b.turn-7+i)[field])
}
export function quote(s,b,id,side){
  const q=price(s,id,b.turn)
  return {price:side==='buy'?q.ask:q.bid,depth:Math.max(0,q.depth-(b.used[side+':'+id]||0))}
}
export function submit(game,id,side,qty,limit){
  const {s}=game,b=book(s)
  if(!connected(game))return 'Visit a settlement to trade.'
  if(b.orders.length>=size)return 'Collect or cancel an order first.'
  const t={id,side,qty,left:qty,limit,start:b.turn,total:0}
  if(!validTicket(s,t))return 'Enter a whole amount and a price.'
  if(side==='buy'){
    if(!listings(s).includes(id))return 'Unavailable on this planet.'
    if(s.bag.coin<qty*limit)return 'Not enough crowns.'
    s.bag.coin-=qty*limit
  }else if(!adjustStack(s,id,-qty))return 'Not enough in your pack.'
  b.orders.push(t)
  match(s,b,t)
  return ''
}
export function payout(t){
  return t.side==='buy'?{items:t.qty-t.left,coin:t.qty*t.limit-t.total}:{items:t.left,coin:t.total}
}
export function collect(game,t){
  const {s}=game,b=book(s)
  if(!connected(game)||!b.orders.includes(t))return 'Return to the original exchange.'
  const {items,coin}=payout(t)
  if(s.bag.coin+coin>1e9)return 'Your purse is full.'
  if(items&&!adjustStack(s,t.id,items))return packFull
  s.bag.coin+=coin
  b.orders.splice(b.orders.indexOf(t),1)
  b.history.unshift(t)
  b.history.length=Math.min(8,b.history.length)
  return ''
}

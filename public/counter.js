import {icon} from './art/icons.js'
import {portrait} from './art/portraits.js'
import {goods,nearestSite,price,quoteTrade,trade} from './realms.js'
import {label} from './professions.js'
import {cargo,cargoArt,localCargo} from './cargo.js'
import {quoteCargo,tradeCargo} from './imports.js'

const descriptions={
  wood:'Two logs light a campfire. Save extra for shelters and tools.',
  ore:'Forge tools and fittings, or bring a piece to the smith for Keen edge.',
  crystal:'Fuel for star travel and a tribute for the chapel’s Bell ward.',
  shroom:'Eat to recover 14 HP and ease hunger, or brew into a tonic.',
  flower:'Brew tonics, cook glow stew or help a neighbor with a fever.',
  potion:'Drink from your quick slots to recover up to 36 HP.',
}
const node=(tag,cls,text='')=>{
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  return n
}
export function face(speaker){
  const n=node('div','faceWindow')
  n.append(portrait(speaker))
  return n
}

function amount(key,n){
  const pair=node('span','tender',n)
  pair.prepend(icon(key))
  pair.title=label(key)
  pair.setAttribute('aria-label',n+' '+label(key))
  return pair
}

// Service counters use the same presentation as the town market. The game
// owns the order callbacks (including daily limits, payments and rewards).
export function counter(game,body,{btn,openPanel,close},service){
  const s=game.s,site=nearestSite(s)
  const keeper=service?.speaker||{name:site.name,role:'market'}
  const header=body.previousElementSibling,heading=header.querySelector('h2')
  header.prepend(face(keeper))
  const place=service?.shop.place||site.name+' Market'
  const subtitle=service?keeper.name+' · '+({forge:'Smith',bakery:'Baker',chapel:'Healer',guild:'Guildmaster',inn:'Innkeeper'})[keeper.role]:
    s.inside==='moon'?'Vesper · Curio merchant':'Town merchant'
  const caption=node('span','shopkeeper',subtitle)
  heading.replaceChildren(document.createTextNode(place),caption)
  const wallet=amount('coin',s.bag.coin)
  wallet.classList.add('purse')
  header.insertBefore(wallet,header.lastChild)
  const shelf=node('div','shelf'),bar=node('div','shopModes'),list=node('div','stockList')
  const ticket=node('section','order'),summary=node('div','productInfo')
  const status=node('div','orderStatus')
  status.setAttribute('role','status')
  const controls=node('div','orderControls')
  const checkout=node('div','checkout')
  shelf.append(bar,list)
  ticket.append(summary,controls,checkout,status)
  body.append(shelf,ticket)
  let buy=true,index=0,count=1,freight=false
  const supplies=service?.shop.offers||Object.keys(goods).map(art=>({
    art,label:label(art),detail:descriptions[art]
  }))
  let offers=supplies,rows
  const quote=(id,n)=>(freight?quoteCargo:quoteTrade)(s,id,buy,n)
  const artFor=id=>freight?cargoArt(id):icon(id)
  const modes=[]
  if(service){
    bar.append(node('span','','Goods & services'),node('small','',offers.length+' offers'))
  }else{
    for(const mode of [true,false]){
      const b=btn(mode?'Buy':'Sell',()=>{
        buy=mode
        count=1
        if(freight)stock(offers[index].art)
        refresh()
      },'shopTab')
      b.prepend(icon(mode?'coin':'bag'))
      modes.push(b)
      bar.append(b)
    }
    if(s.inside!=='moon'){
      const swap=btn('Planet cargo',()=>{
        freight=!freight
        swap.replaceChildren(freight?icon('bag'):cargoArt(localCargo(s).id),document.createTextNode(freight?'Supplies':'Planet cargo'))
        caption.textContent=freight?'Planet cargo · '+localCargo(s).origin:subtitle
        body.classList.toggle('cargoMarket',freight)
        count=1
        stock()
        refresh()
      },'shopFreight')
      swap.prepend(cargoArt(localCargo(s).id))
      bar.append(swap)
    }
    const links=node('div','shopLinks')
    links.append(btn('Currency exchange',()=>openPanel('money'),'shopLink'),btn('Local markets',()=>openPanel('council'),'shopLink'))
    shelf.append(links)
  }
  function stock(selected){
    offers=supplies
    if(freight){
      offers=Object.values(cargo).map(({id,name,node,origin})=>{
        const {premium,local}=quoteCargo(s,id,buy)
        const priority=buy?Number(local):Number(premium)+2*Number(s.bag[id]>0)
        const detail=(node==='tree'?'Cut trees':'Mine veins')+' on '+origin+'.'
        return {art:id,label:name,detail,priority}
      }).sort((a,b)=>b.priority-a.priority||a.label.localeCompare(b.label))
    }
    index=Math.max(0,offers.findIndex(o=>o.art===selected))
    list.replaceChildren()
    rows=offers.map(listing)
    list.scrollTop=0
    if(selected)rows[index].b.scrollIntoView({block:'nearest'})
  }
  function listing(offer,i){
    const b=btn('',()=>{
      index=i
      count=1
      refresh()
    },'listing')
    const tile=node('span','ware'),text=node('span','product',offer.label)
    tile.append(artFor(offer.art))
    if(freight)b.dataset.cargo=offer.art
    const sub=node('span','category'),cost=node('span','amounts')
    text.append(sub)
    b.append(tile,text,cost)
    list.append(b)
    return {b,sub,cost}
  }
  stock()

  function step(label,title,change){
    const button=btn(label,()=>{
      count=change()
      updateOrder()
    },'stepOrder')
    button.setAttribute('aria-label',title)
    return button
  }
  const decrease=step('−','Decrease quantity',()=>count-1)
  const increase=step('+','Increase quantity',()=>count+1)
  const max=step('Max','Maximum quantity',()=>quote(offers[index].art).max)
  const quantity=node('output','quantity')
  quantity.setAttribute('aria-label','Quantity')
  if(!service)controls.append(node('span','','Quantity'),decrease,quantity,increase,max)
  const total=node('div','orderTotal')
  const confirm=btn('',submit,'action primary submitOrder')
  checkout.append(total,confirm)
  let current
  function updateOrder(receipt){
    const {art,cost,locked,action}=offers[index]
    let reason=locked
    if(service){
      const parts=Object.entries(cost)
      const missing=parts.filter(([k,n])=>s.bag[k]<n).map(([k,n])=>(n-s.bag[k])+' '+label(k).toLowerCase())
      if(!reason&&missing.length)reason='Need '+missing.join(' + ')+'.'
      total.replaceChildren(...parts.map(([k,n])=>amount(k,n)))
      total.hidden=!parts.length
      confirm.textContent=action
    }else{
      current=quote(art,count)
      reason=current.error
      quantity.textContent=count
      decrease.disabled=count<=1
      increase.disabled=max.disabled=count>=current.max
      total.replaceChildren(document.createTextNode(buy?'Total':'Receive'),amount('coin',freight&&buy&&!current.local?'—':current.total||'—'))
      confirm.textContent=(buy?'Buy':'Sell')+' × '+count
    }
    confirm.disabled=!!reason
    status.textContent=receipt||reason||''
    status.classList.toggle('blocked',!receipt&&!!reason)
  }
  function refresh(receipt=''){
    wallet.lastChild.textContent=s.bag.coin
    wallet.setAttribute('aria-label',s.bag.coin+' crowns')
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(buy===(i===0))))
    rows.forEach(({b,sub,cost},i)=>{
      const offer=offers[i],k=offer.art
      b.setAttribute('aria-pressed',String(index===i))
      if(service){
        sub.textContent=offer.locked||offer.category
        cost.replaceChildren(...Object.entries(offer.cost).map(([key,n])=>amount(key,n)))
        if(!cost.childNodes.length)cost.textContent='›'
      }else if(freight){
        const q=quoteCargo(s,k,buy)
        sub.classList.toggle('wanted',!buy&&!!q.premium)
        sub.textContent=!q.unit?q.error:buy?q.local?q.stock+' left today':q.origin+' only':
          (s.bag[k]||0)+' in pack · '+(q.premium?'High demand':q.local?'Local':q.demand+' wanted')
        cost.replaceChildren(q.unit?amount('coin',q.unit):'')
      }else{
        sub.textContent=buy?site.stock[k]+' in stock':s.bag[k]+' in pack'
        cost.replaceChildren(amount('coin',price(s,k,site)[buy?'buy':'sell']))
      }
    })
    const item=offers[index]
    const art=node('div','displayItem')
    art.append(artFor(item.art))
    const info=node('div','spec')
    info.append(node('h3','',item.label),node('div','effect',item.detail))
    summary.replaceChildren(art,info)
    if(freight){
      const q=quoteCargo(s,item.art,buy)
      if(q.unit){
        const route=buy||!q.premium?'Best buyer · '+q.buyer+' · '+q.peak+' crowns':'High demand here · '+q.peak+' crowns'
        const quota=buy?q.local?'Stock '+q.stock+'/4 today':'Import':q.demand+' wanted today'
        info.append(node('div','cargoRoute',route),node('div','availability',quota+' · Owned '+(s.bag[item.art]||0)))
      }
    }else if(!service){
      info.append(node('div','availability','Stock '+site.stock[item.art]+'   ·   Owned '+s.bag[item.art]))
    }else if(item.art==='stew'&&keeper.role==='bakery'){
      info.append(node('div','availability','In meal pack '+s.fishing.meals[4]))
    }else if(Object.keys(item.cost).some(k=>k!=='coin')){
      const supply=node('div','availability','In pack')
      for(const k in item.cost)if(k!=='coin')supply.append(amount(k,s.bag[k]))
      info.append(supply)
    }
    updateOrder(receipt)
  }

  function submit(){
    if(!body.isConnected||game.s!==s||confirm.disabled)return
    if(service){
      close()
      service.buttons[index][1]()
      return
    }
    const item=offers[index]
    const result=(freight?tradeCargo:trade)(game,item.art,buy,count,current.total)
    const receipt=(buy?'Bought ':'Sold ')+count+' × '+item.label+' · '+current.total+' crowns'
    count=1
    refresh(result?'':receipt)
    if(result){status.textContent=result;status.classList.add('blocked')}
  }
  refresh()
}

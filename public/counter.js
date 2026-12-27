import {ingredientPlan} from './harvests.js'
import {icon} from './art/icons.js'
import {portrait} from './art/portraits.js'
import {goods,localSupply,nearestSite,price,quoteTrade,trade} from './realms.js'
import {itemArt} from './pack-art.js'
import {label} from './professions.js'
import {cargo,cargoArt,localCargo} from './cargo.js'
import {quoteCargo,tradeCargo} from './imports.js'
import {stacks} from './pack.js'
import {gearInfo,tiers} from './gear.js'
import {storesAt,storeName,storeIcon,stallStore,specialty,category,details,quoteSpecial,buySpecial,quoteSale,sellStack} from './stores.js'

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
  pair.prepend(itemArt(key))
  pair.title=label(key)
  pair.setAttribute('aria-label',n+' '+label(key))
  return pair
}

// Service counters use the same presentation as the town market. The game
// owns the order callbacks (including daily limits, payments and rewards).
export function counter(game,body,{btn,openPanel,close},service){
  const s=game.s,site=nearestSite(s)
  const distance=o=>Math.hypot(o.x-s.x,o.y-s.y)
  const trader=game.zone?.objects?.filter(o=>o.citizen&&(o.merchant||o.station==='broker'))
    .sort((a,b)=>distance(a)-distance(b))[0]?.citizen
  const keeper=service?.speaker||{name:trader?.name||site.name,role:'market',citizen:trader}
  const header=body.previousElementSibling,heading=header.querySelector('h2')
  header.prepend(face(keeper))
  const place=service?.shop.place||site.name+' Market'
  const subtitle=service?keeper.name+' · '+({forge:'Smith',bakery:'Baker',chapel:'Healer',guild:'Guildmaster',inn:'Innkeeper'})[keeper.role]:
    s.inside==='moon'?'Vesper · Curio merchant':trader?keeper.name+' · Trader':'Town merchant'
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
  let buy=true,index=0,count=1,freight=false,filter='All',store=stallStore(game,game.trader)
  const departments=node('nav','shopDirectory')
  if(!service){
    body.prepend(departments)
    body.classList.add('hasStores')
  }
  const supplies=service?.shop.offers||Object.keys(goods).map(key=>{
    const art=localSupply(s,key)
    return {art,key,label:game.itemName(art),detail:descriptions[key]}
  })
  let offers=supplies,rows
  const quote=(id,n)=>freight?quoteCargo(s,id,buy,n):!buy?quoteSale(s,id,n):
    store==='general'?quoteTrade(s,id,true,n):quoteSpecial(game,store,id,n)
  const artFor=id=>service?icon(id):itemArt(id)
  const modes=[]
  if(service){
    bar.append(node('span','','Goods & services'),node('small','',offers.length+' offers'))
  }else{
    for(const mode of [true,false]){
      const b=btn(mode?'Buy':'Sell',()=>{
        buy=mode
        count=1
        filter='All'
        stock(offers[index]?.art)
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
    links.append(btn('Wallet',()=>openPanel('money'),'shopLink'),btn('Imports',()=>openPanel('village'),'shopLink'),
      btn('Starwire',()=>openPanel('exchange'),'shopLink'),btn('Council',()=>openPanel('council'),'shopLink'))
    shelf.append(links)
  }
  function directory(held){
    const groups={All:'bag',Gear:'sword',Food:'shroom',Goods:'ore'}
    departments.replaceChildren()
    departments.hidden=freight
    if(freight)return
    caption.textContent=buy?subtitle:'General store · Spare items only'
    for(const key of buy?storesAt(game):Object.keys(groups)){
      const amount=buy?0:held.filter(item=>key==='All'||category(item.id)===key).length
      const b=btn(buy?storeName(key):key+' · '+amount,()=>{
        if(buy)store=key
        else filter=key
        count=1
        stock()
        refresh()
      },'shopDept')
      b.prepend(icon(buy?storeIcon(key):groups[key]))
      b.setAttribute('aria-pressed',String(key===(buy?store:filter)))
      b.dataset.store=key
      b.disabled=!buy&&!amount
      departments.append(b)
    }
  }
  function stock(selected,afterSale=false){
    offers=supplies
    const held=service?[]:stacks(s)
    if(!service)directory(held)
    if(freight){
      offers=Object.values(cargo).map(({id,name,node,origin})=>{
        const {premium,local}=quoteCargo(s,id,buy)
        const priority=buy?Number(local):Number(premium)+2*Number(s.bag[id]>0)
        const detail=(node==='tree'?'Cut trees':'Mine veins')+' on '+origin+'.'
        return {art:id,label:name,detail,priority}
      }).sort((a,b)=>b.priority-a.priority||a.label.localeCompare(b.label))
    }else if(!service&&!buy){
      offers=held.filter(item=>filter==='All'||category(item.id)===filter).map(({id,count})=>({
        art:id,label:game.itemName(id),detail:descriptions[id]||details(id),held:count
      }))
    }else if(!service&&store!=='general')offers=specialty(game,store)
    // A second tap after the last copy sells should never sell the next row.
    index=offers.findIndex(o=>o.art===selected)
    if(index<0&&!afterSale)index=0
    list.replaceChildren()
    rows=offers.map(listing)
    if(!rows.length)list.append(node('p','stockEmpty','No spare items in this category. Equipped items stay with you.'))
    list.scrollTop=0
    if(selected&&rows[index])rows[index].b.scrollIntoView({block:'nearest'})
  }
  function listing(offer,i){
    const b=btn('',()=>{
      index=i
      count=1
      refresh()
    },'listing')
    const tile=node('span','ware'),text=node('span','product',offer.label)
    if(!service)b.dataset.item=offer.art
    if(offer.art.startsWith('gear:')){
      const tier=gearInfo(Number(offer.art.slice(5))).tier
      text.style.color=tiers[tier].color
    }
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
  let current,confirming=false
  function updateOrder(receipt){
    confirming=false
    const {art,cost,locked,action}=offers[index]
    let reason=locked
    if(service){
      const parts=Object.entries(ingredientPlan(s,cost))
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
      }else if(!buy){
        sub.textContent=offer.held+' in pack · '+category(k)
        cost.replaceChildren(amount('coin',quoteSale(s,k).unit))
      }else if(store!=='general'){
        sub.textContent=offer.stock?offer.stock+' left today':'Sold out'
        cost.replaceChildren(amount('coin',offer.unit))
      }else{
        sub.textContent=site.stock[offer.key]+' in stock'
        cost.replaceChildren(amount('coin',price(s,k,site).buy))
      }
    })
    const item=offers[index]
    controls.hidden=checkout.hidden=!item
    if(!item){
      summary.replaceChildren(node('h3','',offers.length?'Choose an item to sell':'Nothing to sell'))
      status.textContent=receipt||''
      confirm.disabled=true
      return
    }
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
    }else if(!service&&!buy){
      info.append(node('div','availability',item.held+' available to sell'))
    }else if(!service&&store!=='general'){
      info.append(node('div','availability',item.stock+' left · Restocks at midnight'))
    }else if(!service){
      info.append(node('div','availability','Stock '+site.stock[item.key]+'   ·   Owned '+s.bag[item.art]))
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
    if(!buy&&item.art.startsWith('gear:')&&gearInfo(Number(item.art.slice(5))).tier>=2&&!confirming){
      confirming=true
      confirm.textContent='Confirm sale'
      status.textContent='Sell '+count+' × '+item.label+' permanently?'
      return
    }
    const result=freight?tradeCargo(game,item.art,buy,count,current.total):!buy?sellStack(game,item.art,count,current.total):
      store==='general'?trade(game,item.art,true,count,current.total):buySpecial(game,store,item.art,count,current.total)
    const receipt=(buy?'Bought ':'Sold ')+count+' × '+item.label+' · '+current.total+' crowns'
    count=1
    if(!freight&&(!buy||store!=='general'))stock(item.art,!buy)
    refresh(result?'':receipt)
    if(result){status.textContent=result;status.classList.add('blocked')}
  }
  refresh()
}

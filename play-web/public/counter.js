import {ingredientPlan} from './harvests.js'
import {icon} from './art/icons.js'
import {portrait} from './art/portraits.js'
import {coachDeal} from './expeditions.js'
import {fair,buyHamper,hamperCost} from './calendar.js'
import {goods,localSupply,nearestSite,price,quoteTrade,trade} from './realms.js'
import {itemArt} from './pack-art.js'
import {label,describe} from './professions.js'
import {cargo,cargoArt,localCargo} from './cargo.js'
import {quoteCargo,tradeCargo} from './imports.js'
import {stacks} from './pack.js'
import {shopSlot,updateShopSlot} from './shop-grid.js'
import {showBargain} from './bargain-panel.js'
import {gearInfo} from './gear.js'
import {accepts,shopFunds,storesAt,storeName,storeIcon,stallStore,specialty,category,details,quoteSpecial,buySpecial,quoteSale,sellStack} from './stores.js'

const descriptions={
  wood:'Two logs light a campfire. Save extra for shelters and tools.',
  ore:'Forge tools and fittings, or bring a piece to the smith for Keen edge.',
  crystal:'Fuel for star travel and a tribute for the chapel’s Bell ward.',
  shroom:'Eat to recover 14 HP and ease hunger, or brew into a tonic.',
  flower:'Brew tonics, cook glow stew or help a neighbor with a fever.',
  potion:'Drink from your quick slots to recover up to 36 HP.',
  manaPotion:'Restore 40% of maximum mana. Drink from your backpack or a quick slot.',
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
  const coach=!service&&game.trader?.caravan?game.trader:null
  const place=coach?fair(s).vendor+' · Caravan':service?.shop.place||site.name+' Market'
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
  const departments=node('nav','shopDirectory'),filters=node('div','shopFilters')
  const funds=amount('coin',0)
  funds.classList.add('shopFunds')
  funds.title='Merchant funds refresh at midnight. Purchases refill this purse.'
  const bargain=node('div','bargain')
  bargain.hidden=true
  if(!service){
    header.insertBefore(funds,wallet)
    funds.prepend(node('span','','Trader'))
    wallet.prepend(node('span','','You'))
    list.classList.add('shopGrid')
    list.before(filters)
    ticket.append(bargain)
    body.prepend(departments)
    body.classList.add('hasStores')
  }
  const supplies=service?.shop.offers||Object.keys(goods).map(key=>{
    const art=localSupply(s,key)
    return {art,key,label:game.itemName(art),detail:descriptions[key]}
  })
  let offers=supplies,rows
  const quote=(id,n)=>freight?quoteCargo(s,id,buy,n):!buy?quoteSale(s,id,n,store):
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
      btn('Starwire',()=>openPanel('exchange'),'shopLink'),btn('War & aid',()=>openPanel('council',2),'shopLink'))
    if(coach){
      links.lastElementChild.replaceWith(btn('Caravan',()=>{
        close();coachDeal(game,coach)
      },'shopLink'))
      links.firstElementChild.replaceWith(btn('Hamper',()=>{
        const event=fair(s)
        if(event.sold){status.textContent='Sold out this season.';return}
        close()
        game.dialog(event.vendor+' · '+event.name,describe(event.goods)+'\nOne hamper per season.',[
          ['Buy · '+hamperCost+' crowns',()=>{
            const issue=buyHamper(game,coach,event.term)
            if(issue)game.emit('toast',issue)
          }],['Leave',()=>{}]])
      },'shopLink'))
    }
    shelf.append(links)
  }
  function switchShop(key){
    store=key
    filter='All'
    count=1
    stock(offers[index]?.art)
    refresh()
  }
  function directory(held){
    departments.replaceChildren()
    filters.replaceChildren()
    departments.hidden=funds.hidden=freight
    filters.hidden=buy||freight
    if(freight)return
    caption.textContent=buy?subtitle:storeName(store)+' · Spare items only'
    for(const key of storesAt(game)){
      const b=btn(storeName(key),()=>switchShop(key),'shopDept')
      b.prepend(icon(storeIcon(key)))
      b.setAttribute('aria-pressed',String(key===store))
      b.dataset.store=key
      departments.append(b)
    }
    if(buy)return
    for(const key of ['All','Gear','Food','Goods']){
      const amount=held.filter(item=>key==='All'||category(item.id)===key).length
      const b=btn(key+' · '+amount,()=>{
        filter=key
        count=1
        stock()
        refresh()
      },'shopFilter')
      b.setAttribute('aria-pressed',String(key===filter))
      b.dataset.filter=key
      b.disabled=key!=='All'&&!amount
      filters.append(b)
    }
  }
  function stock(selected,afterSale=false){
    const scroll=list.scrollTop
    offers=supplies
    const held=service||buy||freight?[]:stacks(s).filter(item=>accepts(store,item.id))
    if(!service)directory(held)
    if(freight){
      offers=Object.values(cargo).map(({id,name})=>{
        const {premium,local}=quoteCargo(s,id,buy)
        const priority=buy?Number(local):Number(premium)+2*Number(s.bag[id]>0)
        const detail=cargo[id].source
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
    list.classList.toggle('shopBuy',buy&&!freight&&!service)
    list.replaceChildren()
    rows=offers.map(listing)
    if(!rows.length)list.append(node('p','stockEmpty','No spare items in this category. Equipped items stay with you.'))
    list.scrollTop=afterSale?scroll:0
    if(!afterSale&&selected&&rows[index])rows[index].b.scrollIntoView({block:'nearest'})
  }
  function listing(offer,i){
    const select=()=>{
      index=i
      count=1
      refresh()
    }
    if(!service){
      const b=shopSlot(offer,select,btn)
      b.dataset.item=offer.art
      if(freight)b.dataset.cargo=offer.art
      list.append(b)
      return {b}
    }
    const b=btn('',select,'listing')
    const tile=node('span','ware'),text=node('span','product',offer.label)
    tile.append(artFor(offer.art))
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
  const haggle=btn('Negotiate',negotiate,'action haggle')
  checkout.append(total,haggle,confirm)
  haggle.hidden=true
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
    haggle.hidden=service||buy||freight
    haggle.disabled=!!reason||shopFunds(s,store)<=current?.total
    confirm.disabled=!!reason
    status.textContent=receipt||reason||''
    status.classList.toggle('blocked',!receipt&&!!reason)
  }
  function refresh(receipt=''){
    bargain.hidden=true
    bargain.replaceChildren()
    summary.hidden=false
    funds.lastChild.textContent=shopFunds(s,store)
    funds.setAttribute('aria-label',storeName(store)+' · '+funds.lastChild.textContent+' crowns available')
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
        return
      }
      const selected=index===i
      if(freight){
        const q=quoteCargo(s,k,buy)
        updateShopSlot(b,{selected,buy,price:q.unit&&(!buy||q.local)?q.unit:null,
          quantity:buy?q.local?q.stock:null:s.bag[k]||0,
          note:buy?q.local?'':q.origin+' only':q.premium?'High demand':q.demand+' wanted'})
      }else if(!buy){
        updateShopSlot(b,{selected,buy,price:quoteSale(s,k,1,store).unit,quantity:offer.held})
      }else if(store!=='general'){
        updateShopSlot(b,{selected,buy,price:offer.unit,quantity:offer.stock})
      }else{
        updateShopSlot(b,{selected,buy,price:price(s,k,site).buy,quantity:site.stock[offer.key]})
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
      const bid=quoteSale(s,item.art,1,store)
      info.append(node('div','availability',item.held+' in pack · '+bid.unit+' crowns each'))
      if(store==='general'){
        const better=storesAt(game).find(key=>key!=='general'&&accepts(key,item.art)&&quoteSale(s,item.art,1,key).unit>bid.unit)
        if(better){
          const premium=quoteSale(s,item.art,1,better)
          info.append(btn(storeName(better)+' offers '+premium.unit+' each ›',()=>switchShop(better),'compareBid'))
        }
      }else info.append(node('div','specialistRate','General store · '+quoteSale(s,item.art).unit+' each'))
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

  function negotiate(){
    const item=offers[index]
    if(!item||buy||freight||service||haggle.disabled)return
    confirming=false
    summary.hidden=controls.hidden=checkout.hidden=true
    status.textContent=''
    bargain.hidden=false
    showBargain(game,bargain,{btn,node,store,item,count,opening:current,back:()=>refresh(),submit})
  }
  function submit(deal,bid,button=confirm){
    if(!body.isConnected||game.s!==s||button.disabled||!button.isConnected)return
    if(service){
      close()
      service.buttons[index][1]()
      return
    }
    const item=offers[index]
    if(!buy&&item.art.startsWith('gear:')&&gearInfo(Number(item.art.slice(5))).tier>=2&&!confirming){
      confirming=true
      button.textContent='Confirm sale'
      status.textContent='Sell '+count+' × '+item.label+' permanently?'
      return
    }
    const payout=bid?.total??current.total
    const result=freight?tradeCargo(game,item.art,buy,count,current.total):!buy?sellStack(game,item.art,count,payout,store,deal):
      store==='general'?trade(game,item.art,true,count,current.total):buySpecial(game,store,item.art,count,current.total)
    const receipt=(buy?'Bought ':'Sold ')+count+' × '+item.label+' · '+payout+' crowns'+(bid?' · +'+bid.xp+' bonus Diplomacy XP':'')
    count=1
    if(!freight&&(!buy||store!=='general'))stock(item.art,!buy)
    refresh(result?'':receipt)
    if(result){status.textContent=result;status.classList.add('blocked')}
  }
  refresh()
}

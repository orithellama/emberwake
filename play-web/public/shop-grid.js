import {itemArt} from './pack-art.js'
import {describe} from './pack-panel.js'

function span(name){
  const el=document.createElement('span')
  el.className=name
  return el
}

export function shopSlot({art,label},onSelect,btn){
  const button=btn('',onSelect,'listing')
  const item=describe({id:art})
  if(item.tier)button.style.setProperty('--grade',item.color)
  const ware=span('ware'),name=span('shopName'),price=span('shopPrice')
  ware.append(item.art())
  name.textContent=label
  name.hidden=true
  price.append(itemArt('coin'),document.createTextNode(''))
  button.append(ware,name,span('shopCount'),price)
  return button
}

// Repaint the badges without replacing the focused button or its artwork.
export function updateShopSlot(button,{selected,quantity,price,note,buy}){
  const count=button.querySelector('.shopCount'),cost=button.querySelector('.shopPrice')
  const soldOut=buy&&quantity===0
  count.hidden=quantity==null
  count.textContent=soldOut?'Out':quantity==null?'':quantity>=10000?Math.floor(quantity/1000)+'k':quantity
  cost.lastChild.textContent=price??'—'
  cost.firstChild.hidden=price==null
  button.classList.toggle('exhausted',quantity===0||price==null)
  button.setAttribute('aria-pressed',String(selected))
  const name=button.querySelector('.shopName').textContent
  const stock=soldOut?'Sold out':quantity==null?'':quantity+(buy?' in stock':' in pack')
  const unit=price==null?'Unavailable':price+(price===1?' crown':' crowns')+' each'
  button.title=[name,unit,stock,note].filter(Boolean).join(' · ')
  button.setAttribute('aria-label',button.title)
}

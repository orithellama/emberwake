import {icon} from './art/icons.js'
import {islandScene} from './art/rookery.js'
import {companionArt} from './companions.js'
import {itemArt} from './pack-art.js'
import {guildGear} from './guild-gear.js'
import {courseById} from './skill-courses.js'
import {stations,supplies} from './island-lessons.js'

const panels={
  Bag:['Backpack','bag','Items','Fish','Wallet'],
  Gear:['Gear','armor','Pack','Equipped'],
  Workshop:['Guild workshop','hammer','Tailoring','Smithing','Engineering','Construction'],
  Craft:['Crafting','hammer','Camp','Equipment','Nature'],
  Skills:['Skills','book','Medicine','Fletching','Slayer','Prayer','Necromancy','Thieving'],
  Bank:['Crown Bank','coin','Deposit','Withdraw'],
  Shop:['Weaponsmith','sword','Sell'],
  Hotbar:['Edit hotbar','editBar','Items'],
  Map:['Map','map','World map','Teleports'],
  Companions:['Companions','charm','Party','Hatch & build'],
  Settlement:['My settlement','house','People'],
  Party:['Party','pilot','Nearby'],
  Ship:['Training ship','warp','Fuel'],
  Journal:['Journal','book','Quest log','Route']
}
const destinations={
  leave:{x:174,y:95,label:'Village'},
  quay:{x:210,y:125,label:'Lantern Quay'}
}
const hints={
  lens:'Fit the lens into its frame at Beacon Pier.',
  wood:'Two logs will light a campfire.',
  fish:'Grill your catch beside a campfire.',
  fillet:'Restores up to 18 HP.',
  cowhide:'Tan with Sunleaf at the guild workshop.',
  leather:'Sew two pieces into a vest.',
  flower:'Use in a bandage, a potion or a garden bed.',
  ore:'Refine into Rose iron or save it for crafting.',
  copperOre:'Smelt with timber to make copper bars.',
  copperBar:'Forge a buckler or make clockwork parts.',
  ironBar:'Combine with copper to make clockwork parts.',
  vest:'Torso · Blocks 1 damage · +2 bow power',
  buckler:'Shield · Blocks 1 damage',
  manaPotion:'Restores 40% of your maximum MP.',
  quiver:'Take these arrows to the sparring yard.',
  contract:'Defeat three monsters and claim your pay in Slayer.',
  sword:'Sell spare weapons to the weaponsmith.',
  soul:'Bind a shade in Necromancy.',
  ember:'Light the beacon after fitting the lens.'
}
const actions={
  soil:['Sunleaf bed','Plant here'],tan:['Tan hides','Tan both hides'],vest:['Ranger’s hide vest','Sew vest'],
  smelt:['Smelt copper','Smelt × 2'],buckler:['Copperwood buckler','Forge buckler'],
  parts:['Clockwork parts','Make parts'],braces:['Saw braces','Saw four planks'],
  beetle:['Tinker beetle','Build','Scans for ore on the mainland.'],
  summon:['Bell spirit','Summon','Heals you on the mainland.'],
  bow:['Comet bow','Craft bow'],mana:['Mana potion','Brew potion'],
  wrap:['Apply bandage','Apply bandage','Restores up to 16 HP.'],
  arrows:['Cut arrows','Cut arrows'],patrol:['Road patrol','Take contract','Defeat three monsters.'],
  vow:['Light a candle','Make offering','Blocks 1 damage on patrol.'],
  shade:['Bind a shade','Bind shade','Adds 3 shadow damage on patrol.'],
  claim:['Road patrol · 3 / 3','Collect pay'],purse:['Lift a purse','Lift purse'],
  grower:['Grower','Hire grower','Prepares food for the settlement.'],
  invite:['Mina','Invite to party','Nearby · Gullwake Isle'],
  fuel:['Flight fuel','Refine fuel']
}
const itemActions={cook:'Grill minnow',eat:'Eat grilled fillet',refine:'Refine one',wear:'Equip vest',
  equip:'Equip buckler',pin:'Assign to slot 5',smith:'Sell for 8 Crowns'}
const catalog=stations.flatMap(site=>site.steps).filter(t=>actions[t.id])
const armor={vest:guildGear.find(g=>g.slot==='armor'),buckler:guildGear.find(g=>g.slot==='shield')}

function el(tag,cls='',text=''){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text)node.textContent=text
  return node
}
function button(cls,label,click){
  const b=el('button',cls,label)
  b.type='button'
  b.onclick=click
  return b
}
function art(key){
  if(armor[key])return itemArt('gear:'+armor[key].id)
  if(['leather','copperBar','ironBar','copperOre','cowhide'].includes(key))return itemArt(key)
  if(key==='beetle'||key==='summon')return companionArt(key==='summon'?'wisp':'beetle')
  return icon(supplies[key]?.icon||key)
}
function line(image,title,detail=''){
  const row=el('div','imLine'),copy=el('span','',title)
  if(detail)copy.append(el('small','',detail))
  row.append(image,copy)
  return row
}
function action(task,label,send){
  const b=button('imAction',label,()=>send(task.id,1))
  b.dataset.execute=task.id
  b.prepend(icon(task.icon))
  return b
}
function costs(bag,recipe){
  const bill=el('div','imBill')
  for(const [key,n] of Object.entries(recipe.cost||{})){
    const held=bag[key]||0
    const row=line(art(key),supplies[key].label)
    const amount=el('span',held<n?'imShort':'imEnough',held+' / '+n)
    amount.setAttribute('aria-label',held+' carried, '+n+' needed')
    row.append(amount)
    bill.append(row)
  }
  return bill
}
function balance(s){
  const totals=el('div','imPair')
  totals.append(line(icon('bag'),'Carried',String(s.bag.coin||0)),line(icon('coin'),'Banked',String(s.bank)))
  return totals
}

function bank(body,s,task,tab,send){
  body.append(balance(s))
  if(tab!==task?.tab)return
  const deposit=tab==='Deposit',limit=deposit?s.bag.coin:s.bank
  const goal=deposit?task.cost.coin:task.gain.coin
  const controls=el('div','imAmount'),input=el('input')
  input.type='number'
  input.inputMode='numeric'
  input.min=1
  input.max=limit
  input.value=1
  input.setAttribute('aria-label','Crowns to '+tab.toLowerCase())
  input.onfocus=()=>input.select()
  function step(delta){
    const b=button('',delta>0?'+':'−',()=>{
      input.value=Math.max(1,Math.min(limit,Math.trunc(Number(input.value))+delta))
      update()
    })
    b.setAttribute('aria-label',delta>0?'Add one Crown':'Remove one Crown')
    return b
  }
  const all=button('','All',()=>{input.value=limit;update()})
  all.dataset.all=''
  controls.append(step(-1),input,step(1),all)
  const preview=el('small','imNote')
  preview.setAttribute('aria-live','polite')
  const apply=button('imAction','',()=>send(task.id,Number(input.value)))
  apply.dataset.execute=task.id
  function update(){
    const n=Number(input.value),valid=Number.isSafeInteger(n)&&n>=1&&n<=limit
    const move=deposit?n:-n
    preview.textContent=valid?'After transfer · '+((s.bag.coin||0)-move)+' carried · '+(s.bank+move)+' banked':
      'Enter a whole number from 1 to '+limit+'.'
    apply.disabled=!valid||n!==goal
    apply.textContent=valid?tab+' '+n+' Crowns':tab
  }
  input.oninput=update
  input.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault()
      e.stopPropagation()
      apply.click()
    }
  }
  update()
  body.append(el('span','imGoal',task.title),controls,preview,apply)
}

function gear(body,s){
  const slots=el('div','imPair')
  for(const [id,piece] of Object.entries(armor)){
    const row=line(art(id),piece.type,s[id]?supplies[id].label:'Empty')
    if(!s[id])row.classList.add('imEmpty')
    slots.append(row)
  }
  body.append(slots,el('small','imNote','Damage blocked · '+((s.vest?1:0)+(s.buckler?1:0))+' per hit · Bow power +'+(s.vest?2:0)))
}

function satchel(body,s,task,menu,tab,send,show){
  if(menu==='Gear'){
    gear(body,s)
    if(tab==='Equipped')return
  }
  if(tab==='Wallet')return body.append(balance(s))
  if(menu==='Hotbar')body.append(line(icon('shroom'),'Slot 5','Glowshroom'))
  if(menu==='Bag'&&task?.tab===tab)body.append(el('span','imGoal',(tab==='Fish'?'Catch · ':'')+task.title))
  else if(tab==='Fish')body.append(el('span','imGoal','Catch'))
  const filter={Gear:['vest','buckler'],Hotbar:['manaPotion'],Shop:['sword']}[menu]||
    (tab==='Fish'?['line','fish']:null)
  const items=Object.keys(s.bag).filter(k=>s.bag[k]>0&&k!=='coin'&&(!filter||filter.includes(k)))
  const tiled=menu==='Bag'
  const grid=el('div',tiled?'imGrid':'imList'),detail=el('div','imDetail')
  detail.setAttribute('aria-live','polite')
  body.append(grid,detail)
  const current=task?.tab===tab&&task.item
  for(const key of items){
    const label=supplies[key].label+' × '+s.bag[key]
    const b=button(tiled?'imCell':'imEntry','',()=>{
      for(const cell of grid.querySelectorAll('button'))cell.setAttribute('aria-pressed',cell===b)
      detail.replaceChildren()
      if(tiled)detail.append(line(art(key),label,hints[key]))
      if(key===current){
        if(task.gain&&menu!=='Shop')detail.append(gains(task))
        detail.append(action(task,itemActions[task.id],send))
      }else if(task?.item===key){
        detail.append(button('imAction','Open '+task.tab,()=>show(task.tab)))
      }
    })
    b.dataset.item=key
    b.title=label
    b.setAttribute('aria-label',label)
    b.setAttribute('aria-pressed','false')
    if(key===current)b.classList.add('imTarget')
    if(tiled)b.append(art(key),el('span','',String(s.bag[key])))
    else b.append(line(art(key),label,hints[key]),el('span','imArrow','›'))
    grid.append(b)
  }
  if(tiled)for(let i=items.length;i<6;i++)grid.append(el('i'))
  if(!items.length)detail.append(el('small','imNote',tab==='Fish'?'No catch yet.':'No items in this pack.'))
  else if(tiled)detail.append(el('small','imNote',current?'Select '+supplies[current].label+'.':'Select a stack to inspect it.'))
}
function gains(task){
  const row=el('div','imGain')
  for(const [key,n] of Object.entries(task.gain||{}))row.append(line(art(key),'+'+n+' '+supplies[key].label))
  return row
}

function activities(body,s,task,menu,tab,send){
  if(tab==='Party'){
    const member=s.companion
    if(member)body.append(line(companionArt(member),member==='beetle'?'Bolt · Tinker beetle':'Ting · Bell spirit',
      member==='beetle'?actions.beetle[2]:actions.summon[2]))
    else body.append(el('small','imNote','No companion on the trail yet.'))
    return
  }
  const active=task?.tab===tab
  const entries=active?[task]:catalog.filter(t=>t.menu===menu&&t.tab===tab&&t.id!=='claim')
  if(menu==='Party'&&s.party)return body.append(line(icon('pilot'),'Mina','In your party'))
  if(menu==='Ship')body.append(line(icon('warp'),'Fuel tank · '+(s.bag.fuel||0)+' / 35'))
  const list=el('div','imList'),detail=el('div','imDetail')
  detail.setAttribute('aria-live','polite')
  for(const entry of entries){
    const [title,verb,description]=actions[entry.id]
    const key=Object.keys(entry.gain||{})[0]
    const image=entry.menu==='Companions'?art(entry.id):key?art(key):icon(entry.icon)
    const b=button('imEntry','',()=>{
      for(const other of list.children)other.setAttribute('aria-pressed',other===b)
      detail.replaceChildren()
      if(entry.cost&&entry.id!=='claim'){
        detail.append(el('small','imNote','Carried / needed'),costs(s.bag,entry))
      }
      if(entry.gain)detail.append(gains(entry))
      if(active)detail.append(action(task,verb,send))
      else detail.append(el('small','imNote','Practice at '+stations.find(site=>site.steps.includes(entry)).title+'.'))
    })
    b.dataset.item=entry.id
    b.setAttribute('aria-pressed','false')
    b.append(line(image,title,description),el('span','imArrow','›'))
    list.append(b)
  }
  body.append(list,detail)
}

// Keep the same world origin as the island overview. The marker can move
// between opens, so cache just the painted ground and numbered stops.
let overview
function map(body,s,task,tab,send){
  if(!overview){
    overview=el('canvas')
    islandScene(overview,stations,{}).draw({overview:true,station:stations.length})
  }
  const chart=el('div','imChart'),marker=el('i','imPosition')
  const place=(node,p)=>{
    node.style.left=(p.x+80)/overview.width*100+'%'
    node.style.top=(p.y+60)/overview.height*100+'%'
  }
  place(marker,s)
  chart.append(overview,marker)
  body.append(chart)
  if(tab==='World map'){
    body.append(el('small','imNote','Gullwake Isle · '+(s.station+1)+' · '+stations[s.station].title))
    return
  }
  const destination=destinations[task?.id]
  if(!destination)return body.append(el('small','imNote','No teleport active on this leg.'))
  const pin=el('i','imPin')
  place(pin,destination)
  chart.append(pin)
  const b=button('imEntry','',()=>{
    b.setAttribute('aria-pressed','true')
    pin.classList.add('imSelected')
    footer.replaceChildren(action(task,'Teleport to '+destination.label,send))
  })
  const footer=el('div','imDetail')
  b.dataset.item=task.id
  b.setAttribute('aria-pressed','false')
  b.append(line(icon(task.icon),destination.label,task.id==='quay'?'Trade & raids':'Leave the Wilderness'),el('span','imArrow','›'))
  body.append(b,footer)
}
function journal(body,s,task,tab){
  const site=stations[s.station]
  if(tab==='Quest log'){
    body.append(line(icon('sun'),'Relight the beacon',site.title+' · '+site.mentor),
      line(icon(task.icon),task.title,[task.menu,task.tab].filter(Boolean).join(' → ')))
    return
  }
  const route=el('div','imRoute')
  stations.forEach((place,i)=>{
    const row=line(icon(place.icon),(i+1)+' · '+place.title)
    if(i===s.station)row.classList.add('imGoal')
    if(i<s.station)row.classList.add('imEnough')
    route.append(row)
  })
  body.append(route)
}

export function renderMenu(root,s,task,menu,send,close){
  const [title,image,...tabs]=panels[menu]
  const panel=el('div','isleMenu'),head=el('header'),nav=el('nav','imTabs'),body=el('div','imBody')
  const exit=button('isleClose','×',()=>close())
  exit.setAttribute('aria-label','Close '+title)
  head.append(icon(image),el('strong','',title))
  if(menu==='Bag')head.append(el('small','',s.hp+' / 50 HP · '+s.mp+' MP'))
  if(menu==='Skills')head.append(el('small','',s.hp+' / 50 HP'))
  head.append(exit)
  panel.onkeydown=e=>{
    if(e.key==='Escape'){e.stopPropagation();close()}
  }
  const relevant=task.menu===menu?task:null
  function show(tab){
    if(menu==='Skills'){
      head.firstChild.replaceWith(icon(courseById[tab.toLowerCase()].art))
      head.querySelector('strong').textContent='Skills · Activities'
    }
    for(const b of nav.children)b.setAttribute('aria-pressed',b.dataset.tab===tab)
    body.replaceChildren()
    if(relevant&&relevant.tab!==tab)body.append(el('span','imGoal',menu==='Bank'?task.title:task.title+' → '+task.tab))
    if(menu==='Bank')bank(body,s,relevant,tab,send)
    else if(menu==='Map')map(body,s,relevant,tab,send)
    else if(menu==='Journal')journal(body,s,task,tab)
    else if(['Bag','Gear','Hotbar','Shop'].includes(menu))satchel(body,s,relevant,menu,tab,send,show)
    else activities(body,s,relevant,menu,tab,send)
    root.scrollTop=0
  }
  nav.setAttribute('aria-label',title)
  for(const tab of tabs){
    const b=button('',tab,()=>show(tab))
    b.dataset.tab=tab
    nav.append(b)
  }
  panel.append(head,nav,body)
  root.replaceChildren(panel)
  show(relevant&&['Craft','Skills','Workshop'].includes(menu)?relevant.tab:tabs[0])
}

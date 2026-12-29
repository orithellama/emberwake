import {localMint,mints} from './regions.js'
import { icon } from './art/icons.js'
import { materials } from './gear.js'
import { worlds } from './lore.js'
import { fitsPack, packFull } from './pack.js'

export const currencyNames = Object.freeze({
  coin:'Crowns', bloom:'Dewmarks', hellfire:'Hellfire', halo:'Skychimes', darkGold:'Dark Gold', darkMatter:'Dark Matter',
})
const surveyIds=mints.map((_,i)=>'mint'+i)
export const currencyLabel=id=>surveyIds.includes(id)?mints[surveyIds.indexOf(id)]:currencyNames[id]
const regional = ['bloom','hellfire','halo','darkGold']
const tender = [...regional,'darkMatter']
const registers = {
  bloom: { ask:5, bid:3, seal:9, trader:'Pip’s Orchard', story:'Pear leaves pressed in a drop of morning dew.' },
  hellfire: { ask:7, bid:4, seal:8, trader:'The Coal Exchange', story:'Furnace Row keeps its mint burning all night.' },
  halo: { ask:9, bid:6, seal:7, trader:'Kite End Carriers', story:'Each coin rings in tune with the bells of Heaven.' },
  darkGold: { ask:12, bid:8, seal:6, trader:'Last Watch Vault', story:'The raised rim lets a trader count out change in the dark.' },
  darkMatter: { ask:48, bid:32, seal:2, trader:'Vesper Freight', story:'Mail from the moon weighs less with this in the hold.' },
}
const cap = 1e9
const valid = n => Number.isSafeInteger(n) && n >= 0 && n <= cap
const known = id => typeof id === 'string' && (Object.hasOwn(currencyNames,id)||surveyIds.includes(id))
const data = o => !!o && typeof o === 'object' && !Array.isArray(o)

export function initMoney(s) {
  const saved = data(s.money) ? s.money : {}
  const seals = Array.isArray(s.tradeSeals) ? s.tradeSeals.slice(0,tender.length) : []
  s.tradeSeals = tender.filter(id => seals.includes(id))
  s.money = Object.fromEntries(tender.map(id => [id, Object.hasOwn(saved,id) && valid(saved[id]) ? saved[id] : 0]))
  for(const id of surveyIds)if(valid(saved[id])&&saved[id])s.money[id]=saved[id]
  return s.money
}

export function funds(s,id) {
  if (!known(id)) return 0
  const holder = id === 'coin' ? s.bag : s.money
  return holder && Object.hasOwn(holder,id) && valid(holder[id]) ? holder[id] : 0
}

export function canPay(s,cost) {
  if (!data(cost)) return false
  const bill = Object.entries(cost)
  return bill.length > 0 && bill.every(([id,n]) => known(id) && valid(n) && n > 0 && funds(s,id) >= n)
}

// Check the whole price before changing either wallet. The caller saves
// once, after applying the purchased upgrade or delivering the goods.
export function spend(s,cost) {
  if (!canPay(s,cost)) return false
  for (const [id,n] of Object.entries(cost)) {
    if (id === 'coin') s.bag.coin -= n
    else s.money[id] -= n
  }
  return true
}

const yields = {monster:1,tree:1,ore:1,chest:1,guardian:5,vault:6,moon:0}
export function earnMoney(game,source) {
  const {s} = game
  if (typeof source !== 'string' || !Object.hasOwn(yields,source)) return ''
  if (!s.money) initMoney(s)
  const local = localMint(s), gained = []
  function credit(id,n) {
    if (!n || !known(id)) return
    const balance = funds(s,id)
    const amount = Math.min(n,cap-balance)
    if (!amount) return
    s.money[id] = balance + amount
    gained.push('+'+amount+' '+currencyLabel(id))
  }
  credit(local,yields[source])
  if (source === 'moon' || source === 'guardian') credit('darkMatter',1)
  if (source === 'vault') credit('darkMatter',2)
  return gained.join(' · ')
}

const signed = (s,id) => s.tradeSeals?.includes(id) === true
export function rates(s,id) {
  if (!tender.includes(id)) return null
  const {ask,bid} = registers[id]
  // Every currency crosses through Crowns. Even the best selling price
  // is below the corresponding buying price, across all realms and times.
  return { buy:ask, sell:signed(s,id) ? ask-1 : bid }
}

export function exchange(s,id,side,quantity=1) {
  const rate = rates(s,id)
  if (!rate || !['buy','sell'].includes(side) || !valid(quantity) || !quantity) return false
  const buying = side === 'buy'
  const cost = buying ? {coin:rate.buy*quantity} : {[id]:quantity}
  const out = buying ? id : 'coin'
  const next = funds(s,out)+(buying ? quantity : rate.sell*quantity)
  if (!valid(next) || !spend(s,cost)) return false
  if (buying) s.money[id] = next
  else s.bag.coin = next
  return true
}

export function signTrader(s,id) {
  if (!tender.includes(id) || signed(s,id) || !spend(s,{[id]:registers[id].seal})) return false
  s.tradeSeals.push(id)
  return true
}

// Bulk supplies go straight into the forge. Crown vendors do not buy
// forge stock, so a discounted crate cannot be resold for a currency gain.
function crate(s,id) {
  const realm = regional.indexOf(id)
  const lunar = id === 'darkMatter'
  const ids = lunar ? [2,5,8,11] : [realm*3,realm*3+1,realm*3+2]
  const qty = signed(s,id) ? 3 : 2
  const contents = Object.fromEntries(ids.map(i => ['metal:'+i,qty]))
  return {ids,qty,price:lunar ? 1 : 4,fits:fitsPack(s,contents)}
}

export function orderCrate(s,id) {
  const stock = s.armory?.stock
  if (!tender.includes(id) || !Array.isArray(stock)) return false
  const {ids,qty,price,fits} = crate(s,id)
  if (!fits || !ids.every(i => valid(stock[i]) && valid(stock[i]+qty)) || !spend(s,{[id]:price})) return false
  for (const i of ids) stock[i] += qty
  return true
}

// A cut gem, a living flame, a winged bell, an eclipse and a tiny orbit.
const sigils = {
  bloom: ['...1...','..131..','.13321.','1333321','1333221','.12221.','..111..'],
  hellfire: ['....1..','..1.31.','..1231.','.123231','1233321','1233321','.12221.'],
  halo: ['...3...','..323..','..323..','.32223.','3322233','.......','...3...'],
  darkGold: ['..3333.','.333...','332....','332...3','332..33','.33333.','..333..'],
  darkMatter: ['.....33','....3.3','..2323.','.32323.','.3232..','3.3....','33.....'],
}
const palettes = {
  bloom:['#24474d','#288377','#68db9d','#eeffbb'],
  hellfire:['#761c44','#d53841','#ff8a30','#fff3ad'],
  halo:['#484297','#497de0','#8cdeff','#fffff8'],
  darkGold:['#572a51','#ad5a37','#f8ac3f','#fff2a1'],
  darkMatter:['#291748','#7135ab','#c080ff','#ffe2fc'],
}
export function moneyIcon(id) {
  if (!tender.includes(id)) return icon('coin')
  const c = document.createElement('canvas')
  c.width = c.height = 22
  const ctx = c.getContext('2d')
  const palette = palettes[id]
  for (let y=-10;y<=10;y++) for (let x=-10;x<=10;x++) {
    const radius = x*x+y*y
    if (radius > 102) continue
    const hue = radius > 80 ? '#21152f' : radius > 52 ? palette[x+y < -5 ? 3 : x+y < 5 ? 2 : 1] : palette[0]
    ctx.fillStyle = hue
    ctx.fillRect(x+10,y+11,1,1)
  }
  sigils[id].forEach((row,y) => [...row].forEach((n,x) => {
    if (n === '.') return
    ctx.fillStyle = palette[Number(n)]
    ctx.fillRect(x+7,y+8,1,1)
  }))
  ctx.fillStyle = palette[3]
  ctx.fillRect(17,1,1,5)
  ctx.fillRect(15,3,5,1)
  return c
}

const el = (tag,css,text='') => {
  const node = document.createElement(tag)
  node.className = css
  node.textContent = text
  return node
}
const views = new WeakMap()

export function moneyPanel(game,body,show) {
  const {s} = game
  const view = views.get(game) || {tab:'Exchange',qty:1}
  views.set(game,view)
  let live = true
  function redraw() {
    live = false
    show()
  }
  function button(label,fn,enabled=true,css='action') {
    const b = el('button',css,label)
    b.disabled = !enabled
    b.onclick = () => {
      if (!live || !enabled || game.s !== s) return
      fn()
    }
    return b
  }
  function purchase(run,description) {
    if (!run()) return
    live = false
    game.sound('loot')
    game.emit('save')
    game.emit('toast',description)
    show()
  }
  const wallet = el('div','goods')
  for (const id of ['coin',...tender,...surveyIds.filter(id=>funds(s,id)||id===localMint(s))]) {
    const n = el('span','',funds(s,id)+' '+currencyLabel(id))
    n.prepend(moneyIcon(id))
    wallet.append(n)
  }
  const tabs = el('div','tabs')
  for (const label of ['Exchange','Traders','Forge crates']) {
    tabs.append(button(label,()=>{view.tab=label;redraw()},true,view.tab===label?'current':''))
  }
  body.append(wallet)
  if(Number.isInteger(s.frontier))body.append(el('small','',currencyLabel(localMint(s))+' circulate here. Earn them by hunting, mining and opening treasure. Spend them in Craft → Planet relics.'))
  body.append(tabs)
  const trade = view.tab === 'Exchange', traders = view.tab === 'Traders'
  if (trade) {
    const controls = el('div','tabs')
    controls.append(el('small','','Lot size'))
    for (const n of [1,5,10]) controls.append(button('×'+n,()=>{view.qty=n;redraw()},true,n===view.qty?'current':''))
    body.append(controls,el('small','','Prices are in crowns for the whole lot. Hunt, chop, mine or open chests to earn local currency.'))
  } else {
    body.append(el('p','',traders ?
      'A trader’s seal permanently raises your selling price and adds one of each material to their crates.' :
      'Crates deliver materials to your Armory. A seal adds 50% more supplies.'))
  }
  for (const id of tender) {
    const info = registers[id], rate = rates(s,id), name = currencyNames[id], owned = signed(s,id)
    const area = worlds[regional.indexOf(id)]?.name || 'Vesper, guardians and vaults'
    const row = el('div','row'), left = el('div','info',traders ? info.trader : name)
    const actions = el('div','actions')
    if (trade) {
      const n = view.qty, price = rate.buy*n, value = rate.sell*n
      left.append(el('div','desc',area+(owned?' · Sealed':'')))
      actions.append(
        button('Buy '+price,()=>purchase(()=>exchange(s,id,'buy',n),'+'+n+' '+name),funds(s,'coin')>=price && funds(s,id)+n<=cap),
        button('Sell '+value,()=>purchase(()=>exchange(s,id,'sell',n),'+'+value+' Crowns'),funds(s,id)>=n && funds(s,'coin')+value<=cap))
    } else if (traders) {
      left.append(el('div','desc',info.story),el('div','price',owned ? 'Sell at '+rate.sell+' crowns' :
        info.seal+' '+name+' · Sell at '+(rate.buy-1)+' crowns'))
      actions.append(button(owned?'Sealed':'Sign',()=>purchase(()=>signTrader(s,id),info.trader+' · Seal earned'),
        !owned && funds(s,id)>=info.seal,'action primary'))
    } else {
      const {qty,price,ids,fits} = crate(s,id)
      left.append(el('div','desc',qty+' each · '+ids.map(i=>materials[i].name).join(', ')),el('div','price',price+' '+name))
      if (!fits) left.append(el('div','desc',packFull))
      actions.append(button('Order',()=>purchase(()=>orderCrate(s,id),'Delivered to the Armory'),fits && funds(s,id)>=price,'action primary'))
    }
    row.append(moneyIcon(id),left,actions)
    body.append(row)
  }
}

export { registers as traders }

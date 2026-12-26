import {rares,missingRare,consumeRare} from './scarcity.js'
import { icon } from './art/icons.js'
import { canPay, spend, currencyNames, funds } from './currency.js'

// Each module follows the courier. Changing ships preserves all installations.
export const upgradePaths = {
  engine: {
    name:'Blink engine', icon:'feather', tint:'#8deafa',
    effect:t=>'Blink up to '+(12*t)+' extra pixels.',
    costs:[
      {money:{coin:14}, parts:{ore:2}},
      {money:{coin:26,bloom:3}, parts:{ore:3}},
      {money:{coin:145,darkMatter:1}, parts:{crystal:4}, rare:{starheart:1}},
    ],
  },
  medbay: {
    name:'Medbay', icon:'heart', tint:'#ff929f',
    effect:t=>'Gain '+(15*t)+' extra maximum HP.',
    costs:[
      {money:{coin:16}, parts:{shroom:2}},
      {money:{coin:28,hellfire:2}, parts:{flower:2}},
      {money:{coin:92,darkMatter:1}, parts:{potion:2}},
    ],
  },
  scanner: {
    name:'Salvage scanner', icon:'compass', tint:'#ffda69',
    effect:t=>'Find '+(3*t)+' extra crowns and '+t+' extra aether per chest.',
    costs:[
      {money:{coin:20}, parts:{crystal:1}},
      {money:{coin:32,halo:2}, parts:{wood:4}},
      {money:{coin:150,darkMatter:1}, parts:{ore:6}, rare:{resin:1}},
    ],
  },
  core: {
    name:'Warp core', icon:'warp', tint:'#db9fff',
    effect:t=>[
      'Board your cabin from a safe spot outdoors. Exit where you boarded.',
      'Also warp on unlocked routes from the field via Galaxy.',
      'Board or warp from the field. Special attacks recharge in 2.5 seconds.',
    ][t-1],
    costs:[
      {money:{coin:24}, parts:{crystal:2}},
      {money:{coin:35,darkGold:1}, parts:{crystal:3}},
      {money:{coin:180,darkMatter:1}, parts:{crystal:6}, rare:{pearl:1}},
    ],
  },
}
const materials = {ore:'Star ore',shroom:'Glowshroom',flower:'Sunleaf',potion:'Tonic',wood:'Heartwood',crystal:'Aether'}

export function initUpgrades(s) {
  const upgrades={}
  for(const key of Object.keys(upgradePaths)){
    const n=s.upgrades?.[key]
    upgrades[key]=Number.isInteger(n) ? Math.min(3,Math.max(0,n)) : 0
  }
  s.upgrades=upgrades
  return upgrades
}

function affordable(s,cost) {
  return !missingRare(s,cost.rare||{}) && canPay(s,cost.money) && Object.entries(cost.parts).every(([id,n])=>s.bag[id]>=n)
}

// The button quotes exactly one tier. A second tap cannot pay for the next one.
export function installUpgrade(game,key,tier) {
  const s=game.s
  if(typeof key!=='string' || !Object.hasOwn(upgradePaths,key) || !Number.isInteger(tier) || tier!==s.upgrades?.[key])return false
  const cost=upgradePaths[key].costs[tier]
  if(!cost || !affordable(s,cost) || !spend(s,cost.money))return false
  for(const [id,n] of Object.entries(cost.parts))game.gain(id,-n)
  consumeRare(s,cost.rare||{})
  game.train?.('engineering',18+12*tier)
  s.upgrades[key]++
  if(key==='medbay' && s.hp>0)s.hp+=15
  game.sound('level')
  game.emit('save')
  game.emit('toast',upgradePaths[key].name+'  ·  Tier '+(tier+1)+' installed')
  return true
}

function el(tag,cls='',text='') {
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  return node
}

function badge(path,tier) {
  const image=icon(path.icon)
  // Draw three individual status lamps below the module in native pixels.
  const canvas=el('canvas')
  canvas.width=22
  canvas.height=28
  const paint=canvas.getContext('2d')
  paint.drawImage(image,0,0)
  for(let i=0;i<3;i++){
    const x=1+i*7
    paint.fillStyle='#1d132b'
    paint.fillRect(x,23,6,5)
    paint.fillStyle=i<tier?path.tint:'#634666'
    paint.fillRect(x+1,24,4,3)
    if(i<tier){
      paint.fillStyle='#fff3d4'
      paint.fillRect(x+1,24,3,1)
    }
  }
  return canvas
}

function price(s,cost) {
  const line=el('div','price')
  for(const [id,n] of Object.entries({...cost.money,...cost.parts})){
    const part=materials[id]
    const have=part?s.bag[id]:funds(s,id)
    const label=el('span','',(part||currencyNames[id])+' '+have+'/'+n)
    if(have<n)label.style.color='#ff9f91'
    line.append(label)
  }
  for(const [id,n] of Object.entries(cost.rare||{}))line.append(el('span','',rares[id].name+' '+s.drops[id]+'/'+n))
  return line
}

export function upgradePanel(game,body,show) {
  const s=game.s, upgrades=s.upgrades||initUpgrades(s)
  body.append(el('h3','','Fleet upgrades'),el('div','desc','All ships share these modules. Prices show what you have / what you need.'))
  for(const [key,path] of Object.entries(upgradePaths)){
    const tier=upgrades[key],cost=path.costs[tier]
    const line=el('div','row')
    const info=el('div','info',path.name+'  ')
    const status=el('small','','Tier '+tier+'/3')
    status.style.color=path.tint
    info.append(status,el('div','desc',(cost?'Next · ':'')+path.effect(cost?tier+1:tier)))
    line.append(badge(path,tier),info)
    if(cost){
      info.append(price(s,cost))
      const available=affordable(s,cost)
      const button=el('button',available?'action primary':'action','Install')
      button.disabled=!available
      button.setAttribute('aria-label','Install '+path.name+' tier '+(tier+1))
      button.onclick=()=>{
        if(game.s!==s)return
        const panel=body.parentElement,top=body.scrollTop
        if(!installUpgrade(game,key,tier))game.emit('toast','Check materials and balance')
        show()
        const updated=panel?.querySelector('.body')
        if(updated)updated.scrollTop=top
      }
      line.append(button)
    }else line.append(el('b','','Max'))
    body.append(line)
  }
}

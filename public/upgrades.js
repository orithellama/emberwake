import {available,costPlan,ingredientPlan,raw} from './harvests.js'
import {rares,missingRare,consumeRare} from './scarcity.js'
import { icon } from './art/icons.js'
import { canPay, spend, currencyNames, funds } from './currency.js'

const validTier=n=>Number.isInteger(n)?Math.min(3,Math.max(0,n)):0
const hullBonus=t=>2*t
const cannonBonus=t=>15*t
const thrustBonus=t=>10*t
const dashRecovery=t=>(145-15*t)/100
const drillBonus=t=>25*t

// A flight uses the modules installed at launch. Suits and sidearms keep
// their own ratings when the courier leaves the ship.
export function flightStats(upgrades,{fireRate=0,thrust=0,drilling=0}={}){
  const plating=validTier(upgrades?.plating),thrusters=validTier(upgrades?.thrusters)
  return {
    hull:12+hullBonus(plating),interceptHull:8+hullBonus(plating),
    fireRate:1+(fireRate+cannonBonus(validTier(upgrades?.cannons)))/100,
    thrust:1+(thrust+thrustBonus(thrusters))/100,dash:dashRecovery(thrusters),
    drilling:1+(drilling+drillBonus(validTier(upgrades?.drill)))/100,
  }
}

// Each module follows the courier. Changing ships preserves all installations.
export const upgradePaths = {
  engine: {
    name:'Blink engine', icon:'feather', tint:'#8deafa',
    effect:t=>'Blink up to '+(12*t)+' extra pixels.',
    costs:[
      {money:{coin:110}, parts:{ore:2}},
      {money:{coin:390,bloom:3}, parts:{ore:3}},
      {money:{coin:1020,darkMatter:2}, parts:{crystal:6}, rare:{starheart:1}},
    ],
  },
  medbay: {
    name:'Medbay', icon:'heart', tint:'#ff929f',
    effect:t=>'Gain '+(15*t)+' extra maximum HP.',
    costs:[
      {money:{coin:120}, parts:{shroom:2}},
      {money:{coin:415,hellfire:4}, parts:{flower:4}},
      {money:{coin:1100,darkMatter:2}, parts:{potion:4}},
    ],
  },
  scanner: {
    name:'Salvage scanner', icon:'compass', tint:'#ffda69',
    effect:t=>'Find '+(3*t)+' extra crowns and '+t+' extra aether per chest.',
    costs:[
      {money:{coin:155}, parts:{crystal:2}},
      {money:{coin:495,halo:4}, parts:{wood:6}},
      {money:{coin:1300,darkMatter:3}, parts:{ore:8}, rare:{resin:1}},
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
      {money:{coin:195}, parts:{crystal:3}},
      {money:{coin:620,darkGold:4}, parts:{crystal:5}},
      {money:{coin:1680,darkMatter:4}, parts:{crystal:10}, rare:{pearl:1}},
    ],
  },
  plating: {
    name:'Hull plating',icon:'shield',tint:'#73e5c4',
    effect:t=>'Raise hull to '+(12+hullBonus(t))+' in free flight and '+(8+hullBonus(t))+' in pirate intercepts.',
    costs:[
      {money:{coin:135}, parts:{ore:4}},
      {money:{coin:450,bloom:6}, parts:{ore:7}},
      {money:{coin:1200,darkMatter:2}, parts:{ore:12}, rare:{resin:1}},
    ],
  },
  cannons: {
    name:'Pulse cannons',icon:'gun',tint:'#ffb27e',
    effect:t=>'Fire ship guns '+cannonBonus(t)+'% faster in free flight and pirate intercepts.',
    costs:[
      {money:{coin:185}, parts:{ore:3,crystal:2}},
      {money:{coin:595,hellfire:5}, parts:{ore:6,crystal:4}},
      {money:{coin:1580,darkMatter:4}, parts:{crystal:10}, rare:{pearl:1}},
    ],
  },
  thrusters: {
    name:'Ion thrusters',icon:'pilot',tint:'#85dcff',
    effect:t=>'Fly '+thrustBonus(t)+'% faster in free flight. Dash every '+dashRecovery(t).toFixed(2)+' s in pirate intercepts.',
    costs:[
      {money:{coin:170}, parts:{crystal:3}},
      {money:{coin:545,halo:5}, parts:{ore:5,crystal:4}},
      {money:{coin:1430,darkMatter:3}, parts:{crystal:8}, rare:{starheart:1}},
    ],
  },
  drill: {
    name:'Mining laser',icon:'pick',tint:'#ffda69',
    effect:t=>'Drill asteroids '+drillBonus(t)+'% faster. Stacks with the Prospector and Mining skill.',
    costs:[
      {money:{coin:145}, parts:{ore:3}},
      {money:{coin:480,darkGold:3}, parts:{ore:6}},
      {money:{coin:1280,darkMatter:3}, parts:{ore:8}, rare:{starheart:1}},
    ],
  },
}
const materials = {ore:'Star ore',shroom:'Glowshroom',flower:'Sunleaf',potion:'Tonic',wood:'Heartwood',crystal:'Aether'}

export function initUpgrades(s) {
  const upgrades={}
  for(const key of Object.keys(upgradePaths)){
    upgrades[key]=validTier(s.upgrades?.[key])
  }
  s.upgrades=upgrades
  return upgrades
}

function affordable(s,cost) {
  return !missingRare(s,cost.rare||{}) && canPay(s,cost.money) && Object.entries(cost.parts).every(([id,n])=>available(s,id)>=n)
}

// The button quotes exactly one tier. A second tap cannot pay for the next one.
export function installUpgrade(game,key,tier) {
  const s=game.s
  if(typeof key!=='string' || !Object.hasOwn(upgradePaths,key) || !Number.isInteger(tier) || tier!==s.upgrades?.[key])return false
  const cost=upgradePaths[key].costs[tier]
  if(!cost || !affordable(s,cost) || !spend(s,cost.money))return false
  for(const [id,n] of Object.entries(costPlan(s,cost.parts)))game.gain(id,-n)
  consumeRare(s,cost.rare||{})
  game.train?.('engineering',18+12*tier)
  s.upgrades[key]++
  if(key==='medbay' && s.hp>0)s.hp+=15
  // Preserve existing damage. New plates add two intact points, never a free repair.
  if(key==='plating' && Number.isInteger(s.space?.hull) && s.space.hull>0)
    s.space.hull=Math.min(flightStats(s.upgrades).hull,s.space.hull+hullBonus(1))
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
  for(const [id,n] of Object.entries({...cost.money,...ingredientPlan(s,cost.parts),...cost.rare})){
    const part=raw[id]?.name||materials[id],rare=rares[id]
    const have=part?s.bag[id]:rare?s.drops?.[id]||0:funds(s,id)
    const label=el('span','',(part||rare?.name||currencyNames[id])+' '+have+'/'+n)
    if(have<n)label.style.color='#ff9f91'
    line.append(label)
  }
  return line
}

export function upgradePanel(game,body,show) {
  const s=game.s, upgrades=s.upgrades||initUpgrades(s)
  const paths=Object.entries(upgradePaths)
  const installed=paths.reduce((n,[key])=>n+upgrades[key],0)
  const summary=el('div','fleetSummary'),systems=el('div','systems')
  summary.append(el('strong','',installed+' / '+(3*paths.length)+' installed'),
    el('span','desc','Shared across the fleet · Owned / required'))
  body.append(summary,systems)
  let group
  for(const [key,path] of paths){
    if(!group||key==='plating'){
      group=el('section','systemGroup')
      group.append(el('h3','',key==='plating'?'Flight systems':'Courier systems'))
      systems.append(group)
    }
    const tier=upgrades[key],cost=path.costs[tier]
    const line=el('div','row')
    const info=el('div','info',path.name+'  ')
    const status=el('small','','Tier '+tier+'/3')
    status.style.color=path.tint
    info.append(status)
    if(tier)info.append(el('div','desc','Active · '+path.effect(tier)))
    if(cost)info.append(el('div','desc','Next · '+path.effect(tier+1)))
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
    group.append(line)
  }
}

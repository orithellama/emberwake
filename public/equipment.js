import {icon} from './art/icons.js'
import {actor} from './art/actors.js'
import {heroPose} from './art/motion.js'
import {gearArt} from './wiki-art.js'
import {compareGear,loadoutStats} from './gear-comparison.js'
import {bonuses,gearRequirement,canEquip,equip,equippedWeapon,gearInfo,gearMana,rightHand,tiers,handNotes} from './gear.js'
import {capacity,packUpgrades,stacks,upgradePack} from './pack.js'

// The weapon hand accepts several weapon families, but only one physical item.
// The pack is always worn. Its level and capacity come from the real backpack.
const sockets=[
  ['bag','Backpack'],['helmet','Helmet'],['charm','Necklace'],['band','Band'],
  ['weapon','Right hand'],['shield','Left hand'],['armor','Torso'],['ring','Ring'],
  ['axe','Axe'],['legs','Legs'],['boots','Shoes'],['pick','Pickaxe']
]
export const gearPlaces=sockets.length-1
const hints={
  weapon:'Swords, guns, bows, crossbows, wands and staves share this hand. Switching gear keeps your chosen spells.',
  shield:handNotes.shield,
  charm:'Wear a necklace to gain its enchanted bonuses.',
  band:'A wristband improves melee attacks.',ring:'A ring improves magic attacks.',
  axe:'A better axe brings in more heartwood.',pick:'A better pickaxe brings in more ore.'
}
const node=(tag,cls,text='')=>{
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}

export function equipment(game,left,right,{btn,openPanel,back,refresh,magic}){
  const {s}=game, board=node('div','wearBoard'),card=node('div','wearPage')
  let direction=0
  const caption=node('div','wearBar'),scroll=node('div','wearList'),actions=node('div','wearActions')
  card.append(caption,scroll,actions)
  left.append(board)
  right.append(card)
  function show(id){
    const main=equippedWeapon(s)
    const kit=s.armory.equipped
    const current=key=>key==='weapon'?main?.id:kit[key]
    const active=current(id)
    const profile=btn('',()=>{direction=(direction+1)%4;preview()},'wearProfile')
    profile.setAttribute('aria-label','Rotate character')
    profile.title='Rotate character'
    function preview(){
      const pose=heroPose(s,'idle',main?.slot)
      const image=actor('hero',s.gear.blade,0,direction,pose)
      const turn=node('i','','↻')
      turn.setAttribute('aria-hidden','true')
      profile.replaceChildren(image,node('span','','Lv. '+s.level),turn)
    }
    preview()
    board.replaceChildren(profile)
    caption.replaceChildren()
    actions.replaceChildren()
    scroll.replaceChildren()
    scroll.scrollTop=0
    for(const [key,name] of sockets){
      const gear=current(key)!=null?gearInfo(current(key)):null
      const cell=btn('',()=>show(key),'wearSlot')
      const img=gear?gearArt(gear):icon(key==='weapon'?'sword':key)
      cell.title=name+' · '+(gear?.name||(key==='bag'?capacity(s)+' slots':'Empty'))
      cell.dataset.place=key
      cell.setAttribute('aria-label',name)
      cell.setAttribute('aria-description',cell.title)
      cell.setAttribute('aria-pressed',String(key===id))
      if(gear||key==='bag'){
        cell.classList.add('filled')
        cell.style.setProperty('--edge',gear?tiers[gear.tier].color:'#ffd66c')
      }
      cell.append(img,node('span','',name))
      board.append(cell)
      if(key===id)caption.append(node('h3','',name))
    }
    if(back)caption.append(btn('‹ Setup',back,'wearBack'))
    if(id==='bag'){
      const tier=s.pack.tier,next=packUpgrades[tier]
      scroll.append(node('strong','',packUpgrades[tier-1]?.name||'Courier pack'),
        node('div','wearNote',stacks(s).length+' / '+capacity(s)+' slots used'))
      if(next){
        scroll.append(node('div','wearNote',next.name+' · '+(capacity(s)+7)+' slots · Lv. '+next.level+' · '+next.coin+' crowns'))
        const b=btn('Upgrade',()=>{if(upgradePack(game)){refresh?.();show(id)}},'action primary')
        b.disabled=s.level<next.level||s.bag.coin<next.coin
        actions.append(b)
      }
      actions.append(btn('Backpack',()=>openPanel('inventory'),'action'))
      return
    }
    const choices=s.armory.owned.map(o=>gearInfo(o.id)).filter(g=>id==='weapon'?rightHand.includes(g.slot):g.slot===id)
    choices.sort((a,b)=>Number(b.id===active)-Number(a.id===active)||b.tier-a.tier||a.level-b.level)
    const totals=bonuses(loadoutStats(s),gearMana(s))
    if(totals)scroll.append(node('div','wearStats',totals))
    if(!choices.length){
      scroll.append(node('strong','','Empty slot'),node('div','wearNote',hints[id]||'This armor protects you from incoming attacks.'),
        node('div','wearNote','Find gear in treasure chests or craft a piece in the forge.'))
    }
    for(const g of choices){
      const wearing=active===g.id,locked=gearRequirement(s,g)
      const b=btn('',()=>{
        if(equip(game,g.id)){refresh?.();show(id)}
      },'wearItem')
      const copy=node('span','',g.name)
      const allowed=canEquip(s,g.id)
      if(g.mythic)copy.append(node('small','',g.passive+' F · '+g.special+' · '+g.effect))
      if(g.uniform!=null)copy.append(node('small','',g.lore))
      if(g.nightfire)copy.append(node('small','','Burn · 5 damage per second for 4s'))
      const use=locked||(!allowed?'Pack full':wearing?'Remove':'Equip')
      copy.append(node('small','',bonuses(g.bonus)))
      b.append(gearArt(g),copy,node('em','',locked?'Locked':use))
      if(locked)copy.append(node('small','wearLock',locked))
      if(!wearing){
        const comparison=compareGear(s,g,true)
        b.append(comparison)
        b.setAttribute('aria-description',comparison.getAttribute('aria-label'))
      }
      b.setAttribute('aria-label',use+' '+g.name)
      b.setAttribute('aria-pressed',String(wearing))
      b.disabled=!allowed
      scroll.append(b)
    }
    if(choices.length&&hints[id])scroll.append(node('div','wearNote',id==='weapon'?handNotes[main?.slot]||hints[id]:hints[id]))
    if(magic&&id==='weapon'&&['staff','wand'].includes(main?.slot))actions.append(btn(main.type+' spell',magic,'action'))
    else actions.append(btn('Forge',()=>openPanel('forge'),'action'))
    if(back)actions.append(btn('Open armory',()=>openPanel('armory'),'action primary'))
    else actions.append(btn('Fighting book',()=>openPanel('grimoire'),'action primary'))
  }
  show('weapon')
}

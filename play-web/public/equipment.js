import {icon} from './art/icons.js'
import {actor} from './art/actors.js'
import {heroPose} from './art/motion.js'
import {gearArt} from './wiki-art.js'
import {compareGear,loadoutStats} from './gear-comparison.js'
import {attackInterval,bonuses,drawnStyle,matchedSet,equipLabel,gearRequirement,canEquip,equip,equippedWeapon,gearInfo,rightHand,weaponStyle,weaponStyles,weaponTool,tiers,handNotes} from './gear.js'
import {hasRangedWeapon} from './disciplines.js'
import {capacity,packUpgrades,stacks,upgradePack} from './pack.js'

// Right hand mirrors the active style. The four ready slots hold the actual
// weapons, so neither the mirror nor the permanent pack counts toward capacity.
const sockets=[
  ['bag','Backpack'],['helmet','Helmet'],['charm','Necklace'],['band','Band'],
  ['weapon','Right hand'],['shield','Left hand'],['armor','Torso'],['ring','Ring'],
  ['axe','Axe'],['legs','Legs'],['boots','Shoes'],['pick','Pickaxe']
]
const families={sword:'Melee',gun:'Gun',staff:'Magic',bow:'Ranged'}
export const gearPlaces=sockets.length-2+weaponStyles.length
const hints={
  sword:'Keep a sword ready for close combat.',
  gun:'Ready a firearm for shooting attacks.',
  staff:'Ready a wand or staff. Choose your spells separately in the Fighting book.',
  bow:'Equip a bow or crossbow, or craft the Comet bow to unlock ranged attacks.',
  shield:handNotes.shield,
  charm:'Wear a necklace to gain its enchanted bonuses.',
  band:'A wristband improves melee attacks.',ring:'A ring improves magic attacks.',
  axe:'Earn 1 extra Woodcutting XP per Wood point, up to 3.',pick:'Earn 1 extra Mining XP per Ore point, up to 3.'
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
  function show(id,tool=weaponStyle(s)){
    const activeTool=weaponStyle(s)
    const main=equippedWeapon(s)
    const kit=s.armory.equipped
    const current=key=>key==='weapon'?main?.id:kit[key]
    const weapons=id==='weapon',selected=weapons?equippedWeapon(s,tool):null
    const active=weapons?selected?.id:current(id)
    const available=tool!=='bow'||hasRangedWeapon(s)
    const drawn=drawnStyle(s)===tool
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
      const img=gear?gearArt(gear):icon(key==='weapon'?activeTool:key)
      cell.title=name+' · '+(gear?.name||(key==='weapon'?families[activeTool]:key==='bag'?capacity(s)+' slots':'Empty'))
      cell.dataset.place=key
      cell.setAttribute('aria-label',name)
      cell.setAttribute('aria-description',cell.title)
      cell.setAttribute('aria-pressed',String(!weapons&&key===id))
      if(gear||key==='bag'){
        cell.classList.add('filled')
        cell.style.setProperty('--edge',gear?gear.color||tiers[gear.tier].color:'#ffd66c')
      }
      cell.append(img,node('span','',name))
      board.append(cell)
      if(key===id)caption.append(node('h3','',weapons?families[tool]:name))
    }
    // Browsing a slot is separate from drawing its weapon. The gold outline
    // follows the selection and the mint marker stays on the active weapon.
    for(const [i,style] of weaponStyles.entries()){
      const gear=equippedWeapon(s,style),name=families[style]
      const cell=btn('',()=>show('weapon',style),'wearWeapon')
      cell.dataset.tool=style
      cell.style.setProperty('--place',i+1)
      cell.title=name+' · '+(gear?.name||(style==='bow'&&!hasRangedWeapon(s)?'No bow':'Standard weapon'))
      cell.setAttribute('aria-label',name+' slot')
      cell.setAttribute('aria-description',cell.title)
      cell.setAttribute('aria-pressed',String(weapons&&tool===style))
      cell.setAttribute('aria-current',String(drawnStyle(s)===style))
      if(gear){
        cell.classList.add('filled')
        cell.style.setProperty('--edge',gear.color||tiers[gear.tier].color)
      }
      cell.append(gear?gearArt(gear):icon(style),node('span','',name))
      board.append(cell)
    }
    if(weapons){
      if(drawn)caption.append(node('span','wearActive','Active'))
      else if(available){
        caption.append(btn('Use '+families[tool],()=>{
          if(game.selectStyle(tool)){refresh?.();show(id,tool)}
        },'wearSwitch'))
      }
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
    const choices=s.armory.owned.map(o=>gearInfo(o.id)).filter(g=>weapons?rightHand.includes(g.slot)&&weaponTool(g.slot)===tool:g.slot===id)
    choices.sort((a,b)=>Number(b.id===active)-Number(a.id===active)||b.tier-a.tier||a.level-b.level)
    // Inspecting a saved weapon never changes the totals. Its own bonuses
    // and comparisons stay on its card until the player draws it.
    const totals=bonuses(loadoutStats(s))
    const held=families[drawnStyle(s)]||(s.slot===1?'Axe':'Pickaxe')
    scroll.append(node('div','wearStats','Active gear · '+held+' · '+(totals||'No bonuses')))
    const set=matchedSet(s)
    if(set)scroll.append(node('div','wearNote',set.name+' · Full set · +10% '+set.skill+' damage'))
    const hint=weapons?handNotes[selected?.slot]||hints[tool]:hints[id]
    if(!choices.length){
      scroll.append(node('strong','',weapons&&available?'Standard weapon':'Empty slot'),node('div','wearNote',hint||'This armor protects you from incoming attacks.'),
        node('div','wearNote','Find gear in treasure chests or craft a piece in the forge.'))
    }
    for(const g of choices){
      const wearing=active===g.id,locked=gearRequirement(s,g)
      const b=btn('',()=>{
        if(equip(game,g.id)){refresh?.();show(id,tool)}
      },'wearItem')
      const copy=node('span','',g.name)
      const allowed=canEquip(s,g.id)
      copy.append(node('small','',equipLabel(g)))
      if(g.heirloom)copy.append(node('small','',g.rarity+' · '+g.passive))
      if(g.mythic)copy.append(node('small','',g.passive+' F · '+g.special+' · '+g.effect))
      if(g.uniform!=null)copy.append(node('small','',g.lore))
      if(g.nightfire)copy.append(node('small','','Burn · 5 damage per second for 4s'))
      const use=locked||(!allowed?'Pack full':wearing?'Remove':'Equip')
      const interval=attackInterval(g)
      const timing=weapons&&interval!==1&&g.slot!=='wand'?' · Attack time '+Math.round(interval*100)+'%':''
      copy.append(node('small','',bonuses(g.bonus)+timing))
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
    if(choices.length&&hint)scroll.append(node('div','wearNote',hint))
    if(weapons)scroll.append(node('div','wearNote','Q cycles weapon styles. Only the active weapon adds stats and mana. Switching back never refills spent mana.'))
    if(magic&&weapons&&tool==='staff')actions.append(btn((selected?.type||'Staff')+' spell',magic,'action'))
    else actions.append(btn('Forge',()=>openPanel('forge'),'action'))
    if(back)actions.append(btn('Open armory',()=>openPanel('armory'),'action primary'))
    else actions.append(btn('Fighting book',()=>openPanel('grimoire'),'action primary'))
  }
  show('weapon')
}

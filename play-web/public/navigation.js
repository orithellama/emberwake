import {courierPortrait} from './art/courier.js'
import {nextXP} from './progression.js'
import {icon} from './art/icons.js'

// Menu destinations use the same panel IDs as the HUD and keyboard. Context
// actions (bank access, shops, the helm) still require visiting them in person.
const groups=[
  ['Inventory',[
    ['inventory','Items','bag','B'],['armory','Gear','shield','G'],['craft','Craft','hammer','C'],['money','Wallet','coin']]],
  ['Character',[
    ['skills','Skills','star','K'],['grimoire','Fighting book','grimoire','Y'],['adventure','Survival','heart','X'],['companions','Companions','feather']]],
  ['Journal',[
    ['journal','Quest log','book','J'],['milestones','Milestones','crown'],['fieldbook','Fieldbook','compass'],['relics','Relics','relic']]],
  ['Activities',[
    ['professions','Professions','axe'],['fish','Fish','fish'],['forge','Forge','pick'],['build','Build mode','house']]],
  ['Realm',[
    ['realm','Realm overview','crown','L'],['estate','My settlement','house','U'],['domain','Growth','hammer'],['council','War & aid','sword']]],
  ['Travel',[
    ['map','World map','map','M'],['hangar','Ships','pilot'],['upgrades','Ship upgrades','gear'],['launch','Take off','warp']]],
]
const system=[['trials','Starfall Trials','star'],['controls','Guide','book','H'],['friends','Friends','portal','P'],['hotbar','Hotbar','editBar'],['settings','Settings','gear','Esc']]
export const shortcuts={n:'menus',i:'inventory'}
for(const [,entries] of [...groups,['System',system]]){
  for(const [id,,,key] of entries)if(key)shortcuts[key==='Esc'?'escape':key.toLowerCase()]=id
}

export function menuIndex(current,{el,btn,visit,dismiss}){
  const root=el('nav','frame'),head=el('header'),title=el('h2','','Menus')
  root.id='menuIndex'
  root.setAttribute('aria-label','Game menus')
  title.prepend(icon('menus'))
  const close=btn(current?'Back':'×',dismiss,current?'returnMenu':'close')
  close.setAttribute('aria-label',current?'Back to previous panel':'Close')
  head.append(title,close)
  const grid=el('div','directory'),foot=el('footer')
  function link([id,label,image,key]){
    const b=btn('',()=>id===current?dismiss():visit(id),'menuLink')
    b.setAttribute('aria-label',label)
    b.dataset.target=id
    b.append(icon(image),el('span','',label))
    if(id===current)b.setAttribute('aria-current','page')
    if(key){
      b.setAttribute('aria-keyshortcuts',key==='Esc'?'Escape':key)
      b.append(el('kbd','',key))
    }
    return b
  }
  for(const [name,entries] of groups){
    const column=el('section')
    column.append(el('h3','',name),...entries.map(link))
    grid.append(column)
  }
  foot.append(...system.map(link))
  root.append(head,grid,foot)
  return root
}

// Keep navigation in the same position while a page replaces its contents.
// A destination has exactly one active parent even on a detail page.
const sections=[
  ['inventory','Backpack','bag',['money','fish']],
  ['equipment','Equipment','shield',['armory']],
  ['hotbar','Hotbar','editBar',[]],
  ['grimoire','Fighting book','grimoire',['loadout']],
  ['craft','Crafting','hammer',[]],
  ['skills','Skills','star',['professions','adventure','companions','hero','collection']],
  ['journal','Quests','book',['letters','jobs','localLog','controls','fieldbook','survey','thrones','dungeons','trials','guild','hunts']],
  ['milestones','Milestones','relic',['relics']],
  ['realm','Realm','crown',['village','exchange','council','domain','estate','dispatch']]
]
export function attachRail(panel,id,s,{el,btn,openPanel}){
  const active=sections.find(([key,,,others])=>id===key||others.includes(id))
  if(!active&&!['hangar','upgrades'].includes(id))return
  const rail=el('nav','playerRail')
  rail.setAttribute('aria-label','Player menu')
  const badge=el('div','railBadge')
  const level=el('div','', 'Lv. '+s.level),xp=el('i')
  xp.style.setProperty('--progress',Math.min(100,100*s.xp/nextXP(s))+'%')
  badge.title=s.xp+' / '+nextXP(s)+' XP'
  level.append(xp)
  badge.append(courierPortrait(s),level)
  rail.append(badge)
  for(const entry of sections){
    const [key,title,art]=entry
    const link=btn('',()=>openPanel(key),'railLink')
    link.setAttribute('aria-label','Go to '+title)
    link.title=title
    link.dataset.page=key
    if(entry===active)link.setAttribute('aria-current','page')
    link.append(icon(art),el('span','',title))
    rail.append(link)
  }
  panel.append(rail)
}

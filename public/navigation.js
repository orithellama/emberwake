import {icon} from './art/icons.js'

// Menu destinations use the same panel IDs as the HUD and keyboard. Context
// actions (bank access, shops, the helm) still require visiting them in person.
const groups=[
  ['Inventory',[
    ['inventory','Items','bag','B'],['armory','Gear','shield','G'],['craft','Craft','hammer','C'],['money','Wallet','coin']]],
  ['Character',[
    ['skills','Skills','star','K'],['grimoire','Fighting book','grimoire','Y'],['adventure','Survival','heart','X'],['companions','Companions','feather']]],
  ['Journal',[
    ['journal','Quest log','book','J'],['letters','Letters','mail'],['fieldbook','Fieldbook','compass'],['relics','Relics','relic']]],
  ['Activities',[
    ['professions','Professions','axe'],['fish','Fish','fish'],['forge','Forge','pick'],['build','Build mode','house']]],
  ['Realm',[
    ['realm','Dispatch','crown','L'],['estate','Town','house','U'],['domain','Domain','helmet'],['council','Council','sword']]],
  ['Travel',[
    ['map','World map','map','M'],['hangar','Ships','pilot'],['upgrades','Ship upgrades','gear'],['launch','Take off','warp']]],
]
const system=[['controls','Guide','book','H'],['friends','Friends','portal','P'],['settings','Settings','gear','Esc']]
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

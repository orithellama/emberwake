import {gearCount,gearInfo,nightWeapons,tiers,bonuses,materials} from './gear.js'
import {gearArt} from './art/gear.js'
import {eliteHeirlooms,hellWeapons} from './heirlooms.js'
import {mythicGear} from './mythics.js'
import {eliteKinds} from './bloodsteel.js'
import {harvestCatalogue as catalogue} from './harvests.js'
import {woodLevel} from './harvest-levels.js'
import {harvestMinutes} from './regrowth.js'
import {itemArt} from './pack-art.js'
import {deepSky} from './space-chart.js'
import {drawPlanet,surveyOffset} from './art/planet.js'

function harvestShelf(s,header,shelf,detail,el,btn){
  const total=item=>s.harvestLog?.[item.id]||0
  const discovered=items=>items.filter(total).length
  header.replaceChildren(el('strong','','Harvest log'),el('span','',discovered(catalogue)+' / '+catalogue.length+' found'))
  const filters=el('div','harvestTypes'),list=el('div','harvestList')
  const sky=deepSky(400,120,s.seed)
  sky.className='harvestSky'
  let selected
  function inspect(item,b){
    selected?.setAttribute('aria-pressed','false')
    b.setAttribute('aria-pressed','true')
    selected=b
    const count=total(item),heading=el('div','collectionIdentity'),text=el('div')
    text.append(el('strong','',item.name),el('small','',count?'Discovered':'Undiscovered'))
    heading.append(itemArt(item.id),text)
    const stats=el('div','collectionStats harvestStats'),tally=el('div','harvestCount')
    tally.append(el('span','','Lifetime harvests'),el('strong','',count.toLocaleString('en-US')))
    const time=kind=>harvestMinutes(kind,item.id)+' min'
    const refill=item.node==='ore'?'Vein '+time('ore'):
      (item.index===20?'':'Tree '+time('tree')+' · ')+'Log '+time('log')
    stats.append(tally,el('small','harvestReturn','Respawn · '+refill))
    if(item.node==='tree'&&item.index!==20)stats.append(el('small','','Woodcutting '+woodLevel(item.id)+' · Loose logs at level 1'))
    const location=el('div','harvestOrigin'),name=el('div')
    location.append(sky)
    if(item.index!=null&&item.origin!=='Vesper'){
      const globe=el('canvas','harvestGlobe')
      globe.width=globe.height=92
      drawPlanet(globe.getContext('2d'),46,46,39,item.index<4?item.index:surveyOffset+item.index-4,0,s.seed)
      location.append(globe)
    }else{
      const icon=itemArt(item.origin==='Vesper'?'moon':'map')
      icon.className='harvestGlobe'
      location.append(icon)
    }
    name.append(el('small','','Where to find it'),el('strong','',item.origin))
    location.append(name)
    detail.replaceChildren(heading,stats,location,el('p','',item.source),
      el('small','harvestNote','Harvest one piece at a time. Purchases, crafting and sales leave this record unchanged.'))
    detail.scrollTop=0
  }
  function show(items,button){
    for(const b of filters.children)b.setAttribute('aria-pressed',String(b===button))
    list.replaceChildren()
    for(const item of items){
      const count=total(item),b=btn('',()=>inspect(item,b),'harvestEntry')
      b.dataset.found=count>0
      b.setAttribute('aria-pressed','false')
      b.setAttribute('aria-label',item.name+' · '+count+' lifetime harvests')
      b.append(itemArt(item.id),el('span','',item.name),el('small','',count.toLocaleString('en-US')))
      list.append(b)
    }
    list.scrollTop=0
    inspect(items[0],list.firstChild)
  }
  for(const [node,label,icon] of [['tree','Wood','wood'],['ore','Ore','ore']]){
    const items=catalogue.filter(item=>item.node===node).sort((a,b)=>total(b)-total(a))
    const b=btn('',()=>show(items,b))
    b.setAttribute('aria-label',label)
    b.append(itemArt(icon),el('span','',label),el('small','',discovered(items)+'/'+items.length))
    filters.append(b)
    if(node==='tree')show(items,b)
    else b.setAttribute('aria-pressed','false')
  }
  shelf.replaceChildren(filters,list)
}

function origin(g){
  if(g.heirloom)return g.source
  if(g.mythic)return 'Defeat '+g.source+' in the Twelve Thrones.'
  if(g.nightfire)return 'Night crawlers · 1 in 1,000 for a Fire of the Night weapon.'
  if(g.guild)return 'Guild quests → Workshop'
  if(g.uniform!=null)return 'Gear → Forge → Outfits'
  return 'Forge with '+materials[g.material].name+'.'
}

export function collectionPanel(game,body,{el,btn}){
  const seen=new Set(game.s.armory.collection)
  const shell=el('section','collectionBook')
  const tabs=el('nav','tabs'),shelf=el('div','collectionShelf')
  const detail=el('article','collectionDetail'),stage=el('div','collectionStage')
  const header=el('div','collectionHeading')
  detail.setAttribute('aria-live','polite')
  stage.append(shelf,detail)
  shell.append(header,tabs,stage)
  body.append(shell)
  const groups=[['Ancient',eliteHeirlooms.slice(0,4)],['Celestial',eliteHeirlooms.slice(4)],['Thrones',mythicGear],
    ['Night',[...nightWeapons,...hellWeapons]],['Found',Array.from(seen).reverse().map(gearInfo)]]
  function inspect(g,b){
    shelf.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
    b.setAttribute('aria-pressed','true')
    const heading=el('div','collectionIdentity')
    const text=el('div'),title=el('strong','',g.name)
    title.style.color=g.color||tiers[g.tier].color
    text.append(title,el('small','',g.rarity+' · '+g.type+' · '+(seen.has(g.id)?'Found':'Undiscovered')))
    heading.append(gearArt(g),text)
    detail.replaceChildren(heading,el('div','collectionStats',bonuses(g.bonus)),
      el('div','','Courier '+g.level+(g.skill?' · '+g.skill+' '+g.need:'')))
    if(g.passive||g.lore)detail.append(el('p','',g.passive||g.lore))
    detail.append(el('p','',origin(g)))
    if(g.heirloom){
      if(!g.infernal)detail.append(el('small','','Each design has equal odds. Look for elite enemies with a glowing mark in the wilderness.'))
      detail.append(el('small','','A ground drop is recorded when you take it. Selling, banking or salvaging your last copy keeps the discovery.'))
    }
    detail.scrollTop=0
  }
  function choose(tab,offset=0){
    for(const [i,b] of [...tabs.children].entries()){
      b.classList.toggle('current',tab===i)
      b.setAttribute('aria-pressed',String(tab===i))
    }
    const harvesting=tab===groups.length
    stage.classList.toggle('harvesting',harvesting)
    if(harvesting)return harvestShelf(game.s,header,shelf,detail,el,btn)
    header.replaceChildren(el('strong','','Gear collection'),el('span','',seen.size+' / '+gearCount+' found'))
    const [,items]=groups[tab]
    shelf.replaceChildren()
    shelf.scrollTop=0
    if(!items.length){
      detail.replaceChildren(el('p','','Pick up or craft equipment to record it here. The collection keeps entries after you trade, drop or salvage the item.'))
      return
    }
    const grid=el('div','collectionGrid')
    const count=items.filter(g=>seen.has(g.id)).length
    const page=32
    if(items.length>page){
      const nav=el('div','actions')
      const prev=btn('‹',()=>choose(tab,offset-page),'action'),next=btn('›',()=>choose(tab,offset+page),'action')
      prev.disabled=!offset;next.disabled=offset+page>=items.length
      prev.setAttribute('aria-label','Previous designs');next.setAttribute('aria-label','Next designs')
      nav.append(prev,el('span','',offset+1+'–'+Math.min(offset+page,items.length)+' / '+items.length),next)
      shelf.append(nav)
    }else shelf.append(el('small','',count+' / '+items.length+' discovered'))
    shelf.append(grid)
    if(tab<2){
      const guide=el('div','eliteGuide')
      guide.append(el('strong','','Elite hunting guide'))
      for(const e of eliteKinds){
        const line=el('p',''),type=el('span','',e.name+' · ')
        type.style.color=e.color
        line.append(type,e.trait)
        guide.append(line)
      }
      shelf.append(guide)
    }
    for(const g of items.slice(offset,offset+page)){
      const b=btn('',()=>inspect(g,b),'collectionTile')
      b.title=g.name
      b.setAttribute('aria-label',g.name)
      b.setAttribute('aria-pressed','false')
      b.dataset.found=seen.has(g.id)
      b.append(gearArt(g),el('span','',seen.has(g.id)?'✓':'?'))
      grid.append(b)
    }
    inspect(items[offset],grid.firstChild)
  }
  groups.forEach(([name],i)=>tabs.append(btn(name,()=>choose(i))))
  tabs.append(btn('Harvests',()=>choose(groups.length)))
  choose(0)
}

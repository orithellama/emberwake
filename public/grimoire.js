import {icon} from './art/icons.js'
import {activeTool,artLevel,disciplines,equipArt,selected,tempo} from './disciplines.js'
import {label,progress} from './professions.js'

const chapters={
  staff:['Magic','magic','Land spell hits to train Magic.'],
  sword:['Melee','swordsmanship','Land blade hits to train Swordsmanship.'],
  bow:['Ranging','archery','Bows and guns both train Archery.'],
  gun:['Shooting','archery','Bows and guns both train Archery.']
}
const make=(tag,cls,text='')=>{
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}
const seconds=n=>Number(n.toFixed(2))+' s'

function mastery(s,skill){
  const {level,fraction,toNext}=progress(s,skill)
  const block=make('div','artMastery')
  const heading=make('div','masteryLabel',label(skill)+' · Lv. '+level)
  heading.append(make('span','',toNext?toNext+' XP to Lv. '+(level+1):'Mastered'))
  const meter=make('div','meter'),fill=make('i','')
  meter.setAttribute('role','progressbar')
  meter.setAttribute('aria-label',label(skill))
  meter.setAttribute('aria-valuenow',Math.floor(100*fraction))
  fill.style.width=100*fraction+'%'
  meter.append(fill)
  block.append(heading,meter)
  return block
}

function stats(game,tool,entry){
  const {delay,speed}=tempo(game.s,entry)
  const damage=game.damageFor(tool,entry),magic=tool==='staff'
  const sheet=make('dl','artStats')
  for(const [name,value] of [
    ['Damage',damage],['Reach',entry.range+' px'],[magic?'Mana':'Stamina',entry.cost],
    ['Interval',seconds(delay)],['Velocity',speed?Math.round(speed)+' px/s':'Contact'],['Gravity',game.gravity+' g']
  ]){
    const pair=make('div','')
    pair.append(make('dt','',name),make('dd','',value))
    sheet.append(pair)
  }
  const special=make('div','artSpecial')
  const heading=make('div','artSpecialName',entry.special)
  heading.title='Special attack · F'
  heading.prepend(icon('star'),make('kbd','','F'))
  heading.append(make('span','',magic?'24 mana':'20 stamina'))
  const hit=Math.round(damage*entry.mult),cooldown=game.s.upgrades.core>=3?2.5:5
  special.append(heading,make('div','',entry.effect),make('div','artNumbers',
    hit+' damage · '+entry.radius+' px · '+entry.limit+(entry.limit===1?' target':' targets')+' · '+seconds(cooldown)))
  return [sheet,special]
}

export function grimoire(game,body,{btn,close,openPanel}){
  const s=game.s,header=body.previousElementSibling
  header.querySelector('h2').prepend(icon('grimoire'))
  const equipped=activeTool(s),held=s.slot===0||s.slot===6
  const badge=make('div','heldArt')
  if(held){
    const current=selected(s,equipped)
    badge.append(icon(current.icon),current.name)
    header.insertBefore(badge,header.lastChild)
  }
  const tabs=make('nav','chapters'),pages=make('div','spellbook')
  tabs.setAttribute('aria-label','Combat styles')
  const index=make('section','artIndex'),page=make('section','artPage')
  page.setAttribute('aria-live','polite')
  pages.append(index,page)
  body.append(tabs,pages)
  const buttons=new Map()
  for(const [tool,[title]] of Object.entries(chapters)){
    const tab=btn(title,()=>chapter(tool),'chapter')
    tab.prepend(icon(tool))
    buttons.set(tool,tab)
    tabs.append(tab)
  }

  function chapter(tool){
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===tool))
    const [,skill,tip]=chapters[tool],magic=tool==='staff'
    const level=artLevel(s,tool),current=selected(s,tool)
    const needBow=tool==='bow'&&!s.gear.bow
    const list=make('div',magic?'artGrid':'artList')
    index.replaceChildren(mastery(s,skill),list,make('div','artTip',
      needBow?'Craft a Comet bow to unlock this chapter.':tip))
    const entries=disciplines[tool]
    for(const entry of entries){
      const b=btn('',()=>inspect(entry),'artChoice')
      const locked=level<entry.level
      b.title=entry.name+' · Lv. '+entry.level
      b.setAttribute('aria-label',entry.name)
      b.setAttribute('aria-description',(locked?'Unlocks at ':'')+label(skill)+' level '+entry.level)
      b.classList.toggle('locked',locked)
      b.classList.toggle('held',held&&equipped===tool&&current.id===entry.id)
      b.append(icon(entry.icon))
      if(magic)b.append(make('span','spellName',entry.name))
      else{
        const line=make('span','artTitle',entry.name)
        line.append(make('span','',entry.special))
        b.append(line)
      }
      b.append(make('span','artLevel','Lv. '+entry.level))
      list.append(b)
    }
    if(magic){
      const known=entries.filter(a=>a.level<=level).length
      const count=make('div','knownSpells',known+' / '+entries.length)
      count.prepend(icon('grimoire'))
      count.title=known+' spells unlocked'
      list.append(count)
    }

    // Locked entries still open for inspection. Leave the actual selection
    // untouched until the player explicitly equips a technique.
    function inspect(entry){
      entries.forEach((art,i)=>list.children[i].setAttribute('aria-pressed',String(art.id===entry.id)))
      const detail=make('div','artDescription')
      const heading=make('div','artHeading')
      const image=make('div','artSeal')
      image.append(icon(entry.icon))
      const info=make('div','')
      info.append(make('h3','',entry.name),make('div','',entry.detail))
      heading.append(image,info)
      detail.append(heading,...stats(game,tool,entry))

      const locked=level<entry.level,ready=held&&equipped===tool&&current.id===entry.id
      let action
      if(needBow)action=btn('Craft Comet bow',()=>openPanel('craft'),'action primary')
      else if(locked){
        action=btn('Requires '+label(skill)+' Lv. '+entry.level,()=>{},'action')
        action.disabled=true
      }else if(ready)action=btn('Equipped · Return',close,'action primary')
      else action=btn('Equip '+entry.name,()=>{
        if(!equipArt(s,tool,entry.id))return
        game.emit('save')
        game.emit('toast',entry.name+' · '+entry.special)
        close()
      },'action primary')
      page.replaceChildren(detail,action)
    }
    inspect(current)
  }
  chapter('staff')
}

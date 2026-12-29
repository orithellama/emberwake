import {shortcutKey} from './hotbar.js'
import {counterStyle,counterTraits} from './counterplay.js'
import {icon} from './art/icons.js'
import {activeTool,artLevel,disciplines,equipArt,selected,tempo,bindMove,movementSkills,specialMove,preparedSpell,schools,learned,hasRangedWeapon} from './disciplines.js'
import {equippedWeapon,weaponStyle} from './gear.js'
import {gearArt} from './art/gear.js'
import {equipment} from './equipment.js'
import {label,progress} from './professions.js'

const chapters={
  staff:['Magic','magic','Wands cast faster. Staves hit harder. Both train Magic.'],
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
    ['Damage',damage],['Reach',entry.range+' px'],[magic?'Mana cost':'Stamina',entry.cost],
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
  const badge=make('div','heldArt')
  header.insertBefore(badge,header.lastChild)
  const tabs=make('nav','chapters'),pages=make('div','spellbook')
  tabs.setAttribute('aria-label','Combat styles')
  const index=make('section','artIndex'),page=make('section','artPage')
  page.setAttribute('aria-live','polite')
  pages.append(index,page)
  body.append(tabs,pages)
  const buttons=new Map()
  const setup=btn('Setup',()=>loadout(),'chapter')
  setup.prepend(icon('shield'))
  buttons.set('setup',setup)
  tabs.append(setup)
  for(const [tool,[title]] of Object.entries(chapters)){
    const tab=btn(title,()=>chapter(tool),'chapter')
    tab.prepend(icon(tool))
    buttons.set(tool,tab)
    tabs.append(tab)
  }

  function loadout(slot='weapon'){
    for(const [key,b] of buttons)b.setAttribute('aria-pressed',String(key==='setup'))
    const tool=weaponStyle(s),primary=selected(s,tool)
    const focus=s.armory.equipped.wand!=null?'Wand':'Staff'
    const spell=preparedSpell(s),special=specialMove(s),skill=movementSkills[s.fighting.skill]
    const worn=Object.values(s.armory.equipped)
    const field=make('div','kitSlots')
    const title=make('h3','')
    const options=make('div','kitOptions')
    const update=()=>{
      game.emit('save')
      const offset=options.scrollTop
      loadout(slot)
      page.querySelector('.kitOptions').scrollTop=offset
    }
    function updateBadge(){
      const current=selected(s,weaponStyle(s))
      const hand=equippedWeapon(s)
      badge.replaceChildren(hand?gearArt(hand):icon(current.icon),hand?hand.name+' · '+current.name:current.name)
    }
    updateBadge()
    if(slot==='gear'){
      index.replaceChildren()
      page.replaceChildren()
      equipment(game,index,page,{btn,openPanel,back:()=>loadout(),refresh:updateBadge,magic:()=>chapter('staff')})
      return
    }
    for(const [key,name,value,img,hot] of [
      ['weapon','Weapon',tool==='staff'?focus+' · '+primary.name:primary.name,tool==='staff'?focus.toLowerCase():primary.icon,'Space'],
      ['gear','Equipment',worn.length+' equipped','shield','G'],
      ['spell','Quick spell',spell?.name||'Unassigned',spell?.icon||'staff',shortcutKey(s,'spell')||'–'],
      ['special','Special',special.art.special,'star','F'],
      ['skill','Movement',skill.name,s.fighting.skill,'T']
    ]){
      const tab=btn('',()=>loadout(key),'kitSlot')
      tab.setAttribute('aria-pressed',String(slot===key))
      tab.setAttribute('aria-label',name)
      const desc=make('span','',name)
      desc.append(make('strong','',value))
      tab.append(icon(img),desc,make('kbd','',hot))
      field.append(tab)
      if(slot===key)title.textContent=name
    }
    index.replaceChildren(field)
    page.replaceChildren(title,options)
    function option(image,name,detail,active,fn){
      const b=btn('',fn,'kitOption')
      const line=make('div','',name)
      b.setAttribute('aria-pressed',String(active))
      b.setAttribute('aria-label',name)
      line.append(make('span','',detail))
      b.append(typeof image==='string'?icon(image):image,line)
      options.append(b)
    }
    if(slot==='skill'){
      for(const [id,m] of Object.entries(movementSkills)){
        option(id,m.name,m.detail,s.fighting.skill===id,()=>{bindMove(s,slot,id);update()})
      }
      return
    }
    if(slot==='special'){
      const style=counterStyle(s)
      options.append(make('p','desc','Roll inside a boss warning as the bar turns mint. Your special resets. Cast once within 3 seconds for +40% damage. '+
        (style?counterTraits[style]:'Wear two armor pieces of one role to add a bonus.')))
    }
    if(slot==='special')option('star','Follow weapon','Use the special of your current weapon.',!s.fighting.special,()=>{
      bindMove(s,slot,'');update()
    })
    if(slot==='spell'){
      if(!shortcutKey(s,'spell'))option('editBar','Edit hotbar','Assign Quick spell to a number key.',false,()=>openPanel('hotbar'))
      option('grimoire','Clear slot','Remove your prepared spell.',!spell,()=>{
        bindMove(s,slot,'');update()
      })
    }
    for(const [style,entries] of Object.entries(disciplines)){
      if(style==='bow'&&!hasRangedWeapon(s)||slot==='spell'&&style!=='staff')continue
      if(style==='staff'&&slot==='weapon'){
        const hand=equippedWeapon(s,'staff')
        option(hand?gearArt(hand):focus.toLowerCase(),focus,(hand?.name||focus+' spell')+' · '+selected(s,'staff').name,tool==='staff'&&s.slot===0,()=>{
          equipArt(s,'staff',selected(s,'staff').id);update()
        })
        continue
      }
      for(const e of entries){
        if(!learned(s,style,e))continue
        const magic=style==='staff', ult=slot==='special'
        const info=ult?e.effect+(magic?' 24 mana':' 20 stamina'):
          game.damageFor(style,e)+' damage · '+e.cost+(magic?' mana':' stamina')+' · '+seconds(tempo(s,e).delay)
        const hand=slot==='weapon'&&equippedWeapon(s,style)
        option(e.icon,ult?e.special:e.name,(hand?hand.name+' · ':'')+info,slot==='weapon'?primary===e&&(s.slot===6||s.slot===0):s.fighting[slot]===e.id,()=>{
          if(slot==='weapon')equipArt(s,style,e.id)
          else bindMove(s,slot,e.id)
          update()
        })
      }
    }
    if(slot==='weapon'){
      const controls=make('div','bookActions')
      controls.append(btn(focus+' spell',()=>chapter('staff'),'action primary'),btn('Tools & upgrades',()=>openPanel('loadout'),'action'))
      page.append(controls)
    }
  }

  function chapter(tool){
    const equipped=activeTool(s),held=s.slot===0||s.slot===6
    for(const [id,b] of buttons)b.setAttribute('aria-pressed',String(id===tool))
    const [,skill,tip]=chapters[tool],magic=tool==='staff'
    const level=artLevel(s,tool),current=selected(s,tool)
    const needBow=tool==='bow'&&!hasRangedWeapon(s)
    const list=make('div',magic?'artGrid':'artList')
    index.replaceChildren(mastery(s,skill),list,make('div','artTip',
      needBow?'Craft a Comet bow or equip a crossbow to unlock ranging.':tip))
    const families=make('div','schools')
    const known=disciplines.staff.filter(e=>e.level<=level).length
    let entries=disciplines[tool]
    if(magic){
      list.classList.add('ranks')
      index.insertBefore(families,list)
      for(const key of schools){
        const name=key[0].toUpperCase()+key.slice(1)
        const b=btn(name,()=>showSchool(key),'school')
        b.setAttribute('aria-label',name+' school')
        b.dataset.school=key
        if(key==='lightning')b.replaceChildren(make('span','wideTab',name),make('span','shortTab','Bolt'))
        b.prepend(icon('spell-'+key+'-1'))
        families.append(b)
      }
      index.lastChild.textContent=known+' / '+entries.length+' spells known · Land hits to train Magic.'
      showSchool(current.school)
    }else{
      entries.forEach(addChoice)
      inspect(current)
    }

    function showSchool(key){
      entries=disciplines.staff.filter(e=>e.school===key)
      for(const b of families.children)b.setAttribute('aria-pressed',String(b.dataset.school===key))
      list.replaceChildren()
      entries.forEach(addChoice)
      inspect(entries.includes(current)?current:entries.findLast(e=>e.level<=level)||entries[0])
    }
    function addChoice(entry){
      const b=btn('',()=>inspect(entry),'artChoice')
      const locked=!learned(s,tool,entry)
      b.title=entry.name+' · Lv. '+entry.level
      b.setAttribute('aria-label',entry.name)
      b.setAttribute('aria-description',(locked?'Unlocks at ':'')+label(skill)+' level '+entry.level)
      b.classList.toggle('locked',locked)
      b.classList.toggle('held',held&&equipped===tool&&current.id===entry.id)
      b.append(icon(entry.icon))
      if(magic)b.append(make('span','spellName',entry.name),make('span','spellRank',entry.rank))
      else{
        const line=make('span','artTitle',entry.name)
        line.append(make('span','',entry.special))
        b.append(line)
      }
      b.append(make('span','artLevel',!locked&&level<entry.level?'Gear':'Lv. '+entry.level))
      list.append(b)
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
      if(magic)info.append(make('div','rankLabel',entry.school.toUpperCase()+' · Rank '+entry.rank+' / 6 · '+Math.floor(s.adventure.mana)+' / '+game.maxMana+' MP'))
      info.append(make('h3','',entry.name),make('div','',entry.detail))
      heading.append(image,info)
      detail.append(heading,...stats(game,tool,entry))

      const locked=!learned(s,tool,entry),ready=held&&equipped===tool&&current.id===entry.id
      let action
      if(needBow||tool==='bow'&&!s.gear.bow&&entry.id!=='crossbow')action=btn('Craft Comet bow',()=>openPanel('craft'),'action primary')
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
      if(magic&&!locked){
        const row=make('div','bookActions')
        const quick=preparedSpell(s)===entry
        const key=shortcutKey(s,'spell')
        const bind=btn(quick?'Clear quick spell':key?'Quick spell · '+key:'Prepare quick spell',()=>{
          if(bindMove(s,'spell',quick?'':entry.id)){
            game.emit('save')
            inspect(entry)
          }
        },'action')
        const wand=s.armory.equipped.wand!=null
        if(!ready)action.textContent=wand?'Set wand spell':'Set staff spell'
        else action.textContent=(wand?'Wand':'Staff')+' ready · Return'
        row.append(action,bind)
        page.replaceChildren(detail,row)
      }else page.replaceChildren(detail,action)
    }
  }
  loadout()
}

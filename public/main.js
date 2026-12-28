import {available as countSupplies} from './harvests.js'
import {onFrontier,enterPlanet,returnToOrbit,biomes} from './frontier.js'
import {surveyPanel} from './survey-panel.js'
import {dive} from './ocean.js'
import {starwirePanel} from './starwire-panel.js'
import {villagePanel} from './village-panel.js'
import {realmPanel} from './realm-panel.js'
import {milestones} from './milestones.js'
import {menuIndex,shortcuts,attachRail} from './navigation.js'
import {counter,face} from './counter.js'
import {grimoire} from './grimoire.js'
import {activeTool,selected,specialMove,preparedSpell,movementSkills,hasRangedWeapon} from './disciplines.js'
import {packPanel,bankPanel,describe as stackDetails} from './pack-panel.js'
import {settlePack} from './pack.js'
import {adventurePanel,guard,sneak} from './adventure.js'
import * as mates from './companions.js'
import {startBuild,endBuild,drawBuild} from './build-editor.js'
import {exploreSpace,outerSystem} from './space.js'
import {surfaceFlight} from './hover.js'
import {launchIssue,ready,besideShip,reachable} from './airfield.js'
import {pointTo,follow,cancelPath} from './path.js'
import {mobileTitle,handheld,installed,prepareApp,homePanel,deferClaim} from './app.js'
import {phonePanel,receiveCopy,takeLink} from './mobile.js'
import {nightState,nightRules} from './night.js'
import {friends} from './friends.js'
import {moneyPanel} from './currency.js'
import {estatePanel,resetTownTab} from './homestead.js'
import {upgradePanel} from './upgrades.js'
import {guildPanel} from './guild-panel.js'
import {delvePanel,activityBar} from './delve-panel.js'
import {runOf,floorStats,wardHint} from './delves.js'
import {trialsPanel} from './trials-panel.js'
import {questLog} from './quest-log.js'
import {campaign,acts,currentChapter,driveLock} from './kingdoms.js'
import {Game,newGame,expandWorld,recipes,nextXP,weapons} from './game.js'
import {skillPanel} from './skill-panel.js'
import {craftPanel,displayCase,panelEmblems} from './panels.js'
import {areaName,distance} from './world.js'
import {card,gearInfo,materials,equippedWeapon,weaponStyle,weaponStyles} from './gear.js'
import {gearArt} from './art/gear.js'
import {heroPose} from './art/motion.js'
import {courierPortrait} from './art/courier.js'
import {mapPanel,galaxyPanel,updateMini,mapFocus} from './maps.js'
import {View} from './view.js'
import {actor} from './art/actors.js'
import {vista} from './art/vista.js'
import {icon} from './art/icons.js'
import {unlock,mix,play,step,ambience} from './sound.js'
import {firePower,weather,nearbyWater} from './climate.js'
import {fishPanel} from './fishing.js'
import {hangar,flight,shipNames,vessel} from './flight.js'
import {logo} from './art/logo.js'

import {compareGear} from './gear-comparison.js'
import './dropdowns.js'

const $=q=>document.querySelector(q)
const el=(tag,cls='',content='')=>{
  const n=document.createElement(tag);n.className=cls;n.textContent=content;return n
}
const btn=(label,fn,cls='action')=>{
  const b=el('button',cls,label)
  b.onclick=()=>{play('ui');fn()}
  return b
}
const describe=(b,text)=>{b.title=text;b.setAttribute('aria-label',text);return b}
const keys=new Set()
let axis=[0,0],stickId,attacking=false,timer,arrivalTimer,panelName='',game,view
const modal=$('#modal'),panel=$('#panel'),landing=$('#landing')
let hasSave=false,inFlight=false,cutting=null
const soloKey='emberwake:slot:1'
let key=soloKey
const party=friends({current:()=>game,show:()=>openPanel('friends'),toast,
  onJoin(seed,id){
    close()
    key='emberwake:co-op:'+seed+':'+id
    const saved=initial()
    replaceGame((saved.campaign?.seed??saved.seed)===seed?saved:newGame(seed))
    toast('Connected · Press P for friends')
  },
  onLeave(){
    close()
    key=soloKey;hasSave=false
    game=new Game(initial(),event);buildBar();showTitle()
  }
})
function wiki(){
  const link=el('a','action','Wiki ↗')
  link.href='./wiki.html';link.rel='noopener'
  link.target='_blank'
  return link
}
const randomWorld=()=>newGame(crypto.getRandomValues(new Uint32Array(1))[0])
function prepareWorld(s){
  if(s.continent)return s
  try{
    if(!localStorage.getItem('emberwake:backup:islands'))localStorage.setItem('emberwake:backup:islands',JSON.stringify(s))
  }catch{toast('Storage full. Export your voyage from Settings.')}
  return expandWorld(s)
}
function initial(){
  try{
    const s=JSON.parse(localStorage.getItem(key))
    if(s){validate(s);hasSave=true;return prepareWorld(s)}
  }catch{}
  return randomWorld()
}
function save(){
  if(!landing.hidden)return false
  if(settlePack(game.s,game))toast('Extra loot on the ground')
  // Equipment changes both the portrait and mana while menus pause the HUD.
  updatePlayer(game.s)
  try{localStorage.setItem(key,JSON.stringify(game.s));hasSave=true;return true}
  catch{toast('Storage unavailable. Export your save from Settings.')}
}
function toast(msg){
  // Swapping equipment already updates the selected socket and bonus list.
  if(!modal.hidden&&panel.querySelector('.wearBoard')&&/^(Equipped|Removed) · /.test(msg))return
  clearTimeout(timer);$('#toast').textContent=msg
  timer=setTimeout(()=>$('#toast').textContent='',2500)
}
function release(){
  if(game)cancelPath(game)
  cutting=null
  keys.clear();attacking=false;axis=[0,0];stickId=null
  $('#joystick span').style.transform=''
}
function close(){
  clearMenus()
  release();modal.hidden=true;panelName='';panel.replaceChildren();save()
}
function event(type,value){
  if(type==='freeze')release()
  if(type==='panel')openPanel(value)
  if(type==='dialog')dialog(value)
  if(type==='sound')play(value)
  if(type==='step')step(value.surface,value.foot,value.speed,value.water,value)
  if(type==='toast')toast(value)
  if(type==='save')save()
  if(type==='arrive'){
    clearTimeout(arrivalTimer)
    $('#arrival').textContent=game.zone.shop||game.zone.cabin||runOf(game.s)?.bossOnly?'':value
    arrivalTimer=setTimeout(()=>$('#arrival').textContent='',1450)
  }
  if(type==='dive'){
    close();release();inFlight=true
    dive(game,value,()=>{inFlight=false;release();save();hud();view.render(game)})
  }
  if(type==='mapFocus')mapFocus(game,shell('Star chart','map'),close,...value)
  if(type==='launch')launch(value)
  if(type==='plot'&&typeof value==='string'&&/^(planet|realm)\d+$/.test(value))launch(value)
  if(type==='warp'){
    release();inFlight=true
    flight(game,()=>orbit(true))
  }
}
function setupHUD(){
  for(const n of document.querySelectorAll('[data-icon]'))n.replaceChildren(icon(n.dataset.icon))
  for(const n of document.querySelectorAll('button[data-panel]'))n.onclick=()=>openPanel(n.dataset.panel)
  $('#guard').append(el('small','','R'))
  const nav=$('#nav')
  for(const [name,img,label,k] of [['menus','menus','Menus','N'],['inventory','bag','Backpack','B'],['grimoire','grimoire','Fighting book','Y'],['journal','book','Journal','J'],['map','map','World map','M'],['settings','gear','Settings','Esc']]){
    const b=describe(btn('',()=>openPanel(name),'menu'),label+' ('+k+')')
    if(name==='grimoire')b.id='magicBook'
    b.append(icon(img),el('small','',k));nav.append(b)
  }
  buildBar()
}
function updatePortrait(s){
  const avatar=$('#avatar'),pose=heroPose(s),key=s.gear.blade+'/'+pose
  if(avatar.dataset.look===key)return
  avatar.dataset.look=key
  avatar.replaceChildren(courierPortrait(s,pose))
}
const slots=['sword','axe','pick','potion','shroom','fire','bow']
const slotNames=['Sword','Wood axe','Pickaxe','Drink tonic','Eat shroom','Light campfire · 2 wood','Comet bow']
function buildBar(){
  const s=game.s
  $('#hotbar').replaceChildren()
  slots.slice(0,hasRangedWeapon(s)?7:6).forEach((name,i)=>{
    const tool=i===6?'bow':i===0?s.style:null
    const art=tool&&selected(s,tool),hand=tool&&equippedWeapon(s,tool)
    const title=(hand?hand.name+' · ':'')+(art?.name||slotNames[i])
    const b=describe(btn('',()=>{game.hot(i);save();hud()},'slot'),title+' ('+(i+1)+')')
    b.dataset.gear=hand?.id??''
    b.append(hand?gearArt(hand):icon(art?.icon||name))
    if(hand&&tool==='staff'){
      const spell=icon(art.icon)
      spell.classList.add('boundSpell')
      b.append(spell)
    }
    b.append(el('small','',i+1),el('strong'))
    $('#hotbar').append(b)
  })
  const spell=preparedSpell(s)
  if(spell){
    const cast=describe(btn('',()=>{cancelPath(game);game.cast()},'slot quickCast'),'Cast '+spell.name+' (8)')
    cast.append(icon(spell.icon),el('small','','8'),el('strong'))
    $('#hotbar').append(cast)
  }
}
function label(id,text){
  const a=$(id)
  if(a.textContent!==String(text))a.textContent=text
}
function updatePlayer(s){
  updatePortrait(s)
  $('#stamina i').style.width=s.adventure.stamina+'%'
  const capacity=game.maxMana,mana=Math.floor(s.adventure.mana)
  $('#mana i').style.width=(s.adventure.mana/capacity*100)+'%'
  label('#mana b',mana+' / '+capacity+' MP')
  label('#level','Lv. '+s.level);label('#coin',s.bag.coin);label('#crystal',s.bag.crystal)
  $('#xp i').style.width=(s.xp/nextXP(s)*100)+'%'
  const max=game.max,hp=Math.max(0,Math.min(s.hp,max))
  const health=$('#health')
  if(health.dataset.hp!==hp+'/'+max){
    health.dataset.hp=hp+'/'+max
    health.firstElementChild.style.width=(hp/max*100)+'%'
    health.classList.toggle('critical',hp<=max*.25)
    label('#health b',Math.ceil(hp)+' / '+max+' HP')
  }
  const vitals='Character and skills · '+Math.ceil(hp)+' / '+max+' HP  ·  '+mana+' / '+capacity+' mana  ·  '+Math.floor(s.adventure.stamina)+' stamina  ·  '+s.xp+' / '+nextXP(s)+' XP'
  const player=$('#player')
  if(player.title!==vitals)describe(player,vitals)
}
function hud(){
  const s=game.s
  updatePlayer(s)
  $('#guard').classList.toggle('guarding',game.guardUntil>game.time)
  const boss=game.zone.objects.find(o=>!o.gone&&(o.native?.lair||o.champion||o.boss&&game.p.dungeon))
  label('#location',boss?.profile?.arena||areaName(game.zone))
  $('#hud').classList.toggle('indoors',!!game.zone.shop||!!game.zone.cabin)
  const hour=Math.floor(s.minutes/60)%24,minute=Math.floor(s.minutes%60)
  label('#time','Day '+(Math.floor(s.minutes/1440)+1)+'  ·  '+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+'  ·  '+game.gravity+' g')
  const night=nightState(game)
  const buff=onFrontier(s)&&biomes[s.frontier].theme==='Gas'&&!s.inside?'Gas mask · Sealed':game.blessing?game.blessing.name+' · '+Math.ceil(game.blessing.until-s.minutes)+'m':''
  const warning=night.safe?(night.hunt&&night.fire===1?'Firelight':''):
    game.exposed>=nightRules.grace?'Night hunt · Seek fire':'Demons in '+Math.ceil(nightRules.grace-(game.exposed||0))+'s · Fire costs 2 wood'
  const barrier=game.blockedUntil>game.time?(game.barrier==='cliff'?'Cliff · Find steps or go around':'Deep water · Find a bridge'):''
  const alarm=game.zone.alarm
  const fighting=alarm&&game.zone.objects.filter(o=>o.raid&&!o.gone).length
  label('#buff',fighting?(alarm==='defend'?'Raiders':'Town guard')+' · '+fighting+' left':warning||barrier||buff||(s.adventure.stealth?'Sneaking':game.zone.veteran?'Veteran '+game.zone.veteran+' · Hunting grounds':''))
  $('#buff').classList.toggle('danger',!!alarm||!night.safe)
  const sun=$('#clock i'),kind=hour>=6&&hour<19?'sun':'moon'
  if(sun.dataset.icon!==kind){sun.dataset.icon=kind;sun.replaceChildren(icon(kind))}
  const pinned=s.pin?.r===s.r&&!s.inside&&(!game.isPinnedHere()||s.pin.dispatch)
  const run=runOf(s)
  const targetPanel=run?'dungeons':'journal'
  if($('#quest').dataset.panel!==targetPanel)$('#quest').dataset.panel=targetPanel
  if(run){
    const {left,total}=floorStats(game.zone,run.bossOnly&&(!game.zone.depth||game.zone.depth===5))
    label('#quest b','Dungeons · '+(game.zone.depth?'B'+game.zone.depth+'/5':'Vault'))
    label('#objective',run.scroll?'100% · Use scroll':run.paper?'100% · Find scroll':run.done?'100% · Rematch':(total-left)+'/'+total+' defeated · Dungeons')
  }else{
  label('#quest b',pinned?s.pin.title||(s.pin.dispatch?'World event':'Following pin'):acts[currentChapter(s)?.act]?.[0]||'The Last Bell')
  label('#objective',pinned&&s.pin.dispatch&&game.isPinnedHere()?'Find the mint diamond':pinned?'Pin  ·  '+s.pin.i+', '+(-s.pin.j):game.goal()[0])
  }
  $('#bossBar').hidden=!boss
  if(boss){
    const title=boss.profile?.name||(boss.native?.lair?boss.native.name:boss.incident?'Orchard Reaver':game.w.boss)
    label('#bossBar span',(wardHint(game,boss)||title)+'  ·  '+boss.hp+' / '+boss.max)
    $('#bossBar i').style.width=100*boss.hp/boss.max+'%'
  }
  $('#region').title=game.ground+'  ·  '+weather(s)
  if($('#hotbar').children.length!==(hasRangedWeapon(s)?7:6)+(s.fighting.spell?1:0))buildBar()
  Array.from($('#hotbar').children).forEach((b,i)=>{
    b.classList.toggle('active',i===s.slot)
    const n=i===3?s.bag.potion:i===4?countSupplies(s,'shroom'):i===5?Math.floor(countSupplies(s,'wood')/2):''
    if(b.lastChild.textContent!==String(n))b.lastChild.textContent=n
  })
  const prompt=$('#prompt'),act=game.action
  if(prompt.dataset.act!==act){
    prompt.dataset.act=act;prompt.replaceChildren()
    if(act)prompt.append(el('kbd','','E'),document.createTextNode(act))
  }
  $('#dodge').style.opacity=game.dashCD?'.5':'1'
  const tool=weaponStyle(s),art=selected(s,tool)
  const kit=[specialMove(s).art.relic,art.id,s.arts[s.style],selected(s,'bow').id,s.fighting.spell,s.fighting.special,s.fighting.skill,
    equippedWeapon(s,s.style)?.id,equippedWeapon(s,'bow')?.id].join('/')
  if($('#switch').dataset.style!==kit){
    $('#switch').dataset.style=kit
    const special=specialMove(s),skill=movementSkills[s.fighting.skill]
    $('#special').title='F · '+special.art.special
    $('#blink').title='T · '+skill.name
    $('#blink').setAttribute('aria-label','Movement · '+skill.name)
    const hand=equippedWeapon(s),name=(hand?hand.name+' · ':'')+art.name
    $('#switch').dataset.gear=hand?.id??''
    $('#switch').title='Q · Change weapon · '+name
    $('#switch').setAttribute('aria-label','Change weapon · '+name)
    $('#attack').title=name
    for(const [id,img] of [['switch',art.icon],['special',s.fighting.special?special.art.icon:({sword:'star',gun:'fire',staff:'moon',bow:'spark'})[tool]],['blink',s.fighting.skill],['attack',art.icon]]){
      const b=$('#'+id)
      b.querySelector('canvas')?.remove()
      b.prepend(id==='switch'&&hand?gearArt(hand):icon(img))
    }
    buildBar()
  }
  for(const [id,cd] of [['special',game.specialCD],['blink',game.blinkCD]]){
    const b=$('#'+id)
    b.disabled=cd>0
    b.dataset.timer=cd>0?Math.ceil(cd):''
  }
  if(landing.hidden)updateMini(game)
}
function shell(title,id){
  clearMenus()
  clearTimeout(timer);$('#toast').textContent=''
  if(game.building)endBuild()
  release();modal.hidden=false;panelName=id
  modal.dataset.panel=id
  const h=el('header'),body=el('section','body')
  const heading=el('h2','',title);heading.id='heading'
  panel.classList.toggle('gamePanel',!!panelEmblems[id])
  if(panelEmblems[id])heading.prepend(icon(panelEmblems[id]))
  h.append(heading,describe(btn('×',close,'close'),'Close'))
  panel.replaceChildren(h,body)
  if(document.activeElement?.matches(':focus-visible'))h.lastChild.focus({preventScroll:true})
  return body
}
function encounter({title,body,buttons,speaker,scene}){
  const n=shell(title,'encounter')
  const image=el('div','encounterPicture'),copy=el('div','encounterCopy')
  const text=el('div','encounterText'),actions=el('div','encounterActions')
  const art=vista(scene.kind,game.s.r,nightState(game).hunt)
  image.append(art)
  const caption=el('div','encounterLabel',scene.label)
  if(scene.phase)caption.append(el('span','',scene.phase))
  image.append(caption)
  if(speaker){
    const host=el('div','encounterHost',speaker.name)
    host.prepend(face(speaker));text.append(host)
    view.render(game,true)
  }
  text.tabIndex=0
  text.setAttribute('aria-live','polite')
  const [line,...extra]=body.split('\n\n')
  text.append(el('p','',line))
  for(const detail of extra){
    const note=el('div','encounterNote',detail)
    note.prepend(icon(scene.phase==='Complete'?'star':scene.phase==='Try again'?'book':'relic'))
    text.append(note)
  }
  copy.append(text)
  n.append(image,copy)
  for(const [name,fn] of buttons||[['Continue',()=>{}]]){
    const i=actions.childElementCount
    const primary=!i&&!['Puzzle','Try again','Seal puzzle'].includes(scene.phase)
    const b=btn(name,()=>{if(b.isConnected){close();fn()}},'action'+(primary?' primary':''))
    if(i<9){
      b.setAttribute('aria-label',name)
      b.dataset.key=i+1
      b.setAttribute('aria-keyshortcuts',b.dataset.key)
    }
    if(['Fieldbook','Take a look','Cook a meal','Reel in'].includes(name))
      b.prepend(icon(({'Fieldbook':'book','Take a look':'compass','Cook a meal':'fire','Reel in':'fish'})[name]))
    actions.append(b)
  }
  panel.append(actions)
}
function dialog({title,body,buttons,treasure,speaker,shop,scene}){
  if(shop)return counter(game,shell(shop.place,'trade'),{btn,openPanel,close},{shop,speaker,buttons})
  if(scene)return encounter({title,body,buttons,speaker,scene})
  const n=shell(title,speaker?'speech':'dialog')
  if(speaker){
    const heading=$('#heading')
    const context=title.replace(speaker.name,'').replace(/^ · | · $/g,'')
    heading.textContent=speaker.name
    if(context)heading.append(el('span','speakingAs',context))
    panel.prepend(face(speaker))
    n.setAttribute('aria-live','polite')
    n.tabIndex=0
    // The animation loop pauses under a modal. Remove floating greetings
    // from the paused scene even when the keyboard opened this conversation.
    view.render(game,true)
  }
  if(treasure){
    $('#heading').classList.add('title')
    $('#heading').replaceChildren(actor('chest',1),title)
    const goods=el('div','goods')
    const gains=[['coin',(7+3*treasure.scanner+(treasure.vault?60:0))+' crowns'],['potion','1 tonic'],['crystal',(1+treasure.scanner)+' aether'],['coin',treasure.local]]
    if(treasure.rare)gains.push(['star',treasure.rare])
    const loot=treasure.gear.map(gearInfo)
    loot.forEach((item,i)=>gains.push([i?'star':'ore',(i?'3 ':'2 ')+materials[item.material].name]))
    for(const [name,text] of gains){
      const span=el('span','',text)
      span.prepend(icon(name));goods.append(span)
    }
    n.append(goods)
    if(treasure.stored)n.append(el('div','price','Backpack full · Extra loot on the ground'))
    // Game.interact settles the entire chest, including overflow, once.
    for(const item of loot)n.append(card(item),compareGear(game.s,item))
    if(treasure.relic)n.append(row('relic',treasure.relic.name,treasure.relic.description))
  }else if(speaker){
    for(const line of body.split('\n\n'))n.append(el('p','',line))
  }else n.append(el('p','',body))
  const options=el('div',speaker?'responses':'actions')
  for(const [name,fn] of buttons||[[treasure?'Take':'Continue',()=>{}]]){
    const b=btn(name,()=>{if(b.isConnected){close();fn()}},speaker?'reply':options.childElementCount?'action':'action primary')
    if(speaker){
      b.dataset.key=options.childElementCount+1
      b.setAttribute('aria-keyshortcuts',b.dataset.key)
    }
    options.append(b)
  }
  // Keep the choices reachable while longer quest text scrolls.
  if(speaker)panel.append(options)
  else n.append(options)
}
function row(name,title,detail,action){
  const n=el('div','row'),info=el('div','info',title)
  if(detail)info.append(el('div','desc',detail))
  if(name)n.append(icon(name))
  n.append(info)
  if(action)n.append(action)
  return n
}
function tabs(body,entries){
  const n=el('nav','tabs localTabs')
  for(const [id,title] of entries){
    const b=btn(title,()=>openPanel(id),id===panelName?'current':'')
    if(id===panelName)b.setAttribute('aria-current','page')
    n.append(b)
  }
  body.append(n)
}
// A directory opened from a panel preserves the selected slot, map viewport
// and scroll position on Back. Opening a different destination discards it.
let directory
function clearMenus(){
  if(!directory)return
  directory.remove()
  directory=null
  panel.hidden=false
  modal.dataset.panel=panelName
}
function dismissMenus(){
  if(!panelName)return close()
  clearMenus()
  panel.querySelector('.openMenus')?.focus({preventScroll:true})
}
function showMenus(){
  if(directory)return dismissMenus()
  clearTimeout(timer);$('#toast').textContent=''
  release()
  const visit=id=>{
    clearMenus()
    if(id==='build')return build()
    if(id==='launch')return launch()
    openPanel(id)
  }
  directory=menuIndex(panelName,{el,btn,visit,dismiss:dismissMenus})
  modal.dataset.panel='menus'
  modal.hidden=false
  panel.hidden=true
  modal.append(directory)
  const focus=directory.querySelector('[aria-current]')||directory.querySelector('.menuLink')
  focus.focus({preventScroll:true})
}
function build(options){
  resetTownTab(game);close();startBuild(game,view,options)
}
function launch(warpTo){
  if(inFlight)return
  if(launchIssue(game))return openPanel('departure')
  close()
  if(game.zone.cabin)game.leaveRoom()
  airborne(false,warpTo)
}
function airborne(descending,warpTo){
  release();inFlight=true
  const {s}=game
  delete s.inOrbit
  if(!descending)delete s.overflight
  surfaceFlight(game,view,{descending,auto:Number.isInteger(warpTo)||typeof warpTo==='string',done:up=>{
    if(up){
      if(returnToOrbit(s)){
        game=new Game(s,event)
        return orbit(false,warpTo)
      }
      return orbit(true,warpTo)
    }
    delete s.overflight
    inFlight=false;release();game.advanceWorld();save();hud();view.render(game)
    if(onFrontier(s))toast(game.w.name+' · '+biomes[s.frontier].hazard+' · Journal to survey')
  }})
}
function orbit(ascent,warpTo){
  const {s}=game
  inFlight=true;s.inOrbit=true
  const running=exploreSpace(game,({warp,land,survey})=>{
    if(Number.isInteger(survey)){
      const o=outerSystem(s.seed).find(o=>o.kind==='planet'&&o.index===survey)
      if(!enterPlanet(s,o))return orbit(false)
      game=new Game(s,event)
      save()
      return airborne(true)
    }
    if(Number.isInteger(warp)){
      delete s.overflight
      if(game.warp(warp))return
      return orbit(false)
    }
    if(!reachable(s,land))return orbit(false)
    if(land!==s.r){
      delete s.overflight;delete s.parking;delete s.berth
      game.jump(0,0,0,-42,'',land)
    }
    airborne(true)
  },{ascent,warpTo})
  if(!running){delete s.inOrbit;inFlight=false;save()}
}
function departure(body,action){
  const {s}=game,issue=launchIssue(game)
  const frame=el('div','departureCard'),stage=el('div','departureArt'),info=el('div','departureInfo')
  stage.append(vessel(s.shipIndex,2))
  const status=el('h3','',!ready(s)?'Warp drive offline':issue?'Launch unavailable':'Ready for takeoff')
  const buttons=el('div','actions')
  info.append(status)
  if(!ready(s)){
    const recipe=recipes.find(r=>r.id==='warp')
    info.append(el('div','',driveLock(s)?driveLock(s)+' · Open J for the next mission.':s.progress[0].boss?'Seed Sigil recovered. Fit the drive to unlock boarding and flight.':'Defeat '+game.w.boss+' in Bloomreach to recover the Seed Sigil. Then repair the warp drive.'))
    const supplies=el('div','departureStock')
    for(const [item,cost] of Object.entries(recipe.cost)){
      const a=el('span',s.bag[item]<cost?'missing':'',s.bag[item]+' / '+cost)
      a.prepend(icon(item));supplies.append(a)
    }
    info.append(supplies)
    const repair=action('Repair ship',()=>{game.craft('warp');openPanel('departure')},true)
    repair.disabled=!!game.blocked(recipe)
    buttons.append(repair,action('Quest log',()=>openPanel('journal')))
  }else if(issue){
    info.append(el('div','',issue))
    if(besideShip(game))buttons.append(action('Board',()=>{close();game.board()}))
    buttons.append(action('World map',()=>openPanel('map'),true))
  }else{
    info.append(el('div','','Board to visit the cabin, or lift off and fly over '+game.w.name+'. Ascend when you’re ready for space.'))
    if(onFrontier(s))buttons.append(action('Survey',()=>openPanel('survey')))
    if(!game.zone.cabin)buttons.append(action('Board',()=>{close();game.board()}))
    buttons.append(action('Take off',launch,true))
  }
  buttons.append(action('Hangar',()=>openPanel('hangar')))
  frame.append(stage,info)
  body.append(frame,buttons)
}
const titles={exchange:'Starwire Exchange',milestones:'Milestones',village:'Local villages',realm:'Realm',dispatch:'World reports',professions:'Professions',domain:'Settlement growth',adventure:'Survival',council:'War & aid',companions:'Companions',mobile:mobileTitle,friends:'Friends & servers',estate:'My settlement',money:'Wallet & exchange',upgrades:'Engineering',inventory:'Backpack',armory:'Armory',skills:'Character',craft:'Crafting',relics:'Keepsakes',journal:'Journal',letters:'Postbag',settings:'Settings',map:'Star chart',trade:'Market',ship:'Moth  ·  Warp deck',controls:'Field guide',fieldbook:'Fieldbook'}
function openPanel(id,realmPage=0){
  if(id==='menus')return showMenus()
  const forge=id==='forge',wearing=id==='equipment'
  if(forge||wearing)id='armory'
  const s=game.s, w=game.w
  const body=shell(({guild:'Guild quests',trials:'Starfall Trials',dungeons:'Dungeons',thrones:'The Twelve Thrones',survey:'Planet survey',localLog:'Expedition journal',departure:shipNames[s.shipIndex],bank:'Crown Bank',loadout:'Equipment',grimoire:'Fighting book',hangar:'Ship hangar',fish:'Fishing & cooking',ship:shipNames[s.shipIndex]+'  ·  Warp deck'})[id]||titles[id],id)
  const action=(label,fn,main=false)=>btn(label,fn,main?'action primary':'action')
  const inventory=[['inventory','Items'],['armory','Gear'],['craft','Craft'],['fish','Fish'],['money','Wallet']]
  if(id!=='craft'&&inventory.some(([k])=>k===id))tabs(body,inventory)
  if(['dispatch','village','exchange','estate','domain','council'].includes(id)){
    const back=describe(btn('‹ Realm',()=>openPanel('realm'),'returnMenu realmBack'),'Back to Realm')
    panel.querySelector('header .close').before(back)
  }
  if(id==='guild')guildPanel(game,body,{el,btn,openPanel,close,toast})
  if(id==='dungeons'||id==='thrones')delvePanel(game,body,id,{el,btn,openPanel,close})
  if(id==='trials')trialsPanel({game,body,party,el,btn,action,openPanel,save})
  if(id==='milestones')milestones(game,body,{el,btn,openPanel,close})
  if(id==='exchange')starwirePanel(game,body,{el,btn,action,save})
  if(id==='village')villagePanel(game,body,{el,action,close,openPanel})
  if(id==='survey'){
    surveyPanel(game,body,{el,action,openPanel,close,toast})
    body.prepend(activityBar(btn,openPanel))
  }
  if(id==='departure')departure(body,action)
  if(id==='trade')counter(game,body,{btn,openPanel,close})
  if(id==='bank')bankPanel(game,body,{btn,el,openPanel})
  if(id==='grimoire')grimoire(game,body,{btn,close,openPanel})
  if(['realm','dispatch','domain','council','professions'].includes(id))realmPanel(id,game,body,{el,row,action,show:openPanel,close,build},realmPage)
  if(id==='companions')mates.companionPanel(game,body,()=>openPanel('companions'),close)
  if(id==='adventure')adventurePanel(game,body,()=>openPanel('adventure'),close)
  if(id==='inventory'||id==='armory')packPanel(game,body,{btn,el,openPanel,close},id==='armory',forge,wearing)
  if(id==='fish')fishPanel(game,body,()=>openPanel('fish'),close)
  if(id==='hangar'){
    const bar=el('div','actions')
    bar.append(action(ready(s)?'Take off':'Repair ship',launch,true),action('Ship upgrades',()=>openPanel('upgrades'),true))
    if(ready(s)&&!s.inside&&(besideShip(game)||s.upgrades.core))bar.append(action(besideShip(game)?'Board':'Board remotely',()=>{close();game.board()}))
    body.append(bar)
    hangar(game,body,()=>openPanel('hangar'))
  }
  if(id==='upgrades'){
    const hangarLink=btn('Ships',()=>openPanel('hangar'),'returnMenu')
    panel.querySelector('header .close').before(hangarLink)
    upgradePanel(game,body,()=>openPanel('upgrades'))
  }
  if(id==='estate'){
    estatePanel(game,body,()=>openPanel('estate'),close,build)
  }
  if(id==='money')moneyPanel(game,body,()=>openPanel('money'))
  if(id==='friends')party.panel(body)
  if(id==='mobile'){
    if(handheld)homePanel(body,pendingLink,claim,loadSave)
    else phonePanel(body,hasSave&&!party.connected?game.s:null,()=>openPanel('mobile'))
  }
  if(id==='loadout'){
    body.append(action('Fighting book',()=>openPanel('grimoire'),true))
    for(const type of weaponStyles){
      if(type==='bow'&&!hasRangedWeapon(s))continue
      const art=selected(s,type),hand=equippedWeapon(s,type)
      const name=hand?hand.name+' · '+art.name:art.id==='sword'?weapons[s.gear.blade]:art.name
      const ready=(s.slot===0||s.slot===6)&&activeTool(s)===type
      body.append(row(art.icon,name,game.damageFor(type,art)+' damage · '+art.special,action(ready?'Ready':'Select',()=>{
        game.selectStyle(type)
        close()
      })))
    }
    body.append(row('axe','Wood axe','Cut trees and collect logs'),row('pick','Pickaxe','Mine ore and aether'))
    for(const k of ['shield','boots','warp'])if(s.gear[k])body.append(row(k,recipes.find(o=>o.id===k).title,'Equipped'))
  }
  if(id==='skills')skillPanel(game,body,{btn,el,openPanel})
  if(id==='craft'){
    craftPanel(game,body,{el,btn})
    panel.querySelector('header .close').before(btn('Guild quests',()=>openPanel('guild'),'returnMenu'))
  }
  if(['journal','localLog','jobs','letters','controls','fieldbook'].includes(id))questLog(game,body,id,{btn,openPanel,close,toast,wiki})
  if(id==='relics')displayCase(s,body,{el,btn})
  if(id==='map')mapPanel(game,body,close)
  if(id==='ship'){
    body.append(action(ready(s)?'Take off':'Repair ship',launch,true))
    if(onFrontier(s))body.append(action('Planet survey',()=>openPanel('survey')))
    else galaxyPanel(game,body,close)
  }
  if(id==='settings'){
    const display=el('section','settingsGroup'),world=el('section','settingsGroup')
    body.append(display,world)
    display.append(el('h3','','Display & sound'))
    const q=view.quality
    const choices=el('div','actions');choices.id='quality'
    ;['Low','High','Ultra'].forEach((label,i)=>{
      const b=action(label,()=>{
        localStorage.setItem('ember:quality',String(i+1));view.updateSize();if(landing.hidden)view.render(game);openPanel('settings')
      },q===i+1)
      b.setAttribute('aria-pressed',String(q===i+1))
      choices.append(b)
    })
    const quality=row('star','Graphics quality',['Crisp pixels · 30 FPS cap','Sun shadows · 2× resolution','Bloom & richer weather · 3× resolution'][q-1],choices)
    quality.id='qualityRow';display.append(quality)
    if(q>1){
      const {automatic,detail}=view.budget
      display.append(row('gear','Adaptive graphics',automatic?'Now on '+['Low','High','Ultra'][detail-1]+' · Adjusts to frame rate':'Keep selected quality',action(automatic?'Auto':'Fixed',()=>{
        localStorage.setItem('ember:adaptive',automatic?'off':'on')
        view.updateSize()
        if(landing.hidden)view.render(game)
        openPanel('settings')
      })))
    }
    if(!installed&&document.fullscreenEnabled){
      display.append(row('compass','Landscape view','Use the entire screen',action(document.fullscreenElement?'Exit':'Fullscreen',async()=>{
        if(document.fullscreenElement){await document.exitFullscreen();return}
        try{await document.documentElement.requestFullscreen();close()}catch{toast('Fullscreen is unavailable in this browser');return}
        try{await screen.orientation.lock('landscape')}catch{}
      })))
    }
    display.append(row(s.muted?'mute':'sound','Audio',s.muted?'Muted':'Music and effects',action(s.muted?'Unmute':'Mute',()=>{mute();openPanel('settings')})))
    display.append(row('map','View size','Change the camera zoom',action((+(localStorage.getItem('ember:zoom')||1)*100).toFixed(0)+'%',()=>{
      const values=[1,1.2,.85],v=values[(values.indexOf(+(localStorage.getItem('ember:zoom')||1))+1)%values.length]
      localStorage.setItem('ember:zoom',v);view.updateSize();if(landing.hidden)view.render(game);openPanel('settings')
    })))
    world.append(el('h3','',landing.hidden?'World '+s.seed:'Saved games'))
    if(landing.hidden){
      world.append(el('p','desc','Your progress saves automatically in this browser.'))
      const actions=el('div','actions')
      actions.append(action('Save now',()=>{if(save())toast('Saved on this device')}),action('Export',downloadSave))
      if(!party.connected)actions.append(action('Import',loadSave))
      world.append(actions)
      if(localStorage.getItem('emberwake:backup:islands')){
        world.append(row('map','Island backup','Your original save.',action('Export backup',()=>{
          downloadSave(JSON.parse(localStorage.getItem('emberwake:backup:islands')))
        })))
      }
    }else world.append(action('Import save',loadSave))
    if(!party.connected)world.append(row('compass',handheld?'Home Screen':'Same Wi-Fi',installed?'Transfer a world':handheld?'Play as an app':'Play on your phone',action(mobileTitle,()=>openPanel('mobile'))))
    world.append(el('h3','','Help & friends'))
    const links=el('div','actions')
    links.append(action('Field guide',()=>openPanel('controls')),wiki(),action('Friends',()=>openPanel('friends')))
    world.append(links)
    const exit=landing.hidden?action('Main menu',()=>{if(party.connected)return party.leave();close();showTitle()}):action('Back',close,true)
    exit.classList.add('settingsReturn')
    panel.append(exit)
  }
  if(landing.hidden){
    attachRail(panel,id,s,{el,btn,openPanel})
    const button=describe(btn('',showMenus,'openMenus'),'Open menus')
    button.append(icon('menus'),el('span','','Menus'))
    button.setAttribute('aria-keyshortcuts','N')
    panel.querySelector('header .close').before(button)
  }
}
function replaceGame(s){
  game=new Game(prepareWorld(s),event);start();buildBar()
  toast('World '+s.seed)
}
function mute(){
  game.s.muted=!game.s.muted
  localStorage.setItem('ember:muted',String(game.s.muted))
  $('#titleSound').replaceChildren(icon(game.s.muted?'mute':'sound'))
  audio();save()
}
function start(){
  game.s.muted=localStorage.getItem('ember:muted')==='true'
  landing.hidden=true;$('#hud').inert=false;release();audio();save();hud();view.render(game)
  if(game.s.inOrbit&&ready(game.s)&&!game.s.inside)orbit(false)
}
function showTitle(){
  landing.hidden=false;$('#hud').inert=true;release()
  const nav=$('#choices')
  nav.replaceChildren()
  const add=(name,artwork,handler,primary=false)=>{
    const button=btn(name,handler,primary?'primary':'')
    button.append(artwork==='play'?el('i','play'):icon(artwork))
    nav.append(button)
  }
  if(hasSave)add('Continue','play',start,true)
  add('New Game',hasSave?'star':'play',()=>{
    if(!hasSave)return start()
    dialog({title:'Start a new game?',body:'This replaces your saved voyage with a new random world. To keep your current save, continue and export it from Settings first.',buttons:[['Cancel',()=>{}],['New Game',()=>replaceGame(randomWorld())]]})
  },!hasSave)
  add('Settings','gear',()=>openPanel('settings'))
  if(!party.connected)add(mobileTitle,'compass',()=>openPanel('mobile'))
  add('Field Guide','book',()=>openPanel('controls'))
  $('#titleSound').replaceChildren(icon(game.s.muted?'mute':'sound'))
  $('#titleSound').onclick=mute
  $('#titleFriends').onclick=()=>openPanel('friends')
  view.warmTitle(game,()=>!landing.hidden&&modal.hidden)
}
function downloadSave(data){
  const s=data?.version===1?data:game.s
  const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}))
  const a=el('a');a.href=url;a.download='Emberwake-'+s.seed+(s.continent?'':'-islands')+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function loadSave(){
  const input=el('input');input.type='file';input.accept='.json'
  input.onchange=async()=>{
    try{
      const file=input.files[0]
      if(!file||file.size>4000000)throw Error()
      const s=JSON.parse(await file.text())
      validate(s)
      dialog({title:'Load world '+s.seed+'?',body:'This will replace the current local save.',buttons:[['Cancel',()=>openPanel('settings')],['Load',()=>replaceGame(s)]]})
    }catch{toast('Invalid Emberwake save file')}
  }
  input.click()
}
function validate(s){
  const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
  const obj=o=>o&&typeof o==='object'&&!Array.isArray(o)
  if(!obj(s)||!valid(s.seed,0,4294967295)||s.version!==1)throw Error()
  for(const [k,v] of Object.entries(newGame(0))){
    if((k==='continent'||k==='xpCurve'||k==='journey')&&s[k]===undefined)continue
    if(typeof s[k]!==typeof v||typeof v==='number'&&(!Number.isFinite(s[k])||Math.abs(s[k])>1e10))throw Error()
  }
  if(!valid(s.r,0,3)||!valid(s.dir,0,3)||!valid(s.slot,0,6)||!valid(s.level,1,1e5)||!valid(s.gear?.blade,0,3))throw Error()
  if(!Array.isArray(s.progress)||s.progress.length!==4||!s.progress.every(obj)||!Array.isArray(s.relics)||s.relics.some(k=>!valid(k,0,11)))throw Error()
  for(const k of ['gear','bag','skill','camps','seen','changes'])if(!obj(s[k]))throw Error()
  for(const k of ['waystones','chops','discoveries'])if(s[k]!==undefined&&!obj(s[k]))throw Error()
  if(s.journey!==undefined&&(!obj(s.journey)||!valid(s.journey.step,0,campaign.length)))throw Error()
  const tile=o=>obj(o)&&valid(o.r,0,3)&&valid(o.i,-1e7,1e7)&&valid(o.j,-1e7,1e7)
  if(s.pin&&!tile(s.pin))throw Error()
  if(s.threshold&&!tile(s.threshold))throw Error()
  for(const k of ['bag','skill'])for(const name of Object.keys(newGame(0)[k]))if(!valid(s[k][name],0,1e9))throw Error()
  const coord=o=>obj(o)&&Number.isFinite(o.x)&&Math.abs(o.x)<=280&&Number.isFinite(o.y)&&Math.abs(o.y)<=220
  const location=o=>tile(o)&&coord(o)&&valid(o.seed,0,4294967295)&&obj(o.changes)&&obj(o.seen)&&obj(o.camps)
  if(s.frontier!==undefined){
    if(!onFrontier(s)||!location(s.campaign)||!obj(s.fieldRecord)||!obj(s.space?.planets?.[s.frontier])||
      typeof s.planetName!=='string'||s.inOrbit)throw Error()
  }
  if(s.surfaces!==undefined){
    if(!obj(s.surfaces))throw Error()
    for(const [k,v] of Object.entries(s.surfaces)){
      if(!valid(Number(k),0,biomes.length-1)||!location(v)||!obj(v.fieldRecord))throw Error()
    }
  }
  for(const o of Object.values(s.waystones||{}))if(!tile(o)||!coord(o))throw Error()
  for(const o of [s.parking,s.overflight])if(o&&(!tile(o)||!coord(o)))throw Error()
  if(s.berth&&(!tile(s.berth)||!coord(s.berth)))throw Error()
  if(s.respawn&&!tile(s.respawn))throw Error()
  for(const pos of [s,...(s.respawn?[s.respawn]:[])])if(!coord(pos)||!/^(|moon|cabin|cave|dungeon|deep[1-5]|room-(inn|forge|tower|house|bakery|library|chapel|guild|bank))$/.test(pos.inside)||!valid(pos.i,-1e7,1e7)||!valid(pos.j,-1e7,1e7))throw Error()
  if(s.threshold&&!coord(s.threshold))throw Error()
  if(!Object.values(s.camps).every(coord))throw Error()
}

function audio(){
  const s=game.s
  let fire=0
  if(landing.hidden)for(const o of game.zone.objects){
    if(o.kind==='fire'&&!o.gone&&distance(s,o)<54)fire=Math.max(fire,firePower(s,o))
  }
  mix(s.muted,document.hidden,s.r,s.inside,fire)
  ambience(landing.hidden?weather(s):'off',game.time,landing.hidden?nearbyWater(game):'',game.zone?.cavern,game.diving)
}
window.addEventListener('keydown',e=>{
  if(inFlight||game.building||game.fallen||game.victory)return
  if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input,textarea')||e.target.matches?.('select')&&e.key!=='Escape')return
  const k=e.key.toLowerCase()
  if((k===' '||k.startsWith('arrow'))&&modal.hidden&&landing.hidden)e.preventDefault()
  if(e.repeat)return
  unlock()
  if(!landing.hidden){
    if(k==='escape')modal.hidden?openPanel('settings'):close()
    else if(modal.hidden&&k==='enter'&&!e.target.closest('button'))start()
    return
  }
  if(panelName==='speech'||panelName==='encounter'){
    if(k==='escape')close()
    else if(/^[1-9]$/.test(k))panel.querySelector('[data-key="'+k+'"]')?.click()
    else if((k===' '||k==='enter')&&!e.target.closest('button'))panel.querySelector('.reply:only-child,.encounterActions button:only-child')?.click()
    else return
    e.preventDefault()
    return
  }
  if(directory&&(k==='escape'||k==='n'||shortcuts[k]===panelName)){
    e.preventDefault();dismissMenus();return
  }
  if(Object.hasOwn(shortcuts,k)){
    e.preventDefault()
    if(!modal.hidden&&(k==='escape'||panelName===shortcuts[k]))close()
    else if(modal.hidden||panelName!=='dialog')openPanel(shortcuts[k])
    return
  }
  if(!modal.hidden)return
  keys.add(k)
  if(['e',' ','shift','t','f','8'].includes(k))cancelPath(game)
  if(k==='r')guard(game)
  if(k==='v')sneak(game)
  if(k==='z')build()
  if(k==='e')interact()
  if(k===' ')game.attack()
  if(k==='shift')game.dodge()
  if(k==='q')game.changeStyle()
  if(k==='t')game.mobility()
  if(k==='8')game.cast()
  if(k==='f')game.special()
  if(/^[1-7]$/.test(k))game.hot(Number(k)-1)
})
window.addEventListener('keyup',e=>{
  if(e.key.toLowerCase()==='e')cutting=null
  keys.delete(e.key.toLowerCase())
})
window.addEventListener('blur',()=>{release();save()})
window.addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{release();save();audio()})
window.addEventListener('pointerdown',unlock,{capture:true})
modal.addEventListener('click',e=>{if(e.target===modal)directory?dismissMenus():close()})
function interact(){
  const o=game.nearby
  if(!o?.story&&(o?.kind==='tree'||o?.kind==='ore')&&game.ground!=='water')cutting=o
  game.use()
}
for(const b of [$('#use'),$('#prompt')]){
  let chopped=false
  b.onpointerdown=e=>{
    chopped=false
    cancelPath(game)
    if(!['tree','ore'].includes(game.nearby?.kind)||game.ground==='water')return
    chopped=true
    b.setPointerCapture(e.pointerId)
    interact()
  }
  b.onpointercancel=b.onlostpointercapture=b.onpointerup=()=>{cutting=null}
  b.onclick=e=>{if(!chopped||!e.detail)game.use();chopped=false}
}
$('#guard').onclick=()=>guard(game)
$('#dodge').onclick=()=>game.dodge()
$('#switch').onclick=()=>game.changeStyle()
$('#blink').onclick=()=>{cancelPath(game);game.mobility()}
$('#special').onclick=()=>game.special()
const scene=$('#scene')
const canTarget=()=>modal.hidden&&landing.hidden&&!game.fallen&&!game.victory&&!game.building&&!inFlight&&view.list
function inspectDrop([,target,cell]){
  if(!canTarget()||target?.kind!=='pickup'||target.gone)return
  const pile=[target,...cell.objects.filter(o=>o!==target&&!o.gone&&o.kind==='pickup'&&
    Math.hypot(o.x-target.x,o.y-target.y)<32)]
  const body=shell('Ground loot','pickup')
  function show(index){
    const o=pile[index],item=stackDetails({id:o.item,count:o.count})
    const line=el('div','lootRow'),name=el('span','',item.name+' × '+item.count)
    name.style.color=item.color
    name.append(el('small','',item.type))
    line.append(item.art(),name)
    const info=el('div','lootInfo',item.text)
    if(item.bonus)info.prepend(el('strong','',item.bonus))
    if(item.gear)info.append(compareGear(game.s,item.gear))
    info.hidden=true
    const controls=el('div','lootControls')
    const inspect=btn('Inspect',()=>{
      info.hidden=!info.hidden
      inspect.setAttribute('aria-expanded',String(!info.hidden))
      inspect.textContent=info.hidden?'Inspect':'Hide details'
    })
    inspect.setAttribute('aria-expanded','false')
    controls.append(btn('Pick up',()=>{
      close()
      if(!pointTo(game,{x:o.x,y:o.y},o,cell)&&!o.gone)toast('Move closer to the item')
    },'action primary'),inspect)
    if(pile.length>1){
      const change=step=>show((index+step+pile.length)%pile.length)
      const pager=el('div','lootPager')
      pager.append(describe(btn('‹',()=>change(-1)),'Previous drop'),
        el('small','',(index+1)+' / '+pile.length),describe(btn('›',()=>change(1)),'Next drop'))
      line.append(pager)
    }
    body.replaceChildren(line,info,controls)
  }
  show(0)
}
scene.addEventListener('contextmenu',e=>{
  if(game.building)return
  e.preventDefault()
  if(canTarget())inspectDrop(view.pick(game,e))
})
let heldDrop
function releaseDrop(){
  clearTimeout(heldDrop?.timer)
  heldDrop=null
}
scene.onpointerdown=e=>{
  if(!canTarget()||e.button!==0||!e.isPrimary)return
  cutting=null
  const pick=view.pick(game,e)
  if(e.pointerType==='touch'&&pick[1]?.kind==='pickup'){
    // Resolve the tap on release so a long press cannot pocket the item.
    cancelPath(game)
    scene.setPointerCapture(e.pointerId)
    heldDrop={id:e.pointerId,pick,x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
      releaseDrop();inspectDrop(pick)
    },430)}
    return
  }
  pointTo(game,...pick)
}
scene.addEventListener('pointerup',e=>{
  if(heldDrop?.id!==e.pointerId)return
  const {pick}=heldDrop
  releaseDrop()
  if(canTarget())pointTo(game,...pick)
})
scene.addEventListener('pointermove',e=>{
  if(heldDrop?.id===e.pointerId&&Math.hypot(e.clientX-heldDrop.x,e.clientY-heldDrop.y)>12)releaseDrop()
})
scene.addEventListener('pointercancel',releaseDrop)
const attackButton=$('#attack')
attackButton.onpointerdown=e=>{
  if(!modal.hidden||e.button!==0)return
  cancelPath(game);attackButton.setPointerCapture(e.pointerId)
  attacking=true;game.attack()
}
attackButton.onlostpointercapture=attackButton.onpointerup=attackButton.onpointercancel=()=>{attacking=false}
const stick=$('#joystick')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stickId=e.pointerId;stick.onpointermove(e)}
stick.onpointermove=e=>{
  if(e.pointerId!==stickId)return
  const b=stick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dy=e.clientY-b.top-b.height/2
  const rotated=matchMedia('(orientation:portrait) and (pointer:coarse)').matches
  const x=rotated?dy:dx,y=rotated?-dx:dy
  const len=Math.max(1,Math.hypot(x,y))
  axis=len<7?[0,0]:[x/len,y/len]
  stick.firstChild.style.transform='translate('+axis[0]*Math.min(25,len)+'px,'+axis[1]*Math.min(25,len)+'px)'
}
stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=()=>{stickId=null;axis=[0,0];stick.firstChild.style.transform=''}
window.addEventListener('resize',()=>{view?.updateSize();if(view&&landing.hidden&&!modal.hidden)view.render(game,panelName==='speech')})
$('#region').append(el('span','blessing'))
$('#region .blessing').id='buff'
game=new Game(initial(),event);view=new View()
game.s.muted=localStorage.getItem('ember:muted')==='true'
logo($('#logo'))
for(let i=0;i<38;i++){
  const ember=el('i')
  ember.style.left=Math.random()*96+'%'
  ember.style.animationDelay=-Math.random()*14+'s'
  ember.style.animationDuration=7+Math.random()*8+'s'
  $('#embers').append(ember)
}
let pendingLink=takeLink(),claiming=false
async function claim(link){
  if(claiming)return
  claiming=true
  try{
    await receiveCopy(link,validate,s=>{
      pendingLink=''
      dialog({title:'Copy world '+s.seed+'?',body:'Your desktop keeps its save. The two voyages continue separately.'+(hasSave?' Loading replaces your current solo save on this phone.':''),
        buttons:[['Cancel',()=>{}],['Load copy',()=>replaceGame(s)]]})
    },message=>dialog({title:mobileTitle,body:message,buttons:[['Try again',()=>openPanel('mobile')],['Close',()=>{}]]}))
  }finally{claiming=false}
}
setupHUD();showTitle();audio();hud();prepareApp()
if(pendingLink){
  if(deferClaim)openPanel('mobile')
  else claim(pendingLink)
}
setInterval(()=>{if(!document.hidden)save()},4000)
setInterval(audio,200)
let prev=0,lastHUD=0
function animate(now){
  requestAnimationFrame(animate)
  if(!landing.hidden||document.hidden||inFlight||!modal.hidden){prev=now;view.budget.reset();return}
  if(view.quality===1&&now-prev<32)return
  view.frameTime(now-prev)
  const dt=Math.max(0,Math.min(.05,(now-prev)/1000))
  prev=now
  if(cutting){
    if(game.nearby!==cutting||!['ore','tree'].includes(cutting.kind)||cutting.gone)cutting=null
    else if(!game.cd)game.gather(cutting)
  }
  const held=(k,alt)=>Number(keys.has(k)||keys.has(alt))
  let x=axis[0]+held('d','arrowright')-held('a','arrowleft')
  let y=axis[1]+held('s','arrowdown')-held('w','arrowup')
  if(x||y||game.fallen||game.victory||game.building)cancelPath(game)
  else [x,y]=follow(game,dt)
  if(modal.hidden&&!inFlight)game.tick(dt,x,y,attacking||keys.has(' '))
  $('#hud').inert=!!(game.fallen||game.victory)
  if(now-lastHUD>90){hud();lastHUD=now}
  view.render(game,panelName==='speech')
  if(game.building)drawBuild(game,view)
}
$('#loading').hidden=true
requestAnimationFrame(animate)

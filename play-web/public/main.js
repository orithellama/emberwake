import {guideURL} from './guide-links.js'
import {useStreetTerrain} from './town.js'
import {useTradeRoutes} from './caravan.js'
import {installTouchControls,installWalkingStick,byStick} from './touch-controls.js'
import {updateTouchAction} from './touch-action.js'
import {validate,readVoyage,writeVoyage,checkpointKey} from './voyage.js'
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
import {activeTool,selected,specialMove,movementSkills,hasRangedWeapon} from './disciplines.js'
import {packPanel,bankPanel,describe as stackDetails} from './pack-panel.js'
import {settlePack} from './pack.js'
import {adventurePanel,guard,sneak} from './adventure.js'
import * as mates from './companions.js'
import {startBuild,endBuild,drawBuild} from './build-editor.js'
import {exploreSpace,outerSystem} from './space.js'
import {surfaceFlight} from './hover.js'
import {launchIssue,ready,besideShip,reachable} from './airfield.js'
import {recordControls,stepMs} from './campaign-input.js'
import {gameKey,installHudKeyboard} from './game-keys.js'
import {applyAtlasCommand} from './atlas-input.js'
import {lairAt} from './lairs.js'
import {pointTo as routeTo,overlayTarget,follow,cancelPath,resumeFight} from './path.js'
import {mobileTitle,handheld,installed,prepareApp,homePanel,deferClaim} from './app.js'
import {phonePanel,receiveCopy,takeLink} from './mobile.js'
import {nightState,nightRules} from './night.js'
import {friends} from './friends.js'
import {officialWorld} from './online.js'
import {moneyPanel} from './currency.js'
import {estatePanel,resetTownTab} from './homestead.js'
import {upgradePanel} from './upgrades.js'
import {guildPanel} from './guild-panel.js'
import {delvePanel,activityBar} from './delve-panel.js'
import {runOf,floorStats,wardHint} from './delves.js'
import {trialsPanel} from './trials-panel.js'
import {questLog} from './quest-log.js'
import {acts,currentChapter,driveLock} from './kingdoms.js'
import {Game,newGame,expandWorld,recipes,nextXP,weapons} from './game.js'
import {heroPanel} from './hero-panel.js'
import {collectionPanel} from './collection-panel.js'
import {skillPanel} from './skill-panel.js'
import {craftPanel,displayCase,panelEmblems} from './panels.js'
import {areaName,distance} from './world.js'
import {card,gearInfo,materials,equippedWeapon,weaponStyle,weaponStyles} from './gear.js'
import {gearArt} from './art/gear.js'
import {heroPose} from './art/motion.js'
import {courierPortrait} from './art/courier.js'
import {mapPanel,galaxyPanel,updateMini,mapFocus} from './maps.js'
import {View} from './view.js'
import {TouchFrames} from './art/budget.js'
import {installPerformanceHud} from './performance-hud.js'
import {actor} from './art/actors.js'
import {vista} from './art/vista.js'
import {icon} from './art/icons.js'
import {installPlayback,mix,play,step,ambience} from './sound.js'
import {firePower,conditions,nearbyWater,localBiome,forecastLabel} from './climate.js'
import {skyIcon} from './forecast.js'
import {installReadouts,positionClock} from './hud-readouts.js'
import {fishPanel} from './fishing.js'
import {hangar,flight,shipNames,vessel} from './flight.js'
import {logo} from './art/logo.js'
import {titleScene} from './art/title-scene.js'
import {installHudLayout} from './hud-layout.js'
import {performanceHudEnabled,performanceToggle} from './performance-preference.js'

import {compareGear} from './gear-comparison.js'
import {useSlot} from './hotbar.js'
import {buildSlots,refreshSlots,editSlots} from './hotbar-ui.js'
import './dropdowns.js'

const headless=typeof __EMBER_ENGINE__!=='undefined'&&__EMBER_ENGINE__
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
let axis=[0,0],attackId=null,attacking=false,timer,arrivalTimer,panelName='',game,view
const modal=$('#modal'),panel=$('#panel'),landing=$('#landing')
let hasSave=false,inFlight=false,cutting=null
let hudLayout
const soloKey='emberwake:slot:1'
let key=soloKey
const onlineHost=document.querySelector('meta[name="emberwake-online"][content="true"]')
const world=onlineHost&&new URLSearchParams(location.search).get('world')
const online=world===null?null:officialWorld({world,current:()=>game,correct:reconcile,show:()=>openPanel('friends'),
  pause:()=>{release();mix(true,true,0,'',0)},
  activity:title=>shell(title,'friends'),back:()=>openPanel('map','teleports'),toast,el,btn})
const pilot=online?{input:online.input,headless}:null
const party=online||friends({current:()=>game,show:()=>openPanel('friends'),toast,onlineHost,
  onJoin(seed,id){
    close()
    key='emberwake:co-op:'+seed+':'+id
    const saved=initial()
    replaceGame((saved.s.campaign?.seed??saved.s.seed)===seed?saved:newGame(seed))
    toast('Connected · Press P for friends')
  },
  onLeave(){
    close()
    key=soloKey;hasSave=false
    game=initial();buildBar();showTitle()
  }
})
function wiki(){
  const link=el('a','action','Wiki ↗')
  link.href=guideURL();link.rel='noopener'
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
let checkpointNext=false,preservePrevious=false
function initial(){
  const saved=readVoyage(localStorage,key,s=>new Game(prepareWorld(s),event))
  if(!saved)return new Game(randomWorld(),event)
  hasSave=true
  if(saved.backup){
    // Preserve the known-good checkpoint through the first autosave.
    preservePrevious=true
    toast('Recovered your previous save')
  }
  return saved.value
}
function save(){
  if(!landing.hidden)return false
  if(settlePack(game.s,game))toast('Extra loot on the ground')
  // Equipment changes both the portrait and mana while menus pause the HUD.
  if(!headless)updatePlayer(game.s)
  if(online){online.checkpoint();return true}
  try{writeVoyage(localStorage,key,game.s,checkpointNext,Date.now(),preservePrevious);checkpointNext=preservePrevious=false;hasSave=true;return true}
  catch{toast('Storage unavailable. Export your save from Settings.')}
}
function toast(msg){
  // Swapping equipment already updates the selected socket and bonus list.
  if(!modal.hidden&&panel.querySelector('.wearBoard')&&/^(Equipped|Removed) · /.test(msg))return
  clearTimeout(timer);$('#toast').textContent=msg
  timer=setTimeout(()=>$('#toast').textContent='',2500)
}
function release(){
  pilot?.active?.release()
  if(game)cancelPath(game)
  cutting=null
  clearTouches?.();walkingStick?.reset();releaseDrop()
  keys.clear();attacking=false;axis=[0,0];attackId=null
}
function focusScene(){
  if(!headless&&landing.hidden&&modal.hidden&&!inFlight&&!online?.updating){
    scene.focus({preventScroll:true})
  }
}
function close(){
  hudLayout?.cancel()
  clearMenus()
  release();modal.hidden=true;panelName='';panel.replaceChildren();save()
  focusScene()
}
function event(type,value){
  if(type==='atlas'&&online&&!headless)online.input(value)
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
  if(type==='mapFocus')mapFocus(game,shell('Star chart','map'),close,...value,online?.destinations)
  if(type==='launch')launch(value)
  if(type==='plot'&&typeof value==='string'&&/^(planet|realm)\d+$/.test(value))launch(value)
  if(type==='warp'){
    release();inFlight=true
    flight(game,()=>orbit(true),pilot)
  }
}
function setupHUD(){
  for(const n of document.querySelectorAll('[data-icon]'))n.replaceChildren(icon(n.dataset.icon))
  for(const n of document.querySelectorAll('button[data-panel]'))n.onclick=()=>openPanel(n.dataset.panel)
  $('#avatar').onclick=e=>{e.stopPropagation();openPanel('hero')}
  $('#avatar').title='My courier'
  $('#guard').append(el('small','','R'))
  const nav=$('#nav')
  // On official worlds the minimap still opens the map. Put the world panel
  // within one tap without widening the HUD on phones.
  const shortcut=online?['friends','portal','Friends','P']:['map','map','World map','M']
  for(const [name,img,label,k] of [['menus','menus','Menus','N'],['inventory','bag','Backpack','B'],['grimoire','grimoire','Fighting book','Y'],['journal','book','Journal','J'],shortcut,['settings','gear','Settings','Esc']]){
    const b=describe(btn('',()=>openPanel(name),'menu'),label+' ('+k+')')
    if(name==='friends')b.id='worldPilots'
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
function editBar(index=0){openPanel('hotbar',index)}
function activateSlot(index){
  if(!modal.hidden||!landing.hidden||inFlight||game.building||game.fallen||game.victory)return
  if(!game.s.hotbar[index])return editBar(index)
  useSlot(game,index,cancelPath)
  hud()
}
function buildBar(){
  buildSlots($('#hotbar'),game,activateSlot,editBar,{btn,el})
  hudLayout?.refreshSlots()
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
  if(headless)return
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
  const barrier=game.blockedUntil>game.time?(game.barrier==='edge'?'Edge of the chart · Turn back':game.barrier==='gullwake'?'Gullwake Isle · Closed to returning couriers':game.barrier==='cliff'?'Cliff · Find steps or go around':'Deep water · Find a bridge'):''
  const alarm=game.zone.alarm
  const fighting=alarm&&game.zone.objects.filter(o=>o.raid&&!o.gone).length
  const sky=conditions(s)
  const weatherAlert=sky.approaching?sky.approaching+' approaching':sky.storm
  label('#buff',fighting?(alarm==='defend'?'Raiders':'Town guard')+' · '+fighting+' left':warning||barrier||weatherAlert||buff||(s.adventure.stealth?'Sneaking':game.zone.veteran?'Veteran '+game.zone.veteran+' · Hunting grounds':''))
  $('#buff').classList.toggle('danger',!!alarm||!night.safe||!!weatherAlert)
  const nightSky=positionClock($('#clock'),s.minutes,s.frontier)
  const weatherIcon=$('#weatherIcon'),kind=skyIcon(sky,nightSky)
  if(weatherIcon.dataset.icon!==kind){weatherIcon.dataset.icon=kind;weatherIcon.replaceChildren(icon(kind))}
  const pinned=s.pin?.r===s.r&&(!s.inside||s.pin.quest==='local')
  const lair=pinned&&!s.pin.quest&&!s.pin.title&&lairAt({...s.pin,worldSeed:s.seed,frontier:s.frontier,continent:s.continent})
  const run=runOf(s)
  const targetPanel=run?'dungeons':'journal'
  if($('#quest').dataset.panel!==targetPanel)$('#quest').dataset.panel=targetPanel
  if(run){
    const {left,total}=floorStats(game.zone,run.bossOnly&&(!game.zone.depth||game.zone.depth===5))
    label('#quest b','Dungeons · '+(game.zone.depth?'B'+game.zone.depth+'/5':'Vault'))
    label('#objective',run.scroll?'100% · Use scroll':run.paper?'100% · Find scroll':run.done?'100% · Rematch':(total-left)+'/'+total+' defeated · Dungeons')
  }else{
    const local=pinned&&game.isPinnedHere()
    label('#quest b',pinned?s.pin.title||lair?.boss.name||(s.pin.dispatch?'World event':'Following pin'):acts[currentChapter(s)?.act]?.[0]||'The Last Bell')
    label('#objective',local&&s.pin.dispatch?'Find the mint diamond':local&&lair?'Hunt · '+lair.name:
      local&&game.zone.type==='dungeon'&&!s.inside?'Enter the vault':
      local&&s.pin.quest==='local'?'Follow the mint arrow':pinned?'Pin  ·  '+s.pin.i+', '+(-s.pin.j):game.goal()[0])
  }
  $('#bossBar').hidden=!boss
  if(boss){
    const title=boss.profile?.name||(boss.native?.lair?boss.native.name:boss.incident?'Orchard Reaver':game.w.boss)
    label('#bossBar span',(wardHint(game,boss)||title)+'  ·  '+boss.hp+' / '+boss.max)
    $('#bossBar i').style.width=100*boss.hp/boss.max+'%'
  }
  const forecast=forecastLabel(s)
  label('#forecast',forecast)
  $('#region').title=game.ground+'  ·  '+forecast
  const prompt=$('#prompt'),act=game.action
  if(prompt.dataset.act!==act){
    prompt.dataset.act=act;prompt.replaceChildren()
    if(act)prompt.append(el('kbd','','E'),document.createTextNode(act))
    updateTouchAction($('#use'),act)
  }
  $('#dodge').style.opacity=game.dashCD?'.5':'1'
  const tool=weaponStyle(s),art=selected(s,tool)
  const kit=[specialMove(s).art.relic,art.id,s.style,s.arts.sword,s.arts.gun,s.arts.staff,selected(s,'bow').id,
    s.fighting.spell,s.fighting.special,s.fighting.skill,hasRangedWeapon(s),
    ...weaponStyles.map(tool=>equippedWeapon(s,tool)?.id)].join('/')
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
  }else refreshSlots($('#hotbar'),game)
  for(const [id,cd] of [['special',game.specialCD],['blink',game.blinkCD]]){
    const b=$('#'+id)
    b.disabled=cd>0
    b.dataset.timer=cd>0?Math.ceil(cd):''
  }
  if(landing.hidden)updateMini(game)
}
function shell(title,id){
  hudLayout?.cancel()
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
  surfaceFlight(game,view,{pilot,descending,auto:Number.isInteger(warpTo)||typeof warpTo==='string',done:up=>{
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
  },{pilot,ascent,warpTo})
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
      const held=countSupplies(s,item)
      const a=el('span',held<cost?'missing':'',held+' / '+cost)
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
const titles={hotbar:'Edit hotbar',hero:'My courier',collection:'Collection',exchange:'Starwire Exchange',milestones:'Milestones',village:'Local villages',realm:'Realm',dispatch:'World reports',professions:'Professions',domain:'Settlement growth',adventure:'Survival',council:'War & aid',companions:'Companions',mobile:mobileTitle,friends:online?'Friends':'Friends & servers',estate:'My settlement',money:'Wallet & exchange',upgrades:'Engineering',inventory:'Backpack',armory:'Armory',skills:'Character',craft:'Crafting',relics:'Keepsakes',journal:'Journal',letters:'Postbag',settings:'Settings',map:'Star chart',trade:'Market',ship:'Moth  ·  Warp deck',controls:'Field guide',fieldbook:'Fieldbook'}
function openPanel(id,realmPage=0){
  if(online&&id==='mobile')return
  if(id==='menus')return showMenus()
  const forge=id==='forge',wearing=id==='equipment'
  if(forge||wearing)id='armory'
  const s=game.s, w=game.w
  const body=shell(({hunts:'Hunter lodge',guild:'Guild quests',trials:'Starfall Trials',dungeons:'Dungeons',thrones:'The Twelve Thrones',survey:'Planet survey',localLog:'Expedition journal',departure:shipNames[s.shipIndex],bank:'Crown Bank',loadout:'Equipment',grimoire:'Fighting book',hangar:'Ship hangar',fish:'Fishing & cooking',ship:shipNames[s.shipIndex]+'  ·  Warp deck'})[id]||titles[id],id)
  const action=(label,fn,main=false)=>btn(label,fn,main?'action primary':'action')
  const inventory=[['inventory','Items'],['armory','Gear'],['craft','Craft'],['fish','Fish'],['money','Wallet']]
  if(id!=='craft'&&inventory.some(([k])=>k===id))tabs(body,inventory)
  if(['dispatch','village','exchange','estate','domain','council'].includes(id)){
    const back=describe(btn('‹ Realm',()=>openPanel('realm'),'returnMenu realmBack'),'Back to Realm')
    panel.querySelector('header .close').before(back)
  }
  if(id==='guild'||id==='hunts')guildPanel(game,body,{el,btn,openPanel,close,toast,entry:id,recipe:realmPage?.recipe})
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
  if(id==='hotbar'){
    panel.querySelector('#heading').prepend(icon('editBar'))
    editSlots(game,body,realmPage,{el,btn,close,save,refresh:buildBar})
  }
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
    body.append(row('axe','Wood axe','Cut trees and collect logs'),row('pick','Pickaxe','Mine ore · Refine for aether'))
    for(const k of ['shield','boots','warp'])if(s.gear[k])body.append(row(k,recipes.find(o=>o.id===k).title,'Equipped'))
  }
  if(id==='hero')heroPanel(game,body,{btn,el,openPanel,save,online:!!online,begin:landing.hidden?null:()=>{close();start()}})
  if(id==='collection'){
    panel.querySelector('header .close').before(btn('‹ Courier',()=>openPanel('hero'),'returnMenu'))
    collectionPanel(game,body,{el,btn})
  }
  if(id==='skills')skillPanel(game,body,{btn,el,openPanel})
  if(id==='craft'){
    craftPanel(game,body,{el,btn})
    panel.querySelector('header .close').before(btn('Guild quests',()=>openPanel('guild'),'returnMenu'))
  }
  if(['journal','localLog','jobs','letters','controls','fieldbook'].includes(id))questLog(game,body,id,{btn,openPanel,close,toast,wiki})
  if(id==='relics')displayCase(s,body,{el,btn})
  if(id==='map')mapPanel(game,body,close,online?.destinations,realmPage==='teleports')
  if(id==='ship'){
    body.append(action(ready(s)?'Take off':'Repair ship',launch,true))
    if(onFrontier(s))body.append(action('Planet survey',()=>openPanel('survey')))
    else galaxyPanel(game,body,close)
  }
  if(id==='settings'){
    const display=el('section','settingsGroup'),world=el('section','settingsGroup')
    body.append(display,world)
    display.append(el('h3','','Display & sound'))
    const arrange=action('Edit layout',()=>{
      if(headless)return
      release()
      if(!landing.hidden)updateMini(game)
      hudLayout.edit()
    },true)
    arrange.id='editHud'
    arrange.dataset.localControl=''
    display.append(row('menus','Controls & HUD','Move, resize or hide controls on this device.',arrange))
    const performanceButton=performanceToggle(el('button','action'),()=>toast('Allow browser storage to save this setting.'))
    performanceButton.onclick=()=>play('ui')
    display.append(row('chart','Ping & FPS','Show network delay and frames per second.',performanceButton))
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
    if(landing.hidden)display.append(row('editBar','Hotbar','Assign items, spells and actions to slots 1–8.',action('Edit hotbar',()=>editBar())))
    world.append(el('h3','',online?'World '+online.world:landing.hidden?'World '+s.seed:'Saved games'))
    if(online){
      online.settings(world)
      world.append(el('p','desc','Your story and quests save to your account across all worlds. Choose Leave world before closing the game.'),
        action('Save now',()=>{save();online.saveNow()}))
    }else if(landing.hidden){
      world.append(el('p','desc','Your progress saves automatically in this browser.'))
      const actions=el('div','actions')
      actions.append(action('Save now',()=>{if(save())toast('Saved on this device')}),action('Export',downloadSave))
      if(!party.connected)actions.append(action('Import',loadSave))
      world.append(actions)
      if(!party.connected&&localStorage.getItem(checkpointKey(key))){
        world.append(row('map','Previous save','Return to your last checkpoint.',action('Restore',()=>{
          const saved=readVoyage(localStorage,checkpointKey(key),s=>new Game(prepareWorld(s),event))
          if(!saved)return toast('This checkpoint could not be opened.')
          dialog({title:'Restore world '+saved.value.s.seed+'?',body:'Return to day '+(Math.floor(saved.value.s.minutes/1440)+1)+' of this voyage? Your current save will become the previous save.',buttons:[['Cancel',()=>openPanel('settings')],['Restore',()=>replaceGame(saved.value)]]})
        })))
      }
      if(localStorage.getItem('emberwake:backup:islands')){
        world.append(row('map','Island backup','Your original save.',action('Export backup',()=>{
          downloadSave(JSON.parse(localStorage.getItem('emberwake:backup:islands')))
        })))
      }
    }else world.append(action('Import save',loadSave))
    if(!onlineHost&&!party.connected)world.append(row('compass',handheld?'Home Screen':'Same Wi-Fi',installed?'Transfer a world':handheld?'Play as an app':'Play on your phone',action(mobileTitle,()=>openPanel('mobile'))))
    world.append(el('h3','','Help & friends'))
    const links=el('div','actions')
    links.append(action('Field guide',()=>openPanel('controls')),wiki(),action('Friends',()=>openPanel('friends')))
    world.append(links)
    const source=el('a','action sourceLink','GitHub ↗')
    source.href='https://github.com/orithellama/emberwake'
    source.target='_blank'
    source.rel='noopener noreferrer'
    world.append(row('book','Open source','The full game and server code is open source under the MIT license. We encourage you to build your own game, host a server or share improvements.',source))
    const exit=landing.hidden?action(online?'Leave world':'Main menu',()=>{if(party.connected)return party.leave();close();showTitle()}):action('Back',close,true)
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
function reconcile(s,reason,hurt){
  if(reason==='reconnect'&&inFlight){
    location.reload()
    return
  }
  if(inFlight||!reason&&(game.building||!modal.hidden))return
  if(reason==='hit'&&s.hp>0){
    const loss=game.s.hp-s.hp
    game.s.hp=s.hp
    for(const bar of ['mana','stamina','recoveryIn'])game.s.adventure[bar]=s.adventure[bar]
    if(loss>0){
      game.flashUntil=game.time+.4
      game.pop(game.s,'−'+loss,'#ffb2b5',true)
      play('hurt')
    }
    hud()
    return
  }
  if(reason){
    hudLayout?.cancel()
    clearMenus();release();modal.hidden=true;panelName='';panel.replaceChildren()
    validate(s)
  }
  const muted=game.s.muted
  const previous=game
  game=Game.resume(s,event)
  if(!reason)resumeFight(previous,game)
  if(Number.isFinite(hurt))game.hurt=hurt
  game.s.muted=muted
  game.peers=reason==='reconnect'?new Map():previous.peers
  buildBar()
  hud()
}
function replaceGame(s){
  game=s instanceof Game?s:new Game(prepareWorld(s),event)
  checkpointNext=true;start();buildBar()
  toast('World '+game.s.seed)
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
  focusScene()
  if(game.s.inOrbit&&ready(game.s)&&!game.s.inside)orbit(false)
}
function showTitle(){
  landing.hidden=false;$('#hud').inert=true;release()
  titleScene(landing)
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
  if(!onlineHost&&!party.connected)add(mobileTitle,'compass',()=>openPanel('mobile'))
  add('Field Guide','book',()=>openPanel('controls'))
  $('#titleSound').replaceChildren(icon(game.s.muted?'mute':'sound'))
  $('#titleSound').onclick=mute
  $('#createHero').hidden=hasSave
  $('#createHero').onclick=()=>openPanel('hero')
  $('#titleFriends').onclick=()=>openPanel('friends')
  $('#titleScores').hidden=true
  view.warmTitle(game,()=>!landing.hidden&&modal.hidden)
}
function downloadSave(data){
  const s=data?.version===1?data:game.s
  const url=URL.createObjectURL(new Blob([JSON.stringify(s)],{type:'application/json'}))
  const a=el('a');a.href=url;a.download='Emberwake-'+s.seed+(s.continent?'':'-islands')+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function loadSave(){
  if(online)return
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
function audio(){
  if(!game||headless||online?.updating)return
  const s=game.s
  let fire=0
  if(landing.hidden)for(const o of game.zone.objects){
    if(o.kind==='fire'&&!o.gone&&distance(s,o)<54)fire=Math.max(fire,firePower(s,o))
  }
  mix(s.muted,document.hidden||online&&!document.hasFocus(),s.r,s.inside,fire)
  if(document.hidden)return
  const sky=landing.hidden?conditions(s):null
  ambience(sky?.sky||'off',game.time,landing.hidden?nearbyWater(game):'',game.zone?.cavern,game.diving,localBiome(s,game.zone),s,sky)
}
if(!headless)installHudKeyboard()
window.addEventListener('keydown',e=>{
  if(!game||online?.updating||inFlight||game.building||game.fallen||game.victory)return
  const k=gameKey(e).toLowerCase()
  if(!k||e.target.isContentEditable)return
  if(online&&k==='escape'&&e.target.closest?.('.socialForm')){
    e.preventDefault();close();return
  }
  if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input,textarea')||e.target.matches?.('select')&&k!=='escape')return
  if((k===' '||k.startsWith('arrow'))&&modal.hidden&&landing.hidden)e.preventDefault()
  if(e.repeat)return
  if(!landing.hidden){
    if(k==='escape')modal.hidden?openPanel('settings'):close()
    else if(modal.hidden&&k==='enter'&&!e.target.closest('button,a'))$('#choices button.primary').click()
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
  if(panelName==='hotbar'&&!directory&&/^[1-8]$/.test(k)){
    e.preventDefault()
    panel.querySelector('.barPreview').children[Number(k)-1].click()
    return
  }
  if(!modal.hidden)return
  if(online&&k==='enter'){
    e.preventDefault();online.contact();return
  }
  if(/^[1-8]$/.test(k)){
    e.preventDefault()
    activateSlot(Number(k)-1)
    return
  }
  keys.add(k)
  if(['e',' ','shift','t','f'].includes(k))cancelPath(game)
  if(k==='r')guard(game)
  if(k==='v')sneak(game)
  if(k==='z')build()
  if(k==='e')interact()
  if(k===' ')game.attack()
  if(k==='shift')game.dodge()
  if(k==='q')game.changeStyle()
  if(k==='t')game.mobility()
  if(k==='f')game.special()
})
window.addEventListener('keyup',e=>{
  const k=gameKey(e).toLowerCase()
  if(k==='e')cutting=null
  keys.delete(k)
})
window.addEventListener('blur',()=>{release();save();if(online)mix(true,true,0,'',0)})
window.addEventListener('focus',audio)
window.addEventListener('pagehide',()=>mix(true,true,0,'',0))
window.addEventListener('pagehide',save)
document.addEventListener('visibilitychange',()=>{release();save();audio()})
window.addEventListener('pageshow',audio)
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
function pointTo(g,point,o,cell=g.zone){
  if(online&&!headless&&point&&cell){
    const index=o?cell.objects.indexOf(o):-1
    online.input(['point',point.x,point.y,cell.i,cell.j,index,o&&index<0?true:false])
  }
  return routeTo(g,point,o,cell)
}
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
  if(!game||game.building)return
  e.preventDefault()
  if(!canTarget())return
  const pilot=online&&view.pickPilot(e)
  if(pilot){releaseDrop();online.contact(pilot)}
  else inspectDrop(view.pick(game,e))
})
let heldDrop
function releaseDrop(){
  clearTimeout(heldDrop?.timer)
  heldDrop=null
}
scene.onpointerdown=e=>{
  if(!canTarget()||e.button!==0||!e.isPrimary)return
  if(e.pointerType==='touch'&&(walkingStick?.active||byStick(stick,e)))return
  cutting=null
  const pick=view.pick(game,e)
  const pilot=online&&e.pointerType==='touch'&&view.pickPilot(e)
  if(e.pointerType==='touch'){
    // A drag is not a request to walk. Resolve taps only on release.
    const inspect=pilot||pick[1]?.kind==='pickup'
    if(inspect)cancelPath(game)
    scene.setPointerCapture(e.pointerId)
    heldDrop={id:e.pointerId,pick,x:e.clientX,y:e.clientY,timer:inspect?setTimeout(()=>{
      releaseDrop()
      if(pilot&&canTarget())online.contact(pilot)
      else inspectDrop(pick)
    },430):null}
    return
  }
  pointTo(game,...pick)
}
scene.addEventListener('pointerup',e=>{
  if(heldDrop?.id!==e.pointerId)return
  const {pick}=heldDrop
  releaseDrop()
  if(!walkingStick?.active&&canTarget())pointTo(game,...pick)
})
scene.addEventListener('pointermove',e=>{
  if(heldDrop?.id===e.pointerId&&Math.hypot(e.clientX-heldDrop.x,e.clientY-heldDrop.y)>12)releaseDrop()
})
for(const type of ['pointercancel','lostpointercapture'])scene.addEventListener(type,e=>{
  if(heldDrop?.id===e.pointerId)releaseDrop()
})
const clearTouches=headless?null:installTouchControls($('#hud'))
const attackButton=$('#attack')
attackButton.onclick=e=>{
  if(!e.detail&&modal.hidden){cancelPath(game);game.attack()}
}
attackButton.onpointerdown=e=>{
  if(!modal.hidden||e.button!==0||attackId!==null)return
  attackId=e.pointerId
  cancelPath(game);attackButton.setPointerCapture(e.pointerId)
  attacking=true;game.attack()
}
attackButton.onlostpointercapture=attackButton.onpointerup=attackButton.onpointercancel=e=>{
  if(attackId===e.pointerId){attackId=null;attacking=false}
}
const stick=$('#joystick')
const walkingStick=headless?null:installWalkingStick(stick,()=>{
  releaseDrop()
  // A centered tap or a release between ticks produces no directional
  // step for the host to use to interrupt its own tap-to-walk route.
  if(cancelPath(game))online?.input(['cancelPath'])
},(x,y)=>{axis=[x,y]})
window.addEventListener('resize',()=>{view?.updateSize();if(view&&landing.hidden&&!modal.hidden)view.render(game,panelName==='speech')})
$('#region').append(el('span','blessing'))
$('#region .blessing').id='buff'
if(!headless)logo($('#logo'))
for(let i=0;i<38;i++){
  const ember=el('i')
  ember.style.left=Math.random()*96+'%'
  ember.style.animationDelay=-Math.random()*14+'s'
  ember.style.animationDuration=7+Math.random()*8+'s'
  $('#embers').append(ember)
}
let pendingLink=onlineHost?'':takeLink(),claiming=false
async function claim(link){
  if(online||claiming)return
  claiming=true
  try{
    await receiveCopy(link,validate,s=>{
      pendingLink=''
      dialog({title:'Copy world '+s.seed+'?',body:'Your desktop keeps its save. The two voyages continue separately.'+(hasSave?' Loading replaces your current solo save on this phone.':''),
        buttons:[['Cancel',()=>{}],['Load copy',()=>replaceGame(s)]]})
    },message=>dialog({title:mobileTitle,body:message,buttons:[['Try again',()=>openPanel('mobile')],['Close',()=>{}]]}))
  }finally{claiming=false}
}
let prev=0,lastHUD=0,meter
const touchFrames=new TouchFrames()
for(const event of ['pointerdown','keydown'])window.addEventListener(event,()=>touchFrames.wake(),{passive:true})
function simulate(dt){
  if(!landing.hidden||inFlight||!modal.hidden)return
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
}
let accumulated=0
function animate(now){
  requestAnimationFrame(animate)
  walkingStick?.check()
  if(online?.recovering||online?.updating){meter.reset();prev=now;return}
  // Keep the predicted game at most one second ahead of the host. Resume
  // on the next acknowledgement without simulating the network outage.
  if(online?.stalled){meter.sample(now,false);prev=now;return}
  if(!landing.hidden||document.hidden||inFlight||!modal.hidden){
    if(online&&!document.hidden&&(inFlight||panelName==='trials'||game.building)){
      accumulated+=Math.min(70,now-prev)
      while(accumulated>=stepMs&&!online.stalled&&(inFlight||panelName==='trials'||game.building)){
        online.input(['step',0,0,false])
        pilot.active?.step(stepMs/1000)
        accumulated-=stepMs
      }
    }
    meter.reset();prev=now;view.budget.reset();touchFrames.wake();return
  }
  if(view.quality===1&&now-prev<32)return
  if(!touchFrames.resting)view.frameTime(now-prev)
  const dt=Math.max(0,Math.min(.05,(now-prev)/1000))
  prev=now
  if(online){
    accumulated+=dt*1000
    while(accumulated>=stepMs&&!online.stalled){
      online.input(['step',axis[0],axis[1],attacking])
      simulate(stepMs/1000)
      accumulated-=stepMs
    }
  }else simulate(dt)
  $('#hud').inert=!!(game.fallen||game.victory)
  if(now-lastHUD>90){hud();lastHUD=now}
  // Only suppress redundant draws. Combat, movement, input and all game
  // clocks continue at the same cadence regardless of the display rate.
  if(view.touch&&view.quality>1&&!touchFrames.draw(now,game.walking||attacking||cutting||game.building||game.cd||game.hurt||game.dash||!game.canRest()))return
  view.render(game,panelName==='speech')
  if(game.building)drawBuild(game,view)
  meter.sample(now,true)
}
function run(){
  view=new View()
  game.s.muted=localStorage.getItem('ember:muted')==='true'
  installPlayback()
  setupHUD()
  meter=installPerformanceHud($('#performanceHud'),online,performanceHudEnabled)
  window.addEventListener('ember:performanceHud',event=>meter.show(event.detail))
  document.addEventListener('visibilitychange',meter.reset)
  hudLayout=installHudLayout($('#hud'))
  installReadouts($('#hud'),hudLayout.box)
  if(online){
    start()
    toast('World '+world)
  }else{
    showTitle();audio();hud()
    if(!onlineHost)prepareApp()
    if(pendingLink){
      if(deferClaim)openPanel('mobile')
      else claim(pendingLink)
    }
  }
  setInterval(()=>{if(!document.hidden)save()},4000)
  setInterval(audio,200)
  $('#loading').hidden=true
  requestAnimationFrame(animate)
}
if(headless){
  boot.mount=campaign=>{
    useStreetTerrain(boot.streetTerrain)
    useTradeRoutes(boot.tradeRoutes)
    view=new View()
    view.g=document.createElement('canvas').getContext('2d')
    game=Game.resume(campaign,event)
    setupHUD()
    start()
    return {
      get game(){return game},
      release,
      cancelPath:()=>cancelPath(game),
      viewport(w,h){view.w=w;view.h=h},
      dismiss(){if(!modal.hidden)directory?dismissMenus():close()},
      atlas(command){
        if(modal.hidden||!['map','ship'].includes(panelName)||inFlight||game.building||game.fallen||game.victory)return
        if(applyAtlasCommand(game,command)&&['travel','passage'].includes(command[1]))close()
      },
      pilot(name,x,y){pilot.active?.[name]?.(x,y)},
      step(x,y,held){
        if(pilot.active)return pilot.active.step(stepMs/1000)
        if(!modal.hidden&&panelName!=='trials'&&!inFlight)close()
        axis=[x,y];attacking=held;simulate(stepMs/1000)
        if(game.building){
          const focus=game.buildCamera||game.s
          view.ox=Math.round(view.w/2)-Math.round(focus.x)
          view.oy=Math.round(view.h*.53)-Math.round(focus.y)
          drawBuild(game,view)
        }
      },
      point(x,y,i,j,index,overlay){
        if(!canTarget()||Math.abs(i-game.s.i)>2||Math.abs(j-game.s.j)>2)return
        const cell=game.at(i,j,game.s.inside),point={x,y}
        cutting=null
        const match=overlay&&overlayTarget(game,point,cell)
        if(match)routeTo(game,...match)
        else routeTo(game,point,index<0?null:cell.objects[index],cell)
      }
    }
  }
}else if(online){
  landing.inert=true
  $('#hud').inert=true
  void online.join((seed,campaign,attachSurface)=>{
    // Only the server creates a pilot. Never start over on a missing save.
    validate(campaign)
    if(!campaign.journey||(campaign.campaign?.seed??campaign.seed)!==seed)throw Error('Invalid online campaign')
    game=Game.resume(campaign,event)
    attachSurface()
    run()
    recordControls(online.input,view)
  })
}else if(onlineHost){
  location.replace('/')
}else{
  game=initial()
  run()
}

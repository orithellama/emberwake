import {realmPanel} from './realm-panel.js'
import {counter,face} from './counter.js'
import {grimoire} from './grimoire.js'
import {activeTool,selected} from './disciplines.js'
import {supplies} from './professions.js'
import {rares,rareArt} from './scarcity.js'
import {adventurePanel,guard,sneak} from './adventure.js'
import * as mates from './companions.js'
import {startBuild,endBuild,drawBuild} from './build.js'
import {exploreSpace} from './space.js'
import {pointTo,follow,cancelPath} from './path.js'
import {mobileTitle,handheld,installed,prepareApp,homePanel,deferClaim} from './app.js'
import {phonePanel,receiveCopy,takeLink} from './mobile.js'
import {nightState,nightRules} from './night.js'
import {friends} from './friends.js'
import {moneyPanel} from './currency.js'
import {estatePanel} from './homestead.js'
import {upgradePanel} from './upgrades.js'
import {crownNote} from './crown.js'
import {Game,newGame,expandWorld,items,skills,skillLevel,recipes,nextXP,weapons} from './game.js'
import {fieldbook} from './wilds.js'
import {intro,ending,worlds,relics} from './lore.js'
import {areaName,distance} from './world.js'
import {gearPanel,card,gearInfo,equip,materials} from './gear.js'
import {mapPanel,galaxyPanel,updateMini} from './maps.js'
import {View} from './view.js'
import {actor} from './art/actors.js'
import {icon} from './art/icons.js'
import {unlock,mix,play,step,ambience} from './sound.js'
import {firePower,weather,nearbyWater} from './climate.js'
import {trophies} from './bosses.js'
import {fishPanel} from './fishing.js'
import {hangar,flight,shipNames} from './flight.js'
import {logo} from './art/logo.js'
import {contractNote} from './contracts.js'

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
    replaceGame(saved.seed===seed?saved:newGame(seed))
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
  if(!installed)link.target='_blank'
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
  try{localStorage.setItem(key,JSON.stringify(game.s));hasSave=true;return true}
  catch{toast('Storage unavailable. Export your save from Settings.')}
}
function toast(msg){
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
  release();modal.hidden=true;panelName='';panel.replaceChildren();save()
}
function event(type,value){
  if(type==='freeze')release()
  if(type==='panel')openPanel(value)
  if(type==='dialog')dialog(value)
  if(type==='sound')play(value)
  if(type==='step')step(value.surface,value.foot,value.speed,value.water)
  if(type==='toast')toast(value)
  if(type==='save')save()
  if(type==='arrive'){
    clearTimeout(arrivalTimer)
    $('#arrival').textContent=game.zone.shop||game.zone.cabin?'':value
    arrivalTimer=setTimeout(()=>$('#arrival').textContent='',1450)
  }
  if(type==='warp'){
    release();inFlight=true
    flight(game,()=>{inFlight=false;release()})
  }
}
function setupHUD(){
  for(const n of document.querySelectorAll('[data-icon]'))n.replaceChildren(icon(n.dataset.icon))
  for(const n of document.querySelectorAll('button[data-panel]'))n.onclick=()=>openPanel(n.dataset.panel)
  $('#guard').append(el('small','','R'))
  const nav=$('#nav')
  for(const [name,img,label,k] of [['realm','crown','Realm','L'],['inventory','bag','Backpack','B'],['grimoire','grimoire','Book of Magic','Y'],['journal','book','Journal','J'],['map','map','World map','M'],['friends','portal','Friends','P'],['settings','gear','Settings','Esc']]){
    const b=describe(btn('',()=>openPanel(name),'menu'),label+' ('+k+')')
    if(name==='grimoire')b.id='magicBook'
    b.append(icon(img),el('small','',k));nav.append(b)
  }
  $('#avatar').append(actor('hero'))
  for(let i=0;i<5;i++)$('#hearts').append(icon('heart'))
  buildBar()
}
const slots=['sword','axe','pick','potion','shroom','fire','bow']
const slotNames=['Sword','Wood axe','Pickaxe','Drink tonic','Eat shroom','Light campfire · 2 wood','Comet bow']
function buildBar(){
  const s=game.s
  $('#hotbar').replaceChildren()
  slots.slice(0,s.gear.bow?7:6).forEach((name,i)=>{
    const art=i===0||i===6?selected(s,i===6?'bow':s.style):null
    const b=describe(btn('',()=>{game.hot(i);save();hud()},'slot'),(art?.name||slotNames[i])+' ('+(i+1)+')')
    b.append(icon(art?.icon||name),el('small','',i+1),el('strong'))
    $('#hotbar').append(b)
  })
}
function hud(){
  const s=game.s
  const label=(id,text)=>{const a=$(id);if(a.textContent!==String(text))a.textContent=text}
  $('#energy span:first-child i').style.width=s.adventure.stamina+'%'
  $('#energy span:last-child i').style.width=s.adventure.mana+'%'
  $('#guard').classList.toggle('guarding',game.guardUntil>game.time)
  label('#level','Lv. '+s.level);label('#coin',s.bag.coin);label('#crystal',s.bag.crystal)
  label('#location',areaName(game.zone))
  $('#hud').classList.toggle('indoors',!!game.zone.shop||!!game.zone.cabin)
  const hour=Math.floor(s.minutes/60)%24,minute=Math.floor(s.minutes%60)
  label('#time','Day '+(Math.floor(s.minutes/1440)+1)+'  ·  '+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+'  ·  '+game.gravity+' g')
  const night=nightState(game)
  const buff=game.blessing?game.blessing.name+' · '+Math.ceil(game.blessing.until-s.minutes)+'m':''
  const warning=night.safe?(night.hunt&&night.fire===1?'Firelight':''):
    game.exposed>=nightRules.grace?'Night hunt · Seek fire':'Demons in '+Math.ceil(nightRules.grace-(game.exposed||0))+'s · Fire costs 2 wood'
  const barrier=game.blockedUntil>game.time?(game.barrier==='cliff'?'Cliff · Find steps or go around':'Deep water · Find a bridge'):''
  label('#buff',warning||barrier||buff||(s.adventure.stealth?'Sneaking':''))
  $('#buff').classList.toggle('danger',!night.safe)
  const sun=$('#clock i'),kind=hour>=6&&hour<19?'sun':'moon'
  if(sun.dataset.icon!==kind){sun.dataset.icon=kind;sun.replaceChildren(icon(kind))}
  const pinned=s.pin?.r===s.r&&!s.inside&&(!game.isPinnedHere()||s.pin.dispatch)
  label('#quest b',pinned?s.pin.dispatch?'Dispatch':'Following pin':'The Lost Letters')
  label('#objective',pinned&&s.pin.dispatch&&game.isPinnedHere()?'Find the mint diamond':pinned?'Pin  ·  '+s.pin.i+', '+(-s.pin.j):game.goal()[0])
  const boss=game.zone.objects.find(o=>!o.gone&&(o.champion||o.boss&&game.p.dungeon))
  $('#bossBar').hidden=!boss
  if(boss){
    label('#bossBar span',(boss.incident?'Orchard Reaver':boss.champion?'Vault sentinel':game.w.boss)+'  ·  '+(boss.warning?trophies[s.r].attack:boss.hp+' / '+boss.max))
    $('#bossBar i').style.width=100*boss.hp/boss.max+'%'
  }
  $('#xp i').style.width=(s.xp/nextXP(s)*100)+'%'
  const health=s.hp/game.max*5
  Array.from($('#hearts').children).forEach((h,i)=>{
    h.style.filter=health<=i?'brightness(.31) saturate(.4)':health<i+1?'brightness(.72)':''
  })
  $('#player').title=s.hp+' / '+game.max+' HP  ·  '+s.xp+' / '+nextXP(s)+' XP'
  $('#region').title=game.ground+'  ·  '+weather(s)
  if($('#hotbar').children.length!==(s.gear.bow?7:6))buildBar()
  Array.from($('#hotbar').children).forEach((b,i)=>{
    b.classList.toggle('active',i===s.slot)
    const n=i===3?s.bag.potion:i===4?s.bag.shroom:i===5?Math.floor(s.bag.wood/2):''
    if(b.lastChild.textContent!==String(n))b.lastChild.textContent=n
  })
  const prompt=$('#prompt'),act=game.action
  if(prompt.dataset.act!==act){
    prompt.dataset.act=act;prompt.replaceChildren()
    if(act)prompt.append(el('kbd','','E'),document.createTextNode(act))
  }
  $('#dodge').style.opacity=game.dashCD?'.5':'1'
  const tool=s.slot===6?activeTool(s):s.style,art=selected(s,tool)
  const kit=art.id+'/'+s.arts[s.style]+'/'+s.arts.bow
  if($('#switch').dataset.style!==kit){
    $('#switch').dataset.style=kit
    $('#special').title='F · '+art.special
    $('#attack').title=art.name
    for(const [id,img] of [['switch',art.icon],['special',({sword:'star',gun:'fire',staff:'moon',bow:'spark'})[tool]],['blink','portal'],['attack',art.icon]]){
      const b=$('#'+id)
      b.querySelector('canvas')?.remove()
      b.prepend(icon(img))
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
  clearTimeout(timer);$('#toast').textContent=''
  if(game.building)endBuild()
  release();modal.hidden=false;panelName=id
  modal.dataset.panel=id
  const h=el('header'),body=el('section','body')
  const heading=el('h2','',title);heading.id='heading'
  h.append(heading,describe(btn('×',close,'close'),'Close'))
  panel.replaceChildren(h,body)
  if(document.activeElement?.matches(':focus-visible'))h.lastChild.focus({preventScroll:true})
  return body
}
function dialog({title,body,buttons,treasure,speaker,shop}){
  if(shop)return counter(game,shell(shop.place,'trade'),{btn,openPanel,close},{shop,speaker,buttons})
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
    $('#heading').prepend(actor('chest',1))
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
    const buttons=[]
    for(const item of loot){
      const box=card(item)
      const b=btn('Equip',()=>{
        equip(game,item.id);buttons.forEach(update=>update())
      })
      const refresh=()=>{
        b.disabled=game.s.level<item.level||game.s.armory.equipped[item.slot]===item.id
        b.textContent=game.s.level<item.level?'Lv. '+item.level:b.disabled?'Equipped':'Equip'
      }
      buttons.push(refresh);refresh();box.append(b);n.append(box)
    }
    if(treasure.relic)n.append(row('relic',treasure.relic.name,treasure.relic.description))
  }else if(speaker){
    for(const line of body.split('\n\n'))n.append(el('p','',line))
  }else n.append(el('p','',body))
  const options=el('div',speaker?'responses':'actions')
  for(const [name,fn] of buttons||[['Continue',()=>{}]]){
    const b=btn(name,()=>{if(b.isConnected){close();fn()}},speaker?'reply':'action primary')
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
  const n=el('div','tabs')
  for(const [id,title] of entries)n.append(btn(title,()=>openPanel(id),id===panelName?'current':''))
  body.append(n)
}
function build(){
  close();startBuild(game,view)
}
function launch(){
  if(!game.canRest()||game.s.inside&&!game.zone.cabin){
    dialog({title:'Launch from safety',body:'Go outdoors or board your ship and move away from enemies before takeoff.'})
    return
  }
  close();inFlight=true
  exploreSpace(game,()=>{inFlight=false;release();game.advanceWorld();save()})
}
const titles={realm:'Realm',professions:'Professions',domain:'My domain',adventure:'Survival',council:'War & trade',companions:'Companions',mobile:mobileTitle,friends:'Friends & servers',estate:'Town & respawn',money:'Wallet & exchange',upgrades:'Engineering',inventory:'Backpack',armory:'Armory',skills:'Character',craft:'Crafting',relics:'Keepsakes',journal:'The Lost Letters',letters:'Postbag',settings:'Emberwake',map:'Star chart',trade:'Market',ship:'Moth  ·  Warp deck',controls:'Field guide'}
function openPanel(id){
  const s=game.s, w=game.w
  const body=shell(({grimoire:'Book of Magic',hangar:'Ship hangar',fish:'Fishing & cooking',ship:shipNames[s.shipIndex]+'  ·  Warp deck'})[id]||titles[id],id)
  const say=text=>body.append(el('p','',text))
  const title=text=>body.append(el('h3','',text))
  const action=(label,fn,main=false)=>btn(label,fn,main?'action primary':'action')
  const inventory=[['inventory','Items'],['armory','Gear'],['craft','Craft'],['skills','Skills'],['relics','Relics'],['fish','Fish'],['hangar','Ships'],['money','Wallet'],['estate','Town']]
  if(inventory.some(([k])=>k===id))tabs(body,inventory)
  if(id==='trade')counter(game,body,{btn,openPanel,close})
  if(id==='grimoire')grimoire(game,body,{btn,close,openPanel})
  if(['realm','domain','council','professions'].includes(id))realmPanel(id,game,body,{el,row,tabs,action,show:openPanel,close,build,launch})
  if(id==='companions')mates.companionPanel(game,body,()=>openPanel('companions'),close)
  if(id==='adventure')adventurePanel(game,body,()=>openPanel('adventure'),close)
  if(id==='armory')gearPanel(game,body,()=>openPanel('armory'))
  if(id==='fish')fishPanel(game,body,()=>openPanel('fish'),close)
  if(id==='hangar'){
    const bar=el('div','actions')
    bar.append(action('Free flight',launch,true),action('Ship upgrades',()=>openPanel('upgrades'),true))
    if(!s.inside&&s.upgrades.core)bar.append(action('Board remotely',()=>{close();game.board()}))
    body.append(bar)
    hangar(game,body,()=>openPanel('hangar'))
  }
  if(id==='upgrades')upgradePanel(game,body,()=>openPanel('upgrades'))
  if(id==='estate'){
    const bar=el('div','actions')
    bar.append(action('Build mode',build,true),action('My domain',()=>openPanel('domain')))
    body.append(bar)
    estatePanel(game,body,()=>openPanel('estate'),close)
  }
  if(id==='money')moneyPanel(game,body,()=>openPanel('money'))
  if(id==='friends')party.panel(body)
  if(id==='mobile'){
    if(handheld)homePanel(body,pendingLink,claim,loadSave)
    else phonePanel(body,hasSave&&!party.connected?game.s:null,()=>openPanel('mobile'))
  }
  if(id==='inventory'){
    const grid=el('div','grid')
    for(const [k,item] of Object.entries(items)){
      const n=el('div','item');n.append(icon(k),el('span','',item+' × '+s.bag[k]));grid.append(n)
    }
    body.append(grid)
    const actions=el('div','actions')
    for(const [index,name] of [[3,'Drink tonic'],[4,'Eat shroom']])actions.append(action(name,()=>{game.hot(index);close()}))
    body.append(actions)
    actions.append(action('Build mode',build,true),action('Realm',()=>openPanel('realm')),action('Survival',()=>openPanel('adventure')))
    const stores=supplies(s)
    if(stores.length||Object.keys(rares).some(id=>s.drops[id])){
      title('Workshop & rare finds')
      for(const [id,r] of Object.entries(rares))if(s.drops[id]){
        const n=row('',r.name+' × '+s.drops[id],r.source)
        n.prepend(rareArt(id));body.append(n)
      }
      for(const o of stores)body.append(row(o.art,o.name+' × '+o.n,o.use))
    }
    title('Equipment')
    body.append(action('Book of Magic',()=>openPanel('grimoire'),true))
    for(const type of ['sword','gun','staff','bow']){
      if(type==='bow'&&!s.gear.bow)continue
      const art=selected(s,type),name=art.id==='sword'?weapons[s.gear.blade]:art.name
      const ready=(s.slot===0||s.slot===6)&&activeTool(s)===type
      body.append(row(art.icon,name,game.damageFor(type,art)+' damage · '+art.special,action(ready?'Ready':'Select',()=>{
        if(type==='bow')s.slot=6
        else{s.style=type;s.slot=0}
        close()
      })))
    }
    body.append(row('axe','Wood axe','Cut trees and collect logs'),row('pick','Pickaxe','Mine ore and aether'))
    for(const k of ['shield','boots','warp'])if(s.gear[k])body.append(row(k,recipes.find(o=>o.id===k).title,'Equipped'))
  }
  if(id==='skills'){
    body.append(action('Professions',()=>openPanel('professions'),true),action('Survival',()=>openPanel('adventure')))
    title('Courier  ·  Level '+s.level)
    say(s.hp+' / '+game.max+' HP   ·   '+s.xp+' / '+nextXP(s)+' XP   ·   '+s.kills+' foes slain')
    const skillRow=(art,name,xp)=>{
      const level=skillLevel(xp),next=24*level**2,base=24*(level-1)**2
      const goal=level===99?'Mastered':(next-xp)+' XP to Lv. '+(level+1)
      const n=row(art,name+' · Lv. '+level,xp+' XP · '+goal)
      const meter=el('div','meter'),fill=el('i')
      const pct=level===99?100:Math.floor(100*(xp-base)/(next-base))
      fill.style.width=pct+'%'
      meter.setAttribute('role','progressbar')
      meter.setAttribute('aria-label',name)
      meter.setAttribute('aria-valuenow',pct)
      meter.setAttribute('aria-valuetext',goal)
      meter.append(fill)
      n.querySelector('.info').append(meter)
      body.append(n)
    }
    for(const [k,name] of [['sword','Swordsmanship'],['gun','Archery'],['staff','Magic']]){
      skillRow(k,name,s.mastery[k])
    }
    Object.keys(skills).forEach((k,i)=>skillRow(['sword','axe','pick','fire','hammer','shroom'][i],skills[k],s.skill[k]))
    skillRow('fish','Fishing',s.fishing.xp)
    skillRow('fire','Cooking',s.fishing.cooking)
    say('Every five gathering levels adds one extra resource, up to three extra. Each courier level raises damage and health.')
  }
  if(id==='craft'){
    for(const rec of recipes){
      const lock=game.blocked(rec)
      const craft=action(lock==='Equipped'||lock==='Fully upgraded'?'Done':'Craft',()=>{
        const pos=body.scrollTop;game.craft(rec.id);openPanel('craft');panel.lastChild.scrollTop=pos
      },!lock)
      craft.disabled=!!lock
      const n=row(rec.icon,rec.id==='blade'?(weapons[s.gear.blade+1]||weapons[3]):rec.title,rec.desc,craft)
      const cost=Object.entries(rec.cost).map(([k,v])=>items[k]+' '+s.bag[k]+'/'+v).join(' · ')
      n.querySelector('.info').append(el('div','price',lock&&lock!=='Missing materials'?lock:cost))
      body.append(n)
    }
  }
  if(id==='journal'||id==='letters'){
    tabs(body,[['journal','Quest'],['letters','Letters'],['controls','Guide']])
    if(id==='journal'){
      title(game.goal()[0])
      if(s.ended)say(ending)
      else{
        const p=game.p
        say(!p.letter?'Follow the gold arrow to '+w.village+'. Look for an envelope outside the house.':!p.cave?'Enter the cave at Crystal Hollow. Answer the shrine’s riddle.':!p.dungeon?'Take the stairs at Warden’s Gate and solve the second seal.':!p.boss?'Defeat the guardian in the dungeon. '+trophies[s.r].cue:!s.gear.warp?'Mine star ore and chop trees. Open Craft in your backpack to fix the warp drive.':'Return to the landing site and board '+shipNames[s.shipIndex]+'.')
      }
      const travel=el('div','actions')
      travel.append(action('Open map',()=>openPanel('map'),true),action('Fieldbook',()=>fieldbook(game)),wiki())
      body.append(travel)
      if(!s.inside&&!s.i&&!s.j)say('The paved road north of your ship leads to town. Look for an inn with a mug above the door.')
      title(w.village+'  ·  Errand')
      say(contractNote(game))
      title('The Black Post')
      say(crownNote(game))
      say('Take the shuttle east of the palace to visit Vesper.')
      if(!s.inside)body.append(action('Pin capital',()=>{
        const [i,j]=game.goals.city
        s.pin={r:s.r,i,j}
        close();toast(game.isPinnedHere()?'You’re in the capital':w.town+' marked on your map')
      }))
      title('Moth’s last voyage')
      say(intro)
      worlds.forEach((v,i)=>body.append(row(s.progress[i].boss?'star':'portal',v.name,s.progress[i].boss?v.sigil+' recovered':v.subtitle)))
    }else{
      if(!s.progress.some(p=>p.letter))say('The postbag is empty. Your first letter waits in '+worlds[0].village+'.')
      s.progress.forEach((p,i)=>{if(p.letter){const l=worlds[i].letter;title(l.title);say(l.body+'\n— '+l.from)}})
    }
  }
  if(id==='relics'){
    title('Guardian trophies  ·  '+s.progress.filter(p=>p.boss).length+' / 4')
    trophies.forEach((v,i)=>body.append(row(v.icon,v.name,s.progress[i].boss?'Active  ·  '+v.power:'Defeat '+worlds[i].boss+'  ·  '+v.power)))
    title(s.relics.length+' / 12 recovered')
    say('Three treasures lie in each realm. Search the landing site, cave and dungeon.')
    relics.forEach((v,i)=>body.append(row('relic',s.relics.includes(i)?v.name:'Unknown relic',s.relics.includes(i)?v.description:worlds[Math.floor(i/3)].name)))
  }
  if(id==='map')mapPanel(game,body,close)
  if(id==='ship'){
    body.append(action('Free flight',launch,true))
    galaxyPanel(game,body,close)
  }
  if(id==='settings'){
    title('The Lost Letters')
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
    quality.id='qualityRow';body.append(quality)
    if(q>1){
      const {automatic,detail}=view.budget
      body.append(row('gear','Adaptive graphics',automatic?'Now on '+['Low','High','Ultra'][detail-1]+' · Adjusts to frame rate':'Keep selected quality',action(automatic?'Auto':'Fixed',()=>{
        localStorage.setItem('ember:adaptive',automatic?'off':'on')
        view.updateSize()
        if(landing.hidden)view.render(game)
        openPanel('settings')
      })))
    }
    if(!installed&&document.fullscreenEnabled){
      body.append(row('compass','Landscape view','Use the entire screen',action(document.fullscreenElement?'Exit':'Fullscreen',async()=>{
        if(document.fullscreenElement){await document.exitFullscreen();return}
        try{await document.documentElement.requestFullscreen();close()}catch{toast('Fullscreen is unavailable in this browser');return}
        try{await screen.orientation.lock('landscape')}catch{}
      })))
    }
    body.append(row(s.muted?'mute':'sound','Audio',s.muted?'Muted':'Music and effects',action(s.muted?'Unmute':'Mute',()=>{mute();openPanel('settings')})))
    body.append(row('map','View size','Change the camera zoom',action((+(localStorage.getItem('ember:zoom')||1)*100).toFixed(0)+'%',()=>{
      const values=[1,1.2,.85],v=values[(values.indexOf(+(localStorage.getItem('ember:zoom')||1))+1)%values.length]
      localStorage.setItem('ember:zoom',v);view.updateSize();if(landing.hidden)view.render(game);openPanel('settings')
    })))
    body.append(row('book','Field guide','Controls and objectives',action('Read',()=>openPanel('controls'))))
    body.append(row('relic','Illustrated wiki','Items, creatures, worlds and guides',wiki()))
    if(!party.connected)body.append(row('compass',handheld?'Home Screen':'Same Wi-Fi',installed?'Transfer a world':handheld?'Play as an app':'Play on your phone',action(mobileTitle,()=>openPanel('mobile'))))
    body.append(row('portal','Friends & servers','Join a private world',action('Friends',()=>openPanel('friends'))))
    if(!landing.hidden){
      body.append(action('Import save',loadSave),action('Back',close,true))
      return
    }
    title('World '+s.seed)
    say('Progress saves automatically in this browser. Export a copy to move it to another device.')
    const actions=el('div','actions')
    actions.append(action('Save now',()=>{if(save())toast('Saved on this device')}),action('Export',downloadSave))
    if(!party.connected)actions.append(action('Import',loadSave))
    actions.append(action('Main menu',()=>{if(party.connected)return party.leave();close();showTitle()}))
    body.append(actions)
    if(localStorage.getItem('emberwake:backup:islands')){
      body.append(row('map','Island backup','Export your original, pre-migration save.',action('Export backup',()=>{
        downloadSave(JSON.parse(localStorage.getItem('emberwake:backup:islands')))
      })))
    }
  }
  if(id==='controls'){
    title('Explore')
    say('Press Z for Build mode. Click or tap to walk. Select a person, object or enemy to approach and interact, harvest or fight. Move manually to stop. Wade in pale water. For deep channels, follow the shore to a bridge. Open Realm with L to track events, train professions, build camps and launch into free flight.')
    say('Take the north road from your ship to reach town. Approach a shop door and press E to step inside. Talk to the shopkeeper at the back. The south exit leads back outside.')
    say('Tap water or use E by the shore to cast up to three lines. Leave them to fish while you travel. Cook your catch by a campfire. Find your tackle, fleet and guardian trophies in the backpack.')
    say('Move with WASD, arrow keys or the left thumbstick. Follow the gold arrow to the next objective. Press E or tap the action prompt near a person, treasure, tree or doorway.')
    title('Survive')
    say('R guards and parries. V toggles sneaking. X opens survival and spells. Hold Space or the sword button to attack nearby foes. Shift or the boots button dodges. Hold E or the action prompt for four or five chops to fell a tree. You can also equip an axe or pickaxe and hold attack.')
    say('Open the Book of Magic with Y to choose weapons and spells. Q cycles melee, shooting and magic. Use slot 7 for a crafted bow. F uses the equipped special. T teleports you forward. Low gravity slows projectiles and attacks.')
    say('Night hunters appear in the wild after 12 seconds outside firelight, from 20:00 until 05:00. Light a fire with 2 heartwood using slot 6. Stay near it or return to a settlement to banish them. Rain dims the light but the coals still protect you.')
    title('Travel')
    say('At the helm, select a planet. Steer between comets with WASD, hold Space to shoot and use Shift to dash. On a phone, use the flight stick, Fire and Dash. Disable all three ships, board, cross both relays and reach the treasury.')
    say('Search quarries and ruins beyond the city for five-floor expeditions. Clear each floor to reach the next seal. You can always leave through the map.')
    say('Use 1–7 or the quick slots to change tools, heal and make camp. Rest by a fire to recover and set a checkpoint. Visit a striped stall to trade.')
    say('Open M to set a pin. Follow the mint arrow until you reach that region. Light the purple waystones to fast travel. Recall takes you back to your ship. Investigate mint question marks to fill your fieldbook.')
    say('B opens your backpack. C opens crafting. J opens your journal. Esc pauses or closes a menu. Tap your portrait to see skill levels.')
    say('U opens town building and checkpoints. P opens Friends. Board your ship with E and walk north to the helm. Lower gravity makes you a little faster and extends dodges.')
    body.append(action('Read the story',()=>openPanel('journal')),wiki())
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
    if(k==='continent'&&s[k]===undefined)continue
    if(typeof s[k]!==typeof v||typeof v==='number'&&(!Number.isFinite(s[k])||Math.abs(s[k])>1e10))throw Error()
  }
  if(!valid(s.r,0,3)||!valid(s.dir,0,3)||!valid(s.slot,0,6)||!valid(s.level,1,1e5)||!valid(s.gear?.blade,0,3))throw Error()
  if(!Array.isArray(s.progress)||s.progress.length!==4||!s.progress.every(obj)||!Array.isArray(s.relics)||s.relics.some(k=>!valid(k,0,11)))throw Error()
  for(const k of ['gear','bag','skill','camps','seen','changes'])if(!obj(s[k]))throw Error()
  for(const k of ['waystones','chops','discoveries'])if(s[k]!==undefined&&!obj(s[k]))throw Error()
  const tile=o=>obj(o)&&valid(o.r,0,3)&&valid(o.i,-1e7,1e7)&&valid(o.j,-1e7,1e7)
  if(s.pin&&!tile(s.pin))throw Error()
  if(s.threshold&&!tile(s.threshold))throw Error()
  for(const k of ['bag','skill'])for(const name of Object.keys(newGame(0)[k]))if(!valid(s[k][name],0,1e9))throw Error()
  const coord=o=>obj(o)&&Number.isFinite(o.x)&&Math.abs(o.x)<=280&&Number.isFinite(o.y)&&Math.abs(o.y)<=220
  for(const o of Object.values(s.waystones||{}))if(!tile(o)||!coord(o))throw Error()
  if(s.berth&&(!tile(s.berth)||!coord(s.berth)))throw Error()
  if(s.respawn&&!tile(s.respawn))throw Error()
  for(const pos of [s,...(s.respawn?[s.respawn]:[])])if(!coord(pos)||!/^(|moon|cabin|cave|dungeon|deep[1-5]|room-(inn|forge|tower|house|bakery|library|chapel|guild))$/.test(pos.inside)||!valid(pos.i,-1e7,1e7)||!valid(pos.j,-1e7,1e7))throw Error()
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
  ambience(landing.hidden?weather(s):'off',game.time,landing.hidden?nearbyWater(game):'')
}
const shortcuts={y:'grimoire',l:'realm',x:'adventure',p:'friends',u:'estate',b:'inventory',i:'inventory',g:'armory',j:'journal',m:'map',c:'craft',k:'skills',escape:'settings',h:'controls'}
window.addEventListener('keydown',e=>{
  if(inFlight||game.building||game.fallen||game.victory)return
  if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches?.('input,textarea,select'))return
  const k=e.key.toLowerCase()
  if((k===' '||k.startsWith('arrow'))&&modal.hidden&&landing.hidden)e.preventDefault()
  if(e.repeat)return
  unlock()
  if(!landing.hidden){
    if(k==='escape')modal.hidden?openPanel('settings'):close()
    else if(modal.hidden&&k==='enter'&&!e.target.closest('button'))start()
    return
  }
  if(panelName==='speech'){
    if(k==='escape')close()
    else if(/^[1-9]$/.test(k))panel.querySelector('.reply[data-key="'+k+'"]')?.click()
    else if((k===' '||k==='enter')&&!e.target.closest('button'))panel.querySelector('.reply:only-child')?.click()
    else return
    e.preventDefault()
    return
  }
  if(shortcuts[k]){
    e.preventDefault()
    if(!modal.hidden&&(k==='escape'||panelName===shortcuts[k]))close()
    else if(modal.hidden||panelName!=='dialog')openPanel(shortcuts[k])
    return
  }
  if(!modal.hidden)return
  keys.add(k)
  if(['e',' ','shift','t','f'].includes(k))cancelPath(game)
  if(k==='r')guard(game)
  if(k==='v')sneak(game)
  if(k==='z')build()
  if(k==='e')interact()
  if(k===' ')game.attack()
  if(k==='shift')game.dodge()
  if(k==='q')game.changeStyle()
  if(k==='t')game.blink()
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
modal.addEventListener('click',e=>{if(e.target===modal)close()})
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
$('#blink').onclick=()=>game.blink()
$('#special').onclick=()=>game.special()
$('#scene').onpointerdown=e=>{
  if(!modal.hidden||!landing.hidden||game.fallen||game.victory||game.building||inFlight||e.button!==0||!e.isPrimary||!view.list)return
  cutting=null
  pointTo(game,...view.pick(game,e))
}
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

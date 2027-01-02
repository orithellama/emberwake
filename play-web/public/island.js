import {islandArrival} from './island-arrival.js'
import {icon} from './art/icons.js'
import {islandScene} from './art/rookery.js'
import {gameKey} from './game-keys.js'
import {installWalkingStick} from './touch-controls.js'
import {scoreSkills} from './score-skills.js'
import {near,speed,tickMs,bits,objective,tickIsland,islandField,cutsAt} from './island-rules.js'
import {stations,supplies,currentTask} from './island-lessons.js'
import {renderMenu} from './island-menus.js'
import {play,unlock} from './sound.js'

function el(tag,cls='',text=''){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text)node.textContent=text
  return node
}
function button(label,art,click,cls=''){
  const b=el('button',cls)
  if(art)b.append(icon(art))
  if(label)b.append(el('span','',label))
  b.onclick=click
  return b
}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const portrait=()=>matchMedia('(pointer:coarse) and (orientation:portrait)').matches
const touchDevice=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const directions={a:[-1,0],d:[1,0],s:[0,1],w:[0,-1],arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}

const menus={b:'Bag',i:'Bag',k:'Skills',g:'Gear',j:'Journal',c:'Craft',u:'Settlement',m:'Map',n:'Companions',p:'Party'}
const menuKey={Bag:'B',Skills:'K',Gear:'G',Workshop:'J',Craft:'C',Settlement:'U',Map:'M',Companions:'N',Party:'P'}
const contextual=new Set(['Bank','Shop','Ship'])
const labels={Bag:'Backpack',Ship:'Ship',Shop:'Shop',Bank:'Bank'}
const holdKeys={' ':bits.attack,e:bits.use,shift:bits.dodge,r:bits.guard}
const actionNames={axe:'chop',pick:'mine',bow:'bow',staff:'magic',sword:'swing',shield:'block'}
const tools=['sword','axe','pick','potion','shroom','fire','bow','book']

export async function visitIsland({rpc,hero,landing,firstVisit,leave,signal}){
  let entering=firstVisit
  let finish
  const graduation=new Promise(resolve=>{finish=resolve})
  const touch=touchDevice(),keys=new Set(),held=new Map()
  let state=structuredClone(landing),task=currentTask(state),confirmed=landing
  let frame,last,accumulator=0,axis=[0,0],walking=false,target,control='',quantity=1,pressed=0
  let action='',actionUntil=0,working,swing=0,noticeTimer,saveTimer,slotTimer,arrived
  let frames=[],pending=false,committing=false
  const root=el('section','isle')
  root.setAttribute('aria-label','Gullwake Isle tutorial')
  const canvas=el('canvas','isleScene'),hud=el('div','isleSafe')
  canvas.setAttribute('aria-label','Gullwake Isle. Select the gold marker to approach the next objective.')
  const chapter=el('div','isleChapter'),progress=el('div','isleProgress'),heading=el('div')
  const hp=el('span','isleHP'),mp=el('span','isleMP'),vitals=el('div','isleVitals')
  vitals.append(hp,mp)
  chapter.append(heading,progress,vitals)
  const dock=el('div','isleDock')
  const route=button('Route','book',()=>open('Journal'),'isleRoute')
  dock.append(button('','bag',()=>open('Bag')),button('','map',()=>open('Map')),route,button('Worlds',null,leave))
  dock.children[0].ariaLabel='Backpack'
  dock.children[1].ariaLabel='Map'
  const mission=button('','',approach,'isleMission'),description=el('div'),title=el('strong'),hint=el('small')
  description.append(title,hint)
  mission.setAttribute('aria-live','polite')
  const stick=el('div','isleStick')
  stick.append(el('span'))
  const card=el('section','isleCard'),notice=el('div','isleNotice')
  notice.setAttribute('role','status')
  card.tabIndex=-1
  card.hidden=notice.hidden=true
  const bar=el('div','isleBar'),actions=el('div','isleActions')
  const use=button('','',null,'isleUse'),attack=button('','',null,'isleAttack')
  const secondary=el('div','isleSecondary')
  actions.append(secondary,use,attack)
  const playHUD=el('div','islePlay')
  playHUD.append(mission,bar,actions,stick)
  hud.append(chapter,dock,playHUD,card,notice)
  root.append(canvas,hud)
  document.querySelector('#world').append(root)
  const scene=islandScene(canvas,stations,hero)
  const muted=localStorage.getItem('ember:muted')==='true'
  function sound(id){if(!muted)play(id)}
  function activate(){if(!muted)unlock()}
  root.addEventListener('pointerdown',activate,true)
  const controls=installWalkingStick(stick,()=>{target=null},(u,v)=>{axis=[u,v]},signal)
  stick.hidden=!touch
  function stop(){
    target=null
    keys.clear()
    held.clear()
    clearTimeout(slotTimer)
    controls.reset()
    walking=false
    pressed=0
    control=''
    quantity=1
  }
  function toast(text,art='compass'){
    clearTimeout(noticeTimer)
    notice.replaceChildren(icon(art),el('span','',text))
    notice.hidden=false
    noticeTimer=setTimeout(()=>notice.hidden=true,1850)
  }
  function close(){
    if(arrived)return
    card.hidden=true
    card.replaceChildren()
    dock.hidden=playHUD.hidden=false
    canvas.focus({preventScroll:true})
  }
  function open(menu){
    if(committing||arrived)return
    if(task.menu===menu&&!near(state,objective(state)))return toast('Stand beside the gold marker first.')
    stop()
    notice.hidden=dock.hidden=playHUD.hidden=true
    card.hidden=false
    card.ariaLabel=menu
    renderMenu(card,state,task,menu,(op,n)=>{
      close()
      control='menu:'+op
      quantity=n
    },close)
    card.focus({preventScroll:true})
  }
  function approach(){
    if(committing||!card.hidden)return
    const o=objective(state)
    if(!o)return
    const beside=['tree','ore','fire','cow','slime','target','fish','guardian'].includes(o.kind)
    const side=o.x>550||o.x===208?-1:o.x===236||o.x===492?1:state.x<o.x?-1:1
    const offset=beside?side*20:0
    target={x:clamp(o.x+offset,62,state.sailing?728:578),
      y:clamp(o.y+(task.move||task.id==='vault'?0:beside?7:16),66,state.sailing?175:350)}
  }
  function interact(){
    if(task.menu&&contextual.has(task.menu))return open(task.menu)
    pressed|=bits.use
  }
  function keydown(e){
    if(entering)return
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const key=gameKey(e).toLowerCase()
    if(!key||key==='tab')return
    if(arrived){
      if(key==='enter')finish(arrived)
      return
    }
    if(!card.hidden){
      if(key==='escape')close()
      return
    }
    if(key===' '||key.startsWith('arrow'))e.preventDefault()
    if(e.repeat||committing)return
    activate()
    if(Object.hasOwn(directions,key)){target=null;keys.add(key)}
    else if(key==='escape')open('Journal')
    else if(Object.hasOwn(menus,key))open(key==='j'&&task.menu==='Workshop'?'Workshop':menus[key])
    else if(Object.hasOwn(holdKeys,key)){
      if(key==='e')interact()
      else pressed|=holdKeys[key]
      if(card.hidden)keys.add(key)
    }else if(/^[1-8qv]$/.test(key))control=key
  }
  // A mobile browser can synthesize a click on the next control when a
  // held tool disappears before the finger lifts. These buttons act on
  // pointerdown and never need a compatibility click.
  hud.addEventListener('touchstart',e=>{
    if(e.cancelable&&e.target.closest('button[data-hold],.isleStick,[data-slot="5"]')&&
      (!e.target.closest('[data-slot]')||task.id==='pin'))e.preventDefault()
  },{passive:false})
  function hold(b,bit,whenDown){
    b.dataset.hold=''
    b.oncontextmenu=e=>e.preventDefault()
    b.onpointerdown=e=>{
      if(e.button!==0||committing)return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      if(whenDown)whenDown()
      else pressed|=bit
      if(card.hidden)held.set(e.pointerId,bit)
    }
    b.onpointercancel=b.onpointerup=b.onlostpointercapture=e=>held.delete(e.pointerId)
    b.onclick=e=>{if(!e.detail&&!committing)whenDown?whenDown():pressed|=bit}
  }
  hold(attack,bits.attack)
  hold(use,bits.use,interact)
  function slot(n){
    const b=button('','',()=>{control=String(n)})
    b.dataset.slot=n
    if(n===5){
      b.oncontextmenu=e=>{
        e.preventDefault()
        if(task.id==='pin')open('Hotbar')
      }
      b.onpointerdown=e=>{
        if(e.pointerType!=='touch'||task.id!=='pin')return
        b.setPointerCapture(e.pointerId)
        slotTimer=setTimeout(()=>open('Hotbar'),510)
      }
      b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>clearTimeout(slotTimer)
    }
    return b
  }
  const slots=tools.map((_,i)=>slot(i+1))
  bar.append(...slots)
  const cycle=button('Q','grimoire',()=>control='q')
  cycle.ariaLabel='Switch weapon'
  const sneak=button('V','boots',()=>control='v')
  sneak.ariaLabel='Sneak'
  const dodge=button(touch?'Roll':'Shift','boots')
  const guard=button(touch?'Guard':'R','shield')
  hold(dodge,bits.dodge)
  hold(guard,bits.guard)
  const menu=button('','',()=>open(task.menu),'isleOpen')
  secondary.append(menu,sneak,cycle,dodge,guard)
  function paintTask(){
    task=currentTask(state)
    const site=stations[state.station]
    const copy=el('div')
    copy.append(el('small','','Gullwake Isle  ·  '+(state.station+1)+' / '+stations.length),el('strong','',site.title))
    heading.replaceChildren(icon(site.icon),copy)
    progress.replaceChildren(...stations.map((_,i)=>el('i',i<state.station?'cleared':i===state.station?'current':'')))
    mission.replaceChildren(icon(task.icon),description)
    title.textContent=task.title
    root.dataset.task=task.id
    root.dataset.step=state.station+'-'+state.step
    const context=contextual.has(task.menu)
    use.hidden=!!(task.fight||task.move||task.slot||task.menu&&!context||task.id==='vault')
    if(!use.hidden)use.replaceChildren(icon(task.icon),el('span','',(touch?'':'E · ')+(task.verb||task.menu)))
    attack.hidden=!task.fight||['dodge','guard'].includes(task.id)
    dodge.hidden=!['vault','dodge','counter','sentries'].includes(task.id)
    guard.hidden=!['guard','counter','sentries'].includes(task.id)
    sneak.hidden=task.id!=='ambush'
    cycle.hidden=!['volley','pistol','air','ambush','counter','sentries'].includes(task.id)
    menu.hidden=!task.menu||context||task.menu==='Hotbar'
    if(!menu.hidden){
      menu.dataset.menu=task.menu
      menu.replaceChildren(icon(task.icon),el('span','',(touch?'':menuKey[task.menu]+' · ')+(labels[task.menu]||task.menu)))
    }
    for(const [i,b] of slots.entries()){
      const art=i===4&&state.pinned?'manaPotion':tools[i]
      b.replaceChildren(icon(art),el('span','',String(i+1)))
      b.ariaLabel='Slot '+(i+1)+' · '+art
      const count=i===4&&state.pinned?state.bag.manaPotion:i===5?Math.floor((state.bag.wood||0)/2):0
      if(count)b.append(el('b','',String(count)))
      b.classList.toggle('suggest',task.slot===i+1||task.id==='pin'&&i===4||task.id==='volley'&&i===6||task.id==='air'&&i===7)
      b.disabled=i===3||i===4&&!state.pinned&&task.id!=='pin'||i===6&&!state.bag.bow
    }
    refresh()
  }
  function guide(o,close){
    const id=task.id
    if(id==='vault'&&near(state,o,54))return touch?'Tap Roll to reach the wreck':'Press Shift to roll to the wreck'
    if(id==='dodge'||id==='guard'){
      const key=id==='guard'?touch?'Guard':'R':touch?'Roll':'Shift'
      if(near(state,o,90))return state.combat?.windup?'Now! '+key:'Use '+key+' during the red warning'
    }
    if(!close||task.move)return task.move?(touch?'Steer with the stick':'Steer with WASD')+' or tap the ring':
      touch?'Use the stick or tap the gold marker':'Walk with WASD or click the gold marker'
    if(task.wait&&state.age<task.wait)return id==='reel'?'Watch the float…':'Growing…'
    if(task.hits)return 'Hold '+(touch?task.verb:'E')+'  ·  '+cutsAt(state,o)+' / '+task.hits+' swings'
    if(task.slot)return (touch?'Tap slot ':'Press ')+task.slot+(id==='fire'?' · 2 Heartwood':' · Mana potion')
    if(id==='pin')return touch?'Hold slot 5 to edit':'Right-click slot 5 to edit'
    if(task.menu)return (contextual.has(task.menu)?touch?task.menu:'E':(touch?'':menuKey[task.menu]+' · ')+(labels[task.menu]||task.menu))+' → '+task.tab
    if(task.fight){
      if(id==='ambush'&&!state.sneak)return touch?'Tap the boots to sneak':'Press V to sneak'
      if(id==='volley'&&state.weapon!=='bow')return touch?'Tap the bow in slot 7':'Draw your bow with 7'
      if(id==='air')return touch?'Tap slot 8 to cast':'Press 8 to cast'
      if((id==='pistol'&&state.weapon!=='gun')||(['hunt','ambush'].includes(id)&&state.weapon!=='sword'))
        return 'Q · Switch to '+(id==='pistol'?'gun':'sword')
      if(id==='sentries'&&o?.kind==='bat')return 'Defeat both bats to break the shield'
      return touch?'Hold Attack':'Hold Space to attack'
    }
    return (touch?'Tap '+task.verb:'Press E to '+task.verb.toLowerCase())+(id==='reel'?' · Bite!':'')
  }
  function refresh(){
    const o=objective(state)
    const distance=task.fight?['hunt','ambush'].includes(task.id)?30:100:undefined
    const close=near(state,o,distance)
    const selected=state.tool==='axe'?2:state.tool==='pick'?3:state.weapon==='bow'?7:1
    if(bar.dataset.active!==String(selected)){
      bar.dataset.active=selected
      slots.forEach((button,i)=>button.classList.toggle('drawn',selected===i+1))
    }
    if(task.id==='counter'||task.id==='volley'){
      const defeated=state.combat?.objects.filter(o=>o.hp===0).length||0
      const count=task.id==='volley'?'Shoot targets · '+defeated+'/3':'Defeat the patrol · '+(defeated+1)+'/3'
      if(title.textContent!==count)title.textContent=count
    }
    const text=guide(o,close)
    if(text!==hint.textContent)hint.textContent=text
    if(root.dataset.near!==String(close))root.dataset.near=String(close)
    if(!attack.hidden&&attack.dataset.weapon!==state.weapon){
      attack.dataset.weapon=state.weapon
      attack.replaceChildren(icon(state.weapon),el('span','',touch?'Attack':'Space'))
    }
    if(!sneak.hidden)sneak.classList.toggle('suggest',!!state.sneak)
    const health=state.hp+' HP',mana=state.mp+' MP'
    if(hp.textContent!==health)hp.textContent=health
    if(mp.textContent!==mana)mp.textContent=mana
  }
  function graduate(reply){
    arrived=reply
    notice.hidden=playHUD.hidden=dock.hidden=true
    card.className='isleCard graduate'
    card.hidden=false
    const rewards=el('div','isleAwards')
    for(const [art,text] of [['star','Courier level 2'],['book','All '+scoreSkills.length+' skills at level 2'],['coin','100 Crowns in Bloomreach']]){
      const line=el('strong')
      line.append(icon(art),text)
      rewards.append(line)
    }
    card.append(el('strong','isleSub','Beacon lit!'),rewards,el('p','isleText','The ferry is ready for Bloomreach.'),
      button('Enter Bloomreach','compass',()=>finish(arrived),'islePrimary'))
    card.focus({preventScroll:true})
    sound('level')
  }

  // Periodic batches keep long walks and fights bounded. Local input keeps
  // running during their round trip. At an objective boundary wait for the
  // durable checkpoint before arming the next set of controls.
  async function send(){
    if(pending||!frames.length)return
    pending=true
    const batch=frames,completed=committing
    frames=[]
    let reply
    try{
      reply=await rpc({op:'island',station:confirmed.station,step:confirmed.step,seq:(confirmed.seq||0)+1,frames:batch})
    }catch{
      if(!signal.aborted)leave()
      return
    }
    if(signal.aborted)return
    pending=false
    if(reply.ok&&!completed&&!reply.checkpoint){
      confirmed=reply.progress
      if(committing||frames.length>=80)void send()
      return
    }
    clearTimeout(saveTimer)
    committing=false
    frames=[]
    stop()
    if(reply.progress.complete)return graduate(reply)
    const prev=task
    confirmed=reply.progress
    state=structuredClone(confirmed)
    if(reply.ok){
      const item=Object.keys(prev.gain||{})[0]
      if(prev.note)toast(prev.note,prev.icon)
      else if(item)toast('+'+prev.gain[item]+' '+supplies[item].label,supplies[item].icon)
      if(state.step===0)sound('level')
    }else toast(reply.message)
    paintTask()
  }
  function step(now){
    if(entering)return
    if(committing||!card.hidden||frames.length>=100)return
    controls.check()
    let mask=pressed
    for(const key of keys)mask|=holdKeys[key]||0
    for(const bit of held.values())mask|=bit
    pressed=0
    // An automatic approach must never steer a roll back into the attack.
    // Keep the stick and movement keys available for directional dodges.
    if(mask&(bits.dodge|bits.guard))target=null
    let [u,v]=axis
    for(const k of keys)if(Object.hasOwn(directions,k)){u+=directions[k][0];v+=directions[k][1]}
    if(target){
      u=target.x-state.x;v=target.y-state.y
      const d=Math.hypot(u,v)
      if(d<2){target=null;u=v=0}
    }
    const factor=100/Math.max(Math.hypot(u,v),target?speed(state)*tickMs/1000:1)
    const input=[Math.round(u*factor),Math.round(v*factor),mask,control,quantity]
    control='';quantity=1
    walking=!!(input[0]||input[1])
    if(!walking&&!mask&&!input[3]&&!task.fight&&!state.cd&&!(task.wait&&state.age<task.wait))return
    const o=objective(state)
    const event=tickIsland(state,input)
    frames.push(input)
    if(event.action){
      action=event.action
      actionUntil=now+360
      working=task.hits?o:null
      swing++
      sound(actionNames[action]||'loot')
    }
    if(event.hint&&notice.hidden)toast(event.hint)
    if(event.done){
      committing=true
      stop()
      saveTimer=setTimeout(()=>toast('Saving progress…','book'),550)
    }else refresh()
    if(committing||frames.length>=80)void send()
  }
  function draw(now){
    accumulator+=Math.min(150,now-last||0)
    last=now
    while(accumulator>=tickMs){
      accumulator-=tickMs
      step(now)
    }
    if(!arrived&&!state.complete){
      const field=islandField(state)
      field.swing=swing
      if(now<actionUntil)field.working=working
      scene.draw({...state,walking,action:now<actionUntil?action:'',time:now/1000,target,
        focus:objective(state),field,inLesson:!card.hidden})
    }
    frame=requestAnimationFrame(draw)
  }
  function pointTo(e){
    if(entering||e.button!==0||controls.active||committing||!card.hidden)return
    const box=canvas.getBoundingClientRect()
    const u=(e.clientX-box.left)/box.width,v=(e.clientY-box.top)/box.height
    const p=portrait()?scene.point(v,1-u):scene.point(u,v)
    const o=objective(state)
    if(o&&(scene.onMarker(p)||Math.hypot(p.x-o.x,p.y-o.y+12)<28))approach()
    else target={x:clamp(p.x,62,state.sailing?728:578),y:clamp(p.y,66,350)}
  }
  canvas.tabIndex=-1
  canvas.addEventListener('pointerdown',pointTo)
  window.addEventListener('keydown',keydown,{signal})
  window.addEventListener('keyup',e=>keys.delete(gameKey(e).toLowerCase()),{signal})
  window.addEventListener('blur',stop,{signal})
  document.addEventListener('visibilitychange',stop,{signal})
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(frame)
    clearTimeout(noticeTimer)
    clearTimeout(saveTimer)
    stop()
    root.remove()
  },{once:true})
  document.getElementById('loading').hidden=true
  hud.hidden=!!entering
  paintTask()
  draw(performance.now())
  if(entering){
    await islandArrival({root,canvas,signal,scene,hero})
    if(signal.aborted)return
    // The socket serializes this acknowledgement ahead of the first
    // input batch. Give control back immediately, even on a slow link.
    void rpc({op:'island',arrival:true}).catch(()=>{if(!signal.aborted)leave()})
    entering=false
    hud.hidden=false
    stop()
    canvas.focus({preventScroll:true})
  }
  return graduation
}

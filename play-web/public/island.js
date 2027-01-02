import {icon} from './art/icons.js'
import {islandScene} from './art/rookery.js'
import {gameKey} from './game-keys.js'
import {installWalkingStick} from './touch-controls.js'
import {scoreSkills} from './score-skills.js'
import {atStart,speed,reach,hit,trials,sweep} from './island-rules.js'
import {stations,supplies} from './island-lessons.js'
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
const artFor=step=>step.choices.find(c=>c.id===step.answer).icon
const practiceSlots={fire:6,pin:5,volley:7,drink:5}

export function visitIsland({rpc,hero,landing,leave,signal}){
  let finish
  const graduation=new Promise(resolve=>{finish=resolve})
  let state=landing,station=stations[state.station],step=station.steps[state.step]
  let {x,y}=atStart(state)
  let dir=0,frame,last,walking=false,target,axis=[0,0],mode='walk',busy=false
  let action='',actionUntil=0,noticeTimer,trial,choices=[],savingTimer,canTalk,arrived,shortcut
  const keys=new Set()
  const root=el('section','isle')
  root.setAttribute('aria-label','Gullwake Isle tutorial')
  const canvas=el('canvas','isleScene'),hud=el('div','isleSafe')
  canvas.setAttribute('aria-label','Gullwake Isle. Select the gold marker to walk to your next guide.')
  const chapter=el('div','isleChapter'),progress=el('div','isleProgress'),heading=el('div')
  const route=button('Route','map',showLog,'isleRoute')
  const quit=button('Worlds',null,leave,'isleExit')
  const dock=el('div','isleDock')
  dock.append(route,quit)
  chapter.append(heading,progress)
  const task=el('div','isleTask'),walkHint=el('small')
  const go=button('','compass',approach,'isleGo')
  const caption=el('span')
  go.append(caption)
  task.append(go,walkHint)
  const stick=el('div','isleStick')
  stick.append(el('span'))
  const card=el('section','isleCard'),notice=el('div','isleNotice')
  notice.setAttribute('role','status')
  card.setAttribute('aria-label','Guide')
  card.tabIndex=-1
  card.hidden=notice.hidden=true
  hud.append(chapter,dock,stick,task,card,notice)
  root.append(canvas,hud)
  document.querySelector('#world').append(root)
  const scene=islandScene(canvas,stations,hero)
  const muted=localStorage.getItem('ember:muted')==='true'
  function sound(id){if(!muted)play(id)}
  function activate(){if(!muted)unlock()}
  root.addEventListener('pointerdown',activate,true)
  const controls=installWalkingStick(stick,()=>{target=null},(u,v)=>{axis=[u,v]},signal)
  function stop(){
    target=null
    keys.clear()
    controls.reset()
    walking=false
  }
  function toast(text,art){
    clearTimeout(noticeTimer)
    notice.replaceChildren(icon(art),el('span','',text))
    notice.hidden=false
    noticeTimer=setTimeout(()=>notice.hidden=true,2600)
  }
  function updateHeading(){
    const total=stations.length
    const copy=el('div')
    copy.append(el('small','','Gullwake Isle  ·  Tutorial '+(state.station+1)+' / '+total),el('strong','',station.title))
    heading.replaceChildren(icon(station.icon),copy)
    progress.replaceChildren(...stations.map((_,i)=>el('i',i<state.station?'cleared':i===state.station?'current':'')))
    canTalk=undefined
  }
  function updateDistance(){
    const close=Math.hypot(x-station.x,y-station.y)<=reach
    if(close===canTalk)return
    canTalk=close
    caption.textContent=(close?'Talk to ':'Find ')+station.mentor
    walkHint.textContent=touchDevice()?(close?'Tap to talk':'Drag the stick or tap the marker'):(close?'E to talk':'WASD to move or click the marker')
  }
  function walk(){
    stop()
    mode='walk'
    card.hidden=true
    dock.hidden=task.hidden=false
    stick.hidden=!touchDevice()
    trial=null
    canTalk=undefined
    updateDistance()
    card.replaceChildren()
  }
  function approach(){
    if(mode!=='walk')return
    if(canTalk)return lesson()
    target=station
  }
  function openCard(kind,title,art,subtitle,back=walk){
    stop()
    mode=kind
    dock.hidden=stick.hidden=task.hidden=true
    card.className='isleCard '+kind
    card.hidden=false
    const header=el('div','isleHead'),copy=el('div')
    copy.append(el('small','',subtitle),el('strong','',title))
    header.append(icon(art),copy)
    if(back){
      const close=button('×',null,()=>{if(!busy)back()},'isleClose')
      close.setAttribute('aria-label','Back to island')
      header.append(close)
    }
    card.replaceChildren(header)
    card.focus({preventScroll:true})
  }
  function showLog(){
    if(mode!=='walk')return
    openCard('log','Your route','book','Gullwake Isle')
    const list=el('div','isleStops')
    for(const [i,place] of stations.entries()){
      const row=el('div',i<state.station?'done':i===state.station?'now':'')
      row.append(icon(place.icon),el('span','',(i<state.station?'✓ ':i+1+' · ')+place.title))
      list.append(row)
    }
    card.append(list)
    const contents=el('div','isleItems')
    for(const [key,count] of Object.entries(state.bag)){
      const {icon:art,label}=supplies[key]
      const row=el('span')
      row.append(icon(art),label+' ×'+count)
      contents.append(row)
    }
    card.append(button('Guide me to '+station.mentor,'compass',()=>{walk();approach()},'islePrimary'))
    if(contents.childElementCount)card.append(el('strong','isleSub','Practice satchel'),contents)
    card.append(el('p','isleTip','Supplies stay here. Finish the beacon to start in Bloomreach with 100 Crowns and level 2 in every skill.'))
  }
  function lesson(){
    openCard('lesson',station.mentor,station.icon,station.title+'  ·  '+(state.step+1)+' / '+station.steps.length)
    trial=null
    const taskText=el('p','isleText',step.text)
    const tip=el('p','isleTip',touchDevice()?step.touch:step.desktop)
    const feedback=el('p','isleFeedback')
    feedback.setAttribute('role','status')
    feedback.hidden=true
    const options=el('div','isleChoices')
    shortcut=practiceSlots[step.answer]
    choices=shortcut?[]:[...step.choices]
    for(let i=choices.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[choices[i],choices[j]]=[choices[j],choices[i]]
    }
    for(const [i,c] of choices.entries()){
      const b=button(c.label,c.icon,()=>choose(c))
      b.dataset.choice=c.id
      if(!touchDevice())b.append(el('kbd','',String(i+1)))
      options.append(b)
    }
    card.append(taskText)
    if(tip.textContent){tip.prepend('In Bloomreach · ');card.append(tip)}
    card.append(feedback,options)
    if(shortcut){
      const bar=el('div','isleBar')
      const practice=step.answer==='pin'?'Select slot 5 to replace its mushroom.':'Choose a shortcut on the practice bar.'
      const tools=['sword','axe','pick','potion',state.station>=6?'manaPotion':'shroom','fire','bow','book']
      for(const [i,tool] of tools.entries()){
        const b=button(String(i+1),tool,()=>useSlot(i+1))
        b.oncontextmenu=e=>{e.preventDefault();useSlot(i+1)}
        b.setAttribute('aria-label','Slot '+(i+1)+' · '+(tool==='manaPotion'?'Mana potion':tool))
        b.dataset.slot=i+1
        if(i+1===shortcut)b.dataset.choice=step.answer
        bar.append(b)
      }
      card.append(el('p','isleSub',practice),bar)
    }
    card.scrollTop=0
  }
  function useSlot(n){
    if(busy||mode!=='lesson'||!shortcut)return
    if(n!==shortcut)return feedback('Look for slot '+shortcut+'.')
    choose(step.choices.find(c=>c.id===step.answer))
  }
  function feedback(message){
    const status=card.querySelector('.isleFeedback')
    status.hidden=false
    status.textContent=message
  }
  function practice(){
    const drill=trials[step.trial]
    openCard('practice',drill.verb,drill.icon,'Practice with '+station.mentor,lesson)
    const bar=el('div','isleTrack '+step.trial),zone=el('b'),marker=icon(drill.icon)
    bar.append(zone,marker)
    const hint=el('p','isleText',drill.hint)
    const status=el('p','isleFeedback')
    status.setAttribute('role','status')
    status.hidden=true
    trial={drill,zone,marker,times:[],start:performance.now()}
    moveZone()
    card.append(hint,bar,el('p','isleTip',touchDevice()?'Tap when the icon reaches the gold band.':'Press Space when the icon reaches the gold band.'),
      status,button(drill.verb,drill.icon,strike,'islePrimary'))
    card.scrollTop=0
  }
  function archery(){
    openCard('practice','Archery','bow','Sparring Yard',lesson)
    const targets=el('div','isleTargets')
    for(let i=0;i<10;i++)targets.append(el('i'))
    const counter=el('p','isleTip','0 / 10 targets')
    const shoot=button('Hold to shoot','bow',()=>{},'islePrimary')
    shoot.onpointerdown=e=>{
      if(e.button!==0)return
      e.preventDefault()
      shoot.setPointerCapture(e.pointerId)
      startArrows()
    }
    shoot.onlostpointercapture=stopArrows
    shoot.oncontextmenu=e=>e.preventDefault()
    const status=el('p','isleFeedback')
    status.hidden=true
    trial={targets,counter,start:performance.now(),times:[],held:false}
    card.append(el('p','isleText',touchDevice()?'Hold the attack button to shoot all ten targets.':'Hold Space to shoot all ten targets.'),
      targets,counter,status,shoot)
  }
  function startArrows(){
    if(!busy&&trial?.targets)trial.held=true
  }
  function stopArrows(){
    if(!trial?.targets)return
    trial.held=false
    // A finger held through the last shot still owns the attack button.
    // Replacing it before release can tap the next lesson underneath.
    if(!busy&&trial.times.length===10)void submit(step.answer,trial.times)
  }
  function shootArrow(now){
    const {targets,times,start,counter}=trial
    const t=Math.round(now-start)
    if(!trial.held||t<0||t-(times.at(-1)??-220)<220)return
    targets.children[times.length].className='hit'
    times.push(t)
    counter.textContent=times.length+' / 10 targets'
    action='bow'
    actionUntil=now+260
    sound('bow')
    if(times.length===10){
      trial.held=false
      counter.textContent='10 / 10 targets · Release to continue'
    }
  }
  function moveZone(){
    const {zone,drill,times}=trial
    zone.style.left=(drill.beats[times.length]-drill.width)*100+'%'
    zone.style.width=drill.width*200+'%'
  }
  function strike(){
    if(!trial||busy)return
    if(trial.targets)return startArrows()
    const {drill,times,start}=trial,t=Math.round(performance.now()-start)
    if(!hit(drill,times.length,t)||times.length&&t-times.at(-1)<120){
      feedback('Just missed. Try on the next pass.')
      return
    }
    times.push(t)
    sound('loot')
    if(times.length<drill.beats.length){
      moveZone()
      feedback('Good hit! One more.')
    }else submit(step.answer,times)
  }
  function choose(c){
    if(!c||busy||mode!=='lesson')return
    if(c.id==='volley')return archery()
    if(c.id===step.answer&&step.trial)return practice()
    void submit(c.id)
  }
  async function submit(choice,times){
    busy=true
    const unlockPanel=()=>card.querySelectorAll('button').forEach(b=>b.disabled=false)
    card.querySelectorAll('button').forEach(b=>b.disabled=true)
    savingTimer=setTimeout(()=>feedback('Checking with the world…'),450)
    let reply
    try{reply=await rpc({op:'island',station:state.station,step:state.step,choice,times})}
    catch(error){
      if(signal.aborted)return
      if(times)lesson()
      feedback(error.message||'Connection interrupted. Rejoin to resume.')
      return
    }finally{
      clearTimeout(savingTimer)
      busy=false
      unlockPanel()
    }
    if(signal.aborted)return
    if(!reply.ok){
      if(times)lesson()
      feedback(reply.message)
      return
    }
    trial=null
    action=artFor(step)
    actionUntil=performance.now()+650
    if(reply.progress.complete){
      sound('level')
      notice.hidden=true
      arrived=reply
      openCard('graduate','Beacon lit!', 'sun','Gullwake Isle  ·  Complete',null)
      const rewards=el('div','isleAwards')
      for(const [art,text] of [['star','Courier level 2'],['book','All '+scoreSkills.length+' skills at level 2'],['coin','100 Crowns in Bloomreach']]){
        const line=el('strong')
        line.append(icon(art),text)
        rewards.append(line)
      }
      card.append(el('p','isleText','The ferry can sail again. Your mainland supplies are ready.'),rewards,
        button('Enter Bloomreach','compass',()=>finish(arrived),'islePrimary'))
      return
    }
    const moved=reply.progress.station!==state.station
    state=reply.progress
    station=stations[state.station]
    step=station.steps[state.step]
    sound(moved?'level':'loot')
    if(moved){
      updateHeading()
      walk()
    }else lesson()
    toast(reply.message,action)
  }
  function keydown(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const key=gameKey(e).toLowerCase()
    if(!key||key==='tab')return
    if(e.target.closest?.('button')&&(key==='enter'||key===' '))return
    if(e.repeat)return
    activate()
    if(key==='escape'&&!busy){
      if(mode==='walk')showLog()
      else if(mode==='practice')lesson()
      else if(!arrived)walk()
    }else if(mode==='walk'){
      if(Object.hasOwn(directions,key)){target=null;keys.add(key)}
      else if(key==='e'||key==='enter')approach()
      else if(key==='j'||key==='b'||key==='m')showLog()
    }else if(mode==='lesson'&&shortcut&&/^[1-8]$/.test(key))useSlot(Number(key))
    else if(mode==='lesson')choose(choices[Number(key)-1])
    else if(mode==='practice'&&key===' ')strike()
    else if(arrived&&key==='enter')finish(arrived)
    if(key===' '||key.startsWith('arrow'))e.preventDefault()
  }
  function pointTo(e){
    if(mode!=='walk'||e.button!==0||controls.active)return
    const box=canvas.getBoundingClientRect()
    const u=(e.clientX-box.left)/box.width,v=(e.clientY-box.top)/box.height
    const p=portrait()?scene.point(v,1-u):scene.point(u,v)
    target=scene.onMarker(p)||Math.hypot(p.x-station.x,p.y-station.y+14)<43?station:
      {x:clamp(p.x,62,578),y:clamp(p.y,66,350)}
  }
  function move(dt){
    let [u,v]=axis
    for(const k of keys){u+=directions[k][0];v+=directions[k][1]}
    if(target){u=target.x-x;v=target.y-y}
    const length=Math.hypot(u,v)
    const d=target?Math.min(dt*speed,length):dt*speed
    walking=length>.01
    if(walking){
      dir=Math.abs(u)>Math.abs(v)?u>0?1:3:v>0?0:2
      x=clamp(x+u/length*d,62,578)
      y=clamp(y+v/length*d,66,350)
    }
    updateDistance()
    if(target&&length<=d+.1){
      const talk=target===station
      target=null
      if(talk)lesson()
    }
  }
  function draw(now){
    if(mode==='walk'){
      controls.check()
      move(Math.min(.05,(now-last)/1000||0))
    }
    last=now
    if(trial?.targets)shootArrow(now)
    else if(trial&&!busy)trial.marker.style.left=100*sweep(now-trial.start)+'%'
    scene.draw({x,y,dir,walking,station:state.station,step:state.step,action:now<actionUntil?action:'',
      time:now/1000,target,inLesson:mode!=='walk'})
    frame=requestAnimationFrame(draw)
  }
  window.addEventListener('keydown',keydown,{signal})
  window.addEventListener('keyup',e=>{
    const key=gameKey(e).toLowerCase()
    keys.delete(key)
    if(key===' ')stopArrows()
  },{signal})
  window.addEventListener('blur',stopArrows,{signal})
  document.addEventListener('visibilitychange',stopArrows,{signal})
  window.addEventListener('blur',stop,{signal})
  document.addEventListener('visibilitychange',stop,{signal})
  window.addEventListener('resize',()=>{if(mode==='walk')walk()},{signal})
  canvas.addEventListener('pointerdown',pointTo)
  signal.addEventListener('abort',()=>{
    cancelAnimationFrame(frame)
    clearTimeout(noticeTimer)
    clearTimeout(savingTimer)
    stop()
    root.remove()
  },{once:true})
  document.getElementById('loading').hidden=true
  updateHeading()
  walk()
  if(state.step)lesson()
  draw(performance.now())
  return graduation
}

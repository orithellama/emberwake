import {activityBar} from './delve-panel.js'
import {objective as chapterObjective,outcome} from './campaign.js'
import {campaignTitle,campaign,currentChapter,acts,routeLock,chapterReward} from './kingdoms.js'
import {mission} from './saga.js'
import {onFrontier,scanSites} from './frontier.js'
import {worlds,intro,ending} from './lore.js'
import {journalScene} from './art/journal.js'
import {vista} from './art/vista.js'
import {icon} from './art/icons.js'
import {trophies,surveyBosses} from './bosses.js'
import {realmBosses} from './boss-roster.js'
import {shipNames} from './flight.js'
import {contractEntry} from './contracts.js'
import {crownNote} from './crown.js'
import {fieldEntries,guideEntries} from './field-guide.js'
import {realm,incident,incidentPrize} from './realms.js'
import {label} from './professions.js'
import {recipes,skills} from './game.js'
import {fieldJobs,finishFieldJob} from './field-jobs.js'
import {sagaPanel} from './saga.js'

const node=(tag,cls='',text='')=>{
  const n=document.createElement(tag)
  n.className=cls;n.textContent=text
  return n
}
const rewards=items=>Object.entries(items).map(([id,n])=>[id==='rune'?'relic':id,n+' '+label(id)])
const completed=steps=>steps.filter(o=>o[1]).length
const coordinates=([i,j])=>i+', '+(-j)
const royalSteps=['Meet King Orren','Question Captain Ives','Reveal the ledger','Choose a witness','Find Oona','Tune the relay','Deliver the recording','Pass judgment']
const eventArt=['ore','crown','portal','warp','book','moon','sword']

// Derive tasks and payouts from the live voyage. Opening or tracking an
// entry never accepts a job, alters a kill baseline or claims its reward.
export function questEntries(game){
  const {s}=game
  if(s.journey){
    const e=currentChapter(s),[name,target]=game.goal()
    const main={id:'main',title:campaignTitle,type:'Main quest',art:'mail',picture:e?.guardian?'guardian':e?.depth?'shrine':'letter',
      status:e?acts[e.act][0]:'Complete',objective:name,detail:chapterObjective(game),target,done:!e,
      craft:s.progress[0].boss&&!s.gear.warp,steps:campaign.filter(row=>row.act===(e?.act??5)).map(row=>[row.name,campaign.indexOf(row)<s.journey.step]),
      rewards:e?Object.entries(chapterReward(e)).map(([id,n])=>id==='xp'?['star',n+' XP']:[id,n+' '+label(id)]):[]}
    if(onFrontier(s))return [main,...localQuests(game)]
    return [main,...realmQuests(game).slice(1)]
  }
  if(onFrontier(s))return localQuests(game)
  return realmQuests(game)
}

function realmQuests(game){
  const {s,w,p,goals}=game,r=s.r
  const [objective,destination]=game.goal()
  const trophy=trophies[r]
  const steps=[
    ['Find Nell’s letter in '+w.village,p.letter],
    ['Solve the cave seal at Crystal Hollow',p.cave],
    ['Break the vault seal at Warden’s Gate',p.dungeon],
    ['Defeat '+w.boss,p.boss]
  ]
  const next=p.boss&&!s.gear.warp?'Repair the warp drive':objective
  let detail=!p.letter?'Follow the gold arrow to '+w.village+'. Look for the envelope outside the house.':
    !p.cave?'Enter the cave at Crystal Hollow and answer the shrine’s riddle.':
    !p.dungeon?'Take the stairs at Warden’s Gate and solve the second seal.':
    !p.boss?trophy.cue:r===3?'Board '+shipNames[s.shipIndex]+' and ring the bell at the helm.':
    'Follow the Ship marker to '+shipNames[s.shipIndex]+'. Choose Take off, then Ascend. Open Chart and select Warp to reach the next planet.'
  if(p.boss&&!s.gear.warp){
    const recipe=recipes.find(o=>o.id==='warp')
    detail='Open Craft to repair Moth. '+Object.entries(recipe.cost).map(([id,n])=>label(id)+' '+Math.min(n,s.bag[id])+'/'+n).join(' · ')
  }
  if(s.ended)detail='Lowbell is home. Read the final chapter in Story or complete unfinished errands.'
  const current=!s.journey&&mission(game)
  if(current){
    detail=current.entry.task
    steps.splice(0,steps.length,...current.list.slice(0,current.step+1).filter(e=>e.act===current.entry.act).map(e=>[e.name,e!==current.entry]))
  }
  const task=contractEntry(game)
  const errandDone=task.done||task.ready
  const working=task.accepted&&!errandDone
  const stage=s.crown.stage
  return [
    {id:'main',title:current?'The Broken Throne':'The Lost Letters',type:'Main quest',art:'mail',picture:p.boss?'ship':!p.letter?'letter':!p.dungeon?'shrine':'guardian',
      status:s.ended?'Complete':w.name,objective:s.ended?'The last bell':next,detail,steps,
      target:s.ended?null:destination,done:p.boss,craft:p.boss&&!s.gear.warp,
      rewards:[['relic',w.sigil],[trophy.icon,trophy.name],['sword',Math.round(realmBosses[r].hp/10)+' Combat XP']],bonus:trophy.power},
    {id:'job',title:task.title,type:'Village errand',art:'bag',picture:'villager',
      status:task.done?'Complete':task.ready?'Return to '+task.patron:task.accepted?'In progress':'Available',done:task.done,
      objective:working?task.objective:(task.done?'Helped ':task.accepted?'Return to ':'Speak to ')+task.patron+' in '+w.village,
      detail:task.done?'The village has paid you for this errand.':task.accepted?task.hint:task.request,
      steps:[['Accept the errand from '+task.patron,task.accepted],[task.progress.join(' · ')||'Fulfil the request',errandDone],['Collect payment',task.done]],
      target:task.done?null:working?task.destination:goals.village,
      rewards:[...rewards(task.rewards),['star','24 '+skills[task.skill]+' XP']]},
    {id:'crown',title:'The Black Post',type:'Royal intrigue',art:'crown',picture:'crown',
      status:stage===8?'Complete':stage?'Investigating':'Available',done:stage===8,
      objective:royalSteps[stage]||'The royal verdict',detail:crownNote(game)+(s.gear.warp?' Take the shuttle east of the palace to visit Vesper.':' Repair your warp drive to unlock the Vesper shuttle.'),
      steps:royalSteps.map((name,i)=>[i<=stage?name:null,i<stage]),
      target:goals.city,rewards:[['star','60 XP'],['crown','Daily royal favor']]},
    dispatchEntry(game)
  ]
}

function dispatchEntry({s}){
  const event=incident(s),left=Math.max(0,Math.ceil(event.ends-s.minutes))
  const cleared=Array.from({length:event.count},(_,i)=>!!(realm(s).cleared&(1<<i))).filter(Boolean).length
  const eventSteps=[]
  if(event.count)eventSteps.push(['Clear the raiders · '+cleared+'/'+event.count,event.done||cleared===event.count])
  if(event.kind===4)eventSteps.push(['Tune the bells · '+(event.done?3:realm(s).tone)+'/3',event.done])
  if(event.kind===5)eventSteps.push(['Bring 15 crowns',event.done||s.bag.coin>=15])
  eventSteps.push(['Interact with the mint diamond',event.done])
  return {id:'dispatch',title:event.name,type:'Realm event',art:eventArt[event.kind],picture:'chest',
      status:event.done?'Complete':Math.floor(left/60)+'h '+left%60+'m left',done:event.done,
      objective:event.done?'Dispatch resolved':'Reach the marked site',detail:event.desc,steps:eventSteps,
      target:event.done?null:[event.i,event.j],season:event.n,
      rewards:[...rewards(incidentPrize(event.kind)),['star','28 XP'],['crown','+9 standing']]}
}

function localQuests(game){
  const {s,w,p}=game
  const boss=surveyBosses[s.frontier]
  const [objective,target]=s.journey?
    (!p.letter?['Find the survey log',game.goals.village]:!p.cave?['Solve the cave seal',game.goals.cave]:!p.dungeon?['Solve the vault seal',game.goals.dungeon]:!p.boss?['Defeat '+w.boss,game.goals.dungeon]:['Survey complete',null]):game.goal()
  const neon=s.frontier===15
  const detail=!p.letter?(neon?'Recover the conductor’s letter outside the house in Low Circuit.':'Find the survey log outside the house in '+w.village+'.'):
    !p.cave?(neon?'Enter Line Zero and answer the ticket gate at the shrine.':'Read the inscription at the shrine inside the cave.'):
    !p.dungeon?(neon?'Use the timetable at the Switchyard shrine to reach The Blackout.':'Open the second seal at the vault shrine to wake '+w.boss+'.'):
    !p.boss?boss.cue:w.victory
  const main={id:s.journey?'local':'main',title:neon?'The last train':w.town+' seal',type:'Expedition',art:'mail',picture:p.boss?'ship':!p.letter?'letter':!p.dungeon?'shrine':'guardian',
    status:p.boss?'Complete':w.name,objective,detail,target,done:!!p.boss,
    steps:[['Find the log in '+w.village,p.letter],['Solve the cave seal',p.cave],['Open the vault seal',p.dungeon],['Defeat '+w.boss,p.boss]],
    rewards:[['relic',w.sigil],['crystal','3 aether'],['coin',Math.floor(boss.hp/25)+' crowns'],['sword',Math.round(boss.hp/10)+' Combat XP']]}
  const entries=[main]
  if(s.space?.planets?.[s.frontier]){
    const sites=scanSites(game),next=sites.find(o=>!o.done)
    const places=['Landing site','Cave entrance',w.town]
    entries.push({id:'scan',title:'Planet survey',type:'Field research',picture:'ship',art:'compass',
      status:next?'In progress':'Complete',done:!next,objective:next?next.name:'Survey complete',
      target:next?[next.i,next.j]:null,detail:next?'Open Planet survey outdoors at '+places[next.index]+' to record the reading.':'Return to the landing site and open Planet survey to found a colony.',
      steps:sites.map(o=>[o.name+' · '+places[o.index],o.done]),
      rewards:[['ore','2 star ore'],['coin','8 crowns'],['star','1 star glass']]})
  }
  return [...entries,dispatchEntry(game)]
}

export function storyEntries(game,letters=false){
  const {s}=game
  if(onFrontier(s)){
    const {w,p,goals}=game
    if(letters)return [{id:'main',title:w.letter.title,status:p.letter?'Recovered':'Missing',art:'mail',picture:'letter',type:w.name,
      objective:p.letter?w.letter.title:'A missing survey log',detail:p.letter?w.letter.body:'Look outside the house in '+w.village+'.',
      signature:p.letter?'— '+w.letter.from:'',target:p.letter?null:goals.village}]
    return [{title:w.name,status:w.theme,type:'Expedition',picture:p.boss?'guardian':'ship',art:'book',objective:w.hazard,
      detail:w.subtitle+'\n\n'+(p.boss?w.victory:w.tip),letter:p.letter?0:null}]
  }
  const chapters=worlds.map((w,r)=>{
    const p=s.progress[r],found=!!p.letter,open=s.journey?!routeLock(s,r):r===0||s.r===r||!!s.progress[r-1].boss
    const hint=open?'Search '+w.village+' for Nell’s envelope.':routeLock(s,r)||'Recover the '+worlds[r-1]?.sigil+' and travel to '+w.name+'.'
    if(letters)return {
      title:found?w.letter.title:w.name,status:found?'Delivered':'Sealed',art:found?'mail':'portal',picture:'letter',id:'main',
      objective:found?w.letter.title:'A sealed letter',type:w.name,detail:found?w.letter.body:hint,
      signature:found?'— '+w.letter.from:'',target:!found&&r===s.r?game.goals.village:null
    }
    return {
      title:w.name,status:p.boss?'Complete':open?'Chapter '+(r+1):'Locked',type:'Chapter '+(r+1)+' · '+w.name,
      art:p.boss?'star':open?'book':'portal',picture:open?'guardian':'portal',variant:r,
      objective:w.subtitle,detail:p.boss?w.victory:open?w.angel+'\n\n'+(found?'Read Nell’s message in Letters.':hint):hint,
      signature:p.boss?w.sigil+' recovered':'',letter:found?r:null
    }
  })
  if(letters)return chapters
  return [
    {title:'Moth’s last voyage',status:'Prologue',type:'Prologue',art:'warp',picture:'ship',objective:'Moth’s last voyage',detail:intro},
    ...chapters,
    {title:'The last bell',status:s.ended?'Complete':'Locked',type:'Epilogue',art:'star',picture:'ship',objective:'The last bell',
      detail:s.journey?(s.ended?outcome(s):'Follow the six acts in Story. Return to the landing pad on The Hush after the last guardian falls.'):s.ended?ending:'Recover all four sigils. Ring the bell aboard Moth.'}
  ]
}

export function trackQuest(game,entry){
  const {s}=game
  if(!entry.target||s.inside)return ''
  const [i,j]=entry.target
  if(s.i===i&&s.j===j&&entry.id!=='dispatch'){
    s.pin=null;game.emit('save')
    return 'You’re already in this region'
  }
  const pin={r:s.r,i,j,quest:entry.id,title:entry.title}
  if(entry.id==='dispatch')Object.assign(pin,{dispatch:true,season:entry.season})
  s.pin=pin
  game.emit('save')
  return entry.title+' · '+coordinates(entry.target)
}

export function questLog(game,body,id,{btn,openPanel,close,toast,wiki}){
  const {s}=game,local=onFrontier(s),letters=s.progress.filter(p=>p.letter).length
  const nav=node('div','tabs logTabs'),stage=node('div','logStage')
  const list=node('div','logList'),page=node('article','logPage')
  const heading=body.parentElement.querySelector('header')
  const title=heading.querySelector('h2')
  const sigils=node('span','logSigils',local?(game.p.boss?'Seal recovered':'Seal pending'):'Sigils · '+s.progress.filter(p=>p.boss).length+'/4')
  sigils.prepend(icon('relic'));heading.insertBefore(sigils,heading.lastChild)
  const playing=document.querySelector('#landing').hidden
  const modes=[['journal','Quest log'],['jobs','Field jobs'],...((!local||s.journey)?[['saga','Story']]:[]),['story','Lore'],['letters',local?'Survey log':'Letters · '+letters+'/4'],['fieldbook','Fieldbook'],['controls','Guide']]
  let mode=id==='journal'&&(s.journey||!local&&s.saga?.active)?'saga':id
  for(const [key,name] of modes){
    const tab=btn(name,()=>show(key),'')
    if(key==='journal'||key==='jobs'){
      tab.setAttribute('aria-label',name)
      tab.replaceChildren(node('span','wideTab',name),node('span','shortTab',key==='journal'?'Quests':'Jobs'))
    }
    if(key==='letters'&&!local){
      tab.setAttribute('aria-label',name)
      tab.replaceChildren('Letters',node('span','letterCount',' · '+letters+'/4'))
    }
    nav.append(tab)
  }
  nav.append(wiki())
  stage.append(list,page);body.append(nav)
  if(playing)body.append(activityBar(btn,openPanel))
  body.append(stage)
  function show(key,focus){
    mode=key
    title.textContent=local&&['journal','story','letters'].includes(mode)?game.w.name:({letters:'Postbag',fieldbook:'Fieldbook',controls:'Field guide',story:'Moth’s last voyage',jobs:'Field jobs',saga:s.journey?campaignTitle:'The Broken Throne'})[mode]||'The Lost Letters'
    title.prepend(icon(mode==='letters'?'mail':'book'))
    const reading=mode!=='journal'&&mode!=='jobs'
    stage.dataset.mode=mode
    for(const [i,[k]] of modes.entries()){
      const b=nav.children[i]
      b.classList.toggle('current',mode===k)
      b.setAttribute('aria-pressed',String(mode===k))
    }
    if(mode==='saga'){
      stage.replaceChildren()
      sagaPanel(game,stage,{el:node,btn})
      return
    }
    stage.replaceChildren(list,page)
    const entries=mode==='jobs'?fieldJobs(game):mode==='controls'?guideEntries():mode==='fieldbook'?fieldEntries(game):reading?storyEntries(game,mode==='letters'):questEntries(game)
    const tracked=s.pin?.r===s.r&&s.pin.quest?entries.findIndex(o=>o.id===s.pin.quest):-1
    const first=focus??(mode==='letters'&&!local?(s.progress[s.r].letter?s.r:Math.max(0,s.progress.findLastIndex(p=>p.letter))):Math.max(0,tracked))
    list.replaceChildren()
    for(const [i,entry] of entries.entries()){
      const b=btn('',()=>inspect(entry,i),'logChoice')
      const copy=node('span')
      copy.append(node('small','',reading?entry.status:entry.type),node('strong','',entry.title))
      if(!reading)copy.append(node('small','logState',entry.status+' · '+completed(entry.steps)+'/'+entry.steps.length))
      b.append(icon(entry.art),copy)
      list.append(b)
    }
    inspect(entries[first],first)
    list.children[first].scrollIntoView({block:'nearest'})
  }
  function inspect(entry,index){
    for(const [i,b] of [...list.children].entries())b.setAttribute('aria-pressed',String(i===index))
    const scroll=node('div','logScroll'),actions=node('div','logActions')
    const hero=node('div','logHero'),copy=node('div','logCaption')
    const scene=entry.backdrop||entry.site||({job:'village',crown:'city'})[entry.id]||
      (mode==='controls'?['village',null,'camp','fishing',null,'city','harbor'][index]:null)
    const picture=scene?vista(scene,s.r,scene==='camp'):journalScene(entry,entry.variant??s.r)
    const target=entry.target
    let direction=''
    if(target){
      const dx=target[0]-s.i,dy=target[1]-s.j
      direction=[dy?Math.abs(dy)+(dy>0?' south':' north'):'',dx?Math.abs(dx)+(dx>0?' east':' west'):''].filter(Boolean).join(' · ')||'Here'
    }
    copy.append(node('small','',entry.type),node('h3','',entry.objective))
    if(target)copy.append(node('small','logBearing',direction))
    hero.append(picture,copy)
    scroll.append(hero,node('p',entry.steps||entry.facts?'logHint':'logStory',entry.detail))
    if(entry.stamps){
      const stamps=node('div','logStamps')
      entry.stamps.forEach((site,i)=>{
        const b=btn(site.name,()=>show('fieldbook',i+1),site.fragment?'stamped':'')
        b.prepend(icon(site.fragment?'star':'compass'))
        stamps.append(b)
      })
      scroll.append(stamps)
    }
    if(entry.facts)for(const [caption,text] of entry.facts){
      const row=node('div','logFact')
      row.append(node('strong','',caption),node('div','',text));scroll.append(row)
    }
    if(entry.signature)scroll.append(node('div','logSignature',entry.signature))
    if(entry.steps){
      const count=completed(entry.steps),meter=node('div','logMeter')
      meter.setAttribute('role','progressbar');meter.setAttribute('aria-label',entry.title)
      meter.setAttribute('aria-valuemax',entry.steps.length);meter.setAttribute('aria-valuenow',count)
      const fill=node('i');fill.style.width=(100*count/entry.steps.length)+'%';meter.append(fill)
      scroll.append(node('h4','','Objectives · '+count+'/'+entry.steps.length),meter)
      for(const [i,[name,done]] of entry.steps.entries()){
        if(!name){
          scroll.append(node('small','',entry.steps.length-i+' further leads to discover'))
          break
        }
        const step=node('div','logStep'+(done?' done':i===count?' next':''))
        step.append(node('span','',done?'✓':String(i+1)),node('div','',name));scroll.append(step)
      }
      const loot=node('div','logRewards')
      for(const [key,text] of entry.rewards){
        const item=node('span','',text);item.prepend(icon(key));loot.append(item)
      }
      scroll.append(node('h4','',entry.done?'Rewards earned':'Rewards'),loot)
      if(entry.bonus)scroll.append(node('small','',entry.bonus))
    }
    if(mode==='jobs'&&entry.ready&&!entry.done&&playing){
      actions.append(btn(entry.action,()=>{
        if(!finishFieldJob(game,entry.id))return toast('Return outdoors and leave combat first.')
        show('jobs',index)
        toast('Field job complete · +'+entry.coin+' crowns')
      },'action primary'))
      if(entry.alternate){
        const atCourt=s.i===entry.alternate[0]&&s.j===entry.alternate[1]
        actions.append(btn(atCourt?'Pin village':'Pin court',()=>{
          const note=trackQuest(game,{...entry,target:atCourt?entry.target:entry.alternate})
          close();toast(note)
        }))
      }
    }else if(entry.target&&playing){
      const pinned=s.pin?.r===s.r&&(!s.pin.quest||s.pin.quest===entry.id)&&s.pin.i===entry.target[0]&&s.pin.j===entry.target[1]&&
        !!s.pin.dispatch===(entry.id==='dispatch')
      const track=btn(pinned?'Clear pin':entry.alternate?'Pin village':entry.id==='crown'?'Pin capital':entry.site?'Track site':'Track quest',()=>{
        if(pinned)s.pin=null
        const note=pinned?'Pin cleared':trackQuest(game,entry)
        close();toast(note)
      },'action primary')
      track.disabled=!!s.inside
      if(track.disabled)track.title='Step outside to track'
      actions.append(track)
      if(entry.alternate&&!s.inside)actions.append(btn('Pin court',()=>{
        const note=trackQuest(game,{...entry,target:entry.alternate})
        close();toast(note)
      }))
    }
    if(entry.craft&&playing)actions.append(btn('Craft',()=>openPanel('craft')))
    if(local&&playing&&mode!=='jobs')actions.append(btn('Planet survey',()=>openPanel('survey')))
    if(mode==='jobs'&&playing&&entry.art==='fish'&&!entry.done&&!entry.ready)actions.append(btn('Fish',()=>openPanel('fish')))
    if(entry.letter!=null)actions.append(btn(local?'Read log':'Read letter',()=>show('letters',entry.letter)))
    if(mode==='controls')actions.append(btn('Read the story',()=>show('story')))
    if(entry.site)actions.append(btn('Fragments',()=>show('fieldbook',0)))
    if(mode==='journal'&&entry.id==='main')actions.append(btn('Story mode',()=>show('saga')))
    if(playing)actions.append(btn('Open map',()=>openPanel('map')))
    else actions.append(btn('Main menu',close))
    page.replaceChildren(scroll,actions)
  }
  show(mode)
}

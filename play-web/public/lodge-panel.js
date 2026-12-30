import {contracts,disciplines,patterns,pets,stories} from './lodge-data.js'
import {atSite,beginStory,buyUpgrade,claimDiary,clues,diaryComplete,diaryGoals,dropWarrant,
  makePattern,mapSite,markReward,patternIssue,redeemWarrant,respond,sealNames,searchMap,stamps,
  studyChance,takeWarrant,upgrades} from './lodge.js'
import {amount,rank} from './professions.js'
import {guildLabel,guildSkill,guildWorld} from './guild-data.js'
import {ingredientPlan,planetIndex} from './harvests.js'
import {companionArt,hatchTrophy} from './companions.js'
import {itemArt} from './pack-art.js'
import {icon} from './art/icons.js'

const pages=['Hunts','Stories','Diaries','Maps','Trophies','Patterns']
const memory=new WeakMap()
const planets=Array.from({length:20},(_,i)=>i)
const progress=(n,max)=>n+' / '+max
const contractStatus=(l,q)=>l.warrant?.id===q.id?progress(l.warrant.kills,q.count)+' · '+guildWorld(l.warrant.world):q.marks+' marks'
const checks=diary=>diaryGoals.filter(([k,n])=>diary?.[k]>=n).length

export function lodgePanel(g,body,{el,btn,openPanel,close,toast}){
  const s=g.s,l=s.ledger,here=planetIndex(s),on=i=>!s.inOrbit&&i===here
  const current=planets.includes(here)?here:0
  const view=memory.get(g)||{page:'Hunts',Hunts:contracts.findIndex(q=>q.id===l.warrant?.id),
    Stories:stories[current]?current:0,Diaries:current,Trophies:current%4}
  memory.set(g,view)
  const tabs=el('div','tabs logTabs guildTabs'),score=el('span','guildScore')
  const stage=el('div','logStage guildStage lodgeStage'),list=el('div','logList'),page=el('article','logPage')
  const scroll=el('div','logScroll'),actions=el('div','logActions')
  stage.append(list,page);page.append(scroll,actions);body.append(tabs,stage)
  const switchTo=(name,i)=>{
    view.page=name
    if(i!==undefined)view[name]=i
    draw(true)
  }
  const buttons=pages.map(p=>btn(p,()=>switchTo(p),''))
  tabs.append(...buttons,score)
  const line=(text,style='')=>scroll.append(el('p',style,text))
  const heading=text=>scroll.append(el('h4','',text))
  const title=(art,name,sub)=>{
    const hero=el('div','guildTool'),label=el('div')
    label.append(el('small','',sub),el('h3','',name))
    hero.append(art,label);scroll.append(hero)
  }
  const card=(key,text)=>{
    const row=el('p','guildNext')
    row.append(el('small','',key),el('div','',text))
    scroll.append(row)
  }
  const step=(text,ok,n='·')=>{
    const row=el('div','logStep '+(ok?'done':'next'))
    row.append(el('span','',ok?'✓':n),el('div','',text))
    scroll.append(row)
  }
  const action=(label,fn,disabled=false)=>{
    const b=btn(label,()=>{if(fn())draw();else toast('Check your requirements')},'action primary')
    b.disabled=!!disabled;actions.append(b)
  }
  function pin(site){
    const pos=site==='harbor'?[0,0]:g.goals[site]
    if(!pos||s.inside||s.inOrbit)return
    const text=site==='harbor'?'landing':site==='dungeon'?'vault':site
    if(atSite(g,site)){
      line(['cave','dungeon'].includes(site)?'Go inside the '+text+'.':'Leave this region and return to register the visit.','desc')
      return
    }
    actions.append(btn('Pin '+text+' · '+pos[0]+', '+(-pos[1]),()=>{
      s.pin={r:s.r,i:pos[0],j:pos[1],quest:'lodge',title:text}
      g.emit('save');close();toast('Marked the '+text)
    },'action primary'))
  }
  function hunt(q){
    const w=l.warrant,active=w?.id===q.id,level=rank(s,'hunting')
    title(icon('bow'),q.name,'Master Fen · Hunting '+level+' / 99')
    card(active?guildWorld(w.world)+' · '+progress(w.kills,q.count):'Hunting level '+q.level,q.goal+' × '+q.count)
    line(q.hint)
    line(markReward(l,q)+' marks · '+(35+q.level*6)+' Hunting XP','guildEnough')
    if(active){
      if(!on(w.world))line('Return to '+guildWorld(w.world)+' to finish this hunt.','guildShort')
      else if(w.kills>=q.count)action('Claim marks',()=>redeemWarrant(g))
      else if(['cave','vault'].includes(q.id)&&!s.inside&&!atSite(g,q.id==='vault'?'dungeon':'cave'))pin(q.id==='vault'?'dungeon':'cave')
      if(w.kills<q.count)actions.append(btn('Abandon',()=>{
        actions.replaceChildren(btn('Keep',()=>draw()),btn('Lose progress',()=>{dropWarrant(g);draw()},'action primary'))
      }))
    }else if(w){
      actions.append(btn('Active hunt',()=>switchTo('Hunts',contracts.findIndex(c=>c.id===w.id)),'action primary'))
    }else if(!on(current))line('Land on a planet first.','guildShort')
    else action('Hunt on '+guildWorld(here),()=>takeWarrant(g,q.id),level<q.level)
    heading('Fen’s supplies · '+l.marks+' marks')
    for(const u of upgrades){
      const buy=btn(l[u]?'✓ '+u.name:u.name+' · '+u.cost+' marks',()=>{
        if(buyUpgrade(g,u.id))draw()
      },'guildLink')
      buy.disabled=l[u.id]||l.marks<u.cost;scroll.append(buy,el('div','desc',u.detail))
    }
    line('Finish three hunts to find a map if you have none. Warrants stay on the planet where you took them.','desc')
  }
  function story(q){
    const rec=l.stories[q.id],i=rec?.step||0,task=q.steps[i]
    title(icon(q.art),q.name,guildWorld(q.world)+' · '+progress(i,q.steps.length))
    line(q.text)
    if(rec?.done)line(q.ending,'logStory')
    else if(!on(q.world))line('Travel to '+guildWorld(q.world)+' to continue.','guildShort')
    else if(!rec)action('Begin story',()=>beginStory(g,q.id))
    else{
      card('Step '+(i+1)+(task.count?' · '+progress(rec.n,task.count):''),task.text)
      if(task.kind==='puzzle')task.options.forEach((label,n)=>{
        scroll.append(btn(label,()=>{if(respond(g,q.id,n))draw();else toast('Try a different answer')},'guildLink'))
      })
      if(task.site)pin(task.site)
    }
    heading(rec?.done?'Permanent reward earned':'Permanent reward')
    line(q.reward,'guildEnough')
    if(rec?.done)actions.append(btn('View formula',()=>switchTo('Patterns',patterns.findIndex(r=>r.story===q.id)),'action primary'))
    if(i)heading('Journal')
    q.steps.slice(0,i).forEach(t=>step(t.text,true))
  }
  function diary(world){
    const d=l.diaries[world]
    title(icon('book'),guildWorld(world),'Field diary · '+progress(checks(d),diaryGoals.length)+' stamps')
    line('Earn every stamp here to improve your specimen odds on this planet.')
    for(const [id,n] of diaryGoals){
      const count=d?.[id]||0
      step(stamps[id]+(n>1?' · '+progress(count,n):''),count>=n)
    }
    line('12 marks · 160 Astronomy XP · Local specimens one step easier, e.g. 1 in 4 becomes 1 in 3.','guildEnough')
    if(d?.done)card('Complete','Research bonus active.')
    else if(diaryComplete(d))action('Claim diary',()=>claimDiary(g,world))
    else if(on(world)&&!s.inside){
      const target=['village','city','cave'].find(k=>!d?.[k]&&!atSite(g,k))
      if(target)pin(target)
    }
  }
  function treasure(){
    const m=l.map
    title(icon('compass'),m?guildWorld(m.world)+' treasure':'Treasure maps',l.maps+' maps solved')
    if(m){
      const site=mapSite(m)
      card('Clue '+(m.step+1)+' of 3',clues[site])
      if(!on(m.world))line('Travel to '+guildWorld(m.world)+'.','guildShort')
      else if(s.inside)line('Return outdoors to follow this clue.')
      else if(!atSite(g,site))pin(site)
      else if(!g.canRest())line('Move away from danger to search.','guildShort')
      else action('Search here',()=>searchMap(g))
    }else{
      line('Gather, fish or defeat monsters to find a three-stop treasure map. One at a time.')
      card('Chance · 1 in '+(l.lens?16:32),'Guaranteed in '+(60-l.streak)+' more actions or after '+(3-l.completed%3)+' more hunts.')
    }
    heading('Seal collection · '+Object.values(l.relics).filter(Boolean).length+' / 4')
    sealNames.forEach((name,i)=>step(name+' × '+l.relics[i],l.relics[i]>0))
    line('90 Archaeology XP · 5 marks · 55–100 crowns per map','guildEnough')
  }
  function trophy(i){
    const p=pets[i],have=s.companions.roster.some(o=>o.kind===p.kind),ready=l.scales[i]===28
    title(companionArt(p.kind),p.title,have?'Hatched':ready?'Egg found':'Guardian egg')
    line(p.work)
    card('Guardians and lair chiefs',planets.filter(n=>n%4===i).map(guildWorld).join(' · '))
    if(have)actions.append(btn('Companions',()=>openPanel('companions'),'action primary'))
    else if(ready)action('Hatch '+p.name,()=>hatchTrophy(g,p.kind))
    else line('1 in 28 per guardian. Guaranteed in '+(28-l.scales[i])+' more matching defeats.','guildEnough')
    line('Eggs are kept here until you hatch them. Only the companion you bring along can help.','desc')
  }
  function pattern(r){
    const study=disciplines[r.skill],issue=patternIssue(g,r)
    title(itemArt(Object.keys(r.gain)[0]),r.name,guildSkill(r.skill)+' '+rank(s,r.skill)+' · Requires '+r.level)
    if(study){
      const rate=studyChance(s,r.skill)
      card(study[0]+' · '+progress(l.notes[r.skill],r.notes),study[1]+(rate?' · 1 in '+rate+' chance.':' · Studies start at level 12.'))
    }else{
      const i=stories.findIndex(q=>q.id===r.story)
      scroll.append(btn(stories[i].name+' ›',()=>switchTo('Stories',i),'guildLink'))
    }
    heading('Supplies')
    for(const [id,n] of Object.entries(ingredientPlan(s,r.cost))){
      const held=amount(s,id)
      step(guildLabel(id)+' · '+progress(held,n),held>=n)
    }
    heading('Makes')
    line(Object.entries(r.gain).map(([id,n])=>n+' '+guildLabel(id)).join(' · '),'guildEnough')
    if(issue)line(issue,'guildShort')
    action('Craft',()=>makePattern(g,r.id),issue)
  }
  function draw(reveal=false){
    const previous=list.scrollTop,p=view.page
    buttons.forEach((b,i)=>b.classList.toggle('current',p===pages[i]))
    score.textContent=l.marks+' marks'
    list.replaceChildren();scroll.replaceChildren();scroll.scrollTop=0
    actions.replaceChildren(btn('Guild',()=>openPanel('guild'),'guildLink'))
    let selected
    const row=(i,art,name,sub,state,render)=>{
      const active=i===Math.max(0,view[p]||0)
      const b=btn('',()=>switchTo(p,i),'logChoice'),label=el('div')
      label.append(el('small','',sub),el('strong','',name),el('small','logState',state))
      b.setAttribute('aria-pressed',String(active))
      b.append(art,label);list.append(b)
      if(active){selected=b;render()}
    }
    if(p==='Hunts')contracts.forEach((q,i)=>row(i,icon('bow'),q.name,'Hunting '+q.level,contractStatus(l,q),()=>hunt(q)))
    if(p==='Stories')stories.forEach((q,i)=>row(i,icon(q.art),q.name,guildWorld(q.world),
      l.stories[q.id]?.done?'Complete':l.stories[q.id]?'Active':'New',()=>story(q)))
    if(p==='Diaries')planets.forEach(i=>row(i,icon('book'),guildWorld(i),on(i)?'Here':'Diary',
      l.diaries[i]?.done?'Complete':progress(checks(l.diaries[i]),diaryGoals.length),()=>diary(i)))
    if(p==='Maps')row(0,icon('compass'),'Treasure maps','Field notes',l.map?'Active map':'Find a map',treasure)
    if(p==='Trophies')pets.forEach((a,i)=>row(i,companionArt(a.kind),a.title,'Guardian egg',
      l.scales[i]===28?'Found':progress(l.scales[i],28),()=>trophy(i)))
    if(p==='Patterns')patterns.forEach((r,i)=>row(i,itemArt(Object.keys(r.gain)[0]),r.name,guildSkill(r.skill)+' '+r.level,
      patternIssue(g,r)?'Requirements':'Ready',()=>pattern(r)))
    list.scrollTop=previous
    if(reveal)selected?.scrollIntoView({block:'nearest'})
  }
  draw(true)
}

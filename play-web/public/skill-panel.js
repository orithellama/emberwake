import {selectOutfit} from './gear.js'
import {gearArt} from './art/gear.js'
import {icon} from './art/icons.js'
import {courierPortrait} from './art/courier.js'
import {nextXP,skillThreshold} from './progression.js'
import {groups,trades,progress,describe,batchRecipe} from './professions.js'
import {skillUnlocks} from './skill-unlocks.js'
import {ingredientPlan} from './harvests.js'
import {courseById} from './skill-courses.js'
import {activities as offers,performActivity} from './specialist-skills.js'
import {skills} from './game.js'
import {slayerPanel} from './slayer-panel.js'
import {slayerRecord,slayerTarget,hunts} from './slayer-data.js'

// The other eight field and weapon skills already back a profession.
const field=[
  {id:'combat',group:'Combat',art:'skull',desc:'Defeat enemies and finish guild patrols. Each weapon also trains its own mastery.',reward:'Signal the patrol at a watchpost'},
  {id:'craft',group:'Artisan',art:'hammer',desc:'Process crops in Nature, brew tonics or temper your blade. Visit the library for a daily reading reward.',reward:'Repair observatory gears and spot the marked cup at a fair'},
  {id:'fire',group:'Artisan',art:'fire',desc:'Light a campfire on dry ground with two pieces of wood for 15 XP. Light a torch in Survival for 6 XP.',reward:'Kindle the sacred fire at a sanctuary'},
]
const symbols={cooking:'stew',hunting:'bait',smithing:'parts',tailoring:'hide',engineering:'gear',
  robotics:'pilot',summoning:'essence',astronomy:'chart',enchanting:'focus',farming:'seed',diplomacy:'mail'}
const activities={
  combat:'grimoire',swordsmanship:'grimoire',archery:'grimoire',marksmanship:'grimoire',magic:'grimoire',
  defense:'adventure',stealth:'adventure',engineering:'upgrades',piloting:'hangar',
  cooking:'fish',fishing:'fish',smithing:'forge',construction:'council',farming:'domain',
  hunting:'companions',summoning:'companions',robotics:'companions',astronomy:'map',
  alchemy:'craft',craft:'craft',fire:'craft',diplomacy:'council',archaeology:'relics',
}
const links={grimoire:'Fighting book',adventure:'Survival',upgrades:'Ship upgrades',hangar:'Hangar',
  fish:'Fishing',forge:'Forge',domain:'Growth',companions:'Companions',
  map:'Map',craft:'Crafting',council:'War & aid',relics:'Keepsakes'}
const rewardIcon=m=>m.gear?gearArt(m.gear):icon(m.art)
const format=n=>n.toLocaleString('en-US')

export function skillRows(s){
  const all=trades.map(t=>({...t,art:symbols[t.id]||t.art,...progress(s,t.id)}))
  for(const t of field)all.push({...t,name:skills[t.id],...progress(s,t.id)})
  return ['Combat',...groups.filter(g=>g!=='Combat')].flatMap(group=>all.filter(t=>t.group===group))
}

export const unlocks=t=>skillUnlocks(t).filter(m=>m.level>1)

export function skillPanel(game,body,{btn,el,openPanel}){
  const {s}=game,rows=skillRows(s)
  const header=body.previousElementSibling,heading=header.firstElementChild
  const node=(cls,text)=>el('div',cls,text)
  const meter=(fraction,label,goal)=>{
    const bar=node('meter'),fill=el('i')
    const pct=Math.floor(100*fraction)
    fill.style.width=pct+'%'
    bar.append(fill)
    if(label){
      bar.setAttribute('role','progressbar')
      bar.setAttribute('aria-label',label)
      bar.setAttribute('aria-valuenow',pct)
      bar.setAttribute('aria-valuetext',goal)
    }
    return bar
  }
  heading.prepend(courierPortrait(s))
  heading.append(el('span','','Lv. '+s.level))
  const hero=node('skillCourier'),vitals=node('skillVitals')
  hero.append(node('',format(s.xp)+' / '+format(nextXP(s))+' XP'),
    meter(s.xp/nextXP(s),'Courier',format(nextXP(s)-s.xp)+' XP to Lv. '+(s.level+1)))
  vitals.append(icon('heart'),el('span','',s.hp+' / '+game.max),icon('skull'),el('span','',format(s.kills)))
  vitals.setAttribute('aria-label',s.hp+' / '+game.max+' HP · '+s.kills+' foes slain')
  header.lastElementChild.before(hero,vitals)

  const stage=node('skillStage'),left=node('skillLeft'),filters=node('skillFilters'),grid=node('skillGrid')
  const detail=el('section','skillDetail'),foot=node('skillFooter')
  detail.setAttribute('aria-live','polite')
  body.append(stage,foot)
  stage.append(left,detail)
  left.append(filters,grid)
  const totals=node('skillTotals')
  totals.append(icon('star'),el('span','','Total level '+format(rows.reduce((sum,t)=>sum+t.level,0))),
    el('span','',format(rows.reduce((sum,t)=>sum+t.xp,0))+' skill XP'))
  foot.append(totals)
  let selected=rows[0],gridTop=0
  const link=(name,art,to)=>{
    const b=btn(name,()=>openPanel(to),'skillLink')
    b.prepend(icon(art))
    foot.append(b)
  }
  link('Courier','helmet','hero')
  link('Fighting book','grimoire','grimoire')
  link('Professions','hammer','professions')
  link('Survival','heart','adventure')

  function inspect(t,guide=false){
    if(!left.hidden)gridTop=grid.scrollTop
    stage.classList.toggle('readingLevels',guide)
    if(guide){
      left.hidden=true
    }else{
      stage.querySelector('.levelGuide')?.remove()
      left.hidden=false
      grid.scrollTop=gridTop
    }
    selected=t
    for(const b of grid.children)b.setAttribute('aria-pressed',b.dataset.skill===t.id)
    const top=node('skillTop'),portrait=node('skillBadge'),summary=node('skillSummary')
    portrait.append(icon(t.art))
    summary.append(el('span','',t.group+' · Lv. '+t.level+' / 99'),el('h3','',t.name),
      el('span','skillLifetime',format(t.xp)+' total XP'))
    top.append(portrait,summary)
    const xp=node('skillXP'),values=node('skillValues')
    const goal=t.toNext?format(t.toNext)+' XP to Lv. '+(t.level+1):'Mastered'
    values.append(el('span','',goal),el('span','',Math.floor(t.fraction*100)+'%'))
    xp.append(values,meter(t.fraction,t.name,goal))
    if(t.toNext){
      const start=skillThreshold(t.level)
      xp.append(node('skillThisLevel',format(t.xp-start)+' / '+format(t.xp+t.toNext-start)+' XP this level'))
    }
    const notes=node('skillNotes')
    notes.append(xp,node('skillDescription',t.desc))
    if(t.id==='slayer'){
      const record=slayerRecord(s),task=slayerTarget(s)
      notes.append(node('skillLabel',record.rank.name+' · '+record.balance+' marks'),
        node('skillRecipe',record.total+' contracts · Streak '+record.streak))
      if(task)notes.append(node('slayerDetail',task.name+' · '+task.count+' / '+task.need))
    }
    if(t.quest){
      const count=t.id==='marksmanship'?Math.min(t.need,t.xp):s.lessons.progress[t.id]
      const reward=s.lessons.claimed[t.id]?t.tool+(s.lessons.equipped===t.id?' · Equipped':' · Unlocked'):
        count>=t.need?'Claim '+t.tool+' in Activities':t.goal+' · '+count+' / '+t.need
      notes.append(node('skillLabel',t.quest),node('skillRecipe',reward))
    }
    const milestones=skillUnlocks(t,s)
    const remaining=milestones.filter(m=>m.level>t.level)
    const list=remaining.length?remaining.slice(0,3):milestones.slice(-3)
    if(list.length)notes.append(node('skillLabel',remaining.length?'Next unlocks':'Latest unlocks'))
    for(const m of list){
      const row=node('skillMilestone')
      row.append(rewardIcon(m),el('span','','Lv. '+m.level),el('span','',m.title))
      notes.append(row)
    }
    if(t.action){
      notes.append(node('skillLabel',t.action+' · Lv. 2'),
        node('skillRecipe',describe(ingredientPlan(s,t.cost))+' → '+describe(batchRecipe(s,t,1).gain)))
    }
    const actions=node('skillActions')
    if(t.quest)actions.append(btn('Activities',()=>{
      if(!guide)inspect(t,true)
      showActivities(t)
    },'action primary'))
    if(t.id==='construction'&&t.level===1)actions.append(btn('Saw braces',()=>openPanel('guild',{recipe:'frame'}),'action primary'))
    else if(t.action)actions.append(btn('Workshop',()=>{
      game.guild=t.group
      openPanel('professions')
      document.querySelector('#panel [role="progressbar"][aria-label="'+t.name+'"]')?.closest('.row')?.scrollIntoView({block:'nearest'})
    },t.quest?'action':'action primary'))
    const to=activities[t.id]
    if(to)actions.append(btn(t.id==='construction'?'Public works':links[to],()=>openPanel(to),t.action?'action':'action primary'))
    const open=btn(guide?'All skills':'View levels 1–99',()=>{
      if(!guide)return inspect(t,true)
      inspect(t)
      grid.querySelector('[aria-pressed=true]').focus()
    },'levelOpen')
    open.prepend(icon(guide?'star':'book'))
    detail.replaceChildren(open,top,notes,actions)
    if(guide)showGuide(t,milestones,open)
  }
  function showActivities(t,message='',scroll=0,view={}){
    stage.querySelector('.levelGuide')?.remove()
    const book=el('section','levelGuide skillActivities'),tools=node('levelTools'),list=node('levelList')
    const equipped=courseById[s.lessons.equipped]
    const notice=node('activityStatus',message||(t.id==='slayer'?'':'Field tool · '+(equipped?.tool||'None equipped')))
    notice.setAttribute('role','status')
    tools.append(node('levelHeading','Activities'),btn('Levels 1–99',()=>{
      book.remove()
      inspect(t,true)
    },''))
    const items=offers(game,t.id)
    function offerRow(offer){
      const row=node('levelEntry'),meta=node('levelMeta')
      const doIt=btn(offer.name,()=>{
        if(!book.isConnected)return
        const error=performActivity(game,t.id,offer.key)
        const xp=progress(s,t.id).xp-t.xp
        game.skillGuide=t.id
        const changed=t.id==='slayer'&&!error&&(hunts[offer.key]||['claim','abandon'].includes(offer.key))
        const result=changed&&hunts[offer.key]?'Accepted · '+offer.name:offer.name+' ✓'
        game.skillActivity={message:error||result+(xp?' · +'+xp+' XP':''),scroll:changed?0:list.scrollTop,view:changed?{tab:'jobs'}:view}
        openPanel('skills')
      },'action')
      doIt.disabled=!!offer.issue
      doIt.dataset.activity=offer.key
      meta.append(doIt,el('span','levelNumber','Lv. '+offer.min))
      row.append(meta,node('levelInfo',offer.description))
      if(offer.bill)row.append(node('activityCost',offer.bill))
      if(offer.issue)row.append(node('activityIssue',offer.issue))
      return row
    }
    if(t.id==='slayer')slayerPanel(game,{book,tools,list,notice,btn,el,meter,items,offerRow,view})
    else{
      for(const offer of items){
        const row=offerRow(offer)
        if(offer.key==='reward'&&!offer.issue)list.prepend(row)
        else list.append(row)
      }
      book.append(tools,notice,list)
    }
    stage.append(book)
    list.tabIndex=0
    list.scrollTop=scroll
    list.focus({preventScroll:true})
  }
  function showGuide(t,milestones,back){
    const book=el('section','levelGuide'),tools=node('levelTools')
    const tabs=node('levelTabs'),list=node('levelList')
    const all=Array.from({length:99},(_,i)=>[])
    for(const m of milestones)all[m.level-1].push(m)
    list.tabIndex=0
    list.setAttribute('role','list')
    list.setAttribute('aria-label',t.name+' levels 1 to 99')
    let onlyUnlocks=false
    const toggle=btn('Unlocks only',()=>{
      onlyUnlocks=!onlyUnlocks
      draw(first().dataset.level)
    },'')
    const current=btn('My level',()=>{
      if(!all[t.level-1].length&&onlyUnlocks){
        onlyUnlocks=false
        draw(t.level)
      }else jump(t.level)
    },'')
    tools.append(node('levelHeading','Levels 1–99'),toggle,current)
    for(let n=1;n<99;n+=20){
      const last=Math.min(99,n+19)
      tabs.append(btn(n+'–'+last,()=>jump(n),''))
    }
    book.append(tools,tabs,list)
    stage.append(book)
    function first(){
      for(const row of list.children)if(row.offsetTop+row.offsetHeight>list.scrollTop+6)return row
      return list.lastElementChild
    }
    function mark(){
      const active=Math.floor((first().dataset.level-1)/20)
      for(const [i,b] of [...tabs.children].entries())b.setAttribute('aria-pressed',i===active)
    }
    function jump(level){
      const target=Array.from(list.children).find(n=>+n.dataset.level>=level)||list.lastElementChild
      list.scrollTop=target.offsetTop-4
      mark()
    }
    function draw(level){
      toggle.setAttribute('aria-pressed',onlyUnlocks)
      for(const [i,b] of [...tabs.children].entries())b.disabled=onlyUnlocks&&!all.slice(20*i,20*i+20).some(items=>items.length)
      list.replaceChildren()
      for(const [i,items] of all.entries()){
        if(!items.length&&onlyUnlocks)continue
        const n=i+1,earned=n<=t.level,xp=skillThreshold(n)
        const row=node('levelEntry'),status=n===t.level?'Current':earned?'Earned':'Locked'
        row.dataset.level=n
        row.dataset.status=status
        row.setAttribute('role','listitem')
        if(n===t.level)row.setAttribute('aria-current','step')
        const meta=node('levelMeta')
        meta.append(el('span','levelNumber','Lv. '+n),el('span','levelCost',format(xp)+' XP'),el('span','levelStatus',status))
        row.append(meta)
        for(const m of items){
          const reward=node('levelReward'),text=node('',m.title)
          if(m.detail)text.append(node('levelInfo',m.detail))
          reward.append(rewardIcon(m),text)
          if(m.gear?.uniform!=null){
            const preview=btn('Preview',()=>{
              selectOutfit(game,m.gear)
              openPanel('forge')
            },'levelPreview')
            preview.setAttribute('aria-label','Preview '+m.gear.name)
            reward.append(preview)
          }
          row.append(reward)
        }
        list.append(row)
      }
      jump(level)
    }
    list.onscroll=mark
    draw(t.level)
    back.focus({preventScroll:true})
  }
  function filter(group){
    const visible=rows.filter(t=>group==='All'||group===t.group)
    for(const b of filters.children)b.setAttribute('aria-pressed',b.textContent===group)
    grid.replaceChildren()
    for(const t of visible){
      const b=btn('',()=>inspect(t,true),'skillTile')
      b.dataset.skill=t.id
      b.title=t.name+' · '+(t.toNext?format(t.toNext)+' XP to Lv. '+(t.level+1):'Mastered')
      b.setAttribute('aria-label',t.name+' · Level '+t.level)
      const text=node('skillName',t.name),progress=node('skillRank')
      progress.append(el('span','','Lv. '+t.level),meter(t.fraction))
      b.append(icon(t.art),text,progress)
      grid.append(b)
    }
    inspect(visible.includes(selected)?selected:visible[0])
    grid.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest'})
  }
  grid.onkeydown=event=>{
    if(!event.key.startsWith('Arrow'))return
    const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:columns,ArrowUp:-columns}[event.key]
    const to=grid.children[Array.from(grid.children).indexOf(event.target)+delta]
    event.preventDefault()
    if(to){to.focus();inspect(rows.find(t=>t.id===to.dataset.skill))}
  }
  for(const group of ['All',...new Set(rows.map(t=>t.group))]){
    filters.append(btn(group,()=>filter(group),''))
  }
  filter('All')
  if(game.skillGuide){
    const t=rows.find(t=>t.id===game.skillGuide)
    delete game.skillGuide
    if(t)inspect(t,true)
    if(t?.quest&&game.skillActivity)showActivities(t,game.skillActivity.message,game.skillActivity.scroll,game.skillActivity.view)
    delete game.skillActivity
  }
}

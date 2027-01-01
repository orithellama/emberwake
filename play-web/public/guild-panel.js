import {guideURL} from './guide-links.js'
import {guildQuests,guildRecipes,guildLabel,guildSkill,guildWorld,guildSupplies,guildIngredients,ingredientName} from './guild-data.js'
import {guildSites,guildPoints,guildLevel,guildLock,acceptGuild,deliveryIssue,finishGuild,
  solveGuild,guildById,makeGuild,recipeIssue} from './guild.js'
import {amount} from './professions.js'
import {planetIndex,raw} from './harvests.js'
import {icon} from './art/icons.js'
import {itemArt} from './pack-art.js'
import {journalScene} from './art/journal.js'
import {bonuses,gearInfo} from './gear.js'
import {surveys} from './starfields.js'
import {lodgePanel} from './lodge-panel.js'

const memory=new WeakMap()
const pictures=['cow','villager','angel','ship','letter','portal']
const arcs=[...new Set(guildQuests.map(q=>q.arc))]
const supplies={
  flower:'Pick yellow Sunleaf in Bloomreach.',wood:'Chop any tree or pick up fallen logs. You can mix wood types.',
  shroom:'Pick Glowshrooms on Bloomreach.',roseberry:'Pick a berry bush on Bloomreach.',
  crystal:'Mine ordinary veins or open chests for Aether.',potion:'Brew a tonic in Craft or make rose cordial.'
}
const state=(s,q)=>s.guild[q.id]?.done?'Complete':s.guild[q.id]?.step===q.steps.length?'Deliver':
  s.guild[q.id]?'Active':guildLock(s,q)?'Locked':'Available'

export function guildPanel(game,body,{el,btn,openPanel,close,toast,entry,recipe}){
  if(entry==='hunts')return lodgePanel(game,body,{el,btn,openPanel,close,toast})
  const {s}=game
  const view=memory.get(game)||{quest:guildQuests[0].id,recipe:guildRecipes[0].id}
  memory.set(game,view)
  let crafting=false,filter='',category=''
  const tabs=el('div','tabs logTabs guildTabs'),stage=el('div','logStage guildStage')
  const side=el('div','guildSide'),list=el('div','logList'),page=el('article','logPage')
  const pick=el('select','guildFilter'),score=el('span','guildScore')
  pick.setAttribute('aria-label','Filter guild entries')
  pick.onchange=()=>{if(crafting)category=pick.value;else filter=pick.value;draw(true)}
  function choose(book,id){
    crafting=book
    if(id){
      if(crafting){view.recipe=id;category=''}
      else{view.quest=id;filter=''}
    }
    draw(true)
  }
  const ledger=btn('Quests',()=>{filter='';choose(false)},''),workshop=btn('Workshop',()=>choose(true),'')
  const active=btn('Active',()=>{filter='In progress';choose(false)},'')
  tabs.append(ledger,active,workshop,btn('Hunter lodge',()=>openPanel('hunts'),''),btn('Journal',()=>openPanel('journal'),''),score)
  side.append(pick,list);stage.append(side,page);body.append(tabs,stage)
  function wiki(id){
    const a=el('a','guildWiki','Guide ↗')
    a.target='_blank';a.rel='noopener'
    a.href=guideURL('?category='+(crafting?'Crafting#guild-recipe-':'Quests&series=Guild#guild-quest-')+id)
    return a
  }
  function status(q){
    const st=state(s,q)
    return st==='Active'?st+' · '+s.guild[q.id].step+'/'+q.steps.length:st
  }
  function draw(reveal=false){
    const prev=list.scrollTop
    ledger.classList.toggle('current',!crafting&&filter!=='In progress')
    active.classList.toggle('current',!crafting&&filter==='In progress')
    workshop.classList.toggle('current',crafting)
    const total=guildQuests.filter(q=>s.guild[q.id]?.done).length
    score.textContent=total+'/'+guildQuests.length+' · '+guildPoints(s)+' QP'
    score.title='Completed quests · Quest points'
    const labels=crafting?['All recipes','Ready to make',...new Set(guildRecipes.map(r=>r.skill))]:['All quests','Available','In progress','Complete','Locked',...arcs]
    pick.replaceChildren(...labels.map((name,i)=>{
      const o=el('option','',i>1&&crafting?guildSkill(name):name)
      o.value=i?name:''
      return o
    }))
    pick.value=crafting?category:filter
    const entries=crafting?guildRecipes.filter(r=>!category||category===r.skill||category==='Ready to make'&&!recipeIssue(game,r)):
      guildQuests.filter(q=>!filter||filter===q.arc||filter===state(s,q)||filter==='In progress'&&['Active','Deliver'].includes(state(s,q)))
    const key=crafting?'recipe':'quest'
    const current=entries.find(e=>e.id===view[key])||entries[0]
    list.replaceChildren()
    if(!current){
      const note=el('div','guildBlank')
      note.append(icon(crafting?'hammer':'mail'),el('p','',crafting?'No recipes match. Browse all recipes for ingredients.':'No quests here yet. Accept a commission to start earning quest points.'),
        btn(crafting?'All recipes':'All quests',()=>{category=filter='';draw(true)}))
      page.replaceChildren(note)
      return
    }
    view[key]=current.id
    let selected
    for(const e of entries){
      const b=btn('',()=>{view[key]=e.id;draw()},'logChoice')
      b.dataset.guild=e.id
      const copy=el('div')
      const st=crafting?recipeIssue(game,e)?'Requirements':'Ready to make':status(e)
      copy.append(el('small','',crafting?guildSkill(e.skill)+' · Lv. '+e.level:e.tier+' · '+guildWorld(e.turnIn.world)),
        el('strong','',e.title),el('small',st==='Locked'||st==='Requirements'?'':'logState',st))
      b.append(crafting?itemArt(Object.keys(e.gain)[0]):icon(e.icon),copy)
      b.setAttribute('aria-pressed',String(e===current))
      if(e===current)selected=b
      list.append(b)
    }
    list.scrollTop=prev
    if(reveal)selected.scrollIntoView({block:'nearest'})
    const scroll=el('div','logScroll'),buttons=el('div','logActions')
    page.replaceChildren(scroll,buttons)
    buttons.append(wiki(current.id))
    if(crafting)showRecipe(current,scroll,buttons)
    else showQuest(current,scroll,buttons)
  }

  function loot(node,title,goods,xp={},compare=false){
    const row=el('div','logRewards')
    for(const [id,n] of Object.entries(goods)){
      const held=compare?amount(s,id):0
      const name=crafting&&compare?ingredientName(s,id,n):guildLabel(id)
      const item=el('span',compare?(held<n?'guildShort':'guildEnough'):'',(compare?held+'/':'')+n+' '+name)
      item.prepend(itemArt(id));row.append(item)
    }
    for(const [id,n] of Object.entries(xp)){
      const star=el('span','',n+' '+guildSkill(id)+' XP')
      star.prepend(icon('star'));row.append(star)
    }
    if(row.childElementCount)node.append(el('h4','',title),row)
  }
  function showRecipe(r,scroll,buttons){
    const gain=Object.keys(r.gain)[0],title=el('div','guildTool'),copy=el('div')
    copy.append(el('small','',guildSkill(r.skill)+' '+guildLevel(s,r.skill)+' / '+r.level+' required'),el('h3','',r.title))
    title.append(itemArt(gain),copy)
    scroll.append(title,el('p','',r.note))
    if(gain.startsWith('gear:'))scroll.append(el('div','guildEnough',bonuses(gearInfo(Number(gain.slice(5))).bonus)))
    const cost=guildIngredients(s,r)
    loot(scroll,'Ingredients · carried / needed',cost,{},true)
    loot(scroll,'You make',r.gain,{[r.skill]:r.xp})
    const issue=recipeIssue(game,r,cost)
    if(issue)scroll.append(el('p','guildShort',issue))
    const make=btn('Make one',()=>{
      if(!makeGuild(game,r.id))return toast(recipeIssue(game,r))
      toast(r.title+' · +'+r.xp+' '+guildSkill(r.skill)+' XP')
      draw()
    },'action primary')
    make.disabled=!!issue
    if(r.requires&&!s.guild[r.requires]?.done)buttons.append(btn('View quest',()=>choose(false,r.requires)))
    buttons.append(make)
    scroll.append(el('h4','','Where to find ingredients'))
    for(const id of Object.keys(cost)){
      const note=guildSupplies[id]?.[3]||raw[id]?.source||supplies[id]
      if(note)scroll.append(el('p','desc',note))
      const sub=guildRecipes.find(x=>x.gain[id])
      if(sub)scroll.append(btn(sub.title+' ›',()=>choose(true,sub.id),'guildLink'))
    }
  }
  function showQuest(q,scroll,buttons){
    const rec=s.guild[q.id],lock=guildLock(s,q),live=rec&&!rec.done
    const owner=q.turnIn,at=guildWorld(owner.world),index=rec?.step||0,step=q.steps[index]
    const hero=el('div','logHero'),caption=el('div','logCaption')
    const picture=pictures[arcs.indexOf(q.arc)]
    const r=owner.world<4?owner.world:surveys[owner.world-4].palette%4
    caption.append(el('small','',q.arc+' · '+q.points+' QP'),el('h3','',q.title),el('small','logBearing',q.patron))
    hero.append(journalScene({picture},r),caption)
    scroll.append(hero,el('p','',rec?.done?q.ending:q.story))
    if(!rec){
      const needs=Object.entries(q.levels).map(([k,n])=>guildSkill(k)+' '+guildLevel(s,k)+' / '+n)
      scroll.append(el('h4','','Skills · current / required'),el('div',lock?'':'guildEnough',needs.join(' · ')))
      if(q.requires.length){
        const missing=q.requires.filter(id=>!s.guild[id]?.done)
        scroll.append(el('h4','','Prior quests · '+(q.requires.length-missing.length)+'/'+q.requires.length))
        for(const id of missing)scroll.append(btn(guildById[id].title+' ›',()=>choose(false,id),'guildLink'))
      }
      if(lock)scroll.append(el('p','guildShort',lock))
      const start=btn(lock?'Locked':'Accept quest',()=>{if(acceptGuild(game,q.id)){filter='';draw(true)}},'action primary')
      start.disabled=!!lock
      buttons.append(start)
    }
    if(live){
      const prompt=el('div','guildNext')
      prompt.append(el('small','',step?'Now · '+(index+1)+' of '+q.steps.length:'Hand in'),
        el('div','',step?.guide||'Return outdoors to '+owner.name+' on '+at+' with all delivery items.'))
      if(step?.event==='solve'){
        prompt.append(el('p','',step.text))
        step.options.forEach((t,i)=>prompt.append(btn(t,()=>{
          if(solveGuild(game,q.id,i))draw()
          else toast('Try again · Check the clue')
        },'guildLink')))
      }
      scroll.append(prompt)
      const target=step?step.target:owner
      const pos=target?.site&&(guildSites[target.site]||game.goals[target.site])
      if(pos&&planetIndex(s)===target.world&&!s.inside&&(s.i!==pos[0]||s.j!==pos[1])){
        buttons.append(btn('Pin '+target.name,()=>{
          s.pin={r:s.r,i:pos[0],j:pos[1],quest:'guild-'+q.id,title:target.name}
          game.emit('save');close();toast(target.name+' · '+pos[0]+', '+(-pos[1]))
        },'action primary'))
      }
      if(!step){
        const issue=deliveryIssue(game,q)
        if(issue)scroll.append(el('p','guildShort',issue))
        const finish=btn('Hand in',()=>{if(finishGuild(game,q.id)){filter='';draw(true);toast('Complete · '+q.title)}},'action primary')
        finish.disabled=!!issue
        buttons.append(finish)
      }else if(step.event==='make')buttons.append(btn('View recipe',()=>choose(true,step.key),'action primary'))
      else if(step.event==='catch'||step.event==='cook')buttons.append(btn('Fishing',()=>openPanel('fish')))
      else if(!pos&&step.target&&planetIndex(s)!==target.world)buttons.append(btn('Star chart',()=>openPanel('map')))
    }
    const meter=el('div','logMeter'),fill=el('i')
    fill.style.width=(100*index/q.steps.length)+'%'
    meter.append(fill)
    scroll.append(el('h4','',rec?'Objectives · '+index+'/'+q.steps.length:'After accepting · in order'),meter)
    for(const [i,e] of q.steps.entries()){
      const row=el('div','logStep'+(i<index?' done':i===index?' next':''))
      const text=e.text+(e.count>1?' · '+(i<index?e.count:i===index&&rec?rec.count:0)+'/'+e.count:'')
      row.append(el('span','',i<index?'✓':i+1),el('div','',text))
      if(e.event==='make')row.append(btn('Recipe',()=>choose(true,e.key),'guildLink'))
      scroll.append(row)
    }
    loot(scroll,rec?.done?'Delivered':'Items to hand in',q.delivery,{},!rec?.done)
    scroll.append(el('p','desc','Hand in outdoors · '+owner.name+' · '+at))
    loot(scroll,rec?.done?'Rewards received':'Rewards',q.rewards,q.xp)
    for(const r of guildRecipes)if(r.requires===q.id)scroll.append(btn('Unlocks '+r.title+' ›',()=>choose(true,r.id),'guildLink'))
  }
  choose(!!recipe,recipe)
}

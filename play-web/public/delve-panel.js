import {guideURL} from './guide-links.js'
import {pointTo} from './path.js'
import {thrones,mythicGear} from './mythics.js'
import {task,advanceTask,victories,runOf,escapeDungeon,replay,redeem,floorStats} from './delves.js'
import {guardianSprite} from './art/guardians.js'
import {storyBosses} from './boss-roster.js'
import {gearArt} from './art/gear.js'
import {icon} from './art/icons.js'
import {bonuses} from './gear.js'

const activityLinks=[['guild','Guild quests','hammer'],['dungeons','Dungeons','portal'],['thrones','Twelve Thrones','crown'],['trials','Starfall Trials','star']]
export function activityBar(btn,openPanel,active=''){
  const bar=document.createElement('nav')
  bar.className='activityBar'
  bar.setAttribute('aria-label','Quest activities')
  for(const [id,name,art] of activityLinks){
    const b=btn(name,()=>openPanel(id),'activityLink')
    b.prepend(icon(art))
    if(id===active)b.setAttribute('aria-current','page')
    bar.append(b)
  }
  return bar
}
const best=ms=>ms?(ms/1000).toFixed(1)+'s':'—'
const choices=new WeakMap()
export function delvePanel(game,body,id,{btn,el,openPanel,close}){
  const {s,zone:z}=game,run=runOf(s),n=victories(s)
  const rows=s.court.records
  body.append(activityBar(btn,openPanel,id))
  const book=el('div','courtBook'),list=el('div','courtList'),page=el('article','courtPage')
  const text=(str,cls='')=>el('div',cls,str)
  const buttons=()=>el('div','courtActions')
  const link=hash=>{
    const a=el('a','action','Wiki guide ↗')
    a.href=guideURL(hash);a.target='_blank';a.rel='noopener'
    return a
  }
  const play=(name,fn)=>{
    const b=btn(name,()=>{if(fn())close()},'action primary')
    return b
  }
  const claim=(row,index)=>{
    const b=btn('Trade 200 shards',()=>{if(redeem(game,index))select(index)})
    b.disabled=row.shards<200
    return b
  }
  book.append(list,page);body.append(book)
  if(id==='dungeons'){
    book.classList.add('dungeonBook')
    list.append(text('Run journal','courtHeader'))
    const history=Object.entries(s.court.runs).sort((a,b)=>Number(b[1]===run)-Number(a[1]===run))
    if(!history.length)list.append(text('Your first clear will appear here.','courtTip'))
    for(const [key,value] of history){
      const [planet,i,j,type]=key.split(':')
      const name=planet[0]==='p'?s.space?.planets?.[planet.slice(1)]?.name||'Survey '+planet.slice(1):
        ['Bloomreach','Cinderdeep','Highmere','The Hush'][planet.slice(1)]
      const line=text((type==='depth'?'Buried roads':'Vault')+' · '+name,'courtRecord')
      line.append(text(i+', '+(-j)+' · '+value.wins+(value.wins===1?' clear':' clears')+' · Best '+best(value.best),'courtTip'))
      if(value===run)line.classList.add('current')
      list.append(line)
    }
    const active=run&&run.throne!=null?thrones[run.throne]:null
    const title=run?(active?.name||(z.depth?'Buried roads · B'+z.depth+' / 5':game.w.name+' vault')):'Find a dungeon'
    const hero=text('','courtHero')
    hero.append(icon(run?.scroll?'mail':'portal'),el('h3','',title))
    page.append(hero)
    if(run){
      const {left,total}=floorStats(z,run.bossOnly&&(!z.depth||z.depth===5))
      page.append(text(run.done?'100% cleared':(total-left)+' / '+total+' defeated on this floor','courtHeader'))
      const meter=el('progress','courtMeter')
      meter.max=total||1;meter.value=total-left
      meter.setAttribute('aria-label','Floor progress')
      page.append(meter)
      if(run.done){
        const actions=buttons()
        if(run.scroll){
          page.append(text('Scroll of Escape × 1','courtMint'),text('Bound to this entrance. Pick up your loot first. A rematch replaces the scroll.','courtTip'))
          actions.append(play('Use Scroll of Escape',()=>escapeDungeon(game)))
        }else if(run.paper){
          const scroll=z.objects.find(o=>!o.gone&&o.item==='escapeScroll')
          page.append(text('Scroll of Escape · On the ground','courtMint'),text(scroll?'Take the parchment before you leave. A rematch replaces it.':'Return to B5 to collect your scroll.','courtTip'))
          if(scroll)actions.append(btn('Find scroll',()=>{close();pointTo(game,{x:scroll.x,y:scroll.y},scroll)},'action primary'))
        }else page.append(text('Scroll used · Rematch to earn another.','courtTip'))
        page.append(actions)
        page.append(text('Rematch','courtHeader'),text('A full run restores monsters and chests. A boss rematch restores the guardian alone. Your first story rewards stay claimed.','courtTip'))
        const again=buttons()
        again.append(play('Full run',()=>replay(game)),play('Boss only',()=>replay(game,'boss')))
        if(active)again.append(play('Throne rematch',()=>replay(game,'throne',active.id)))
        page.append(again)
      }else{
        page.append(text('Time · '+best(run.ms)+'   /   Best full run · '+best(run.best),'courtMint'))
        if(active)page.append(text(active.tactic))
        if(!left&&z.depth<5)page.append(text('Floor clear. Take the northern stairs down.'))
        if(!z.depth&&!game.p.dungeon)page.append(text('The guardian is sealed. Follow the story in your quest log.','courtTip'))
      }
    }
    page.append(text('How to earn the scroll','courtHeader'),
      text('Defeat every enemy and the boss in a story vault, or clear all five floors beneath a quarry or ruin. When the last enemy falls, pick up the boss’s scroll and use it here. It takes no backpack space.'),
      text('An ordinary shrine cave has no final guardian. Look for the dungeon marker on the world map.','courtTip'))
    const links=buttons()
    links.append(btn('World map',()=>openPanel('map')),btn('Quest log',()=>openPanel('journal')),link('#guide-dungeons'))
    page.append(links)
    return
  }
  const header=text(n+' / 12 seals','courtHeader')
  list.append(header)
  const tabs=thrones.map(q=>{
    const row=rows[q.id],item=mythicGear[q.id]
    const b=btn('',()=>select(q.id),'courtChoice')
    const name=text(q.name)
    name.append(text(row.wins?'✓ '+row.wins+(row.wins===1?' win':' wins'):row.step>q.steps.length?'Ready to summon':row.step?'Step '+row.step+' / '+q.steps.length:'Courier Lv. '+q.level,'courtTip'))
    b.append(gearArt(item),name)
    list.append(b)
    return b
  })
  const last=btn('The Thirteenth Throne',()=>select(12),'courtChoice')
  last.prepend(icon('mail'));tabs.push(last);list.append(last)
  function select(index){
    choices.set(game,index)
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
    page.replaceChildren();page.scrollTop=0
    const item=mythicGear[index],q=thrones[index],row=rows[index]
    const section=el('div','courtHero')
    if(q){
      const portrait=guardianSprite({...storyBosses[q.form],hidden:true,color:q.color},1,1)
      const intro=text('Throne '+(index+1)+' · '+q.zone,'courtTip')
      intro.append(el('h3','',q.quest),text(q.hp.toLocaleString('en-US')+' HP · '+q.hit+' base hit · Courier '+q.level,'courtMint'))
      section.append(portrait,intro)
      page.append(section,text(q.story))
      const check=task(game,q)
      const stages=el('ol','courtSteps')
      q.steps.forEach((step,i)=>{
        const li=el('li',i+1<row.step?'done':'',(i+1<row.step?'✓ ':'')+step.text)
        if(i+1===row.step)li.append(text(step.guide,'courtTip'))
        stages.append(li)
      })
      page.append(stages)
      const go=buttons()
      if(!check.unlocked){
        const b=btn(check.action,()=>{if(advanceTask(game,q))select(index)},'action primary')
        b.disabled=!check.ok
        go.append(b,text(check.hint,'courtTip'))
      }else{
        const b=play('Summon '+q.name,()=>replay(game,'throne',index))
        b.disabled=!run?.done||!!z.depth||!game.p.dungeon
        go.append(b)
        if(b.disabled)page.append(text('Enter a fully cleared story vault on any planet to summon this boss.','courtMint'))
        else page.append(text('Summoning replaces your escape scroll. A win gives a fresh one.','courtTip'))
      }
      page.append(go,text('Break all three seals with F','courtHeader'),text(q.tactic))
    }else{
      page.append(el('h3','','The Thirteenth Throne'),text('Twelve empty chairs. One letter from Nell.','courtMint'),
        text(n===12?'“I thought they were guarding the weapons. Look down. The lock is under your feet.”':'Defeat all twelve rulers to open the last envelope.'))
      if(n===12&&!s.court.letter)page.append(btn('Open Nell’s letter',()=>{if(redeem(game,12))select(12)},'action primary'))
      if(s.court.letter)page.append(text('✓ The Last Word claimed','courtMint'))
    }
    const reward=el('div','courtReward'),copy=text(item.name,'courtHeader')
    copy.style.color=item.color
    copy.append(text('Mythic · '+item.skill+' '+item.need+' · '+bonuses(item.bonus),'courtTip'))
    reward.append(gearArt(item),copy)
    page.append(reward,text(item.passive),text('F · '+item.special+' — '+item.effect,'courtMint'),text('Set your special to follow the held weapon in the Fighting book.','courtTip'))
    const actions=buttons()
    if(q){
      page.append(text('1 in 150 per kill · '+row.shards+' / 200 shards · Best '+best(row.best),'courtTip'))
      actions.append(claim(row,index))
    }
    actions.append(link('?category=Quests&series=Thrones#'+(q?'throne-quest-'+q.id:'guide-thrones')))
    page.append(actions)
  }
  const index=choices.get(game)??run?.throne??0
  select(index)
  list.scrollTop=Math.max(0,tabs[index].offsetTop-tabs[0].offsetTop-32)
}

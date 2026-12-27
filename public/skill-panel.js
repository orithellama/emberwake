import {icon} from './art/icons.js'
import {courierPortrait} from './art/courier.js'
import {nextXP,skillProgress,skillThreshold} from './progression.js'
import {groups,trades,progress,describe} from './professions.js'
import {disciplines} from './disciplines.js'
import {skills} from './game.js'

// The other eight field and weapon skills already back a profession.
const field=[
  {id:'combat',group:'Combat',art:'skull',desc:'Defeat enemies and finish guild patrols. Each weapon also trains its own mastery.',reward:'Signal the patrol at a watchpost'},
  {id:'craft',group:'Artisan',art:'hammer',desc:'Brew tonics, temper your blade or build your town. Visit the library for a daily reading reward.',reward:'Repair observatory gears and spot the marked cup at a fair'},
  {id:'fire',group:'Artisan',art:'fire',desc:'Light campfires with two heartwood on dry ground. A quick fire also sets your respawn point.',reward:'Kindle the sacred fire at a sanctuary'},
]
const techniques={swordsmanship:['sword'],archery:['bow','gun'],magic:['staff']}
const symbols={cooking:'stew',hunting:'bait',smithing:'parts',tailoring:'hide',engineering:'gear',
  robotics:'pilot',summoning:'essence',astronomy:'chart',enchanting:'focus',farming:'seed',diplomacy:'mail'}
const activities={
  combat:'grimoire',swordsmanship:'grimoire',archery:'grimoire',magic:'grimoire',
  defense:'adventure',stealth:'adventure',engineering:'upgrades',piloting:'hangar',
  cooking:'fish',fishing:'fish',smithing:'forge',construction:'estate',farming:'domain',
  hunting:'companions',summoning:'companions',robotics:'companions',astronomy:'map',
  alchemy:'craft',craft:'craft',fire:'craft',diplomacy:'council',archaeology:'relics',
}
const links={grimoire:'Fighting book',adventure:'Survival',upgrades:'Ship upgrades',hangar:'Hangar',
  fish:'Fishing',forge:'Forge',estate:'Town',domain:'Domain',companions:'Companions',
  map:'Map',craft:'Crafting',council:'Council',relics:'Keepsakes'}
const format=n=>n.toLocaleString('en-US')

export function skillRows(s){
  const all=trades.map(t=>({...t,art:symbols[t.id]||t.art,...progress(s,t.id)}))
  for(const t of field)all.push({...t,name:skills[t.id],...skillProgress(s.skill[t.id])})
  return ['Combat',...groups.filter(g=>g!=='Combat')].flatMap(group=>all.filter(t=>t.group===group))
}

export function unlocks(t){
  const levels=[]
  const add=(level,title,art)=>levels.push({level,title,art})
  if(t.action){
    add(2,t.action,t.art)
    // Workshop time decreases every fourth level until the six-minute cap.
    const next=Math.max(4,4*(Math.floor(t.level/4)+1))
    if(next<=96)add(next,'Workshop time drops to '+(30-next/4)+' min','gear')
  }else add(2,t.reward,'compass')
  for(const tool of techniques[t.id]||[]){
    for(const a of disciplines[tool]){
      if(a.level>1)add(a.level,a.name+' · '+a.special+(tool==='bow'?' (bow required)':''),a.icon)
    }
  }
  if(['woodcutting','mining','herbalism'].includes(t.id)){
    for(const n of [1,2,3])add(1+5*n,'+'+n+' per harvest',t.art)
  }
  if(t.id==='farming'){
    const next=3*(Math.floor(t.level/3)+1)
    if(next<=99)add(next,'Harvest '+(4+next/3)+' rations and '+(4+next/3)+' sunleaf','seed')
  }
  if(t.id==='cooking')add(2,'Glow stew','stew')
  if(t.id==='fishing')add(11,'Maximum training bonus to catch rarity','fish')
  return levels.sort((a,b)=>a.level-b.level)
}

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
  let selected=rows[0]
  const link=(name,art,to)=>{
    const b=btn(name,()=>openPanel(to),'skillLink')
    b.prepend(icon(art))
    foot.append(b)
  }
  link('Fighting book','grimoire','grimoire')
  link('Professions','hammer','professions')
  link('Survival','heart','adventure')

  function inspect(t){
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
    const milestones=unlocks(t)
    const remaining=milestones.filter(m=>m.level>t.level)
    const list=remaining.length?remaining:milestones
    notes.append(node('skillLabel',remaining.length?'Next unlocks':'Unlocked'))
    for(const m of list){
      const row=node('skillMilestone')
      row.append(icon(m.art),el('span','','Lv. '+m.level),el('span','',m.title))
      notes.append(row)
    }
    if(t.action){
      notes.append(node('skillLabel',t.action+' · Lv. 2'),
        node('skillRecipe',describe(t.cost)+' → '+describe(t.gain)))
    }
    const actions=node('skillActions')
    if(t.action)actions.append(btn('Workshop',()=>{
      game.guild=t.group
      openPanel('professions')
      document.querySelector('#panel [role="progressbar"][aria-label="'+t.name+'"]')?.closest('.row')?.scrollIntoView({block:'nearest'})
    },'action primary'))
    const to=activities[t.id]
    if(to)actions.append(btn(links[to],()=>openPanel(to),t.action?'action':'action primary'))
    detail.replaceChildren(top,notes,actions)
  }
  function filter(group){
    const visible=rows.filter(t=>group==='All'||group===t.group)
    for(const b of filters.children)b.setAttribute('aria-pressed',b.textContent===group)
    grid.replaceChildren()
    for(const t of visible){
      const b=btn('',()=>inspect(t),'skillTile')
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
    if(to){to.focus();to.click()}
  }
  for(const group of ['All',...new Set(rows.map(t=>t.group))]){
    filters.append(btn(group,()=>filter(group),''))
  }
  filter('All')
}

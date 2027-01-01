import {icon} from './art/icons.js'
import {installDropdowns} from './dropdown-control.js'
import {paintHeader,request,warning} from './lobby-ui.js'
import {adventureMetrics,skillGroups,skillName,scoreSkills,scoreMetric} from './score-skills.js'

const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const skillArt={
  agility:'boots',thieving:'coin',slayer:'skull',prayer:'sun',fletching:'quiver',marksmanship:'gun',sailing:'compass',necromancy:'moon',medicine:'heart',
  swordsmanship:'sword',archery:'bow',magic:'staff',defense:'shield',stealth:'moon',summoning:'star',combat:'saber',
  woodcutting:'axe',mining:'pick',fishing:'fish',farming:'seed',hunting:'quiver',herbalism:'flower',
  smithing:'hammer',alchemy:'potion',cooking:'stew',construction:'house',tailoring:'armor',enchanting:'relic',craft:'planks',fire:'fire',
  engineering:'gear',piloting:'warp',robotics:'parts',archaeology:'book',astronomy:'compass',diplomacy:'mail'
}
// Only touch layouts use a rotated, fixed landscape frame.
if(matchMedia('(pointer:coarse)').matches)document.body.id='world'
installDropdowns()

function node(tag,text='',cls=''){
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}

function pilotProfile(){
  const layer=$('profileLayer'),stats=$('pilotStats'),close=$('closePilot')
  const page=document.querySelector('.pageScroll')
  let previous,revision=0
  function dismiss(){
    revision++
    page.inert=false
    layer.hidden=true
    ;(previous?.isConnected?previous:$('metric')).focus({preventScroll:true})
  }
  close.onclick=dismiss
  layer.onclick=e=>{if(e.target===layer)dismiss()}
  layer.onkeydown=e=>{
    if(e.key==='Escape')dismiss()
    if(e.key==='Tab'){
      e.preventDefault()
      ;(document.activeElement===close?stats:close).focus({preventScroll:true})
    }
  }
  return async button=>{
    const current=++revision,name=button.textContent
    previous=button
    $('pilotName').textContent=name
    page.inert=true
    layer.hidden=false
    stats.textContent='Loading profile…'
    stats.scrollTop=0
    close.focus({preventScroll:true})
    try{
      const {profile:p}=await request('highscores?'+new URLSearchParams({pilot:name}))
      if(current!==revision)return
      const totals=node('div','','pilotTotals')
      for(const [key,label] of Object.entries(adventureMetrics)){
        const stat=node('div',label)
        stat.append(node('strong',fmt(p[key])))
        totals.append(stat)
      }
      const story=node('section','','pilotStory')
      const title=node('h3',p.story?p.story.act+' · '+p.story.chapter:'Story complete')
      title.prepend(icon('book'))
      const progress=node('progress')
      progress.max=p.chapters
      progress.value=p.chapter
      progress.setAttribute('aria-label','Story chapters completed')
      const side=p.errands+p.royal+p.legends
      story.append(title,progress,node('p',p.chapter+' / '+p.chapters+' chapters · '+p.guild+' guild quests · '+side+' side quests'),
        node('p',p.commissions+' commissions · '+p.hunts+' hunting assignments','hint'))
      const grid=node('div','','pilotSkills')
      const skills=new Map(p.skills.map(t=>[t.id,t]))
      for(const [title,ids] of Object.entries(skillGroups)){
        const group=node('section')
        group.append(node('h3',title))
        for(const id of ids){
          const t=skills.get(id),line=node('div')
          line.append(icon(skillArt[id]),node('span',t.name),node('strong','Lv. '+t.level),node('small',fmt(t.xp)+' XP'))
          group.append(line)
        }
        grid.append(group)
      }
      stats.replaceChildren(totals,story,grid)
    }catch(err){if(current===revision)stats.textContent=err.message}
  }
}

function highscores(){
  const metric=$('metric'),table=document.querySelector('table')
  for(const [key,label] of Object.entries(adventureMetrics))metric.add(new Option(label,key))
  for(const [label,ids] of Object.entries(skillGroups)){
    const group=node('optgroup')
    group.label=label
    for(const id of ids)group.append(new Option(skillName(id),'skill-'+id))
    metric.add(group)
  }
  const openPilot=pilotProfile()
  const limit=25,body=$('scores'),head=table.tHead.rows[0]
  body.onclick=e=>{
    const button=e.target.closest('tr')?.querySelector('.scorePilot')
    if(button)openPilot(button)
  }
  const standard={rank:'Rank',name:'Pilot',level:'Lv.',xp:'Online XP',wins:'Beacon Hill',clears:'Clears',depth:'Best depth'}
  const pit={rank:'Rank',name:'Pilot',duels:'Wins',losses:'Losses',draws:'Draws'}
  const requested=new URLSearchParams(location.search).get('metric')
  if([...metric.options].some(o=>o.value===requested))metric.value=requested
  const hint=$('scoreHint').textContent,help=$('empty').querySelector('p')
  const defaultHelp=help.textContent
  let offset=0,revision=0,loading=false,displayed
  // Keep the table, scroll position and controls mounted during polling.
  function update(row,columns,values){
    const header=row===head
    for(const [index,field] of Object.keys(columns).entries()){
      let cell=row.cells[index]
      if(!cell){
        cell=document.createElement(header?'th':'td')
        if(header)cell.scope='col'
        row.append(cell)
      }
      const selected=field===metric.value
      cell.classList.toggle('highlight',selected)
      if(header){
        if(selected)cell.setAttribute('aria-sort','descending')
        else cell.removeAttribute('aria-sort')
      }
      const value=header||field==='name'?values[field]:fmt(values[field])
      if(cell.textContent===value)continue
      if(!header&&field==='name')cell.replaceChildren(node('button',value,'scorePilot'))
      else cell.textContent=value
      if(!header&&field==='rank'&&values.rank<=3)cell.prepend(icon('crown'))
    }
    while(row.cells.length>Object.keys(columns).length)row.deleteCell(-1)
  }
  async function load(start=0,background=false){
    const current=++revision
    const query=new URLSearchParams({metric:metric.value,offset:start,limit:limit+1})
    loading=true
    try{
      const {rows,auth}=await request('highscores?'+query)
      if(current!==revision)return
      if(!rows.length&&start)return load(0,background)
      if(!displayed&&auth?.mode==='local')$('scoreHeading').append(' · Local test')
      warning()
      let columns=metric.value==='duels'?pit:standard
      const skill=metric.value.startsWith('skill-')
      if(skill)columns={rank:'Rank',name:'Pilot',level:'Lv.',[metric.value]:skillName(metric.value.slice(6))+' XP',total:'Total level'}
      else if(scoreMetric(metric.value))columns={rank:'Rank',name:'Pilot',...adventureMetrics}
      if(displayed!==metric.value){
        displayed=metric.value
        table.classList.toggle('pitRankings',columns===pit)
        update(head,columns,columns)
        $('scoreHint').textContent=columns===pit?'Sunscar Pit · Ranked wins only · M → Teleports → Duel Arena':
          metric.value==='quests'?'Completed story chapters, guild quests and side quests.':
          skill?'Ranked by lifetime skill XP. Select a pilot to see all '+scoreSkills.length+' skills.':hint
        help.textContent=columns===pit?'Open the map with M, choose Teleports → Duel Arena and challenge a pilot in your world.':defaultHelp
      }
      if(!background&&start!==offset)$('scoreHeading').scrollIntoView({block:'start'})
      offset=start
      const page=rows.slice(0,limit)
      page.forEach((score,i)=>update(body.rows[i]||body.insertRow(),columns,score))
      while(body.rows.length>page.length)body.deleteRow(-1)
      $('empty').hidden=Boolean(rows.length)
      const range=page.length?'Pilots '+(offset+1)+'–'+(offset+page.length):''
      if($('range').textContent!==range)$('range').textContent=range
      $('next').hidden=rows.length<=limit
      $('previous').hidden=!offset
    }catch(error){
      if(current!==revision)return
      if(!background||!displayed)warning(error.message)
      if(!displayed)$('range').textContent=''
    }finally{
      if(current===revision)loading=false
    }
  }
  metric.onchange=()=>load()
  $('refresh').onclick=()=>load(offset)
  $('previous').onclick=()=>load(offset-limit)
  $('next').onclick=()=>load(offset+limit)
  load()
  const retry=setInterval(()=>{
    if(!document.hidden&&!loading)load(offset,true)
  },15000)
  window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(retry)})
  window.addEventListener('pageshow',event=>{if(event.persisted)load(offset,true)})
}

highscores()
paintHeader()
// The ranking request and controls work even if landscape art is still in flight.
import('./score-banner.js').then(({paintBanner})=>paintBanner($('horizon'))).catch(()=>{})

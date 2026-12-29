import {icon} from './art/icons.js'
import {installDropdowns} from './dropdown-control.js'
import {paintHeader,request,warning} from './lobby-ui.js'

const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
// Only touch layouts use a rotated, fixed landscape frame.
if(matchMedia('(pointer:coarse)').matches)document.body.id='world'
installDropdowns()

function highscores(){
  const metric=$('metric'),table=document.querySelector('table')
  const limit=25,body=$('scores'),head=table.tHead.rows[0]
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
      cell.textContent=value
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
      const columns=metric.value==='duels'?pit:standard
      if(displayed!==metric.value){
        displayed=metric.value
        table.classList.toggle('pitRankings',columns===pit)
        update(head,columns,columns)
        $('scoreHint').textContent=columns===pit?'Sunscar Pit · Ranked wins only · M → Teleports → Duel Arena':hint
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

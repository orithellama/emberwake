import {drawPlanet} from './art/planet.js'
import {globe} from './space.js'
import { catalogue, categories, byId, slots, gearGroups, gearLabels, gearIcons, rarities, questSeries, questTiers, seriesOf, searchCatalogue } from './catalogue.js'
import { icon } from './art/icons.js'
import { actor } from './art/actors.js'
import { logo } from './art/logo.js'
import { mountains } from './art/mountains.js'
import { sky } from './art/sky.js'
import { wikiArt, specimen, gearArt } from './wiki-art.js'
import { materials, gearInfo, tiers } from './gear.js'
import {itemArt} from './pack-art.js'

const $ = selector => document.querySelector(selector)
const touch=matchMedia('(pointer:coarse)').matches
const scroller=touch?$('.wikiScroll'):document.scrollingElement
if(touch){
  // Dropdowns use the fixed #world frame to project taps into landscape.
  document.body.id='world'
  const viewport=window.visualViewport
  if(viewport){
    const fit=()=>{
      if(viewport.scale!==1)return
      document.body.style.setProperty('--view-h',viewport.height+'px')
      document.body.style.setProperty('--view-y',viewport.offsetTop+'px')
      const search=$('#query')
      if(document.activeElement===search)search.scrollIntoView({block:'nearest',inline:'nearest'})
    }
    viewport.addEventListener('resize',fit)
    viewport.addEventListener('scroll',fit)
    fit()
  }
}
await import('./dropdowns.js')

function node(tag,cls='',text='') {
  const n = document.createElement(tag)
  n.className = cls
  n.textContent = text
  return n
}
const fmt = n => n.toLocaleString('en-US')
function canvas(width,height,cls='') {
  const c = node('canvas',cls)
  c.width=width
  c.height=height
  c.setAttribute('aria-hidden','true')
  return c
}

// Each globe has a different surface, including lava seams in Cinderdeep
// and crater rims on Vesper. Paint both sides of the orbit around the disk.
function planet(which) {
  if(which>=5)return globe(which-5,413)
  const c=canvas(94,74), g=c.getContext('2d')
  if(which===0){drawPlanet(g,47,37,30,0,0,413);return c}
  const palette = [
    '221633 304164 276981 319eac 58dac4 9df3cf d6ffe0',
    '321630 5c1f3a 972e44 d6403b f97531 ffb14d fff39d',
    '352754 704e7e c6788f f9968e ffc28c ffe58a fffedc',
    '1a102f 351e51 553186 7444bd a36de7 e487f0 fff1ff',
    '201537 3b325e 585685 8785ba bcbdeb e1e4ff ffffea',
  ][which].split(' ').map(s=>'#'+s)
  function pixel(x,y,color) {
    g.fillStyle=color
    g.fillRect(47+Math.round(x),37+Math.round(y),1,1)
  }
  function arc(front) {
    const tilt=[-.26,.32,-.4,.43,-.15][which]
    for (let i=0;i<420;i++) {
      const t = i*Math.PI/420+(front ? 0 : Math.PI)
      if (which===1 && i%18>6) continue
      if (which===4 && i%10>1) continue
      const x=Math.cos(t)*44,y=Math.sin(t)*(which===3?9:7)
      const u=x*Math.cos(tilt)-y*Math.sin(tilt), v=x*Math.sin(tilt)+y*Math.cos(tilt)
      pixel(u,v,front?palette[5]:palette[3])
      if (which<4 && i%20<17) pixel(u,v+2,palette[3])
    }
  }
  arc(false)
  const r=[28,26,25,26,23][which]
  for(let y=-r-1;y<=r+1;y++) for(let x=-r-1;x<=r+1;x++) {
    const u=x/r,v=y/r,d=u*u+v*v
    if(d>1.09)continue
    if(d>1){pixel(x,y,'#171025');continue}
    const z=Math.sqrt(1-d), light=z*.72-u*.61-v*.55
    const noise=Math.sin(10*u+3*z+v)+.55*Math.cos(16*v-5*u+z)+.35*Math.sin(25*u+32*v)
    let k=.9+3.45*light+((x*13+y*7)&3)*.1
    if(which===0)k+=noise>.22 ? 1.12:-.61
    if(which===1)k+=Math.abs(noise)<.18?3.9:-.81
    if(which===2)k+=Math.sin(v*18+u*5+z*3)*.83+.5*Math.cos(v*41-u*6+z)
    if(which===3)k+=noise*.48+(Math.abs(noise)<.12 && u<.3?2.45:-.45)
    if(which===4)for(const [a,b,size] of [[-.5,-.4,.15],[.27,-.28,.22],[-.35,.27,.25],[.5,.29,.12],[.08,.61,.09]]) {
      const ratio=Math.hypot(u-a,v-b)/size
      if(ratio<1.2)k+=ratio>.82?1:-1
    }
    if(d>.908)k=light>0?6:2
    pixel(x,y,palette[Math.min(6,Math.max(0,Math.floor(k)))])
  }
  arc(true)
  return c
}

function banner() {
  const c=$('#horizon'), g=c.getContext('2d')
  g.imageSmoothingEnabled=false
  g.drawImage(sky(680,140,0),0,0)
  g.drawImage(planet(0),450,-6)
  g.drawImage(mountains(680,119,0),0,-5)
  function place(image,x,y,scale) {
    const w=Math.round(scale*image.width),h=Math.round(scale*image.height)
    g.drawImage(image,x-Math.floor(w/2),y-h,w,h)
  }
  place(wikiArt('palace'),622,98,.64)
  place(wikiArt('house',2),568,103,.6)
  place(wikiArt('tree',3),675,113,1.15)
  place(wikiArt('tree',1),381,105,.83)
  place(wikiArt('bush'),410,105,.68)
  place(wikiArt('tree',2),586,109,.72)
  place(wikiArt('tree',0),651,109,.61)
  for(let x=0;x<c.width;x++) {
    const y=Math.round(98+Math.sin(x*.063)*2+Math.cos(x*.17))
    g.fillStyle='#622e4a';g.fillRect(x,y,1,7)
    g.fillStyle=x%5?'#e46873':'#ffc470';g.fillRect(x,y,1,1)
    if (x%13===0 || x%9===1)g.fillRect(x,y-(x%4),1,3)
  }
  place(actor('hero',0,1,1),441,98,1.35)
  place(wikiArt('fire'),471,99,.85)
  place(wikiArt('shroom'),399,99,.73)
  place(wikiArt('bush'),632,106,1)
  place(wikiArt('flower'),518,101,1)
}

const accents = {
  All:['book','#ffd680'], Guides:['compass','#9bedd4'],Planets:['moon','#7cdcdc'],Places:['map','#ffc486'],
  'Peoples & history':['crown','#ffcf80'],Minigames:['star','#a8eecf'],
  Creatures:['skull','#ff9199'],People:['feather','#c7abff'],Quests:['mail','#ffbe7b'],Ships:['warp','#9bd2ff'],
  Gear:['helmet','#ffce71'],Supplies:['bag','#a3e98d'],Materials:['gem','#e998eb'],Currency:['coin','#ffcd73'],
  Treasures:['relic','#eea0ee'],Gathering:['axe','#86e1ae'],Crafting:['hammer','#ffab83'],Fishing:['fish','#85d8fb'],Skills:['star','#ffe499'],
}
function illustration(p,large=false) {
  const [type,id,v,r] = p.art
  const image = type==='planet'?planet(id):type==='gear'?gearArt(gearInfo(id)):
    type==='specimen'?specimen(id,v):id==='pack-item'?itemArt(v):type==='entity'?wikiArt(id,v,r):icon(id)
  const size = Math.max(image.width,image.height)
  const scale = Math.min(large?4:2.6,(large?141:85)/size)
  const holder = node('div','art')
  image.setAttribute('aria-hidden','true')
  holder.style.setProperty('--w',Math.round(image.width*scale)+'px')
  holder.style.setProperty('--h',Math.round(image.height*scale)+'px')
  holder.append(image)
  return holder
}
function accent(n,p) {
  const tone = p.tint || (p.category==='Gear'?tiers[gearInfo(p.art[1]).tier].color:accents[p.category][1])
  n.style.setProperty('--tone',tone)
  n.style.setProperty('--halo',tone+'25')
}
function action(text,fn,cls='') {
  const btn = node('button',cls,text)
  btn.type='button'
  btn.onclick=fn
  return btn
}
const reading=$('#reading')
const categoriesList = ['All',...categories]
const storageKey='emberwake:wiki:favorites'
let saved = new Set()
try {
  const ids = JSON.parse(localStorage.getItem(storageKey))
  if (Array.isArray(ids)) saved = new Set(ids.filter(id=>byId.has(id)))
} catch {}
let state,selected,results
function load() {
  const params=new URLSearchParams(location.search)
  const pick = (key,list) => list.includes(params.get(key)) ? params.get(key) : ''
  selected=byId.get(location.hash.slice(1))
  const category=pick('category',[...categoriesList,'Saved'])||'All'
  const series=category==='Quests'?pick('series',Object.keys(questSeries)):''
  state={category,series,tier:series==='Guild'?pick('tier',questTiers):'',q:(params.get('q')||'').slice(0,100),
    slot:pick('slot',slots),rarity:pick('rarity',rarities),material:pick('material',materials.map(m=>m.name)),page:params.get('page') || 1}
  $('#query').value=state.q
  render()
  const {y,cardId,expanded}=history.state||{}
  if(selected){
    const sections=reading.querySelectorAll('details')
    for(const i of expanded||[])if(sections[i])sections[i].open=true
    $('#title').focus({preventScroll:true})
  }else if(cardId){
    Array.from(document.querySelectorAll('.card')).find(a=>a.dataset.id===cardId)?.focus({preventScroll:true})
  }
  scroller.scrollTop=y||0
}
function locationFor(id) {
  const p=new URLSearchParams()
  for (const [k,v] of Object.entries(state)) if(v && !(k==='category'&&v==='All') && !(k==='page' && Number(v)===1))p.set(k,v)
  return location.pathname+(p.size?'?'+p:'')+(id?'#'+id:'')
}
function change(data,replace=false,scroll=false) {
  if(selected)scroller.scrollTop=0
  selected=null
  state={...state,page:1,...data}
  history[replace?'replaceState':'pushState']({},'',locationFor())
  render()
  if(scroll) $('#results').scrollIntoView({block:'start'})
}
function chooseCategory(category,slot='',series='') {
  const keepFilters=category==='Gear' && state.category==='Gear'
  change({category,slot,series,tier:'',...(keepFilters?{}:{q:'',rarity:'',material:''})})
  $('#query').value=state.q
  const bounds=$('#results').getBoundingClientRect()
  const rotated=touch&&matchMedia('(orientation:portrait)').matches
  if(rotated?bounds.right>scroller.getBoundingClientRect().right:bounds.top<0)$('#results').scrollIntoView()
}
function gearNavigation() {
  const counts=new Map()
  for(const p of catalogue) if(p.category==='Gear') {
    const slot=p.stats.Slot
    counts.set(slot,(counts.get(slot)||0)+1)
  }
  const picker=$('#slot')
  picker.add(new Option('All gear types',''))
  for(const {name,icon:art,types} of gearGroups) {
    const group=node('details','gearGroup')
    group.name='gear'
    const summary=node('summary','category')
    const total=Object.keys(types).reduce((sum,slot)=>sum+counts.get(slot),0)
    summary.append(icon(art),node('span','',name),node('strong','',fmt(total)))
    group.append(summary)
    const options=node('optgroup')
    options.label=name
    for(const [slot,label] of Object.entries(types)) {
      const button=action('',()=>chooseCategory('Gear',slot),'category gearType')
      button.dataset.slot=slot
      const count=fmt(counts.get(slot))
      button.append(icon(gearIcons[slot]),node('span','',label),node('strong','',count))
      group.append(button)
      options.append(new Option(label+' · '+count,slot))
    }
    $('#sections').append(group)
    picker.append(options)
    // Narrow screens have a single category picker in place of the sidebar.
    $('#category').append(options.cloneNode(true))
  }
  picker.onchange=()=>chooseCategory('Gear',picker.value)
}
function pickEntry(p) {
  // Remember the row (or expanded reference list) to return to. Related
  // entries share one route back to the original filtered grid.
  const depth=selected?history.state?.depth:0
  const expanded=Array.from(reading.querySelectorAll('details')).flatMap((d,i)=>d.open?[i]:[])
  history.replaceState({...history.state,y:scroller.scrollTop,cardId:selected?null:p.id,expanded},'')
  selected=p
  history.pushState({depth:depth==null?null:depth+1},'',locationFor(p.id))
  detail()
  scroller.scrollTop=0
  $('#title').focus({preventScroll:true})
}
function link(p,cls,text='') {
  const a=node('a',cls,text)
  a.href=locationFor(p.id)
  a.onclick=e=>{
    if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return
    e.preventDefault()
    pickEntry(p)
  }
  return a
}
function paginate(n) {
  const {pages,page}=results
  n.hidden=pages<2
  n.replaceChildren()
  if(n.hidden)return
  const direction = step=>{
    const button=action(step===1?'›':'‹',()=>{
      change({page:page+step},false,true)
      $('#results').focus({preventScroll:true})
    })
    button.setAttribute('aria-label',step===1?'Next page':'Previous page')
    button.disabled=page+step<1||page+step>pages
    return button
  }
  n.append(direction(-1))
  if(n.classList.contains('compact')) n.append(node('span','',page+' / '+pages))
  else {
    const list=node('select')
    list.setAttribute('aria-label','Go to page')
    for(let i=1;i<=pages;i++)list.add(new Option('Page '+i+' of '+pages,i))
    list.value=page
    list.onchange=()=>change({page:+list.value},false,true)
    n.append(list)
  }
  n.append(direction(1))
}
function card(p) {
  const n=link(p,'card')
  n.dataset.id=p.id
  accent(n,p)
  const label=p.caption || (p.category==='Gear'?p.stats.Rarity+' · Lv. '+p.stats.Level:p.category==='Peoples & history'?p.stats.Home:
    p.category==='Quests'?questSeries[seriesOf(p)]:p.category)
  n.append(illustration(p),node('span','label',p.name),node('span','role',label))
  if(saved.has(p.id)){
    const badge=icon('star')
    badge.className='marker'
    n.append(badge)
  }
  return n
}

// This is a player's own reference checklist. It never reads or writes a voyage.
function walkthrough(p) {
  const section=node('section','walkthrough')
  const header=node('div','stepHeader'), progress=node('output')
  const list=node('ol'), checks=[]
  const key='emberwake:wiki:steps:'+p.id
  let savedSteps=''
  try { savedSteps=localStorage.getItem(key)||'' } catch {}
  const clear=action('Reset',()=>{
    for(const box of checks)box.checked=false
    update(true)
  })
  clear.setAttribute('aria-label','Reset this checklist')
  function update(save=false) {
    const count=checks.filter(c=>c.checked).length
    progress.textContent=count+' / '+checks.length
    clear.disabled=!count
    if(save)try {
      if(count)localStorage.setItem(key,checks.map(c=>Number(c.checked)).join(''))
      else localStorage.removeItem(key)
    } catch {}
  }
  header.append(node('h3','',p.stepTitle||'Walkthrough'),progress,clear)
  for(const [i,step] of p.steps.entries()) {
    const row=node('li'), label=node('label'), box=node('input')
    box.type='checkbox'
    box.checked=savedSteps[i]==='1'
    box.onchange=()=>update(true)
    checks.push(box)
    label.append(box,node('span','',step.text))
    row.append(label)
    if(step.guide)row.append(node('p','',step.guide))
    list.append(row)
  }
  update()
  section.append(header,node('small','','Personal checklist · separate from game progress'),list)
  return section
}

function detail() {
  const p=selected
  $('.layout').hidden=$('.banner').hidden=!!p
  reading.hidden=!p
  $('.skip').href=p?'#reading':'#results'
  $('.skip').textContent=p?'Skip to entry':'Skip to entries'
  reading.replaceChildren()
  document.title=p?p.name+' · Emberwake Wiki':'Emberwake Wiki · The courier’s field guide'
  if(!p)return
  const article=node('article','article'),hero=node('div','hero')
  accent(article,p)
  const stars=canvas(156,86,'stars')
  const g=stars.getContext('2d')
  for(let i=1;i<76;i++) {
    g.fillStyle=['#a989a8','#8e85b0','#fad197','#634972'][i%4]
    const x=(i*89)%156,y=(i*i*11+i*23)%85
    g.fillRect(x,y,1,1)
    if(i%11===0){g.fillRect(x-1,y,3,1);g.fillRect(x,y-1,1,3)}
  }
  const nav=node('div','articleNav')
  const back=action('‹ Back to results',returnToResults,'back')
  const mark=action('',()=>{
    if(saved.has(p.id))saved.delete(p.id)
    else saved.add(p.id)
    try {localStorage.setItem(storageKey,JSON.stringify([...saved]))} catch {}
    updateStar()
  },'tool')
  function updateStar(){
    const active=saved.has(p.id)
    mark.title=active?'Remove from saved':'Save entry'
    mark.setAttribute('aria-label',mark.title)
    mark.setAttribute('aria-pressed',String(active))
    mark.replaceChildren(icon('star'),node('span','',active?'Saved':'Save'))
    $('#saved strong').textContent=saved.size
  }
  updateStar()
  nav.append(back,mark)
  hero.append(stars,illustration(p,true))
  const title=node('h1','',p.name)
  title.id='title'
  title.tabIndex=-1
  const stats=node('dl')
  for(const [key,value] of Object.entries(p.stats)) stats.append(node('dt','',key),node('dd','',value))
  for(const [label,rows] of Object.entries(p.refs||{})){
    if(!rows.length)continue
    const cell=node('dd','refs')
    const list=rows.length>5?node('details'):cell
    if(list!==cell){
      list.append(node('summary','','Show all '+rows.length))
      cell.append(list)
    }
    for(const [text,id] of rows){
      const ref=byId.get(id)
      list.append(ref?link(ref,'',text):node('span','',text))
    }
    stats.append(node('dt','',label),cell)
  }
  const source=node('section','location')
  source.append(node('h3','',p.sourceTitle||(p.category==='Gear'?'How to obtain':p.history?'Local custom':'Field notes')),node('p','',p.source))
  const tag=node('small','overline',questSeries[p.series]||p.category)
  const steps=p.steps&&walkthrough(p)
  if(steps){
    steps.tabIndex=-1
    tag.append(action((p.stepTitle||'Walkthrough')+' ↓',()=>{
      steps.focus({preventScroll:true})
      steps.scrollIntoView({block:'start'})
    },'jumpSteps'))
  }
  const intro=node('div','intro'),summary=node('div','summary')
  summary.append(tag,title,node('p','',p.description))
  intro.append(hero,summary)
  const content=node('div','entryBody'),facts=node('div','facts'),notes=node('div','notes')
  content.append(facts,notes)
  article.append(intro,content)
  if(p.browse) {
    const {category,series,label}=p.browse
    const browse=action(label+' ›',()=>chooseCategory(category,'',series),'browse')
    summary.append(browse)
  }
  facts.append(stats)
  notes.append(source)
  if(steps)facts.append(steps)
  if(p.table) {
    const table=node('table')
    table.createCaption().textContent=p.table.title
    const head=table.createTHead().insertRow()
    for(const field of p.table.columns)head.append(node('th','',field))
    const body=table.createTBody()
    for(const fields of p.table.rows) {
      const row=body.insertRow()
      for(const field of fields)row.insertCell().textContent=field
    }
    facts.append(table)
  }
  if(p.history){
    const voices=node('details')
    voices.append(node('summary','','Word on the street'),node('p','',p.rumor))
    const historyNote=node('details')
    historyNote.append(node('summary','','The Bell Network'),node('p','',p.history))
    facts.append(voices,historyNote)
  }
  if(p.spoiler) {
    const extra=node('details')
    extra.append(node('summary','','Reveal spoilers'),node('p','',p.spoiler))
    facts.append(extra)
  }
  if(p.related) {
    const related=node('section','related')
    related.append(node('h3','','Related entries'))
    for(const id of p.related){
      const entry=byId.get(id)
      if(!entry)continue
      const row=link(entry,'')
      row.append(illustration(entry),node('span','',entry.name),node('span','','›'))
      related.append(row)
    }
    notes.append(related)
  }
  reading.append(nav,article)
}
function returnToResults(){
  if(history.state?.depth)return history.go(-history.state.depth)
  // A bookmarked entry (or a link from the game) has no prior wiki grid.
  history.replaceState({},'',locationFor())
  load()
  $('#results').focus({preventScroll:true})
}
function render() {
  results = searchCatalogue({...state,saved})
  state.page=results.page
  const {category}=state
  const slot=category==='Gear' && state.slot
  $('#category').value=slot||category
  $('#heading').textContent=slot?gearLabels[slot]:category==='All'?'All entries':category
  $('#count').textContent=fmt(results.count)
  $('#saved strong').textContent=saved.size
  $('#saved').setAttribute('aria-pressed',String(category==='Saved'))
  for (const n of document.querySelectorAll('button.category')) {
    const active=slot?n.dataset.slot===slot:n.dataset.cat===category
    if(active && slot && n.getAttribute('aria-pressed')!=='true') n.parentElement.open=true
    n.setAttribute('aria-pressed',String(active))
  }
  $('#filters').hidden=category!=='Gear'
  for(const k of ['slot','rarity','material']) $('#'+k).value=state[k]
  $('#questFilters').hidden=category!=='Quests'
  $('#series').value=state.series
  $('#tier').hidden=state.series!=='Guild'
  $('#tier').value=state.tier
  $('.layout').classList.toggle('readingGuides',category==='Quests'||category==='Minigames')
  detail()
  if(selected)return
  const grid=$('#grid')
  grid.replaceChildren(...results.entries.map(card))
  if(!results.count) {
    const empty=node('section','empty')
    empty.append(icon('book'),node('h2','',category==='Saved'&&!saved.size?'No saved entries':'No matching entries'),
      node('p','',category==='Saved'&&!saved.size?'Select the star on any entry to keep it here.':'Try another word or clear your filters.'),
      category==='Gear'?action('Clear filters',()=>{
        $('#query').value=''
        change({q:'',rarity:'',material:''})
      }):category==='Quests'?action('All quests',()=>chooseCategory('Quests')):action('Browse all',()=>chooseCategory('All')))
    grid.append(empty)
  }
  document.querySelectorAll('.pagination').forEach(paginate)
}
function start() {
  logo($('#logo'))
  banner()
  $('[data-icon="star"]').append(icon('star'))
  for(const key of categoriesList) {
    const count=key==='All'?catalogue.length:catalogue.filter(p=>p.category===key).length
    const text=key==='All'?'All entries':key==='Gear'?'All gear':key
    const n=action('',()=>chooseCategory(key),'category')
    n.dataset.cat=key
    n.append(icon(accents[key][0]),node('span','',text),node('strong','',fmt(count)))
    $('#sections').append(n)
    $('#category').add(new Option(text+' · '+fmt(count),key))
    if(key==='Gear')gearNavigation()
  }
  $('#category').add(new Option('Saved','Saved'))
  $('#category').onchange=e=>{
    const value=e.target.value
    if(slots.includes(value))chooseCategory('Gear',value)
    else chooseCategory(value)
  }
  for(const [id,label,choices] of [['rarity','All rarities',rarities],['material','All materials',materials.map(m=>m.name)]]) {
    const picker=$('#'+id)
    picker.add(new Option(label,''))
    for(const value of choices)picker.add(new Option(value,value))
    picker.onchange=()=>change({[id]:picker.value})
  }
  $('#series').add(new Option('All quest series',''))
  for(const [key,label] of Object.entries(questSeries)) $('#series').add(new Option(label,key))
  $('#tier').add(new Option('All difficulties',''))
  for(const tier of questTiers) $('#tier').add(new Option(tier,tier))
  $('#series').onchange=e=>change({series:e.target.value,tier:''})
  $('#tier').onchange=e=>change({tier:e.target.value})
  $('#saved').onclick=()=>chooseCategory(state.category==='Saved'?'All':'Saved')
  $('#query').oninput=e=>change({q:e.target.value},true)
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&selected&&!e.repeat)return returnToResults()
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target!==$('#query')) {
      e.preventDefault()
      if(selected)change({page:state.page})
      $('#query').focus()
    }
  })
  // Entry hashes identify pages, not scroll targets. Keep in-page skip
  // navigation from replacing the current entry URL.
  $('.skip').onclick=e=>{
    e.preventDefault()
    const target=selected?$('#title'):$('#results')
    target.focus({preventScroll:true})
    target.scrollIntoView({block:'start'})
  }
  history.scrollRestoration='manual'
  window.addEventListener('popstate',load)
  load()
}
start()

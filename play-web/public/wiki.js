import {accents} from './wiki-accents.js'
import {picture} from './wiki-pictures.js'
import {installDropdowns} from './dropdown-control.js'
import { catalogue, categories, byId, slots, gearGroups, gearLabels, gearIcons, rarities, questSeries, questTiers, seriesOf, matchingEntries, warmIndex } from './catalogue.js'
import { icon } from './art/icons.js'
import { materials, gearInfo, tiers } from './gear.js'
import {createFeed} from './wiki-feed.js'
import {walkthroughFor} from './wiki-walkthroughs.js'
import {wikiScenes} from './wiki-scenes.js'
import {stations} from './island-lessons.js'
import {islandScene} from './art/rookery.js'

const $ = selector => document.querySelector(selector)
const touch=matchMedia('(pointer:coarse)').matches
const scroller=touch?$('.wikiScroll'):document.scrollingElement
if(touch){
  document.body.id='wikiViewport'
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
installDropdowns()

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

function illustration(p,large=false) {
  const [type,id] = p.art
  const image=type==='icon'&&id!=='pack-item'?icon(id):picture(p.art)
  const size=Math.max(image.width,image.height)
  const scale=Math.min(large?4:2.6,(large?141:85)/size)
  const holder=node('div','art')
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
const feed=createFeed({root:touch?scroller:null,grid:$('#grid'),more:$('#more'),card})
let state,selected
function load() {
  if($('#viewer').open)$('#viewer').close()
  const params=new URLSearchParams(location.search)
  const pick = (key,list) => list.includes(params.get(key)) ? params.get(key) : ''
  selected=byId.get(location.hash.slice(1))
  const category=pick('category',[...categoriesList,'Saved'])||'All'
  const series=category==='Quests'?pick('series',Object.keys(questSeries)):''
  state={category,series,tier:series==='Guild'?pick('tier',questTiers):'',q:(params.get('q')||'').slice(0,100),
    slot:pick('slot',slots),rarity:pick('rarity',rarities),material:pick('material',materials.map(m=>m.name))}
  $('#query').value=state.q
  const {y,cardId,expanded,heights}=history.state||{}
  render(heights)
  if(selected){
    const sections=reading.querySelectorAll('details')
    for(const i of expanded||[])if(sections[i])sections[i].open=true
    $('#title').focus({preventScroll:true})
  }else if(cardId){
    feed.restore(cardId)
  }
  scroller.scrollTop=y||0
}
function locationFor(id) {
  const p=new URLSearchParams()
  for (const [k,v] of Object.entries(state)) if(v && !(k==='category'&&v==='All'))p.set(k,v)
  return location.pathname+(p.size?'?'+p:'')+(id?'#'+id:'')
}
function change(data,replace=false,scroll=false) {
  if(selected)scroller.scrollTop=0
  selected=null
  state={...state,...data}
  $('#query').value=state.q
  history[replace?'replaceState':'pushState']({},'',locationFor())
  render()
  if(scroll) $('#results').scrollIntoView({block:'start'})
}
function chooseCategory(category,slot='',series='') {
  const keepFilters=category==='Gear' && state.category==='Gear'
  change({category,slot,series,tier:'',...(keepFilters?{}:{q:'',rarity:'',material:''})})
  if($('#results').getBoundingClientRect().top<0)$('#results').scrollIntoView()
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
  history.replaceState({...history.state,y:scroller.scrollTop,cardId:selected?null:p.id,expanded,
    heights:selected?undefined:feed.snapshot()},'')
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
function card(p) {
  const n=link(p,'card')
  n.dataset.id=p.id
  accent(n,p)
  const label=p.caption || (p.category==='Gear'?p.stats.Rarity+' · Lv. '+p.stats.Level:p.category==='Peoples & history'?p.stats.Home:
    p.category==='Quests'?questSeries[seriesOf(p)]:p.category)
  const scene=wikiScenes[p.id]
  if(scene){
    const preview=photo(scene.src,'')
    preview.className='preview'
    n.append(preview)
  }else n.append(illustration(p))
  n.append(node('span','label',p.name),node('span','role',scene?p.stats.World:label))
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
  section.append(header,node('small','','Personal checklist · separate from game progress'))
  if(p.id==='guide-gullwake'){
    const map=node('canvas')
    islandScene(map,stations,{}).draw({overview:true,station:stations.length})
    const gallery=node('div','sceneGallery')
    gallery.append(sceneTile(p,map.toDataURL(),'Island map','Follow the numbered stops from Wreck Cove to Beacon Pier.'))
    section.append(gallery)
  }
  section.append(list)
  return section
}

function photo(src,alt){
  const image=node('img')
  image.width=432
  image.height=264
  image.alt=alt
  image.loading='lazy'
  image.decoding='async'
  image.src=src
  return image
}
function firstSteps(){
  const section=node('section','firstSteps')
  section.append(node('h2','','From the menu to Moth'))
  const list=node('ol')
  for(const [title,body] of [
    ['Join a world','Choose Play online at emberwake.world and enter the code sent to your email. Create your courier once and select World 1. Returning couriers can choose Play now.'],
    ['Cross Gullwake Isle','Walk to Mina at the gold marker. Press E or tap Talk, then roll to the wreck and search the chest. Follow the markers to gather supplies, practice combat and relight the beacon. Use Route to check your next objective.'],
    ['Find the mail hold','Follow the gold arrow on Bloomreach. Tap the child by Moth or stand beside her and press E. Your first choice changes who trusts you.'],
    ['Track the next chapter','Open the journal with J or the book icon and select Story. Open the map with M or tap the minimap. Clear an old mint pin if it points away from your quest.']
  ]){
    const row=node('li')
    row.append(node('h3','',title),node('p','',body))
    list.append(row)
  }
  section.append(list,link(byId.get('kingdoms-chapter-1'),'browse','Open the first quest · Nine days ›'))
  return section
}
function sceneTile(p,file,title,description){
  const tile=action('',()=>{
    const viewer=$('#viewer'),image=viewer.querySelector('img')
    image.alt=description
    image.src=file
    $('#sceneTitle').textContent=title+' · '+p.name
    viewer.showModal()
  },'scene')
  tile.setAttribute('aria-label','Enlarge '+title.toLowerCase()+' · '+description)
  tile.append(photo(file,description),node('span','',title+' ⤢'))
  return tile
}
function visit(p,route){
  const scene=wikiScenes[p.id]
  const section=node('section','visit')
  section.append(node('h2','','Where to go'))
  if(route)section.append(node('p','directions',[route.world,route.location].filter(Boolean).join(' · ')))
  if(scene){
    const gallery=node('div','sceneGallery')
    for(const [file,title,description] of [
      [scene.src,'In the game',scene.caption],
      [scene.map,'Location map',route.world+' · '+route.location+' on the World 1 map']
    ]){
      if(file)gallery.append(sceneTile(p,file,title,description))
    }
    section.append(gallery,node('p','caption',scene.caption))
  }
  if(scene||/\(-?\d+, -?\d+\)/.test(route?.location)){
    section.append(node('small','','World 1 · Seed 413. Other seeds can change the terrain.'))
  }
  if(p.steps&&route?.steps?.length){
    const list=node('ol')
    for(const t of route.steps)list.append(node('li','',t))
    section.append(list)
  }
  if(route?.reward&&!p.stats.Reward&&!p.stats.Rewards)section.append(node('p','reward','Reward · '+route.reward))
  return section
}
function highlightCategory(p) {
  const category=p?.category||state.category
  const slot=category==='Gear'&&(p?p.stats.Slot:state.slot)
  $('#category').value=p?'':slot||category
  for (const n of document.querySelectorAll('button.category')) {
    const active=slot?n.dataset.slot===slot:n.dataset.cat===category
    if(active && slot && n.getAttribute('aria-pressed')!=='true') n.parentElement.open=true
    n.setAttribute('aria-pressed',String(active))
  }
}
function detail() {
  highlightCategory(selected)
  const p=selected
  $('#results').hidden=!!p
  $('.layout').classList.toggle('focused',!!p)
  $('.banner').classList.toggle('compactSearch',!!p)
  if(p)feed.stop()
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
  const route=walkthroughFor(p)
  const steps=p.steps?walkthrough(p):route?.steps?.length?walkthrough({...p,steps:route.steps.map(text=>({text}))}):null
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
  article.append(intro)
  if(p.id==='guide-start')article.append(firstSteps())
  if(route||wikiScenes[p.id])article.append(visit(p,route))
  article.append(content)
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
  if(p.id.startsWith('kingdoms-chapter-')){
    const number=Number(p.id.split('-').at(-1))
    const row=node('nav','chapters')
    row.setAttribute('aria-label','Story walkthroughs')
    for(const n of [number-1,number+1]){
      const other=byId.get('kingdoms-chapter-'+n)
      if(other)row.append(link(other,'chapter',(n<number?'‹ ':'')+other.name+(n>number?' ›':'')))
    }
    article.append(row)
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
function render(heights) {
  const entries=selected?[]:matchingEntries({...state,saved})
  const {category}=state
  const slot=category==='Gear' && state.slot
  $('#heading').textContent=slot?gearLabels[slot]:category==='All'?'All entries':category
  $('#count').textContent=fmt(entries.length)
  $('#welcome').hidden=category!=='All'||!!state.q
  $('#saved strong').textContent=saved.size
  $('#saved').setAttribute('aria-pressed',String(category==='Saved'))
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
  feed.show(entries,heights)
  if(!entries.length) {
    const empty=node('section','empty')
    empty.append(icon('book'),node('h2','',category==='Saved'&&!saved.size?'No saved entries':'No matching entries'),
      node('p','',category==='Saved'&&!saved.size?'Select the star on any entry to keep it here.':'Try another word or clear your filters.'),
      category==='Gear'?action('Clear filters',()=>{
        $('#query').value=''
        change({q:'',rarity:'',material:''})
      }):category==='Quests'?action('All quests',()=>chooseCategory('Quests')):action('Browse all',()=>chooseCategory('All')))
    grid.append(empty)
  }
}
function start() {
  // Replace the standalone site's immediately available links with the
  // full category picker. Keep any search typed during the download.
  $('#sections').replaceChildren()
  const earlySearch=$('#query').value,earlyScroll=scroller.scrollTop
  $('[data-icon="star"]').append(icon('star'))
  const counts=new Map()
  for(const p of catalogue)counts.set(p.category,(counts.get(p.category)||0)+1)
  for(const key of categoriesList) {
    const count=key==='All'?catalogue.length:counts.get(key)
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
  const viewer=$('#viewer')
  viewer.querySelector('button').onclick=()=>viewer.close()
  viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
  const pan=viewer.querySelector('.pan'),zoom=viewer.querySelector('.zoom')
  function setZoom(enlarge){
    zoom.setAttribute('aria-pressed',String(enlarge))
    zoom.setAttribute('aria-label',enlarge?'Zoom out':'Zoom in')
    pan.scrollLeft=(pan.scrollWidth-pan.clientWidth)/2
    pan.scrollTop=(pan.scrollHeight-pan.clientHeight)/2
  }
  zoom.onclick=()=>setZoom(zoom.getAttribute('aria-pressed')!=='true')
  viewer.onclose=()=>{
    setZoom(false)
    viewer.querySelector('img').removeAttribute('src')
  }
  $('#welcome').onclick=e=>{
    const a=e.target.closest('a')
    if(!a||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
    e.preventDefault()
    if(a.hash)pickEntry(byId.get(a.hash.slice(1)))
    else chooseCategory('Quests','','Story')
  }
  $('.brand').onclick=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
    e.preventDefault()
    chooseCategory('All')
    scroller.scrollTop=0
  }
  window.addEventListener('keydown',e=>{
    if($('#viewer').open||document.querySelector('#gameChoices'))return
    if(e.key==='Escape'&&selected&&!e.repeat)return returnToResults()
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target!==$('#query')) {
      e.preventDefault()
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
  if(earlySearch&&!selected&&earlySearch!==state.q)change({q:earlySearch},true)
  else if(!selected&&earlyScroll&&!history.state?.y)scroller.scrollTop=earlyScroll
  // Keep the first render small, then amortize the search index while idle.
  if(window.requestIdleCallback){
    let start=0
    function warm(deadline){
      const stopAt=performance.now()+4
      do {start=warmIndex(start,100)} while(start<catalogue.length&&performance.now()<stopAt&&deadline.timeRemaining()>4)
      if(start<catalogue.length)requestIdleCallback(warm)
    }
    requestIdleCallback(warm)
  }
}
start()

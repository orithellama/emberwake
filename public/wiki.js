import {globe} from './space.js'
import { catalogue, categories, byId, slots, rarities, searchCatalogue } from './catalogue.js'
import { icon } from './art/icons.js'
import { actor } from './art/actors.js'
import { logo } from './art/logo.js'
import { mountains } from './art/mountains.js'
import { sky } from './art/sky.js'
import { wikiArt, specimen, gearArt } from './wiki-art.js'
import { materials, gearInfo, tiers } from './gear.js'

const $ = selector => document.querySelector(selector)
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
  'Peoples & history':['crown','#ffcf80'],
  Creatures:['skull','#ff9199'],People:['feather','#c7abff'],Quests:['mail','#ffbe7b'],Ships:['warp','#9bd2ff'],
  Gear:['sword','#ffce71'],Supplies:['bag','#a3e98d'],Materials:['gem','#e998eb'],Currency:['coin','#ffcd73'],
  Treasures:['relic','#eea0ee'],Gathering:['axe','#86e1ae'],Crafting:['hammer','#ffab83'],Fishing:['fish','#85d8fb'],Skills:['star','#ffe499'],
}
function illustration(p,large=false) {
  const [type,id,v,r] = p.art
  const image = type==='planet'?planet(id):type==='gear'?gearArt(gearInfo(id)):
    type==='specimen'?specimen(id,v):type==='entity'?wikiArt(id,v,r):icon(id)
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
  const tone = p.category==='Gear'?tiers[gearInfo(p.art[1]).tier].color:accents[p.category][1]
  n.style.setProperty('--tone',tone)
  n.style.setProperty('--halo',tone+'25')
}
function action(text,fn,cls='') {
  const btn = node('button',cls,text)
  btn.type='button'
  btn.onclick=fn
  return btn
}
const compact = matchMedia('(max-width:1040px)')
const sheet = $('#sheet')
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
  state={category:pick('category',[...categoriesList,'Saved'])||'All',q:(params.get('q')||'').slice(0,100),
    slot:pick('slot',slots),rarity:pick('rarity',rarities),material:pick('material',materials.map(m=>m.name)),page:params.get('page') || 1}
  $('#query').value=state.q
  render()
}
function locationFor(id) {
  const p=new URLSearchParams()
  for (const [k,v] of Object.entries(state)) if(v && !(k==='category'&&v==='All') && !(k==='page' && Number(v)===1))p.set(k,v)
  return location.pathname+(p.size?'?'+p:'')+(id?'#'+id:'')
}
function change(data,replace=false,scroll=false) {
  selected=null
  state={...state,page:1,...data}
  history[replace?'replaceState':'pushState']({},'',locationFor())
  render()
  if(scroll) $('#results').scrollIntoView({block:'start'})
}
function chooseCategory(category) {
  change({category,q:'',slot:'',rarity:'',material:''})
  $('#query').value=''
  if ($('#results').getBoundingClientRect().top<0) $('#results').scrollIntoView()
}
function pickEntry(p) {
  selected=p
  history.pushState({opened:true},'',locationFor(p.id))
  detail()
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
  const label=p.category==='Gear'?p.stats.Rarity+' · Lv. '+p.stats.Level:p.category==='Peoples & history'?p.stats.Home:p.category
  n.append(illustration(p),node('span','label',p.name),node('span','role',label))
  if(saved.has(p.id)){
    const badge=icon('star')
    badge.className='marker'
    n.append(badge)
  }
  return n
}
function detail() {
  const p=selected || (!compact.matches && results.entries[0])
  for(const a of document.querySelectorAll('.card')) {
    if(a.dataset.id===p?.id)a.setAttribute('aria-current','true')
    else a.removeAttribute('aria-current')
  }
  const reading=$('#reading')
  reading.replaceChildren()
  sheet.replaceChildren()
  if(!p) {
    if(sheet.open)sheet.close()
    document.title='Emberwake Wiki · The courier’s field guide'
    return
  }
  document.title=selected?p.name+' · Emberwake Wiki':'Emberwake Wiki · The courier’s field guide'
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
  const mark=action('',()=>{
    if(saved.has(p.id))saved.delete(p.id)
    else saved.add(p.id)
    try {localStorage.setItem(storageKey,JSON.stringify([...saved]))} catch {}
    if(state.category==='Saved' && !saved.has(p.id)) {
      selected=null
      history.replaceState({},'',locationFor())
    }
    render()
    $('.articleNav .tool')?.focus({preventScroll:true})
  },'tool')
  mark.append(icon('star'))
  mark.title=saved.has(p.id)?'Remove from saved':'Save entry'
  mark.setAttribute('aria-label',mark.title)
  mark.setAttribute('aria-pressed',String(saved.has(p.id)))
  nav.append(mark)
  if(compact.matches) {
    const dismiss=action('×',hideSheet,'tool')
    dismiss.setAttribute('aria-label','Close entry')
    nav.append(dismiss)
  }
  hero.append(stars,illustration(p,true),nav)
  const title=node('h2','',p.name)
  title.id='title'
  const stats=node('dl')
  for(const [key,value] of Object.entries(p.stats)) stats.append(node('dt','',key),node('dd','',value))
  const source=node('section','location')
  source.append(node('h3','',p.category==='Gear'?'How to obtain':p.history?'Local custom':'Field notes'),node('p','',p.source))
  article.append(hero,node('small','overline',p.category),title,node('p','',p.description),stats,source)
  if(p.history){
    const voices=node('details')
    voices.append(node('summary','','Word on the street'),node('p','',p.rumor))
    const historyNote=node('details')
    historyNote.append(node('summary','','The Bell Network'),node('p','',p.history))
    article.append(voices,historyNote)
  }
  if(p.spoiler) {
    const extra=node('details')
    extra.append(node('summary','','Reveal spoilers'),node('p','',p.spoiler))
    article.append(extra)
  }
  if(p.related) {
    const related=node('section','related')
    related.append(node('h3','','Related entries'))
    for(const id of p.related)if(byId.has(id))related.append(link(byId.get(id),'',byId.get(id).name+' ›'))
    article.append(related)
  }
  if(compact.matches) {
    sheet.append(article)
    if(!sheet.open)sheet.showModal()
    sheet.scrollTop=0
  }else{
    if(sheet.open)sheet.close()
    reading.append(article)
    reading.scrollTop=0
  }
}
function hideSheet() {
  selected=null
  history.replaceState({},'',locationFor())
  detail()
}
function render() {
  results = searchCatalogue({...state,saved})
  state.page=results.page
  const {category}=state
  $('#category').value=category
  $('#heading').textContent=category==='All'?'All entries':category
  $('#count').textContent=fmt(results.count)
  $('#saved strong').textContent=saved.size
  $('#saved').setAttribute('aria-pressed',String(category==='Saved'))
  for (const n of document.querySelectorAll('.category')) n.setAttribute('aria-pressed',String(n.dataset.cat===category))
  $('#filters').hidden=category!=='Gear'
  for(const k of ['slot','rarity','material']) $('#'+k).value=state[k]
  const grid=$('#grid')
  grid.replaceChildren(...results.entries.map(card))
  if(!results.count) {
    const empty=node('section','empty')
    empty.append(icon('book'),node('h2','',category==='Saved'&&!saved.size?'No saved entries':'No matching entries'),
      node('p','',category==='Saved'&&!saved.size?'Select the star on any entry to keep it here.':'Try another word or clear your filters.'),
      action('Browse all',()=>chooseCategory('All')))
    grid.append(empty)
  }
  document.querySelectorAll('.pagination').forEach(paginate)
  detail()
}
function start() {
  logo($('#logo'))
  banner()
  $('[data-icon="star"]').append(icon('star'))
  for(const key of categoriesList) {
    const count=key==='All'?catalogue.length:catalogue.filter(p=>p.category===key).length
    const text=key==='All'?'All entries':key
    const n=action('',()=>chooseCategory(key),'category')
    n.dataset.cat=key
    n.append(icon(accents[key][0]),node('span','',text),node('strong','',fmt(count)))
    $('#sections').append(n)
    $('#category').add(new Option(text+' · '+fmt(count),key))
  }
  $('#category').add(new Option('Saved','Saved'))
  $('#category').onchange=e=>chooseCategory(e.target.value)
  for(const [id,label,choices] of [['slot','All slots',slots],['rarity','All rarities',rarities],['material','All materials',materials.map(m=>m.name)]]) {
    const picker=$('#'+id)
    picker.add(new Option(label,''))
    for(const value of choices)picker.add(new Option(value,value))
    picker.onchange=()=>change({[id]:picker.value})
  }
  $('#saved').onclick=()=>chooseCategory(state.category==='Saved'?'All':'Saved')
  $('#query').oninput=e=>change({q:e.target.value},true)
  window.addEventListener('keydown',e=>{
    if(e.key==='/'&&!sheet.open&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.target!==$('#query')) {
      e.preventDefault()
      $('#query').focus()
    }
  })
  sheet.oncancel=e=>{e.preventDefault();hideSheet()}
  sheet.onclick=e=>{if(e.target===sheet)hideSheet()}
  compact.onchange=detail
  window.addEventListener('popstate',load)
  load()
}
start()

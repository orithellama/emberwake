import {logo} from './art/logo.js'
import {icon} from './art/icons.js'
import {updateNotice} from './update-notice.js'

const $=id=>document.getElementById(id)
const status=$('status')
const create=location.hash==='#create'
const login='/worlds?next='+(create?'create':'servers')
const prefix='emberwake:online:'
const updates=updateNotice({container:$('servers'),onReady:()=>update()})
let busy=false,first=true,page=0
logo($('logo'))
for(const i of document.querySelectorAll('i[data-icon]'))i.append(icon(i.dataset.icon))

function note(text='',error=false){
  status.textContent=text
  status.classList.toggle('error',error)
  $('retry').hidden=!error||!$('directory').hidden
  if(error)status.scrollIntoView({block:'nearest'})
}
function hideDirectory(){
  previews.disconnect()
  $('rooms').replaceChildren()
  $('discover').replaceChildren()
  $('directory').hidden=$('serversNav').hidden=document.querySelector('.gateHeading').hidden=true
  $('password').value=''
  $('who').textContent=''
  note('Checking your account…')
}
function play(id){
  if(updates.held)return
  location.assign('/?world=1&server='+encodeURIComponent(id))
}
// Generating a planet's terrain is expensive. Show the actionable room
// list first, then paint only visible previews, one per animation frame.
const previews=new IntersectionObserver(async entries=>{
  const visible=entries.filter(entry=>entry.isIntersecting).map(entry=>entry.target)
  if(!visible.length)return
  for(const canvas of visible)previews.unobserve(canvas)
  const art=await import('./art/planet.js').catch(()=>null)
  if(!art)return
  for(const canvas of visible){
    await new Promise(requestAnimationFrame)
    if(!canvas.isConnected)continue
    const seed=Number(canvas.dataset.seed)
    art.drawPlanet(canvas.getContext('2d'),25,25,21,seed===413?0:seed%7,0,seed)
  }
})
function room(s,available=false){
  const node=$('room').content.firstElementChild.cloneNode(true)
  const find=name=>node.querySelector('.'+name)
  node.dataset.id=s.id
  const canvas=node.querySelector('canvas')
  canvas.dataset.seed=s.seed
  previews.observe(canvas)
  node.querySelector('h2').textContent=s.name
  find('hint').textContent=(available?'Hosted by '+s.host:s.owner?'Owner':'Guest')+' · Seed '+s.seed
  find('mode').textContent=s.mode==='pve'?'PvE':'PvP'
  find('mode').classList.add(s.mode)
  find('count').textContent=s.online+' / '+s.capacity+' online'
  const launch=find('play')
  if(s.online>=s.capacity){
    launch.disabled=true
    launch.textContent='Full'
  }else if(available){
    const form=find('unlock')
    form.querySelector('p').textContent=s.mode==='pvp'?'PvP is enabled across this world.':'Player attacks are disabled.'
    launch.textContent='Join'
    launch.onclick=()=>{
      form.hidden=!form.hidden
      if(!form.hidden)form.querySelector('input').focus()
    }
    form.onsubmit=e=>{
      e.preventDefault()
      update({op:'join',id:s.id,password:form.querySelector('input').value})
    }
  }else launch.onclick=()=>play(s.id)

  const details=node.querySelector('details')
  if(!s.owner){
    details.remove()
    return node
  }
  find('credentials').onsubmit=e=>{
    e.preventDefault()
    update({op:'password',id:s.id,password:e.target.querySelector('input').value})
  }
  node.querySelector('h3').textContent=s.guests?.length?'Guests':'No guests yet'
  for(const p of s.guests??[]){
    const row=document.createElement('div'),name=document.createElement('span'),access=document.createElement('button')
    row.className='guest'
    name.textContent=p.name+(p.allowed?'':' · Blocked')
    if(!p.allowed)name.className='blocked'
    access.textContent=p.allowed?'Block':'Restore'
    access.onclick=()=>confirmAction(access,{op:'access',id:s.id,member:p.id,allow:!p.allowed})
    row.append(name,access)
    find('guests').append(row)
  }
  return node
}
function confirmAction(button,action){
  const initial=button.textContent
  button.textContent='Confirm '+initial.toLowerCase()
  button.onclick=()=>update(action)
  button.onblur=()=>{
    button.textContent=initial
    button.onclick=()=>confirmAction(button,action)
    button.onblur=null
  }
}

async function update(action,nextPage=page){
  if(updates.held||busy)return
  busy=true
  $('servers').setAttribute('aria-busy','true')
  const buttons=[...$('servers').querySelectorAll('button:enabled:not(.pages button)')]
  buttons.forEach(b=>b.disabled=true)
  try{
    const options={cache:'no-store',signal:AbortSignal.timeout(12000),headers:{}}
    // Loopback only. Production uses a host-only HttpOnly session cookie.
    if(location.hostname==='127.0.0.1'||location.hostname==='localhost'){
      const token=sessionStorage.getItem(prefix+'token')
      if(token)options.headers.Authorization='Bearer '+token
    }
    if(action){
      options.method='POST'
      options.headers['Content-Type']='application/json'
      options.body=JSON.stringify(action)
      for(const field of document.querySelectorAll('input[type=password]'))field.value=''
    }
    const query=new URLSearchParams({page:nextPage,q:$('query').value.trim()})
    const response=await fetch('/api/my-servers?'+query,options)
    if(response.status===401||(!action&&response.status===409)){
      hideDirectory()
      return location.replace(login)
    }
    const data=await response.json()
    updates.receive(data.update)
    if(updates.held)return
    if(!response.ok)return note(data.error||'Try again in a moment.',true)
    const {servers,pilot,directory}=data
    const expanded=$('rooms').querySelector('details[open]')?.parentNode.dataset.id
    $('who').textContent=pilot
    $('directory').hidden=$('serversNav').hidden=document.querySelector('.gateHeading').hidden=false
    $('setup').hidden=servers.some(s=>s.owner)
    previews.disconnect()
    $('rooms').replaceChildren(...servers.map(s=>{
      const element=room(s)
      if(s.owner&&(s.id===expanded||first&&create))element.querySelector('details').open=true
      return element
    }))
    $('discover').replaceChildren(...directory.map(s=>room(s,true)))
    $('empty').hidden=directory.length>0
    page=data.page
    $('page').textContent='Page '+(page+1)
    document.querySelector('.pages').hidden=!page&&!data.more
    $('prev').disabled=!page
    $('next').disabled=!data.more
    note()
    if(action){
      if(action.op==='join')return play(data.selected)
      const selected=[...$('rooms').children].find(r=>r.dataset.id===data.selected)
      selected?.scrollIntoView({block:'nearest'})
      note(({create:'Server ready. Friends can search for it in My servers.',password:'Password changed. Guests must sign in again.',access:'Access updated.'})[action.op])
    }else if(first){
      const error=sessionStorage.getItem(prefix+'error')
      sessionStorage.removeItem(prefix+'error')
      if(error)note(error,true)
      if(create&&$('setup').hidden)note('You already own a server. Manage its access below.')
      else if(create){
        $('setup').open=true
        $('serverName').focus()
      }
    }
    first=false
  }catch{note('Can’t reach your servers. Check your connection and refresh.',true)}
  finally{
    buttons.forEach(b=>b.disabled=false)
    $('servers').removeAttribute('aria-busy')
    busy=false
  }
}
$('retry').onclick=$('refresh').onclick=()=>update()
$('newServer').onsubmit=e=>{
  e.preventDefault()
  update({op:'create',name:$('serverName').value,seed:$('seed').valueAsNumber,capacity:$('capacity').valueAsNumber,
    mode:$('newServer').elements.mode.value,password:$('password').value})
}
$('search').onsubmit=e=>{e.preventDefault();update(null,0)}
$('next').onclick=()=>update(null,page+1)
$('prev').onclick=()=>update(null,page-1)
window.addEventListener('pageshow',e=>{if(e.persisted)update()})
window.addEventListener('pagehide',hideDirectory)
if(window.visualViewport&&matchMedia('(pointer:coarse)').matches){
  const viewport=window.visualViewport
  const fit=()=>{
    if(viewport.scale!==1)return
    document.body.style.setProperty('--view-h',viewport.height+'px')
    document.body.style.setProperty('--view-y',viewport.offsetTop+'px')
    if(document.activeElement.matches('input'))document.activeElement.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  viewport.addEventListener('resize',fit)
  viewport.addEventListener('scroll',fit)
  fit()
}
update()

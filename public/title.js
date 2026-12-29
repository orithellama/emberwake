import {icon} from './art/icons.js'
import {logo} from './art/logo.js'

const $=id=>document.getElementById(id)
// Removing a failed or stalled edge image restores the local CSS backdrop.
const artwork=$('titleArt')
if(artwork){
  const fallback=()=>{if(!artwork.naturalWidth)artwork.remove()}
  if(artwork.complete)fallback()
  else{
    const timer=setTimeout(fallback,3000)
    artwork.onload=()=>clearTimeout(timer)
    artwork.onerror=fallback
  }
}
logo($('logo'))
for(const node of document.querySelectorAll('[data-icon]'))node.prepend(icon(node.dataset.icon))
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  for(let i=0;i<38;i++){
    const ember=document.createElement('i')
    ember.style.left=Math.random()*96+'%'
    ember.style.animationDelay=-Math.random()*14+'s'
    ember.style.animationDuration=7+Math.random()*8+'s'
    $('embers').append(ember)
  }
}

// Use the game's existing preference keys without loading its renderer or audio.
function read(key){
  try{return localStorage.getItem('ember:'+key)}
  catch{$('storageWarning').hidden=false}
}
function set(key,value){
  try{localStorage.setItem('ember:'+key,String(value))}
  catch{$('storageWarning').hidden=false}
  refresh()
}
const qualities=[...$('quality').children]
const zooms=[1,1.2,.85]
function refresh(){
  const muted=read('muted')==='true'
  $('titleSound').replaceChildren(icon(muted?'mute':'sound'))
  $('titleSound').setAttribute('aria-pressed',String(!muted))
  $('sound').textContent=muted?'Unmute':'Mute'
  const quality=[1,2,3].includes(+read('quality'))?+read('quality'):2
  qualities.forEach((button,i)=>{
    button.classList.toggle('primary',quality===i+1)
    button.setAttribute('aria-pressed',String(quality===i+1))
  })
  $('detail').textContent=['Crisp pixels · 30 FPS cap','Sun shadows · 2× resolution','Bloom and richer weather · 3× resolution'][quality-1]
  $('adaptiveRow').hidden=quality===1
  $('adaptive').textContent=read('adaptive')==='off'?'Fixed':'Auto'
  $('zoom').textContent=Math.round((+read('zoom')||1)*100)+'%'
}
$('sound').onclick=$('titleSound').onclick=()=>set('muted',read('muted')!=='true')
qualities.forEach((button,i)=>button.onclick=()=>set('quality',i+1))
$('adaptive').onclick=()=>set('adaptive',read('adaptive')==='off'?'on':'off')
$('zoom').onclick=()=>set('zoom',zooms[(zooms.indexOf(+read('zoom')||1)+1)%zooms.length])
const demo=document.querySelector('meta[name="emberwake-online"]')?.dataset.auth==='local'
let statusCheck
async function refreshPlay(){
  statusCheck?.abort()
  const check=statusCheck=new AbortController()
  try{
    let signedIn
    if(demo)signedIn=!!sessionStorage.getItem('emberwake:online:token')
    else{
      const response=await fetch('/api/auth/status',{cache:'no-store',signal:check.signal})
      if(!response.ok)return
      signedIn=(await response.json()).authenticated
    }
    if(!check.signal.aborted)$('playLabel').textContent=signedIn?'Play now':'Play online'
  }catch{} // Keep the last known label offline. The lobby authorizes every entry.
}
if(demo)void refreshPlay()
window.addEventListener('pageshow',event=>{
  refresh()
  if(event.persisted)void refreshPlay()
})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)void refreshPlay()
})
window.addEventListener('storage',refresh)

const panel=$('panel')
function openPanel(guide){
  $('guide').hidden=!guide
  $('settings').hidden=guide
  $('heading').textContent=guide?'Field Guide':'Settings'
  panel.showModal()
}
$('titlePlay').onclick=()=>location.assign('/worlds.html')
$('titleSettings').onclick=()=>openPanel(false)
$('titleGuide').onclick=()=>openPanel(true)
panel.querySelector('.close').onclick=()=>panel.close()
panel.onclick=e=>{
  if(e.target!==panel)return
  const box=panel.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)panel.close()
}
window.addEventListener('keydown',e=>{
  if(panel.open||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape'){e.preventDefault();openPanel(false)}
  if(e.key==='Enter'&&!e.target.closest('button,a'))$('titlePlay').click()
})

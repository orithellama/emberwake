import {icon} from './art/icons.js'
import {travelLoader} from './travel-loader.js'
import {logo} from './art/logo.js'
import {titleScene} from './art/title-scene.js'
import {installHudLayout} from './hud-layout.js'
import {performanceToggle} from './performance-preference.js'
import {previewHud} from './hud-preview.js'
import {updateNotice} from './update-notice.js'
import {installPlayback,mix,unlock,waitingForSound} from './sound.js'

const $=id=>document.getElementById(id)
// Removing a failed or stalled edge image restores the local CSS backdrop.
const artwork=$('titleArt')
function showArtwork(){
  if(artwork&&!artwork.naturalWidth)artwork.remove()
  titleScene($('landing'))
}
if(!artwork||artwork.complete)showArtwork()
else{
  const timer=setTimeout(showArtwork,3000)
  artwork.onload=artwork.onerror=()=>{clearTimeout(timer);showArtwork()}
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

// Share the game's device preferences without loading the renderer.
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
performanceToggle($('togglePerformanceHud'),()=>{$('storageWarning').hidden=false})
const zooms=[1,1.2,.85]
let muted=read('muted')==='true'
function showSound(){
  const waiting=!muted&&waitingForSound()
  const enabled=!muted&&!waiting
  const label=muted?'Unmute':waiting?'Enable sound':'Mute'
  $('titleSound').replaceChildren(icon(enabled?'sound':'mute'))
  $('titleSound').setAttribute('aria-pressed',String(enabled))
  $('titleSound').setAttribute('aria-label',label)
  $('titleSound').title=label
  $('sound').textContent=label
}
function titleAudio(){
  mix(muted,document.hidden||!document.hasFocus(),0,false,0)
  showSound()
}
function refresh(){
  titleAudio()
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
$('sound').onclick=$('titleSound').onclick=()=>{
  // A first tap on the speaker should start blocked audio, not save a mute.
  if(!muted&&waitingForSound())return unlock()
  muted=!muted
  set('muted',muted)
}
installPlayback(showSound)
window.addEventListener('focus',titleAudio)
window.addEventListener('blur',()=>mix(muted,true,0,false,0))
window.addEventListener('pagehide',()=>mix(muted,true,0,false,0))
document.addEventListener('visibilitychange',titleAudio)
refresh()
qualities.forEach((button,i)=>button.onclick=()=>set('quality',i+1))
$('adaptive').onclick=()=>set('adaptive',read('adaptive')==='off'?'on':'off')
$('zoom').onclick=()=>set('zoom',zooms[(zooms.indexOf(+read('zoom')||1)+1)%zooms.length])
const demo=document.querySelector('meta[name="emberwake-online"]')?.dataset.auth==='local'
const updates=updateNotice({play:$('titlePlay'),onReady(){
  $('playLabel').textContent='Play online'
  void refreshPlay()
  void refreshPopulation()
}})
// Only poll while the menu is visible. The same cached directory powers
// world selection. Never infer population from highscores or nearby players.
let populationTimer,populationRequest
async function refreshPopulation(){
  clearTimeout(populationTimer)
  populationRequest?.abort()
  if(document.hidden)return
  const request=populationRequest=new AbortController()
  const timeout=setTimeout(()=>request.abort(),10000)
  try{
    const response=await fetch('/api/worlds',{cache:'no-store',signal:request.signal})
    const {worlds,update}=await response.json()
    if(request!==populationRequest)return
    updates.receive(update)
    if(!response.ok)throw Error()
    const count=worlds.reduce((sum,w)=>sum+w.online,0)
    if(request!==populationRequest||!Number.isSafeInteger(count))return
    const text='Players online · '+count.toLocaleString()
    if($('titleOnline').textContent!==text)$('titleOnline').textContent=text
  }catch{
    if(request===populationRequest&&!document.hidden)$('titleOnline').textContent='Online count unavailable'
  }finally{
    clearTimeout(timeout)
    if(request===populationRequest&&!document.hidden)populationTimer=setTimeout(refreshPopulation,20000)
  }
}
void refreshPopulation()
document.addEventListener('visibilitychange',refreshPopulation)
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
      const data=await response.json()
      updates.receive(data.update)
      signedIn=data.authenticated
    }
    if(!check.signal.aborted&&!updates.held)$('playLabel').textContent=signedIn?'Play now':'Play online'
  }catch{} // Keep the last known label offline. The lobby authorizes every entry.
}
if(demo)void refreshPlay()
window.addEventListener('pageshow',event=>{
  if(event.persisted)muted=read('muted')==='true'
  refresh()
  if(event.persisted)void refreshPlay()
})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)void refreshPlay()
})
window.addEventListener('storage',event=>{
  if(event.key==='ember:muted'||event.key===null)muted=read('muted')==='true'
  refresh()
})

const panel=$('panel')
function openPanel(guide,download=false){
  $('downloads').hidden=!download
  $('guide').hidden=!guide
  $('settings').hidden=guide||download
  $('heading').textContent=download?'Download Emberwake':guide?'Field Guide':'Settings'
  panel.showModal()
}

const devices=document.querySelectorAll('#downloads [data-device]')
function selectDevice(platform){
  for(const button of devices)button.setAttribute('aria-pressed',String(button.dataset.device===platform))
  $('installTitle').textContent=platform+' · Coming soon'
  $('installHelp').textContent=platform==='macOS'
    ?'On macOS 14 or later, open emberwake.world in Safari and choose File → Add to Dock.'
    :'Open emberwake.world in Safari and tap Share → Add to Home Screen → Add.'
}
for(const button of devices)button.onclick=()=>selectDevice(button.dataset.device)
$('downloadApps')?.addEventListener('click',()=>{
  const ipad=/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  selectDevice(ipad?'iPadOS':/^Mac/.test(navigator.platform)?'macOS':'iOS')
  openPanel(false,true)
  $('downloads').scrollTop=0
})
const travel=travelLoader()
$('titlePlay').onclick=()=>travel.go('/worlds','Opening online play…')
$('titleSettings').onclick=()=>openPanel(false)
$('titleGuide').onclick=()=>openPanel(true)
$('titleEditHud').onclick=()=>{
  const {hud,toast}=previewHud()
  panel.close()
  $('world').append(hud,toast)
  const layout=installHudLayout(hud)
  layout.edit(()=>{
    layout.destroy()
    hud.remove()
    toast.remove()
    openPanel(false)
    $('titleEditHud').focus()
  })
}
panel.querySelector('.close').onclick=()=>panel.close()
panel.onclick=e=>{
  if(e.target!==panel)return
  const box=panel.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)panel.close()
}
window.addEventListener('keydown',e=>{
  if(!$('travelLoader').hidden||panel.open||$('world').classList.contains('editingHud')||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape'){e.preventDefault();openPanel(false)}
  if(e.key==='Enter'&&!e.target.closest('button,a'))$('titlePlay').click()
})

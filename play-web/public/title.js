import {icon} from './art/icons.js'
import {logo} from './art/logo.js'
import {titleScene} from './art/title-scene.js'
import {installHudLayout} from './hud-layout.js'
import {previewHud} from './hud-preview.js'
import {updateNotice} from './update-notice.js'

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
  refresh()
  if(event.persisted)void refreshPlay()
})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)void refreshPlay()
})
window.addEventListener('storage',refresh)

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
  const mac=platform==='macOS'
  $('installTitle').textContent=mac?'macOS 13+ · Intel and Apple silicon':platform+' · Play from your Home Screen'
  $('installHelp').textContent=mac
    ?'You can also open emberwake.world in Safari and choose File → Add to Dock on macOS 14 or later.'
    :'Open emberwake.world in Safari. Tap Share → Add to Home Screen → Add to install the web app.'
  $('appleBuild').href=$('downloads').querySelector('.appleSource').href.replace('Xcode.zip',mac?'macOS-universal.zip':platform+'-Simulator.zip')
  $('appleBuild').textContent=mac?'Download for Mac ↓':'Download '+platform+' Simulator build ↓'
  $('installNote').textContent=mac
    ?'Developer preview. This app is not notarized and macOS may block it.'
    :'Developer preview for Xcode on Mac only. The native app isn’t on the App Store yet.'
}
for(const button of devices)button.onclick=()=>selectDevice(button.dataset.device)
$('downloadApps')?.addEventListener('click',()=>{
  const ipad=/iPad/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  selectDevice(ipad?'iPadOS':/^Mac/.test(navigator.platform)?'macOS':'iOS')
  openPanel(false,true)
  $('downloads').scrollTop=0
})
$('titlePlay').onclick=()=>location.assign('/worlds')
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
  if(panel.open||$('world').classList.contains('editingHud')||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.key==='Escape'){e.preventDefault();openPanel(false)}
  if(e.key==='Enter'&&!e.target.closest('button,a'))$('titlePlay').click()
})

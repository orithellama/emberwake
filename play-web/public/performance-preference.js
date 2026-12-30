// The display preference belongs to this browser, independent of world saves.
const key='ember:performanceHud'
export let performanceHudEnabled=true

function paint(button){
  button.textContent=performanceHudEnabled?'On':'Off'
  button.setAttribute('aria-pressed',String(performanceHudEnabled))
}

function update(enabled){
  if(enabled===performanceHudEnabled)return
  performanceHudEnabled=enabled
  const button=document.getElementById('togglePerformanceHud')
  if(button)paint(button)
  window.dispatchEvent(new CustomEvent(key,{detail:enabled}))
}

function read(){
  try{update(localStorage.getItem(key)!=='off')}catch{}
}
read()
window.addEventListener('pageshow',read)
window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null)read()
})

export function performanceToggle(button,warn){
  button.id='togglePerformanceHud'
  button.dataset.localControl=''
  button.setAttribute('aria-label','Ping & FPS')
  paint(button)
  button.addEventListener('click',()=>{
    update(!performanceHudEnabled)
    try{localStorage.setItem(key,performanceHudEnabled?'on':'off')}
    catch{warn()}
  })
  return button
}

import {icon} from './art/icons.js'

// Follow the game clock even after a rest or a world correction. On the
// three permanently dark planets the moon makes one full trip each day.
export function skyArc(minutes,frontier){
  const m=minutes%1440
  const dark=frontier===9||frontier===12||frontier===14
  const night=dark||m<360||m>=1140
  const progress=dark?m/1440:night?(m+300)%1440/660:(m-360)/780
  return {night,progress}
}

export function positionClock(clock,minutes,frontier){
  const {night,progress}=skyArc(minutes,frontier)
  const kind=night?'moon':'sun'
  // One minute is less than a quarter pixel. Avoid writing every HUD tick.
  const minute=Math.floor(minutes)+'/'+frontier
  if(clock.dataset.minute!==minute){
    clock.dataset.minute=minute
    clock.dataset.body=kind
    const marker=clock.querySelector('i')
    if(marker.dataset.icon!==kind){
      marker.dataset.icon=kind
      marker.replaceChildren(icon(kind))
    }
    marker.style.left=progress*100+'%'
    // Match the quadratic curve in the 120 × 12 sky track.
    marker.style.top=(10-32*progress*(1-progress))*100/12+'%'
  }
  return night
}

export function installReadouts(hud,box){
  let active,panel
  function close(){
    if(!active)return
    active.setAttribute('aria-expanded','false')
    panel.hidden=true
    active=panel=null
  }
  function toggle(button){
    const wasOpen=active===button
    close()
    if(wasOpen)return
    active=button
    panel=hud.querySelector('#'+button.getAttribute('aria-controls'))
    button.setAttribute('aria-expanded','true')
    panel.hidden=false
    // box() uses landscape playfield coordinates even on rotated phones.
    const {x,y,w,h}=box(button),pad=6
    const below=y+h+pad
    let left=x+(w-panel.offsetWidth)/2
    let top=below+panel.offsetHeight+pad<=hud.clientHeight?below:y-panel.offsetHeight-pad
    // Leave the thumb controls below the minimap available on phones.
    if(button.id==='worldStats'&&matchMedia('(pointer:coarse)').matches&&x>=panel.offsetWidth+pad*2){
      const combat=box(hud.querySelector('#combat'))
      if(combat.h&&top+panel.offsetHeight>=combat.y){
        left=x-panel.offsetWidth-pad
        top=Math.min(y,hud.clientHeight-panel.offsetHeight-pad)
      }
    }
    panel.style.left=Math.max(pad,Math.min(left,hud.clientWidth-panel.offsetWidth-pad))+'px'
    panel.style.top=Math.max(pad,top)+'px'
  }
  for(const button of hud.querySelectorAll('button[data-local-control][aria-controls]')){
    button.addEventListener('click',e=>{
      if(e.detail)button.blur()
      toggle(button)
    })
  }
  window.addEventListener('pointerdown',e=>{
    if(active&&!active.contains(e.target)&&!panel.contains(e.target))close()
  },true)
  // Run before online control recording. Inspecting a clock must never
  // become a player attack, open chat or replay an Escape on the server.
  window.addEventListener('keydown',e=>{
    if((e.key===' '||e.key==='Enter')&&e.target.closest?.('#clock,#worldStats')){
      e.stopImmediatePropagation()
      if(e.repeat)e.preventDefault()
      return
    }
    if(!active)return
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation()}
    close()
  },true)
  window.addEventListener('resize',close)
  window.addEventListener('blur',close)
  window.addEventListener('ember:performanceHud',close)
}

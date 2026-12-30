// The game rotates its layout on upright phones. The system keyboard
// always uses the physical screen, so edit in that same coordinate space.
export function fitLobbyInputs(){
  const touch=matchMedia('(pointer:coarse)')
  const viewport=window.visualViewport
  const body=document.body,scroller=document.querySelector('.pageScroll')
  let frame,blurTimer
  function fit(){
    frame=undefined
    if(!touch.matches||viewport&&Math.abs(viewport.scale-1)>.01)return
    if(viewport){
      body.style.setProperty('--view-h',viewport.height+'px')
      body.style.setProperty('--view-y',viewport.offsetTop+'px')
    }
    const field=document.activeElement
    if(!field?.matches('input'))return
    const bounds=scroller.getBoundingClientRect(),box=field.getBoundingClientRect()
    // The numeric pad may have no Return key. Fit the submit button in
    // the same view when possible, even on a short landscape keyboard.
    const submit=field.form?.querySelector('.primary,button:not([type="button"])')
    const bottom=submit?.getBoundingClientRect().bottom??box.bottom
    const end=bottom-box.top<=bounds.height-16?Math.max(box.bottom,bottom):box.bottom
    if(box.top<bounds.top+8)scroller.scrollTop+=box.top-bounds.top-8
    else if(end>bounds.bottom-8)scroller.scrollTop+=end-bounds.bottom+8
  }
  function schedule(){frame??=requestAnimationFrame(fit)}
  function finish(){
    clearTimeout(blurTimer)
    body.classList.remove('textEntry')
    schedule()
  }
  document.addEventListener('focusin',event=>{
    if(!touch.matches||!event.target.matches('input:not([type=radio]):not([type=checkbox])'))return
    clearTimeout(blurTimer)
    body.classList.add('textEntry')
    schedule()
  })
  // Let a tap on Paste or Verify finish before changing the hit boxes.
  document.addEventListener('focusout',event=>{
    if(body.classList.contains('textEntry')&&event.target.matches('input'))blurTimer=setTimeout(finish,180)
  })
  document.addEventListener('submit',()=>{
    if(!touch.matches)return
    if(document.activeElement?.matches('input'))document.activeElement.blur()
    finish()
  },true)
  viewport?.addEventListener('resize',schedule)
  viewport?.addEventListener('scroll',schedule)
  window.addEventListener('resize',schedule)
  window.addEventListener('pageshow',schedule)
  fit()
}

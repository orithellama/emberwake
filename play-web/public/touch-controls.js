// Mobile Safari and Chromium can omit the click for a second finger. Turn
// each deliberate tap into one button event, shared by local play and the
// online input recorder. Keyboard, mouse and assistive clicks stay native.
const gestures=new WeakSet()
export const touchGesture=event=>gestures.has(event)
const tapControls='#quickTray button,#combat button,#dodge,#use,#prompt,#clock,#worldStats'
export function installTouchControls(hud){
  const fingers=new Map()
  const active=new Map()
  const recent=new WeakMap()
  const buttonFor=e=>e.target.closest?.(tapControls)
  function trigger(button,type){
    const event=new MouseEvent(type,{bubbles:true,cancelable:true,detail:1,button:type==='click'?0:2})
    gestures.add(event)
    button.dispatchEvent(event)
  }
  function finish(id){
    const press=fingers.get(id)
    if(!press)return
    clearTimeout(press.timer)
    fingers.delete(id)
    active.delete(press.button)
    press.button.classList.remove('fingerDown')
    recent.set(press.button,performance.now())
    return press
  }
  function clear(){for(const id of fingers.keys())finish(id)}
  // A hold can open a menu under the finger before it lifts. Suppress
  // compatibility mouse events at their source, even if the target changes.
  hud.addEventListener('touchstart',e=>{
    if(e.cancelable&&buttonFor(e))e.preventDefault()
  },{passive:false})
  // Register before recordControls so that a compatibility click isn't
  // applied a second time on the server. VoiceOver clicks have detail 0.
  for(const name of ['click','contextmenu'])window.addEventListener(name,e=>{
    if(gestures.has(e)||name==='click'&&!e.detail)return
    const button=buttonFor(e)
    if(!button)return
    if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||
       !e.pointerType&&(active.has(button)||performance.now()-recent.get(button)<700)){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },true)
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||e.button!==0)return
    const button=buttonFor(e)
    if(!button||button.disabled||!hud.contains(button))return
    e.preventDefault()
    if(active.has(button)){e.stopImmediatePropagation();return}
    const press={button,x:e.clientX,y:e.clientY}
    fingers.set(e.pointerId,press)
    active.set(button,e.pointerId)
    button.classList.add('fingerDown')
    if(button.hasPointerCapture?.(e.pointerId)||e.isTrusted)button.setPointerCapture(e.pointerId)
    if(button.matches('#hotbar .slot')){
      // Resolve a hold locally and record the same context action as a
      // right-click. Neither network jitter nor a release can use the item.
      e.stopImmediatePropagation()
      press.timer=setTimeout(()=>{
        if(finish(e.pointerId)&&button.isConnected)trigger(button,'contextmenu')
      },510)
    }
  },true)
  hud.addEventListener('pointermove',e=>{
    const p=fingers.get(e.pointerId)
    if(p&&Math.hypot(p.x-e.clientX,p.y-e.clientY)>16)finish(e.pointerId)
  })
  for(const type of ['pointercancel','lostpointercapture'])hud.addEventListener(type,e=>{
    if(fingers.get(e.pointerId)?.button===e.target)finish(e.pointerId)
  })
  // Let pointerup end held gathering before applying the tap.
  window.addEventListener('pointerup',e=>{
    const p=finish(e.pointerId)
    if(!p||!p.button.isConnected||p.button.disabled||e.target.closest?.('button')!==p.button)return
    if(Math.hypot(p.x-e.clientX,p.y-e.clientY)<=16)trigger(p.button,'click')
  })
  return clear
}

// Guard the space just outside the visible stick, including the corners
// of the player's thumb area. Use viewport coordinates in both rotations.
export function byStick(stick,e){
  if(stick.classList?.contains('hudOff'))return false
  const rect=stick.getBoundingClientRect()
  if(!rect.width)return false
  const pad=Math.max(24,rect.width*.30)
  return e.clientX>=rect.left-pad&&e.clientX<=rect.right+pad&&
    e.clientY>=rect.top-pad&&e.clientY<=rect.bottom+pad
}

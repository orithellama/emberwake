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

// The stick owns one pointer. Keep its lifetime independent of hotbar taps
// and held attacks, even when the thumb leaves the circle.
export function installWalkingStick(stick,start,setAxis,signal){
  const knob=stick.querySelector('span')
  const portrait=matchMedia('(orientation:portrait) and (pointer:coarse)')
  let owner=null
  function reset(){
    if(!owner)return
    owner=null
    setAxis(0,0)
    knob.style.transform=''
  }
  function move(point){
    // Safari can deliver both streams for a drag. Apply each position once.
    if(owner.x===point.clientX&&owner.y===point.clientY)return
    owner.x=point.clientX
    owner.y=point.clientY
    const dx=point.clientX-owner.cx,dy=point.clientY-owner.cy
    const x=owner.rotated?dy:dx,y=owner.rotated?-dx:dy
    const len=Math.hypot(x,y)
    const ax=len<7?0:x/len,ay=len<7?0:y/len
    setAxis(ax,ay)
    const radius=Math.min(25,len)
    knob.style.transform='translate('+ax*radius+'px,'+ay*radius+'px)'
  }
  // An OS interruption can swallow both the final pointer and touch
  // events. Capture is still cleared by the browser in that case.
  function check(){
    if(owner?.captured&&!stick.hasPointerCapture(owner.id))reset()
  }
  stick.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    e.preventDefault()
    check()
    if(owner){
      if(!e.isPrimary||e.pointerType!==owner.type)return
      reset()
    }
    const box=stick.getBoundingClientRect()
    start()
    owner={id:e.pointerId,type:e.pointerType,touchId:null,rotated:portrait.matches,
      cx:box.left+box.width/2,cy:box.top+box.height/2,captured:false}
    try{
      stick.setPointerCapture(e.pointerId)
      owner.captured=stick.hasPointerCapture(e.pointerId)
    }catch{
      // Fast lifts can invalidate the ID before capture. Window listeners
      // still see the release when it lands outside the stick.
    }
    move(e)
  })
  window.addEventListener('pointermove',e=>{
    if(owner?.id!==e.pointerId)return
    if(e.pointerType==='mouse'&&!(e.buttons&1))reset()
    else move(e)
  },{capture:true,signal})
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(type,e=>{if(owner?.id===e.pointerId)reset()},{capture:true,signal})
  }
  // Touch identifiers and pointer IDs are unrelated. Remember the native
  // touch that began on the stick, then check the *remaining* contacts
  // even when the event was delivered to another control.
  stick.addEventListener('touchstart',e=>{
    if(e.cancelable)e.preventDefault()
    if(owner?.type==='touch'&&owner.touchId===null)owner.touchId=e.changedTouches[0].identifier
  },{passive:false})
  for(const type of ['touchmove','touchend','touchcancel']){
    window.addEventListener(type,e=>{
      if(owner?.type!=='touch')return
      if(!e.touches.length){reset();return}
      if(owner.touchId===null)return
      for(let i=0;i<e.touches.length;i++){
        const touch=e.touches[i]
        if(touch.identifier!==owner.touchId)continue
        if(type==='touchmove')move(touch)
        return
      }
      reset()
    },{capture:true,passive:true,signal})
  }
  window.addEventListener('pagehide',reset,{signal})
  window.addEventListener('resize',reset,{signal})
  return {get active(){return !!owner},reset,check}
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

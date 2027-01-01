import {touchGesture} from './touch-controls.js'
import {gameKey} from './game-keys.js'
// Fixed simulation steps are independent of display refresh. No coordinates of
// the player, damage, inventories, XP, rewards or client clocks cross the wire.
export const stepsPerSecond=30
export const stepMs=1000/stepsPerSecond
export const checkInterval=20
export const controlGroups=['#modal','.buildMode','.voyage,.flight','#hud']
export const controlTypes=['button','input','select','textarea','[role="button"]','canvas','.flight-stick','#avatar']
export const allowedKey=/^(?:[a-z1-9 ]|shift|enter|escape|arrow(?:up|down|left|right)|backspace|tab)$/i

// Compare the predicted state with the server occasionally. This is purely a
// drift detector. The server persists its own simulation even on a mismatch.
export function fingerprint(s){
  const text=JSON.stringify(s,(key,v)=>{
    if(key==='muted'||key==='teleportReadyAt')return
    if(typeof v==='number'&&!Number.isInteger(v))return Math.round(v*1000)/1000
    // Loading a save or rebuilding a Game can change field insertion order.
    // Compare records by key while keeping ordered slots and routes intact.
    if(v&&typeof v==='object'&&!Array.isArray(v)){
      const sorted=Object.create(null)
      for(const field of Object.keys(v).sort())sorted[field]=v[field]
      return sorted
    }
    return v
  })
  let h=0
  for(let i=0;i<text.length;i++)h=Math.imul(h,31)+text.charCodeAt(i)|0
  return h
}

export function recordControls(send,view){
  let width,height
  for(const name of ['keydown','keyup'])window.addEventListener(name,e=>{
    if(document.querySelector('#world.editingHud,#modal:not([hidden]) .frontier'))return
    const key=gameKey(e)
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!allowedKey.test(key)||
      e.target.isContentEditable||e.target.matches?.('input,textarea,select')||e.target.closest?.('.socialForm'))return
    send(['key',name==='keydown',key,!!e.target.closest?.('button')])
  },true)
  window.addEventListener('blur',()=>send(['release']))
  document.addEventListener('visibilitychange',()=>send(['release']))
  for(const type of ['click','input','change','contextmenu','pointerdown','pointerup','pointercancel','pointermove']){
    window.addEventListener(type,e=>{
      if(e.target.closest?.('[data-local-control],#hudEditor'))return
      if(!e.target.closest||type==='click'&&!e.isTrusted&&!touchGesture(e)||e.target.closest('.waystoneRoutes'))return
      const group=controlGroups.findIndex(sel=>e.target.closest(sel))
      if(group<0)return
      const root=e.target.closest(controlGroups[group])
      if(group===0&&root.dataset.panel==='friends'){
        if(type==='click'&&(e.target===root||e.target.closest('.close')))send(['dismiss'])
        return
      }
      if(type.startsWith('pointer')&&e.pointerType==='touch'&&e.target.closest('#hotbar .slot'))return
      if(type.startsWith('pointer')&&group!==1&&group!==2&&
        !e.target.closest('#attack,#prompt,#use,.slot,.packSlot,canvas'))return
      if(type==='pointermove'&&(!e.buttons||group!==1&&group!==2))return
      if(e.target.closest('#joystick,#scene,#effects,.socialForm'))return
      if(type==='click'&&group===0&&e.target===root){send(['dismiss']);return}
      const kind=e.target.closest('#avatar')?7:controlTypes.findIndex(sel=>e.target.closest(sel))
      const target=kind<0?root:e.target.closest(controlTypes[kind])
      if(kind<0&&group!==1)return
      const index=kind<0?0:Array.prototype.indexOf.call(root.querySelectorAll(controlTypes[kind]),target)
      const input=kind===2?target.selectedIndex:kind===1||kind===3?target.value.slice(0,100):null
      const box=target.getBoundingClientRect()
      const unit=(p,start,size)=>size?Math.round((p-start)/size*1000):0
      let x=unit(e.clientX,box.left,box.width)||0,y=unit(e.clientY,box.top,box.height)||0
      if(group===1){
        // Construction uses logical game pixels. Match the editor's viewport
        // and undo the portrait rotation before replaying a placement.
        if(width!==view.w||height!==view.h){
          width=view.w;height=view.h
          send(['viewport',width,height])
        }
        if(matchMedia('(orientation:portrait) and (pointer:coarse)').matches)[x,y]=[y,1000-x]
      }
      send(['control',group,kind,index,type,input,e.button||0,x,y,e.detail||0,e.pointerType==='touch'])
    },true)
  }
}

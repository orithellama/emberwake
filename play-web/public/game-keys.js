// Safari can supply the character produced by the active input source,
// including punctuation on the number row. Keep named shortcuts working
// and fall back to the physical key when the character isn't a game key.
const special={Space:' ',Enter:'Enter',NumpadEnter:'Enter',Escape:'Escape',
  ShiftLeft:'Shift',ShiftRight:'Shift',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',
  ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',Tab:'Tab',Backspace:'Backspace'}

export function gameKey(e){
  const {key='',code=''}=e
  if(e.isComposing||e.keyCode===229||key==='Process'||key==='Dead')return ''
  if(/^[a-z]$/i.test(key))return key.toLowerCase()
  if(/^(Digit|Numpad)[1-9]$/.test(code))return code.at(-1)
  if(/^[1-9 ]$/.test(key))return key
  if(/^Key[A-Z]$/.test(code))return code[3].toLowerCase()
  if(Object.hasOwn(special,code))return special[code]
  if(key==='Spacebar'||key==='Space')return ' '
  return key==='Esc'?'Escape':key
}

// Keyboard activation produces one trusted click. Leave it to the browser
// before gameplay or the online recorder can also process an attack/chat.
// A pointer click can leave a button focused in Chromium. In that case
// Space should still attack until the player navigates with the keyboard.
export function installHudKeyboard(){
  let clicked
  window.addEventListener('pointerdown',e=>{
    clicked=e.target.closest?.('#hud button')
  },true)
  window.addEventListener('focusin',e=>{if(e.target!==clicked)clicked=null},true)
  window.addEventListener('keydown',e=>{
    const key=gameKey(e)
    if(key==='Tab')clicked=null
    if(key!==' '&&key!=='Enter'||e.altKey||e.ctrlKey||e.metaKey)return
    const button=e.target.closest?.('#hud button')
    if(!button||button===clicked||button.disabled)return
    e.stopImmediatePropagation()
    if(e.repeat)e.preventDefault()
  },true)
}

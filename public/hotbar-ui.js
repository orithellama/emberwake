import {actions,defaults,assignSlot,present,shortcutKey} from './hotbar.js'
import {learned} from './disciplines.js'
import {icon} from './art/icons.js'
import {gearArt} from './art/gear.js'
import {itemArt} from './pack-art.js'

const groups=['Items','Actions','Gear','Spells','Menus']
const text=entry=>entry.name+(entry.detail?' · '+entry.detail:'')
const image=entry=>entry.hand?gearArt(entry.hand):entry.stack?itemArt(entry.stack):icon(entry.icon)
function slotButton(entry,index,fn,{btn,el}){
  const button=btn('',fn,'slot')
  const key=index+1
  button.dataset.action=entry.id
  button.dataset.gear=entry.hand?.id??''
  button.title=text(entry)+' ('+key+')'
  button.setAttribute('aria-keyshortcuts',key)
  button.setAttribute('aria-label','Slot '+key+' · '+entry.name)
  if(entry.group==='Spells')button.classList.add('quickCast')
  if(entry.locked)button.classList.add('unprepared')
  if(entry.id)button.append(image(entry))
  else button.append(el('span','addShortcut','+'))
  if(entry.badge){
    const badge=icon(entry.badge)
    badge.classList.add('boundSpell')
    button.append(badge)
  }
  button.append(el('small','',key),el('strong'))
  return button
}
function updateSlot(game,button,entry){
  const cd=entry?.cooldown?.(game)
  const value=cd>0?Math.ceil(cd):entry?.quantity?.(game.s)??''
  const n=value>=10000?Math.floor(value/1000)+'k':String(value)
  if(button.lastChild.textContent!==n)button.lastChild.textContent=n
  button.classList.toggle('cooling',cd>0)
  button.classList.toggle('depleted',value===0)
}

// Long press opens the editor without consuming the assigned item on release.
// Leave tap and keyboard click behavior on the native button.
function holdToEdit(button,edit){
  let timer,opened=false
  function clear(){clearTimeout(timer)}
  function show(){
    clear()
    if(!opened){opened=true;edit()}
  }
  button.oncontextmenu=e=>{e.preventDefault();show()}
  button.onpointerdown=e=>{
    clear();opened=false
    if(e.pointerType!=='mouse'&&e.isPrimary)timer=setTimeout(show,510)
  }
  button.onpointercancel=button.onpointerup=button.onpointerleave=clear
  button.addEventListener('click',e=>{
    if(opened&&e.detail){e.stopImmediatePropagation();e.preventDefault()}
    opened=false
  },true)
}
export function buildSlots(bar,game,activate,edit,ui){
  const {s}=game
  bar.replaceChildren(...s.hotbar.map((id,i)=>{
    const entry=present(s,id)
    const b=slotButton(entry,i,()=>activate(i),ui)
    b.title+=' · Right-click or hold to edit'
    holdToEdit(b,()=>edit(i))
    return b
  }))
  refreshSlots(bar,game)
}
export function refreshSlots(bar,game){
  const {s}=game
  // A pinned sword can be the main weapon too. Give its own key priority.
  const specific=s.slot===0&&s.hotbar.includes(s.style)
  for(let i=0;i<s.hotbar.length;i++){
    const id=s.hotbar[i],b=bar.children[i],entry=actions.get(id)
    b.classList.toggle('active',!!entry?.active?.(s)&&!(id==='weapon'&&specific))
    updateSlot(game,b,entry)
  }
}

export function editSlots(game,body,index,ui){
  const {el,btn,close,save,refresh}=ui,{s}=game
  const belt=el('div','barPreview')
  const line=el('div','barSelected'),label=el('div')
  const tabs=el('div','tabs barGroups'),choices=el('div','barChoices')
  const foot=el('div','barFoot'),tip=el('span')
  const help='Choose a slot, then an action. A numbered action swaps slots.'
  let group='Items',undo=null,drag=-1
  body.append(belt,line,tabs,choices,foot)
  const clear=btn('Clear slot',()=>change(''))
  clear.classList.add('barClear')
  label.setAttribute('aria-live','polite')
  line.append(label,clear)
  const reset=btn('Reset',()=>{
    if(undo){s.hotbar=undo;undo=null}
    else{undo=s.hotbar.slice();s.hotbar=[...defaults]}
    saveLayout()
  })
  reset.title='Restore the original eight shortcuts'
  tip.textContent=help
  foot.append(tip,reset,btn('Done',close,'action primary'))
  function saveLayout(){
    refresh()
    save()
    draw()
  }
  function change(id){
    if(!assignSlot(s,index,id))return
    undo=null
    saveLayout()
  }
  function choose(i){
    index=i
    updateSelection()
  }
  function updateSelection(){
    const id=s.hotbar[index],entry=present(s,id)
    for(const [i,button] of Array.from(belt.children).entries()){
      button.setAttribute('aria-pressed',String(i===index))
      button.classList.toggle('active',i===index)
    }
    clear.disabled=!id
    label.replaceChildren(el('span','','Slot '+(index+1)),el('strong','',entry.name),el('small','',entry.detail))
    label.title=text(entry)
    for(const b of choices.children){
      const key=shortcutKey(s,b.dataset.action)
      const active=key===String(index+1)
      b.setAttribute('aria-pressed',String(active))
      b.lastChild.textContent=active?'✓':key?'⇄ '+key:''
      b.title=b.dataset.label+(key&&!active?' · Swap with slot '+key:'')
    }
  }
  function list(){
    for(const tab of tabs.children){
      const current=tab.textContent===group
      tab.classList.toggle('current',current)
      tab.setAttribute('aria-pressed',String(current))
    }
    choices.replaceChildren()
    for(const [id,entry] of actions){
      if(entry.group!==group||entry.spell&&!learned(s,'staff',entry.spell))continue
      if(entry.inPack&&!entry.quantity(s)&&!s.hotbar.includes(id))continue
      const action=present(s,id)
      const b=btn('',()=>change(id),'barChoice')
      b.dataset.action=id
      b.dataset.label=text(action)
      b.setAttribute('aria-label',action.name)
      const desc=el('span','',action.name)
      desc.append(el('small','',action.detail))
      const art=el('i')
      art.append(image(action))
      if(action.quantity)art.append(el('strong','',action.quantity(s)))
      b.append(art,desc,el('b'))
      choices.append(b)
    }
    choices.scrollTop=0
    updateSelection()
  }
  function draw(){
    reset.textContent=undo?'Undo reset':'Reset'
    belt.replaceChildren(...s.hotbar.map((id,i)=>{
      const entry=present(s,id)
      const b=slotButton(entry,i,()=>choose(i),ui)
      updateSlot(game,b,entry)
      b.draggable=!!id
      b.ondragstart=e=>{drag=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'}
      b.ondragover=e=>{if(drag!==-1)e.preventDefault()}
      b.ondragend=()=>{drag=-1}
      b.ondrop=e=>{
        e.preventDefault()
        if(drag===-1)return
        index=i
        change(s.hotbar[drag])
        drag=-1
      }
      return b
    }))
    updateSelection()
  }
  for(const name of groups)tabs.append(btn(name,()=>{group=name;list()},''))
  draw()
  list()
}

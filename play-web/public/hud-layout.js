import {openHudEditor} from './hud-editor.js'

// Use the existing DOM order. The online game identifies buttons by index.
const widgets={
  player:'Health & mana',region:'Location & time',nav:'Menu buttons',minimap:'Minimap',
  quest:'Quest tracker',quickTray:'Hotbar',combat:'Combat bar',hints:'Key hints',
  joystick:'Joystick',dodge:'Dodge',use:'Interact',attack:'Attack',
  prompt:'Action prompt',bossBar:'Boss health',arrival:'Area name',toast:'Messages'
}
const groups={
  nav:{menus:'Menus',inventory:'Backpack',book:'Fighting book',journal:'Journal',shortcut:'Friends / map',settings:'Settings'},
  quickTray:{...Object.fromEntries(Array.from({length:8},(_,i)=>['slot'+(i+1),'Slot '+(i+1)])),editBar:'Edit hotbar'},
  combat:{guard:'Guard',switch:'Weapon switch',special:'Special',blink:'Teleport'}
}
const transient=['arrival','bossBar','toast']
export const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
const canHide=id=>id!=='settings'&&id!=='nav'

export function readLayout(value){
  const result={}
  for(const id of [...Object.keys(widgets),...Object.values(groups).flatMap(Object.keys)]){
    const item=value?.[id]
    if(!item||typeof item!=='object')continue
    const clean={}
    if(Number.isFinite(item.x)&&Number.isFinite(item.y)){
      clean.x=clamp(item.x);clean.y=clamp(item.y)
    }
    if(Number.isFinite(item.size))clean.size=clamp(item.size,.65,1.6)
    if(Number.isFinite(item.opacity))clean.opacity=clamp(item.opacity,.25,1)
    if(canHide(id)&&item.hidden===true)clean.hidden=true
    if(groups[id]&&item.split===true)clean.split=true
    if(id==='quickTray'&&[1,2,4].includes(item.rows))clean.rows=item.rows
    if(Object.keys(clean).length)result[id]=clean
  }
  return result
}

// Relative positions refer to the space left *after* fitting the widget.
// A button pinned to the right edge stays there as the window changes.
export function fit(box,bounds,item){
  const w=Math.max(0,bounds.w-box.w-8),h=Math.max(0,bounds.h-box.h-8)
  return {
    x:4+(item.x==null?clamp(box.x-4,0,w):item.x*w),
    y:4+(item.y==null?clamp(box.y-4,0,h):item.y*h)
  }
}

export function installHudLayout(hud){
  const world=hud.closest('#world')
  const coarse=matchMedia('(pointer:coarse)')
  const portrait=matchMedia('(pointer:coarse) and (orientation:portrait)')
  const storageKey=()=>'ember:hud:v1:'+(coarse.matches?'touch':'desktop')
  function load(){
    try{return readLayout(JSON.parse(localStorage.getItem(storageKey())))}
    catch{return {}}
  }
  const entries=[]
  function add(id,label,node,parent){
    if(node)entries.push({id,label,node,parent,group:!!groups[id],temporary:transient.includes(id)})
  }
  for(const [id,label] of Object.entries(widgets)){
    const node=id==='toast'?world.querySelector('#toast'):hud.querySelector('#'+id)
    add(id,label,node)
    if(groups[id]){
      const buttons=node.querySelectorAll('button')
      Object.entries(groups[id]).forEach(([key,name],i)=>add(key,name,buttons[i],id))
    }
  }
  let layout=load(),editor
  const dimensions=()=>({w:hud.clientWidth,h:hud.clientHeight})
  function point(e){
    const base=hud.getBoundingClientRect()
    return portrait.matches?{x:e.clientY-base.top,y:base.right-e.clientX}:{x:e.clientX-base.left,y:e.clientY-base.top}
  }
  function box(node){
    const base=hud.getBoundingClientRect(),r=node.getBoundingClientRect()
    return portrait.matches?
      {x:r.top-base.top,y:base.right-r.right,w:r.height,h:r.width}:
      {x:r.left-base.left,y:r.top-base.top,w:r.width,h:r.height}
  }
  function measure(entry){
    const rect=box(entry.node)
    const extra=entry.id==='quickTray'?'#editBar':entry.id==='player'?'#level':null
    if(extra&&rect.w){
      const addon=box(hud.querySelector(extra))
      const left=Math.min(rect.x,addon.x),top=Math.min(rect.y,addon.y)
      rect.w=Math.max(rect.x+rect.w,addon.x+addon.w)-left
      rect.h=Math.max(rect.y+rect.h,addon.y+addon.h)-top
      rect.x=left;rect.y=top
    }
    return rect
  }
  // Styling only. Keep state-dependent display rules (indoors, cooldowns,
  // empty prompts) intact and keep hidden buttons out of hit testing.
  function style(entry,item){
    const {node,id}=entry
    node.classList.toggle('hudOff',!!item.hidden)
    node.classList.toggle('hudDim',!!item.opacity&&item.opacity<1)
    node.style.setProperty('--hud-alpha',item.opacity??'')
    node.style.scale=item.size??''
    node.style.translate=''
    if(entry.group)node.classList.toggle('hudSplit',!!item.split)
    if(id==='quickTray'){
      if(item.rows)node.dataset.hudRows=item.rows
      else delete node.dataset.hudRows
    }
  }
  function place(e,bounds=dimensions()){
    const b=e.box
    const pos=fit(b,bounds,layout[e.id]||{})
    e.node.style.translate=(pos.x-e.baseX)+'px '+(pos.y-e.baseY)+'px'
    e.tuned=true
    Object.assign(b,pos)
  }
  function render(){
    const bounds=dimensions()
    if(!bounds.w||!bounds.h)return
    for(const e of entries){
      const item=layout[e.id]||{}
      e.active=e.parent?!!layout[e.parent]?.split:!item.split
      const applied=e.active?item:item.split?{split:true}:{}
      if(e.tuned||Object.keys(applied).length){
        style(e,applied)
        e.tuned=Object.keys(applied).length>0
      }
    }
    const live=entries.filter(e=>e.active&&(editor||e.tuned))
    for(const e of live){
      const b=e.box=measure(e)
      const size=layout[e.id]?.size||1
      e.factor=e.tuned&&b.w&&b.h?Math.min(1,(bounds.w-8)/b.w,(bounds.h-8)/b.h):1
      e.scale=size*e.factor
    }
    for(const e of live)if(e.factor<1)e.node.style.scale=e.scale
    for(const e of live)if(e.factor<1)e.box=measure(e)
    for(const e of live){
      const b=e.box
      e.baseX=b.x;e.baseY=b.y
      if(!b.w||!b.h||!e.tuned&&e.factor===1)continue
      place(e,bounds)
    }
    editor?.refresh()
  }
  function save(){
    try{
      layout=readLayout(layout)
      if(Object.keys(layout).length)localStorage.setItem(storageKey(),JSON.stringify(layout))
      else localStorage.removeItem(storageKey())
      return true
    }catch{return false}
  }
  function edit(onExit){
    if(editor)return
    const before=layout
    layout=structuredClone(before)
    editor=openHudEditor({
      hud,world,entries,point,dimensions,render,canHide,place,measure,touch:coarse.matches,
      get layout(){return layout},set layout(v){layout=v},
      finish(keep){
        if(keep&&!save())return false
        editor.destroy()
        editor=null
        if(!keep)layout=before
        render()
        onExit?.(keep)
        return true
      }
    })
    render()
  }
  function reload(){
    editor?.cancel()
    layout=load()
    render()
  }
  function elsewhere(e){if(!editor&&(e.key===storageKey()||e.key===null))reload()}
  const sizes=new ResizeObserver(()=>{if(editor||Object.keys(layout).length)render()})
  sizes.observe(hud)
  for(const e of entries)sizes.observe(e.node)
  coarse.addEventListener('change',reload)
  window.addEventListener('storage',elsewhere)
  window.addEventListener('resize',render)
  render()
  return {
    edit,cancel:()=>editor?.cancel(),
    // Equipping an item rebuilds these buttons. Keep the position tied to
    // its slot number, independent of which weapon or potion it holds.
    refreshSlots(){
      const slots=hud.querySelector('#hotbar').children
      for(const e of entries){
        if(e.parent!=='quickTray'||e.id==='editBar')continue
        sizes.unobserve(e.node)
        e.node=slots[Number(e.id.slice(4))-1]
        sizes.observe(e.node)
      }
      if(layout.quickTray?.split)render()
    },
    destroy(){
      editor?.cancel()
      sizes.disconnect()
      coarse.removeEventListener('change',reload)
      window.removeEventListener('storage',elsewhere)
      window.removeEventListener('resize',render)
    }
  }
}

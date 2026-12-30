import {alignHud} from './hud-alignment.js'

function element(tag,cls='',text=''){
  const el=document.createElement(tag)
  el.className=cls
  el.textContent=text
  return el
}
function button(id,label,fn,title=label){
  const el=element('button','',label)
  if(id)el.id=id
  el.title=title
  el.setAttribute('aria-label',title)
  el.onclick=fn
  return el
}
const limit=(v,max=1)=>Math.max(0,Math.min(max,v))
const percent=n=>Math.round(n*100)+'%'

export function openHudEditor(ctx){
  const {world,hud,entries,render,point,dimensions,finish}=ctx
  const wasInert=hud.inert,focus=document.activeElement
  const editor=element('section'),bar=element('div','hudBar'),handles=element('div','hudHandles')
  editor.id='hudEditor'
  editor.setAttribute('role','dialog')
  editor.setAttribute('aria-modal','true')
  editor.setAttribute('aria-label','HUD layout')
  const history=[]
  let selected,drag,barPos
  const cancel=()=>finish(false)
  function commit(){
    if(!finish(true))status.textContent='Unable to save. Allow browser storage and try again.'
  }
  function snapshot(){
    history.push(structuredClone(ctx.layout))
    if(history.length>50)history.shift()
    undo.disabled=false
  }
  function select(e){
    selected=e
    picker.hidden=true
    for(const item of entries)item.node.classList.toggle('hudSample',item===e)
    render()
  }
  function change(fn){
    snapshot()
    const prefs=ctx.layout[selected.id]??={}
    fn(prefs)
    render()
  }
  const undo=button('hudUndo','Undo',()=>{
    if(history.length){ctx.layout=history.pop();select(null)}
  })
  const reset=button('hudResetAll','Reset all',()=>{
    snapshot();ctx.layout={};select(null)
  })
  const head=element('div','hudTools')
  const grip=button('hudGrip','',()=>{},'Move layout panel')
  const heading=element('strong','','HUD layout')
  const platform=element('span','hudDevice',ctx.touch?'Touch':'Desktop')
  const snap=button('hudSnap','Snap',()=>{
    snap.setAttribute('aria-pressed',String(snap.getAttribute('aria-pressed')!=='true'))
  },'Snap to edges, centers and equal spacing')
  snap.setAttribute('aria-pressed','true')
  const save=button('hudSave','Save',commit)
  head.append(grip,heading,platform,snap,undo,reset,button('hudCancel','Cancel',cancel),save)
  const edit=element('div','hudTools hudDetail')
  const choose=button('hudPick','Controls',showPicker,'Choose a control')
  const hint=element('span','hudHint',ctx.touch?'Drag a control or move this panel by the grip.':'Drag a control to move it. Use the arrow keys for fine adjustments.')
  const tools=element('div','hudTools hudOptions')
  const size=element('output')
  const smaller=button('hudSmaller','−',()=>resize(-.05),'Decrease size')
  const larger=button('hudLarger','+',()=>resize(.05),'Increase size')
  function resize(by){
    change(p=>{p.size=Math.round((p.size??1)*100+by*100)/100})
  }
  const fade=element('input'),value=element('output')
  fade.type='range';fade.min=25;fade.max=100;fade.step=5
  fade.setAttribute('aria-label','Opacity')
  fade.oninput=()=>{
    if(!fade.dataset.dragging){snapshot();fade.dataset.dragging='yes'}
    const p=ctx.layout[selected.id]??={}
    p.opacity=Number(fade.value)/100
    render()
  }
  fade.onchange=fade.onblur=()=>{delete fade.dataset.dragging}
  const opacity=element('label','hudFade','Opacity')
  opacity.append(fade,value)
  const toggle=button('hudToggle','Hide',()=>change(p=>{p.hidden=!p.hidden}))
  const restore=button('hudRestore','Reset',()=>{
    snapshot();delete ctx.layout[selected.id];render()
  },'Reset selected control')
  const rows=button('hudRows','Rows',()=>change(p=>{p.rows=({1:2,2:4,4:0})[p.rows]??1}),'Change hotbar rows')
  const extra=button('hudExtra','',()=>{
    snapshot()
    if(selected.group){
      const id=selected.id
      const parts=entries.filter(e=>e.parent===id)
      const group=ctx.layout[id]
      const positions=parts.map(e=>[e,ctx.measure(e)])
      ctx.layout[id]={...group,split:true}
      for(const [e,box] of positions){
        ctx.layout[e.id]={...coordinates(box),size:group?.size,opacity:group?.opacity}
      }
      select(parts[0])
    }else{
      const parent=entries.find(e=>e.id===selected.parent)
      for(const part of entries)if(part.parent===parent.id)delete ctx.layout[part.id]
      delete ctx.layout[parent.id].split
      select(parent)
    }
  })
  tools.append(smaller,size,larger,opacity,rows,extra,toggle,restore)
  edit.append(choose,hint,tools)
  const status=element('div','hudStatus')
  status.setAttribute('role','status')
  bar.append(head,edit,status)
  const picker=element('div','hudPicker')
  picker.hidden=true
  function showPicker(){
    const header=element('div','hudTools')
    header.append(element('strong','','Choose a control'),button('','Back',()=>{picker.hidden=true;choose.focus()}))
    const list=element('div','hudList')
    for(const e of entries){
      if(!e.active||!e.box.w&&!e.temporary)continue
      const item=button('',e.label,()=>{select(e);e.handle.focus()})
      if(ctx.layout[e.id]?.hidden)item.append(element('small','','Hidden'))
      list.append(item)
    }
    picker.replaceChildren(header,list)
    picker.hidden=false
    header.lastChild.focus()
  }
  function placeBar(){
    const {w,h}=dimensions()
    const bw=bar.offsetWidth,bh=bar.offsetHeight
    const x=barPos?.x??(w-bw)/2,y=barPos?.y??h*.43-bh/2
    bar.style.left=limit(x,w-bw)+'px';bar.style.top=limit(y,h-bh)+'px'
  }
  function drawHandle(e){
    const {x,y,w,h}=e.box
    Object.assign(e.handle.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
  }
  function refresh(){
    if(selected&&!selected.active)selected=null
    for(const e of entries){
      const handle=e.handle
      handle.hidden=!e.active||!e.box.w||!e.box.h
      if(handle.hidden)continue
      drawHandle(e)
      handle.classList.toggle('isOff',!!ctx.layout[e.id]?.hidden)
      handle.setAttribute('aria-pressed',String(e===selected))
    }
    const p=ctx.layout[selected?.id]||{}
    choose.textContent=selected?.label||'All controls'
    hint.hidden=!!selected;tools.hidden=!selected
    undo.disabled=!history.length
    if(selected){
      size.textContent=percent(selected.scale)
      smaller.disabled=(p.size??1)<=.65
      larger.disabled=(p.size??1)>=1.6||selected.factor<.999
      fade.value=(p.opacity??1)*100
      value.textContent=percent(p.opacity??1)
      toggle.hidden=!ctx.canHide(selected.id)
      toggle.textContent=p.hidden?'Show':'Hide'
      toggle.setAttribute('aria-label',toggle.textContent)
      toggle.title=toggle.textContent
      rows.hidden=selected.id!=='quickTray'
      rows.textContent=p.rows?p.rows+' row'+(p.rows>1?'s':''):'Rows'
      extra.hidden=!(selected.group||selected.parent)
      extra.textContent=selected.group?'Split':'Group'
      extra.title=selected.group?'Move each button separately':'Restore the grouped buttons'
      extra.setAttribute('aria-label',extra.title)
    }
    placeBar()
  }
  function coordinates(b){
    const {w,h}=dimensions()
    return {x:limit((b.x-4)/Math.max(1,w-b.w-8)),y:limit((b.y-4)/Math.max(1,h-b.h-8))}
  }
  const guides=element('div','hudGuides')
  guides.setAttribute('aria-hidden','true')
  function makeGuide(axis){
    const line=element('i','hudGuide'+axis)
    const gaps=[element('i','hudGap'+axis),element('i','hudGap'+axis)]
    guides.append(line,...gaps)
    const horizontal=axis==='X'
    return (match,cross)=>{
      line.hidden=!match
      for(const gap of gaps)gap.hidden=!match?.gaps
      if(!match)return
      line.style[horizontal?'left':'top']=match.line+'px'
      if(!match.gaps)return
      const {left,right,gap}=match.gaps
      for(const [i,mark] of gaps.entries()){
        mark.style[horizontal?'left':'top']=(i?right-gap:left)+'px'
        mark.style[horizontal?'top':'left']=cross+'px'
        mark.style[horizontal?'width':'height']=gap+'px'
      }
    }
  }
  const guideX=makeGuide('X'),guideY=makeGuide('Y')
  guideX();guideY()
  function move(e,x,y,magnetic){
    const b=e.box,bounds=dimensions()
    let match
    if(magnetic&&snap.getAttribute('aria-pressed')==='true'){
      const peers=entries.filter(p=>p!==e&&!p.handle.hidden&&!ctx.layout[p.id]?.hidden).map(p=>p.box)
      match=alignHud({...b,x,y},bounds,peers,ctx.touch?9:6)
      x=match.x?.at??x
      y=match.y?.at??y
    }
    Object.assign(ctx.layout[e.id]??={},coordinates({...b,x,y}))
    ctx.place(e,bounds)
    drawHandle(e)
    guideX(match?.x,b.y+b.h/2)
    guideY(match?.y,b.x+b.w/2)
  }
  function start(event,e){
    if(drag||event.button!==0)return
    event.preventDefault()
    const target=event.currentTarget
    if(event.isTrusted)target.setPointerCapture(event.pointerId)
    if(e)select(e)
    target.focus({preventScroll:true})
    const pos=point(event)
    const {x,y}=e?e.box:{x:bar.offsetLeft,y:bar.offsetTop}
    drag={id:event.pointerId,pos,e,x,y}
  }
  grip.onpointerdown=event=>start(event,null)
  for(const e of entries){
    const handle=e.handle=button('','',()=>select(e),e.label)
    handle.dataset.hudId=e.id
    handle.onpointerdown=event=>start(event,e)
    handles.append(handle)
  }
  editor.onpointermove=event=>{
    if(event.pointerId!==drag?.id)return
    const {pos,e,x,y}=drag,p=point(event),dx=p.x-pos.x,dy=p.y-pos.y
    if(!drag.moved){
      if(Math.hypot(dx,dy)<3)return
      drag.moved=true
      if(e){snapshot();editor.classList.add('moving')}
    }
    if(e)move(e,x+dx,y+dy,!event.altKey)
    else{barPos={x:x+dx,y:y+dy};placeBar()}
  }
  editor.onpointerup=editor.onpointercancel=editor.onlostpointercapture=event=>{
    if(event.pointerId!==drag?.id)return
    drag=null
    editor.classList.remove('moving')
    guideX();guideY()
  }
  editor.onpointerdown=e=>{
    if(e.target===editor||e.target===handles)select(null)
  }
  function key(e){
    if(e.type==='keyup'){e.stopImmediatePropagation();return}
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation()
      if(!picker.hidden){picker.hidden=true;choose.focus()}
      else cancel()
      return
    }
    if(e.key==='Tab'){
      const nodes=Array.from((picker.hidden?editor:picker).querySelectorAll('button:enabled,input')).filter(n=>n.offsetWidth)
      const i=nodes.indexOf(document.activeElement)
      e.preventDefault()
      nodes[(i+(e.shiftKey?-1:1)+nodes.length)%nodes.length]?.focus()
    }
    if(selected&&picker.hidden&&e.target!==fade&&e.key.startsWith('Arrow')){
      e.preventDefault()
      if(!e.repeat)snapshot()
      const d=e.shiftKey?10:1
      const {x,y}=selected.box
      move(selected,x+({ArrowRight:d,ArrowLeft:-d}[e.key]||0),y+({ArrowDown:d,ArrowUp:-d}[e.key]||0),false)
    }
    e.stopImmediatePropagation()
  }
  editor.append(handles,guides,bar,picker)
  world.append(editor)
  world.classList.add('editingHud')
  hud.inert=true
  window.addEventListener('keydown',key,true)
  window.addEventListener('keyup',key,true)
  save.focus({preventScroll:true})
  return {refresh,cancel,destroy(){
    window.removeEventListener('keydown',key,true)
    window.removeEventListener('keyup',key,true)
    world.classList.remove('editingHud')
    hud.inert=wasInert
    for(const e of entries)e.node.classList.remove('hudSample')
    editor.remove()
    focus?.focus({preventScroll:true})
  }}
}

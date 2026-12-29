export function installDropdowns(itemArt){
  // The select remains the labelled, focusable control. The game rotates on
  // portrait phones. The wiki scrolls normally so it uses viewport coordinates.
  const game=document.getElementById('world')
  const viewport=game||document.getElementById('wikiViewport')
  const world=viewport||document.body
  const fieldFor=target=>target.closest?.('select:not([multiple]):not(:disabled)')
  const nameOf=field=>field.getAttribute('aria-label')||field.labels?.[0]?.firstChild?.textContent||''
  let open

  function close(){
    if(!open)return
    const {field,list}=open
    open=null
    field.removeAttribute('aria-controls')
    field.removeAttribute('aria-activedescendant')
    field.removeAttribute('aria-expanded')
    list.remove()
  }

  function commit(index){
    const {field}=open
    if(!usable(field.options[index]))return
    close()
    if(field.selectedIndex===index)return
    const position=Array.from(world.querySelectorAll('select')).indexOf(field)
    field.selectedIndex=index
    field.dispatchEvent(new Event('input',{bubbles:true}))
    field.dispatchEvent(new Event('change',{bubbles:true}))
    // Forging and pack filters rebuild their section on change.
    const next=world.querySelectorAll('select')[position]
    if(!field.isConnected&&next)next.focus({preventScroll:true})
  }
  const usable=option=>option&&!option.hidden&&!option.matches(':disabled')

  function highlight(index,scroll=true){
    const {field,list,rows}=open
    if(!usable(field.options[index]))return
    rows[open.index]?.classList.remove('active')
    open.index=index
    const row=rows[index]
    row.classList.add('active')
    field.setAttribute('aria-activedescendant',row.id)
    if(!scroll)return
    const y=row.offsetTop
    list.scrollTop=Math.min(y-5,Math.max(list.scrollTop,y+row.offsetHeight+5-list.clientHeight))
  }

  function position(field,list){
    const frame=viewport||document.documentElement
    const r=field.getBoundingClientRect(),bounds=viewport?.getBoundingClientRect()||{top:0,left:0}
    const rotated=game&&matchMedia('(orientation:portrait) and (pointer:coarse)').matches
    const x=rotated?r.top-bounds.top:r.left-bounds.left
    const y=rotated?bounds.right-r.right:r.top-bounds.top
    const width=rotated?r.height:r.width,height=rotated?r.width:r.height
    const gap=6,edge=12,below=frame.clientHeight-y-height-gap-edge,above=y-gap-edge
    list.style.fontSize=Math.max(17,parseFloat(getComputedStyle(field).fontSize))+'px'
    list.style.width=Math.min(frame.clientWidth-2*edge,Math.max(width,188))+'px'
    list.style.left=Math.max(edge,Math.min(frame.clientWidth-edge-list.offsetWidth,x))+'px'
    const up=below<list.offsetHeight&&above>below
    list.style.maxHeight=Math.min(list.offsetHeight,up?above:below)+'px'
    list.style.top=(up?y-gap-list.offsetHeight:y+height+gap)+'px'
  }

  function show(field){
    close()
    field.focus({preventScroll:true})
    const list=document.createElement('div')
    list.id='gameChoices'
    list.setAttribute('role','listbox')
    list.setAttribute('aria-label',nameOf(field))
    const rows=Array.from(field.options,(option,i)=>{
      if(option.parentElement.tagName==='OPTGROUP'&&!option.previousElementSibling){
        const heading=document.createElement('div')
        heading.className='choiceGroup'
        heading.textContent=option.parentElement.label
        list.append(heading)
      }
      const row=document.createElement('div')
      row.id='gameChoice-'+i
      row.setAttribute('role','option')
      row.setAttribute('aria-selected',option.selected)
      if(option.hidden)row.hidden=true
      if(!usable(option))row.setAttribute('aria-disabled','true')
      const preview=option.dataset.preview
      if(preview&&itemArt)row.append(itemArt(preview))
      const label=document.createElement('span')
      const count=preview?.startsWith('metal:')&&option.label.match(/ ×(\d+)$/)
      label.textContent=count?option.label.slice(0,count.index):option.label
      row.append(label)
      if(count){
        const owned=document.createElement('small')
        owned.textContent='×'+count[1]
        if(count[1]==='0')owned.className='empty'
        row.append(owned)
      }
      row.onclick=()=>commit(i)
      row.onpointermove=e=>{if(e.pointerType==='mouse')highlight(i,false)}
      list.append(row)
      return row
    })
    world.append(list)
    position(field,list)
    open={field,list,rows,index:-1,prefix:'',lastKey:0}
    field.setAttribute('aria-controls',list.id)
    field.setAttribute('aria-expanded','true')
    highlight(field.selectedIndex)
  }

  world.addEventListener('mousedown',e=>{
    // Suppress the OS picker while preserving touch scrolling and label clicks.
    if(e.button===0&&(fieldFor(e.target)||open?.list.contains(e.target)))e.preventDefault()
  },true)
  world.addEventListener('click',e=>{
    const field=fieldFor(e.target)
    if(!field)return
    e.preventDefault()
    if(field===open?.field)close()
    else show(field)
  },true)
  function outside(e){
    if(open&&e.target!==open.field&&!open.list.contains(e.target))close()
  }
  window.addEventListener('pointerdown',outside,true)
  window.addEventListener('focusin',outside,true)
  window.addEventListener('scroll',outside,true)
  window.addEventListener('blur',close)
  window.addEventListener('resize',close)

  window.addEventListener('keydown',e=>{
    const field=fieldFor(e.target)
    if(!field||e.ctrlKey||e.metaKey)return
    const key=e.key
    if(key==='Tab'){close();return}
    if(key==='Escape'&&!open)return
    const text=key.length===1&&key!==' '&&!e.altKey
    if(!text&&!['Escape','Enter',' ','ArrowDown','ArrowUp','PageUp','PageDown','Home','End'].includes(key))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(key==='Escape')return close()
    if(key===' '||key==='Enter'){
      if(!e.repeat)open?commit(open.index):show(field)
      return
    }
    if(!open)show(field)
    const {index,list,rows}=open
    const count=rows.length
    if(text){
      const now=performance.now()
      open.prefix=(now-open.lastKey>650?'':open.prefix)+key.toLowerCase()
      open.lastKey=now
      return highlight(Array.from(field.options).findIndex(o=>usable(o)&&o.label.toLowerCase().startsWith(open.prefix)))
    }
    const direction=['End','ArrowUp','PageUp'].includes(key)?-1:1
    const step=key.startsWith('Page')?Math.max(1,Math.floor(list.clientHeight/(rows[index]?.offsetHeight||40))):1
    let i=key==='Home'?0:key==='End'?count-1:Math.max(0,Math.min(count-1,index+direction*step))
    while(i>=0&&i<count&&!usable(field.options[i]))i+=direction
    highlight(i)
  },true)
}

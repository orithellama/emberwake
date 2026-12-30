import {icon} from './art/icons.js'

function clock(seconds){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

// Look for a clear spot along the left edge of the safe HUD, then the
// right. Account for custom HUD layouts and the phone's clockwise turn.
function position(timer){
  const hud=timer.parentNode,base=hud.getBoundingClientRect()
  const turned=matchMedia('(pointer:coarse) and (orientation:portrait)').matches
  const boxes=[]
  for(const item of hud.querySelectorAll(':scope > *,#level,.hudSplit button')){
    if(item===timer||item.classList.contains('hudSplit')||!item.offsetWidth||getComputedStyle(item).visibility==='hidden')continue
    const b=item.getBoundingClientRect()
    boxes.push(turned?[b.top-base.top,base.right-b.right,b.bottom-base.top,base.right-b.left]:
      [b.left-base.left,b.top-base.top,b.right-base.left,b.bottom-base.top])
  }
  const width=timer.offsetWidth,height=timer.offsetHeight,pad=hud.querySelector('#player').offsetLeft||12
  boxes.sort((a,b)=>a[1]-b[1])
  for(const x of [pad,hud.clientWidth-width-pad]){
    let y=pad
    for(const [left,top,right,bottom] of boxes){
      if(x+width+5>left&&x<right+5&&y+height+5>top&&y<bottom+5)y=Math.ceil(bottom)+6
    }
    if(y+height<hud.clientHeight-5){
      timer.style.left=x+'px'
      timer.style.top=y+'px'
      return
    }
  }
}

// Use the host clock, never the device's wall time. Only poll during a
// scheduled update. An expired estimate or a network error is not an all-clear.
export function updateNotice({container,play,onHold,onReady}){
  let state,received,timer,gate,observer,tick,poll,checking=false,held=false,latest=0
  const remaining=key=>state[key]?Math.max(0,Math.ceil((state[key]-state.now-(performance.now()-received))/1000)):0
  function clearCountdown(){
    observer?.disconnect()
    timer?.remove()
    timer=null
  }
  function countdown(){
    const seconds=remaining('shutdownAt')
    if(!container)return
    if(!timer){
      timer=document.createElement('div')
      timer.id='updateCountdown'
      timer.title='Your progress will be saved before you leave the world.'
      timer.innerHTML='Update in <span role="timer"></span>'
      timer.prepend(icon('gear'))
      if(container.id==='hud'){
        // Input replay indexes HUD canvases. Keep every existing index stable.
        container.append(timer)
        observer=new ResizeObserver(()=>{if(timer)position(timer)})
        observer.observe(container)
        observer.observe(timer)
      }else{
        timer.append(' · Auto-save on logout')
        container.prepend(timer)
      }
    }
    timer.querySelector('span').textContent=clock(seconds)
    timer.classList.toggle('urgent',seconds<=60)
  }
  function hold(){
    const seconds=remaining('readyAt')
    if(play){
      play.disabled=true
      play.querySelector('#playLabel').textContent=seconds?'Updating · ~'+clock(seconds):'Updating…'
      return
    }
    if(!gate){
      gate=document.createElement('dialog')
      gate.id='updateGate'
      gate.setAttribute('closedby','none')
      gate.setAttribute('aria-labelledby','updateHeading')
      gate.innerHTML='<h2 id="updateHeading" role="status"></h2><div id="updateEstimate" role="timer"></div><p>This screen will reopen automatically.</p>'
      gate.prepend(icon('portal'))
      gate.oncancel=e=>e.preventDefault()
      gate.onkeydown=e=>{
        if(e.key==='Escape')e.preventDefault()
        e.stopPropagation()
      }
      // Some older browsers can dismiss a dialog even if cancel is handled.
      gate.onclose=()=>{if(held&&gate?.isConnected&&!gate.open)gate.showModal()}
      document.body.append(gate)
      gate.showModal()
    }
    if(gate.dataset.phase!==state.phase){
      gate.dataset.phase=state.phase
      gate.querySelector('h2').textContent=state.phase==='saving'?'Saving world progress…':
        state.phase==='delayed'?'Saving is taking longer…':'World update in progress'
      if(onHold)gate.querySelector('p').textContent=state.phase==='maintenance'?
        'You can rejoin once the update is complete.':'Please wait while we save everyone’s progress.'
    }
    gate.querySelector('#updateEstimate').textContent=seconds?'Estimated wait · '+clock(seconds):'Checking server status…'
  }
  function draw(){
    clearTimeout(tick)
    if(held)hold()
    else countdown()
    tick=setTimeout(draw,1000)
  }
  async function check(){
    if(!state||checking||document.hidden)return
    checking=true
    try{
      const response=await fetch('/api/update',{cache:'no-store',signal:AbortSignal.timeout(5000)})
      if(response.ok)receive(await response.json())
    }catch{} // Keep showing the estimate while the process is restarting.
    finally{checking=false;schedule()}
  }
  function schedule(){
    clearTimeout(poll)
    if(!state||document.hidden)return
    const delay=held||!remaining('shutdownAt')?3000+Math.random()*1000:Math.min(15000,remaining('shutdownAt')*1000+250)
    poll=setTimeout(check,Math.max(1000,delay))
  }
  function receive(data){
    if(!data||!['online','countdown','saving','maintenance','delayed'].includes(data.phase)||
       !Number.isFinite(data.now)||data.now<latest)return
    latest=data.now
    if(data.phase==='online'){
      clearTimeout(poll)
      clearTimeout(tick)
      clearCountdown()
      state=null
      if(!held)return
      if(onHold)return onReady() // Keep play frozen through game → lobby navigation.
      held=false
      if(play)play.disabled=false
      gate?.close()
      gate?.remove()
      gate=null
      onReady()
      return
    }
    if(held&&data.phase==='countdown')return
    state=data
    received=performance.now()
    if(!held&&data.phase!=='countdown'){
      held=true
      clearCountdown()
      onHold?.()
    }
    draw()
    schedule()
  }
  document.addEventListener('visibilitychange',check)
  return {receive,get held(){return held},disconnected(){
    if(held)return
    // 4412 can arrive even if the last status frame wasn't delivered.
    receive({phase:'maintenance',now:latest,readyAt:null})
    void check()
  }}
}

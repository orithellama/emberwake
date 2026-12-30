// Count completed game draws, not all browser callbacks. Sample on the
// existing animation loop so an idle or background tab needs no new timer.
export function installPerformanceHud(node,online,enabled){
  const strip=node.closest('#worldStats'),details=node.ownerDocument.getElementById('statsDetails')
  const ping=node.querySelector('.ping'),fps=node.querySelector('.fps')
  const pingText=details.querySelector('.ping'),fpsText=details.querySelector('.fps')
  const players=strip.querySelector('.playerTotal')
  players.hidden=ping.hidden=!online
  let start=null,frames=0
  function write(el,text,slow){
    if(el.textContent!==text)el.textContent=text
    el.classList.toggle('slow',slow)
  }
  function update(ms,rate){
    if(online){
      write(ping,String(ms??'—'),ms>=150)
      write(pingText,ms==null?'Ping —':'Ping '+ms+' ms',ms>=150)
    }
    const low=rate!=null&&rate<24
    write(fps,String(rate??'—'),low)
    write(fpsText,(rate??'—')+' FPS',low)
  }
  function reset(){
    if(start===null)return
    start=null
    frames=0
    update(null,null)
  }
  function show(active){
    strip.hidden=!online&&!active
    strip.setAttribute('aria-label',!online?'Frame rate':active?'Players, ping and FPS':'Players online')
    node.hidden=fpsText.hidden=!active
    pingText.hidden=!online||!active
    reset()
  }
  function sample(now,drawn){
    if(node.hidden)return
    if(start===null){start=now;return}
    if(drawn)frames++
    const elapsed=now-start
    if(elapsed<1000)return
    update(online?.pingMs,Math.round(frames*1000/elapsed))
    start=now;frames=0
  }
  show(enabled)
  return {sample,reset,show}
}

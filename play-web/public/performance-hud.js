// Count completed game draws, not all browser callbacks. Sample on the
// existing animation loop so an idle or background tab needs no new timer.
export function installPerformanceHud(node,online,enabled){
  const strip=node.closest('#worldStats'),details=node.ownerDocument.getElementById('statsDetails')
  const ping=node.querySelector('.ping'),fps=node.querySelector('.fps')
  const pingText=details.querySelector('.ping'),fpsText=details.querySelector('.fps')
  const timings=details.querySelector('.syncTimings')
  const server=timings.querySelector('.serverTime'),queue=timings.querySelector('.queueTime'),sync=timings.querySelector('.syncTime')
  const players=strip.querySelector('.playerTotal')
  players.hidden=ping.hidden=!online
  let start=null,frames=0
  function write(el,text,slow){
    if(el.textContent!==text)el.textContent=text
    el.classList.toggle('slow',slow)
  }
  function latency(el,ms,limit){
    write(el,ms==null?'—':ms>0&&ms<1?'<1 ms':Math.round(ms)+' ms',ms>limit)
  }
  function update(rate){
    if(online){
      const ms=rate==null?null:online.pingMs
      write(ping,ms==null?'—':String(Math.round(ms)),ms>200)
      latency(pingText,ms,200)
      latency(server,rate==null?null:online.serverMs,50)
      latency(queue,rate==null?null:online.queueMs,50)
      latency(sync,rate==null?null:online.syncMs,200)
    }
    const low=rate!=null&&rate<24
    write(fps,String(rate??'—'),low)
    write(fpsText,(rate??'—')+' FPS',low)
  }
  function reset(){
    if(start===null)return
    start=null
    frames=0
    update(null)
  }
  function show(active){
    strip.hidden=!online&&!active
    strip.setAttribute('aria-label',!online?'Frame rate':active?'Players, ping and FPS':'Players online')
    node.hidden=fpsText.hidden=!active
    timings.hidden=!online||!active
    reset()
  }
  function sample(now,drawn){
    if(node.hidden)return
    if(start===null){start=now;return}
    if(drawn)frames++
    const elapsed=now-start
    if(elapsed<1000)return
    update(Math.round(frames*1000/elapsed))
    start=now;frames=0
  }
  show(enabled)
  return {sample,reset,show}
}

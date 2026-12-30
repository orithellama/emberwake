// Count completed game draws, not all browser callbacks. Sample on the
// existing animation loop so an idle or background tab needs no new timer.
export function installPerformanceHud(node,online,enabled){
  const ping=node.querySelector('.ping'),fps=node.querySelector('.fps')
  ping.hidden=!online
  let start=null,frames=0
  function write(el,text,slow){
    if(el.textContent!==text)el.textContent=text
    el.classList.toggle('slow',slow)
  }
  function reset(){
    if(start===null)return
    start=null
    frames=0
    write(ping,'Ping —',false)
    write(fps,'— FPS',false)
  }
  function show(active){
    node.hidden=!active
    reset()
  }
  function sample(now,drawn){
    if(node.hidden)return
    if(start===null){start=now;return}
    if(drawn)frames++
    const elapsed=now-start
    if(elapsed<1000)return
    const rate=Math.round(frames*1000/elapsed)
    if(online){
      const ms=online.pingMs
      write(ping,ms==null?'Ping —':'Ping '+ms+' ms',ms>=150)
    }
    write(fps,rate+' FPS',rate<24)
    start=now;frames=0
  }
  show(enabled)
  return {sample,reset,show}
}

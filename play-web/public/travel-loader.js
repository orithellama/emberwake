// Keep the outgoing page covered until the browser swaps documents.
// A cancelled navigation or a history restore must leave it usable again.
export function travelLoader(){
  const layer=document.getElementById('travelLoader')
  const content=document.querySelector('.pageScroll,#landing')
  let navigation
  function show(text){
    layer.textContent=text
    layer.hidden=false
  }
  function hide(){
    if(!navigation)layer.hidden=true
  }
  function restore(){
    if(!navigation)return
    clearTimeout(navigation)
    navigation=null
    content.inert=false
    hide()
  }
  function go(path,text,replace=false){
    if(navigation)return
    show(text)
    content.inert=true
    navigation=setTimeout(restore,16000)
    if(replace)location.replace(path)
    else location.assign(path)
  }
  window.addEventListener('pageshow',event=>{if(event.persisted)restore()})
  return {show,hide,go}
}

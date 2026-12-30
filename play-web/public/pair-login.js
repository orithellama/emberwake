import {qr} from './qr.js'

export function installPairLogin({post,complete,message}){
  const $=id=>document.getElementById(id)
  const panel=$('pairPanel'),help=$('pairHelp'),video=$('pairVideo'),pin=$('pairPin')
  const call=(action,fields)=>post('pair',{action,...fields})
  let current
  function close(cancel=true){
    const flow=current
    if(!flow)return
    current=null
    flow.controller.abort()
    clearTimeout(flow.watch)
    clearInterval(flow.timer)
    if(cancel&&flow.ticket)void call('cancel',fields(flow)).catch(()=>{})
    panel.hidden=true
    $('gate').hidden=false
    $('pairAccept').onclick=null
    $('pairQr').width=0
    $('pairCode').textContent=pin.value=''
    flow.focus?.focus()
  }
  function begin(title,text){
    close()
    current={controller:new AbortController(),focus:document.activeElement}
    for(const id of ['pairQr','pairVideo','pairTime','pairCode','pairConfirm','pairFinish','pairAccept'])$(id).hidden=true
    for(const id of ['pairCancel','pairFinish','pairApprove','pairAccept'])$(id).disabled=false
    $('pairCancel').textContent='Cancel'
    $('pairTitle').textContent=title
    help.textContent=text
    $('gate').hidden=true
    panel.hidden=false
    $('pairTitle').focus({preventScroll:true})
    panel.scrollIntoView({block:'nearest'})
    return current
  }
  function error(flow,e){
    if(flow!==current)return
    close()
    if(e.name!=='AbortError')message(e.message,true)
  }
  function fields({ticket,claim}){return {ticket,claim}}
  function countdown(flow,ms){
    const end=Date.now()+ms
    const update=()=>{
      const seconds=Math.ceil((end-Date.now())/1000)
      $('pairTime').textContent='Expires in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
      if(seconds<=0)error(flow,Error('Pairing expired. Show a new QR code and try again.'))
    }
    $('pairTime').hidden=false
    flow.timer=setInterval(update,1000)
    update()
  }
  async function watch(flow){
    if(current!==flow)return
    try{
      const {state}=await call('watch',fields(flow))
      if(current!==flow)return
      if(!flow.claim&&state==='claimed'){
        $('pairQr').hidden=true
        $('pairTitle').textContent='Confirm device'
        help.textContent='Enter the four digits shown on your other device. Cancel if you didn’t scan the code yourself.'
        $('pairConfirm').hidden=false
        if(!matchMedia('(pointer:coarse)').matches)pin.focus()
        return
      }
      if(flow.claim&&state==='approved'){
        $('pairTitle').textContent='Device approved'
        $('pairCode').textContent=flow.name
        help.textContent='Check your pilot name. Only continue if this is your own account.'
        $('pairFinish').hidden=false
        $('pairFinish').focus()
        return
      }
    }catch(e){
      if(e.status||flow!==current)return error(flow,e)
      // Retry transient connectivity failures until the code expires.
    }
    flow.watch=setTimeout(()=>watch(flow),2000)
  }
  $('pairDevice').onclick=async()=>{
    const flow=begin('Pair device','Preparing your code…')
    try{
      const {ticket,expiresIn}=await call('start')
      if(flow!==current)return
      flow.ticket=ticket
      countdown(flow,expiresIn)
      await qr(location.origin+'/worlds#pair='+ticket,$('pairQr'))
      if(flow!==current)return
      $('pairQr').hidden=false
      help.textContent='On your other device, choose Scan QR code on the sign-in screen or use its camera. Keep this code private. Signing out here ends paired sessions.'
      flow.watch=setTimeout(()=>watch(flow),1500)
    }catch(e){error(flow,e)}
  }
  async function claim(flow,ticket){
    try{
      video.hidden=$('pairAccept').hidden=true
      help.textContent='Checking this code…'
      const result=await call('claim',{ticket})
      if(flow!==current)return
      Object.assign(flow,{ticket,claim:result.claim,name:result.name})
      $('pairTitle').textContent='Confirm on the other device'
      help.textContent='Enter these digits on the signed-in device. Never send them to anyone.'
      $('pairCode').textContent=result.code
      $('pairCode').hidden=false
      countdown(flow,result.expiresIn)
      flow.watch=setTimeout(()=>watch(flow),1500)
    }catch(e){error(flow,e)}
  }
  $('scanDevice').onclick=async()=>{
    const flow=begin('Scan QR code','On your signed-in device, open Worlds and choose Pair device. Point the camera at the code.')
    video.hidden=false
    try{
      const {scanPair}=await import('./pair-scanner.js')
      const ticket=await scanPair(video,flow.controller.signal)
      if(flow===current)await claim(flow,ticket)
    }catch(e){error(flow,e)}
  }
  $('pairConfirm').onsubmit=async e=>{
    e.preventDefault()
    const flow=current
    $('pairApprove').disabled=true
    try{
      await call('approve',{ticket:flow.ticket,code:pin.value})
      if(flow!==current)return
      close(false)
      message('Approved. Finish signing in on the other device. Signing out here also ends paired sessions.')
    }catch(e){error(flow,e)}
  }
  $('pairFinish').onclick=async()=>{
    const flow=current
    $('pairFinish').disabled=$('pairCancel').disabled=true
    try{
      await call('finish',fields(flow))
      if(flow!==current)return
      close(false)
      await complete().catch(e=>message(e.message,true))
    }catch(e){error(flow,e)}
  }
  $('pairCancel').onclick=()=>close()
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pairCancel').disabled)close()})
  window.addEventListener('pagehide',()=>close())
  return {
    get active(){return !!current},
    accept(ticket){
      // A camera app, tab preview or shared link cannot spend a code on load.
      if(!/^[a-zA-Z0-9_-]{43}$/.test(ticket))return message('Invalid pairing code. Please scan a new code.',true)
      const flow=begin('Pair this device?','Continue only if you just scanned the QR code on your own signed-in device.')
      $('pairAccept').hidden=false
      $('pairAccept').onclick=()=>claim(flow,ticket)
    }
  }
}

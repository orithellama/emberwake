// iOS Home Screen apps own their own local storage. Hand off a pending
// one-time link only on request, and keep it out of the installed start URL.
export const installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
export const handheld=installed||apple||matchMedia('(pointer:coarse)').matches
export const mobileTitle=installed?'Bring a save':handheld?'Add to Home Screen':'Move to mobile'
export const deferClaim=apple&&!installed

let installPrompt,offline='Keep the host running on this Wi-Fi to reopen the game.'
window.addEventListener('beforeinstallprompt',event=>{
  if(!handheld||installed)return
  event.preventDefault()
  installPrompt=event
})

export function prepareApp(){
  if(!installed)return
  document.documentElement.classList.add('homeApp')
  for(const a of document.querySelectorAll('a[href="./wiki.html"]'))a.removeAttribute('target')
  if(!isSecureContext||!('serviceWorker' in navigator))return
  const report=message=>{
    offline=message
    const node=document.getElementById('offlineStatus')
    if(node)node.textContent=message
  }
  report('Preparing offline play…')
  const failed=()=>report('Offline copy unavailable. Keep the host running.')
  // Defer installation until the current page and first playable frame are ready.
  const install=async()=>{
    try{
      const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
      const ready=()=>report('Solo game and wiki ready offline. Friends and save links need a connection.')
      if(reg.active)ready()
      else if(reg.installing)reg.installing.addEventListener('statechange',e=>{
        if(e.target.state==='redundant'&&!reg.active)failed()
      })
      await navigator.serviceWorker.ready
      ready()
    }catch{failed()}
  }
  if(document.readyState==='complete')setTimeout(install,0)
  else window.addEventListener('load',install,{once:true})
}

function tag(type,text='',cls=''){
  const n=document.createElement(type)
  n.textContent=text;n.className=cls
  return n
}
function button(label,act,primary=false){
  const n=tag('button',label,'action'+(primary?' primary':''))
  n.onclick=act
  return n
}
function input(label){
  const n=tag('input','','saveLink')
  n.setAttribute('aria-label',label)
  n.type='text';n.inputMode='url';n.autocomplete='off'
  n.spellcheck=false;n.autocapitalize='none'
  return n
}
function instructions(body,rows){
  const steps=tag('ol','','shareSteps')
  for(const row of rows)steps.append(tag('li',row))
  body.append(steps)
}

export function homePanel(body,pending,claim,loadFile){
  const card=tag('div','','appCard')
  const pic=tag('img')
  pic.src='./app-180.png';pic.alt='';pic.width=62;pic.height=62
  const info=tag('div')
  const detail=tag('div',installed?offline:'Launch straight into landscape play from your Home Screen.','desc')
  if(installed)detail.id='offlineStatus'
  info.append(tag('strong','Emberwake'),detail)
  card.append(pic,info);body.append(card)
  if(installed){
    if(location.protocol==='https:'){
      instructions(body,['On your other device, choose Settings → Export and save the file.','Send the file to this phone, then import it here.'])
      body.append(button('Import file',loadFile,true))
      return
    }
    instructions(body,['On your computer, use Move to mobile and include your save.','Scan the code in Safari, tap Copy for app and paste the link here within five minutes.'])
    const field=input('One-time save link')
    field.placeholder='Paste your save link'
    const bar=tag('div','','actions')
    bar.append(field,button('Check link',()=>claim(field.value),true),button('Import file',loadFile))
    body.append(bar,tag('small','Already playing in Safari? Export your world in Settings and import that file here.'))
    return
  }
  if(pending){
    const field=input('One-time save link')
    field.readOnly=true;field.value=pending
    const bar=tag('div','','actions')
    const copy=button('Copy for app',async()=>{
      field.focus();field.select();field.setSelectionRange(0,field.value.length)
      try{
        if(navigator.clipboard)await navigator.clipboard.writeText(field.value)
        else if(!document.execCommand('copy'))throw Error()
        copy.textContent='Copied'
      }catch{copy.textContent='Select and copy'}
    },true)
    bar.append(field,copy,button('Load here',()=>claim(pending)))
    body.append(bar,tag('small','One use · 5 minutes. To play in the app, copy this link and paste it into Bring a save after opening the new icon.'))
  }
  if(apple){
    instructions(body,['Open this page in Safari and tap Share.','Choose Add to Home Screen. Leave Open as Web App on if shown, then tap Add.','Tap the Emberwake icon to play without the browser toolbar.'])
  }else{
    if(installPrompt)body.append(button('Install Emberwake',async()=>{
      const prompt=installPrompt
      if(prompt){installPrompt=null;await prompt.prompt()}
    },true))
    instructions(body,['Open the browser menu. Choose Install app or Add to Home screen.','Launch Emberwake using the new icon.'])
  }
  if(!isSecureContext)body.append(tag('small','Local Wi-Fi play needs the computer and sharing to stay on.'))
  if(apple&&!pending)body.append(tag('small','Safari saves stay separate. Export in Settings, then use Bring a save in the app.'))
}

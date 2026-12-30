import {logo} from './art/logo.js'
import {icon} from './art/icons.js'

const $=id=>document.getElementById(id)
export function warning(message=''){
  $('warning').textContent=message
  $('warning').hidden=!message
}

export async function request(path,options={}){
  const response=await fetch('/api/'+path,{cache:'no-store',signal:AbortSignal.timeout(12000),...options})
    .catch(()=>{throw new Error('Can’t reach the world server. Check your connection and refresh.')})
  const data=await response.json().catch(()=>null)
  if(!response.ok||!data){
    const error=new Error(data?.error||'The world server is unavailable. Try refreshing in a moment.')
    error.status=response.status
    error.update=data?.update
    throw error
  }
  return data
}

export function paintHeader(){
  logo($('logo'))
  for(const el of document.querySelectorAll('[data-icon]')){
    el.setAttribute('aria-hidden','true')
    el.append(icon(el.dataset.icon))
  }
}

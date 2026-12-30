import {timingSafeEqual} from 'node:crypto'
import {fail} from './auth.js'

const minute=60000
const estimate=5*minute
const heartbeatLimit=90_000

// The running game owns the clock. A release is allowed to proceed only
// after this process has explicitly finished saving and yielded its leases.
export function worldUpdate({key,notify,drain,warning=10*minute}){
  let phase='online',id,shutdownAt=null,readyAt=null,deadline,watchdog,retry,work
  const status=()=>({phase,now:Date.now(),shutdownAt,readyAt})
  const blocked=()=>phase!=='online'&&phase!=='countdown'
  function transition(next){
    phase=next
    notify(status())
  }
  function cancel(){
    clearTimeout(deadline)
    clearTimeout(watchdog)
    shutdownAt=readyAt=id=null
    transition('online')
  }
  function renew(){
    // An interrupted build must not take down a playable world ten minutes later.
    clearTimeout(watchdog)
    watchdog=setTimeout(cancel,heartbeatLimit)
  }
  function save(){
    clearTimeout(watchdog)
    if(phase==='countdown')transition('saving')
    work=Promise.resolve().then(drain).then(()=>{
      transition('maintenance')
    },error=>{
      if(phase!=='delayed'){
        console.error('Update held. Retrying world save.',error.code??error.name)
        transition('delayed')
      }
      retry=setTimeout(save,5000)
    })
  }
  function control(action,headers){
    // This key is provisioned independently of player accounts. Never
    // accept session cookies, browser requests, or a credential in the URL.
    const auth=headers.authorization??''
    if(headers.origin!==undefined||!/^[a-f0-9]{64}$/.test(key)||Buffer.byteLength(auth)!==71||
        !timingSafeEqual(Buffer.from(auth),Buffer.from('Bearer '+key)))fail(403,'Update permission required.')
    const job=headers['x-update-id']
    if(action==='verify'||phase==='maintenance'&&action==='start')return status()
    if(action==='cancel'){
      if(phase!=='countdown')fail(409,'No cancellable countdown.')
      cancel()
      return status()
    }
    if(typeof job!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(job))fail(400,'Invalid release ID.')
    if(action==='start'&&phase==='online'){
      id=job
      shutdownAt=Date.now()+warning
      readyAt=shutdownAt+estimate
      deadline=setTimeout(save,warning)
      transition('countdown')
    }
    if(id!==job)fail(409,'This release does not own a scheduled update.')
    if(phase==='countdown')renew()
    return status()
  }
  return {status,blocked,control,async stop(){
    clearTimeout(deadline)
    clearTimeout(watchdog)
    await work
    clearTimeout(retry)
  }}
}

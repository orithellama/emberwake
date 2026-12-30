// Executed by Fly on the staged image, before replacing the live server.
// Only the current owner can confirm that its last database writes completed.
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

export async function release({origin,key,action='start',request=fetch,wait=sleep}){
  const url=new URL(origin)
  if(url.origin!==origin||url.protocol!=='https:'&&url.hostname!=='127.0.0.1')throw Error('Invalid release origin.')
  if(!/^[a-f0-9]{64}$/.test(key))throw Error('Configure the dedicated EMBER_UPDATE_KEY first.')
  if(!['start','cancel','verify'].includes(action))throw Error('Expected start, cancel or verify.')
  const id=randomUUID(),end=Date.now()+14*60_000
  let previous
  do{
    const response=await request(origin+'/api/update/'+action,{
      method:'POST',headers:{authorization:'Bearer '+key,'x-update-id':id},
      redirect:'error',signal:AbortSignal.timeout(10000)
    }).catch(()=>null)
    if(response&&response.status<500){
      if(!response.ok)throw Error('Update refused ('+response.status+'). Check the running server before retrying.')
      const {phase,now,shutdownAt}=await response.json()
      const state=phase==='countdown'?Math.ceil((shutdownAt-now)/60000)+' min to logout':phase
      if(previous!==state)console.log('World update ·',state)
      previous=state
      if(action==='verify'||action==='cancel'||phase==='maintenance')return
      if(!['countdown','saving','delayed'].includes(phase))throw Error('Unconfirmed release. Stopping deployment.')
      action='check'
    }
    await wait(5000)
  }while(Date.now()<end)
  throw Error('No save confirmation. Deployment stopped.')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {EMBER_ORIGIN:origin,EMBER_UPDATE_KEY:key,FLY_APP_NAME:app}=process.env
  if(app==='emberwake-world1'&&origin!=='https://emberwake.world')throw Error('Unexpected Fly deployment origin.')
  await release({origin,key,action:process.argv[2]})
}

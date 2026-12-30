// Two isolated browsers, the built lobby and real pairing/session state.
// The local host inherits no credentials. Keep Secure cookies in test memory.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {browserSessions} from '../online/sessions.js'
import {devicePairs} from '../online/device-pair.js'

const port='4395',origin='http://127.0.0.1:'+port,errors=[]
const host=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
const sessions=browserSessions({
  async confirm(id){return {id,access:id,until:Date.now()+3600000}},
  async verify(access){return access}
})
const store={async lobbyPilot(){return {name:'Pilot'}}}
const pair=devicePairs({sessions,store})
let browser

async function device(owner){
  const page=await browser.newPage({serviceWorkers:'block',...(!owner&&{
    viewport:{width:390,height:844},isMobile:true,hasTouch:true
  })})
  page.setDefaultTimeout(15000)
  page.on('pageerror',err=>errors.push(err.message))
  const client={headers:{},setHeader(name,value){this.headers.cookie=value.split(';')[0]}}
  if(owner)await sessions.login(client,client,'pilot')
  const actions=[]
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url())
    if(url.origin!==origin)return route.abort()
    if(!url.pathname.startsWith('/api/'))return route.continue()
    try{
      let json
      switch(url.pathname){
        case '/api/worlds':
          json={auth:{mode:'supabase'},worlds:[{id:1,online:0,capacity:100,available:true}],seed:413}
          break
        case '/api/friends/online':
          await sessions.user(client)
          json={friends:[]}
          break
        case '/api/auth/session':
          json=await sessions.signedIn(client)?
            {authenticated:true,...await store.lobbyPilot(await sessions.user(client)),paired:await sessions.paired(client)}:
            {authenticated:false}
          break
        case '/api/auth/pair':{
          assert.equal(request.method(),'POST')
          const data=request.postDataJSON()
          actions.push(data.action)
          json=await pair(client,client,data)
          break
        }
        default:return route.continue()
      }
      return route.fulfill({json})
    }catch(error){
      if(!error.status)errors.push(error.message)
      return route.fulfill({status:error.status||500,json:{error:error.message}})
    }
  })
  return {page,client,actions}
}

// Only pixels cross the device boundary. Disable the native detector so the
// lazy jsQR import, actual video frames and production decoding path all run.
async function camera(page,png){
  await page.addInitScript(png=>{
    Object.defineProperty(window,'BarcodeDetector',{value:undefined})
    Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(){
      const image=new Image()
      image.src=png
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=512
      const ctx=canvas.getContext('2d')
      ctx.imageSmoothingEnabled=false
      const stream=canvas.captureStream(10)
      const [track]=stream.getVideoTracks()
      window.cameraTrack=track
      const timer=setInterval(()=>{
        if(track.readyState==='ended')return clearInterval(timer)
        ctx.fillStyle='white'
        ctx.fillRect(0,0,512,512)
        ctx.drawImage(image,32,32,448,448)
      },100)
      return stream
    }}})
  },png)
}

async function checkPair(link){
  const owner=await device(true),guest=await device(false)
  const desktop=owner.page,phone=guest.page
  await desktop.goto(origin+'/worlds')
  const started=desktop.waitForResponse(r=>r.url()===origin+'/api/auth/pair'&&r.request().postDataJSON().action==='start')
  await desktop.click('#pairDevice')
  const response=await started
  const qr=desktop.locator('#pairPanel canvas#pairQr')
  await qr.waitFor()
  await desktop.waitForFunction(()=>{
    const canvas=document.getElementById('pairQr')
    return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(channel=>channel)
  })
  if(process.env.PAIR_SHOTS)await desktop.screenshot({path:process.env.PAIR_SHOTS+'/qr.png'})
  if(link){
    const {ticket}=await response.json()
    await phone.goto(origin+'/worlds#pair='+ticket)
    await phone.locator('#pairAccept').waitFor()
    assert.equal(phone.url(),origin+'/worlds')
    assert.ok(!guest.actions.includes('claim'),'Opening the link must not consume the ticket')
    await phone.tap('#pairAccept')
  }else{
    await camera(phone,await qr.evaluate(canvas=>canvas.toDataURL()))
    await phone.goto(origin+'/worlds')
    if(process.env.PAIR_SHOTS)await phone.screenshot({path:process.env.PAIR_SHOTS+'/scan.png'})
    await phone.tap('#scanDevice')
  }
  const code=phone.locator('#pairCode').filter({hasText:/^\d{4}$/})
  await code.waitFor()
  if(!link)assert.equal(await phone.evaluate(()=>window.cameraTrack.readyState),'ended')
  assert.equal(await sessions.signedIn(guest.client),false)
  assert.equal(await phone.locator('#pairFinish:enabled').isVisible(),false)
  if(process.env.PAIR_SHOTS)await phone.screenshot({path:process.env.PAIR_SHOTS+'/code.png'})
  await desktop.fill('#pairPin',await code.textContent())
  if(process.env.PAIR_SHOTS)await desktop.screenshot({path:process.env.PAIR_SHOTS+'/approval.png'})
  await desktop.click('#pairApprove')
  await phone.tap('#pairFinish:enabled')
  await phone.locator('#directory').waitFor()
  assert.equal(await phone.locator('#pilotName').textContent(),'Pilot')
  assert.equal(await phone.locator('#pairDevice').isVisible(),false)
  assert.equal(await sessions.paired(guest.client),true)
  assert.equal(await sessions.user(guest.client),await sessions.user(owner.client))
  assert.deepEqual(guest.actions.filter(a=>a!=='watch'),['claim','finish'])
  await phone.close()
  await desktop.close()
}

try{
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Host did not start')),15000)
    host.stdout.on('data',data=>{if(data.toString().includes(origin)){clearTimeout(timer);resolve()}})
    host.once('exit',code=>{clearTimeout(timer);reject(Error('Host exited '+code))})
  })
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined})
  await checkPair(false)
  await checkPair(true)
  assert.deepEqual(errors,[])
  console.log('QR pairing passed with the in-page camera and phone Camera link.')
}finally{
  await browser?.close()
  sessions.close()
  if(host.exitCode===null&&host.signalCode===null){
    const ended=once(host,'exit')
    host.kill()
    await ended
  }
}

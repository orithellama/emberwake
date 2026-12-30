// The countdown, world shutdown and closed login gate run on a real local
// server. Simulate only the outage and replacement server's ready responses.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {chromium} from 'playwright'

const port='4493',origin='http://127.0.0.1:'+port,key='a'.repeat(64)
const host=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{
  silent:true,env:{PORT:port,EMBER_UPDATE_KEY:key,EMBER_LOCAL_WARNING_MS:'8000'}
})
host.stderr.pipe(process.stderr)
let browser
const errors=[]
async function open(options){
  const page=await browser.newPage(options)
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
  })
  return page
}
async function onScreen(page,selector){
  const box=await page.locator(selector).boundingBox()
  const {width,height}=page.viewportSize()
  assert.ok(box&&box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,selector+' fits the viewport')
}
async function locked(page){
  const gate=page.locator('#updateGate[data-phase="maintenance"]')
  await gate.waitFor()
  await onScreen(page,'#updateGate')
  assert.match(await gate.locator('#updateEstimate').innerText(),/Estimated wait.*[45]:\d\d/)
  await page.keyboard.press('Escape')
  assert.ok(await gate.evaluate(el=>el.matches(':modal')),'Escape cannot bypass the update')
}

try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  const game=await open({viewport:{width:1190,height:750}})
  const worlds=await (await fetch(origin+'/api/worlds')).json()
  await game.goto(origin+'/worlds')
  await game.locator('#name').fill('Wren')
  await game.locator('#createPilot').click()
  const connection=game.waitForEvent('websocket')
  await game.locator('#w1').click()
  const socket=await connection
  await game.waitForURL(origin+'/?world=1')
  await game.locator('#loading').waitFor({state:'hidden'})
  await game.locator('#landing').waitFor({state:'hidden'})
  assert.equal(await game.locator('#updateCountdown').isVisible(),false)

  const response=await fetch(origin+'/api/update/start',{
    method:'POST',headers:{Authorization:'Bearer '+key,'X-Update-Id':randomUUID()}
  })
  assert.ok(response.ok,'Schedule a local update')
  const timer=game.locator('#hud #updateCountdown [role=timer]')
  await timer.waitFor()
  await onScreen(game,'#updateCountdown')
  const initial=await timer.innerText()
  assert.match(initial,/^0:0[1-8]$/)
  await game.waitForFunction(first=>document.querySelector('#updateCountdown [role=timer]')?.innerText<first,initial)
  assert.equal(socket.isClosed(),false,'The warning allows continued play')
  await locked(game)
  assert.equal(await timer.count(),0)
  if(!socket.isClosed())await socket.waitForEvent('close')
  assert.equal(game.url(),origin+'/?world=1','Stay on the loaded page while the host restarts')

  const login=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  await login.goto(origin+'/worlds')
  await locked(login)
  const menu=await open({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  await menu.goto(origin)
  await menu.locator('#titlePlay:disabled').waitFor()
  assert.match(await menu.locator('#playLabel').innerText(),/Updating.*\d:\d\d/)

  // Both the original player and a fresh visitor should recover automatically.
  // A transient failed status poll must leave the maintenance dialog in place.
  const failed=login.waitForResponse(r=>r.url()===origin+'/api/update'&&r.status()===503)
  await login.route('**/api/update',route=>route.fulfill({status:503}),{times:1})
  await failed
  await locked(login)
  await game.route('**/api/pilot',route=>route.fulfill({json:{name:'Wren'}}))
  await game.route('**/api/friends/online',route=>route.fulfill({json:{friends:[]}}))
  for(const page of [game,login,menu]){
    await page.route('**/api/worlds',route=>route.fulfill({json:worlds}))
    await page.route('**/api/update',route=>route.fulfill({json:{phase:'online',now:Date.now(),shutdownAt:null,readyAt:null}}))
  }
  await game.waitForURL(origin+'/worlds')
  await game.locator('#w1:enabled').waitFor()
  assert.equal(await game.locator('#pilotName').innerText(),'Wren')
  assert.equal(await game.locator('#warning').isVisible(),false)
  await login.locator('#updateGate').waitFor({state:'hidden'})
  await login.locator('#name').fill('Finch')
  await menu.locator('#titlePlay:enabled').waitFor()
  assert.deepEqual(errors,[])
  console.log('Scheduled update warning, game logout, login gate and recovery passed on desktop and touch.')
}finally{
  await browser?.close()
  if(host.exitCode===null&&host.signalCode===null){
    const ended=once(host,'exit')
    host.kill()
    await ended
  }
}

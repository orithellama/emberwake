// Two independent campaigns exercise real server replay and restored pins.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fork} from 'node:child_process'
import {once} from 'node:events'

const origin='http://127.0.0.1:4397'
const server=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:'4397'}})
server.stderr.pipe(process.stderr)
let browser
const errors=[]
async function openPilot(name,touch){
  const page=await browser.newPage(touch?{viewport:{width:568,height:320},isMobile:true,hasTouch:true}:{viewport:{width:1250,height:760}})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(7500)
  await page.route('**/main.js',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.campaignState=()=>game.s'})
  })
  await page.addInitScript(name=>{
    sessionStorage.setItem('emberwake:online:token',name)
    sessionStorage.setItem('emberwake:online:name',name)
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
  },name)
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const {error}=JSON.parse(payload)
    if(error)errors.push(error)
  }))
  const join=async()=>{
    await page.goto(origin+'/?world=1')
    await page.locator('#landing').waitFor({state:'hidden'})
  }
  await join()
  const click=b=>touch?b.tap():b.click()
  const menu=()=>click(page.locator('#minimap'))
  const act=(label,scope=page)=>click(scope.getByRole('button',{name:label,exact:true}))
  const state=()=>page.evaluate(()=>campaignState())
  const city=name=>page.locator('.cityRow').filter({hasText:name})
  const stops=()=>page.locator('.cityRow[data-group=public] strong').evaluateAll(nodes=>nodes.map(n=>n.textContent.replace(' · Here','')))
  const layout=async()=>{
    const overflow=await page.evaluate(()=>[...document.querySelectorAll('#panel,.atlasTabs,.atlasPlaces,.waystoneRoute,.cityRow,.routeTickets')]
      .filter(el=>!el.clientHeight||el.scrollWidth>el.clientWidth+1).map(el=>el.className))
    assert.deepEqual(overflow,[])
  }
  return {page,join,menu,act,state,city,stops,layout}
}
try{
  await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  const [a,b]=await Promise.all([openPilot('Juno',false),openPilot('Esme',true)])
  await a.menu();await a.act('Teleports')
  await b.menu();await b.act('Places');await b.act('Cities')
  const publicStops=await a.stops()
  assert.ok(publicStops.includes('Petalport')&&publicStops.includes('Qasra'))
  assert.deepEqual(await b.stops(),publicStops)
  await a.layout();await b.layout()
  await a.page.screenshot({path:'test-results/settlements-desktop.png'})
  const search=a.page.getByLabel('Find a place or world',{exact:true})
  await search.fill('lit waystone')
  assert.deepEqual(await a.stops(),['Bloomreach'])
  await search.fill('waystone')
  assert.ok((await a.stops()).includes('Petalport'))
  await search.fill('')
  assert.match(await a.city('Qasra').innerText(),/Routes only/)
  assert.match(await b.city('Petalport').innerText(),/Unlit waystone/)
  const before=await a.state()
  await a.act('Pin',a.city('Petalport'))
  const pinned=await a.state()
  assert.equal(pinned.pin.title,'Petalport')
  assert.deepEqual(before.seen,pinned.seen)
  assert.deepEqual(before.waystones,pinned.waystones)
  assert.equal(before.xp,pinned.xp)
  await a.act('Tickets',a.city('Qasra'))
  await a.city('Qasra').locator('[data-mode="caravan"]').click()
  await a.page.locator('#modal').waitFor({state:'hidden'})
  const arrived=await a.state()
  assert.deepEqual([arrived.i,arrived.j],[1,12])
  assert.ok(arrived.bag.coin<before.bag.coin)
  assert.equal(arrived.teleportReadyAt,0)
  await b.act('Teleports')
  await b.act('Tickets',b.city('Rosegate'))
  await b.layout()
  await b.page.screenshot({path:'test-results/settlements-phone.png'})
  assert.equal((await b.state()).pin??null,null)
  await a.menu();await a.act('Teleports')
  assert.deepEqual(await a.stops(),publicStops)
  await a.act('Teleport',a.page.locator('.cityRow').filter({hasText:'Harbor'}).first())
  await a.page.locator('#modal').waitFor({state:'hidden'})
  const returned=await a.state()
  assert.deepEqual([returned.i,returned.j],[0,0])
  assert.ok(returned.teleportReadyAt>Date.now())
  await a.page.keyboard.press('p')
  await a.act('Leave world')
  await a.page.waitForURL(origin+'/worlds')
  await a.join()
  const restored=await a.state()
  assert.deepEqual(restored.pin,pinned.pin)
  assert.ok(restored.seen['0:1:12:'])
  assert.equal(restored.bag.coin,arrived.bag.coin)
  assert.ok(restored.teleportReadyAt>Date.now())
  assert.deepEqual(errors,[])
  console.log('Shared destinations, independent discovery, tickets, pins, teleport and hosted reconnect passed.')
}finally{
  await browser?.close()
  if(server.exitCode===null&&server.signalCode===null){
    const exited=once(server,'exit')
    server.kill()
    await exited
  }
}

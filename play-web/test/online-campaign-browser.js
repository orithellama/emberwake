// Exercise real browser controls and independently check the world server's
// replay after gameplay, inventory actions, combat and a path to a resource.
import {chromium} from 'playwright'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const port=4472,origin='http://127.0.0.1:'+port
const server=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:String(port)}})
server.stderr.pipe(process.stderr)
let browser
try{
  await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM})
  const touch=process.argv.includes('--touch')
  const page=await browser.newPage(touch?{viewport:{width:874,height:402},hasTouch:true,isMobile:true}:{viewport:{width:1366,height:768}})
  page.setDefaultTimeout(7500)
  const errors=[],checks=[],requests=new Map()
  page.on('pageerror',e=>errors.push(e.message))
  page.on('websocket',ws=>{
    ws.on('framesent',({payload})=>{
      const data=JSON.parse(payload)
      requests.set(data.requestId,data)
    })
    ws.on('framereceived',({payload})=>{
      const data=JSON.parse(payload)
      if(data.error)errors.push(data.error)
      const req=requests.get(data.requestId)
      if(req?.check!==undefined)checks.push([req.check,data.result?.check])
    })
  })
  await page.addInitScript(()=>{
    const Original=window.WebSocket
    window.WebSocket=class extends Original{
      constructor(...args){super(...args);window.testWorldSocket=this}
    }
    sessionStorage.setItem('emberwake:online:token','Tide')
    sessionStorage.setItem('emberwake:online:name','Tide')
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
  })
  await page.route('**/main.js',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+'\nwindow.currentState=()=>game.s;window.tree=()=>{const t=game.zone.objects.find(o=>o.kind==="tree"&&o.x===152);const b=scene.getBoundingClientRect();return [b.x+(view.ox+t.x)*b.width/view.w,b.y+(view.oy+t.y-15)*b.height/view.h]}\n'})
  })
  await page.goto(origin+'/?world=1')
  await page.locator('#landing').waitFor({state:'hidden'})
  await page.waitForTimeout(600)
  const press=k=>page.keyboard.press(k)
  const game=()=>page.evaluate(()=>currentState())
  const old=await game()
  if(touch){
    const cdp=await page.context().newCDPSession(page)
    const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    async function finger(selector,id,dx=0){
      const b=await page.locator(selector).boundingBox()
      return {id,x:b.x+b.width/2+dx,y:b.y+b.height/2}
    }
    const thumb=await finger('#joystick',1,32)
    await send('touchStart',thumb)
    await page.waitForFunction(x=>currentState().x>x,old.x)
    for(const selector of ['#hotbar [data-action="pick"]','#hotbar [data-action="weapon"]','#switch']){
      const tap=await finger(selector,2)
      await send('touchStart',thumb,tap)
      await send('touchEnd',tap)
      if(selector!=='#switch')assert.ok(await page.locator(selector).evaluate(el=>el.classList.contains('active')))
    }
    await send('touchEnd',thumb)
  }else{
    await page.keyboard.down('d')
    await page.waitForTimeout(320)
    await page.keyboard.up('d')
    await page.locator('#switch').click()
  }
  assert.equal((await game()).style,'gun')
  await press('Space')
  for(const key of ['b','c','g','j','k','y','m','l','u','Escape']){
    await press(key)
    await page.locator('#modal').waitFor({state:'visible'})
    await press('Escape')
    await page.locator('#modal').waitFor({state:'hidden'})
  }
  await press('q')
  await page.locator('#avatar').click()
  await page.getByRole('button',{name:'Style',exact:true}).click()
  await page.locator('.dyeSwatches').first().getByRole('button').nth(3).click()
  await page.locator('#panel .close').click()
  assert.equal((await game()).hero.mask,3)
  await page.waitForTimeout(400)
  const coords=await page.evaluate(()=>tree())
  await page.mouse.click(...coords)
  await page.waitForTimeout(4900)
  const s=await game()
  assert.equal(s.style,'staff')
  assert.ok(s.steps>old.steps)
  assert.ok(s.xp>old.xp,'cutting a tree should earn verified XP')
  await press('p')
  await page.getByRole('button',{name:'Leave world',exact:true}).click()
  await page.waitForURL('**/worlds.html')
  await page.goto(origin+'/?world=1')
  await page.locator('#landing').waitFor({state:'hidden'})
  const saved=await game()
  assert.equal(saved.hero.mask,3)
  assert.equal(saved.style,s.style)
  assert.equal(saved.xp,s.xp)
  assert.deepEqual(saved.bag,s.bag)
  const oldPage=await page.evaluate(()=>{
    window.beforeReconnect=performance.now()
    const ws=window.testWorldSocket
    ws.onclose({code:1006})
    return window.beforeReconnect
  })
  await page.locator('#loading').waitFor({state:'visible'})
  await page.locator('#loading').waitFor({state:'hidden'})
  assert.equal(await page.evaluate(()=>window.beforeReconnect),oldPage)
  assert.equal((await game()).xp,s.xp)
  assert.ok(checks.length>=2)
  assert.equal(checks.filter(([a,b])=>a!==b).length,0,JSON.stringify(checks))
  assert.deepEqual(errors,[])
  const ranks=await (await page.request.get(origin+'/api/highscores')).json()
  assert.equal(ranks.rows[0].xp,s.xp)
  console.log('Verified movement, combat, menus, appearance, harvest, rejoin and online XP.',checks.length,'matching state checks.')
}finally{
  await browser?.close()
  server.kill()
}

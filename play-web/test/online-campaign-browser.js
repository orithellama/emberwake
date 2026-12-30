// Exercise real browser controls and independently check the world server's
// replay after gameplay, inventory actions, combat and a path to a resource.
import {chromium} from 'playwright'
import {foundingIssue} from '../public/settlement-space.js'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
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
  const observer=await browser.newPage()
  const errors=[],checks=[],observerChecks=[]
  async function enter(client,name,results){
    client.setDefaultTimeout(7500)
    client.on('pageerror',e=>errors.push(name+' · '+e.message))
    client.on('websocket',ws=>{
      const requests=new Map()
      ws.on('framesent',({payload})=>{
        const data=JSON.parse(payload)
        if(data.check!==undefined)requests.set(data.requestId,data.check)
      })
      ws.on('framereceived',({payload})=>{
        const data=JSON.parse(payload)
        if(data.error)errors.push(name+' · '+data.error)
        if(requests.has(data.requestId)){
          results.push([requests.get(data.requestId),data.result?.check])
          requests.delete(data.requestId)
        }
      })
    })
    await client.addInitScript(name=>{
      const Original=window.WebSocket
      window.WebSocket=class extends Original{
        constructor(...args){super(...args);window.testWorldSocket=this}
      }
      sessionStorage.setItem('emberwake:online:token',name)
      sessionStorage.setItem('emberwake:online:name',name)
      localStorage.setItem('ember:muted','true')
      localStorage.setItem('ember:quality','1')
    },name)
    await client.route('**/main.js',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,body:await response.text()+`
        window.currentState=()=>game.s
        window.kindAt=id=>game.zone.objects.find(o=>o.id===id)?.kind
        window.tree=()=>{
          const t=game.zone.objects.find(o=>o.kind==="tree"&&o.x===152)
          const b=scene.getBoundingClientRect()
          return {id:t.id,x:b.x+(view.ox+t.x)*b.width/view.w,y:b.y+(view.oy+t.y-15)*b.height/view.h}
        }
      `})
    })
    await client.goto(origin+'/?world=1')
    await client.locator('#landing').waitFor({state:'hidden'})
  }
  await Promise.all([enter(page,'Tide',checks),enter(observer,'Pine',observerChecks)])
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
  const {id,x,y}=await page.evaluate(()=>tree())
  assert.equal(await observer.evaluate(id=>kindAt(id),id),'tree')
  const before=await observer.evaluate(()=>currentState().bag)
  await page.mouse.click(x,y)
  await Promise.all([page,observer].map(client=>client.waitForFunction(id=>kindAt(id)==='stump',id)))
  // Wait for a verified replay on each connection after the shared change.
  // Entering the activity menu pauses campaign input batches.
  const required=Math.max(2,checks.length+1),watched=observerChecks.length
  const deadline=Date.now()+7500
  while((checks.length<required||observerChecks.length===watched)&&Date.now()<deadline)await wait(50)
  assert.ok(checks.length>=required&&observerChecks.length>watched)
  assert.deepEqual(await observer.evaluate(()=>currentState().bag),before)
  const s=await game()
  assert.equal(s.style,'staff')
  assert.ok(s.steps>old.steps)
  assert.ok(s.xp>old.xp,'cutting a tree should earn verified XP')
  const click=name=>{
    const button=page.getByRole('button',{name,exact:true})
    return touch?button.tap():button.click()
  }
  await press('m')
  await click('Teleports')
  await click('Trade & raids')
  await click('Trade')
  const item=page.getByLabel('Backpack item',{exact:true})
  await item.waitFor()
  const key=(await item.inputValue()).slice(5)
  assert.equal(s.bag[key],1)
  await click('To exchange')
  await page.waitForFunction(key=>currentState().bag[key]===0,key)
  await page.getByText('Spare in pack 0 · At exchange 1').waitFor()
  await click('To pack')
  await page.waitForFunction(key=>currentState().bag[key]===1,key)
  await click('Close activity menu')
  await click('‹ Teleports')
  await click('Close')
  await press('u')
  assert.ok(await page.getByRole('button',{name:'Buy deed',exact:true}).isDisabled())
  await click('Pin land')
  await page.locator('#modal').waitFor({state:'hidden'})
  const marker=(await game()).pin
  assert.equal(marker.r,s.r)
  assert.equal(foundingIssue({...s,...marker},0,0),'')
  await press('p')
  await page.getByRole('button',{name:'Leave world',exact:true}).click()
  await page.waitForURL('**/worlds.html')
  await page.goto(origin+'/?world=1')
  await page.locator('#landing').waitFor({state:'hidden'})
  const saved=await game()
  assert.deepEqual(saved.pin,marker,'the world server must retain the same wilderness marker')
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
  for(const pair of [...checks,...observerChecks])assert.equal(pair[0],pair[1])
  assert.deepEqual(errors,[])
  const ranks=await (await page.request.get(origin+'/api/highscores')).json()
  assert.equal(ranks.rows[0].xp,s.xp)
  console.log('Verified movement, combat, menus, appearance, shared harvest, Quay transfers, Pin land, rejoin and online XP.',checks.length+observerChecks.length,'matching state checks.')
}finally{
  await browser?.close()
  server.kill()
}

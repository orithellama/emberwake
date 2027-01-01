// Exercise real browser controls and independently check the world server's
// replay after gameplay, inventory actions, combat and a path to a resource.
import {chromium,webkit} from 'playwright'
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
  browser=process.argv.includes('--webkit')?await webkit.launch({executablePath:process.env.WEBKIT}):
    await chromium.launch({executablePath:process.env.CHROMIUM})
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
        window.swingTime=()=>game.swing?.start
        window.kindAt=id=>view.list.find(item=>item.o.id===id)?.o.kind
        window.walkWest=()=>pointTo(game,{x:251,y:-42},null,game.at(-1,0))
        window.tree=()=>{
          // The eastern Copperbeech now needs level 10. Use starting Heartwood.
          const t=game.zone.objects.find(o=>o.kind==="tree"&&o.x===-217&&!o.gone)
          const b=scene.getBoundingClientRect()
          // Aim at the canopy, above the joystick's accidental-touch guard.
          return {id:t.id,x:b.x+(view.ox+t.x)*b.width/view.w,y:b.y+(view.oy+t.y-39)*b.height/view.h}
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
  const places=async()=>{
    await press('m')
    await page.getByRole('button',{name:'Places',exact:true}).click()
  }
  await places()
  const name=page.getByLabel('Point name',{exact:true})
  await name.fill('Dock')
  await name.press('Enter')
  assert.equal((await game()).waypoints[0].name,'Dock')
  await page.locator('#panel .close').click()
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
    // A press at rest cancels tap-to-walk without ever sending a nonzero
    // movement step. Both simulations must discard the destination.
    const tree=await page.evaluate(()=>window.tree())
    const from=(await game()).steps
    await page.touchscreen.tap(tree.x,tree.y)
    await page.waitForFunction(from=>currentState().steps>from,from)
    const center=await finger('#joystick',1)
    await page.touchscreen.tap(center.x,center.y)
    const stopped=(await game()).steps
    const before=checks.length
    for(let i=0;checks.length===before&&i<45;i++)await page.waitForTimeout(100)
    assert.ok(checks.length>before)
    assert.equal(checks.at(-1)[0],checks.at(-1)[1],'Server kept following the cancelled route')
    assert.equal((await game()).steps,stopped)
  }else{
    assert.equal(await page.evaluate(()=>document.activeElement.id),'scene')
    await page.keyboard.down('d')
    await page.waitForFunction(x=>currentState().x>x,old.x)
    await page.keyboard.up('d')
    // Non-Latin layout on the same physical keys. Both prediction and
    // the authoritative replay need identical down and up commands.
    const key=(type,code,key)=>page.evaluate(({type,code,key})=>{
      document.activeElement.dispatchEvent(new KeyboardEvent(type,{key,code,bubbles:true,cancelable:true}))
    },{type,code,key})
    const x=(await game()).x
    await key('keydown','KeyD','ก')
    await page.waitForFunction(x=>currentState().x>x+4,x)
    await key('keyup','KeyD','Unidentified')
    const released=(await game()).x
    await page.waitForTimeout(130)
    assert.equal((await game()).x,released)
    await key('keydown','KeyB','ิ')
    await key('keyup','KeyB','ิ')
    await page.locator('#modal').waitFor({state:'visible'})
    await press('Escape')
    await page.locator('#modal').waitFor({state:'hidden'})
    assert.equal(await page.evaluate(()=>document.activeElement.id),'scene')
    // A focused HUD control must receive the native keyboard click.
    await page.locator('#minimap').focus()
    await press('Space')
    await page.locator('#modal').waitFor({state:'visible'})
    await press('Escape')
    await page.locator('#switch').click()
  }
  assert.equal((await game()).style,'gun')
  assert.ok(Math.abs((await game()).x-old.x)>=2)
  await places()
  const travel=page.locator('.placeRow').getByRole('button',{name:'Teleport',exact:true})
  if(touch)await travel.tap()
  else await travel.click()
  await page.locator('#modal').waitFor({state:'hidden'})
  const arrival=await game()
  assert.equal(arrival.x,old.x)
  assert.ok(arrival.teleportReadyAt>Date.now())
  // Allow two complete server fingerprint windows before moving again.
  const next=checks.length+2
  for(let i=0;checks.length<next&&i<70;i++)await page.waitForTimeout(100)
  assert.ok(checks.length>=next)
  assert.equal((await game()).x,arrival.x,'position rolled back after teleport')
  assert.equal((await game()).y,arrival.y)
  const beforeAttack=await page.evaluate(()=>swingTime())
  await press('Space')
  await page.waitForFunction(last=>swingTime()!=null&&swingTime()!==last,beforeAttack)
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
  // Watch the same spawn from across the western border. Only the public
  // surface should change for the observer, never their inventory.
  assert.ok(await observer.evaluate(()=>walkWest()))
  await observer.waitForFunction(()=>currentState().i===-1)
  assert.equal(await observer.evaluate(id=>kindAt(id),id),'tree')
  const before=await observer.evaluate(()=>currentState().bag)
  await page.mouse.click(x,y)
  await Promise.all([page,observer].map(client=>client.waitForFunction(id=>kindAt(id)==='stump',id)))
  assert.equal(await observer.evaluate(()=>currentState().i),-1)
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
  await page.evaluate(()=>{
    const loading=new MutationObserver(()=>{
      const stats=document.querySelector('.frontier .frontStats')
      if(!stats)return
      const buttons=[...stats.parentElement.querySelectorAll('.frontBar button')]
      window.quayLoading={
        tradeDisabled:buttons.find(b=>b.textContent==='Trade')?.disabled,
        backDisabled:buttons.find(b=>b.textContent==='‹ Teleports')?.disabled
      }
      loading.disconnect()
    })
    loading.observe(document.body,{childList:true,subtree:true})
  })
  await click('Trade & raids')
  await click('Trade')
  assert.deepEqual(await page.evaluate(()=>window.quayLoading),{tradeDisabled:true,backDisabled:false})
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
  await page.waitForURL('**/worlds')
  await page.goto(origin+'/?world=1')
  await page.locator('#landing').waitFor({state:'hidden'})
  const saved=await game()
  assert.equal(await page.evaluate(id=>kindAt(id),id),'stump')
  assert.equal(saved.waypoints[0].name,'Dock')
  assert.ok(saved.teleportReadyAt>Date.now())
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
  // Try a fresh pilot before monsters approach the landing pad. Use an actual map click rather
  // than a named destination to exercise zoom-dependent atlas selection.
  const scout=await browser.newPage({viewport:{width:1170,height:732}}),mapChecks=[]
  await enter(scout,'Gale',mapChecks)
  await scout.bringToFront()
  await scout.keyboard.press('m')
  await scout.getByRole('button',{name:'Center on player'}).click()
  await scout.getByRole('button',{name:'Zoom in',exact:true}).click()
  const canvas=scout.locator('.atlasCanvas')
  const rect=await canvas.boundingBox()
  await canvas.click({position:{x:Math.round(rect.width/2)+12,y:Math.round(rect.height/2)-14}})
  await scout.locator('.atlasFooter').getByRole('button',{name:'Teleport',exact:true}).click()
  await scout.locator('#modal').waitFor({state:'hidden'})
  const landed=await scout.evaluate(()=>currentState())
  assert.ok(landed.teleportReadyAt>Date.now())
  const verified=mapChecks.length+2
  for(let i=0;mapChecks.length<verified&&i<70;i++)await page.waitForTimeout(100)
  assert.ok(mapChecks.length>=verified)
  const after=await scout.evaluate(()=>currentState())
  assert.deepEqual([after.x,after.y],[landed.x,landed.y])
  for(const pair of [...checks,...observerChecks,...mapChecks])assert.equal(pair[0],pair[1])
  assert.deepEqual(errors,[])
  const ranks=await (await page.request.get(origin+'/api/highscores')).json()
  // Pine earns exploration XP by crossing the boundary and may rank first.
  assert.equal(ranks.rows.find(row=>row.name==='Tide')?.xp,s.xp)
  console.log('Verified movement, combat, menus, appearance, shared harvest, Quay transfers, Pin land, rejoin and online XP.',checks.length+observerChecks.length,'matching state checks.')
}finally{
  await browser?.close()
  server.kill()
}

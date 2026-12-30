// Real loopback HTTP and WebSocket connections against the in-memory demo.
// Discard inherited credentials so this test can never write a live account.
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {checkPublicFrame,checkTitleFooter} from './public-frame.js'
import {newGame} from '../public/game.js'

const port='4362',origin='http://127.0.0.1:'+port
const errors=[]
const localSave=JSON.stringify(newGame(923))
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const host=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
async function ready(){
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Host did not start')),15000)
    host.stdout.on('data',data=>{if(data.toString().includes(origin)){clearTimeout(timer);resolve()}})
    host.once('exit',code=>{clearTimeout(timer);reject(Error('Host exited '+code))})
  })
}

// Simulate the email callback and a future second world without connecting
// to Supabase or changing the real one-world directory.
async function checkReturningPilot(browser){
  const page=await browser.newPage({viewport:{width:390,height:844}})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  const worlds=[1,2,3].map(id=>({id,online:id===1?100:0,capacity:100,available:id!==3}))
  await page.route('**/api/worlds',route=>route.fulfill({json:{auth:{mode:'supabase'},worlds,seed:413}}))
  let signedIn=false,pilot={name:null}
  const hash='a'.repeat(64),email='finch@example.org'
  await page.route('**/api/auth/session',route=>route.fulfill({json:signedIn?{authenticated:true,...pilot}:{authenticated:false}}))
  await page.route('**/api/pilot',route=>{
    assert.ok(signedIn&&!pilot.name)
    assert.equal(route.request().method(),'POST')
    const body=route.request().postDataJSON()
    if(body.name==='Robin')return route.fulfill({status:409,json:{error:'That pilot name is taken.'}})
    assert.deepEqual(body,{name:'Finch',hero:{eyes:4,mask:2,dye:3}})
    pilot=body
    return route.fulfill({json:pilot})
  })
  const friends=[{name:'Robin',world:1},{name:'Brave',world:2},{name:'Dove',world:3}]
  await page.route('**/api/friends/online',route=>{
    assert.ok(signedIn&&pilot.name)
    return route.fulfill({json:{friends}})
  })
  await page.route('**/api/auth/otp',route=>{
    assert.deepEqual(route.request().postDataJSON(),{email})
    return route.fulfill({json:{ok:true}})
  })
  await page.route('**/api/auth/logout',route=>{
    signedIn=false
    return route.fulfill({json:{ok:true}})
  })
  await page.route('**/api/auth/verify',route=>{
    const data=route.request().postDataJSON()
    if(data.code==='00000000')return route.fulfill({status:401,json:{error:'Invalid code'}})
    if(data.hash)assert.deepEqual(data,{hash})
    else assert.deepEqual(data,{email,code:'01234567'})
    signedIn=true
    return route.fulfill({json:{ok:true}})
  })
  await page.route('**/?world=2',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace('data-auth="local"','data-auth="supabase"')})
  })
  const messages=[]
  await page.routeWebSocket('**/ws/2',ws=>ws.onMessage(data=>{
    const {requestId,op}=JSON.parse(data)
    assert.equal(JSON.parse(data).token,undefined)
    messages.push(op)
    // A missing save must never drop an existing pilot into a new game.
    ws.send(JSON.stringify({requestId,result:{name:'Finch',world:2,seed:413,campaign:null}}))
  }))
  await page.goto(origin+'/worlds')
  await page.locator('#email').fill(email)
  await checkPublicFrame(page)
  await page.setViewportSize({width:1512,height:795})
  await checkPublicFrame(page)
  assert.ok((await page.locator('#email').boundingBox()).width<=450)
  assert.equal(await page.locator('#directory').isVisible(),false)
  assert.equal(await page.locator('#create').isVisible(),false)
  await button(page,'Email me a code').click()
  await page.locator('#code').fill('00000000')
  await checkPublicFrame(page)
  await button(page,'Verify code').click()
  await page.getByText('Invalid code').waitFor()
  await page.locator('#code').fill('0123 4567')
  await button(page,'Verify code').click()
  await page.locator('#name').fill('Robin')
  await checkPublicFrame(page)
  assert.equal(await page.locator('#directory').isVisible(),false)
  const original=await page.locator('#preview').evaluate(c=>c.toDataURL())
  await button(page,'Amethyst mask').click()
  await button(page,'Jade eyes').click()
  await button(page,'Rose scarf').click()
  assert.notEqual(await page.locator('#preview').evaluate(c=>c.toDataURL()),original)
  await button(page,'Create pilot').click()
  await page.getByText('That pilot name is taken.').waitFor()
  await page.locator('#name').fill('Finch')
  await button(page,'Create pilot').click()
  await page.locator('#directory').waitFor()
  assert.equal(await page.locator('#pilotName').textContent(),'Finch')
  await checkPublicFrame(page)
  await page.setViewportSize({width:390,height:844})
  await checkPublicFrame(page)
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('emberwake:online:token')),null)
  await page.locator('#signout').click()
  await page.locator('#email').waitFor()
  assert.equal(signedIn,false)
  for(const path of ['/worlds.html','/worlds']){
    await page.goto(origin+path+'#confirm='+hash)
    await page.locator('#confirmLink').waitFor()
    assert.equal(signedIn,false)
    assert.equal(page.url(),origin+'/worlds')
  }
  await button(page,'Continue to Emberwake').click()
  await page.locator('#directory').waitFor()
  assert.equal(page.url(),origin+'/worlds')
  assert.equal(await page.locator('#pilotName').textContent(),'Finch')
  assert.equal(await page.locator('#create').isVisible(),false)
  assert.ok(await page.locator('#w1').isDisabled())
  assert.ok(await page.locator('#w3').isDisabled())
  assert.ok(await button(page,'Full · Robin in World 1').isDisabled())
  assert.ok(await button(page,'Offline · Dove in World 3').isDisabled())
  const before=await page.locator('#w2').elementHandle()
  await before.focus()
  const top=await page.evaluate(()=>window.scrollY)
  worlds[1].online=26
  await page.locator('#refresh').evaluate(button=>button.click())
  await page.locator('#w2 .count').filter({hasText:'26 / 100'}).waitFor()
  assert.ok(await before.evaluate(row=>row===document.getElementById('w2')))
  assert.ok(await before.evaluate(row=>row===document.activeElement))
  assert.equal(await page.evaluate(()=>window.scrollY),top)
  await button(page,'Join Brave in World 2').click()
  await page.locator('#warning').filter({hasText:/could not open this campaign/i}).waitFor()
  assert.deepEqual(messages,['join'])
  assert.equal(await page.evaluate(()=>localStorage.getItem('emberwake:slot:1')),null)
  await page.locator('#directory').waitFor()
  worlds.splice(1)
  friends.splice(1)
  worlds[0].online=0
  await page.locator('#refresh').click()
  await page.locator('#w2').waitFor({state:'detached'})
  await page.locator('.friend[data-world="2"]').waitFor({state:'detached'})
  assert.equal(await page.locator('#w1').isEnabled(),true)
  await page.close()
}

async function checkRankingStartup(browser){
  const page=await browser.newPage()
  const requests=[]
  page.on('request',req=>{
    const url=new URL(req.url())
    if(url.pathname.startsWith('/api/'))requests.push(url.pathname+url.search)
  })
  // The ranking and controls must work if the optional banner cannot load.
  const html=await (await page.request.get(origin+'/highscores')).text()
  await page.route('**/ew-*.js',route=>html.includes(new URL(route.request().url()).pathname)
    ?route.continue():route.abort())
  await page.goto(origin+'/highscores?metric=duels')
  await page.locator('#scoreHeading').filter({hasText:'Local test'}).waitFor()
  assert.equal(page.url(),origin+'/highscores?metric=duels')
  await checkPublicFrame(page)
  assert.match(await page.locator('.banner p').innerText(),/Only official worlds/)
  assert.deepEqual(requests,['/api/highscores?metric=duels&offset=0&limit=26'])
  assert.equal(await page.locator('#metric').inputValue(),'duels')
  await page.locator('#metric').click()
  const refreshed=page.waitForResponse(res=>res.url().includes('/api/highscores?metric=xp&'))
  await page.getByRole('listbox').getByRole('option',{name:'Online XP'}).click()
  assert.equal((await refreshed).status(),200)
  await page.close()
}

async function pilot(browser,name,touch=false){
  const page=await browser.newPage(touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1190,height:750}})
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(name+' · '+e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(name+' · '+r.status()+' '+r.url())})
  await page.addInitScript(saved=>{
    if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',saved)
    localStorage.setItem('ember:quality','1')
    localStorage.setItem('ember:muted','true')
  },localSave)
  const joins=[],saves=[],inputs=[]
  let socket
  page.on('websocket',ws=>{
    socket=ws
    ws.on('framereceived',({payload})=>{
      const result=JSON.parse(payload).result
      if(result&&Object.hasOwn(result,'campaign'))joins.push(result)
    })
    ws.on('framesent',({payload})=>{
      const msg=JSON.parse(payload)
      if(msg.op==='play')inputs.push(...msg.inputs)
      if(msg.op==='save')saves.push(msg)
      if('campaign' in msg||'pos' in msg)errors.push(name+' uploaded campaign or position')
    })
  })
  const press=locator=>touch?locator.tap():locator.click()
  const act=label=>press(button(label==='Attack'?page.locator('.frontier'):page,label))
  const check=label=>page.locator('#panel').getByText(label,{exact:true}).waitFor()
  const destinations=['Trade & raids','Wilderness','Duel Arena']
  async function friends(){
    if(touch)await press(page.locator('#worldPilots'))
    else await page.keyboard.press('p')
    await page.locator('#heading').filter({hasText:'Friends'}).waitFor()
    await button(page,'Local chat').waitFor()
    for(const label of destinations)assert.equal(await button(page,label).count(),0)
  }
  async function teleports(){
    await act('Close')
    if(touch)await press(page.locator('#minimap'))
    else await page.keyboard.press('m')
    await act('Teleports')
    for(const label of destinations)await button(page,label).waitFor()
  }
  async function join(world){
    if(!joins.length){
      await page.locator('#name').fill(name)
      await press(page.locator('#createPilot'))
    }
    await act('Enter World '+world)
    await page.waitForURL(origin+'/?world='+world)
    await page.locator('#loading').waitFor({state:'hidden'})
    await page.locator('#landing').waitFor({state:'hidden'})
    assert.equal(joins.at(-1).seed,413)
    assert.equal(joins.at(-1).world,world)
    if(joins.length===1){
      // Settings is a normal, mirrored panel. Its layout editor is device-only.
      await press(page.locator('#nav button:last-child'))
      await page.locator('#editHud').waitFor()
      await page.waitForTimeout(260)
      const count=inputs.length
      await press(page.locator('#editHud'))
      await press(page.locator('[data-hud-id="minimap"]'))
      await page.keyboard.press('ArrowLeft')
      await press(page.locator('#hudLarger'))
      await press(page.locator('#hudSave'))
      await page.waitForTimeout(260)
      assert.deepEqual(inputs.slice(count).filter(a=>['key','control','step'].includes(a[0])),[])
      await act('Close')
    }
    if(!touch&&joins.length===1){
      // Wait until a real simulation tick follows the key press. On
      // reconnect we must still be east of the original spawn position.
      await page.keyboard.down('d')
      await socket.waitForEvent('framesent',({payload})=>{
        const msg=JSON.parse(payload)
        return msg.op==='play'&&msg.inputs.some(a=>a[0]==='step')
      })
      await page.keyboard.up('d')
    }
    await friends()
  }
  async function leave(){
    const before=saves.length
    await act('Leave world')
    await page.waitForURL(origin+'/worlds')
    await page.locator('#directory').waitFor()
    assert.equal(await page.evaluate(()=>localStorage.getItem('emberwake:slot:1')),localSave)
    assert.ok(saves.length>before)
    assert.deepEqual(Object.keys(saves.at(-1)).sort(),['op','requestId'])
  }
  async function walk(x,y){
    const board=page.locator('.frontStage > canvas')
    await board.scrollIntoViewIfNeeded()
    const {width,height}=await board.boundingBox()
    const position={x:x*width/500,y:y*height/280}
    if(touch)await board.tap({position})
    else await board.click({position})
  }
  await page.goto(origin)
  await checkTitleFooter(page)
  await act('Play online')
  await page.waitForURL(origin+'/worlds')
  await checkPublicFrame(page)
  assert.equal(await page.getByText(/Play solo|Host a private world/i).count(),0)
  await join(1)
  assert.equal(joins[0].campaign.seed,413)
  assert.equal(joins[0].campaign.hero.name,name)
  return {page,join,leave,check,act,walk,joins,saves,friends,teleports}
}

let browser
try{
  await ready()
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await checkRankingStartup(browser)
  await checkReturningPilot(browser)
  const a=await pilot(browser,'Kite')
  const b=await pilot(browser,'Wren',true)
  await Promise.all([a.check('Wren'),b.check('Kite')])
  // Opening a second world as the same account must not displace the
  // original pilot. Invalid credentials must return to the selector.
  const extra=await browser.newPage()
  await extra.goto(origin+'/worlds')
  await extra.locator('#name').fill('Kite')
  await extra.locator('#createPilot').click()
  await extra.locator('#w1').click()
  await extra.locator('#warning').filter({hasText:/already playing/i}).waitFor()
  await extra.evaluate(()=>sessionStorage.setItem('emberwake:online:token','OtherPilot'))
  await extra.goto(origin+'/?world=1')
  await extra.waitForURL(origin+'/worlds')
  await extra.locator('#warning').waitFor()
  assert.equal(await extra.evaluate(()=>sessionStorage.getItem('emberwake:online:token')),null)
  assert.equal(await extra.evaluate(()=>localStorage.getItem('emberwake:slot:1')),null)
  await extra.close()
  for(const p of [a,b])await p.teleports()
  await a.act('Wilderness')
  await a.act('Enter Wilderness')
  await a.check('Wilderness · 1 here')
  await a.act('‹ Teleports')
  await b.act('Duel Arena')
  await b.check('Challenge a pilot · 1v1')
  await b.act('‹ Teleports')
  for(const p of [a,b])await p.act('Trade & raids')
  for(const p of [a,b])await p.check('Lantern Quay · 2 here')
  await Promise.all([a.act('Raid'),b.act('Raid')])
  for(const p of [a,b])await p.check('Briar Hollow · 2 here')
  await Promise.all([a.act('Attack'),b.act('Attack')])
  for(const p of [a,b])await button(p.page,'Cease fire').waitFor()
  await Promise.all([a.walk(211,113),b.walk(205,119)])
  await a.page.locator('.frontBag [title="Crowns"] strong').filter({hasText:/^[1-9]/}).waitFor()
  for(const p of [a,b]){
    await p.act('‹ Teleports')
    await button(p.page,'Trade & raids').waitFor()
    await p.act('Close')
    await p.friends()
    await p.leave()
  }
  await a.page.locator('header a[href="/highscores"]').click()
  await a.page.waitForURL(origin+'/highscores')
  await a.page.waitForFunction(async()=>{
    const {rows}=await (await fetch('/api/highscores?metric=xp')).json()
    return rows.some(row=>row.name==='Kite'&&row.xp>0)
  },null,{polling:500})
  const ranks= a.page.waitForResponse(r=>r.url().includes('/api/highscores?metric=xp&'))
  await a.page.locator('#refresh').click()
  assert.equal((await ranks).status(),200)
  await a.page.locator('#scores tr').filter({hasText:'Kite'}).waitFor().catch(async error=>{
    console.error(await a.page.locator('body').innerText(),errors)
    throw error
  })
  await a.page.locator('header a[href="/worlds"]').click()
  const previous=a.joins.at(-1)
  await a.join(1)
  assert.equal(a.joins.at(-1).id,previous.id)
  assert.equal(a.joins.at(-1).campaign.hero.name,'Kite')
  assert.ok(a.joins.at(-1).campaign.x>previous.campaign.x)
  await a.page.keyboard.press('Escape')
  await a.page.keyboard.press('Escape')
  await button(a.page,'Save now').waitFor()
  assert.equal(await button(a.page,'Import').count(),0)
  assert.equal(await button(a.page,'New solo game').count(),0)
  assert.equal(await button(a.page,'Restore').count(),0)
  await a.leave()
  // The hosted menu leaves a pre-existing standalone save alone.
  const previousOnline=a.joins.at(-1),savedCount=a.saves.length
  await a.page.locator('.backHome').click()
  await button(a.page,'Play now').waitFor()
  await a.page.reload()
  await button(a.page,'Play now').waitFor()
  assert.equal(await a.page.getByText(/Play solo|Resume solo|New solo game/i).count(),0)
  assert.equal(await a.page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')).seed),923)
  assert.equal(a.saves.length,savedCount)
  await a.act('Play now')
  await a.page.locator('#w1').waitFor()
  assert.equal(await a.page.locator('#pilotName').textContent(),'Kite')
  await a.join(1)
  assert.equal(a.joins.at(-1).id,previousOnline.id)
  assert.equal(a.joins.at(-1).campaign.x,previousOnline.campaign.x)
  assert.deepEqual(errors,[])
  console.log('Online lobby, solo separation, missing save protection, raid, highscores and recovery passed on desktop and touch.')
}finally{
  await browser?.close()
  if(host.exitCode===null&&host.signalCode===null){
    const ended=once(host,'exit')
    host.kill()
    await ended
  }
}

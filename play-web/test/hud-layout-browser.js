// Two independent origins exercise the lightweight title preview and the
// playable solo HUD. Neither child process inherits account credentials.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'

const servers=[]
async function local(port,...args){
  const host=fork(new URL('../server.js',import.meta.url),args,{silent:true,env:{PORT:String(port)}})
  servers.push(host)
  host.stderr.pipe(process.stderr)
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  return 'http://127.0.0.1:'+port
}
const center=({x,y,width,height})=>({x:x+width/2,y:y+height/2})
function same(actual,expected,name){
  for(const dim of ['x','y','width','height'])
    assert.ok(Math.abs(actual[dim]-expected[dim])<2,name+' '+dim+' changed from '+expected[dim]+' to '+actual[dim])
}

async function exercise(browser,origin,title,viewport,insets){
  const mobile=!!insets,rotated=viewport.width<viewport.height
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const cdp=mobile&&await page.context().newCDPSession(page)
  if(cdp)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
  await page.addInitScript(()=>{
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
    window.stray=[]
    for(const event of ['pointerdown','click'])window.addEventListener(event,e=>{
      if(document.querySelector('#hudEditor')&&e.target.closest('#hud,#scene'))window.stray.push(e.target.id)
    },true)
  })
  const find=selector=>page.locator(selector)
  const press=target=>mobile?target.tap():target.click()
  const tap=selector=>press(find(selector))
  const target=id=>id==='slot4'?find('#hotbar .slot').nth(3):find('#hud #'+id)
  const rect=id=>target(id).boundingBox()
  const editor=find('#hudEditor')
  async function open(reload=false){
    if(reload){
      await page.goto(origin)
      if(title)await tap('#titleSettings')
      else{
        await press(find('#choices button.primary'))
        await find('#landing').waitFor({state:'hidden'})
        await page.keyboard.press('Escape')
      }
    }
    await tap(title?'#titleEditHud':'#editHud')
    await editor.waitFor()
    await page.evaluate(()=>document.fonts.ready)
  }
  async function finish(save){
    await tap(save?'#hudSave':'#hudCancel')
    await editor.waitFor({state:'detached'})
    await find(title?'#panel #settings':'#modal[data-panel="settings"]').waitFor()
    if(title)assert.equal(await find('#hud').count(),0,'Title must discard its preview')
    assert.deepEqual(await page.evaluate(()=>window.stray),[],'Editor activated a gameplay control')
  }
  async function drag(id,dx,dy,guides=[]){
    const handle=editor.locator('button[data-hud-id="'+id+'"]')
    await handle.waitFor()
    const p=center(await handle.boundingBox()),before=center(await rect(id))
    // The playfield turns clockwise on a phone held upright.
    const x=rotated?-dy:dx,y=rotated?dx:dy
    const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    if(mobile){
      await send('touchStart',{id:1,...p})
      for(const f of [.25,.5,1])await send('touchMove',{id:1,x:p.x+x*f,y:p.y+y*f})
    }else{
      await page.mouse.move(p.x,p.y)
      await page.mouse.down()
      await page.mouse.move(p.x+x,p.y+y,{steps:5})
    }
    for(const axis of guides)await editor.locator('.hudGuide'+axis).waitFor({state:'visible'})
    if(mobile)await send('touchEnd')
    else await page.mouse.up()
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
    assert.equal(await editor.locator('.hudGuideX:visible,.hudGuideY:visible').count(),0,'Guides cleared on release')
    const box=await rect(id),after=center(box)
    assert.ok(Math.abs(after.x-before.x-x)<12&&Math.abs(after.y-before.y-y)<12,id+' should follow the pointer in both axes')
    if(mobile)assert.ok(box.x>=insets.left-1&&box.y>=insets.top-1&&
      box.x+box.width<=viewport.width-insets.right+1&&box.y+box.height<=viewport.height-insets.bottom+1,id+' outside safe area')
    return box
  }

  await open(true)
  // Aim slightly off the lines. Check the rendered widgets in playfield
  // coordinates so portrait rotation and unequal safe insets are exercised.
  const logical=b=>rotated?{x:b.y,y:viewport.width-b.x-b.width,width:b.height,height:b.width}:b
  const screen=logical(await editor.boundingBox()),player=logical(await rect('player'))
  const banner=await rect('region'),start=logical(banner)
  const left=logical(await drag('region',player.x+3-start.x,screen.height*.62-center(start).y,['X']))
  assert.ok(Math.abs(left.x-player.x)<1,'Banner snaps to the left edge of the health panel')
  const middle=center(screen).x
  const top=logical(await drag('region',middle+3-center(left).x,player.y-1.5-left.y,['X','Y']))
  assert.ok(Math.abs(center(top).x-middle)<1,'Banner centers inside the safe area')
  assert.ok(Math.abs(top.y-player.y)<1,'Banner at '+top.y+' should align with the health panel at '+player.y)
  await tap('#hudUndo')
  await tap('#hudUndo')
  same(await rect('region'),banner,'Undo snapped movement')
  const initial=await rect('minimap')
  const moved=await drag('minimap',mobile?-38:-186,mobile?84:122)
  await tap('#hudLarger')
  assert.ok((await rect('minimap')).width>moved.width,'Enlarging the selected map should change its size')
  await tap('#hudSmaller')
  assert.ok(Math.abs((await rect('minimap')).width-moved.width)<1)
  await tap('#hudToggle')
  assert.ok(await find('#hud #minimap').evaluate(el=>el.classList.contains('hudOff')))
  await tap('#hudToggle')
  if(!mobile){
    const before=await rect('minimap')
    await page.keyboard.press('Shift+ArrowRight')
    same(await rect('minimap'),{...before,x:before.x+10},'Keyboard nudge')
    await tap('#hudUndo')
    same(await rect('minimap'),before,'Undo nudge')
    await tap('#hudEditor [data-hud-id="combat"]')
    await tap('#hudExtra')
    await find('#hudEditor [data-hud-id="guard"]').waitFor()
    await tap('#hudExtra')
    await find('#hudEditor [data-hud-id="combat"]').waitFor()
  }
  const saved={minimap:await rect('minimap')}
  if(mobile){
    saved.joystick=await drag('joystick',28,-76)
    saved.attack=await drag('attack',-18,-124)
  }
  await tap('[data-hud-id="quickTray"]')
  assert.equal(await find('#quickTray button').count(),8)
  await tap('#hudRows')
  await tap('#hudRows')
  assert.equal(await find('#quickTray').getAttribute('data-hud-rows'),'2')
  await tap('#hudExtra')
  saved.slot4=await drag('slot4',mobile?-120:-215,mobile?-24:-80)
  await finish(true)
  if(!title){
    await page.keyboard.press('Escape')
    await find('#modal').waitFor({state:'hidden'})
    for(const [id,expected] of Object.entries(saved)){
      same(await rect(id),expected,id+' gameplay position')
      const hit=await target(id).evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),center(expected))
      assert.ok(hit,id+' no longer accepts taps at the saved location')
    }
    await page.keyboard.press('q')
    await page.waitForTimeout(250)
    same(await rect('slot4'),saved.slot4,'Hotbar after switching weapons')
    await tap('#minimap')
    await find('#modal[data-panel="map"]').waitFor()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
  }
  await open()
  same(await rect('minimap'),saved.minimap,'Reopened map')
  await tap('#hudResetAll')
  same(await rect('minimap'),initial,'Reset preview')
  await finish(false)
  await open(true)
  for(const [id,expected] of Object.entries(saved))same(await rect(id),expected,id+' after cancel and reload')
  await tap('#hudResetAll')
  await finish(true)
  await open(true)
  same(await rect('minimap'),initial,'Saved reset')
  await finish(false)
  assert.deepEqual(errors,[])
  await page.close()
  console.log(title?'Title preview':'In game',viewport.width+'×'+viewport.height,'HUD layout passed')
}

let browser
try{
  const title=await local(4397,'--online-local'),game=await local(4398)
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  for(const origin of [title,game]){
    await exercise(browser,origin,origin===title,{width:1440,height:900})
    await exercise(browser,origin,origin===title,{width:874,height:402},{top:0,right:62,bottom:21,left:62})
    await exercise(browser,origin,origin===title,{width:402,height:874},{top:62,right:0,bottom:34,left:0})
  }
}finally{
  await browser?.close()
  for(const host of servers)if(host.kill())await once(host,'exit')
}

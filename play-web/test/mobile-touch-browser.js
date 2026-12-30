import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {chromium,webkit} from 'playwright'
import {newGame} from '../public/game.js'

const safari=process.argv.includes('--webkit')
async function phone(browser,origin,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  page.setDefaultTimeout(10000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const state=newGame(413)
  state.hp=8
  await page.addInitScript(s=>{
    localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
    localStorage.setItem('ember:muted','true')
    // Simulate an interrupted gesture where the game misses the pointer
    // release, then an interruption that also swallows the native lift.
    for(const name of ['pointerup','pointercancel','lostpointercapture','touchend']){
      window.addEventListener(name,e=>{
        if(window.dropLift&&(name!=='touchend'||window.dropLift==='all'))e.stopImmediatePropagation()
      },true)
    }
  },state)
  await page.goto(origin)
  // Observe the live hero and route without waiting for the autosave interval.
  await page.evaluate(async()=>{
    const {Game}=await import('./game.js')
    const {hasPath}=await import('./path.js')
    const tick=Game.prototype.tick
    Game.prototype.tick=function(...args){
      Game.prototype.tick=tick
      window.hero=this.s
      window.hasRoute=()=>hasPath(this)
      return tick.apply(this,args)
    }
  })
  await page.getByRole('button',{name:'Continue',exact:true}).tap()
  await page.waitForFunction(()=>window.hero)
  const center=b=>({x:b.x+b.width/2,y:b.y+b.height/2})
  const stick=page.locator('#joystick')
  const box=await stick.boundingBox(),middle=center(box)
  const portrait=width<height
  const offset=d=>portrait?{x:middle.x,y:middle.y+d}:{x:middle.x+d,y:middle.y}
  const thumb={id:1,...offset(30)}
  const slot=id=>page.locator('#hotbar [data-action="'+id+'"]')
  async function secondTap(point){
    const finger={id:2,...point}
    await touch('touchStart',thumb,finger)
    await touch('touchEnd',finger)
  }
  async function stillMoving(){
    const x=await page.evaluate(()=>hero.x)
    await page.waitForFunction(before=>hero.x>before,x)
  }

  if(safari){
    // Playwright WebKit has no multi-finger driver. Exercise native taps,
    // then supply separate touch/pointer IDs without pointer capture.
    await page.touchscreen.tap(thumb.x,thumb.y)
    await stopped()
    await stick.evaluate((el,{x,y})=>{
      el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:51,clientX:x,clientY:y}))
      const finger={target:el,identifier:7}
      el.dispatchEvent(Object.assign(new Event('touchstart',{bubbles:true}),{changedTouches:[finger],touches:[finger]}))
      window.dispatchEvent(Object.assign(new Event('touchend'),{touches:[finger]}))
    },thumb)
    await stillMoving()
    await page.evaluate(({x,y})=>{
      const finger={identifier:7,clientX:x,clientY:y}
      window.dispatchEvent(Object.assign(new Event('touchmove'),{touches:[finger]}))
    },offset(-30))
    await page.waitForFunction(x=>hero.x<x,await page.evaluate(()=>hero.x))
    await page.evaluate(()=>window.dispatchEvent(Object.assign(new Event('touchcancel'),{touches:[{identifier:33}]})))
    await stopped()
    await stick.evaluate((el,{x,y})=>{
      el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',pointerId:59,clientX:x,clientY:y}))
    },thumb)
    await stillMoving()
    await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup',{pointerId:59,pointerType:'touch'})))
    await stopped()
    assert.deepEqual(errors,[])
    await page.close()
    console.log('WebKit stick recovery passed',width,height)
    return
  }
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await touch('touchStart',thumb)
  await stillMoving()
  await secondTap(center(await slot('potion').boundingBox()))
  assert.equal(await page.evaluate(()=>hero.bag.potion),state.bag.potion-1,'Second finger should use exactly one potion')
  assert.ok(await page.evaluate(()=>hero.hp)>state.hp,'The potion should heal the moving hero')
  await stillMoving()
  for(const action of ['pick','weapon']){
    await secondTap(center(await slot(action).boundingBox()))
    assert.ok(await slot(action).evaluate(b=>b.classList.contains('active')),action+' selected')
    await stillMoving()
  }
  await secondTap(offset(-30))
  await stillMoving()
  // CDP touchCancel ends every finger. Cancel just an unrelated pointer here.
  await stick.dispatchEvent('pointercancel',{pointerType:'touch',pointerId:99})
  await stillMoving()
  await touch('touchEnd',thumb)
  assert.equal(await stick.locator('span').evaluate(n=>n.style.transform),'')

  async function stopped(){
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    assert.equal(await stick.locator('span').evaluate(n=>n.style.transform),'','Stick stayed engaged after interruption')
    const x=await page.evaluate(()=>hero.x)
    await page.waitForTimeout(130)
    assert.equal(await page.evaluate(()=>hero.x),x,'Hero continued walking after release')
  }
  const other={id:2,...center(await slot('weapon').boundingBox())}
  for(const mode of ['pointer','all']){
    await touch('touchStart',thumb)
    await stillMoving()
    await touch('touchStart',thumb,other)
    await page.evaluate(m=>window.dropLift=m,mode)
    await touch('touchEnd',thumb)
    await stopped()
    await page.evaluate(()=>window.dropLift=null)
    await touch('touchEnd',other)
  }
  // Taking the thumb outside the original circle must keep steering until
  // the gesture is cancelled, and a fresh press must work immediately.
  await touch('touchStart',thumb)
  await touch('touchMove',{id:1,...offset(-box.width*.85)})
  await page.waitForFunction(x=>hero.x<x,await page.evaluate(()=>hero.x))
  await touch('touchCancel')
  await stopped()

  // The playfield rotates clockwise in portrait. Misses near the top edge
  // and rounded corner of the stick must not make the hero walk away.
  const above=portrait?{x:box.x+box.width+10,y:middle.y}:{x:middle.x,y:box.y-10}
  for(const point of [above,{x:box.x+box.width-3,y:box.y+3}]){
    await touch('touchStart',point)
    await touch('touchEnd')
    assert.equal(await page.evaluate(()=>hasRoute()),false,'A near miss set a walk destination')
  }
  await page.touchscreen.tap(width/2+(portrait?0:100),height/2+(portrait?100:0))
  assert.equal(await page.evaluate(()=>hasRoute()),true,'A normal ground tap should still set a route')
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Mobile multi-touch passed',width,height)
}

const probe=createServer().listen(0,'127.0.0.1')
await once(probe,'listening')
const port=String(probe.address().port),origin='http://127.0.0.1:'+port
probe.close()
await once(probe,'close')
const host=fork(new URL('../server.js',import.meta.url),[],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
let browser
try{
  await Promise.race([once(host.stdout,'data'),once(host,'exit').then(()=>{throw Error('Host ended')})])
  browser=safari?await webkit.launch({executablePath:process.env.WEBKIT||undefined}):
    await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await phone(browser,origin,844,390)
  await phone(browser,origin,390,844)
}finally{
  await browser?.close()
  if(host.kill())await once(host,'exit')
}

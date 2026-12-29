import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {chromium} from 'playwright'
import {newGame} from '../public/game.js'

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
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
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
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await phone(browser,origin,844,390)
  await phone(browser,origin,390,844)
}finally{
  await browser?.close()
  if(host.kill())await once(host,'exit')
}

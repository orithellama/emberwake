// Test the actual bundled menu, audio graph and local world. Observe only
// context state and the number of loops. Never record device audio.
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'

const port='4456',origin='http://127.0.0.1:'+port
const host=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
async function verify(engine,blocked,touch){
  const browser=await engine.launch(engine===chromium?{
    executablePath:process.env.CHROMIUM,
    args:['--autoplay-policy='+(blocked?'document-user-activation-required':'no-user-gesture-required')]
  }:{executablePath:process.env.WEBKIT})
  try{
    const page=await browser.newPage(touch?{viewport:{width:874,height:402},isMobile:true,hasTouch:true}:{})
    page.setDefaultTimeout(10000)
    const errors=[],music=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(req.url().endsWith('/emberwake.wav'))music.push(req.url())})
    await page.addInitScript(()=>{
      sessionStorage.setItem('emberwake:online:token','Melody')
      sessionStorage.setItem('emberwake:online:name','Melody')
      const Native=window.AudioContext||window.webkitAudioContext
      window.loops=0
      window.AudioContext=class extends Native{
        constructor(...args){super(...args);window.graph=this}
        createBufferSource(){
          const source=super.createBufferSource(),start=source.start.bind(source)
          source.start=(...args)=>{
            if(source.loop&&source.buffer?.duration>10)window.loops++
            start(...args)
          }
          return source
        }
      }
    })
    const playing=()=>page.waitForFunction(()=>window.graph?.state==='running'&&window.graph.currentTime>0&&window.loops===1)
    const press=selector=>touch?page.tap(selector):page.click(selector)
    await page.goto(origin)
    if(blocked){
      await page.locator('#titleSound[aria-label="Enable sound"]').waitFor()
      assert.equal(music.length,0)
      await press('#titleSound')
    }else if(engine===webkit){
      await press('#titleSettings')
      await press('#panel .close')
    }
    await playing()
    await press('#titleSound')
    await page.waitForFunction(()=>window.graph.state==='suspended')
    assert.equal(await page.evaluate(()=>localStorage.getItem('ember:muted')),'true')
    await page.reload()
    await page.locator('#titleSound[aria-label="Unmute"]').waitFor()
    await press('#titleSettings')
    assert.equal(await page.evaluate(()=>!!window.graph),false)
    assert.equal(music.length,1)
    await press('#sound')
    await playing()
    await press('#panel .close')
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
    await page.waitForFunction(()=>window.graph.state==='suspended')
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
    await playing()
    assert.equal(music.length,2)
    await press('#titleScores')
    await page.waitForURL('**/highscores')
    assert.equal(await page.evaluate(()=>!!window.graph),false)
    await page.goto(origin+'/worlds')
    assert.equal(await page.evaluate(()=>!!window.graph),false)
    assert.equal(music.length,2)
    await page.goto(origin+'/?world=1')
    await page.locator('#landing').waitFor({state:'hidden'})
    if(blocked||engine===webkit)await page.keyboard.press('d')
    await playing()
    assert.equal(music.length,3)
    assert.deepEqual(errors,[])
    console.log(engine.name(),blocked?'gesture':'autoplay allowed or touch','· mute, navigation, one music loop and online gameplay passed')
  }finally{await browser.close()}
}
try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  await verify(chromium,false,false)
  await verify(chromium,true,true)
  await verify(webkit,false,true)
}finally{host.kill()}

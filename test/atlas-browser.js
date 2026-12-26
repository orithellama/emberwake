// Run against a running game. Set BASELINE_URL to include the previous build.
import {chromium} from 'playwright'
import {newGame} from '../public/game.js'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)]
async function measure(url,label){
  const times=[],frames=[],drawn=[],errors=[]
  for(const seed of [413,823,21,752,111]){
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'})
    page.on('pageerror',err=>errors.push(err.message))
    await page.addInitScript(s=>{
      localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },newGame(seed))
    const session=await page.context().newCDPSession(page)
    await session.send('Emulation.setCPUThrottlingRate',{rate:3})
    await page.goto(url)
    await page.locator('#choices button.primary').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    const result=await page.evaluate(async()=>{
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      document.querySelector('#choices button.primary').click()
      await frame()
      await frame()
      const start=performance.now()
      document.querySelector('#minimap').click()
      const handler=performance.now()-start
      await frame()
      const nextFrame=performance.now()-start
      const chart=document.querySelector('.atlasCanvas')
      while(chart.getAttribute('aria-busy')==='true'){
        if(performance.now()-start>15000)throw Error('Map did not finish drawing')
        await frame()
      }
      return {handler,frame:nextFrame,drawn:performance.now()-start}
    })
    times.push(Math.round(result.handler))
    frames.push(Math.round(result.frame))
    drawn.push(Math.round(result.drawn))
    const map=page.locator('.atlasCanvas')
    const settled=()=>page.waitForFunction(()=>document.querySelector('.atlasCanvas')?.getAttribute('aria-busy')!=='true')
    if(seed===413){
      await map.waitFor()
      await page.screenshot({path:'test-results/'+label+'-map-loaded.png'})
      await page.getByRole('button',{name:'Zoom in'}).tap()
      const b=await map.boundingBox(),x=b.x+b.width*.5,y=b.y+b.height*.5
      const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
      await touch('touchStart',[x,y])
      await touch('touchMove',[x-64,y+12])
      await touch('touchEnd')
      await touch('touchStart',[x-40,y],[x+40,y])
      await touch('touchMove',[x-88,y],[x+88,y])
      await touch('touchEnd')
      await settled()
      await page.screenshot({path:'test-results/'+label+'-map-zoom.png'})
      await page.getByText('Galaxy',{exact:true}).tap()
      await page.locator('.atlasGalaxy').waitFor()
      await page.getByText('World map',{exact:true}).tap()
      await settled()
      await page.locator('.close').tap()
    }
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log(label,JSON.stringify({handlerMs:times,medianHandlerMs:median([...times]),nextFrameMs:frames,medianFrameMs:median([...frames]),drawnMs:drawn,medianDrawnMs:median([...drawn])}))
}
// A separate run leaves the performance samples above unchanged. Disable
// module workers to exercise bounded work on older or restricted browsers.
async function slicedFallback(url){
  const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(s=>{
    window.Worker=undefined
    localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
    localStorage.setItem('ember:muted','true')
  },newGame(413))
  await page.goto(url)
  await page.locator('#choices button.primary').tap()
  await page.locator('#minimap').tap()
  const map=page.locator('.atlasCanvas')
  const settled=()=>page.locator('.atlasCanvas[aria-busy="false"]').waitFor()
  await settled()
  const b=await map.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
  const session=await page.context().newCDPSession(page)
  const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  async function column(dx){
    await page.touchscreen.tap(x+dx,y)
    const name=await page.locator('.atlasName').textContent()
    return Number(name.split('·').at(-1).split(',')[0])
  }
  const center=await column(0)
  await touch('touchStart',[x,y])
  await touch('touchMove',[x-140,y+12])
  await touch('touchEnd')
  const moved=await column(0)
  assert.ok(moved>center+2,'Dragging the terrain left should reveal eastern regions')
  const broad=await column(150)-moved
  await touch('touchStart',[x-40,y],[x+40,y])
  await touch('touchMove',[x-88,y],[x+88,y])
  await touch('touchEnd')
  await settled()
  const close=await column(150)-moved
  assert.ok(close>0&&close<broad*.7,'A pinch out should reduce the number of regions per screen')
  await page.getByText('Set pin',{exact:true}).tap()
  await page.getByText('Clear pin',{exact:true}).waitFor()
  await page.getByRole('button',{name:'Zoom in'}).tap()
  await settled()
  await page.locator('.close').tap()
  await page.locator('#minimap').tap()
  await settled()
  await page.locator('.atlasPinFind').tap()
  assert.equal(await column(0),moved+close,'A reopened map should be able to focus the stored pin')
  await settled()
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Sliced fallback, touch panning, pinch zoom and pin persistence passed.')
}
try{
  if(process.env.BASELINE_URL)await measure(process.env.BASELINE_URL,'previous')
  if(!process.env.BASELINE_ONLY){
    const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
    await measure(url,'current')
    await slicedFallback(url)
  }
}finally{await browser.close()}

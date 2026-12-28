import {campaign} from '../public/kingdoms.js'
import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { Game,newGame } from '../public/game.js'
import { enterPlanet } from '../public/frontier.js'
import { Expedition } from '../public/space.js'

for(const [engine,width,height,frontier] of [[chromium,1366,768,0],[webkit,812,375,14]]){
  const touch=width<1000
  const executablePath=engine===chromium?process.env.CHROMIUM:process.env.WEBKIT
  const browser=await engine.launch({executablePath,args:touch?[]:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    const slot='emberwake:slot:1'
    const game=new Game(newGame(413)),s=game.s
    s.journey.step=campaign.length
    s.gear.warp=1
    s.progress[0].boss=true
    s.inOrbit=true
    const run=new Expedition(game)
    Object.assign(s.space.kit,{dive:true,sub:true})
    assert.ok(enterPlanet(s,run.bodies.find(o=>o.id==='planet'+frontier)))
    Object.assign(s,{x:0,y:196})
    await page.addInitScript(([slot,s])=>{
      localStorage.setItem(slot,JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },[slot,s])
    const click=el=>touch?el.tap():el.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const shot=name=>page.screenshot({path:'test-results/ocean-'+name+'-'+width+'.png'})
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await press('Continue')
    const skiff=page.locator('#prompt:has-text("Skiff")')
    await skiff.waitFor()
    await shot('sailing')
    for(const mode of ['Diving suit','Submarine']){
      await click(skiff)
      await press(mode)
      const scene=page.locator('.underwater')
      await scene.waitFor()
      await page.waitForTimeout(1200)
      await shot(mode==='Submarine'?'sub':'suit')
      await press('Sonar')
      await page.keyboard.down('w')
      await page.locator('.underwater .voyageUse').waitFor()
      await page.keyboard.up('w')
      await click(page.locator('.underwater .voyageUse'))
      await page.locator('.underwater .voyageMsg:has-text("Restore")').waitFor()
      if(mode==='Submarine'){
        await press('Leave sub')
        await page.getByText('Diver · Air',{exact:false}).waitFor()
        await shot('hatch')
        await press('Chart')
        assert.equal(await scene.locator('.voyageRoute').count(),8)
        await shot('chart')
        await click(scene.locator('.voyageRoute:has-text("archive")'))
        await scene.locator('.voyageMsg:has-text("Archive seal recovered")').waitFor()
        await press('Return to sub')
        await scene.locator('.voyageMsg:has-text("Cabin air")').waitFor()
        await press('Chart')
        const seam=scene.locator('.voyageRoute:has-text("Abyssal seam")')
        assert.match(await seam.innerText(),frontier===0?/Tide quartz/:/Trench cobalt/)
        await click(seam)
        await scene.locator('.voyageUse:has-text("Refills in")').waitFor()
        await press('Chart')
        assert.match(await seam.innerText(),/Refills in \d+:\d\d/)
        await press('Resume')
      }
      await press('Surface')
      await scene.waitFor({state:'detached'})
      await skiff.waitFor()
    }
    await click(skiff)
    await press('Fishing')
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).fishing.lines.length===1,slot)
    assert.deepEqual(errors,[])
    console.log('Skiff, both dives, sonar, city, hatch, dive chart, archive, surfacing and fishing passed',width)
  }finally{await browser.close()}
}

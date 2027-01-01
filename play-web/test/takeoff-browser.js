import {engineStep} from '../public/kingdoms.js'
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/',key='emberwake:slot:1'
const sizes=[[chromium,1420,820],[chromium,568,320],[webkit,812,375]]
for(const [engine,width,height] of sizes){
  const touch=width<900
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT||undefined})
  try{
    const errors=[]
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
    page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
    page.setDefaultTimeout(10000)
    const ship=new Game(newGame(413)).s
    Object.assign(ship,{x:-94,y:-38})
    Object.assign(ship.bag,{wood:5,ore:3,crystal:2})
    ship.journey.step=engineStep
    ship.progress[0].boss=true
    await page.addInitScript(([key,value])=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(value))
      localStorage.setItem('ember:muted','true')
    },[key,ship])
    const at=css=>page.locator(css)
    const click=n=>touch?n.tap():n.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const save=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    const shot=id=>page.screenshot({path:'test-results/takeoff-'+id+'-'+width+'.png'})
    await page.goto(url)
    await press('Continue')
    await press('Menus (N)');await press('Take off')
    await at('.departureCard').waitFor()
    await shot('locked')
    assert.equal(await at('.voyage').count(),0)
    await click(at('#panel').getByRole('button',{name:'Repair ship',exact:true}))
    await press('Board')
    await at('#location:has-text("Crew deck")').waitFor()
    await press('Menus (N)');await press('Take off')
    const phase=id=>at('.hoverFlight[data-phase="'+id+'"]').waitFor()
    await phase('hover')
    await shot('hover')
    await press('Ascend')
    await phase('ascend')
    await page.waitForTimeout(1650)
    await shot('clouds')
    await page.waitForTimeout(980)
    await shot('planet')
    await press('Chart')
    await shot('chart')
    await press('Resume flight')
    await shot('orbit')
    assert.ok((await save()).inOrbit)
    await page.reload()
    await press('Continue')
    await press('Descend')
    await phase('hover')
    if(touch)await page.touchscreen.tap(width*.69,height*.63)
    else{
      await page.keyboard.down('d')
      await page.waitForTimeout(2300)
      await page.keyboard.up('d')
    }
    await page.waitForTimeout(1200)
    await shot('travel')
    const landed=at('.hoverFlight .clearPad')
    if(!await landed.count()){
      await press('Home')
      await page.waitForTimeout(2100)
    }
    await landed.waitFor()
    await press('Land')
    await at('.hoverFlight').waitFor({state:'detached'})
    await at('#prompt:has-text("Board or take off")').waitFor()
    await shot('landed')
    const state=await save()
    assert.ok(!state.inOrbit&&state.parking)
    assert.equal(state.parking.x,state.x)
    assert.equal(state.parking.y+24,state.y)
    assert.equal(state.inside,'')
    await click(at('#prompt'))
    await press('Board')
    await at('#location:has-text("Crew deck")').waitFor()
    assert.deepEqual(errors,[])
    console.log('Flight gate, boarding, hover, ascent, chart, reload, descent and landing passed',width)
  }finally{await browser.close()}
}

import {campaign} from '../public/kingdoms.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { newGame } from '../public/game.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM||undefined,
  args:['--enable-unsafe-swiftshader']
})
const errors=[]
const key='emberwake:slot:1'
const saved=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const shot=(page,name)=>page.screenshot({path:'test-results/space-'+name+'.png'})

async function scrollChart(page,touch,filter){
  const list=page.locator('.chartList')
  await filter.selectOption('worlds')
  const row=list.locator('.chartEntry').nth(2)
  const selected=()=>list.locator('[aria-pressed=true]').getAttribute('data-focus')
  const initial=await selected()
  const session=touch&&await page.context().newCDPSession(page)
  // Scroll directly over the text. Aiming at the icon alone misses dead
  // zones on the name, access badge and desktop distance label.
  const targets=['.chartLabel span:first-child','.chartAccess','.chartThumb','.chartLaunch']
  if(!touch)targets.push('.chartLabel small')
  for(const target of targets){
    const box=await row.locator(target).boundingBox()
    const x=box.x+box.width/2,y=box.y+box.height/2
    if(touch){
      const swipe=(type,d)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:d==null?[]:[{x,y:y-d}]})
      await swipe('touchStart',0)
      for(const d of [15,30,45,60,75])await swipe('touchMove',d)
      await page.waitForTimeout(100) // Lift after stopping, without a fling.
      await swipe('touchEnd')
    }else{
      await page.mouse.move(x,y)
      await page.mouse.wheel(0,200)
    }
    await page.waitForFunction(()=>document.querySelector('.chartList')?.scrollTop>25,null,{timeout:2500})
    assert.equal(await selected(),initial,'Scrolling over '+target+' changed destination')
    await list.evaluate(el=>el.scrollTop=0)
  }
  if(session)await session.detach()
}

async function play(touch){
  const page=await browser.newPage({
    viewport:touch?{width:844,height:390}:{width:1320,height:800},
    hasTouch:touch,isMobile:touch
  })
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  page.setDefaultTimeout(20000)
  const press=locator=>touch?locator.tap():locator.click()
  const save=newGame(413)
  Object.assign(save,{x:-94,y:-38})
  save.journey.step=campaign.length
  save.gear.warp=1
  save.progress[0].boss=true
  save.bag.coin=220
  save.bag.sunamber=3
  save.bag.ore=3
  if(touch)save.upgrades={plating:3,thrusters:3,cannons:3,drill:3}
  await page.addInitScript(([k,save])=>{
    localStorage.setItem(k,JSON.stringify(save))
    localStorage.setItem('ember:muted','true')
  },[key,save])
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
  await page.waitForSelector('#loading',{state:'hidden'})
  await page.evaluate(()=>document.fonts.ready)
  await press(page.getByText('Continue',{exact:true}))
  if(touch){
    await page.setViewportSize({width:568,height:320})
    await button(page,'Menus (N)').tap()
    await page.getByText('Ships',{exact:true}).tap()
    await button(page,'Ship upgrades').tap()
    await page.getByLabel('Install Medbay tier 1').tap()
    await page.getByLabel('Install Medbay tier 2').waitFor()
    const body=page.locator('#panel .body')
    assert.equal(await body.locator('.row').count(),8)
    assert.ok(await body.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
    await body.getByText('Mining laser',{exact:false}).scrollIntoViewIfNeeded()
    await shot(page,'mobile-engineering')
    assert.equal((await saved(page)).upgrades.medbay,1)
    await page.locator('#panel .close').tap()
    await page.setViewportSize({width:844,height:390})
  }
  async function launch(){
    if(touch){
      await button(page,'Menus (N)').tap()
      await page.getByText('Ships',{exact:true}).tap()
    }else await page.keyboard.press('l')
    await press(button(page,'Take off'))
    await press(button(page,'Ascend'))
    await command('Chart').waitFor()
  }
  const command=name=>button(page.locator('.voyageCommands'),name)
  const use=pattern=>press(page.locator('.voyageUse').filter({hasText:pattern}))
  const destination=id=>press(page.locator('[data-destination="'+id+'"]'))
  await launch()
  await press(command('Chart'))
  const filter=page.getByLabel('Filter destinations')
  await scrollChart(page,touch,filter)
  await filter.selectOption('locked')
  assert.equal(await page.locator('.chartEntry').count(),4)
  await filter.selectOption('trade')
  assert.equal(await page.locator('.chartEntry').count(),20)
  await page.locator('.chartData:has-text("Buys 5 Orchard amber · 8 each")').waitFor()
  assert.match(await page.locator('.chartEntry').first().innerText(),/Cinderdeep/)
  assert.ok(await page.locator('.chartOrder').first().isVisible())
  await shot(page,touch?'trade-mobile':'trade')
  if(touch){
    await page.setViewportSize({width:568,height:320})
    await shot(page,'trade-small')
    await filter.selectOption('locked')
    await press(page.locator('[data-focus="planet7"]'))
    assert.match(await page.locator('.chartReason').innerText(),/gas mask/)
    await press(button(page,'Open ship kit'))
    await press(button(page,'Gas mask'))
    await press(button(page,'Back to chart'))
    assert.equal((await saved(page)).space.kit.mask,true)
    assert.equal(await page.locator('.chartData').getAttribute('data-access'),'unlocked')
    await page.setViewportSize({width:844,height:390})
  }
  await filter.selectOption('all')
  await destination('port')
  await page.locator('.voyageUse').filter({hasText:'Copper Ring'}).waitFor()
  await shot(page,touch?'mobile':'orbit')
  await press(command('Chart'))
  if(touch)await shot(page,'mobile-chart')
  await destination('rock0')
  await use(/Mine.*Glass seam/)
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).space?.glass===1,key)
  if(!touch)await page.keyboard.up('Space')
  const mined=await saved(page)
  assert.equal(mined.bag.ore,save.bag.ore+1-(touch?3:0))
  assert.equal(mined.space.hull,touch?18:12)
  if(touch)await command('Ship').tap()
  else await page.keyboard.press('b')
  const panel=page.locator('.voyagePanel')
  await press(button(panel,'Decor'))
  await press(button(panel,'Buy Moon garden'))
  await button(panel,'Store Moon garden').waitFor()
  await shot(page,touch?'mobile-decor':'decor')
  await press(button(panel,'Resume flight'))
  if(!touch){
    await page.keyboard.press('m')
    await shot(page,'chart')
    await destination('planet0')
    await use(/Land/)
    await press(command('Land'))
    await page.locator('.voyage').waitFor({state:'detached'})
    assert.equal((await saved(page)).frontier,0)
    await page.keyboard.press('j')
    await button(page,'Quest log').click()
    await button(page,'Planet survey').click()
    await button(page,'Scan').click()
    await shot(page,'survey')
    assert.equal((await saved(page)).space.planets[0].survey,1)
    await page.keyboard.press('Escape')
    await page.keyboard.press('e')
    await press(button(page,'Take off'))
    await press(button(page,'Ascend'))
    await command('Chart').waitFor()
  }
  await press(command('Home'))
  await press(command('Descend'))
  await press(command('Land'))
  await page.locator('.voyage').waitFor({state:'detached'})
  const after=await saved(page)
  for(const field of ['i','j','r','inside'])assert.equal(after[field],mined[field])
  assert.equal(after.space.location,'')
  assert.ok(after.space.fuel<100&&after.space.engine<100)
  assert.ok(after.bag.coin<mined.bag.coin)
  assert.equal(after.space.decor,1)
  await launch()
  await press(command('Chart'))
  await panel.waitFor()
  assert.equal(await panel.locator('[data-destination="rock0"]').count(),0)
  if(touch)await press(button(panel,'Resume flight'))
  else{
    await press(panel.locator('[data-focus="realm2"]'))
    assert.equal(await panel.locator('.chartWarp').count(),0)
    await press(panel.locator('[data-focus="realm1"]'))
    await press(panel.locator('.chartWarp'))
    await page.waitForTimeout(640)
    await shot(page,'warp')
    await page.getByLabel('Skip flight to Cinderdeep').click()
    await command('Descend').waitFor()
    assert.equal((await saved(page)).r,1)
  }
  await press(command('Descend'))
  assert.equal((await saved(page)).space.glass,1)
  await page.close()
}

try{
  await play(false)
  await play(true)
  assert.deepEqual(errors,[])
  console.log('Free flight, autopilot, mining, decor, survey landing, return and touch controls passed.')
}finally{await browser.close()}

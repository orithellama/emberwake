import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

for(const [engine,width,height] of [[chromium,1300,780],[webkit,812,375],[chromium,568,320]]){
  const mobile=height<500
  const browser=await engine.launch(engine===webkit?{executablePath:process.env.WEBKIT}:{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(5000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    const g=new Game(newGame(413))
    g.jump(-1,0,-190,-120)
    Object.assign(g.s.bag,{wood:200,coin:420,shroom:12,ore:180})
    await page.addInitScript(s=>{if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))},g.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    const panel=page.locator('#panel')
    const button=label=>panel.getByRole('button',{name:label,exact:true})
    const press=label=>mobile?button(label).tap():button(label).click()
    const shot=label=>page.screenshot({path:'test-results/estate-'+label+'-'+width+'.png'})
    async function check(label){
      await shot(label)
      const overflow=await panel.locator('.body,.townContent,.townTabs').evaluateAll(list=>list.map(o=>[o.className,o.scrollWidth,o.clientWidth,o.clientHeight]))
      assert.ok(overflow.length===3&&overflow.every(([,sw,cw,ch])=>sw<=cw+1&&ch>=29),JSON.stringify(overflow))
    }
    const open=async()=>{
      await page.getByText('Continue',{exact:true}).click()
      await page.evaluate(()=>document.fonts.ready)
      await page.keyboard.press('u')
      await page.locator('.townTabs').waitFor()
    }
    await open()
    await panel.getByLabel('Village name').fill('Fox Hollow')
    await press('Build House')
    await press('Build City walls')
    await press('Build Market')
    await check('plots')
    await press('Build Crown Bank')
    await panel.getByLabel('Village name').fill('Moon Vale')
    await press('Rename')
    await press('People')
    await press('Hire villager · 8 crowns')
    await panel.locator('select').first().selectOption('grower')
    await press('Hire villager · 8 crowns')
    await panel.locator('select').last().selectOption('sentry')
    await press('Stock 4 meals · 2 mushrooms')
    await check('roster')
    await press('Ledger')
    await check('ledger')
    await press('Build mode')
    await page.getByRole('button',{name:'Village',exact:true}).click()
    await panel.getByLabel('Village name').waitFor()
    await press('Close')
    await page.waitForTimeout(350)
    await shot('world')
    await page.reload()
    await open()
    await press('People')
    assert.deepEqual(await panel.locator('select').evaluateAll(a=>a.map(s=>s.value)),['grower','sentry'])
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    assert.equal(saved.estates[0].name,'Moon Vale')
    assert.equal(saved.realms[0].d.pantry,4)
    assert.equal(saved.realms[0].d.wall,true)
    assert.ok(saved.estates[0].plots.some(p=>p.kind==='bank'))
    assert.deepEqual(errors,[])
    console.log(engine.name(),width,'build, walls, bank, hiring, assignment, food and reload passed')
  }finally{await browser.close()}
}

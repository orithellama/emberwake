import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

for(const [engine,width,height] of [[chromium,1366,768],[webkit,812,375],[chromium,568,320]]){
  const browser=await engine.launch(engine===webkit?{executablePath:process.env.WEBKIT}:{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>{errors.push(err.message);console.log(err.message)})
    page.setDefaultTimeout(6500)
    const game=new Game(newGame(413))
    game.s.bag.coin=600
    await page.addInitScript(s=>{if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))},game.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    const panel=page.locator('#panel')
    const press=n=>mobile?n.tap():n.click()
    const go=id=>press(panel.locator('.railLink[data-page="'+id+'"]'))
    const check=async name=>{
      const overflow=await panel.evaluate(p=>[p,...p.querySelectorAll('.body,.wireColumns,.wireTicket,.wireListings,.msBook,.msTabs,.msStage,.localTabs')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.clientWidth,n.scrollWidth]))
      await page.screenshot({path:'test-results/'+name+'-'+width+'.png'})
      assert.deepEqual(overflow,[],name+' at '+width+' '+JSON.stringify(overflow))
    }
    await press(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('b')
    for(const id of ['equipment','grimoire','craft','skills','journal','milestones']){
      await go(id)
      await panel.locator('.railLink[aria-current=page][data-page="'+id+'"]').waitFor()
    }
    await check('milestones')
    await go('realm')
    await check('realm-home')
    await press(panel.getByRole('button',{name:'Starwire',exact:true}))
    await panel.locator('.wireListing').first().waitFor()
    await check('starwire')
    await press(panel.getByText('Place buy order',{exact:true}))
    await panel.getByText('Collect',{exact:true}).waitFor()
    await page.reload()
    await press(page.getByText('Continue',{exact:true}))
    await page.keyboard.press('l')
    await press(panel.getByRole('button',{name:'Starwire',exact:true}))
    await press(panel.getByText('Collect',{exact:true}))
    await press(panel.locator('.wireMode').filter({hasText:'Sell'}))
    await press(panel.locator('.wireListing').filter({hasText:'Heartwood'}))
    await press(panel.getByText('Place sell order',{exact:true}))
    await press(panel.getByText('Collect',{exact:true}))
    await press(panel.getByText('History',{exact:true}))
    assert.equal(await panel.locator('.wireReceipt').count(),2)
    const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    assert.equal(s.bag.wood,game.s.bag.wood)
    assert.ok(s.bag.coin<600)
    assert.deepEqual(errors,[])
    console.log(engine.name(),width,'menu links, milestones, trade, save, history passed')
  }finally{await browser.close()}
}

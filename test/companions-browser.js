import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

for(const [engine,width,height] of [[chromium,1366,768],[webkit,812,375],[chromium,568,320]]){
  const browser=await engine.launch(engine===webkit?{executablePath:process.env.WEBKIT}:
    {executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>{errors.push(err.message);console.log(err.message)})
    page.setDefaultTimeout(7000)
    const game=new Game(newGame(413))
    game.s.bag.coin=600
    game.s.armory.owned=Array.from({length:25},(_,id)=>({id,count:2}))
    await page.addInitScript(s=>{if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))},game.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    const panel=page.locator('#panel')
    const press=n=>mobile?n.tap():n.click()
    const button=name=>press(panel.getByRole('button',{name,exact:true}))
    const enter=async()=>{
      await press(page.getByText('Continue',{exact:true}))
      await page.evaluate(()=>document.fonts.ready)
      await page.keyboard.press('n')
      await press(page.locator('#menuIndex [data-target=companions]'))
    }
    const check=async name=>{
      const overflow=await panel.evaluate(p=>[p,...p.querySelectorAll('.body,.petTabs,.stableCard,.stableList,.saddleSlots,.saddleDetails,.saddleLayout')]
        .filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.clientWidth,n.scrollWidth]))
      await page.screenshot({path:'test-results/companions-'+name+'-'+width+'.png'})
      assert.deepEqual(overflow,[],name+' at '+width+' '+JSON.stringify(overflow))
    }
    await enter()
    await check('stable')
    assert.equal(await panel.locator('.stableCard canvas').count(),8)
    await button('Adopt Chestnut horse for 360 crowns')
    await check('party')
    await button('Saddlebags · 0/7')
    await check('bags')
    await button('Gear')
    assert.equal(await panel.locator('.saddleSlot').count(),25)
    await press(panel.locator('.saddleSlot').last())
    await button('Store all')
    await button('Goods')
    await button('Store 1')
    await page.reload()
    await enter()
    await button('Bags')
    await button('Sorrel 2/7')
    await check('withdraw')
    await button('Gear')
    await button('Take all')
    await button('Goods')
    await button('Take 1')
    await button('Party')
    await button('Ride')
    const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    assert.deepEqual(s.companions.roster[0].saddle,{})
    assert.equal(s.bag.potion,2)
    assert.equal(s.armory.owned.find(item=>item.id===24).count,2)
    assert.equal(s.companions.riding,true)
    assert.deepEqual(errors,[])
    console.log(engine.name(),width,'stable, saddlebag scrolling, transfers, save, ride passed')
  }finally{await browser.close()}
}

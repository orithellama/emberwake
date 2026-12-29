import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {rawId} from '../public/harvests.js'

for(const [engine,width,height] of [[chromium,1260,780],[webkit,812,375]]){
  const mobile=engine===webkit
  const browser=await engine.launch(mobile?{executablePath:process.env.WEBKIT}:{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(7000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const g=new Game({...newGame(413),r:1})
    const p=g.s.realms[1].sites[3]
    g.jump(p.i,p.j)
    g.s.bag.wood=3
    g.s.bag[rawId(g.s,'tree')]=4
    g.s.bag[rawId(g.s,'ore')]=2
    await page.addInitScript(s=>localStorage.setItem('emberwake:slot:1',JSON.stringify(s)),g.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await page.getByText('Continue',{exact:true}).click()
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('l')
    await page.getByRole('button',{name:'Local villages',exact:true}).click()
    const panel=page.locator('#panel')
    await panel.getByText('Raid village',{exact:true}).waitFor()
    assert.equal(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.querySelector('.body').scrollWidth<=e.querySelector('.body').clientWidth+1),true)
    await page.screenshot({path:'test-results/villages-'+width+'.png'})
    await panel.getByText(/Sell 1 ·/).first().click()
    await panel.getByText(/Sold Heartwood/).waitFor()
    await panel.getByText(/Build wall/).click()
    await panel.getByText('Walls strengthened.').waitFor()
    await panel.getByText('Raid village',{exact:true}).click()
    await panel.getByText('Attack guards',{exact:true}).click()
    await page.waitForTimeout(460)
    await page.screenshot({path:'test-results/battle-'+width+'.png'})
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    assert.equal(saved.realms[1].sites[3].v.mode,'plunder')
    assert.deepEqual(errors,[])
    console.log(engine.name(),width,'village, import, defense, attack passed')
  }finally{await browser.close()}
}

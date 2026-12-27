import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'

for(const [engine,width,height] of [[chromium,1366,768],[chromium,568,320],[chromium,390,844],[webkit,812,375]]){
  const mobile=width<900
  const browser=await engine.launch(engine===webkit?{executablePath:process.env.WEBKIT}:{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(9000)
    const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    const button=name=>page.getByRole('button',{name,exact:true})
    const press=name=>mobile?button(name).tap():button(name).click()
    const mode=page.locator('.buildMode')
    const game=new Game(newGame(21))
    Object.assign(game.s.bag,{wood:7,flower:2})
    await page.addInitScript(s=>{
      localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },game.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await page.getByText('Continue',{exact:true}).click()
    await page.evaluate(()=>document.fonts.ready)
    if(mobile){
      await press('Menus (N)')
      await press('Domain')
      await press('Build mode')
    }else await page.keyboard.press('z')
    await press('Trail tent')
    const player=height>width?[width*.47,height*.5]:[width*.5,height*.53]
    if(mobile)await page.touchscreen.tap(...player)
    else await page.mouse.move(...player)
    await mode.locator('.campStatus').getByText('Leave room to stand').waitFor()
    assert.ok(await button('Place').isDisabled())
    await press('Find spot')
    await mode.locator('.campPlace:enabled').waitFor()
    await press('Quick camp')
    await mode.locator('.campStatus').getByText(/checkpoint/).waitFor()
    await page.screenshot({path:'test-results/build-quick-'+width+'.png'})
    const clipped=await mode.locator('button,.campHeader,.campPlans').evaluateAll(nodes=>nodes.filter(e=>{
      const r=e.getBoundingClientRect()
      return r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||e.scrollWidth>e.clientWidth+1
    }).map(e=>e.outerHTML.slice(0,90)))
    assert.deepEqual(clipped,[])
    await press('Place')
    await mode.waitFor({state:'detached'})
    const s=await saved()
    assert.deepEqual(s.outposts.map(p=>p.type),['tent','fire'])
    assert.equal(s.bag.wood,0)
    assert.equal(s.bag.flower,0)
    await page.keyboard.press('z')
    await press('Trail tent')
    await mode.locator('.campStatus').getByText(/Need/).waitFor()
    assert.ok(await button('Place').isDisabled())
    await press('Find spot')
    await press('Dismantle')
    await press('Next target')
    await press('Pack up')
    assert.equal((await saved()).outposts.length,1)
    await press('Village')
    await mode.waitFor({state:'detached'})
    await press('Build mode')
    await press('Done')
    await mode.waitFor({state:'detached'})
    if(!mobile){
      for(const key of ['Escape','z']){
        await page.keyboard.press('z')
        await mode.waitFor()
        await page.keyboard.press(key)
        await mode.waitFor({state:'detached'})
        assert.ok(await page.locator('#modal').isHidden())
      }
    }
    assert.deepEqual(errors,[])
    console.log(engine.name(),width,'quick camp, costs, packing, village and exit passed')
  }finally{await browser.close()}
}

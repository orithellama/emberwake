import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {trainCamper} from './estate-fixtures.js'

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
    // World coordinates relative to the player, including rotated portrait mode.
    async function aim(dx,dy){
      const point=await page.locator('#effects').evaluate((c,[dx,dy])=>{
        const r=c.getBoundingClientRect(),u=.5+dx/c.width,v=.53+dy/c.height
        return r.height>r.width?[r.right-v*r.width,r.top+u*r.height]:[r.left+u*r.width,r.top+v*r.height]
      },[dx,dy])
      if(mobile)await page.touchscreen.tap(...point)
      else await page.mouse.click(...point)
    }
    const game=new Game(newGame(21))
    trainCamper(game)
    // A real chopped tree, with a rock next in line and enough to pay for both.
    const stump=game.zone.objects.find(o=>!o.gone&&o.kind==='tree'&&o.x===152)
    const rock=game.zone.objects.find(o=>!o.gone&&o.kind==='rock'&&o.x===68)
    for(let hit=0;hit<stump.hardness;hit++){game.cd=0;game.gather(stump)}
    assert.equal(stump.kind,'stump')
    Object.assign(game.s,{x:stump.x-32,y:stump.y})
    Object.assign(game.s.bag,{wood:7,flower:2,coin:8})
    await page.addInitScript(s=>{
      if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },game.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await page.getByText('Continue',{exact:true}).click()
    await page.evaluate(()=>document.fonts.ready)
    if(mobile){
      await press('Menus (N)')
      await press('Realm overview')
      await press('Build camp')
    }else await page.keyboard.press('z')
    await mode.getByRole('button',{name:'Camp',exact:true,pressed:true}).waitFor()
    await press('Trail tent')
    await aim(0,0)
    await mode.locator('.campStatus').getByText('Leave room to stand').waitFor()
    assert.ok(await button('Place').isDisabled())
    await aim(18,-32)
    await mode.locator('.campPlace:enabled').waitFor()
    assert.equal((await saved()).bag.wood,7,'Aiming a tent must not spend materials')
    await press('Quick camp')
    await press('Find spot')
    await mode.locator('.campPlace:enabled').waitFor()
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
    await press('Find spot')
    await mode.locator('.campStatus').getByText(/Need/).waitFor()
    assert.ok(await button('Place').isDisabled())
    await press('Dismantle')
    await press('Next target')
    await press('Pack up')
    const beforeMove=await saved()
    assert.equal(beforeMove.outposts.length,1)
    await press('Move')
    await press('Find spot')
    await mode.locator('.campPlace:enabled').waitFor()
    assert.deepEqual((await saved()).outposts,beforeMove.outposts,'Preview must leave the original in place')
    await press('Move here')
    const moved=await saved()
    assert.equal(moved.outposts.length,1)
    assert.equal(moved.outposts[0].type,beforeMove.outposts[0].type)
    assert.notDeepEqual([moved.outposts[0].x,moved.outposts[0].y],[beforeMove.outposts[0].x,beforeMove.outposts[0].y])
    assert.deepEqual(moved.bag,beforeMove.bag)
    await press('Settlement')
    await mode.locator('[data-plan="house"]').waitFor()
    await press('Camp')
    await mode.locator('[data-plan="tent"]').waitFor()
    await press('Settlement')
    await press('Manage')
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
    await page.keyboard.press('z')
    await press('Clear land')
    await button('Pay 3').waitFor()
    await press('Next target')
    await button('Pay 5').waitFor()
    // Clicking the stump selects it. The cost is only paid at the toolbar.
    await aim(32,-5)
    await button('Pay 3').waitFor()
    assert.equal((await saved()).bag.coin,8)
    assert.equal((await saved()).changes[stump.id].returnAt,game.s.huntTime+15*60)
    await page.screenshot({path:'test-results/build-clear-'+width+'.png'})
    await press('Pay 3')
    await mode.locator('.campPlace:disabled').waitFor()
    assert.equal((await saved()).bag.coin,5)
    assert.equal((await saved()).changes[stump.id],2)
    await press('Done')
    await page.reload()
    await page.getByText('Continue',{exact:true}).click()
    await page.keyboard.press('z')
    await press('Clear land')
    await press('Pay 5')
    await mode.locator('.campPlace:disabled').waitFor()
    await press('Next target')
    await mode.locator('.campPlace:disabled').waitFor()
    const cleared=await saved()
    assert.equal(cleared.bag.coin,0)
    assert.equal(cleared.changes[stump.id],2)
    assert.equal(cleared.changes[rock.id],2)
    await press('Done')
    assert.deepEqual(errors,[])
    console.log(engine.name(),width,'preview, quick camp, moving, packing, mode switching and paid land clearing passed')
  }finally{await browser.close()}
}

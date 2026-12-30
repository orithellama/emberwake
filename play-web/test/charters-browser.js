import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {openSite} from './estate-fixtures.js'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  for(const [width,height] of [[1366,768],[568,320]]){
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(5000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    const g=new Game(newGame(413))
    g.s.journey.rep.thorns=35
    openSite(g,210)
    Object.assign(g.s.bag,{wood:200,coin:4000,ore:180})
    g.s.professions.construction=skillThreshold(25)
    await page.addInitScript(s=>{
      if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },g.s)
    const panel=page.locator('#panel'),mode=page.locator('.buildMode')
    const button=(name,parent=panel)=>parent.getByRole('button',{name,exact:true})
    const press=async(name,parent)=>mobile?button(name,parent).tap():button(name,parent).click()
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    async function open(){
      await page.getByText('Continue',{exact:true}).click()
      await page.evaluate(()=>document.fonts.ready)
      await page.keyboard.press('u')
      await page.locator('.townTabs').waitFor()
    }
    async function place(name){
      await press('Build '+name)
      await press('Find spot',mode)
      await mode.locator('.campPlace:enabled').waitFor()
      await press('Place',mode)
      await mode.locator('.campStatus').getByText(name+' built',{exact:false}).waitFor()
      await press('Manage',mode)
    }
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await open()
    await press('Back to Realm')
    assert.equal(await panel.locator('.landChoice').count(),2)
    await page.screenshot({path:'test-results/realm-home-'+width+'.png'})
    await press('Set respawn')
    await panel.getByText('Landing site',{exact:true}).waitFor()
    await press('Back to Realm')
    await press('Start settlement')
    await panel.getByText('1 · Buy a land deed').waitFor()
    await page.screenshot({path:'test-results/realm-start-'+width+'.png'})
    await press('Buy deed')
    assert.equal((await save()).bag.coin,3500)
    await press('Back to Realm')
    await press('Plan first house')
    await panel.getByLabel('Settlement name').fill('Ash Hill')
    await place('House')
    assert.ok(await button('Upgrade').isDisabled())
    assert.ok(await button('Build Market').isDisabled())
    await place('Well')
    await press('Upgrade')
    assert.ok(await button('Build Market').isEnabled())
    assert.equal((await save()).realms[0].d.charter,2)
    await page.reload()
    await open()
    await panel.getByText('Ash Hill · Hamlet').waitFor()
    assert.ok(await button('Build Market').isEnabled())
    assert.deepEqual(await panel.locator('.body,.townContent,.townTabs').evaluateAll(nodes=>
      nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[])
    await press('Back to Realm')
    assert.ok(await button('Manage settlement').isVisible())
    await press('Growth')
    assert.equal(await panel.locator('.growthPath .upcoming strong').innerText(),'Village')
    await press('Projects')
    await panel.getByText('Settlement projects',{exact:true}).waitFor()
    await press('Management')
    await panel.getByText('Household',{exact:true}).waitFor()
    await press('Stages')
    await press('Public works')
    await panel.getByText('Public works · Construction',{exact:false}).waitFor()
    await press('War & peace')
    await panel.getByText(/A treaty ends the war/).waitFor()
    await press('Trade & relief')
    await panel.getByText('Trade routes & relief',{exact:true}).waitFor()
    await press('Roads')
    await panel.getByText('Roads & patrols',{exact:true}).waitFor()
    await panel.getByText(/Reach Village and build/).waitFor()
    // Return with a village depot, guards and enough standing for a pact.
    const village=await save()
    const court=village.realms[0]
    Object.assign(court.d,{charter:3,depot:true,guard:1,barracks:true})
    court.rep=42
    await page.addInitScript(s=>localStorage.setItem('emberwake:slot:1',JSON.stringify(s)),village)
    await page.reload()
    await open()
    await press('Back to Realm')
    await press('War & aid')
    await press('Roads')
    const route=button('Route · 9').nth(3)
    if(mobile)await route.tap()
    else await route.click()
    await press('Build road')
    await press('Agreement · 18')
    await press('Send guard')
    const v=(await save()).realms[0].sites[3].v
    assert.ok(v.patrol&&v.agreement&&v.road)
    await press('World map')
    await panel.locator('canvas:visible').first().waitFor()
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Deed, placement, charter and public works passed at',width)
  }
}finally{await browser.close()}

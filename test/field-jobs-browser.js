import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {fish,fishingTick} from '../public/fishing.js'
import {fieldJobs} from '../public/field-jobs.js'

for(const [engine,width,height] of [[chromium,1280,720],[webkit,568,320]]){
  const touch=width<900
  const executablePath=engine===chromium?process.env.CHROMIUM:process.env.WEBKIT
  const browser=await engine.launch({executablePath,args:touch?[]:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    const slot='emberwake:slot:1',g=new Game(newGame(413))
    g.jump(0,0,63,58)
    for(let c=0;c<3;c++)assert.ok(fish(g))
    fishingTick(g,120)
    for(let c=0;c<3;c++)assert.ok(fish(g))
    assert.ok(fish(g))
    fishingTick(g,120)
    g.s.bag.wood=2
    g.s.bag.ore=1
    g.jump(...g.goals.village)
    const expected=g.s.bag.coin+fieldJobs(g)[0].coin
    await page.addInitScript(([slot,s])=>{
      if(!localStorage.getItem(slot))localStorage.setItem(slot,JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },[slot,g.s])
    const click=el=>touch?el.tap():el.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const shot=name=>page.screenshot({path:'test-results/field-'+name+'-'+width+'.png'})
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await press('Continue')
    await page.keyboard.press('j')
    await press('Field jobs')
    await shot('jobs')
    await press('Deliver fish')
    await page.waitForFunction(([slot,n])=>JSON.parse(localStorage.getItem(slot)).bag.coin===n,[slot,expected])
    await press('Close')
    await page.keyboard.press('b')
    await press('Fish')
    await press('Ditch rod')
    await page.getByText('Fish on the hook',{exact:false}).waitFor()
    await shot('ditch')
    await press('Keep rod')
    await press('Ditch rod')
    await press('Ditch rod')
    await shot('replacement')
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).fishing.lost===1,slot)
    await page.reload()
    await press('Continue')
    await page.keyboard.press('b')
    await press('Fish')
    await press('Craft replacement')
    const save=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot)
    assert.deepEqual([save.bag.wood,save.bag.ore,save.fishing.lost,save.fishing.lines.length],[0,0,0,0])
    await press('Catch')
    await shot('catch')
    await press('Local fish')
    await page.locator('.fishHabitat').selectOption({label:'Rainforest rivers · 0/4'})
    await page.getByText('Monsoon arapaima',{exact:false}).waitFor()
    await shot('journal')
    await press('Close')
    await page.keyboard.press('k')
    await press('Gathering')
    await click(page.locator('[data-skill=woodcutting]'))
    await press('Workshop')
    assert.equal(await page.getByRole('button',{name:'Lesson'}).count(),0)
    assert.ok(await page.getByRole('button',{name:'Split timber'}).isDisabled())
    await shot('workshop')
    assert.deepEqual(errors,[])
    console.log('Field jobs, hand-in, habitat journal and workshop passed',width)
  }finally{await browser.close()}
}

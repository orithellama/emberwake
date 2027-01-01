import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {encounterSites} from '../public/encounter-sites.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  for(const width of [1280,844]){
    const errors=[],page=await browser.newPage({viewport:{width,height:width===1280?760:390},hasTouch:width===844})
    page.setDefaultTimeout(7500)
    page.on('pageerror',e=>errors.push(e.message))
    const g=new Game({...newGame(413),level:43})
    const site=encounterSites(g.s).find(p=>p.kind==='pirates')
    g.jump(site.i,site.j,3,18)
    g.s.hp=g.max
    await page.addInitScript(s=>{
      localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },g.s)
    await page.goto(url)
    const button=name=>page.getByRole('button',{name,exact:true})
    await button('Continue').click()
    await page.locator('#minimap').waitFor({state:'visible'})
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:'test-results/raid-port-'+width+'.png'})
    await page.keyboard.press('j')
    await button('Quest log').click()
    const job=page.locator('.logChoice').filter({hasText:'The last light'})
    await job.click()
    assert.match(await page.locator('.logPage').innerText(),/Recover the chart/)
    await page.screenshot({path:'test-results/raid-log-'+width+'.png'})
    await button('Open map').click()
    if(width<900)await button('Layers').click()
    const layer=page.locator('[data-layer="raids"]')
    await layer.locator('..').locator('button').last().click()
    assert.match(await page.locator('.atlasRegion').innerText(),/Bandit camp/)
    await page.screenshot({path:'test-results/raid-map-'+width+'.png'})
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}

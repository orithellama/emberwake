import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {Game,newCampaign} from '../public/game.js'
import {guildQuests,guildRecipes} from '../public/guild-data.js'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  for(const [width,height] of [[1366,768],[568,320]]){
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    const g=new Game(newCampaign(413))
    g.s.workshop.cowhide=2
    g.s.bag.flower=2
    await page.addInitScript(s=>{
      if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },g.s)
    const panel=page.locator('#panel'),list=panel.locator('.guildStage .logChoice')
    const button=name=>panel.getByRole('button',{name,exact:true})
    const press=async name=>mobile?button(name).tap():button(name).click()
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await page.getByText('Continue',{exact:true}).click()
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('j')
    await press('Guild quests')
    assert.equal(await list.count(),guildQuests.length)
    await press('Accept quest')
    await press('Active')
    assert.equal(await list.count(),1)
    assert.equal(await panel.locator('.guildWiki').getAttribute('target'),'_blank')
    await press('Quests')
    assert.equal(await list.count(),guildQuests.length)
    if(process.env.SCREENSHOTS)await page.screenshot({path:'test-results/guild-'+width+'.png'})
    await press('Pin East Pasture')
    assert.equal((await save()).pin.i,1)
    await page.keyboard.press('c')
    await press('Guild quests')
    await press('Workshop')
    assert.equal(await list.count(),guildRecipes.length)
    await press('Make one')
    assert.equal((await save()).workshop.leather,1)
    await panel.getByLabel('Filter guild entries').selectOption('tailoring')
    assert.equal(await list.count(),guildRecipes.filter(r=>r.skill==='tailoring').length)
    await panel.locator('[data-guild=chaps]').click()
    assert.equal(await button('Make one').isDisabled(),true)
    await press('View quest')
    assert.equal(await panel.locator('.guildWiki').getAttribute('href'),'./wiki.html?category=Quests&series=Guild#guild-quest-hide')
    assert.deepEqual(await panel.locator('.guildStage,.guildStage .logList,.guildStage .logScroll,.guildStage .logActions').evaluateAll(nodes=>
      nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[])
    if(!mobile)for(const [area,i,j] of [['pasture',1,0],['copper',-1,0],['iron',0,1]]){
      g.jump(i,j)
      const scene=await browser.newPage({viewport:{width,height},serviceWorkers:'block'})
      scene.on('pageerror',e=>errors.push(e.message))
      await scene.addInitScript(s=>{
        localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
        localStorage.setItem('ember:muted','true')
      },g.s)
      await scene.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
      await scene.getByText('Continue',{exact:true}).click()
      await scene.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
      if(process.env.SCREENSHOTS)await scene.screenshot({path:'test-results/guild-'+area+'.png'})
      await scene.close()
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Journal, pin, workshop, filters and quest links passed at',width)
  }
}finally{await browser.close()}

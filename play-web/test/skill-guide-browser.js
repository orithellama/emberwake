import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {skillRows} from '../public/skill-panel.js'
import {skillUnlocks} from '../public/skill-unlocks.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
for(const [engine,width,height,touch] of [[chromium,1440,900,false],[chromium,1024,768,true],[chromium,568,320,true],[webkit,812,375,true]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT})
  try{
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
    page.setDefaultTimeout(7000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const game=new Game(newGame(413))
    game.train('magic',skillThreshold(7)+35)
    game.train('astronomy',skillThreshold(99))
    const {s}=game
    s.bag.wood=6
    const at=css=>page.locator(css)
    const click=b=>touch?b.tap():b.click()
    const press=name=>click(at('#panel').getByRole('button',{name,exact:true}))
    const shot=tag=>page.screenshot({path:'test-results/level-guide-'+tag+'-'+width+'.png'})
    const check=async()=>{
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('#panel,.skillStage,.skillDetail,.levelGuide,.levelTools,.levelTabs,.levelList,.levelEntry,.skillActions,.skillTop,.skillNotes,.skillTile,.skillFilters')]
        .filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.clientWidth,el.scrollWidth]))
      assert.deepEqual(overflow,[],width+'  '+JSON.stringify(overflow))
      assert.ok(await at('.levelList').evaluate(el=>el.clientHeight>=90))
    }
    await page.addInitScript(s=>localStorage.setItem('emberwake:slot:1',JSON.stringify(s)),s)
    await page.goto(url)
    await click(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    await click(at('#player'))
    await shot('skills')
    await click(at('[data-skill=magic]'))
    await shot('magic')
    await check()
    assert.equal(await at('.levelEntry').count(),99)
    assert.equal(await at('.levelEntry[data-status=Earned]').count(),6)
    assert.equal(await at('.levelEntry[aria-current=step]').getAttribute('data-level'),'7')
    assert.equal(await at('.levelEntry[data-status=Locked]').count(),92)
    await press('81–99')
    assert.ok(await at('.levelList').evaluate(el=>el.scrollTop>100))
    await at('.levelEntry[data-level="99"]').scrollIntoViewIfNeeded()
    await shot('mastery')
    assert.match(await at('.levelEntry[data-level="99"]').innerText(),/460,992 XP/)
    await press('My level')
    assert.ok(await at('.levelList').evaluate(el=>Math.abs(el.scrollTop-el.querySelector('[aria-current=step]').offsetTop)<8))
    await press('Unlocks only')
    assert.equal(await at('.levelEntry:not(:has(.levelReward))').count(),0)
    await press('All skills')
    assert.equal(await at('.skillTile[aria-pressed=true]').getAttribute('data-skill'),'magic')
    await press('Gathering')
    await click(at('[data-skill=mining]'))
    await press('Workshop')
    await press('Mining level guide')
    assert.equal(await at('.skillSummary h3').innerText(),'Mining')
    await press('All skills')
    await click(at('[data-skill=astronomy]'))
    assert.equal(await at('.levelEntry[aria-current=step]').getAttribute('data-level'),'99')
    assert.equal(await at('.levelEntry[data-status=Locked]').count(),0)
    await check()
    if(!touch){
      await press('All skills')
      for(const t of skillRows(s)){
        await click(at('[data-skill='+t.id+']'))
        assert.equal(await at('.levelReward').count(),skillUnlocks(t).length)
        assert.equal(await at('.levelEntry').count(),99)
        await check()
        if(t.quest){
          await press('Activities')
          assert.ok((await at('[data-activity]').count())>=2)
          assert.match(await at('.skillActivities').innerText(),new RegExp(t.quest))
          await check()
        }
        await press('All skills')
      }
    }else await press('All skills')
    await click(at('[data-skill=fletching]'))
    await press('Activities')
    await check()
    await press('Cut arrows')
    assert.match(await at('.skillLifetime').innerText(),/12 total XP/)
    assert.match(await at('.skillActivities').innerText(),/1\/5/)
    await check()
    for(let i=0;i<4;i++)await press('Cut arrows')
    await press('Claim Feather knife')
    assert.match(await at('.skillNotes').innerText(),/Feather knife · Equipped/)
    await check()
    await press('Levels 1–99')
    assert.equal(await at('.levelEntry').count(),99)
    await press('All skills')
    await click(at('[data-skill=construction]'))
    await check()
    await press('Saw braces')
    assert.equal(await at('.guildTool h3').innerText(),'Saw braces')
    assert.match(await at('.guildTool small').innerText(),/Construction 1/)
    await click(at('#panel header .close'))
    await click(at('#player'))
    await click(at('[data-skill=construction]'))
    await press('Public works')
    await at('#panel').getByText('Public works · Construction 1',{exact:true}).waitFor()
    await at('#panel').getByText(/52 Construction XP/).first().waitFor()
    assert.deepEqual(errors,[])
    console.log('Skill guide, XP, unlocks, workshop and navigation passed',width)
  }finally{await browser.close()}
}

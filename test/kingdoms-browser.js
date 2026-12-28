import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {campaign,campaignTitle,engineStep} from '../public/kingdoms.js'
import {chapter} from '../public/campaign.js'
import {enterPlanet} from '../public/frontier.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  for(const [width,height] of [[1366,768],[740,360]]){
    const touch=width<1000
    const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>{errors.push(err.message);console.error(err.stack)})
    page.setDefaultTimeout(5000)
    const click=b=>touch?b.tap():b.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    const shot=tag=>page.screenshot({path:'test-results/kingdoms-'+tag+'-'+width+'.png'})
    const key=k=>page.keyboard.press(k)
    const play=async state=>{
      if(state)await page.goto(url+'wiki.html')
      if(state)await page.evaluate(s=>localStorage.setItem('emberwake:slot:1',JSON.stringify(s)),state)
      await page.goto(url)
      await press(state?'Continue':'New Game')
      await page.evaluate(()=>document.fonts.ready)
    }
    try{
      await play()
      assert.equal((await read()).journey.step,0)
      await key('j')
      await page.locator('.logStage[data-mode=saga]').waitFor()
      await page.getByText(campaignTitle,{exact:true}).first().waitFor()
      assert.equal(await page.locator('.logTabs').getByRole('button',{name:'Story',exact:true}).count(),1)
      await shot('story')
      await click(page.getByText('King’s ransom',{exact:true}))
      await press('Accept job')
      assert.equal((await read()).journey.orders.active,0)
      await click(page.locator('.logChoice').first())
      await press('Show on map')
      await page.locator('#modal[data-panel=map]').waitFor()
      await press('Galaxy')
      assert.equal(await page.locator('.atlasPlanet.sealed').count(),19)
      await click(page.locator('[data-destination=realm1]'))
      assert.match(await page.locator('.atlasRouteNote').innerText(),/Finish Act I/)
      await press('Close')
      const g=new Game({...newGame(413),journey:{step:0}})
      const o=g.zone.objects.find(o=>o.saga)
      Object.assign(g.s,{x:o.x,y:o.y+4})
      await play(g.s)
      await key('e')
      await page.getByText('Nine days',{exact:true}).first().waitFor()
      await shot('choice')
      await press('Hide her in the mail · Thornbound')
      await page.getByText(/A sneeze comes from the mail sack/).first().waitFor()
      await press('Continue')
      const s=await read()
      assert.equal(s.journey.step,1)
      assert.equal(s.journey.rep.thorns,12)
      const defense=new Game(s)
      defense.jump(...chapter(defense).pos)
      await play(defense.s)
      await page.waitForTimeout(300)
      await shot('defence')
      await key('j')
      await press('Quest log')
      await page.getByText('Main quest',{exact:true}).first().waitFor()
      await press('Close')
      const stealth=new Game({...newGame(413),journey:{step:campaign.findIndex(e=>e.stealth)}})
      stealth.jump(...chapter(stealth).pos)
      await play(stealth.s)
      await page.waitForTimeout(250)
      await shot('patrol')
      const repaired=new Game({...newGame(414),journey:{step:engineStep}})
      repaired.s.gear.warp=1
      repaired.s.progress[0].boss=true
      await play(repaired.s)
      await key('m')
      await press('Galaxy')
      assert.equal(await page.locator('.atlasPlanet.sealed').count(),18)
      assert.equal(await page.locator('.atlasPlanet[aria-pressed=true]').getAttribute('data-destination'),'realm1')
      await shot('chart')
      await press('Close')
      const offworld=new Game({...newGame(414),journey:{step:campaign.findIndex(e=>e.world===19)},inOrbit:true,space:{planets:{15:{}}}})
      offworld.s.inOrbit=true;offworld.s.gear.warp=1;offworld.s.progress[0].boss=true
      assert.ok(enterPlanet(offworld.s,{kind:'planet',index:15,name:'Neon Meridian'}))
      await play(offworld.s)
      await key('j')
      await page.locator('.logStage[data-mode=saga]').waitFor()
      await shot('neon')
      await press('Quest log')
      await page.getByText(campaignTitle,{exact:true}).first().waitFor()
      await page.getByText('The last train',{exact:true}).first().waitFor()
      assert.equal(await page.locator('.logList').getByText('Main quest',{exact:true}).count(),1)
      await press('Planet survey')
      await press('Quest log')
      await page.locator('.logStage[data-mode=journal]').waitFor()
      assert.match(await page.locator('.logChoice[aria-pressed=true]').innerText(),/The last train/)
      await press('Story')
      await page.getByText('The fare',{exact:true}).first().waitFor()
      await press('Close')
      const veteran=new Game(newGame(77)).s
      delete veteran.journey
      veteran.saga={active:true}
      veteran.gear.warp=1
      veteran.bag.coin=789
      await play(veteran)
      await key('j')
      await page.locator('.logStage[data-mode=saga]').waitFor()
      await page.getByText(campaignTitle,{exact:true}).first().waitFor()
      await page.getByText('Nine days',{exact:true}).first().waitFor()
      assert.equal(await page.getByRole('button',{name:/New campaign|Begin campaign|Pause story|Start story mode/}).count(),0)
      await press('Quest log')
      await press('View chapter')
      await page.locator('.logStage[data-mode=saga]').waitFor()
      await press('Close')
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')).journey?.step===0)
      const migrated=await read()
      assert.equal(migrated.saga,undefined)
      assert.equal(migrated.bag.coin,789)
      assert.equal(migrated.seed,77)
      await key('m')
      await press('Galaxy')
      assert.equal(await page.locator('.atlasPlanet.sealed').count(),19)
      await press('Close')
      await page.goto(url+'wiki.html#guide-kingdoms')
      await page.getByRole('heading',{name:'The Kingdoms That Time Forgot',exact:true}).waitFor()
      await page.goto(url+'wiki.html#chief-mammoth')
      await page.getByRole('heading',{name:'The Frozen Mammoth',exact:true}).waitFor()
      assert.deepEqual(errors,[])
      console.log('Verified one campaign across new and imported saves, choices, journal, defence and survey at',width)
    }catch(error){
      await shot('error')
      console.error((await page.locator('body').innerText()).slice(-850))
      throw error
    }finally{await page.close()}
  }
}finally{await browser.close()}

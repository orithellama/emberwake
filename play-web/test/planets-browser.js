import {campaign} from '../public/kingdoms.js'
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {enterPlanet,biomes} from '../public/frontier.js'
import {Expedition} from '../public/space.js'
import {contactInfo} from '../public/first-contact.js'
import {surveys} from '../public/starfields.js'
import {frontierPacks} from '../public/frontier-ecology.js'

for(const [engine,width,height,index] of [[chromium,568,320,7],[webkit,812,375,5],[chromium,1280,720,2],[chromium,844,390,3],[chromium,844,390,15]]){
  const mobile=width<900
  const executablePath=engine===chromium?process.env.CHROMIUM:process.env.WEBKIT
  const browser=await engine.launch({executablePath,args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
  try{
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    const slot='emberwake:slot:1',game=new Game(newGame(413)),{s}=game
    s.journey.step=campaign.length
    s.gear.warp=1
    s.progress[0].boss=true
    s.inOrbit=true
    const run=new Expedition(game)
    const target=run.bodies.find(o=>o.id==='planet'+index),b=biomes[index]
    if(b.theme==='Gas'){
      assert.equal(enterPlanet(s,target),false)
      s.space.kit.mask=true
    }
    assert.ok(enterPlanet(s,target))
    const offer=contactInfo(new Game(s))
    s.bag[offer.item.id]=offer.need
    await page.addInitScript(([slot,s])=>{
      if(!localStorage.getItem(slot))localStorage.setItem(slot,JSON.stringify(s))
      localStorage.setItem('ember:muted','true')
    },[slot,s])
    const click=el=>mobile?el.tap():el.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const shot=name=>page.screenshot({path:'test-results/planets-'+b.theme.toLowerCase()+'-'+name+'-'+width+'.png'})
    const survey=page.locator('.fieldSurvey')
    const resume=async()=>{
      await press('Continue')
      await page.locator('#location').filter({hasText:target.name}).waitFor()
      if(b.theme==='Gas')await page.locator('#buff:has-text("Gas mask")').waitFor()
    }
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await resume()
    await page.waitForTimeout(500)
    await shot('terrain')
    await page.keyboard.press('j')
    await press('Quest log')
    await press('Planet survey')
    await survey.getByText('Survey · 0/3',{exact:true}).waitFor()
    assert.ok(await page.locator('#panel .body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Survey fits the panel width')
    const text=await survey.innerText()
    for(const name of [target.name,surveys[index].type,b.hazard,b.tip,b.town,...frontierPacks[index].map(o=>o.name)])assert.ok(text.includes(name),name)
    assert.doesNotMatch(text,/undefined|NaN|\[object Object\]/)
    await shot('journal')
    await press('Scan')
    await survey.getByText('Survey · 1/3',{exact:true}).waitFor()
    await press('First contact')
    await survey.getByText(offer.envoy.name,{exact:true}).waitFor()
    await press('Answer signal')
    assert.ok(await page.locator('#panel .body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Contact fits the panel width')
    await shot('first-contact')
    await press('Give '+offer.need+' × '+offer.item.name)
    await press('Sign supply pact')
    await survey.getByText('Request fulfilled',{exact:true}).waitFor()
    await press('Back to survey')
    await click(survey.getByRole('button',{name:'Pin'}).first())
    await page.waitForFunction(([k,i])=>{
      const s=JSON.parse(localStorage.getItem(k))
      return s.frontier===i&&s.space.planets[i].contact?.pact==='supply'&&s.space.planets[i].survey===1&&s.pin?.title==='Cave entrance'
    },[slot,index])
    await page.reload()
    await resume()
    await click(page.locator('#quest'))
    await press('Quest log')
    await press('Planet survey')
    await survey.getByText('Survey · 1/3',{exact:true}).waitFor()
    await survey.getByText('Recorded',{exact:true}).waitFor()
    if(b.findings)await survey.getByText(b.findings[0],{exact:true}).waitFor()
    await press('First contact')
    await survey.getByText(offer.envoy.supply,{exact:false}).waitFor()
    await press('Back to survey')
    const map=survey.getByRole('button',{name:'World map'})
    await map.scrollIntoViewIfNeeded()
    if(mobile)await shot('controls')
    await click(map)
    await page.locator('#modal[data-panel="map"]').waitFor()
    assert.deepEqual(errors,[])
    console.log(b.theme,target.name,'survey, pin, reload and world map passed',width)
  }finally{await browser.close()}
}

import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'

for(const [engine,width,height] of [[chromium,1366,768],[webkit,740,360]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT})
  try{
    const mobile=engine===webkit
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(7000)
    const game=new Game(newGame(413))
    const {x,y}=game.target()
    Object.assign(game.s,{x,y:y+5})
    Object.assign(game.s.bag,{ironbark:2,wood:8,ore:20,sunamber:6,crystal:6})
    game.s.skill.craft=skillThreshold(4)
    game.s.money.bloom=12
    await page.addInitScript(state=>localStorage.setItem('emberwake:slot:1',JSON.stringify(state)),game.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    const click=b=>mobile?b.tap():b.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    const shot=tag=>page.screenshot({path:'test-results/throne-'+tag+'-'+width+'.png'})
    await click(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('e')
    await page.getByRole('heading',{name:'Nine days',exact:true}).waitFor()
    await shot('court')
    await press('Hide her in the mail · Thornbound')
    await press('Continue')
    assert.equal((await read()).journey.choices.child,'hide')
    await page.keyboard.press('j')
    await page.locator('.logStage[data-mode=saga]').waitFor()
    await shot('journal')
    await press('Show on map')
    await page.locator('#modal[data-panel=map]').waitFor()
    await press('Close')
    await page.keyboard.press('c')
    await press('Field gear')
    await click(page.locator('.panelChoice').filter({hasText:'Bark splitter'}))
    await shot('workshop')
    await press('Craft item')
    assert.equal((await read()).gear.kit_forest,1)
    await press('Planet relics')
    await press('Craft item')
    const state=await read()
    assert.equal(state.gear.resonator_0,1)
    assert.equal(state.money.bloom,0)
    assert.deepEqual(errors,[])
    console.log('Verified story choice, atlas and both forms of crafting at',width)
  }finally{await browser.close()}
}

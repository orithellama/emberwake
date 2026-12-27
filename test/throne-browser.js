import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {mission} from '../public/saga.js'

for(const [engine,width,height] of [[chromium,1366,768],[webkit,740,360]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT})
  try{
    const mobile=engine===webkit
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    page.setDefaultTimeout(7000)
    const game=new Game({...newGame(413),saga:{active:true}})
    game.p.letter=true
    game.jump(...mission(game).pos)
    const {x,y}=game.target()
    Object.assign(game.s,{x,y:y+5})
    Object.assign(game.s.bag,{ironbark:2,wood:8,ore:8,sunamber:3})
    game.s.money.bloom=4
    await page.addInitScript(state=>localStorage.setItem('emberwake:slot:1',JSON.stringify(state)),game.s)
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    const click=b=>mobile?b.tap():b.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    const shot=tag=>page.screenshot({path:'test-results/throne-'+tag+'-'+width+'.png'})
    await click(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('e')
    await page.getByText('Trust the king',{exact:true}).waitFor()
    await shot('court')
    await press('Follow the elf')
    await press('Continue')
    assert.equal((await read()).saga.banner,'thorns')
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

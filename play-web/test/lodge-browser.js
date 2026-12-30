import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {contracts,stories,patterns,pets} from '../public/lodge-data.js'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  for(const [width,height] of [[1366,768],[568,320]]){
    const mobile=width<900
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(5500)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    const {s}=new Game(newGame(413))
    s.ledger.scales[0]=28
    s.ledger.notes.woodcutting=1
    s.skill.wood=skillThreshold(18)
    s.bag.wood=2
    await page.addInitScript(state=>{
      localStorage.setItem('emberwake:slot:1',JSON.stringify(state))
      localStorage.setItem('ember:muted','true')
    },s)
    const panel=page.locator('#panel'),list=panel.locator('.lodgeStage .logChoice')
    const press=async name=>{
      const button=panel.getByRole('button',{name,exact:true})
      return mobile?button.tap():button.click()
    }
    const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await page.getByText('Continue',{exact:true}).click()
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('j')
    await press('Guild quests')
    await press('Hunter lodge')
    assert.equal(await list.count(),contracts.length)
    await press('Hunt on Bloomreach')
    assert.equal((await save()).ledger.warrant.id,'patrol')
    for(const [tab,n] of Object.entries({Stories:stories.length,Diaries:20,Maps:1,Trophies:pets.length,Patterns:patterns.length})){
      await press(tab)
      assert.equal(await list.count(),n)
      if(tab==='Stories'){
        await press('Begin story')
        assert.equal((await save()).ledger.stories.lighthouse.step,0)
      }else if(tab==='Trophies'){
        await press('Hatch Bramble')
        assert.equal((await save()).companions.active,'briarling')
      }else if(tab==='Patterns'){
        await press('Craft')
        assert.equal((await save()).workshop.planks,14)
      }
      assert.deepEqual(await panel.locator('.lodgeStage,.lodgeStage .logList,.lodgeStage .logScroll,.lodgeStage .logActions').evaluateAll(nodes=>
        nodes.filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[],tab+' at '+width+'px')
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Hunter lodge flow passed at '+width+' × '+height)
  }
}finally{await browser.close()}

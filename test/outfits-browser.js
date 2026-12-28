import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
for(const [engine,width,height,touch] of [[chromium,1440,900,false],[chromium,1366,1024,true],[webkit,1024,768,true],[chromium,568,320,true],[chromium,390,844,true]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT})
  try{
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
    page.setDefaultTimeout(6500)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    const game=new Game(newGame(413)),s=game.s
    s.level=20
    s.skill.craft=skillThreshold(10)
    s.skill.wood=skillThreshold(25)
    s.bag.wood=4
    game.train('magic',skillThreshold(72))
    game.train('smithing',skillThreshold(8))
    s.armory.stock[10]=100
    Object.assign(s.bag,{coin:3000,crystal:60})
    Object.assign(s.drops,{resin:10,starheart:10,pearl:10})
    await page.addInitScript(s=>localStorage.setItem('emberwake:slot:1',JSON.stringify(s)),s)
    const click=b=>touch?b.tap():b.click()
    const at=css=>page.locator(css)
    const pick=(css,name)=>click(at(css).getByText(name,{exact:true}))
    const shot=name=>page.screenshot({path:'test-results/outfits-'+name+'-'+width+'.png'})
    const layout=async()=>{
      const p=await at('#panel').boundingBox()
      if(touch)assert.ok(Math.abs(p.width-width)<1&&Math.abs(p.height-height)<1,JSON.stringify(p))
      else assert.ok(p.height>682&&p.height<height,JSON.stringify(p))
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('.smithBody,.outfitChoice,.packStage,.packDetail,.gearCompare,.gearChange')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>[n.className,n.clientWidth,n.scrollWidth]))
      assert.deepEqual(overflow,[])
    }
    await page.goto(url)
    await click(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('g')
    await pick('.packFilters','Forge')
    await pick('.forgeModes','Outfits')
    await pick('.outfitRanks','Death')
    await shot('death')
    await layout()
    const previews=await at('.outfitRoles canvas').evaluateAll(nodes=>nodes.map(c=>c.toDataURL()))
    assert.equal(new Set(previews).size,5)
    assert.match(await at('.smithBody').innerText(),/Robes of Death/)
    await pick('.outfitParts','Wand')
    assert.match(await at('.gearLock').innerText(),/Magic 84/)
    await pick('.outfitParts','Torso')
    await click(at('.smithBody .actions button'))
    assert.match(await at('.packDetail').innerText(),/Robes of Death/)
    await pick('.packDetail','Equip')
    await pick('.packFilters',/Equipped/)
    await shot('worn')
    await layout()
    await page.keyboard.press('Escape')
    await page.keyboard.press('b')
    await layout()
    await shot('bag')
    await page.keyboard.press('Escape')
    await page.keyboard.press('k')
    await click(at('[data-skill=magic]'))
    await click(page.getByRole('button',{name:'Preview Last Whisper'}))
    assert.match(await at('.smithResult').innerText(),/Last Whisper/)
    assert.match(await at('.gearLock').innerText(),/Magic 84/)
    await layout()
    const key=k=>page.keyboard.press(k)
    if(touch){
      for(const k of ['k','j','m','c','y']){
        await key(k)
        const p=await at('#panel').boundingBox()
        assert.ok(Math.abs(p.width-width)<1&&Math.abs(p.height-height)<1,k+' '+JSON.stringify(p))
      }
    }
    await key('Escape')
    await key('n')
    const menu=await at('#menuIndex').boundingBox()
    if(touch)assert.ok(Math.abs(menu.width-width)<1&&Math.abs(menu.height-height)<1,JSON.stringify(menu))
    await click(at('.menuLink[data-target=professions]'))
    const batch=at('[aria-label="Woodcutting batch size"]')
    await click(batch)
    await pick('#gameChoices','× 3')
    const row=at('.row:has([aria-label="Woodcutting batch size"])')
    assert.match(await row.innerText(),/3 Heartwood → 9 Planks/)
    await click(row.getByText('Split timber',{exact:true}))
    assert.match(await row.getByRole('status').innerText(),/9 Planks/)
    assert.deepEqual(errors,[])
    console.log('Forge, outfits, level lock, equip and bag passed',width,height)
  }finally{await browser.close()}
}

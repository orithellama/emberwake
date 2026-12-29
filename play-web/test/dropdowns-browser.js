import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'

for(const [engine,width,height,touch] of [[chromium,1366,768,false],[webkit,812,375,true],[chromium,568,320,true],[chromium,390,844,true]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT})
  try{
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    page.setDefaultTimeout(6000)
    const click=b=>touch?b.tap():b.click()
    const key=k=>page.keyboard.press(k)
    const menu=page.locator('#gameChoices')
    const shot=tag=>page.screenshot({path:'test-results/dropdown-'+tag+'-'+width+'.png'})
    const check=async field=>{
      await click(field)
      await menu.waitFor()
      const box=await menu.boundingBox()
      assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height,JSON.stringify(box))
      assert.equal(await field.getAttribute('aria-expanded'),'true')
      assert.equal(await menu.locator('[aria-selected=true]').count(),1)
    }
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await click(page.getByText('New Game',{exact:true}))
    await key('g')
    await click(page.locator('.packFilters').getByText('Forge',{exact:true}))
    const material=page.locator('.smithBody').getByLabel('Material · owned')
    const equipment=page.locator('.smithBody select').nth(1)
    await check(material)
    assert.equal(await menu.locator('canvas').count(),12)
    await shot('materials')
    await click(menu.getByRole('option',{name:/Honeyglass/}))
    await menu.waitFor({state:'detached'})
    assert.match(await material.inputValue(),/Honeyglass/)
    await check(equipment)
    if(engine===chromium){
      const box=await menu.boundingBox(),rotated=width<height
      const x=box.x+box.width*(rotated ? .25 : .5),y=box.y+box.height*.72
      if(touch){
        // Portrait devices rotate the game's vertical axis to the left.
        const session=await page.context().newCDPSession(page)
        const swipe=(type,d)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:d==null?[]:[rotated?{x:x+d,y}:{x,y:y-d}]})
        await swipe('touchStart',0)
        for(let d=12;d<=72;d+=12)await swipe('touchMove',d)
        await page.waitForTimeout(100)
        await swipe('touchEnd')
        await session.detach()
      }else{
        await page.mouse.move(x,y)
        await page.mouse.wheel(0,180)
      }
      await page.waitForFunction(()=>document.getElementById('gameChoices')?.scrollTop>15)
      assert.equal(await equipment.inputValue(),'Sword')
    }
    await key('End')
    await shot('gear')
    await key('Enter')
    assert.equal(await equipment.inputValue(),'Crossbow')
    await key('Space')
    await menu.waitFor()
    await key('Home')
    await key('Escape')
    assert.equal(await equipment.inputValue(),'Crossbow')
    assert.equal(await menu.count(),0)
    await key('w')
    await key('a')
    await key('Enter')
    assert.equal(await equipment.inputValue(),'Wand')
    await check(equipment)
    if(touch)await page.touchscreen.tap(width<height?width-8:8,8)
    else await click(page.locator('#heading'))
    assert.equal(await menu.count(),0)
    await click(page.locator('.packFilters button').first())
    const sort=page.locator('.packPicker').first()
    await check(sort)
    await click(menu.getByRole('option',{name:'Name',exact:true}))
    assert.equal(await sort.inputValue(),'Name')
    await check(page.locator('.packPicker').last())
    await key('Escape')
    await key('Escape')
    await page.locator('#modal').waitFor({state:'hidden'})
    assert.deepEqual(errors,[])
    console.log('Forge artwork, scrolling, key controls, pack sorting and dismiss passed at',width,height)
  }finally{await browser.close()}
}

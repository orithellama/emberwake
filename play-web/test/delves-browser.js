import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {placeLoot} from '../public/pack.js'
import {monsters} from '../public/world.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
async function verify(width,height){
  const touch=width<900
  const errors=[]
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
  const g=new Game(newGame(413))
  g.p.dungeon=true
  g.jump(...g.goals.dungeon,0,57,'dungeon')
  g.s.court.records[0].step=3
  for(const o of g.zone.objects.filter(o=>monsters.includes(o.kind))){
    g.defeat(o);g.victory=null
  }
  placeLoot(g,'gear:7204',1,{x:14,y:53})
  placeLoot(g,'gear:7213',1,{x:-50,y:53})
  placeLoot(g,'ore',1,{x:14,y:53})
  await page.addInitScript(s=>{
    localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
    localStorage.setItem('ember:muted','true')
  },g.s)
  // Only the test page exposes the coordinates of painted item sprites.
  await page.route('**/main.js',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text())+'\nwindow.readScene=()=>({view,game})'})
  })
  const panel=page.locator('#panel')
  const button=name=>panel.getByRole('button',{name,exact:true})
  const press=name=>touch?button(name).tap():button(name).click()
  const shot=name=>page.screenshot({path:'test-results/'+name+'-'+width+'.png'})
  const coords=item=>page.evaluate(key=>{
    const {view:v}=window.readScene(),b=v.layer.getBoundingClientRect()
    const i=v.list.find(({o})=>o.item===key&&!o.gone)
    return [b.left+i.x*b.width/v.w,b.top+(i.y-i.image.height/2+(i.bob||0))*b.height/v.h]
  },item)
  const owned=id=>page.evaluate(k=>window.readScene().game.s.armory.owned.some(row=>row.id===k),id)
  try{
    await page.goto(url)
    await page.getByText('Continue',{exact:true}).click()
    await page.waitForFunction(()=>window.readScene?.().view.list?.some(({o})=>o.item==='gear:7204'))
    const [x,y]=await coords('gear:7204')
    if(touch){
      const cd=await page.context().newCDPSession(page)
      await cd.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      await button('Inspect').waitFor()
      await cd.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }else await page.mouse.click(x,y,{button:'right'})
    await press('Next drop')
    assert.match(await panel.innerText(),/Star ore/i)
    await press('Previous drop')
    await press('Inspect')
    await panel.locator('.lootInfo').waitFor()
    assert.match(await panel.innerText(),/Thunderclap/)
    assert.equal(await owned(7204),false)
    await shot('inspect-drop')
    await press('Pick up')
    await page.waitForFunction(()=>window.readScene().game.s.armory.owned.some(o=>o.id===7204))
    const [a,b]=await coords('gear:7213')
    if(touch)await page.touchscreen.tap(a,b)
    else await page.mouse.click(a,b)
    await page.waitForFunction(()=>window.readScene().game.s.armory.owned.some(o=>o.id===7213))
    if(!touch){
      await page.keyboard.press('b')
      const cell=panel.locator('.packSlot[data-item="gear:7204"]')
      await cell.click({button:'right'})
      assert.equal(await cell.getAttribute('aria-pressed'),'true')
      await panel.locator('.packContext').getByText('Inspect').click()
      await page.keyboard.press('Escape')
    }
    await page.keyboard.press('j')
    await press('Twelve Thrones')
    await button('Summon The Forgotten King').waitFor()
    assert.equal(await panel.locator('.courtChoice').count(),13)
    await shot('throne-book')
    await press('Dungeons')
    await button('Find scroll').waitFor()
    await shot('vault-journal')
    await press('Find scroll')
    await page.waitForFunction(()=>Object.values(window.readScene().game.s.court.runs)[0].scroll)
    await page.keyboard.press('j')
    await press('Dungeons')
    if(touch){
      await press('Use Scroll of Escape')
      await page.waitForFunction(()=>!window.readScene().game.s.inside)
    }else{
      await press('Twelve Thrones')
      await press('Summon The Forgotten King')
      await page.waitForFunction(()=>window.readScene().view.list.some(({o})=>o.throne===0))
      await page.waitForTimeout(500)
      await shot('throne-boss')
    }
    assert.deepEqual(errors,[])
    console.log('Ground loot, journal and vault passed at '+width+' × '+height)
  }catch(e){
    console.error('Failed at',width,await panel.innerText({timeout:800}).catch(()=>''))
    await shot('delve-error')
    throw e
  }finally{await page.close()}
}
try{await verify(1366,768);await verify(568,320)}
finally{await browser.close()}

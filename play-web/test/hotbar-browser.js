import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

const engine=process.env.WEBKIT?webkit:chromium
const folder='test-results/'+(process.env.WEBKIT?'webkit-':'')+'hotbar'
await mkdir(folder,{recursive:true})
const browser=await engine.launch({executablePath:process.env.WEBKIT||process.env.CHROMIUM,
  args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const key='emberwake:slot:1'
async function visit(width,height){
  const mobile=width<=1024
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.setDefaultTimeout(7000)
  const click=node=>mobile?node.tap():node.click()
  const press=name=>click(page.getByRole('button',{name,exact:true}))
  const loc=s=>page.locator(s)
  const slot=n=>loc('#hotbar .slot').nth(n-1)
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const shot=name=>page.screenshot({path:folder+'/'+width+'-'+name+'.png'})
  const state=new Game(newGame(413)).s
  state.adventure.mana=0
  state.bag.manaPotion=3
  state.gear.bow=1
  state.fighting.spell='air'
  delete state.hotbar
  await page.addInitScript(({key,state})=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(state))
    localStorage.setItem('ember:muted','true')
  },{key,state})
  await page.goto(url)
  await press('Continue')
  await loc('#landing').waitFor({state:'hidden'})
  assert.equal(await loc('#hotbar .slot').count(),8)
  assert.equal(await loc('#quickTray button').count(),8)
  await shot('play')
  if(!mobile)await slot(4).click({button:'right'})
  else if(engine===chromium){
    const cdp=await page.context().newCDPSession(page)
    const {x,y,width,height}=await slot(4).boundingBox()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]})
    await loc('.barPreview').waitFor()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  else{
    // Exercise a hold with a release click, as generated on touch browsers.
    await slot(4).dispatchEvent('pointerdown',{pointerType:'touch',isPrimary:true})
    await loc('.barPreview').waitFor()
    await slot(4).dispatchEvent('pointerup',{pointerType:'touch',isPrimary:true})
    await slot(4).dispatchEvent('click',{detail:1})
  }
  await loc('.barPreview').waitFor()
  assert.equal((await saved()).bag.potion,state.bag.potion)
  assert.equal(await loc('.barPreview .active').getAttribute('data-action'),'potion')
  await press('Mana potion')
  await shot('items')
  assert.equal((await saved()).hotbar[3],'manaPotion')
  assert.equal((await saved()).bag.manaPotion,3)
  const clipped=await loc('#panel, #panel .body, .barPreview, .barGroups, .barSelected, .barChoices,.barChoice,.barFoot')
    .evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1||n.clientHeight<15).map(n=>[n.className,n.clientWidth,n.scrollWidth,n.clientHeight]))
  assert.deepEqual(clipped,[])
  await press('Done')
  assert.equal(await slot(4).locator('strong').innerText(),'3')
  if(mobile)await click(slot(4))
  else await page.keyboard.press('4')
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).bag.manaPotion===2,key)
  assert.ok((await saved()).adventure.mana>=40)
  await press('Backpack (B)')
  await press('Go to Hotbar')
  await loc('.railLink[data-page="hotbar"][aria-current="page"]').waitFor()
  await press('Gear')
  await press('Pickaxe')
  assert.equal((await saved()).hotbar[2],'weapon')
  await click(loc('.barPreview .slot').nth(7))
  await press('Actions')
  await press('Campfire')
  assert.equal((await saved()).hotbar[5],'spell')
  await press('Clear slot')
  assert.equal((await saved()).hotbar[7],'')
  await press('Spells')
  await click(loc('.barChoice[data-action="spell:air"]'))
  assert.equal((await saved()).hotbar[7],'spell:air')
  await shot('spells')
  await press('Reset')
  assert.equal((await saved()).hotbar[3],'potion')
  await press('Undo reset')
  assert.equal((await saved()).hotbar[3],'manaPotion')
  await press('Done')
  await page.reload()
  await press('Continue')
  assert.equal(await slot(8).getAttribute('data-action'),'spell:air')
  assert.equal(await slot(4).locator('strong').innerText(),'2')
  if(!mobile){
    await page.keyboard.press('1')
    assert.equal(await slot(1).getAttribute('data-action'),'pick')
    assert.ok(await slot(1).evaluate(b=>b.classList.contains('active')))
    await page.keyboard.press('3')
    assert.ok(await slot(3).evaluate(b=>b.classList.contains('active')))
    await press('Menus (N)')
    await press('Hotbar')
    if(engine===chromium){
      const preview=loc('.barPreview .slot')
      await preview.nth(3).dragTo(preview.nth(5))
      assert.equal((await saved()).hotbar[5],'manaPotion')
      assert.equal((await saved()).hotbar[3],'spell')
    }
    await page.keyboard.press('2')
    await press('Menus')
    await click(loc('.barChoice[data-action="menu:craft"]'))
    await press('Done')
    await page.keyboard.press('2')
    assert.equal(await loc('#modal').getAttribute('data-panel'),'craft')
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Hotbar passed',width,height)
}
try{
  for(const [width,height] of [[1366,768],[844,390],[568,320],[390,844],[1024,768]])await visit(width,height)
}finally{await browser.close()}

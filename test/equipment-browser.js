import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {gearInfo} from '../public/gear.js'
import {stacks} from '../public/pack.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const slot='emberwake:slot:1'
async function check(browser,width,height){
  const mobile=width<1000
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(6500)
  const use=n=>mobile?n.tap():n.click()
  const press=name=>use(page.getByRole('button',{name,exact:true}))
  const at=css=>page.locator(css)
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot)
  const shot=name=>page.screenshot({path:'test-results/equipment-'+name+'-'+width+'.png'})
  const {s}=new Game(newGame(413))
  const wand=6244,crossbow=6284,shield=3564,staff=80
  const helmet=3844,torso=680
  s.armory.owned=[shield,wand,crossbow,staff,helmet,torso].map(id=>({id,count:1}))
  s.fighting.spell='air'
  s.hp=12
  const count=stacks(s).length
  await page.goto(url)
  await page.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[slot,s])
  await page.reload()
  await press('Continue')
  await at('#health.critical').waitFor()
  assert.equal(await at('#health b').textContent(),'12 / 50 HP')
  assert.equal(await at('#mana b').textContent(),'100 / 100 MP')
  if(mobile){
    const vitals=await at('#vitals').boundingBox(),quest=await at('#quest').boundingBox()
    assert.ok(vitals.y+vitals.height<=quest.y,'Wallet overlaps the quest')
  }
  await shot('hp')
  await use(at('#nav [aria-label^="Backpack"]'))
  for(const id of [shield,wand]){
    await use(at('[data-item="gear:'+id+'"]'))
    assert.match(await at('.packBonus').innerText(),new RegExp('Max mana \\+'+gearInfo(id).bonus.magic*2))
    const preview=at('.packDetail .gearCompare')
    assert.equal(await preview.getAttribute('data-kind'),id===shield?'gain':'mixed')
    const mana=preview.locator('.gearChange').filter({hasText:'Max mana'})
    assert.equal(await mana.locator('.gearRange').textContent(),id===shield?'100 → 102':'102 → 108')
    assert.ok(await preview.evaluate(box=>box.scrollWidth<=box.clientWidth+1))
    if(id===wand){
      await preview.locator('.gearChange').last().scrollIntoViewIfNeeded()
      await shot('compare')
      const [bottom,buttons]=await Promise.all([
        preview.locator('.gearChange').last().boundingBox(),at('.packActions').boundingBox()
      ])
      assert.ok(bottom.y+bottom.height<=buttons.y+1)
    }
    await press('Equip')
    assert.equal(await at('[data-item="gear:'+id+'"]').count(),0)
  }
  assert.equal(await at('.packCount').textContent(),(count-2)+' / 28')
  assert.deepEqual((await saved()).armory.equipped,{shield,wand})
  await at('#mana b:has-text("100 / 108 MP")').waitFor()
  assert.ok(Math.abs(await at('#mana i').evaluate(n=>parseFloat(n.style.width))-100*100/108)<.01)
  await press('Gear')
  await use(at('.packFilters button:has-text("Equipped")'))
  const equip=id=>press('Equip '+gearInfo(id).name)
  const swap=page.getByRole('button',{name:'Equip '+gearInfo(staff).name,exact:true}).locator('.gearCompare')
  assert.match(await swap.getAttribute('aria-label'),/Trade-off.*Spell power \+15%.*Cast time \+20%/)
  assert.ok(await swap.evaluate(box=>box.scrollWidth<=box.clientWidth+1))
  await shot('wand')
  await equip(staff)
  assert.deepEqual((await saved()).armory.equipped,{shield,staff})
  assert.equal((await saved()).fighting.spell,'air')
  await equip(crossbow)
  await shot('bolts')
  const w=await saved()
  assert.equal(w.arts.bow,'crossbow')
  assert.equal(w.slot,6)
  assert.deepEqual(w.armory.equipped,{shield,crossbow})
  await use(at('.wearActions button:has-text("Fighting book")'))
  await press('Magic')
  await at('.rankLabel:has-text("100 / 104 MP")').waitFor()
  await shot('magic')
  await press('Ranging')
  await at('.artPage:has-text("Pinning shot")').waitFor()
  await shot('ranging')
  await page.reload()
  await press('Continue')
  await use(at('#nav [aria-label^="Backpack"]'))
  assert.equal(await at('[data-item="gear:'+crossbow+'"]').count(),0)
  assert.equal(await at('[data-item="gear:'+shield+'"]').count(),0)
  assert.equal(await at('[data-item="gear:'+wand+'"]').count(),1)
  assert.equal(await at('[data-item="gear:'+staff+'"]').count(),1)
  assert.equal(await at('.packCount').textContent(),(count-2)+' / 28')
  const pixels=css=>at(css).evaluate(canvas=>canvas.toDataURL())
  const before=await pixels('#avatar canvas')
  for(const id of [helmet,torso]){
    await use(at('[data-item="gear:'+id+'"]'))
    await press('Equip')
  }
  await page.waitForFunction(()=>document.querySelector('#avatar').dataset.look.includes('|armor,'))
  const outfitted=await pixels('#avatar canvas')
  assert.notEqual(before,outfitted)
  await press('Gear')
  await use(at('.packFilters button:has-text("Equipped")'))
  const front=await pixels('.wearProfile canvas')
  await shot('armor')
  const views=new Set([front])
  for(let i=0;i<4;i++){
    await press('Rotate character')
    views.add(await pixels('.wearProfile canvas'))
  }
  assert.equal(views.size,4)
  assert.equal(await pixels('.wearProfile canvas'),front)
  await page.reload()
  await press('Continue')
  await at('#health.critical').waitFor()
  assert.equal(await pixels('#avatar canvas'),outfitted)
  await shot('field')
  assert.deepEqual(errors,[])
  await page.close()
  console.log('HP, weapons, equipment, pack and reload verified at',width,height)
}
for(const [engine,width,height] of [[chromium,1440,900],[chromium,568,320],[webkit,812,375]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT||undefined})
  try{await check(browser,width,height)}finally{await browser.close()}
}

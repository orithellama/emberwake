import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {skillThreshold} from '../public/progression.js'
import {nightWeapons,handNotes} from '../public/gear.js'
import {capacity,packUpgrades,stacks} from '../public/pack.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const key='emberwake:slot:1'
async function checkSquares(page){
  // Measure every slot, including empty cells and rows below the fold.
  const cells=await page.locator('.packSlot').evaluateAll(nodes=>nodes.map(node=>{
    const {width,height}=node.getBoundingClientRect()
    return [width,height]
  }))
  assert.ok(cells.length)
  for(const [w,h] of cells)assert.ok(w>0&&h>0&&Math.abs(w-h)<=1,
    'Expected square slots at '+page.viewportSize().width+'px, got '+w+' × '+h)
}

async function visit(browser,width,height){
  const mobile=width<1000,errors=[]
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  const at=css=>page.locator(css)
  const click=node=>mobile?node.tap():node.click()
  const press=name=>click(page.getByRole('button',{name,exact:true}))
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const shot=async name=>{
    const over=await page.evaluate(()=>Array.from(document.querySelectorAll('#panel,#panel .body,.packDetail,.packShelf,.packTools,.kitSlots,.kitOptions,.bankTransfer,.wearBoard,.wearList,.wearPage,.schools,.ranks,.artPage,.artIndex'))
      .filter(n=>n.clientWidth+1<n.scrollWidth||n.clientHeight<10).map(n=>[n.className,n.clientWidth,n.scrollWidth]))
    await page.screenshot({path:'test-results/'+name+'-'+width+'.png'})
    assert.deepEqual(over,[],name+' '+width+' '+JSON.stringify(over))
  }
  const game=new Game(newGame(21)),s=game.s
  game.jump(...game.goals.city,0,-25,'room-bank')
  Object.assign(s,{level:12,hp:65})
  Object.assign(s.bag,{wood:48,ore:11,flower:3,roseberry:2,dewpear:4,nightcurrant:2,coin:packUpgrades[0].coin+40})
  Object.assign(s.drops,{resin:3,pearl:2})
  Object.assign(s.workshop,{parts:5,bait:8})
  for(const id of ['sword','staff','gun'])s.mastery[id]=skillThreshold(65)
  s.professions.marksmanship=skillThreshold(65)
  s.fishing.held[2]=4
  s.fishing.meals[3]=2
  s.armory.stock.fill(1,0,4)
  s.armory.owned=[...nightWeapons.map(w=>w.id),280,3364,3444,3484,3564].map(id=>({id,count:id===3364?1:2}))
  await page.goto(url)
  await page.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,s])
  await page.reload()
  await click(page.getByText('Continue',{exact:true}))
  await page.evaluate(()=>document.fonts.ready)
  if(mobile)await press('Interact')
  else await page.keyboard.press('e')
  await at('[data-panel=bank] .bankShelves').waitFor()
  await press('Backpack')
  assert.equal(await at('.packSlot').count(),28)
  await checkSquares(page)
  await click(at('[data-item="dewpear"]'))
  await shot('inventory')
  await click(at('[data-item="gear:3362"]'))
  await press('Salvage')
  assert.equal(await at('.salvageGain').textContent(),'+8 Nightglass')
  assert.equal(await at('.salvageNote').textContent(),'Free a slot for the material.')
  assert.ok(await page.getByRole('button',{name:'Dismantle one'}).isDisabled())
  await press('Cancel')
  assert.equal((await saved()).armory.owned.find(o=>o.id===3362).count,2)
  await press('Upgrade')
  await press('Buy · '+packUpgrades[0].coin+' crowns')
  assert.equal((await saved()).bag.coin,40)
  assert.equal(await at('.packSlot').count(),35)
  await checkSquares(page)
  await press('Gear')
  await checkSquares(page)
  await click(at('[data-item="gear:3362"]'))
  await press('Equip')
  assert.equal((await saved()).armory.equipped.sword,3362)
  assert.match(await at('[data-item="gear:3362"]').getAttribute('aria-label'),/× 1$/)
  assert.equal(await at('.packWorn').count(),0)
  assert.doesNotMatch(await at('.packDetail').textContent(),/Equipped|Remove/)
  assert.match(await at('.packDetail').textContent(),/Crawler fire/)
  await shot('armory')
  await press('Salvage')
  const preview=async (id,amount,stock,confirmed=false)=>{
    const result=at('.salvageResult[data-material="metal:'+id+'"]')
    assert.equal(await result.locator('canvas').count(),1)
    assert.equal(await result.locator('.salvageGain').textContent(),amount)
    assert.equal(await result.locator('.salvageTotals').textContent(),'In pack · '+stock)
    assert.equal(await result.evaluate(el=>el.classList.contains('credited')),confirmed)
    const [height,content]=await at('.packDetail').evaluate(el=>[el.clientHeight,el.scrollHeight])
    assert.ok(content<=height+1,'salvage requires '+content+'px in a '+height+'px pane at '+width)
  }
  await preview(11,'+8 Nightglass','0 → 8')
  await shot('salvage')
  await press('Cancel')
  assert.equal((await saved()).armory.stock[11],0)
  await click(at('[data-item="gear:280"]'))
  await press('Salvage')
  await preview(1,'+1 Rose iron','1 → 2')
  await press('Dismantle one')
  assert.equal((await saved()).armory.owned.find(o=>o.id===280).count,1)
  assert.equal((await saved()).armory.stock[1],2)
  await preview(1,'+1 Rose iron','1 → 2',true)
  await shot('salvaged')
  await press('Salvage again')
  await preview(1,'+1 Rose iron','2 → 3')
  await press('Dismantle one')
  await preview(1,'+1 Rose iron','2 → 3',true)
  assert.equal(await at('[data-item="gear:280"]').count(),0)
  await press('Done')
  await click(at('[data-item="gear:3564"]'))
  assert.ok((await at('.packDetail').textContent()).includes(handNotes.shield))
  await click(at('[aria-label="Sort · Newest"]'))
  await click(at('#gameChoices').getByRole('option',{name:'Name',exact:true}))
  await click(at('.packFilters button:has-text("Equipped")'))
  assert.equal(await at('.wearSlot').count(),12)
  for(const part of ['helmet','boots','ring','shield']){
    await click(at('[data-place='+part+']'))
    await click(at('.wearItem'))
  }
  assert.equal(await at('.packCount').textContent(),'26 / 35')
  assert.equal(await at('.packFilters button').first().textContent(),'Pack · 7')
  await shot('worn')
  await press('Items')
  await click(at('.packFilters button:has-text("Bank")'))
  assert.equal(await at('[data-item="gear:3364"]').count(),0)
  await click(at('.bankPane:first-child [data-item="gear:3362"]'))
  await press('All')
  await press('Deposit 1')
  assert.equal((await saved()).armory.equipped.sword,3362)
  assert.equal((await saved()).pack.locker['gear:3362'],1)
  assert.equal(await at('.bankPane:first-child [data-item="gear:3362"]').count(),0)
  await click(at('.bankPane:first-child [data-item=wood]'))
  await press('×5')
  await press('Deposit 5')
  assert.equal((await saved()).bag.wood,43)
  await click(at('.bankPane:last-child [data-item=wood]'))
  await checkSquares(page)
  await shot('bank')
  await press('×1')
  await press('Withdraw 1')
  assert.equal((await saved()).pack.locker.wood,4)
  await press('Backpack')
  await press('Open menus')
  await press('Fighting book')
  await press('Quick spell')
  await press('Firewave')
  await press('Special')
  await press('Gale force')
  await press('Movement')
  await press('Jump')
  await shot('fighting-book')
  await press('Equipment')
  await shot('fighting-gear')
  const original=(await saved()).arts.staff
  await press('Magic slot')
  await press('Equip Fire of the Night Staff')
  const switched=await saved()
  assert.equal(switched.arts.staff,original)
  assert.equal(switched.armory.equipped.sword,3362)
  assert.equal(switched.armory.equipped.staff,3360)
  assert.equal(switched.armory.equipped.shield,3564)
  assert.equal(switched.style,'staff')
  await press('Melee slot')
  await press('Use Melee')
  await press('Magic')
  assert.equal(await at('.schools button').count(),10)
  await press('Lightning school')
  assert.equal(await at('.ranks button').count(),6)
  await press('Skybreaker')
  await shot('spell-ranks')
  await press('Lightning')
  await press('Quick spell · 8')
  const prepared=await saved()
  assert.equal(prepared.fighting.spell,'lightning')
  assert.equal(prepared.arts.staff,original)
  assert.equal(prepared.style,'sword')
  await press('Fire school')
  await press('Firewave')
  await press('Quick spell · 8')
  await press('Close')
  await page.reload()
  await click(page.getByText('Continue',{exact:true}))
  const after=await saved()
  assert.deepEqual(after.fighting,{spell:'firewave',special:'air',skill:'jump'})
  assert.equal(after.bag.wood,44)
  assert.equal(after.armory.equipped.sword,3362)
  assert.equal(after.armory.equipped.staff,3360)
  await click(at('#nav button[aria-label="Backpack (B)"]'))
  await click(at('[data-item=wood]'))
  await press('Drop')
  await press('All × 44')
  assert.equal((await saved()).bag.wood,0)
  const drop=Object.values((await saved()).pack.floor).flat()[0]
  assert.equal(drop.count,44)
  await page.reload()
  await click(page.getByText('Continue',{exact:true}))
  await page.waitForTimeout(350)
  await page.screenshot({path:'test-results/ground-'+width+'.png'})
  const [x,y]=await at('#effects').evaluate((layer,[dx,dy])=>{
    const r=layer.getBoundingClientRect()
    return [r.left+(.5+dx/layer.width)*r.width,r.top+(.53+dy/layer.height)*r.height]
  },[drop.x,drop.y-9]) // Shops have a fixed camera at the room origin.
  if(mobile)await page.touchscreen.tap(x,y)
  else await page.mouse.click(x,y)
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).bag.wood===44,key)
  assert.deepEqual((await saved()).pack.floor,{})
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Passed inventory, upgrades, bank, gear and fighting setup',width,height)
}

async function checkShelf(browser,width,height){
  const mobile=width<1000
  let base
  for(const tier of [0,2,packUpgrades.length]){
    const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
    page.setDefaultTimeout(7000)
    const click=node=>mobile?node.tap():node.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const slots=page.locator('.packLeft .packSlot'), shelf=page.locator('.packLeft .packShelf')
    const read=()=>shelf.evaluate(el=>({
      y:el.scrollTop,max:el.scrollHeight-el.clientHeight,
      size:el.querySelector('.packSlot').getBoundingClientRect().width,
      scrollbar:el.offsetWidth-el.clientWidth,
      controls:[...document.querySelectorAll('.packTools,.packFilters')].every(o=>{
        const r=o.getBoundingClientRect()
        return r.height>0&&r.left>=-1&&r.top>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1
      }),
      overflow:[...document.querySelectorAll('#panel,.packShelf,.packTools,.packFilters,.packDetail')].filter(o=>o.scrollWidth>o.clientWidth+1).map(o=>o.className),
      fixed:[...document.querySelectorAll('.packTools,.packFilters,.packDetail')].map(o=>[o.offsetTop,o.offsetHeight])
    }))
    const s=new Game(newGame(21)).s
    s.pack.tier=tier
    s.level=25
    for(const id of ['sword','gun','staff'])s.mastery[id]=skillThreshold(65)
    s.professions.marksmanship=skillThreshold(65)
    s.armory.owned=Array.from({length:capacity(s)-stacks(s).length},(_,id)=>({id,count:2}))
    await page.addInitScript(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,s])
    await page.goto(url)
    await click(page.getByText('Continue',{exact:true}))
    await page.evaluate(()=>document.fonts.ready)
    await page.keyboard.press('b')
    await shelf.waitFor()
    assert.equal(await slots.count(),capacity(s))
    await checkSquares(page)
    const initial=await read()
    base??=initial
    assert.ok(Math.abs(base.size-initial.size)<=1+Math.abs(base.scrollbar-initial.scrollbar)/7)
    assert.ok(initial.controls)
    assert.deepEqual(initial.overflow,[])
    if(tier===packUpgrades.length)assert.ok(initial.max>1)
    assert.equal(await page.locator('.packPager').isVisible(),initial.max>1)
    if(initial.max<=1){
      await page.screenshot({path:'test-results/scroll-'+width+'-'+capacity(s)+'.png'})
      await page.close()
      continue
    }
    await press('Scroll items down')
    assert.ok((await read()).y>0)
    await press('Scroll items up')
    assert.equal((await read()).y,0)
    if(!mobile){
      await shelf.hover()
      await page.mouse.wheel(0,2500)
    }else{
      const down=page.getByRole('button',{name:'Scroll items down'})
      for(let i=0;i<capacity(s)/7&&await down.isEnabled();i++)await click(down)
    }
    await page.waitForFunction(()=>document.querySelector('.packPager button:last-child').disabled)
    // Playwright would scroll an offscreen button into view before clicking it.
    assert.ok(await slots.last().evaluate(o=>{
      const last=o.getBoundingClientRect(),frame=o.closest('.packShelf').getBoundingClientRect()
      return last.top>=frame.top-1&&last.bottom<=frame.bottom+1
    }))
    await click(slots.last())
    const down=await read()
    assert.ok(Math.abs(down.y-down.max)<=1)
    assert.ok(down.controls)
    assert.deepEqual(down.fixed,initial.fixed)
    await page.screenshot({path:'test-results/scroll-'+width+'-'+capacity(s)+'.png'})
    await press('Equip')
    const after=await read()
    assert.equal(after.y,down.y)
    assert.equal(await slots.last().getAttribute('aria-pressed'),'true')
    await press('Food')
    assert.equal((await read()).y,0)
    await press('Gear')
    assert.deepEqual((await read()).overflow,[])
    if(mobile&&browser.browserType()===chromium){
      const cdp=await page.context().newCDPSession(page)
      const rect=await shelf.boundingBox(),x=rect.x+rect.width/2
      const swipe=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x,y:rect.y+rect.height*y}]:[]})
      await swipe('touchStart',.85)
      for(const y of [.7,.55,.4,.25,.1])await swipe('touchMove',y)
      await swipe('touchEnd')
      await page.waitForFunction(()=>document.querySelector('.packShelf').scrollTop>0)
    }
    await page.close()
  }
  console.log('Passed expanded backpack scrolling',width,height)
}

for(const [engine,sizes] of [[chromium,[[1440,900],[844,390],[568,320]]],[webkit,[[812,375]]]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT||undefined})
  try{
    for(const size of sizes)await visit(browser,...size)
    for(const size of engine===chromium?[[1366,768],[568,320]]:[[812,375]])await checkShelf(browser,...size)
  }finally{await browser.close()}
}

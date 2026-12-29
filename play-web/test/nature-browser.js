import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {plantIssue,plots,nativeCrops} from '../public/nursery.js'
import {refinement} from '../public/refining.js'
import {onStreet} from '../public/art/footprints.js'

const slot='emberwake:slot:1'
for(const [engine,width,height] of [[chromium,1366,768],[webkit,568,320],[webkit,812,375]]){
  const touch=width<900
  const executablePath=engine===chromium?process.env.CHROMIUM:process.env.WEBKIT
  const browser=await engine.launch({executablePath,args:touch?[]:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'})
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    const g=new Game(newGame(413)),s=g.s
    s.bag.wood=2
    s.bag.honeyoak=2
    const crop=nativeCrops(s).get('honeyoak')
    assert.ok(plantIssue(g,crop.id),'the paved landing must refuse a new seedbed')
    g.jump(0,0,35,40)
    assert.equal(plantIssue(g,crop.id),'')
    await page.addInitScript(([slot,s])=>{
      if(!localStorage.getItem(slot))localStorage.setItem(slot,JSON.stringify(s))
      const visit=sessionStorage.getItem('nature-visit')
      if(visit){
        const saved=JSON.parse(localStorage.getItem(slot))
        const {x,y}=JSON.parse(visit)
        // Advance this isolated cutting to maturity without waiting 12 game hours.
        saved.nurseries[0][0].due=Math.floor(saved.minutes)
        localStorage.setItem(slot,JSON.stringify({...saved,x,y}))
        sessionStorage.removeItem('nature-visit')
      }
      localStorage.setItem('ember:muted','true')
    },[slot,s])
    const click=b=>touch?b.tap():b.click()
    const press=name=>click(page.getByRole('button',{name,exact:true}))
    const shot=name=>page.screenshot({path:'test-results/nature-'+name+'-'+width+'.png'})
    const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot)
    const openNature=async()=>{
      await page.keyboard.press('b')
      await press('Craft')
      await press('Nature')
    }
    const selected=page.locator('.pageList .panelChoice[aria-pressed="true"]')
    const detail=page.locator('.pageRight')
    const checkLayout=async()=>{
      const clipped=await page.locator('.craftGroups,.pageList,.pageRight,.pageText,.natureActions,.natureActions button')
        .evaluateAll(nodes=>nodes.filter(n=>n.clientHeight<20||n.scrollWidth>n.clientWidth+1).map(n=>n.className))
      assert.deepEqual(clipped,[])
    }
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281/')
    await press('Continue')
    await openNature()
    await click(page.locator('.pageList .panelChoice').filter({hasText:crop.name+' × 2'}))
    await shot('cutting')
    assert.match(await selected.innerText(),/Honey oak × 2/)
    await checkLayout()
    await press('Plant here')
    await detail.getByText(/Planted/).waitFor()
    await shot('planted')
    const after=await saved(),beds=plots(after)
    assert.equal(after.bag.honeyoak,1)
    assert.equal(beds.length,1)
    const [bed]=beds
    assert.equal(bed.id,crop.id)
    assert.deepEqual([bed.i,bed.j],[s.i,s.j])
    assert.ok(Math.hypot(bed.x-after.x,bed.y-after.y)<=35)
    assert.equal(onStreet(g.zone,bed.x,bed.y,[18,11]),false)
    assert.match(await selected.innerText(),/Honey oak.*12h 0m to harvest/s)
    assert.ok((await detail.innerText()).includes('Region '+bed.i+', '+(-bed.j)))
    assert.equal(await page.locator('.pageList').evaluate(n=>n.scrollTop),0)
    await checkLayout()
    await press('Close')
    const prompt=page.locator('#prompt').filter({hasText:/Honey oak.*to harvest/})
    await prompt.waitFor()
    await shot('world')
    await click(prompt)
    await press('Leave')
    await page.keyboard.press('b')
    await click(page.locator('.packSlot[data-item=wood]'))
    await press('Refine')
    await shot('refine')
    await press('Refine one')
    await shot('receipt')
    await page.locator('.packBonus').filter({hasText:refinement('wood').name}).waitFor()
    const receipt=await saved()
    assert.equal(receipt.bag.wood,1)
    assert.equal(receipt.armory.stock[0],s.armory.stock[0]+1)
    await page.reload()
    await press('Continue')
    await prompt.waitFor()
    await openNature()
    await click(page.locator('.pageList .panelChoice').filter({hasText:/to harvest/}))
    assert.match(await selected.innerText(),/Honey oak.*to harvest/s)
    assert.deepEqual(plots(await saved()),beds)
    const revisit=async(x,y)=>{
      await page.evaluate(pos=>sessionStorage.setItem('nature-visit',JSON.stringify(pos)),{x,y})
      await page.reload()
      await press('Continue')
    }
    await revisit(0,-42)
    await openNature()
    await press('Pin bed')
    const pin=(await saved()).pin
    assert.deepEqual([pin.i,pin.j,pin.x,pin.y],[bed.i,bed.j,bed.x,bed.y])
    await revisit(after.x,after.y)
    await page.locator('#prompt').filter({hasText:/Honey oak.*Ready to harvest/}).waitFor()
    await shot('ready')
    await openNature()
    await press('Harvest × 1')
    await detail.getByText('Harvested Honey oak',{exact:true}).waitFor()
    assert.equal((await saved()).bag.honeyoak,2)
    assert.equal(plots(await saved())[0].due,0)
    await click(detail.getByRole('button',{name:/Water ·|Collect rain/}))
    assert.ok(plots(await saved())[0].due>after.minutes)
    await press('Close')
    await click(prompt)
    await press('Clear bed')
    await press('Clear bed')
    assert.deepEqual(plots(await saved()),[])
    await prompt.waitFor({state:'hidden'})
    // Using the entire chosen stack must not silently switch to mixed timber.
    await page.keyboard.press('b')
    await press('Craft')
    await click(page.locator('.pageList .panelChoice').filter({hasText:'Light a campfire'}))
    const timber=detail.getByLabel('Choose timber')
    await click(timber)
    await click(page.locator('#gameChoices').getByRole('option',{name:/Honey oak × 2/}))
    assert.equal(await timber.inputValue(),'honeyoak')
    await press('Craft item')
    const crafted=await saved()
    assert.equal(crafted.bag.wood,1)
    assert.equal(crafted.bag.honeyoak,0)
    assert.equal(await timber.inputValue(),'honeyoak')
    assert.match(await detail.innerText(),/Honey oak/)
    assert.deepEqual(errors,[])
    console.log('Nature planting, world seedbed, refining, reload, pinning and tending',width)
  }finally{await browser.close()}
}

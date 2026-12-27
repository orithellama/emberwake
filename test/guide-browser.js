import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {catalogue,pageSize} from '../public/catalogue.js'
import {gearCount,tiers} from '../public/gear.js'
import {disciplines} from '../public/disciplines.js'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined})
const url=new URL('./wiki.html',process.env.GAME_URL||'http://127.0.0.1:4281/').href
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1440,height:940}})
  page.setDefaultTimeout(5000)
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto(url)
  await page.locator('.card').first().waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'test-results/wiki.png'})
  await page.fill('#query','Vesper')
  await page.locator('[data-id="planet-vesper"]').click()
  await page.locator('.article').getByText(/0\.22 g/).first().waitFor()
  await page.locator('[title="Save entry"]').click()
  await page.reload()
  await page.locator('[title="Remove from saved"]').waitFor()
  await page.click('#saved')
  assert.equal(await page.locator('.card').count(),1)
  await page.goto(url+'?category=Gear&slot=Staff#gear-3360')
  await page.locator('.article').getByText('Fire of the Night Staff',{exact:true}).waitFor()
  assert.equal(await page.inputValue('#slot'),'Staff')
  await page.click('[data-cat="Gear"]')
  await page.selectOption('#rarity','Legendary')
  for(const slot of ['Wand','Shield','Crossbow']){
    await page.selectOption('#slot',slot)
    const card=page.locator('.card').first()
    await card.click()
    assert.equal(await card.evaluate(el=>el.style.getPropertyValue('--tone')),tiers.at(-1).color)
    await page.locator('.article').getByText(slot,{exact:true}).first().waitFor()
  }
  await page.selectOption('#slot','Sword')
  await page.locator('.card').first().click()
  await page.screenshot({path:'test-results/wiki-sword.png'})
  // Go through the live paginated grid. Read the actual rendered image, so
  // a missing canvas or a fully transparent sprite fails this test.
  const seen=await page.evaluate(async()=>{
    const {catalogue,pageSize}=await import('./catalogue.js')
    const result=new Set(),blank=[],gear=new Set(),spells=new Set()
    const spellIds=new Set(catalogue.filter(p=>p.art[0]==='icon'&&p.art[1].startsWith('spell-')).map(p=>p.id))
    for(let i=1;i<=Math.ceil(catalogue.length/pageSize);i++){
      history.replaceState({},'','?page='+i)
      window.dispatchEvent(new PopStateEvent('popstate'))
      for(const row of document.querySelectorAll('.card')){
        const id=row.dataset.id,image=row.querySelector('.art canvas')
        result.add(id)
        if(!image||!image.getContext('2d').getImageData(0,0,image.width,image.height).data.some((v,i)=>i%4===3&&v>0))blank.push(id)
        if(id.startsWith('gear-'))gear.add(image.toDataURL())
        if(spellIds.has(id))spells.add(image.toDataURL())
      }
    }
    return {count:result.size,designs:gear.size,spells:spells.size,blank}
  })
  console.log(seen)
  assert.equal(seen.count,catalogue.length)
  assert.deepEqual(seen.blank,[])
  assert.equal(seen.designs,gearCount)
  assert.equal(seen.spells,disciplines.staff.length)
  await page.setViewportSize({width:844,height:390})
  await page.goto(url+'#creature-demon')
  await page.locator('dialog[open] .article').waitFor()
  await page.screenshot({path:'test-results/wiki-mobile.png'})
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({state:'hidden'})
  if(await page.locator('#category').isVisible())await page.selectOption('#category','Planets')
  else await page.click('[data-cat="Planets"]')
  const worlds=catalogue.filter(p=>p.category==='Planets')
  const planets=new Set()
  for(let i=0;i<Math.ceil(worlds.length/pageSize);i++){
    if(i)await page.locator('[aria-label="Next page"]:visible').first().click()
    const ids=await page.locator('.card').evaluateAll(rows=>rows.map(row=>row.dataset.id))
    assert.equal(ids.length,Math.min(pageSize,worlds.length-i*pageSize))
    ids.forEach(id=>planets.add(id))
  }
  assert.deepEqual(planets,new Set(worlds.map(o=>o.id)))
  assert.equal([...planets].filter(id=>id.startsWith('space-survey-')).length,15)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}

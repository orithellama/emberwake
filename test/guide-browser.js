import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {catalogue} from '../public/catalogue.js'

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
  await page.click('[data-cat="Gear"]')
  await page.selectOption('#rarity','Legendary')
  await page.selectOption('#slot','Sword')
  await page.locator('.card').first().click()
  await page.screenshot({path:'test-results/wiki-sword.png'})
  // Go through the live paginated grid. Read the actual rendered image, so
  // a missing canvas or a fully transparent sprite fails this test.
  const seen=await page.evaluate(async()=>{
    const {catalogue,pageSize}=await import('./catalogue.js')
    const result=new Set(),blank=[],gear=new Set()
    for(let i=1;i<=Math.ceil(catalogue.length/pageSize);i++){
      history.replaceState({},'','?page='+i)
      window.dispatchEvent(new PopStateEvent('popstate'))
      for(const row of document.querySelectorAll('.card')){
        const id=row.dataset.id,image=row.querySelector('.art canvas')
        result.add(id)
        if(!image||!image.getContext('2d').getImageData(0,0,image.width,image.height).data.some((v,i)=>i%4===3&&v>0))blank.push(id)
        if(id.startsWith('gear-'))gear.add(image.toDataURL())
      }
    }
    return {count:result.size,designs:gear.size,blank}
  })
  console.log(seen)
  assert.equal(seen.count,catalogue.length)
  assert.deepEqual(seen.blank,[])
  assert.equal(seen.designs,3360)
  await page.setViewportSize({width:844,height:390})
  await page.goto(url+'#creature-demon')
  await page.locator('dialog[open] .article').waitFor()
  await page.screenshot({path:'test-results/wiki-mobile.png'})
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({state:'hidden'})
  if(await page.locator('#category').isVisible())await page.selectOption('#category','Planets')
  else await page.click('[data-cat="Planets"]')
  assert.equal(await page.locator('.card').count(),catalogue.filter(p=>p.category==='Planets').length)
  assert.equal(await page.locator('[data-id^="space-survey-"]').count(),3)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}

import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const site=new URL(process.env.WIKI_URL||'http://127.0.0.1:4369/')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined})
try{
  const page=await browser.newPage({serviceWorkers:'block'})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  page.on('requestfailed',r=>{
    // Chrome may cancel an in-flight favicon on the next history change.
    // Check the deployed icon directly as well as any actual HTTP errors.
    if(new URL(r.url()).pathname==='/mark.svg'&&r.failure()?.errorText==='net::ERR_ABORTED')return
    errors.push([r.url(),r.failure()?.errorText])
  })
  await page.goto(site.origin)
  const icon=await page.request.get(new URL('/mark.svg',site).href)
  assert.equal(icon.status(),200)
  assert.match(await icon.text(),/<svg\b/)
  await page.locator('#grid .card').first().waitFor()
  assert.equal(await page.locator('#world').count(),0)
  await page.click('[data-cat="Gear"]')
  await page.click('#rarity')
  await page.locator('#gameChoices').getByRole('option',{name:'Rare',exact:true}).click()
  const card=page.locator('#grid .card').first()
  const name=await card.locator('.label').innerText()
  await card.click()
  assert.equal(await page.innerText('#title'),name)
  await page.click('.articleNav .back')
  await card.waitFor()
  assert.equal(await page.inputValue('#rarity'),'Rare')

  await page.goto(new URL('/wiki.html?category=Guides&q=weather#guide-weather',site).href)
  await page.click('.refs a[href$="#weather-0"]')
  await page.getByRole('heading',{name:'Bloomreach weather'}).waitFor()
  await page.click('.articleNav .back')
  await page.locator('[data-id="guide-weather"]').waitFor()
  assert.equal(await page.inputValue('#query'),'weather')
  assert.equal(await page.inputValue('#category'),'Guides')

  const phone=await browser.newPage({isMobile:true,hasTouch:true,serviceWorkers:'block'})
  phone.on('pageerror',e=>errors.push(e.message))
  const cdp=await phone.context().newCDPSession(phone)
  for(const [width,height] of [[390,844],[844,390]]){
    await phone.setViewportSize({width,height})
    const insets=width<height?{top:47,bottom:34,left:0,right:0}:{top:0,bottom:21,left:47,right:47}
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
    await phone.goto(site.origin)
    await phone.locator('.card').first().waitFor()
    assert.ok(await phone.locator('.wikiScroll').evaluate(n=>n.clientWidth>n.clientHeight&&n.scrollWidth===n.clientWidth))
    const frame=await phone.locator('.wikiScroll').boundingBox()
    assert.ok(frame.x>=insets.left&&frame.x+frame.width<=width-insets.right)
    assert.ok(frame.y>=insets.top&&frame.y+frame.height<=height-insets.bottom)
    await phone.tap('#category')
    await phone.locator('#gameChoices').getByRole('option',{name:/^Guides/}).tap()
    const entry=phone.locator('[data-id="guide-weather"]')
    await entry.scrollIntoViewIfNeeded()
    const y=await phone.locator('.wikiScroll').evaluate(n=>n.scrollTop)
    assert.ok(y>0)
    await entry.tap()
    await phone.locator('#title').waitFor()
    assert.equal(await phone.locator('.wikiScroll').evaluate(n=>n.scrollTop),0)
    await phone.tap('.articleNav .back')
    await entry.waitFor()
    assert.equal(await phone.inputValue('#category'),'Guides')
    assert.ok(Math.abs(await phone.locator('.wikiScroll').evaluate(n=>n.scrollTop)-y)<2)
    await phone.fill('#query','weather')
    await entry.tap()
    await phone.goBack()
    await entry.waitFor()
    assert.equal(await phone.inputValue('#query'),'weather')
  }
  await phone.close()
  assert.deepEqual(errors,[])

  for(const path of ['/main.js','/game.js','/server.js','/party.js','/public/index.html']){
    const res=await page.request.get(new URL(path,site).href)
    assert.equal(res.status(),404,path+' must stay out of the wiki deployment')
  }
  console.log('Standalone wiki browsing, deep links, landscape touch controls, dropdowns and game exclusion passed on',site.origin)
}finally{await browser.close()}

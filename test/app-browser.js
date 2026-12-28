// Simulate the iPhone browser and installed display modes separately.
// Real Home Screen installation remains an OS action on the phone.
import {chromium,webkit,devices} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const browser=process.env.WEBKIT
  ?await webkit.launch({executablePath:process.env.WEBKIT})
  :await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
const screenshot=name=>'test-results/'+(process.env.WEBKIT?'webkit-':'')+name+'.png'
const errors=[]
async function phone(standalone){
  const page=await browser.newPage({...devices['iPhone 13 landscape'],viewport:{width:844,height:390},deviceScaleFactor:1})
  page.setDefaultTimeout(12000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url())})
  await page.addInitScript(flag=>{
    Object.defineProperty(navigator,'standalone',{value:flag,configurable:true})
    localStorage.setItem('ember:muted','true')
  },standalone)
  await page.goto(url)
  await page.locator('#choices button.primary').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  return page
}
try{
  await mkdir('test-results',{recursive:true})
  const safari=await phone(false)
  const manifest=await safari.request.get(new URL(await safari.locator('link[rel=manifest]').getAttribute('href'),url).href)
  assert.match(manifest.headers()['content-type'],/^application\/manifest\+json/)
  const config=await manifest.json()
  assert.equal(config.display,'standalone')
  assert.equal(config.orientation,'landscape')
  assert.equal(config.start_url,'./')
  assert.equal(await safari.locator('meta[name=apple-mobile-web-app-capable]').getAttribute('content'),'yes')
  const icon=await safari.locator('link[rel=apple-touch-icon]').getAttribute('href')
  for(const {src,sizes} of [...config.icons,{src:icon,sizes:'180x180'}]){
    assert.equal(await safari.evaluate(async src=>{
      const img=new Image()
      img.src=src;await img.decode()
      return img.naturalWidth+'x'+img.naturalHeight
    },src),sizes)
  }
  for(const [width,height] of [[667,375],[568,320],[844,390]]){
    await safari.setViewportSize({width,height})
    const clear=await safari.locator('#choices button').evaluateAll(buttons=>buttons.every(btn=>{
      const r=document.createRange()
      r.selectNodeContents(btn.firstChild)
      const label=r.getBoundingClientRect()
      const icon=btn.querySelector('canvas,i').getBoundingClientRect()
      return label.left>=icon.right+3&&label.right<=btn.getBoundingClientRect().right-4
    }))
    assert.ok(clear,'Title menu icons should leave room for their labels at '+width+'×'+height)
  }
  await safari.screenshot({path:screenshot('iphone-title')})
  await safari.getByRole('button',{name:'Add to Home Screen',exact:true}).tap()
  await safari.getByText(/Open as Web App/).waitFor()
  await safari.screenshot({path:screenshot('iphone-install')})
  assert.equal(await safari.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length),0)
  await safari.close()

  const app=await phone(true)
  assert.equal(await app.locator('#links a').getAttribute('target'),'_blank')
  await app.getByRole('button',{name:'Bring a save',exact:true}).tap()
  await app.locator('#offlineStatus').filter({hasText:/ready offline/}).waitFor()
  await app.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await app.screenshot({path:screenshot('iphone-transfer')})
  const paths=await app.evaluate(async()=>{
    const store=await caches.open((await caches.keys()).find(name=>name.startsWith('emberwake:')))
    return (await store.keys()).map(req=>new URL(req.url).pathname.split('/').pop())
  })
  for(const asset of ['index.html','wiki.html','wiki-combat.js','wiki-travel.js','wiki-weather.js','dropdowns.css','dropdowns.js','map-worker.js','three.core.js','spellcraft.js','household.js','estate.css','companions.css','build.css'])assert.ok(paths.includes(asset),asset)
  for(const api of ['party','mobile','sw.js'])assert.ok(!paths.includes(api),api)
  await app.context().setOffline(true)
  await app.reload()
  await app.locator('#choices button.primary').waitFor()
  await app.getByRole('button',{name:'Bring a save',exact:true}).tap()
  await app.locator('#offlineStatus').filter({hasText:/ready offline/}).waitFor()
  await app.locator('.close').tap()
  await app.setViewportSize({width:390,height:844})
  await app.waitForFunction(()=>document.querySelector('#world').clientWidth>document.querySelector('#world').clientHeight)
  await app.setViewportSize({width:844,height:390})
  const [guide]=await Promise.all([app.context().waitForEvent('page'),app.locator('#links a').tap()])
  assert.equal(await app.locator('#choices button.primary').isVisible(),true)
  await guide.locator('.card').first().waitFor()
  for(const [q,id] of [['Saddlebags','guide-stable'],['Hiring villagers','guide-villagers'],['Training at range','guide-reach'],['Quick camp','outdoor-building']]){
    await guide.fill('#query',q)
    await guide.locator('[data-id="'+id+'"]').waitFor()
  }
  await guide.fill('#query','Vesper')
  await guide.locator('[data-id="planet-vesper"]').tap()
  await guide.locator('.location').waitFor()
  await guide.screenshot({path:screenshot('iphone-wiki')})
  for(const css of ['.location','.category[aria-pressed=true]']){
    const style=await guide.locator(css).first().evaluate(n=>{
      const s=getComputedStyle(n)
      return [s.borderLeft,s.borderRight,s.boxShadow]
    })
    assert.equal(style[0],style[1]);assert.equal(style[2],'none')
  }
  await guide.tap('.articleNav .back')
  await guide.locator('#query').waitFor()
  assert.equal(await guide.inputValue('#query'),'Vesper')
  await guide.fill('#query','Weather and storm forecasts')
  await guide.tap('[data-id="guide-weather"]')
  await guide.tap('.refs a[href$="#weather-0"]')
  await guide.getByRole('heading',{name:'Bloomreach weather'}).waitFor()
  await guide.close()
  await app.locator('#choices button.primary').tap()
  await app.locator('#minimap').tap()
  await app.locator('.atlasCanvas[aria-busy=false]').waitFor()
  await app.screenshot({path:screenshot('iphone-atlas')})
  assert.deepEqual(errors,[])
  console.log('Home Screen UI, icons, orientation, offline reload, wiki and atlas passed.',paths.length,'cached assets.')
}finally{await browser.close()}

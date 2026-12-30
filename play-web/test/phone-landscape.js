// Run npm run test:phone-landscape with an optional -- --webkit.
// Exercises source files and a disposable loopback world.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium,webkit} from 'playwright'
import {checkTitleFooter} from './public-frame.js'

const safari=process.argv.includes('--webkit')
const port='4378',origin='http://127.0.0.1:'+port
const host=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
const failures=[]

async function phone(browser,viewport,insets){
  const portrait=viewport.width<viewport.height,mode=portrait?'Portrait':'Landscape'
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:3})
  page.setDefaultTimeout(12000)
  if(safari){
    // Playwright WebKit has no CDP inset override. Substitute only the
    // hardware values in the test responses and exercise the same layout.
    await page.route('**/*.css',async route=>{
      const response=await route.fetch()
      const body=(await response.text()).replace(/env\(safe-area-inset-(left|right|top|bottom)(,0px)?\)/g,(_,edge)=>insets[edge]+'px')
      await route.fulfill({response,body})
    })
  }else{
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
  }
  await page.addInitScript(()=>localStorage.setItem('ember:muted','true'))
  const fail=text=>failures.push(mode+' '+page.url().slice(origin.length)+' · '+text)
  page.on('pageerror',err=>fail(err.message))
  page.on('response',res=>{if(res.status()>=400)fail(res.status()+' '+res.url())})
  const find=target=>typeof target==='string'?page.locator(target):target
  const button=name=>page.getByRole('button',{name,exact:true})
  const round=box=>Object.values(box).map(Math.round).join(', ')
  async function ready(){
    const dimensions=await page.evaluate(async()=>{
      await document.fonts.ready
      const div=document.createElement('div')
      div.style.cssText='position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
      document.body.append(div)
      const style=getComputedStyle(div)
      const padding=['Top','Right','Bottom','Left'].map(edge=>parseFloat(style['padding'+edge]))
      div.remove()
      return [innerWidth,innerHeight,...padding]
    })
    assert.deepEqual(dimensions.slice(0,2),[viewport.width,viewport.height])
    if(!safari)assert.deepEqual(dimensions.slice(2),[insets.top,insets.right,insets.bottom,insets.left])
  }
  async function check(target,{scroll=false,wide=false}={}){
    const node=find(target)
    await node.waitFor()
    const name=typeof target==='string'?target:await node.getAttribute('aria-label')||await node.innerText()
    if(scroll)await node.evaluate(el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'}))
    const rect=await node.boundingBox()
    const {x,y,width,height}=rect
    if(wide&&(portrait?height<=width:width<=height))fail(name+' should be landscape')
    if(x<insets.left-1||x+width>viewport.width-insets.right+1||y<insets.top-1||y+height>viewport.height-insets.bottom+1)
      fail(name+' outside safe area at '+round(rect))
    const blocked=await node.evaluate(el=>{
      if(!el.matches('button,a,input,select,#joystick'))return false
      const r=el.getBoundingClientRect()
      const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      return !el.contains(top)&&(top?.closest('[id]')?.id||top?.tagName||'offscreen')
    })
    if(blocked)fail(name+' covered by '+blocked)
  }
  const tap=target=>find(target).tap()
  async function logo(){
    await ready()
    await check('#logo',{wide:true})
    assert.ok(await page.locator('#logo').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v)))
  }
  await page.goto(origin)
  await logo()
  assert.match(await page.locator('#landing').evaluate(el=>getComputedStyle(el).backgroundImage),/title\.webp/)
  const layers=['titleScarf','titleWater','titleClouds']
  await Promise.all(layers.map(async name=>{
    const layer=page.locator('.titleWind canvas.'+name).first()
    await layer.waitFor()
    // Compare small thumbnails inside the browser, skipping initial blank frames.
    const moving=await layer.evaluate(async el=>{
      const sample=document.createElement('canvas')
      sample.width=96;sample.height=64
      const g=sample.getContext('2d',{willReadFrequently:true})
      g.globalCompositeOperation='copy'
      const crop=el.classList.contains('titleScarf')?[390,0,80,130]:[0,0,el.width,el.height]
      let first
      for(let i=0;i<25;i++){
        g.drawImage(el,...crop,0,0,96,64)
        const pixels=g.getImageData(0,0,96,64).data
        if(pixels.some(v=>v)){
          first??=pixels
          if(pixels.some((v,j)=>v!==first[j]))return true
        }
        await new Promise(resolve=>setTimeout(resolve,160))
      }
      return false
    })
    assert.ok(moving,mode+' '+name+' should animate')
  }))
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('.titleWind canvas:visible').first().waitFor({state:'hidden'})
  await page.emulateMedia({reducedMotion:'no-preference'})
  for(const name of layers)await page.locator('.titleWind canvas.'+name).first().waitFor()
  if(!portrait){
    // Test the production image placement as well as the local CSS fallback.
    // The iPhone 16 Pro's camera housing ends at about 264pt in landscape.
    const framing=await page.evaluate(async()=>{
      const art=new Image()
      art.id='titleArt'
      art.src='/title.webp'
      await art.decode()
      const landing=document.querySelector('#landing')
      const size=getComputedStyle(landing).backgroundSize
      landing.prepend(art)
      const box=art.getBoundingClientRect()
      const cloth=landing.querySelector('.titleWind canvas.titleScarf').getBoundingClientRect()
      art.remove()
      return {tail:box.y+box.height*.50,right:box.right,size,dimensions:[art.naturalWidth,art.naturalHeight],
        dx:cloth.x-(box.x+box.width*1170/1672),dy:cloth.y-(box.y+box.height*320/941)}
    })
    assert.deepEqual(framing.dimensions,[1672,941],'Keep the backdrop aligned with the animated layers')
    assert.ok(Math.abs(framing.dx)<1&&Math.abs(framing.dy)<1,'Anchor scarf to the collar')
    assert.ok(framing.tail>264 && framing.tail<280,'Keep the ship below the cutout')
    assert.ok(Math.abs(framing.right-viewport.width)<1)
    assert.notEqual(framing.size,'cover')
  }
  await page.getByText(/^Players online · 0$/).waitFor()
  await checkTitleFooter(page)
  assert.equal(await page.locator('#links,#titleCreate,#titleServers').count(),0)
  const rows=await page.locator('#choices > *').evaluateAll(nodes=>nodes.map(n=>[n.id,n.offsetLeft,n.offsetWidth,n.offsetTop,n.offsetHeight]))
  assert.deepEqual(rows.map(r=>r[0]),['titlePlay','titleScores','titleGuide','titleWiki','titleSettings'])
  for(const [i,[id,left,width,top]] of rows.entries()){
    assert.equal(left,rows[0][1])
    assert.equal(width,rows[0][2])
    if(i)assert.ok(top>=rows[i-1][3]+rows[i-1][4])
    await check('#'+id)
  }
  for(const id of ['#titleOnline','#subtitle','#titleSound','#version'])await check(id)
  for(const [first,second] of [['#logo','#titleSound'],['#version','#titleSettings'],['#titleSound','#titleSettings'],['#version','#titleSound']]){
    const a=await find(first).boundingBox(),b=await find(second).boundingBox()
    assert.ok(a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y,first+' overlaps '+second)
  }
  await check('#downloadApps')
  await tap('#downloadApps')
  await check('#panel',{wide:true})
  for(const device of ['iOS','iPadOS','macOS']){
    const selector='[data-device="'+device+'"]'
    await tap(selector)
    assert.equal(await find(selector).getAttribute('aria-pressed'),'true')
    assert.equal(await find('#installTitle').innerText(),device+' · Coming soon')
    assert.match(await find('#installHelp').innerText(),device==='macOS'?/Add to Dock/:/Add to Home Screen/)
  }
  assert.equal(await find('#downloads a').count(),0)
  await check('#installHelp',{scroll:true,wide:true})
  await tap('#panel .close')
  for(const [toggle,last] of [['#titleSettings','#zoom'],['#titleGuide','#guide a']]){
    await tap(toggle)
    await check('#panel',{wide:true})
    await check('#heading',{wide:true})
    await check('#panel .close')
    await check(last,{scroll:true})
    if(toggle==='#titleSettings'){
      assert.equal(await find('#togglePerformanceHud').getAttribute('aria-pressed'),'true')
      await tap('#togglePerformanceHud')
      assert.equal(await page.evaluate(()=>localStorage.getItem('ember:performanceHud')),'off')
      await tap('#togglePerformanceHud')
      await check('#settings .sourceLink',{scroll:true})
      assert.match(await page.locator('#settings').innerText(),/We encourage you to build your own game/)
      assert.equal(await page.locator('#settings .sourceLink').getAttribute('href'),'https://github.com/orithellama/emberwake')
      await check('#titleEditHud',{scroll:true})
      await tap('#titleEditHud')
      await check('#hudEditor',{wide:true})
      await tap('[data-hud-id="attack"]')
      await tap('#hudLarger')
      assert.equal(await page.locator('#attack').evaluate(node=>node.style.scale),'1.05')
      await check('#hudSave')
      await tap('#hudSave')
      await check('#titleEditHud')
      await tap('#titleEditHud')
      assert.equal(await page.locator('#attack').evaluate(node=>node.style.scale),'1.05')
      await tap('#hudResetAll')
      await tap('#hudSave')
    }
    await tap('#panel .close')
    await page.locator('#panel').waitFor({state:'hidden'})
  }
  await tap('#titleScores')
  await page.waitForURL(origin+'/highscores')
  await logo()
  assert.equal(await page.locator('nav a[aria-current]').evaluate(el=>getComputedStyle(el).boxShadow),'none')
  await check('#metric',{scroll:true})
  await tap('#metric')
  await check('#gameChoices')
  const duels=page.getByRole('listbox').getByRole('option',{name:/Duel Arena/})
  await check(duels,{scroll:true})
  await tap(duels)
  assert.equal(await page.locator('#metric').inputValue(),'duels')
  await check('#refresh',{scroll:true})
  await check('footer a[href="/"]',{scroll:true})
  await tap('footer a[href="/"]')
  await page.waitForURL(origin+'/')
  await tap('#titlePlay')
  await page.waitForURL(origin+'/worlds')
  await logo()
  await check('#turn',{scroll:true})
  await tap('#turn')
  await check('#name',{scroll:true})
  await page.locator('#name').fill(mode)
  await check('#createPilot',{scroll:true})
  await tap('#createPilot')
  await check('#friendHeading',{scroll:true})
  await check('#createServer',{scroll:true})
  await check('#myServers',{scroll:true})
  await check('#w1',{scroll:true})
  await tap('#w1')
  await page.waitForURL(origin+'/?world=1')
  for(const id of ['#loading','#landing'])await page.locator(id).waitFor({state:'hidden'})
  await ready()
  await check('#clock')
  await check('#worldStats')
  await find('#worldStats .playerTotal').filter({hasText:/^1$/}).waitFor()
  const liveMeter=()=>page.waitForFunction(()=>['ping','fps'].every(name=>
    /^\d+$/.test(document.querySelector('#performanceHud .'+name).textContent)))
  await liveMeter()
  await check('#performanceHud')
  assert.equal(await find('#clockDetails').isVisible(),false)
  assert.equal(await find('#statsDetails').isVisible(),false)
  await tap('#clock')
  await check('#clockDetails')
  assert.match(await find('#time').innerText(),/^Day \d+\s*·\s*\d\d:\d\d\s*·\s*[\d.]+ g$/)
  await tap('#worldStats')
  assert.equal(await find('#clockDetails').isVisible(),false)
  await check('#statsDetails')
  await check('#worldOnline')
  assert.equal(await find('#worldOnline').textContent(),'1 online')
  for(const label of ['ping','serverTime','queueTime','syncTime']){
    await find('#statsDetails .'+label).filter({hasText:/^<?\d+ ms$/}).waitFor()
  }
  await find('#statsDetails .fps').filter({hasText:/^\d+ FPS$/}).waitFor()
  for(const id of ['#attack','#use','#guard','#switch','#special','#blink'])await check(id)
  await tap('#worldStats')
  assert.equal(await find('#statsDetails').isVisible(),false)
  await tap(button('Settings (Esc)'))
  await check('#togglePerformanceHud',{scroll:true})
  await tap('#togglePerformanceHud')
  assert.equal(await find('#performanceHud').isVisible(),false)
  assert.equal(await page.evaluate(()=>localStorage.getItem('ember:performanceHud')),'off')
  await tap('#togglePerformanceHud')
  await tap(button('Close'))
  await liveMeter()
  assert.equal(await find('#performanceHud').isVisible(),true)
  await check('#player',{wide:true})
  for(const id of ['#region','#quest','#worldPilots','#minimap','#joystick','#attack','#use','#dodge','#guard','#switch','#special','#blink','#quickTray'])await check(id)
  assert.equal(await page.locator('#quickTray button').count(),8)
  assert.equal(await page.locator('#hotbar .slot').count(),8)
  for(const item of await page.locator('#nav button:visible,#hotbar .slot').all())await check(item)
  // Both axes turn with the playfield. Test the actual hit rectangles,
  // including edges where adjacent thumb targets must never overlap.
  const overlaps=await page.evaluate(()=>{
    const buttons=[...document.querySelectorAll('#hud button,#joystick')].filter(el=>el.offsetWidth)
    const collisions=[]
    for(let i=0;i<buttons.length;i++)for(let j=i+1;j<buttons.length;j++){
      const a=buttons[i].getBoundingClientRect(),b=buttons[j].getBoundingClientRect()
      if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)
        collisions.push([buttons[i],buttons[j]].map(el=>el.id||el.getAttribute('aria-label')))
    }
    return collisions
  })
  assert.deepEqual(overlaps,[])
  await tap(button('Menus (N)'))
  await tap(button('Hotbar'))
  await check('#modal[data-panel="hotbar"] #panel',{wide:true})
  await tap(button('Close'))
  await tap('#minimap')
  await check('#panel',{wide:true})
  await check(button('Close'))
  await check(button('Teleports'))
  await tap(button('Teleports'))
  for(const label of ['Trade & raids','Wilderness','Duel Arena'])await check(button(label),{scroll:true})
  await tap(button('Close'))
  await page.locator('#modal').waitFor({state:'hidden'})
  await page.close()
}
let browser
try{
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Host unavailable')),15000)
    host.stdout.on('data',data=>{if(data.toString().includes(origin)){clearTimeout(timer);resolve()}})
    host.once('exit',()=>{clearTimeout(timer);reject(Error('Host ended'))})
  })
  browser=safari?await webkit.launch({executablePath:process.env.WEBKIT||undefined}):
    await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await phone(browser,{width:402,height:874},{top:62,right:0,bottom:34,left:0})
  await phone(browser,{width:874,height:402},{top:0,right:62,bottom:21,left:62})
  assert.equal(failures.length,0,failures.join('\n'))
  console.log('iPhone 16 Pro · Both orientations passed title, dialogs, scores, lobby, gameplay and map checks.')
}finally{
  await browser?.close()
  if(host.exitCode===null&&host.signalCode===null){
    const ended=once(host,'exit')
    host.kill()
    await ended
  }
}

import {engineStep} from '../public/kingdoms.js'
import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'
import {worlds} from '../public/lore.js'
import {zoneKey} from '../public/world.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const slot='emberwake:slot:1'
async function visit(browser,width,height){
  const mobile=width<1000,errors=[]
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
  page.setDefaultTimeout(9000)
  page.on('pageerror',err=>errors.push(err.message))
  const at=css=>page.locator(css)
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),slot)
  const click=node=>mobile?node.tap():node.click()
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
  const press=(name,scope)=>click(button(name,scope))
  const row=text=>at('.placeRow').filter({hasText:text})
  const shot=scene=>page.screenshot({path:'test-results/places-'+scene+'-'+width+'.png'})
  async function checkLayout(){
    const issues=await page.evaluate(()=>{
      const problems=[]
      for(const el of document.querySelectorAll('#panel,.atlasTabs,.atlasInfo,.atlasLegend,.atlasPlaces,.placeFilters,.placeRow,.atlasEditor')){
        const b=el.getBoundingClientRect()
        if(b.left<-.5||b.right>innerWidth+.5||el.scrollWidth>el.clientWidth+1)problems.push(el.className+' too wide')
        if(!b.height||!b.width)problems.push(el.className+' collapsed')
        if(el.id==='panel'&&(b.top<-.5||b.bottom>innerHeight+.5))problems.push('panel too tall')
      }
      return problems
    })
    assert.deepEqual(issues,[],width+'px '+issues)
  }
  const g=new Game(newGame(413)),city=g.goals.city
  g.jump(...city)
  assert.ok(!g.s.waystones[zoneKey(0,...city)])
  function lightStone(){
    const stone=g.zone.objects.find(o=>o.waystone)
    g.move(stone.x,stone.y+10)
    g.use(stone)
  }
  lightStone()
  g.jump(...g.goals.village)
  g.s.journey.step=engineStep
  g.s.gear.warp=true;g.s.progress[0].boss=true
  g.jump(0,0,0,-42,'',1)
  g.jump(...g.goals.city)
  lightStone()
  g.jump(0,0,0,-42,'',0)
  await page.addInitScript(([key,fixture])=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture))
    localStorage.setItem('ember:muted','true')
  },[slot,g.s])
  async function start(){
    await page.goto(url)
    await press('Continue')
    await page.evaluate(()=>document.fonts.ready)
    await click(at('#minimap'))
    await at('.atlasCanvas').waitFor()
  }
  await start()
  await checkLayout()
  await press('Places')
  const name=page.getByLabel('Point name',{exact:true})
  const query=page.getByLabel('Find a place or world',{exact:true})
  await name.fill('Pond')
  await press('Save here')
  assert.equal((await saved()).waypoints[0].name,'Pond')
  await press('Edit',row('Pond'))
  await name.fill('Fishing camp')
  await press('Rename')
  const point=(await saved()).waypoints[0]
  assert.equal(point.name,'Fishing camp')
  await press('Cities')
  await checkLayout()
  await shot('cities')
  await query.fill(worlds[1].town)
  assert.equal(await at('.placeRow').count(),1)
  assert.ok(await button('Teleport',row(worlds[1].town)).isEnabled())
  await press('Routes')
  assert.equal(await at('.routeRow').count(),20)
  await query.fill('Qasra')
  await checkLayout()
  assert.equal(await at('.routeRow').count(),1)
  await shot('routes')
  await press('Explored')
  await press('Set respawn',row(worlds[0].village))
  assert.ok((await saved()).revival)
  assert.ok(await button('Respawn ✓',row(worlds[0].village)).isDisabled())
  await checkLayout()
  assert.ok(await button('Unlit',row(worlds[0].village)).isDisabled())
  await press('Save',row(worlds[0].village))
  await name.fill('Post office')
  await press('Save point')
  assert.equal((await saved()).waypoints.length,2)
  await checkLayout()
  await shot('saved')
  await press('Remove',row('Post office'))
  await press('Delete',row('Post office'))
  assert.deepEqual((await saved()).waypoints,[point])
  await press('Cities')
  await press('Teleport',row(worlds[0].town))
  await at('#panel').waitFor({state:'hidden'})
  const s=await saved()
  assert.deepEqual([s.i,s.j],city)
  assert.ok(s.teleportReadyAt>Date.now()+23*60000)
  await start()
  assert.ok(await button('Recall').isDisabled())
  assert.match(await at('.atlasCharge').textContent(),/Teleport (23|24):\d\d/)
  await press('Ship')
  assert.ok(await button('Teleport').isDisabled())
  await checkLayout()
  await shot('charging')
  await press('Places')
  const go=button('Teleport',row('Fishing camp'))
  assert.ok(await go.isDisabled())
  // Advance only the page's wall clock. The live counter must refresh while
  // the map is still open, even though gameplay itself is paused.
  await page.clock.setFixedTime(new Date(s.teleportReadyAt+1000))
  await click(go)
  await at('#panel').waitFor({state:'hidden'})
  const returned=await saved()
  for(const k of ['r','i','j','x','y'])assert.equal(returned[k],point[k],k)
  assert.ok(returned.teleportReadyAt>s.teleportReadyAt)
  await click(at('#minimap'))
  await press('Places')
  await press('Routes')
  await query.fill('Qasra')
  const ticket=row('Qasra').locator('[data-mode="caravan"]')
  assert.ok(await ticket.isEnabled())
  await click(ticket)
  await at('#panel').waitFor({state:'hidden'})
  const arrival=await saved(),qasra=arrival.realms[0].sites.find(p=>p.name==='Qasra')
  assert.deepEqual([arrival.i,arrival.j],[qasra.i,qasra.j])
  assert.ok(arrival.bag.coin<returned.bag.coin)
  assert.equal(arrival.teleportReadyAt,returned.teleportReadyAt)
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Passed saved points, cities, Recall and cooldown at',width,height)
}
for(const [engine,sizes] of [[chromium,[[1440,900],[844,390],[568,320]]],[webkit,[[812,375]]]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT||undefined})
  try{for(const size of sizes)await visit(browser,...size)}finally{await browser.close()}
}

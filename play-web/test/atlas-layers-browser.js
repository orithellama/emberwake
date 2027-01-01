import {campaign} from '../public/kingdoms.js'
// Run against a local server. Each page owns a temporary browser profile.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {newGame,Game} from '../public/game.js'
import {Expedition} from '../public/space.js'
import {enterPlanet} from '../public/frontier.js'
import {lairs} from '../public/frontier-ecology.js'
import {shoals} from '../public/fish-species.js'
import {zoneKey} from '../public/world.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
const key='emberwake:slot:1'
async function check(browser,width,height,state){
  const errors=[],mobile=width<900
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.message))
  const at=selector=>page.locator(selector)
  const press=b=>mobile?b.tap():b.click()
  const button=name=>page.getByRole('button',{name,exact:true})
  const pick=id=>press(at('[data-destination="'+id+'"]'))
  const fixture=new Game(newGame(413)),s=fixture.s
  const dangers=lairs(s.seed,s.r)
  s.changes[dangers[0].id]=1
  if(state!=='offline'){
    s.journey.step=campaign.length
    s.gear.warp=1;s.progress[0].boss=true
    if(state!=='remote')Object.assign(s,{x:-94,y:-38})
  }
  if(state==='ocean'){
    s.inOrbit=true
    const run=new Expedition(fixture)
    s.space.kit.mask=true
    assert.ok(enterPlanet(s,run.bodies.find(o=>o.id==='planet0')))
  }
  const rods=state==='ocean'||state==='ready'
  if(rods){
    // Both worlds use the Bloomreach palette and identical coordinates.
    // Their rod IDs, cast IDs and fishing grounds must remain independent.
    const line={r:0,i:2,j:1,x:0,y:0,tx:0,ty:18,bait:'bare',inside:'',rank:1,duration:30,remaining:0}
    s.fishing.casts=12
    s.fishing.lines=[
      {...line,n:2,cast:10,ground:0},
      {...line,n:3,cast:12,ground:shoals.findIndex(o=>o.key==='planet0')}
    ]
  }
  await page.addInitScript(([k,s])=>{
    localStorage.setItem(k,JSON.stringify(s));localStorage.setItem('ember:muted','true')
  },[key,s])
  await page.goto(url)
  await press(button('Continue'))
  await page.evaluate(()=>document.fonts.ready)
  await press(at('#minimap'))
  const layout=async()=>{
    const issues=await page.evaluate(()=>{
      const selectors='#panel,.atlasExplorer,.atlasTabs,.atlasLegend,.atlasDetails,.atlasGalaxy,.atlasCourse,.atlasPlanets,.atlasCanvas,.atlasDossier'
      return Array.from(document.querySelectorAll(selectors)).filter(el=>{
        const rect=el.getBoundingClientRect()
        return !rect.width||!rect.height||rect.left<-.6||rect.right>innerWidth+.6||
          el.scrollWidth>el.clientWidth+1||rect.bottom>innerHeight+.6
      }).map(el=>el.className)
    })
    assert.deepEqual(issues,[],width+'px '+state+' '+issues)
  }
  await at('.atlasCanvas').waitFor()
  await layout()
  await press(button('Train'))
  await layout()
  assert.equal(await at('.atlasHuntCard').count(),4)
  assert.match(await at('.atlasHuntCard').last().innerText(),/Rank IV.*HP · ~[0-9–]+ hits/s)
  await page.screenshot({path:'test-results/training-'+width+'-'+state+'.png'})
  const lessons=at('.atlasLesson[data-skill]')
  assert.equal(await lessons.evaluateAll(rows=>new Set(rows.map(b=>b.dataset.skill)).size),36)
  const projects=at('.atlasLesson[data-skill="construction"]')
  assert.equal(await projects.count(),8)
  await press(projects.first())
  assert.match(await at('.atlasLessonHelp').innerText(),/Public works/)
  await layout()
  await press(button('Train'))
  await press(button('Hunts'))
  await press(button('Find veteran rank IV'))
  assert.match(await at('.atlasNotes').innerText(),/Danger · Veteran IV/)
  await press(button('Set pin'))
  const hunt=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  assert.ok(Math.hypot(hunt.pin.i,hunt.pin.j)>=26)
  assert.equal(hunt.seen[zoneKey(hunt.pin.r,hunt.pin.i,hunt.pin.j)],undefined)
  await press(button('Clear pin'))
  await press(button('Find hunt'))
  await at('.atlasNotes .atlasSpecies:not(button)').first().waitFor()
  assert.match(await at('.atlasNotes').innerText(),/HP/)
  await press(button('Find cave'))
  assert.match(await at('.atlasName').innerText(),/Crystal Hollow/)
  await press(button('Set pin'))
  const {pin,seen}=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  assert.deepEqual(pin,{r:s.r,i:fixture.goals.cave[0],j:fixture.goals.cave[1]})
  assert.equal(seen[zoneKey(pin.r,pin.i,pin.j)],undefined)
  if(mobile)await press(button('Layers'))
  assert.equal(await at('.atlasLayer').count(),9)
  for(const id of ['biomes','hunts','towns','caves','pins','fishing','works','borders','raids']){
    const b=at('[data-layer="'+id+'"]'),was=await b.getAttribute('aria-pressed')
    await press(b)
    assert.notEqual(await b.getAttribute('aria-pressed'),was)
  }
  await press(button('Find next fishing spot'))
  if(rods){
    const ocean=state==='ocean'
    assert.equal(await at('.atlasRod').count(),1)
    await press(button('Pin rod'))
    const tracked=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    assert.equal(tracked.fishing.track,ocean?3:2)
    assert.equal(tracked.pin.fish,ocean?12:10)
    await press(button('Unpin rod'))
  }else assert.equal(await at('.atlasCatch span').count(),4)
  await layout()
  if(state==='ocean')assert.equal(await button('Bosses').count(),0)
  else{
    await press(button('Bosses'))
    const bosses=at('button.atlasBossCard')
    assert.equal(await bosses.count(),4)
    assert.match(await bosses.first().innerText(),/2,000 HP · 50 damage.*Defeated/s)
    assert.match(await bosses.last().innerText(),/10,000 HP · 94 damage.*Danger/s)
    await layout()
    await press(bosses.last())
    await press(button('Set pin'))
    const target=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
    assert.deepEqual(target.pin,{r:s.r,i:dangers[3].i,j:dangers[3].j})
    assert.equal(target.seen[dangers[3].key],undefined)
    assert.ok((await at('.atlasNotes').innerText()).includes(dangers[3].boss.attack))
    await layout()
  }
  await press(button('Galaxy'))
  assert.equal(await at('.atlasPlanet').count(),20)
  assert.equal(await at('.atlasPlanet .chartSeal').count(),20)
  assert.equal(await at('.atlasPlanet[aria-pressed=true]').getAttribute('data-destination'),state==='ocean'?'planet0':'realm0')
  if(rods){
    assert.equal(await at('.atlasRodTag').count(),2)
    await pick('realm0')
    assert.match(await at('.atlasRod').innerText(),/Rod 2/)
    await pick('planet0')
    assert.match(await at('.atlasRod').innerText(),/Rod 3/)
    if(state==='ocean'){
      await press(button('Show rod'))
      assert.match(await at('.atlasRod').innerText(),/Rod 3/)
      await press(button('Galaxy'))
    }
  }
  await pick('planet7')
  assert.match(await at('.atlasIdentity').innerText(),/Mirror fen/)
  if(state==='ocean'){
    assert.equal(await button('Fly to orbit').count(),0)
    assert.match(await at('.atlasStatus').innerText(),/Unlocked/)
    await pick('realm1')
    assert.equal(await button('Take off & warp').count(),0)
  }else{
    if(state!=='offline')assert.match(await at('.atlasRouteNote').innerText(),/gas mask/)
    assert.match(await at('.atlasStatus').innerText(),/Locked/)
    if(state==='offline'){
      assert.equal(await button('Orbit only').count(),0)
      assert.match(await at('.atlasRouteNote').innerText(),/Finish Act I/)
    }else{
      assert.equal(await button('Orbit only').isDisabled(),state==='remote')
      await pick('realm1')
      assert.equal(await button('Take off & warp').isDisabled(),state==='remote')
    }
  }
  await layout()
  await press(button('Locked'))
  assert.equal(await at('.atlasPlanet:not(.sealed)').count(),0)
  await press(button('Open'))
  assert.equal(await at('.atlasPlanet.sealed').count(),0)
  await press(button('Survey'))
  assert.equal(await at('.atlasPlanet').count(),16)
  await press(button('All'))
  assert.equal(await at('.atlasPlanet').count(),20)
  await pick('planet15')
  assert.match(await at('.atlasFacts').innerText(),/Gridspire/)
  await pick('planet0')
  assert.match(await at('.atlasFacts').innerText(),/Brinehaven/)
  await layout()
  await page.screenshot({path:'test-results/galaxy-'+width+'-'+state+'.png'})
  if(state==='ready'){
    const planet=await at('.atlasIdentity strong').textContent()
    await press(button('Fly to orbit'))
    await at('.voyageTitle').filter({hasText:planet}).waitFor({timeout:18000})
  }
  await page.close()
  assert.deepEqual(errors,[])
  console.log('Atlas layers, navigation and landing locks passed at',width,height,state)
}
for(const [engine,executablePath,cases] of [
  [chromium,process.env.CHROMIUM,[[1366,768,'ready'],[568,320,'offline'],[844,390,'ocean']]],
  [webkit,process.env.WEBKIT,[[812,375,'remote']]]
]){
  const browser=await engine.launch({executablePath:executablePath||undefined,args:engine===chromium?['--enable-unsafe-swiftshader']:[]})
  try{
    for(const args of cases)await check(browser,...args)
  }finally{await browser.close()}
}

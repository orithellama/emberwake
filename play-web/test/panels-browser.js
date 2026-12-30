import assert from 'node:assert/strict'
import {chromium,webkit} from 'playwright'
import {Game,newGame} from '../public/game.js'

const url=process.env.GAME_URL||'http://127.0.0.1:4281/'
async function visit(browser,width,height){
  const mobile=width<1000,errors=[]
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
  page.setDefaultTimeout(7000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  const at=css=>page.locator(css)
  const click=node=>mobile?node.tap():node.click()
  const press=name=>click(at('#panel').getByRole('button',{name,exact:true}))
  const visitMenu=async id=>{
    await press('Open menus')
    await click(at('#menuIndex [data-target="'+id+'"]'))
  }
  const check=async name=>{
    const over=await page.evaluate(()=>Array.from(document.querySelectorAll('#panel,#panel .body,.skillName,.skillFilters,.skillDetail,.skillGrid,.logStage,.logList,.logScroll,.logTabs,.logActions,.pageRight,.pageList'))
      .filter(n=>n.clientWidth+1<n.scrollWidth||n.clientHeight<6).map(n=>[n.className,n.clientWidth,n.scrollWidth]))
    await page.screenshot({path:'test-results/menu-'+name+'-'+width+'.png'})
    assert.deepEqual(over,[],name+' '+width+' '+JSON.stringify(over))
  }
  const state=new Game(newGame(21)).s
  state.hp=12
  Object.assign(state.adventure,{thirst:95,mana:10})
  Object.assign(state.bag,{wood:9,ore:12,flower:2})
  await page.addInitScript(s=>{if(!location.hash)localStorage.setItem('emberwake:slot:1',JSON.stringify(s))},state)
  await page.goto(url)
  await click(page.getByText('Continue',{exact:true}))
  await page.evaluate(()=>document.fonts.ready)
  await click(at('#nav [aria-label="Menus (N)"]'))
  assert.equal(await at('.directory section').count(),6)
  assert.equal(await at('#menuIndex .menuLink').count(),29)
  assert.equal(await at('#menuIndex [data-target=hotbar]').innerText(),'Hotbar')
  await page.screenshot({path:'test-results/menu-index-'+width+'.png'})
  assert.ok(await at('#menuIndex').evaluate(root=>[root,...root.querySelectorAll('button,.directory')].every(n=>n.clientWidth+1>=n.scrollWidth)))
  assert.ok(await at('.directory').evaluate(n=>n.scrollHeight<=n.clientHeight+1),'Every destination fits without scrolling')
  assert.equal(await at('#toast').textContent(),'')
  const destinations=await at('.menuLink').evaluateAll(list=>list.map(b=>b.dataset.target))
  await click(at('#menuIndex .close'))
  await click(at('#nav [data-icon=book],#nav [aria-label="Journal (J)"]'))
  assert.ok(await at('.logChoice').count()>=3)
  await check('quest')
  await press('Story')
  await check('story')
  await press('Letters · 0/4')
  await check('letters')
  await press('Fieldbook')
  await check('fieldbook')
  await press('Caravan')
  await check('caravan')
  await press('Guide')
  await check('guide')
  if(!mobile){
    const [guide]=await Promise.all([page.context().waitForEvent('page'),click(at('.logTabs a'))])
    await guide.waitForURL('**/wiki.html')
    await guide.close()
    assert.ok(await at('.logStage').isVisible())
  }
  await press('Quest log')
  await press('Track quest')
  if(await at('#modal').isVisible())await press('Close')
  await click(at('#player'))
  assert.equal(await at('.skillTile').count(),27)
  await check('skills')
  await press('Gathering')
  await click(at('[data-skill=woodcutting]'))
  await press('Open menus')
  await click(at('#menuIndex .returnMenu'))
  assert.match(await at('.skillDetail').innerText(),/Split timber/)
  assert.equal(await at('.skillXP .meter').getAttribute('aria-valuetext'),'48 XP to Lv. 2')
  await press('Workshop')
  await at('[role=progressbar][aria-label=Woodcutting]').waitFor()
  await check('professions')
  await press('Close')
  await click(at('#player'))
  await press('Survival')
  await page.getByText(/Next \+1 HP after \d:\d\d out of combat/).waitFor()
  await click(at('.panelChoice[data-entry=thirst]'))
  await check('survival')
  await press('Drink water −55')
  await click(at('.panelChoice[data-entry=ionFizz]'))
  await check('fizz')
  await press('Mix & drink')
  const hydrated=await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')))
  assert.equal(hydrated.adventure.thirst,0)
  assert.equal(hydrated.adventure.water,1)
  assert.equal(hydrated.bag.crystal,1)
  for(const [name,id] of [['Kit','air'],['Combat','edge'],['Spells','fire']]){
    await press(name)
    await click(at('.panelChoice[data-entry='+id+']'))
    await check('survival-'+id)
  }
  await press('Close')
  await click(at('[aria-label="Backpack (B)"]'))
  await press('Craft')
  await check('crafting')
  await press('Craft item')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')).bag.potion),3)
  await visitMenu('relics')
  await check('relics')
  await visitMenu('fish')
  await check('fish')
  await press('Close')
  if(width===568||width===812){
    for(const id of destinations){
      if(id==='build'||id==='launch')continue // These leave the interface for play.
      await click(at('#nav [aria-label="Menus (N)"]'))
      await click(at('#menuIndex [data-target="'+id+'"]'))
      const panel=id==='forge'?'armory':id
      assert.equal(await at('#modal').getAttribute('data-panel'),panel)
      const over=await at('#panel').evaluate(root=>[root,root.querySelector('header'),root.querySelector('.body')].some(n=>n.scrollWidth>n.clientWidth+1))
      if(over||['settings','upgrades'].includes(id))await page.screenshot({path:'test-results/directory-'+id+'-'+width+'.png'})
      assert.ok(!over,'Horizontal overflow in '+id+' at '+width)
      await click(at('#panel header .close'))
    }
  }
  for(const [kind,i,j] of [['watchpost',-8,7],['sanctuary',-10,1]]){
    const g=new Game(newGame(21))
    g.s.skill.combat=120
    g.jump(i,j)
    const target=g.zone.objects.find(o=>o.encounter===kind)
    g.jump(i,j,target.x,target.y+19)
    const hash='#'+kind
    await page.addInitScript(([hash,s])=>{
      if(location.hash===hash)localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
    },[hash,g.s])
    await page.goto(url+hash)
    await page.reload()
    await click(page.getByText('Continue',{exact:true}))
    if(mobile)await click(page.getByRole('button',{name:'Interact',exact:true}))
    else await page.keyboard.press('e')
    await at('.encounterPicture .vista').waitFor()
    await check(kind)
    await press('Take a look')
    assert.equal(await at('.encounterActions button').count(),3)
    await check(kind+'-puzzle')
    await press('Close')
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log('Passed quest log, skills, survival, recipe and relic menus',width,height)
}
for(const [engine,sizes] of [[chromium,[[1440,900],[844,390],[568,320]]],[webkit,[[812,375]]]]){
  const browser=await engine.launch(engine===chromium?{executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']}:{executablePath:process.env.WEBKIT||undefined})
  try{for(const size of sizes)await visit(browser,...size)}finally{await browser.close()}
}

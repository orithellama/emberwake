import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {Game,newGame} from '../public/game.js'
import {buildEstate} from '../public/homestead.js'
import {buyDeed,openSite,trainCamper} from './estate-fixtures.js'
const key='emberwake:slot:1'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
const errors=[]
async function play(mobile,portrait=false){
  const viewport=mobile?(portrait?{width:390,height:844}:{width:844,height:390}):{width:1366,height:862}
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.setDefaultTimeout(7500)
  const open=async state=>{
    await page.goto(process.env.GAME_URL||'http://127.0.0.1:4281')
    await page.evaluate(([key,s])=>{localStorage.setItem(key,JSON.stringify(s));localStorage.setItem('ember:muted','true')},[key,state])
    await page.reload()
    await page.waitForSelector('#loading',{state:'hidden'})
    await press(page.getByText('Continue',{exact:true}))
    await page.waitForTimeout(220)
  }
  const press=b=>mobile?b.tap():b.click()
  const button=name=>press(page.getByRole('button',{name,exact:true}))
  const shot=name=>page.screenshot({path:'test-results/'+name+(mobile?'-mobile':'')+'.png'})
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const wait=async (check,message)=>{
    for(let i=0;i<80;i++){
      if(check(await saved()))return
      await page.waitForTimeout(110)
    }
    await shot('failed-action')
    const s=await saved()
    assert.fail(message+' at '+s.x+','+s.y+' · '+await page.locator('#toast').textContent())
  }
  // The effects buffer uses the same native coordinates as the rendered tiles.
  const point=async(dx,dy)=>{
    const [x,y]=await page.locator('#effects').evaluate((layer,[dx,dy,portrait])=>{
      const r=layer.getBoundingClientRect()
      const a=.5+dx/layer.width,b=.53+dy/layer.height
      return [r.left+(portrait?1-b:a)*r.width,r.top+(portrait?a:b)*r.height]
    },[dx,dy,portrait])
    if(mobile)await page.touchscreen.tap(x,y)
    else await page.mouse.click(x,y)
  }
  const fixture=(x,y)=>{
    const s=newGame(21)
    Object.assign(s,{x,y})
    Object.assign(s.bag,{wood:20,ore:10,flower:5})
    return s
  }
  await open(fixture(0,-42))
  await point(92,-12)
  await page.getByText('Treasure found',{exact:true}).waitFor()
  await page.locator('#panel').getByText('Take',{exact:true}).click()
  assert.equal((await saved()).bag.coin,31)
  if(portrait){await page.close();return}
  await open(fixture(0,-42))
  await point(152,-37)
  await wait(s=>s.bag.copperbeech===1,'Copper beech harvest failed')
  assert.equal((await saved()).harvestLog.copperbeech,1)
  assert.equal((await saved()).bag.wood,20,'Chopping copper beech must not also give Heartwood')
  await open(fixture(0,-42))
  await point(92,56)
  await wait(s=>s.kills===1,'Targeted attack failed')
  const shore=new Game(fixture(60,42))
  for(const o of shore.zone.objects)if(o.kind==='slime')shore.mark(o)
  shore.s.skill.wood=48
  await open(shore.s)
  await point(3,16)
  await wait(s=>s.fishing?.lines.length===1,'First cast failed')
  if(!mobile){
    await page.keyboard.press('e')
    await page.keyboard.press('e')
  }else{
    await press(page.locator('#use'));await page.waitForTimeout(160);await press(page.locator('#use'))
  }
  await wait(s=>s.fishing.lines.length===3,'Three lines failed')
  await page.locator('#prompt:has-text("Reel in")').waitFor()
  if(mobile)await press(page.locator('#use'))
  else await page.keyboard.press('e')
  await press(page.locator('#panel').getByRole('button',{name:'Reel in',exact:true}))
  await wait(s=>s.fishing.lines.length===2,'Early retrieval failed')
  await point(-50,-45)
  await page.waitForTimeout(1100)
  await shot('fishing')
  await button('Menus (N)')
  await button('Realm overview')
  await shot('realm')
  await button('Reports')
  await button('Back to Realm')
  await button('Open menus')
  await button('Professions')
  const meter=page.getByRole('progressbar',{name:'Woodcutting'})
  const result=page.locator('.realms .row').filter({has:meter}).getByRole('status')
  assert.equal(await page.getByText('Lesson',{exact:true}).count(),0)
  assert.equal(await meter.getAttribute('aria-valuetext'),'144 XP to Lv. 3')
  await button('Split timber')
  assert.equal(await result.innerText(),'3 Planks')
  assert.equal(await meter.getAttribute('aria-valuetext'),'144 XP to Lv. 3')
  assert.equal((await saved()).workshop.planks,3)
  assert.equal((await saved()).skill.wood,48)
  await shot('skills')
  await button('Open menus')
  await button('War & aid')
  await shot('council')
  await button('Back to Realm')
  await button('Growth')
  await button('Open menus')
  await button('Companions')
  await button('Tame')
  await shot('companions')
  await button('Close')
  await button('Menus (N)')
  await button('Survival')
  await button('Spells')
  await button('Close')
  await button('Guard and parry')
  const s=(await saved())
  assert.ok(s.x<30,'Empty ground should start walking')
  assert.ok(s.fishing.lines.every(l=>l.remaining<l.duration))
  const g=new Game(newGame(413))
  Object.assign(g.s.bag,{wood:200,coin:420,flower:20,ore:180})
  trainCamper(g)
  openSite(g)
  buyDeed(g)
  g.s.x=-190
  assert.equal(buildEstate(g,'house'),'')
  Object.assign(g.s,{x:10,y:-120})
  await open(g.s)
  await button('Menus (N)')
  await button('Growth')
  await shot('domain')
  await button('Back to Realm')
  await button('Build camp')
  await button('Trail tent')
  await button('Find spot')
  await page.waitForTimeout(300)
  await shot('building')
  await button('Place')
  await wait(s=>s.outposts?.some(o=>o.type==='tent'),'Tent not placed')
  await button('Done')
  await page.waitForTimeout(250)
  await shot('camp')
  if(!mobile){
    const event=fixture(43,94)
    event.i=1
    const location=new Game(event)
    const marker=location.zone.objects.find(o=>o.story)
    Object.assign(event,{x:marker.x,y:marker.y+21,pin:{i:1,j:0,r:0,dispatch:true,season:0}})
    await open(event)
    await shot('meteor')
    await point(0,-29)
    await button('Excavate')
    await page.locator('#panel').getByText('Continue',{exact:true}).click()
    assert.equal((await saved()).realms[0].last,0)
  }
  await page.close()
}
try{
  await play(false)
  await play(true)
  await play(true,true)
  assert.deepEqual(errors,[])
  console.log('Mouse, landscape touch, rotated touch, targeted combat, gathering, three lines, realm and camps passed.')
}finally{await browser.close()}

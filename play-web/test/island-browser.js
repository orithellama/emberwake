import {chromium,webkit} from 'playwright'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {stations} from '../public/island-lessons.js'
import {rank} from '../public/professions.js'
import {scoreSkills} from '../public/score-skills.js'

const touch=process.argv.includes('--touch'),vertical=process.argv.includes('--portrait')
const safari=process.argv.includes('--webkit')
const port=vertical?4497:safari?4496:4498,origin='http://127.0.0.1:'+port
const server=fork(new URL('../server.js',import.meta.url),['--online-local','--tutorial',...(process.argv.includes('--dist')?['--dist']:[])],{silent:true,env:{PORT:String(port)}})
server.stderr.pipe(process.stderr)
let browser
try{
  await once(server.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=safari?await webkit.launch({executablePath:process.env.WEBKIT}):await chromium.launch({executablePath:process.env.CHROMIUM})
  const page=await browser.newPage(touch?{viewport:vertical?{width:402,height:874}:{width:874,height:402},hasTouch:true,isMobile:true}:{viewport:{width:1366,height:768}})
  const errors=[],joins=[]
  let arrival
  page.setDefaultTimeout(7400)
  page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
  page.on('websocket',socket=>socket.on('framereceived',({payload})=>{
    const {result,error}=JSON.parse(payload)
    if(error){console.error(error);errors.push(error)}
    if(result?.world&&result.campaign)joins.push(result)
    if(result?.progress?.complete)arrival=result.campaign
  }))
  await page.addInitScript(()=>{
    sessionStorage.setItem('emberwake:online:token','Beacon keeper')
    sessionStorage.setItem('emberwake:online:name','Beacon keeper')
    localStorage.setItem('ember:muted','true')
  })
  const shot=async name=>{
    if(process.env.ISLE_SHOTS)await page.screenshot({path:process.env.ISLE_SHOTS+'-'+name+'.png'})
  }
  const tap=loc=>touch?loc.tap():loc.click()
  await page.goto(origin+'/?world=1')
  await page.locator('.isleBegin').waitFor()
  assert.equal(joins.at(-1).firstVisit,true)
  await shot('welcome')
  await page.keyboard.press('e')
  assert.equal(await page.locator('.isleMission').isVisible(),false)
  if(vertical)await tap(page.locator('.isleSkip'))
  else{
    await tap(page.locator('.isleBegin'))
    if(safari)await tap(page.locator('.isleSkip'))
  }
  await page.locator('.isleMission').waitFor({timeout:18000})
  await page.evaluate(()=>document.fonts.ready)
  await shot('landing')
  await tap(page.locator('.isleRoute'))
  await shot('route')
  await tap(page.locator('.isleClose'))
  const mission=page.locator('.isleMission')
  const cdp=touch&&!safari?await page.context().newCDPSession(page):null
  const press=async(key,selector)=>touch?tap(page.locator(selector)):page.keyboard.press(key)
  const slot=n=>press(String(n),'[data-slot="'+n+'"]')
  async function hold(key,selector,until){
    if(!touch){
      await page.keyboard.down(key)
      await until()
      await page.keyboard.up(key)
    }else{
      const box=await page.locator(selector).boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2
      if(cdp){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
        await until()
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }else{
        await page.mouse.move(x,y)
        await page.mouse.down()
        await until()
        await page.mouse.up()
      }
    }
  }
  let count=0
  try{
    for(const [station,site] of stations.entries())for(const [index,task] of site.steps.entries()){
      const {id}=task,step=station+'-'+index
      const current=page.locator('.isle[data-step="'+step+'"]')
      const done=()=>current.waitFor({state:'detached'})
      await current.waitFor()
      if(process.env.ISLE_VERBOSE)console.log(step,id)
      if(id==='timber'){
        await page.reload()
        await current.waitFor()
        assert.equal(joins.at(-1).island.bag.wood,1)
        assert.equal(joins.at(-1).island.removed.length,1)
        await shot('timber')
      }
      if(id==='chop'){
        await press('e','.isleUse')
        await page.waitForTimeout(140)
        assert.equal(await current.count(),1)
      }
      if(!touch&&id==='start'){
        await page.keyboard.down('d')
        await page.waitForTimeout(400)
        await page.keyboard.up('d')
        await page.keyboard.down('w')
        await page.waitForTimeout(180)
        await page.keyboard.up('w')
      }else if(task.focus||task.move||task.loot||task.fight)await tap(mission)
      if(!task.move){
        await page.locator('.isle[data-near="true"]').waitFor()
        await page.waitForTimeout(245)
        if(task.wait)await page.waitForTimeout(task.wait*1000)
        if(id==='vault')await press('Shift','.isleSecondary button:has-text("Roll")')
        else if(task.menu){
          if(id==='pin'){
            if(!touch)await page.locator('[data-slot="5"]').click({button:'right'})
            else if(cdp)await hold(null,'[data-slot="5"]',()=>page.locator('.isleMenu').waitFor())
            else await page.locator('[data-slot="5"]').dispatchEvent('contextmenu')
          }else if(['Bank','Shop','Ship'].includes(task.menu))await press('e','.isleUse')
          else await press(({Workshop:'j',Gear:'g',Skills:'k',Craft:'c',Bag:'b',Map:'m',Companions:'n',Party:'p',Settlement:'u'})[task.menu],'.isleOpen')
          const panel=page.locator('.isleMenu')
          await tap(panel.locator('[data-tab="'+task.tab+'"]'))
          if(id==='bank')await tap(panel.locator('[data-all]'))
          else if(id==='eight')await panel.locator('input').fill('8')
          else await tap(panel.locator('[data-item="'+(task.item||id)+'"]'))
          if(['cook','eat','mana','buckler','equip','eight','wear','pin','quay'].includes(id))await shot(id)
          await tap(panel.locator('[data-execute="'+id+'"]'))
        }else if(task.slot)await slot(task.slot)
        else if(task.fight){
          if(id==='volley')await slot(7)
          if(id==='pistol'){
            await press('q','[aria-label="Switch weapon"]')
            await page.waitForTimeout(90)
            await press('q','[aria-label="Switch weapon"]')
          }
          if(id==='ambush'){
            await slot(1)
            await page.waitForTimeout(90)
            await press('v','[aria-label="Sneak"]')
          }
          if(id==='dodge'||id==='guard'){
            await page.getByText('Now!',{exact:false}).first().waitFor()
            // Capturing a WebKit frame can consume the remaining warning window.
            await press(id==='dodge'?'Shift':'r','.isleSecondary button:has-text("'+(id==='dodge'?'Roll':'Guard')+'")')
            await shot(id)
          }else if(id==='air')await slot(8)
          else await hold('Space','.isleAttack',async()=>{
            await page.waitForTimeout(170)
            await shot(id)
            await done()
          })
        }else if(task.hits){
          await hold('e','.isleUse',async()=>{
            if(id==='chop'||id==='mine'){await page.waitForTimeout(520);await shot(id)}
            await done()
          })
        }else{
          if(['reel','board','sail','fragment'].includes(id))await shot(id)
          await press('e','.isleUse')
        }
      }
      if(id!=='sail')await done()
      count++
    }
  }catch(error){
    await shot('failed')
    console.error(count,await page.locator('.isle').innerText({timeout:500}).catch(()=>'left island'))
    throw error
  }
  await page.locator('.graduate').waitFor()
  await shot('graduate')
  assert.equal(arrival.bag.coin,100)
  assert.equal(arrival.level,2)
  for(const skill of scoreSkills)assert.equal(rank(arrival,skill),2,skill)
  await tap(page.locator('.graduate .islePrimary'))
  await page.locator('#player').waitFor()
  await page.waitForTimeout(800)
  await shot('mainland')
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#loading').hidden)
  assert.equal(await page.locator('.isle').count(),0)
  assert.equal(joins.at(-1).campaign.island.complete,true)
  assert.equal(joins.at(-1).campaign.bag.coin,100)
  assert.deepEqual(errors,[])
  console.log(count,'playable island tasks, rejoin, reward and mainland entry verified.')
}finally{
  await browser?.close()
  server.kill()
}

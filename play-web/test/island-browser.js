import {chromium,webkit} from 'playwright'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {stations} from '../public/island-lessons.js'
import {rank} from '../public/professions.js'
import {scoreSkills} from '../public/score-skills.js'

const touch=process.argv.includes('--touch'),vertical=process.argv.includes('--portrait')
const safari=process.argv.includes('--webkit')
const port=4498,origin='http://127.0.0.1:'+port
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
  await page.locator('.isleGo').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await shot('landing')
  await tap(page.locator('.isleRoute'))
  await shot('route')
  await tap(page.locator('.isleClose'))
  let count=0
  for(const [station,site] of stations.entries()){
    if(!station&&!touch){
      await page.keyboard.down('d')
      await page.waitForFunction(()=>document.querySelector('.isleGo').textContent.includes('Talk'))
      await page.keyboard.up('d')
      await page.keyboard.press('e')
    }else await tap(page.locator('.isleGo'))
    for(const [index,step] of site.steps.entries()){
      const card=page.locator('.isleCard')
      await page.getByText(step.text,{exact:true}).waitFor()
      if(station===0&&index===0){
        await shot('lesson')
        const wrong=step.choices.find(c=>c.id!==step.answer)
        await tap(page.locator('[data-choice="'+wrong.id+'"]'))
        await page.locator('.isleFeedback').waitFor()
        assert.equal(await page.locator('.isleFeedback').textContent(),wrong.hint)
      }
      if(station===1&&index===1){
        await page.reload()
        await page.getByText(step.text,{exact:true}).waitFor()
        assert.equal(joins.at(-1).island.step,1)
      }
      const tips=await card.locator('.isleTip').allTextContents()
      if(touch?step.touch:step.desktop)assert.ok(tips[0].includes(touch?step.touch:step.desktop))
      if(await card.evaluate(c=>c.scrollHeight>c.clientHeight+2))console.log('Scroll needed',station,index)
      await tap(page.locator('[data-choice="'+step.answer+'"]'))
      if(step.answer==='volley'){
        await page.locator('.isleTargets').waitFor()
        await shot('range')
        const cleared=()=>page.locator('.isleTargets .hit').nth(9).waitFor()
        if(touch&&!safari){
          const cdp=await page.context().newCDPSession(page)
          const box=await page.locator('.practice .islePrimary').boundingBox()
          const points=[{x:box.x+box.width/2,y:box.y+box.height/2}]
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
          await cleared()
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
          await cdp.detach()
        }else{
          await page.keyboard.down('Space')
          await cleared()
          await page.keyboard.up('Space')
        }
      }
      if(step.trial){
        await page.locator('.isleTrack').waitFor()
        if(step.trial==='chop')await shot('trial')
        for(let tries=0;tries<5;tries++){
          await page.waitForFunction(()=>{
            const band=document.querySelector('.isleTrack b')
            if(!band)return true
            const delta=parseFloat(band.nextSibling.style.left)-parseFloat(band.style.left)
            return delta>7&&delta<parseFloat(band.style.width)-7
          })
          if(!await page.locator('.isleTrack').count())break
          if(touch)await page.locator('.practice .islePrimary').tap()
          else await page.keyboard.press('Space')
          await page.waitForTimeout(160)
        }
      }
      count++
    }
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
  console.log(count,'island tasks completed, trial controls, rejoin, reward and mainland entry verified.')
}finally{
  await browser?.close()
  server.kill()
}

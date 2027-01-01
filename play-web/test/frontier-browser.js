// Run with node test/frontier-browser.js. Pilots, host data and invite are
// private to this process. No active server or existing save is reused.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const port=4291, url='http://127.0.0.1:'+port, seed=3841
const invite=randomBytes(24).toString('base64url')
const root=await mkdtemp(join(tmpdir(),'emberwake-frontier-browser-'))
const errors=[]
const button=(context,name)=>context.getByRole('button',{name,exact:true})
const panel=page=>page.locator('.frontier')
const click=(page,name)=>button(panel(page),name).click()
const status=(page,text)=>panel(page).getByText(text,{exact:true}).waitFor()
const closeMenu=page=>click(page,'Close activity menu')
const load=async()=>JSON.parse(await readFile(join(root,'.friends','frontier-'+seed+'.json'),'utf8'))

function ready(child){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Timed out waiting for the temporary host')),15000)
    let output=''
    child.stderr.on('data',data=>process.stderr.write(data))
    child.stdout.on('data',data=>{
      output+=data
      if(output.includes('Emberwake  '+url)){clearTimeout(timer);resolve()}
    })
    child.once('error',err=>{clearTimeout(timer);reject(err)})
    child.once('exit',code=>{clearTimeout(timer);reject(Error('Temporary host exited, code '+code))})
  })
}

async function pilot(browser,name,touch=false){
  const page=await browser.newPage(touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1152,height:768}})
  page.setDefaultTimeout(18000)
  page.on('pageerror',e=>errors.push(name+' · '+e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(name+' · '+r.status()+' '+r.url())})
  await page.addInitScript(()=>{
    localStorage.setItem('ember:quality','1')
    localStorage.setItem('ember:muted','true')
  })
  await page.goto(url)
  await page.locator('#loading').waitFor({state:'hidden'})
  await button(page,'Friends').click()
  await page.getByLabel('Pilot name').fill(name)
  await page.getByLabel('Server invite').fill(invite)
  await button(page,'Join server').click()
  await page.locator('#landing').waitFor({state:'hidden'})
  await page.keyboard.press('p')
  await button(page,'Enter Lantern Quay').click()
  await panel(page).getByText(/Lantern Quay/).waitFor()
  return page
}

async function walk(page,x,y,touch=false){
  const board=panel(page).locator('.frontStage > canvas')
  await board.scrollIntoViewIfNeeded()
  const box=await board.boundingBox()
  assert.ok(box.width>290&&box.height>150)
  const position={x:x*box.width/500,y:y*box.height/280}
  if(touch)await board.tap({position})
  else await board.click({position})
}
async function check(browser){
  const a=await pilot(browser,'Kite'),b=await pilot(browser,'Wren',true)
  await status(a,'Lantern Quay · 2 here')
  await status(b,'Lantern Quay · 2 here')
  // Use the actual resource sprites and calibrated pointer coordinates.
  await Promise.all([walk(a,65,148),walk(b,448,146,true)])
  const count=(page,title,n)=>panel(page).locator('.frontBag [title="'+title+'"] strong').filter({hasText:new RegExp('^'+n+'$')}).waitFor()
  await Promise.all([count(a,'Quay oak',1),count(b,'Tide iron',1)])
  await click(a,'Build')
  await status(a,'Village projects')
  assert.equal(await button(panel(a),'Donate').count(),4)
  assert.ok(await button(panel(a),'Donate').first().isDisabled())
  await closeMenu(a)

  await click(a,'Trade')
  await click(b,'Trade')
  await panel(a).getByLabel('Requested item').selectOption('ore')
  await panel(a).getByLabel('Requested quantity').fill('1')
  await click(a,'Post offer')
  await click(b,'Accept')
  await Promise.all([count(a,'Quay oak',0),count(a,'Tide iron',1),count(b,'Quay oak',1),count(b,'Tide iron',0)])
  assert.equal((await load()).orders.length,0)
  await closeMenu(a)
  await closeMenu(b)

  for(const page of [a,b]){
    await click(page,'PvP')
    await panel(page).getByText(/even in retaliation.*10%.*25%/).waitFor()
    await click(page,'Enter Wilderness')
    await button(panel(page),'Bank').waitFor()
  }
  await click(a,'Bank')
  const ore=panel(a).locator('.frontSheet .row').filter({hasText:'Tide iron'})
  await button(ore,'Deposit').click()
  await count(a,'Tide iron',0)
  await button(ore,'Withdraw').click()
  await count(a,'Tide iron',1)
  await closeMenu(a)
  await Promise.all([walk(a,310,147),walk(b,455,135,true)])
  await Promise.all([a,b].map(page=>button(panel(page),'Target').waitFor()))
  await click(a,'Target')
  await button(panel(a).locator('.frontSheet'),'Target').click()
  await panel(a).locator('.frontNotice').filter({hasText:/Wren · 1\d\d px/}).waitFor()
  await click(a,'Attack')
  await panel(b).locator('.frontStats strong').filter({hasText:/^(?!80\/)\d+\/80 HP/}).waitFor()
  await click(a,'Cease fire')
  await click(b,'Target attacker')
  assert.equal(Object.values((await load()).people).filter(p=>p.skullUntil>Date.now()).length,1)
  await click(b,'Attack')
  await panel(a).locator('.frontStats strong').filter({hasText:/^(?!80\/)\d+\/80 HP/}).waitFor()
  assert.equal(Object.values((await load()).people).filter(p=>p.skullUntil>Date.now()).length,2)
  await click(b,'To bank')
  await button(panel(b),'Bank').waitFor()
  await Promise.all([click(a,'Village'),click(b,'Village')])
  await status(a,'Lantern Quay · 2 here')
  await button(panel(a),'Bank').waitFor()

  await click(a,'Guild')
  await panel(a).getByLabel('Guild name').fill('Star Runners')
  await click(a,'Found guild')
  await click(a,'Invite')
  await click(b,'Guild')
  await click(b,'Join guild')
  await panel(b).locator('h3').filter({hasText:/^Star Runners$/}).waitFor()
  await closeMenu(a)
  await closeMenu(b)
  await click(a,'PvP')
  await status(a,'Enter Beacon Hill?')
  const territories=panel(a).locator('.frontSheet .row')
  assert.equal(await territories.count(),3)
  for(const name of ['Tidewell','Beacon','Redoubt'])await territories.filter({hasText:name}).waitFor()
  await click(a,'Stay here')
  await status(a,'Lantern Quay · 2 here')
  await click(a,'PvP')
  await click(a,'Enter PvP')
  await status(a,'Beacon Hill · 1 here')
  await status(b,'Lantern Quay · 1 here')
  await click(a,'Village')
  await status(a,'Lantern Quay · 2 here')

  await Promise.all([click(a,'Raid'),click(b,'Raid')])
  await status(a,'Briar Hollow · 2 here')
  await status(b,'Briar Hollow · 2 here')
  await Promise.all([click(a,'Attack'),click(b,'Attack')])
  await button(panel(a),'Cease fire').waitFor()
  await button(panel(b),'Cease fire').waitFor()
  await Promise.all([walk(a,211,113),walk(b,205,119,true)])
  await panel(a).locator('.frontBag [title="Crowns"] strong').filter({hasText:/^[1-9]/}).waitFor()
  const state=await load()
  assert.ok(state.raid.foes.some(o=>o.hp===0))
  assert.equal(state.guilds[0].members.length,2)
  assert.equal(Object.keys(state.people).length,2)
  assert.deepEqual(Object.values(state.people).map(p=>[p.bag.wood,p.bag.ore]).sort(),[[0,1],[1,0]])
  await Promise.all([click(a,'Expedition'),click(b,'Expedition')])
  await status(a,'Ashfall · 2 here')
  await status(b,'Ashfall · 2 here')
  await button(panel(b),'Eclipse').tap()
  await status(b,'Clear an Expedition guardian to enter.')
  assert.equal(await button(panel(b),'Enter Eclipse').count(),0)
  await closeMenu(b)
  await click(a,'?')
  await status(a,'Expedition records')
  await closeMenu(a)
  await click(a,'‹ Friends')
  await button(a,'Enter Lantern Quay').click()
  await count(a,'Quay oak',0)
  await count(a,'Tide iron',1)
  for(const page of [a,b]){
    await click(page,'‹ Friends')
    await button(page,'Disconnect').click()
    await page.locator('#landing').waitFor({state:'visible'})
  }
  assert.deepEqual(errors,[])
}

let browser,server
try{
  server=fork(process.env.GAME_SERVER||new URL('../server.js',import.meta.url),['--friends'],{
    cwd:root,silent:true,env:{PORT:String(port),EMBER_SEED:String(seed),EMBER_INVITE:invite}
  })
  await ready(server)
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await check(browser)
  console.log('Lantern Quay passed for a desktop pilot and a touch pilot.')
}finally{
  try{await browser?.close()}finally{
    if(server&&server.exitCode===null&&server.signalCode===null){
      const ended=once(server,'exit')
      server.kill()
      await ended
    }
    await rm(root,{recursive:true,force:true})
  }
}

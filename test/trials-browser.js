// Run with node test/trials-browser.js. Two isolated browser contexts use
// the same temporary Friends server and never touch a real player profile.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fork} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {newGame} from '../public/game.js'

const cwd=await mkdtemp(join(tmpdir(),'starfall-trials-'))
const PORT='4298',url='http://127.0.0.1:'+PORT
const invite=randomBytes(24).toString('base64url')
const errors=[]
let browser,server
const press=(p,name)=>p.getByRole('button',{name,exact:true}).click()
const open=async page=>{
  await page.keyboard.press('n')
  await page.locator('#menuIndex [data-target=trials]').click()
  await page.locator('.trialBook').waitFor()
}
const picture=async(page,name)=>{
  if(process.env.TRIAL_SNAP)await page.locator('#panel').screenshot({path:'test-results/trial'+name+'.png'})
  assert.ok(await page.locator('#panel .body').evaluate(b=>b.scrollWidth<=b.clientWidth+1))
}
async function pilot(mobile){
  const page=await browser.newPage({viewport:mobile?{width:568,height:320}:{width:1366,height:768},serviceWorkers:'block',hasTouch:mobile,isMobile:mobile})
  page.setDefaultTimeout(7500)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.addInitScript(s=>{
    localStorage.setItem('ember:muted','true')
    if(!localStorage.getItem('emberwake:slot:1'))localStorage.setItem('emberwake:slot:1',JSON.stringify(s))
  },newGame(413))
  await page.goto(url)
  await page.locator('#loading').waitFor({state:'hidden'})
  return page
}
async function connectPilot(page,name){
  await press(page,'Friends')
  await page.getByLabel('Pilot name').fill(name)
  await page.getByLabel('Server invite').fill(invite)
  await press(page,'Join server')
  await page.locator('#landing').waitFor({state:'hidden'})
  await page.keyboard.press('p')
}
async function brew(page,mobile){
  const list=page.locator('.trialHerb span')
  await list.first().waitFor()
  const order=await list.allTextContents()
  assert.equal(order.length,3)
  await picture(page,mobile?'PartySmall':'Recipe')
  await list.first().waitFor({state:'hidden'})
  for(const [i,key] of order.entries()){
    const input=page.locator('.trialInput').nth(Number(key)-1)
    if(mobile)await input.tap()
    else await page.keyboard.press(key)
    if(i<2){
      await list.nth(i).waitFor()
      await page.locator('.trialInput:enabled').first().waitFor()
    }
  }
  await page.getByText('Layer 2/8',{exact:true}).waitFor()
}
try{
  server=fork(new URL('../server.js',import.meta.url),['--friends'],{cwd,silent:true,env:{PORT,EMBER_INVITE:invite}})
  server.stderr.on('data',d=>console.error(d.toString()))
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Host failed')})])
  browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  const a=await pilot(false),b=await pilot(true)
  await press(a,'Continue')
  await open(a)
  await picture(a,'Integrated')
  await press(a,'Play solo')
  await a.locator('.trialInput:enabled').waitFor()
  await picture(a,'Game')
  await press(a,'Retire')
  await press(a,'Back to trials')
  await press(a,'Boss Rush')
  await press(a,'Play solo')
  await a.locator('.trialInput:enabled').first().waitFor()
  await picture(a,'Counters')
  await a.keyboard.press('Escape')
  await a.keyboard.press('j')
  await press(a,'Starfall Trials')
  await press(a,'The Midnight Still')
  await press(a,'Play solo')
  await brew(a,false)
  await press(a,'Retire')
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('emberwake:slot:1')).professions.alchemy),3)
  await a.reload()
  await connectPilot(a,'Violet')
  await connectPilot(b,'Sky')
  await press(a,'Add friend')
  await press(b,'Accept')
  await a.getByRole('button',{name:'Chat'}).waitFor()
  await Promise.all([open(a),open(b)])
  await press(a,'The Midnight Still')
  await press(a,'Host party')
  await press(b,'Join party')
  await press(b,'Join')
  await press(a,'Start together')
  await Promise.all([brew(a,false),brew(b,true)])
  await press(a,'Retire party')
  for(const page of [a,b]){
    await page.locator('.trialResult').waitFor()
    await press(page,'Back to trials')
    await press(page,'Party highscores')
    await page.locator('.trialScore').first().waitFor()
    const text=await page.locator('.trialScore').first().textContent()
    assert.match(text,/Sky/)
    assert.match(text,/Violet/)
    assert.match(text,/1\/8/)
    await picture(page,page===a?'Board':'BoardSmall')
  }
  assert.deepEqual(errors,[])
  console.log('Starfall Trials passed solo and two-player Friends checks.')
}finally{
  await browser?.close()
  if(server?.exitCode===null){const exited=once(server,'exit');server.kill();await exited}
  await rm(cwd,{recursive:true,force:true})
}

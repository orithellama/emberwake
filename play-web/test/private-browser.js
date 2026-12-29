// Run npm run build:online first. Use isolated browsers and no cloud credentials.
import {chromium} from 'playwright'
import {checkPublicFrame} from './public-frame.js'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const port=4486,origin='http://127.0.0.1:'+port
const host=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{silent:true,env:{PORT:String(port)}})
host.stderr.pipe(process.stderr)
const errors=[]
let browser
async function pilot(name,touch){
  const page=await browser.newPage(touch?{viewport:{width:402,height:874},isMobile:true,hasTouch:true}:{viewport:{width:1440,height:850}})
  page.setDefaultTimeout(11000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',async r=>{
    if(new URL(r.url()).pathname==='/api/my-servers'){
      const body=await r.text().catch(()=>'')
      if(/test-password|fictitious|[0-9a-f]{32}:[0-9a-f]{64}/.test(body))errors.push('Private credential leaked')
    }
  })
  const joins=[]
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const {result,error}=JSON.parse(payload)
    if(result?.campaign)joins.push(result)
    if(error)errors.push(error)
  }))
  const press=selector=>touch?page.tap(selector):page.click(selector)
  await page.goto(origin)
  await press(touch?'#titleServers':'#titleCreate')
  await page.waitForURL(origin+'/worlds.html?next='+(touch?'servers':'create'))
  await page.fill('#name',name)
  await press('#createPilot')
  await page.waitForURL(origin+'/my-servers.html'+(touch?'':'#create'))
  await page.locator('#directory').waitFor()
  await checkPublicFrame(page)
  if(process.env.PRIVATE_SCREENSHOTS)await page.screenshot({path:'/tmp/ew-private-'+name+'.png'})
  const play=async()=>{
    await press('.play')
    await page.waitForURL(/\?world=1&server=/)
    await page.locator('#loading').waitFor({state:'hidden'})
    assert.equal(joins.at(-1)?.serverName,'Bracken Hill')
    assert.equal(joins.at(-1)?.seed,7523)
    assert.equal(joins.at(-1)?.name,name)
    assert.equal(joins.at(-1)?.mode,'pve')
  }
  async function leave(){
    await page.keyboard.press('p')
    await page.getByRole('button',{name:'Leave world'}).click()
    await page.waitForURL(origin+'/my-servers.html')
    await page.locator('.play').waitFor()
  }
  return {page,press,play,leave,joins}
}
try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  const owner=await pilot('Aster',false)
  await owner.page.fill('#serverName','Bracken Hill')
  await owner.page.fill('#seed','7523')
  await owner.page.fill('#capacity','2')
  await owner.page.fill('#password','fictitious')
  await owner.press('#newServer button')
  await owner.press('#rooms summary')
  await checkPublicFrame(owner.page)
  assert.equal(await owner.page.inputValue('#password'),'')
  await owner.page.fill('.credentials input','test-password')
  await owner.press('.credentials button')
  await owner.page.getByText(/Password changed/).waitFor()
  await owner.play()
  await owner.page.keyboard.down('d')
  await owner.page.waitForTimeout(330)
  await owner.page.keyboard.up('d')
  const guest=await pilot('Birch',true)
  await guest.page.fill('#query','Bracken')
  await guest.press('#search button')
  await guest.press('#discover .play')
  await guest.page.fill('.unlock input','fictitious')
  await guest.press('.unlock button')
  await guest.page.getByText('Check the server password.').waitFor()
  assert.equal(await guest.page.inputValue('.unlock input'),'')
  await guest.page.fill('.unlock input','test-password')
  await guest.press('.unlock button')
  await guest.page.waitForURL(/\?world=1&server=/)
  await guest.page.locator('#loading').waitFor({state:'hidden'})
  await guest.page.locator('#worldOnline').filter({hasText:'2 online'}).waitFor()
  const directory=await (await guest.page.request.get(origin+'/api/worlds')).json()
  assert.equal(directory.worlds[0].online,0,'Private players stay out of public counts')
  assert.equal(guest.joins[0]?.serverName,'Bracken Hill')
  assert.notEqual(guest.joins[0].id,owner.joins[0].id)
  await owner.leave()
  await owner.press('#rooms summary')
  await owner.page.getByText('Birch',{exact:true}).waitFor()
  if(process.env.PRIVATE_SCREENSHOTS)await owner.page.screenshot({path:'/tmp/ew-private-owner.png'})
  await owner.press('.guest button')
  await owner.press('.guest button')
  await guest.page.waitForURL(origin+'/my-servers.html')
  await guest.page.locator('#directory').waitFor()
  assert.equal(await guest.page.locator('.play').count(),0)
  await owner.play()
  assert.equal(owner.joins[0].id,owner.joins[1].id)
  assert.ok(owner.joins[1].campaign.x>owner.joins[0].campaign.x)
  await owner.leave()
  assert.deepEqual(errors,[])
  console.log('Private login, creation, password rotation, phone directory join, gameplay, moderation and saved progress passed.')
}finally{
  await browser?.close()
  if(host.exitCode===null&&host.signalCode===null){
    const ended=once(host,'exit')
    host.kill('SIGTERM')
    await ended
  }
}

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
async function directVisits(){
  const page=await browser.newPage()
  page.setDefaultTimeout(8000)
  let signedIn=false
  // Exercise the email flow with a disposable pilot and no provider traffic.
  await page.route('**/api/worlds',route=>route.fulfill({json:{auth:{mode:'supabase'},worlds:[]}}))
  await page.route('**/api/auth/session',route=>route.fulfill({json:signedIn?
    {authenticated:true,name:'Linnet'}:{authenticated:false}}))
  await page.route('**/api/auth/otp',route=>route.fulfill({json:{ok:true}}))
  await page.route('**/api/auth/verify',route=>{
    signedIn=true
    return route.fulfill({json:{ok:true}})
  })
  await page.route('**/api/my-servers?*',route=>signedIn?
    route.fulfill({json:{pilot:'Linnet',servers:[],directory:[],page:0}}):route.fulfill({status:401,json:{}}))
  for(const create of [false,true]){
    signedIn=false
    await page.goto('about:blank')
    // The hosted HTTP redirect preserves the #create fragment. The local
    // server and expired sessions instead reach the API's 401 fallback.
    if(create)await page.route(origin+'/my-servers',route=>route.fulfill({
      status:302,headers:{Location:'/worlds?next=servers'}
    }),{times:1})
    const destination=origin+'/my-servers'+(create?'#create':'')
    await page.goto(create?destination:origin+'/my-servers.html')
    await page.locator('#email').waitFor()
    assert.equal(page.url(),origin+'/worlds?next='+(create?'create':'servers'))
    assert.equal(await page.getByRole('link',{name:/server/i}).count(),0)
    await page.fill('#email','linnet@example.org')
    await page.click('#signin button')
    await page.fill('#code','01234567')
    await page.click('#verify .primary')
    await page.waitForURL(destination)
    await page.locator('#directory').waitFor()
    assert.equal(await page.locator('#serverName').isVisible(),create)
  }
  await page.close()
}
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
  await page.goto(origin+'/worlds')
  await page.fill('#name',name)
  assert.equal(await page.getByRole('link',{name:/server/i}).count(),0)
  await press('#createPilot')
  await page.locator('#privateAccess').waitFor()
  assert.equal(await page.locator('#createServer').getAttribute('href'),'/my-servers#create')
  assert.equal(await page.locator('#myServers').getAttribute('href'),'/my-servers')
  await checkPublicFrame(page)
  await press(touch?'#myServers':'#createServer')
  await page.waitForURL(origin+'/my-servers'+(touch?'':'#create'))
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
    await page.waitForURL(origin+'/my-servers')
    await page.locator('.play').waitFor()
  }
  return {page,press,play,leave,joins}
}
try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await directVisits()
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
  await guest.page.locator('#worldStats .playerTotal').filter({hasText:/^2$/}).waitFor()
  await guest.press('#worldStats')
  await guest.page.locator('#statsDetails #worldOnline').filter({hasText:/^2 online$/}).waitFor()
  await guest.press('#worldStats')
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
  await guest.page.waitForURL(origin+'/my-servers')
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

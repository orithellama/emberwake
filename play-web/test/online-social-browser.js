// Two disposable pilots exercise the full browser -> official socket path.
import {fork} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

const port='4367',origin='http://127.0.0.1:'+port,errors=[]
const server=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:port}})
server.stderr.pipe(process.stderr)
const button=(page,name)=>page.getByRole('button',{name,exact:true})
async function newPilot(browser,name,touch=false){
  const page=await browser.newPage(touch?{isMobile:true,hasTouch:true,viewport:{width:844,height:390}}:{viewport:{width:1140,height:765}})
  page.setDefaultTimeout(9000)
  page.on('pageerror',error=>{errors.push(error.message);console.error(error.message)})
  const pilots=new Map()
  const created=await page.request.post(origin+'/api/pilot',{
    headers:{Origin:origin,Authorization:'Bearer '+name},
    data:{name,hero:{mask:1,dye:2,eyes:3}}
  })
  assert.equal(created.status(),200)
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const s=JSON.parse(payload).result
    if(s?.me)for(const p of s.updates??s.players??[])pilots.set(p.name,p)
  }))
  await page.addInitScript(name=>{
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
    sessionStorage.setItem('emberwake:online:token',name)
    sessionStorage.setItem('emberwake:online:name',name)
  },name)
  // Retrieve painted sprite coordinates only on this test page.
  await page.route('**/main.js',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text())+'\nwindow.readView=()=>view'})
  })
  await page.goto(origin+'/?world=1')
  await page.locator('#landing').waitFor({state:'hidden'})
  const act=label=>touch?button(page,label).tap():button(page,label).click()
  const text=label=>page.locator('#panel').getByText(label,{exact:true}).waitFor()
  async function send(message){
    await page.getByLabel('Message',{exact:true}).fill(message)
    await act('Send')
  }
  async function walk(x,y){
    const canvas=page.locator('.frontStage > canvas')
    const {width,height}=await canvas.boundingBox()
    const position={x:x*width/500,y:y*height/280}
    if(touch)await canvas.tap({position})
    else await canvas.click({position})
  }
  async function contact(pilot){
    const board=page.locator('.frontStage > canvas')
    const {x,y,width,height}=await board.boundingBox()
    const p=pilots.get(pilot)
    const point={x:x+p.x*width/500,y:y+(p.y-10)*height/280}
    if(touch){
      const input=await page.context().newCDPSession(page)
      await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
      await page.locator('.frontSheet .pilotActions').waitFor()
      await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await input.detach()
    }else await page.mouse.click(point.x,point.y,{button:'right'})
    await page.locator('.frontSheet .pilotActions').getByText(pilot,{exact:true}).waitFor()
    await act('Close activity menu')
  }
  return {page,act,text,send,walk,contact}
}
let browser
try{
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Host unavailable')),15000)
    server.stdout.on('data',data=>{if(data.toString().includes(origin)){clearTimeout(timer);resolve()}})
    server.once('exit',()=>{clearTimeout(timer);reject(Error('Host ended'))})
  })
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  const a=await newPilot(browser,'Lynx'), b=await newPilot(browser,'Hawk',true)
  await a.page.waitForFunction(()=>window.readView()?.list.some(o=>o.o.kind==='peer'))
  const position=await a.page.evaluate(()=>{
    const view=window.readView(),box=view.layer.getBoundingClientRect()
    const peer=view.list.find(o=>o.o.kind==='peer')
    return {x:peer.x*box.width/view.w,y:(peer.y-12)*box.height/view.h}
  })
  await a.page.locator('#scene').click({position,button:'right'})
  await button(a.page,'Invite to party').waitFor()
  await button(a.page,'View shop').waitFor()
  await a.act('Inspect')
  await a.text('Online highscores')
  await a.text('Equipment')
  await a.act('‹ Hawk')
  await a.act('Add friend')
  await b.page.locator('#worldPilots').tap()
  await b.act('Accept')
  await a.act('Message')
  await a.send('Meet at the docks')
  await b.page.locator('.socialRow .action').filter({hasText:'Message'}).first().tap()
  await b.page.getByRole('log').getByText(/Meet at the docks/).waitFor()
  await b.act('Messages')
  await b.page.locator('.privateThread').getByText('Meet at the docks').waitFor()
  await b.act('Message Lynx')
  await b.send('On my way')
  await a.page.getByRole('log').getByText(/On my way/).waitFor()
  await b.act('Local chat')
  await a.page.keyboard.press('Escape')
  await a.page.keyboard.press('Enter')
  await a.send('Hello nearby')
  await b.page.getByRole('log').getByText(/Hello nearby/).waitFor()
  await b.page.getByRole('log').getByRole('button',{name:'Lynx'}).tap()
  await b.act('Trade')
  await b.text('Trade with Lynx')
  assert.match(await b.page.locator('[aria-label="Buyer"] option:checked').textContent(),/Lynx/)
  await b.act('‹ Players')
  await b.act('Close')
  await b.page.locator('#minimap').tap()
  await b.act('Teleports')
  await b.act('Trade & raids')
  await a.page.keyboard.press('Escape')
  await a.page.keyboard.press('m')
  await a.act('Teleports')
  await a.act('Trade & raids')
  await a.text('Lantern Quay · 2 here')
  await a.contact('Hawk')
  await b.contact('Lynx')
  await Promise.all([a.walk(65,148),b.walk(448,146)])
  await a.page.locator('.frontBag [title="Quay oak"] strong').filter({hasText:'1'}).waitFor()
  await b.page.locator('.frontBag [title="Tide iron"] strong').filter({hasText:'1'}).waitFor()
  await a.act('Trade')
  await a.page.getByLabel('Requested item').selectOption('ore')
  await a.page.getByLabel('Requested quantity').fill('1')
  await a.act('Post offer')
  await b.act('Trade')
  await b.act('Accept')
  await b.page.locator('.frontBag [title="Quay oak"] strong').filter({hasText:'1'}).waitFor()
  for(const pilot of [a,b]){
    await pilot.act('Close activity menu')
    await pilot.act('‹ Teleports')
    await button(pilot.page,'Trade & raids').waitFor()
    await pilot.act('Close')
  }
  await a.page.keyboard.press('p')
  await b.page.locator('#worldPilots').tap()
  // Swap back in the field. Neither player has to enter the same room.
  await a.act('Trade with Hawk')
  await a.text('Trade with Hawk')
  await a.page.getByLabel('Offer item',{exact:true}).selectOption('ore')
  await a.page.getByLabel('Requested item',{exact:true}).selectOption('wood')
  await a.page.getByLabel('Requested quantity').fill('1')
  await a.act('Post offer')
  await b.act('Review trade')
  await b.page.getByText(/Get .*Tide iron.*Give .*Quay oak/).waitFor()
  await b.act('Accept')
  await b.text('No open offers.')
  await a.text('No open offers.')
  await b.act('‹ Players')
  await a.act('‹ Players')
  await a.act('Hawk')
  await a.act('Challenge')
  await b.act('Review duel')
  await b.act('Decline')
  await b.act('‹ Players')
  await a.act('‹ Players')
  await a.act('Hawk')
  await a.act('Block')
  await a.act('Blocked')
  await a.act('Unblock')
  await a.act('Exchange')
  await a.page.getByLabel('Shop name').fill('Lantern Herbs')
  await a.act('Name shop')
  await a.page.getByText('Shop named Lantern Herbs').waitFor()
  await a.act('‹ Players')
  await a.act('My house')
  await a.text('Build a house in your current home realm first.')
  await a.act('‹ Players')
  await a.act('World board')
  await a.act('Pin clearing')
  await a.page.getByText('Starfall clearing pinned').waitFor()
  await a.act('Join raid')
  await a.text('Briar Hollow · 1 here')
  await a.act('‹ Teleports')
  await a.act('Close')
  await a.page.locator('#avatar').click()
  await a.act('Style')
  assert.equal(await a.page.locator('.courierSheet h3').innerText(),'Lynx')
  assert.equal(await a.page.getByLabel('Courier name').count(),0)
  assert.equal(await button(a.page,'Save name').count(),0)
  await button(a.page.locator('.courierList'),'Settings').click()
  const name=a.page.getByLabel('Pilot name',{exact:true})
  const renamed='Snow.Lynx_1234567890'
  await name.fill(renamed)
  await a.act('Change name')
  await a.act('Confirm change')
  await a.page.locator('.pilotProfile input[readonly]').waitFor()
  assert.equal(await a.page.evaluate(()=>sessionStorage.getItem('emberwake:online:name')),renamed)
  await b.text(renamed)
  await a.page.keyboard.press('Escape')
  await a.page.locator('#avatar').click()
  await a.page.locator('.courierSheet h3').filter({hasText:renamed}).waitFor()
  assert.deepEqual(errors,[])
  console.log('Official social controls, chat, trade, player shops, event pins, raid entry and profile rename passed.')
}finally{
  await browser?.close()
  if(server.exitCode===null&&server.signalCode===null){
    const ended=once(server,'exit')
    server.kill()
    await ended
  }
}

// Three independent clients exercise real party delivery on a disposable
// loopback server. Use the same built game as the online smoke test.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'

const port='4388',origin='http://127.0.0.1:'+port,errors=[]
const host=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
async function pilot(browser,name,touch=false){
  const page=await browser.newPage(touch?{viewport:{width:844,height:390},isMobile:true,hasTouch:true}:{viewport:{width:1200,height:750}})
  page.setDefaultTimeout(12000)
  page.on('pageerror',err=>errors.push(err.message))
  const messages=[]
  page.on('websocket',socket=>socket.on('framereceived',({payload})=>{
    for(const event of JSON.parse(payload).result?.events||[])messages.push(event)
  }))
  const result=await page.request.post(origin+'/api/pilot',{
    headers:{Origin:origin,Authorization:'Bearer '+name},data:{name,hero:{mask:1,dye:2,eyes:3}}
  })
  assert.equal(result.status(),200)
  await page.addInitScript(name=>{
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
    sessionStorage.setItem('emberwake:online:token',name)
    sessionStorage.setItem('emberwake:online:name',name)
  },name)
  await page.goto(origin+'/?world=1')
  await page.locator('#landing').waitFor({state:'hidden'})
  if(touch)await page.locator('#worldPilots').tap()
  else await page.keyboard.press('p')
  const panel=page.locator('.worldSocial')
  await panel.waitFor()
  const button=label=>panel.getByRole('button',{name:label,exact:typeof label==='string'})
  const press=label=>touch?button(label).tap():button(label).click()
  const partyLog=panel.getByRole('log',{name:'Party chat'})
  const chat=async text=>{
    await panel.getByLabel('Message',{exact:true}).fill(text)
    await press('Send')
    await partyLog.getByText(text,{exact:false}).waitFor()
  }
  async function invite(target){
    await press(target)
    await press('Invite to party')
    await button(target).waitFor()
  }
  return {page,button,press,partyLog,chat,invite,messages}
}

let browser
try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  const a=await pilot(browser,'Oak'),b=await pilot(browser,'Pine',true),c=await pilot(browser,'Elm')
  const count=(player,n)=>player.page.waitForFunction(
    n=>document.querySelector('#worldOnline').textContent===n+' online',n)
  await Promise.all([a,b,c].map(p=>count(p,3)))
  const title=await browser.newPage()
  await title.goto(origin)
  await title.getByText('Players online · 3',{exact:true}).waitFor()
  await title.close()
  await a.invite('Pine')
  await b.press('Decline')
  await b.button('Join party').waitFor({state:'hidden'})
  await a.invite('Pine')
  await b.press('Join party')
  await a.press('Party chat')
  await a.chat('Meet at the bridge')
  await b.press(/^Party chat · 1$/)
  await b.partyLog.getByText(/Meet at the bridge/).waitFor()
  await b.chat('On my way')
  await a.partyLog.getByText(/On my way/).waitFor()
  await a.press('‹ Party · Oak, Pine')
  await a.invite('Elm')
  await c.press('Join party')
  await b.button('‹ Party · Oak, Pine, Elm').waitFor()
  await c.press('Party chat')
  // The new member cannot read messages exchanged before accepting.
  assert.equal(c.messages.some(event=>event.kind==='party'),false)
  assert.equal(await c.partyLog.innerText(),'')
  await b.chat('Ready for the raid')
  await c.partyLog.getByText(/Ready for the raid/).waitFor()
  await c.press('Local chat')
  const local=c.page.getByRole('log',{name:'Local chat'})
  await local.waitFor()
  assert.equal(await local.innerText(),'')
  await c.press(/^Players/)
  await c.press('Leave party')
  await b.button('‹ Party · Oak, Pine').waitFor()
  await b.chat('See you tomorrow')
  await a.press(/^Party chat/)
  await a.partyLog.getByText(/See you tomorrow/).waitFor()
  await b.press('‹ Party · Oak, Pine')
  await b.press('Leave party')
  await a.partyLog.waitFor({state:'hidden'})
  assert.equal(await a.button('Leave party').count(),0)
  assert.deepEqual(c.messages.filter(e=>e.kind==='party').map(e=>e.text),['Ready for the raid'])
  await c.page.close()
  await count(a,2)
  await count(b,2)
  assert.deepEqual(errors,[])
  console.log('Party invite, decline, join, private chat, roster updates, departure and disband passed.')
}finally{
  await browser?.close()
  if(host.exitCode===null&&!host.signalCode){
    const exited=once(host,'exit')
    host.kill()
    await exited
  }
}

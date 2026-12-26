// Exercise a real single-use transfer without opening a network interface.
// An isolated loopback host serves the mobile endpoint and relays game assets.
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {phoneShare} from '../mobile.js'
import {newGame} from '../public/game.js'

const source=process.env.GAME_URL||'http://127.0.0.1:4281/'
const port=4289
const host='127.0.0.1'
const mobile=phoneShare({port,lan:true,addresses:()=>[host]})
const server=createServer(async(req,res)=>{
  if(req.url==='/mobile')return mobile(req,res)
  const upstream=await fetch(new URL(req.url,source))
  res.writeHead(upstream.status,{'content-type':upstream.headers.get('content-type')})
  res.end(Buffer.from(await upstream.arrayBuffer()))
})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
try{
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,host,ok))
  const desktop=await browser.newPage({viewport:{width:1366,height:862}})
  const phone=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true})
  const key='emberwake:slot:1'
  await desktop.goto('http://'+host+':'+port+'/')
  await desktop.evaluate(([k,s])=>localStorage.setItem(k,JSON.stringify(s)),[key,newGame(823)])
  await desktop.reload()
  await desktop.getByText('Move to mobile',{exact:true}).click()
  await desktop.locator('.actions label input').check()
  await desktop.getByText('Create link',{exact:true}).click()
  await desktop.waitForSelector('.qr')
  await desktop.screenshot({path:'test-results/share.png'})
  const url=await desktop.locator('.shareLink a').getAttribute('href')
  assert.match(url,/#voyage=[\w-]{32}$/)
  await phone.goto(url)
  await phone.getByText('Load copy',{exact:true}).tap()
  await phone.waitForSelector('#landing',{state:'hidden'})
  for(const p of [desktop,phone])assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).seed,key),823)
  assert.ok(!phone.url().includes('voyage='))
  await phone.goto('about:blank')
  await phone.goto(url)
  await phone.getByText(/already opened/).waitFor()
  await phone.keyboard.press('Escape')
  await phone.screenshot({path:'test-results/mobile-continue.png'})

  // Safari and the Home Screen app have separate storage. Use a fresh,
  // real one-time token and keep its clipboard transfer inside this test.
  await desktop.getByText('Create link',{exact:true}).click()
  await desktop.waitForFunction(old=>document.querySelector('.shareLink a')?.href!==old,url)
  const second=await desktop.locator('.shareLink a').getAttribute('href')
  assert.match(second,/#voyage=[\w-]{32}$/)
  const iphone={
    viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block',
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
  }
  const safari=await browser.newPage(iphone)
  const app=await browser.newPage(iphone)
  const claims=[]
  for(const p of [safari,app]){
    p.setDefaultTimeout(7500)
    p.on('request',req=>{
      if(req.method()==='POST'&&new URL(req.url()).pathname==='/mobile')claims.push(req.url())
    })
  }
  await safari.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{
      async writeText(link){window.copiedForApp=link}
    }})
  })
  await safari.goto(second)
  await safari.locator('#heading').getByText('Add to Home Screen',{exact:true}).waitFor()
  const launchURL=new URL('./',second).href
  assert.equal(safari.url(),launchURL)
  const pending=safari.getByLabel('One-time save link')
  assert.equal(await pending.inputValue(),second)
  assert.equal(await pending.isEditable(),false)
  await safari.getByText('Copy for app',{exact:true}).tap()
  await safari.getByText('Copied',{exact:true}).waitFor()
  const copied=await safari.evaluate(()=>window.copiedForApp)
  assert.equal(copied,second)
  assert.deepEqual(claims,[])

  await app.addInitScript(([k,previous])=>{
    Object.defineProperty(navigator,'standalone',{value:true})
    if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(previous))
  },[key,newGame(297)])
  await app.goto(launchURL)
  await app.locator('html.homeApp #choices').getByText('Bring a save',{exact:true}).tap()
  const seed=()=>app.evaluate(k=>JSON.parse(localStorage.getItem(k)).seed,key)
  const checkLink=async link=>{
    await app.getByLabel('One-time save link').fill(link)
    await app.getByText('Check link',{exact:true}).tap()
  }
  // A real token copied with the wrong host or port must stay unclaimed.
  for(const wrong of [copied.replace(host,'localhost'),copied.replace(':'+port+'/',':4281/')]){
    await checkLink(wrong)
    await app.getByText(/from this computer and port/).waitFor()
    assert.deepEqual(claims,[])
    assert.equal(await seed(),297)
    await app.getByText('Try again',{exact:true}).tap()
  }
  await checkLink(copied)
  await app.getByText('Copy world 823?',{exact:true}).waitFor()
  assert.deepEqual(claims,[launchURL+'mobile'])
  assert.equal(await seed(),297)
  await app.getByText('Load copy',{exact:true}).tap()
  await app.waitForSelector('#landing',{state:'hidden'})
  await app.reload()
  await app.getByText('Continue',{exact:true}).waitFor()
  assert.equal(await seed(),823)
  assert.equal(app.url(),launchURL)
  await safari.bringToFront()
  await safari.getByText('Load here',{exact:true}).tap()
  await safari.getByText(/already opened/).waitFor()
  assert.equal(await safari.evaluate(k=>localStorage.getItem(k),key),null)
  assert.equal(await desktop.evaluate(k=>JSON.parse(localStorage.getItem(k)).seed,key),823)
  await desktop.getByText('Stop sharing',{exact:true}).click()
  console.log('One-use phone transfer, simulated iPhone Safari to Home Screen handoff and wrong host rejection passed.')
}finally{
  await browser.close()
  server.close()
}

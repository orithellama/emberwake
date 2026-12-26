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
  await desktop.getByText('Stop sharing',{exact:true}).click()
  console.log('One-use desktop to phone save transfer passed.')
}finally{
  await browser.close()
  server.close()
}

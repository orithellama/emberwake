// Run after the static build. Uses two browser contexts and a disposable
// loopback server without a Supabase connection or production cookies.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'

const port='4378',origin='http://127.0.0.1:'+port,errors=[]
const server=fork(new URL('../server.js',import.meta.url),['--online-local','--dist'],{silent:true,env:{PORT:port}})
server.stderr.pipe(process.stderr)
let browser
const button=(page,name)=>page.getByRole('button',{name})
async function pilot(name,width){
  const page=await browser.newPage({viewport:{width,height:800}})
  page.setDefaultTimeout(10500)
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(name=>{
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
    sessionStorage.setItem('emberwake:online:token',name)
    sessionStorage.setItem('emberwake:online:name',name)
  },name)
  await page.goto(origin+'/?world=1')
  await page.locator('#loading').waitFor({state:'hidden'})
  await page.locator('#landing').waitFor({state:'hidden'})
  await page.keyboard.press('m')
  await page.getByRole('button',{name:'Teleports',exact:true}).click()
  await page.getByRole('button',{name:'Duel Arena',exact:true}).click()
  await page.locator('#heading').filter({hasText:'Sunscar Pit'}).waitFor()
  return page
}
try{
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Host unavailable')),10000)
    server.stdout.on('data',data=>{if(data.toString().includes(origin)){clearTimeout(timer);resolve()}})
    server.once('exit',()=>{clearTimeout(timer);reject(Error('Host ended'))})
  })
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  const [a,b]=await Promise.all([pilot('Fennec',1220),pilot('Falcon',820)])
  await button(a,'Challenge').click()
  await button(b,'Accept').click()
  for(let turn=1;turn<=4;turn++){
    await a.getByText('Round '+turn+'/9').waitFor()
    await button(a,'Strike Beats').click()
    await a.getByText('Locked in').waitFor()
    await button(b,'Feint Beats').click()
  }
  await a.getByText('Victory · Knockout',{exact:true}).waitFor()
  await b.getByText('Defeat · Knockout',{exact:true}).waitFor()
  const page=await browser.newPage({viewport:{width:420,height:500}})
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(21000)
  await page.goto(origin+'/highscores.html?metric=duels')
  await page.locator('#scores tr').first().waitFor()
  assert.deepEqual(await page.locator('#scores tr:first-child td').allTextContents(),['1','Fennec','1','0','0'])
  await page.evaluate(()=>{
    document.querySelector('#refresh').focus()
    scrollTo(0,120)
    window.before={row:document.querySelector('#scores tr'),y:scrollY}
  })
  // Wait through a real automatic network refresh. A second page load,
  // focus reset or cleared table would discard the saved row reference.
  await page.waitForResponse(resp=>resp.url().includes('/api/highscores?'))
  await page.waitForTimeout(100)
  assert.equal(await page.evaluate(()=>before.row===document.querySelector('#scores tr')&&
    before.y===scrollY&&document.activeElement.id==='refresh'),true)
  await button(page,'Refresh').click()
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(()=>before.row===document.querySelector('#scores tr')),true)
  assert.deepEqual(errors,[])
  console.log('Two pilots, four rounds, knockout, ranked wins, silent updates and retained focus passed.')
}finally{
  await browser?.close()
  if(server.exitCode===null){
    const exit=once(server,'exit')
    server.kill('SIGTERM')
    await exit
  }
}

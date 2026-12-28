// Run with node test/multiplayer.js. The server and both browser profiles
// are disposable. No personal save, invitation or existing roster is used.
import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { newGame } from '../public/game.js'

const port=4287
const url='http://127.0.0.1:'+port
const seed=413
const invite=randomBytes(24).toString('base64url')
const solo='emberwake:slot:1'
const errors=[]
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const click=(page,name)=>button(page,name).click()
const coopKeys=page=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('emberwake:co-op:')))
const read=(page,key)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)

function ready(server){
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Timed out waiting for the multiplayer server')),15000)
    let output=''
    server.stdout.on('data',data=>{
      output+=data
      if(output.includes('Emberwake  '+url)){clearTimeout(timer);resolve()}
    })
    server.stderr.on('data',data=>process.stderr.write(data))
    server.once('error',err=>{clearTimeout(timer);reject(err)})
    server.once('exit',code=>{
      clearTimeout(timer)
      reject(new Error('Multiplayer server exited before starting, code '+code))
    })
  })
}

async function pilot(browser,name,worldSeed){
  const context=await browser.newContext({viewport:{width:1152,height:768}})
  const page=await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror',err=>errors.push(name+' · '+err.message))
  page.on('response',res=>{
    if(res.status()>=400)errors.push(name+' · '+res.status()+' '+res.url())
  })
  const voyage=newGame(worldSeed)
  await page.addInitScript(({key,game})=>{
    localStorage.setItem('ember:quality','1')
    localStorage.setItem('ember:muted','true')
    localStorage.setItem(key,JSON.stringify(game))
  },{key:solo,game:voyage})
  await page.goto(url)
  await page.locator('#loading').waitFor({state:'hidden'})
  await button(page,'Continue').waitFor()
  await click(page,'Friends')
  return {page,name,voyage}
}

async function connect(p){
  const {page,name}=p
  await page.getByLabel('Pilot name').fill(name)
  await page.getByLabel('Server invite').fill(invite)
  await click(page,'Join server')
  await page.locator('#landing').waitFor({state:'hidden'})
  await page.keyboard.press('p')
  await button(page,'Disconnect').waitFor()
  const keys=await coopKeys(page)
  assert.equal(keys.length,1)
  assert.ok(keys[0].startsWith('emberwake:co-op:'+seed+':'))
  if(p.key)assert.equal(keys[0],p.key,'Reconnection must use the existing pilot identity')
  p.key=keys[0]
  const joined=await read(page,p.key)
  assert.equal(joined.seed,seed)
  assert.equal(joined.journey.step,0)
  assert.equal(joined.saga,undefined)
  assert.deepEqual(await read(page,solo),p.voyage)
}

async function disconnect(p){
  const {page}=p
  const left=page.waitForResponse(response=>response.url()===url+'/party' &&
    response.request().postDataJSON()?.op==='leave')
  await click(page,'Disconnect')
  assert.equal((await left).status(),200)
  await button(page,'Continue').waitFor()
  assert.deepEqual(await read(page,solo),p.voyage)
}

async function healthFixture(p,hp){
  await disconnect(p)
  // Give an offline co-op save real damage to heal. No live game or network
  // handlers are replaced. Rejoining also exercises persistent friendships.
  await p.page.evaluate(({key,hp})=>{
    const save=JSON.parse(localStorage.getItem(key))
    save.hp=hp
    localStorage.setItem(key,JSON.stringify(save))
  },{key:p.key,hp})
  await click(p.page,'Friends')
  await connect(p)
  assert.equal((await read(p.page,p.key)).hp,hp)
}

async function send(from,to,text){
  await from.getByLabel('Message',{exact:true}).fill(text)
  await click(from,'Send')
  await from.locator('.chat').getByText('You · '+text,{exact:true}).waitFor()
  await to.locator('.chat').getByText(text).waitFor()
}

async function check(browser,root){
  const a=await pilot(browser,'Cobalt',1701)
  const b=await pilot(browser,'Peony',1702)
  const left=a.page,right=b.page
  await left.getByLabel('Server URL').fill(url+'/')
  await click(left,'Add server')
  await left.locator('.friends .row').getByText(url,{exact:true}).waitFor()
  assert.deepEqual(await read(left,'ember:servers'),[url])
  assert.equal(await read(right,'ember:servers'),null)
  await connect(a)
  await connect(b)
  assert.notEqual(a.key,b.key)
  await left.getByText('Pilots · 2 online').waitFor()
  await right.getByText('Pilots · 2 online').waitFor()
  await left.locator('.friends .row').filter({hasText:b.name}).getByText(/Surface/).waitFor()
  await right.locator('.friends .row').filter({hasText:a.name}).getByText(/Surface/).waitFor()
  await click(left,'Add friend')
  await click(right,'Accept')
  await button(left,'Chat').waitFor()
  await button(right,'Chat').waitFor()
  await healthFixture(a,21)
  await healthFixture(b,34)
  await click(left,'Chat')
  await click(right,'Chat')
  await send(left,right,'Meet me by the bell.')
  await send(right,left,'Two taps, still here.')
  await click(left,'‹ Friends')
  await click(right,'‹ Friends')
  await left.locator('.friends .row').filter({hasText:b.name}).getByText(/Surface/).waitFor()
  await click(left,'Heal pair')
  await left.getByText('Pulse sent.',{exact:true}).waitFor()
  for(const [p,hp] of [[a,33],[b,46]]){
    await p.page.waitForFunction(({key,hp})=>JSON.parse(localStorage.getItem(key)).hp===hp,{key:p.key,hp})
    assert.deepEqual(await read(p.page,solo),p.voyage)
  }
  await disconnect(a)
  await right.getByText('Pilots · 1 online').waitFor()
  await right.locator('.friends .row').filter({hasText:a.name}).getByText(/Offline/).waitFor()
  await disconnect(b)
  for(const p of [a,b]){
    assert.deepEqual(await coopKeys(p.page),[p.key])
    await click(p.page,'Continue')
    await p.page.locator('#landing').waitFor({state:'hidden'})
    assert.equal((await read(p.page,solo)).seed,p.voyage.seed)
  }
  const roster=JSON.parse(await readFile(join(root,'.friends','roster-'+seed+'.json'),'utf8'))
  assert.deepEqual(roster.map(row=>row.name).sort(),[a.name,b.name])
  for(const member of roster){
    assert.deepEqual(member.friends,[roster.find(other=>other.id!==member.id).id])
    assert.deepEqual(Object.keys(member).sort(),['blocked','friends','id','name'])
  }
  assert.deepEqual(errors,[])
}

const root=await mkdtemp(join(tmpdir(),'emberwake-party-'))
let browser,server
try{
  server=fork(process.env.GAME_SERVER||new URL('../server.js',import.meta.url),['--friends'],{
    cwd:root,silent:true,
    env:{PORT:String(port),EMBER_SEED:String(seed),EMBER_INVITE:invite}
  })
  await ready(server)
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
  await check(browser,root)
  console.log('Multiplayer smoke test passed for two isolated pilots.')
}finally{
  try{
    await browser?.close()
  }finally{
    if(server && server.exitCode===null && server.signalCode===null){
      const exited=once(server,'exit')
      server.kill()
      await exited
    }
    await rm(root,{recursive:true,force:true})
  }
}

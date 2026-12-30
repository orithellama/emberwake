// Real local campaign replay. A transport stall holds outgoing frames in order,
// then delivers them together. Only the fallback test injects a reply.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'

const port='4488',origin='http://127.0.0.1:'+port
const host=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
let browser
try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM})
  const touch=process.argv.includes('--touch')
  const page=await browser.newPage(touch?{viewport:{width:874,height:402},hasTouch:true,isMobile:true}:{viewport:{width:1024,height:620}})
  const cdp=touch?await page.context().newCDPSession(page):null
  page.setDefaultTimeout(12000)
  const errors=[],checks=[],requests=new Map()
  let joins=0,saves=0
  page.on('pageerror',error=>errors.push(error.message))
  page.on('websocket',ws=>{
    ws.on('framesent',({payload})=>{
      const request=JSON.parse(payload)
      requests.set(request.requestId,request)
    })
    ws.on('framereceived',({payload})=>{
      const {requestId,result,error}=JSON.parse(payload)
      const request=requests.get(requestId)
      requests.delete(requestId)
      if(error)errors.push(error)
      if(request?.op==='join'&&result)joins++
      if(request?.op==='save'&&result)saves++
      if(request?.check!==undefined)checks.push([request.check,result?.check])
    })
  })
  await page.addInitScript(()=>{
    sessionStorage.setItem('emberwake:online:token','Rain')
    sessionStorage.setItem('emberwake:online:name','Rain')
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
    const Transport=window.WebSocket
    window.WebSocket=class extends Transport{
      constructor(...args){
        super(...args)
        this.hold=true
        this.frames=[]
        this.syncs=0
        this.ack=0
        window.transport=this
        this.ops=new Map()
        window.connections=(window.connections||0)+1
        this.addEventListener('message',e=>{
          const {requestId,result}=JSON.parse(e.data)
          if(this.ops.get(requestId)==='sync'&&result)this.syncs++
          if(this.ops.get(requestId)==='play'&&result)this.ack=result.seq
          this.ops.delete(requestId)
        })
      }
      send(data){
        const {op,requestId}=JSON.parse(data)
        this.ops.set(requestId,op)
        if(this.hold&&(op==='play'||this.frames.length))this.frames.push(data)
        else super.send(data)
      }
      resume(){
        this.hold=false
        const frames=this.frames.splice(0)
        const batches=frames.map(data=>JSON.parse(data)).filter(m=>m.op==='play')
        for(const data of frames)super.send(data)
        return {count:batches.length,seq:batches.at(-1)?.seq,syncs:this.syncs}
      }
    }
  })
  await page.route('**/main.js',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:await response.text()+
      '\nwindow.position=()=>{const {x,y,steps,style}=game.s;return {x,y,steps,style}}\n'+
      'window.waitingForHost=()=>online.stalled\n'+
      'window.startFight=()=>{const o=game.zone.objects.find(o=>o.kind==="slime"&&!o.gone);'+
      'const start=game;window.fight={health:[],kills:game.s.kills};'+
      'function watch(){fight.health.push(o.gone?0:o.hp);fight.rebuilt=game!==start;'+
      'fight.earned=game.s.kills-fight.kills;if(!fight.done)requestAnimationFrame(watch)}'+
      'watch();pointTo(game,{x:o.x,y:o.y},o)}\n'+
      'window.drift=()=>{game.s.testPrediction=true}\n'})
  })
  const enter=async()=>{
    await page.goto(origin+'/?world=1')
    await page.locator('#landing').waitFor({state:'hidden'})
    await page.waitForFunction(()=>window.transport?.frames.length)
    return page.evaluate(()=>window.position())
  }
  const initial=await enter()
  let released
  for(const ms of [600,1500,4000]){
    await page.evaluate(()=>window.transport.hold=true)
    await page.waitForFunction(()=>window.transport.frames.length)
    if(ms===1500){
      // The client must still predict movement before any new reply arrives.
      if(touch){
        const b=await page.locator('#joystick').boundingBox()
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:b.x+b.width/2+30,y:b.y+b.height/2}]})
      }else await page.keyboard.down('d')
      await page.waitForFunction(old=>window.position().steps>old+4,initial.steps)
      if(!touch)await page.keyboard.up('d')
    }
    await page.waitForTimeout(ms)
    if(touch&&ms===1500){
      assert.equal(await page.evaluate(()=>window.waitingForHost()),true)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      released=await page.evaluate(()=>window.position().steps)
      assert.equal(await page.locator('#joystick span').evaluate(n=>n.style.transform),'')
    }
    if(ms===4000){
      // Prediction has stopped. A click behind the full send window must
      // still reach the host exactly once, in order, before the next save.
      assert.equal(await page.evaluate(()=>window.waitingForHost()),true)
      await page.locator('#switch').click()
      assert.notEqual(await page.evaluate(()=>window.position().style),initial.style)
    }
    const burst=await page.evaluate(()=>window.transport.resume())
    assert.ok(burst.count>1,'Expected a burst of delayed inputs')
    await page.waitForFunction(({seq,syncs})=>location.pathname!=='/'||window.connections!==1||
      (window.transport.ack>=seq&&window.transport.syncs>syncs),burst)
    assert.deepEqual(errors,[],'Server rejected normal input after '+ms+' ms of lag: '+errors.join(', '))
    assert.equal(page.url(),origin+'/?world=1')
    assert.equal(await page.evaluate(()=>window.connections),1,'Unexpected replacement WebSocket')
    assert.equal(joins,1,'Recovery must keep the original seat')
    console.log(ms+' ms stall, '+burst.count+' play batches acknowledged, sync resumed')
  }
  // Wait for a state digest after the last delayed command.
  const seq=await page.evaluate(()=>window.transport.ack)
  await page.waitForFunction(n=>!window.waitingForHost()&&window.transport.ack>=Math.max(60,n+20),seq)
  if(touch)assert.equal(await page.evaluate(()=>window.position().steps),released,'Walking restarted after the network recovered')
  await page.keyboard.press('p')
  const predicted=await page.evaluate(()=>window.position())
  assert.notEqual(predicted.style,initial.style)
  assert.ok(predicted.x>initial.x)
  await page.getByRole('button',{name:'Leave world',exact:true}).click()
  await page.waitForURL('**/worlds')
  assert.ok(saves>0)
  assert.ok(checks.length>=3)
  for(const [client,server] of checks)assert.equal(server,client,'Predicted state diverged from the host')
  assert.deepEqual(await enter(),predicted,'The next session must restore the verified movement and weapon')
  assert.equal(joins,2)
  assert.deepEqual(errors,[])
  console.log('Verified movement, prediction, save and fresh login after latency spikes.')

  // An older host may still reject a bunched batch. Withhold an equipment
  // change, inject that response, and verify recovery drops the unconfirmed
  // change instead of resending it on the next connection.
  const before=checks.length
  await page.waitForFunction(()=>window.waitingForHost())
  await page.locator('#switch').click()
  assert.notEqual(await page.evaluate(()=>window.position().style),predicted.style)
  await page.evaluate(()=>{
    const ws=window.transport
    const {requestId}=ws.frames.map(frame=>JSON.parse(frame)).find(request=>request.op==='play')
    ws.onmessage({data:JSON.stringify({requestId,status:429,error:'Input rate limited.'})})
  })
  await page.waitForFunction(()=>window.connections===2&&window.transport.frames.length)
  assert.equal(page.url(),origin+'/?world=1')
  assert.equal(joins,3)
  await page.evaluate(()=>window.transport.resume())
  await page.waitForFunction(()=>window.transport.ack>=20)
  assert.equal(await page.evaluate(()=>window.position().style),predicted.style)
  assert.ok(checks.length>before)
  const [client,server]=checks.at(-1)
  assert.equal(server,client)
  assert.deepEqual(errors,[])
  console.log('A rejected play batch restored the checkpoint without replaying the pending weapon change.')

  // The longer thumb hold ends in contact with a slime. Heal before the
  // delayed correction so the pilot survives to complete the fight.
  if(touch)await page.locator('#hotbar [data-action="potion"]').tap()

  // One discrepancy followed by delayed replies must not cause another
  // rollback every 20 packets. The client should request one fresh snapshot.
  const start=checks.length
  await page.evaluate(()=>{
    const ws=window.transport,receive=ws.onmessage
    ws.onmessage=event=>setTimeout(()=>receive(event),180)
    window.drift()
  })
  await page.waitForFunction(()=>window.transport.ack>=80)
  const comparisons=checks.slice(start).map(([local,host])=>local===host)
  assert.deepEqual(comparisons,[false,false,true,true])
  assert.equal(joins,3)
  assert.deepEqual(errors,[])
  console.log('Delayed correction settled on the same connection. Both subsequent checks matched.')

  // Keep the 180 ms delay through a real chase, attacks and a kill.
  // Check the visible enemy as well as the server replay after the fight.
  const fightStart=checks.length
  await page.evaluate(()=>window.startFight())
  await page.waitForFunction(()=>window.fight.earned===1)
  const killed=await page.evaluate(()=>window.transport.ack)
  await page.waitForFunction(seq=>window.transport.ack>=seq+22,killed)
  const fight=await page.evaluate(()=>{window.fight.done=true;return window.fight})
  assert.equal(fight.rebuilt,false,'Unexpected campaign replacement during combat')
  assert.equal(fight.earned,1)
  assert.equal(fight.health.at(-1),0)
  assert.ok(fight.health.every((hp,i,h)=>!i||hp<=h[i-1]),'Enemy healed or reappeared during delayed sync')
  assert.ok(checks.length>fightStart)
  for(const [client,server] of checks.slice(fightStart))assert.equal(client,server)
  assert.deepEqual(errors,[])
  console.log('180 ms delayed fight · one kill, no enemy rollback, campaign replay matched.')
}finally{
  await browser?.close()
  host.kill()
}

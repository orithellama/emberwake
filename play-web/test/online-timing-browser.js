// Real game, loopback world, disposable pilot. Delay delivery of live replies
// in socket order, leaving client input, server pacing and replay intact.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {chromium} from 'playwright'

const port='4494',origin='http://127.0.0.1:'+port
const host=fork(new URL('../server.js',import.meta.url),['--online-local'],{silent:true,env:{PORT:port}})
host.stderr.pipe(process.stderr)
const median=xs=>Math.round(xs.toSorted((a,b)=>a-b)[Math.floor(xs.length/2)])
const gaps=(rows,field)=>rows.slice(1).map((row,i)=>row[field]-rows[i][field])
let browser
try{
  await once(host.stdout,'data',{signal:AbortSignal.timeout(15000)})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM})
  const page=await browser.newPage({viewport:{width:1024,height:620}})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.addInitScript(()=>{
    sessionStorage.setItem('emberwake:online:token','Wren')
    sessionStorage.setItem('emberwake:online:name','Wren')
    localStorage.setItem('ember:muted','true')
    localStorage.setItem('ember:quality','1')
    const requests=new Map(),keys=[],fifo=[]
    const state=window.probe={phase:'warmup',sync:[],attacks:[],checks:[],errors:[],connections:0,peakSync:0}
    const clock=()=>performance.now()
    let outstanding=0,index=0
    window.addEventListener('keydown',event=>{
      if(event.key===' '&&!event.repeat)keys.push(clock())
    },true)
    // TCP keeps replies ordered even when latency falls after a stall.
    function deliver(){
      while(fifo.length){
        const wait=fifo[0].due-clock()
        if(wait>0)return setTimeout(deliver,Math.ceil(wait))
        fifo.shift().run()
      }
    }
    window.WebSocket=class extends WebSocket{
      constructor(...args){super(...args);state.connections++}
      send(data){
        const {op,inputs,requestId,check}=JSON.parse(data)
        const attack=inputs?.find(input=>input[0]==='key'&&input[1]&&input[2]===' ')
        if(op==='sync')state.peakSync=Math.max(state.peakSync,++outstanding)
        requests.set(requestId,{op,sent:clock(),phase:state.phase,key:attack?keys.shift():undefined,check})
        super.send(data)
      }
      set onmessage(receive){
        super.onmessage=event=>{
          const {requestId,error,result,timing}=JSON.parse(event.data)
          const row=requests.get(requestId)
          requests.delete(requestId)
          // Stall the third sync regardless of input batch cadence. Other
          // responses behind it wait in the same ordered stream.
          const delay=row?.phase==='jitter'&&row.op==='sync'?([115,160,520,145,110,125][index++]??130):130
          fifo.push({due:clock()+delay,run(){
            if(error)state.errors.push(error)
            if(row){
              row.reply=clock()
              row.timing=timing
              if(row.op==='sync'){outstanding--;state.sync.push(row)}
              if(row.key!==undefined)state.attacks.push(row)
              if(row.check!==undefined){
                state.checks.push(row.phase)
                if(row.check!==result?.check)state.errors.push('Replay diverged')
              }
            }
            receive(event)
          }})
          if(fifo.length===1)deliver()
        }
      }
    }
  })
  await page.goto(origin+'/?world=1')
  // Joining can briefly trigger the faster activity interval.
  await page.waitForFunction(()=>probe.sync.length>=10)
  await page.evaluate(()=>probe.phase='idle')
  await page.waitForFunction(()=>probe.sync.filter(row=>row.phase==='idle').length>=8)
  await page.evaluate(()=>probe.phase='combat')
  for(let i=0;i<10;i++){
    await page.keyboard.press('Space')
    await page.waitForTimeout(205+i*7)
  }
  await page.waitForFunction(()=>probe.attacks.length===10)
  await page.evaluate(()=>probe.phase='jitter')
  await page.waitForFunction(()=>probe.sync.filter(row=>row.phase==='jitter').length>=6)
  await page.evaluate(()=>probe.phase='recovered')
  await page.waitForFunction(()=>probe.sync.filter(row=>row.phase==='recovered').length>=6&&probe.checks.includes('recovered'))
  const stats=await page.evaluate(()=>probe)
  const samples=phase=>stats.sync.filter(row=>row.phase===phase)
  const idle=samples('idle'),combat=samples('combat'),jitter=samples('jitter'),recovered=samples('recovered')
  for(const [label,rows] of Object.entries({idle,combat,jitter,recovered})){
    console.log(label,'median sync dispatch / reply interval (ms)',median(gaps(rows,'sent')),median(gaps(rows,'reply')))
  }
  const dispatch=median(stats.attacks.map(r=>r.sent-r.key)),ack=median(stats.attacks.map(r=>r.reply-r.key))
  console.log('Space to dispatch / acknowledgement (ms)',dispatch,ack)
  assert.deepEqual([...errors,...stats.errors],[])
  assert.equal(stats.connections,1)
  assert.equal(stats.peakSync,1,'Sync requests overlapped')
  assert.ok(stats.checks.includes('recovered'),'No authoritative replay checks after jitter')
  assert.ok(jitter.some(r=>r.reply-r.sent>=400),'Delay did not affect a sync')
  for(const rows of [idle,combat,recovered]){
    assert.ok(median(gaps(rows,'sent'))<225,'Slow sync dispatch on a healthy link')
    assert.ok(median(gaps(rows,'reply'))<225,'Slow state delivery on a healthy link')
  }
  // Sustained attacks can hit the 80 ms send budget. A repeated action
  // should still beat the old 100 ms batch deadline on a healthy link.
  assert.ok(dispatch<85&&ack<225,'Attacks waited for a regular input batch')
  for(const {sent,reply,timing} of stats.sync){
    assert.equal(timing?.length,2,'Missing queue and work durations on sync')
    assert.ok(timing.every(ms=>Number.isFinite(ms)&&ms>=0))
    assert.ok(timing[0]+timing[1]<=reply-sent+1,'Server work exceeded the total round trip')
  }
}finally{
  await browser?.close()
  host.kill()
}

import {createHistogram} from 'node:perf_hooks'

const minute=60000,limit=4096
const gameplay=new Set(['join','play','sync','activity','save','queue','actionWork','syncWork',
  'heartbeat','loopDelay','inputWait','simulation','predictionCheck','predictionMismatch','inputRejected','bossActivity','bossReset','bossCorrection'])

// Retain one histogram per metric for the open minute only. This includes
// every sample, even when a busy world would wrap the live ring in seconds.
// A tick is 0.1 ms, offset by one because the histogram expects positive
// integers. The histogram uses three significant figures for larger values.
function summarize(histogram){
  const count=histogram.count
  // Node rounds ranks to nearest by default. Match the live report's ceiling.
  const percentile=p=>(histogram.percentile(100*Math.ceil(count*p)/count)-1)/10
  return {count,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99)}
}

// Keep durations only, never URLs, messages, credentials or identities.
export function latencyMonitor(clock=()=>performance.now(),{emit,epochMs=performance.timeOrigin}={}){
  const series=new Map()
  const histograms=new Map(),minutes=[]
  let startMs,timer,closed=false
  let cached,until=0

  function finish(partial=false){
    clearTimeout(timer)
    timer=undefined
    const milliseconds={}
    let active=false
    for(const [category,h] of histograms){
      if(!h.count)continue
      milliseconds[category]=summarize(h)
      h.reset()
      if(category!=='loopDelay')active=true
    }
    if(!active)return
    const row={startMs,milliseconds}
    if(partial)row.partial=true
    else minutes.push(row)
    // Lost log output must not break the socket that crossed the minute.
    try{emit?.(row)}catch{}
  }
  function advance(now){
    const start=Math.floor(now/minute)*minute
    if(start===startMs)return
    finish()
    startMs=start
    while(minutes.length&&minutes[0].startMs<start-minute*60)minutes.shift()
  }
  // Flush the final active minute even if everyone leaves. The timer clock
  // can round down a fraction of a millisecond before performance.now().
  function schedule(now){
    timer=setTimeout(()=>{
      const time=epochMs+clock()
      if(time<startMs+minute)schedule(time)
      else advance(time)
    },Math.ceil(startMs+minute-now))
    timer.unref?.()
  }
  function history(){
    advance(epochMs+clock())
    return {windowSeconds:3600,intervalSeconds:60,minutes:minutes.slice()}
  }
  function close(){
    if(closed)return
    closed=true
    advance(epochMs+clock())
    finish(true)
  }
  function record(category,start){
    const now=clock(),elapsed=now-start
    if(closed||!Number.isFinite(elapsed)||elapsed<0)return
    // Preallocate the live ring. Reuse slots rather than allocating arrays
    // for every stage of every game request.
    if(!series.has(category))series.set(category,{
      times:new Float64Array(limit),values:new Float64Array(limit),i:0,length:0
    })
    const ring=series.get(category)
    ring.times[ring.i]=now
    ring.values[ring.i]=elapsed
    ring.i=(ring.i+1)%limit
    if(ring.length<limit)ring.length++
    if(!gameplay.has(category))return
    const timestamp=epochMs+now
    advance(timestamp)
    if(!histograms.has(category))histograms.set(category,createHistogram({figures:3}))
    histograms.get(category).record(Math.round(elapsed*10)+1)
    if(emit&&!timer)schedule(timestamp)
  }
  function report(){
    const now=clock()
    if(now<until)return cached
    const data={},samples=new Float64Array(limit)
    for(const [category,{times,values,length}] of series){
      let count=0
      for(let i=0;i<length;i++)if(now-times[i]<5*minute)samples[count++]=values[i]
      if(!count)continue
      samples.subarray(0,count).sort()
      const percentile=p=>Math.round(samples[Math.ceil(count*p)-1]*10)/10
      data[category]={count,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99)}
    }
    until=now+5000
    return cached={windowSeconds:300,limit,milliseconds:data}
  }
  return {record,report,history,close}
}

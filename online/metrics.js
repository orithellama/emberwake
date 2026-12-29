// Keep recent durations only, never URLs, messages, credentials or identities.
export function latencyMonitor(clock=()=>performance.now()){
  const series=new Map()
  let cached,until=0
  function record(category,start){
    if(!series.has(category))series.set(category,{values:[],i:0})
    const ring=series.get(category),now=clock()
    ring.values[ring.i]=[now,now-start]
    ring.i=(ring.i+1)%4096
  }
  function report(){
    const now=clock()
    if(now<until)return cached
    const data={}
    for(const [category,{values}] of series){
      const samples=values.filter(([t])=>now-t<300000).map(([,v])=>v).sort((a,b)=>a-b)
      if(!samples.length)continue
      const percentile=p=>Math.round(samples[Math.ceil(samples.length*p)-1]*10)/10
      data[category]={count:samples.length,p50:percentile(.5),p95:percentile(.95),p99:percentile(.99)}
    }
    until=now+5000
    return cached={windowSeconds:300,limit:4096,milliseconds:data}
  }
  return {record,report}
}

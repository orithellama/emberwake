// Bound packets in the network as well as messages sent while catching up.
// The server allows 12 queued frames and 36 arrivals per second. Keep room
// for a full window arriving together just before the next second of traffic.
export function socketWindow(send,clock=()=>performance.now(),later=setTimeout,cancel=clearTimeout){
  const pending=[],sent=new Map(),recent=[]
  const staleMs=3000
  let timer,sample
  function read(key){
    if(!sample||clock()-sample.at>=staleMs||sample[key]==null)return null
    return sample[key]
  }
  // Both durations come from a single host clock. Subtract elapsed time
  // rather than comparing timestamps across two unsynchronised machines.
  function measure(start,timing){
    const at=clock(),total=Math.max(0,at-start)
    const measured=Array.isArray(timing)&&timing.length===2&&
      timing.every(n=>Number.isFinite(n)&&n>=0)&&timing[0]+timing[1]<=total+1
    const server=measured?Math.min(total,timing[0]+timing[1]):null
    const queue=measured?Math.min(server,timing[0]):null
    const fresh=sample&&at-sample.at<staleMs&&measured===(sample.server!==null)
    const smooth=(key,value)=>fresh?sample[key]+(value-sample[key])*.35:value
    sample={at,total:smooth('total',total),ping:smooth('ping',total-(server??0)),
      server:measured?smooth('server',server):null,queue:measured?smooth('queue',queue):null}
  }
  function prune(now){
    while(recent.length&&now-recent[0]>=1000)recent.shift()
  }
  function pump(){
    if(timer!==undefined)return
    while(pending.length&&sent.size<8){
      const now=clock()
      prune(now)
      if(recent.length>=24){
        timer=later(()=>{timer=undefined;pump()},Math.ceil(1000-(now-recent[0])))
        return
      }
      const {id,payload}=pending.shift()
      recent.push(now)
      // Start timing at dispatch. A packet waiting for a free slot has
      // not reached the socket yet.
      sent.set(id,now)
      send(payload)
    }
  }
  return {
    enqueue(id,payload){
      pending.push({id,payload})
      pump()
    },
    acknowledge(id,observe=false,timing){
      const start=sent.get(id)
      if(start===undefined)return false
      sent.delete(id)
      if(observe)measure(start,timing)
      pump()
      return true
    },
    get pingMs(){const value=read('ping');return value===null?null:Math.round(value)},
    get serverMs(){return read('server')},
    get queueMs(){return read('queue')},
    get syncMs(){return read('total')},
    get congested(){
      prune(clock())
      return pending.length>0||sent.size>=6||recent.length>=21
    },
    clear(){
      cancel(timer)
      timer=undefined
      sample=undefined
      sent.clear()
      pending.length=recent.length=0
    }
  }
}

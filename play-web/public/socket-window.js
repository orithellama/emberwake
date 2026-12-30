// Bound packets in the network as well as messages sent while catching up.
// The server allows 12 queued frames and 36 arrivals per second. Keep room
// for a full window arriving together just before the next second of traffic.
export function socketWindow(send,clock=()=>performance.now(),later=setTimeout,cancel=clearTimeout){
  const pending=[],sent=new Map(),recent=[]
  const staleMs=3000
  let timer,ping=null,sampledAt=0
  function pump(){
    if(timer!==undefined)return
    while(pending.length&&sent.size<8){
      const now=clock()
      while(recent.length&&now-recent[0]>=1000)recent.shift()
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
    acknowledge(id,sample=false){
      const start=sent.get(id)
      if(start===undefined)return false
      sent.delete(id)
      if(sample){
        const now=clock(),rtt=now-start
        ping=ping===null||now-sampledAt>=staleMs?rtt:ping+(rtt-ping)*.35
        sampledAt=now
      }
      pump()
      return true
    },
    get pingMs(){
      return ping===null||clock()-sampledAt>=staleMs?null:Math.round(ping)
    },
    clear(){
      cancel(timer)
      timer=undefined
      ping=null
      sent.clear()
      pending.length=recent.length=0
    }
  }
}

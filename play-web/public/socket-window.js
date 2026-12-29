// Bound packets in the network as well as messages sent while catching up.
// The server allows 12 queued frames and 36 arrivals per second. Keep room
// for a full window arriving together just before the next second of traffic.
export function socketWindow(send,clock=()=>performance.now(),later=setTimeout,cancel=clearTimeout){
  const pending=[],sent=new Set(),recent=[]
  let timer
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
      sent.add(id)
      send(payload)
    }
  }
  return {
    enqueue(id,payload){
      pending.push({id,payload})
      pump()
    },
    acknowledge(id){
      if(!sent.delete(id))return false
      pump()
      return true
    },
    clear(){
      cancel(timer)
      timer=undefined
      sent.clear()
      pending.length=recent.length=0
    }
  }
}

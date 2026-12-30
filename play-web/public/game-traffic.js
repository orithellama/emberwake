// Target start-to-start intervals. Each stream has just one request in
// flight. Never send catch-up polls when an old reply finally arrives.
export function syncDelay(elapsed,active,hidden,secondary=false){
  if(hidden)return 2500
  const interval=secondary?500:active?140:180
  return Math.max(6,interval-elapsed)
}

// Keep simulation steps in the original order. Only the deadline for the
// next batch changes. Leave room for syncs and UI messages in the socket
// budget even when a thumbstick changes direction on every frame.
export function inputPacer(){
  let last=-Infinity,boostAt=0,activeUntil=0,x=0,y=0,attack=false
  const held=new Set()
  return {
    active:now=>now<activeUntil,
    sent(now){last=now},
    deadline(command,now,congested){
      const op=command[0]
      if(op==='key'&&/^(?:[wasd ]|arrow(?:up|down|left|right))$/i.test(command[2])){
        const key=command[2].toLowerCase()
        if(command[1])held.add(key)
        else held.delete(key)
      }
      if(op==='release'){
        held.clear()
        x=y=0
        attack=false
      }
      let urgent=op==='key'||op==='point'||op==='cancelPath'||op==='release'||op==='atlas'||
        op==='control'&&['pointerdown','pointerup','pointercancel','click'].includes(command[4])
      if(op==='step'){
        const dx=Math.sign(command[1]),dy=Math.sign(command[2])
        urgent=dx!==x||dy!==y||command[3]!==attack
        x=dx;y=dy;attack=command[3]
      }
      if(urgent||held.size||x||y||attack)activeUntil=now+1200
      if(congested)return now+120
      // The recorder runs before the prediction step. Always defer to the
      // next task so a fingerprint describes the complete batch.
      // Up to two early packets per second for fresh attacks/turns. Don't
      // let rapid repeated taps crowd out sync and acknowledgement traffic.
      if(urgent&&now>=boostAt){
        boostAt=now+500
        return now+4
      }
      if(urgent)return Math.max(now+4,last+80)
      return Math.max(now+4,last+(now<activeUntil?80:100))
    }
  }
}

// Online pilots advance once per accepted campaign step, including during
// takeoff, descent and warp. A display frame can contain zero or more steps.
export function flightLoop(pilot,step,release,controls,limit){
  if(pilot){
    pilot.active={step,release,...controls}
    step(0)
    return ()=>{pilot.active=null}
  }
  let last=performance.now(),request,stopped=false
  function frame(now){
    const dt=Math.max(0,Math.min(limit,(now-last)/1000))
    last=now
    if(!document.hidden)step(dt)
    if(!stopped)request=requestAnimationFrame(frame)
  }
  frame(last)
  return ()=>{stopped=true;cancelAnimationFrame(request)}
}

// Send a joystick direction, a relative pointer offset in game pixels, or
// a chart choice. Only the active scene can interpret the corresponding
// control. The ship's trajectory, landing checks and rewards stay in Game.
export function validPilotInput(a){
  const [,name,x,y]=a
  if(a.length!==4)return false
  if(name==='stick')return Number.isFinite(x)&&Number.isFinite(y)&&Math.hypot(x,y)<=1.000001
  if(name==='aim')return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=1024&&Math.abs(y)<=1024
  return name==='chart'&&['course','warp','kit','close'].includes(x)&&typeof y==='string'&&y.length<=40
}

export function pilotInput(pilot,name,control,x,y){
  if(pilot?.input)pilot.input(['pilot',name,x,y])
  control(x,y)
}

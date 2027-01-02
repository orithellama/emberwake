// Practice supplies live only in the island record. The world host resolves
// the current task from the save, never from a submitted list of rewards.
import {stations,lessonResult} from './island-lessons.js'

export const speed=100,reach=27
export const beach={x:66,y:334}
export const atStart=({station,step})=>step?stations[station]:stations[station-1]||beach
export const firstLanding=()=>({station:0,step:0,bag:{}})

// Trials use a slow, repeating sweep. Check the input instant, not arrival
// time, so a long round trip never turns a hit into a miss.
export const trials={
  chop:{verb:'Swing',icon:'axe',hint:'Swing twice as the axe crosses the notch.',beats:[.38,.70],width:.19},
  fish:{verb:'Reel in',icon:'fish',hint:'Reel in while the float is underwater.',beats:[.66],width:.18},
  forge:{verb:'Strike',icon:'hammer',hint:'Strike both hot spots while the iron glows.',beats:[.30,.74],width:.18},
  dodge:{verb:'Dodge',icon:'boots',hint:'Dodge when the red attack reaches the shield.',beats:[.78],width:.18},
  land:{verb:'Land',icon:'pilot',hint:'Touch down above the lit landing pad.',beats:[.52],width:.15}
}
export const sweepMs=1800
export const sweep=t=>1-Math.abs(t%(sweepMs*2)/sweepMs-1)
export function hit(trial,index,t){
  return Number.isSafeInteger(t)&&t>=0&&Math.abs(sweep(t)-trial.beats[index])<=trial.width
}

export function resolveLesson(progress,command,elapsed){
  const {station,step,bag}=progress
  if(command.station!==station||command.step!==step||typeof command.choice!=='string')
    return {ok:false,message:'Reopen the current lesson.'}
  const site=stations[station],prompt=site.steps[step],from=atStart(progress)
  // Only the walk between instructors matters. Training movement cannot
  // reposition a real character, select world targets or move supplies.
  const travel=Math.max(0,Math.hypot(site.x-from.x,site.y-from.y)-2*reach)/speed*1000
  if(elapsed<travel)return {ok:false,message:'Walk up to '+site.mentor+' first.'}
  const result=lessonResult(prompt,bag,command.choice)
  if(!result.ok)return result
  if(prompt.answer==='volley'){
    const {times}=command
    if(!Array.isArray(times)||times.length!==10||!times.every((t,i)=>
      Number.isSafeInteger(t)&&t>=0&&t<=elapsed+200&&(!i||t-times[i-1]>=220)))
      return {ok:false,message:'Hold the attack button to clear the range.'}
  }
  if(prompt.trial){
    const trial=trials[prompt.trial],times=command.times
    if(!Array.isArray(times)||times.length!==trial.beats.length||
       !times.every((t,i)=>hit(trial,i,t)&&t<=elapsed+200&&(!i||t>=times[i-1]+120)))
      return {ok:false,message:'Try the timing again.'}
  }
  const next=step+1===site.steps.length?{station:station+1,step:0}:{station,step:step+1}
  return {ok:true,message:result.message,progress:next.station===stations.length?
    {complete:true}:{...next,bag:result.bag}}
}

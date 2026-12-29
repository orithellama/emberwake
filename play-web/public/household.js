import {culture} from './cultures.js'
import {hash} from './world.js'

// Worker numbers are stable within a settlement. Appending more buildings
// must not shuffle the names, occupations or appearance of existing hires.
export const jobs={
  miner:{name:'Miner',art:'pick',output:'ore',work:'Prospecting',sites:['ore','forge','well'],call:'A fresh seam!'},
  logger:{name:'Woodcutter',art:'axe',output:'wood',work:'Splitting logs',sites:['tree','log','market'],call:'Timber!'},
  herbalist:{name:'Herbalist',art:'flower',output:'flower',work:'Picking blooms',sites:['garden','flower','well'],call:'Fresh blooms!'},
  grower:{name:'Grower',art:'shroom',work:'Tending the pantry',sites:['garden','bakery','well'],call:'Supper’s ready!',effect:'+2 meals each shift'},
  sentry:{name:'Sentry',art:'shield',work:'On patrol',sites:['fence','bank','house'],call:'All clear!',effect:'+3 defense against raids'}
}
export function employee(s,index){
  const c=culture(s), variant=hash(s.seed,s.r,index,391)
  const name=c.names[(s.seed%c.names.length+c.names.length+index)%c.names.length]+' '+c.houses[Math.floor(index/c.names.length)%c.houses.length]
  return {name,id:c.id,variant,trade:jobs[s.realms[s.r].d.jobs[index]].name}
}

export const hireLimit=t=>Math.min(20,2*(t?.plots?.length||0))
export const mealsNeeded=d=>Math.ceil((d.workers+(d.civic?.settlers||0))/3)
export const countJob=(d,id)=>d.jobs.filter(k=>id===k).length
export const defense=(s,d)=>12*Number(d.wall)+3*(d.guard+countJob(d,'sentry'))+d.army*2+Math.min(12,s.workshop.sentinel*2)

export function workShift(t,d){
  if(!mealsNeeded(d))return
  const meals=d.pantry+countJob(d,'grower')*2
  const fed=meals>=mealsNeeded(d)
  d.pantry=Math.min(60,Math.max(0,meals-mealsNeeded(d)))
  const amenities=t.plots.filter(p=>['well','inn','garden'].includes(p.kind)).length
  d.morale=Math.min(100,Math.max(0,d.morale+(fed?2+amenities:-9)))
  // Even a striking village can grow its own food and post guards.
  if(d.morale<30||d.civic?.fever)return
  for(const [id,job] of Object.entries(jobs)){
    const k=job.output
    if(!k||d.storage[k]>=40)continue
    d.storage[k]=Math.min(40,d.storage[k]+Math.ceil(countJob(d,id)/2))
  }
}

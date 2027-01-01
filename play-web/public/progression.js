// Courier XP is the remainder in this level. Skill XP is a lifetime total.
export const xpCurve=3
export const manaGrowth={base:100,courier:3,magic:5,gear:2}
export const nextXP=s=>160+50*(s.level-1)+4*Math.max(0,s.level-8)**2
export const xpCap=9_999_999
const previous=level=>48*(level-1)**2
// Keep the opening levels familiar. Spread the extra XP across 21–99
// with a continuous increase in effort, rather than a last-level cliff.
const thresholds=Array.from({length:101},(_,level)=>previous(level)+
  Math.round((xpCap-previous(99))*(Math.max(0,level-20)/79)**5))
export const skillThreshold=level=>thresholds[level]
export function skillLevel(xp){
  let lo=1,hi=100
  while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(xp>=thresholds[mid])lo=mid
    else hi=mid
  }
  return lo
}

export function skillProgress(total){
  const xp=Math.min(total,xpCap),level=skillLevel(xp)
  const start=skillThreshold(level),next=skillThreshold(level+1)
  return {xp,level,toNext:xp===xpCap?0:next-xp,fraction:xp===xpCap?1:(xp-start)/(next-start)}
}

// Convert the fractional progress inside each earned rank before any
// equipment checks. Curve 1 also used half the courier experience scale.
export function currentSkillXP(total,version){
  const xp=Number.isSafeInteger(total)&&total>0?total:0
  if(version>=xpCurve)return Math.min(xp,xpCap)
  const prior=version===2?xp:xp*2
  if(prior>=previous(99))return xpCap
  const level=1+Math.floor(Math.sqrt(prior/48))
  const span=thresholds[level+1]-thresholds[level]
  return thresholds[level]+Math.floor((prior-previous(level))*span/(previous(level+1)-previous(level)))
}
export function migrateProgression(s){
  if(s.xpCurve>=xpCurve)return
  if(s.xpCurve!==2)s.xp=Math.max(0,Math.min(nextXP(s)-1,s.xp*2))
  for(const book of [s.skill,s.mastery,s.professions]){
    for(const key of Object.keys(book))book[key]=currentSkillXP(book[key],s.xpCurve)
  }
  for(const key of ['xp','cooking'])s.fishing[key]=currentSkillXP(s.fishing[key],s.xpCurve)
  s.xpCurve=xpCurve
}

// Milestones are shared by the workshop, field actions and level guide.
export const milestones=[10,25,50,75,99]
const milestoneXP=milestones.map(skillThreshold)
export function masterySteps(xp=0){
  let n=0
  while(n<milestoneXP.length&&xp>=milestoneXP[n])n++
  return n
}
export const batchSizes=[1,2,3,5,10,25]

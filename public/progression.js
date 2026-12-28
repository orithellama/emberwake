// Courier XP is the remainder in this level. Skill XP is a lifetime total.
export const xpCurve=2
export const manaGrowth={base:100,courier:3,magic:5,gear:2}
export const nextXP=s=>160+50*(s.level-1)+4*Math.max(0,s.level-8)**2
const base=48
export const skillThreshold=level=>base*(level-1)**2
export const skillLevel=xp=>Math.min(99,1+Math.floor(Math.sqrt(xp/base)))
export const xpCap=skillThreshold(99)

export function skillProgress(total){
  const xp=Math.min(total,xpCap),level=skillLevel(xp)
  const start=skillThreshold(level),next=skillThreshold(level+1)
  return {xp,level,toNext:xp===xpCap?0:next-xp,fraction:xp===xpCap?1:(xp-start)/(next-start)}
}

// The old thresholds were exactly half as large. Scale each backing
// record once, before checking equipped techniques against their ranks.
export function migrateProgression(s){
  if(s.xpCurve>=xpCurve)return
  s.xp=Math.max(0,Math.min(nextXP(s)-1,s.xp*2))
  for(const book of [s.skill,s.mastery,s.professions]){
    for(const key of Object.keys(book))book[key]=Math.min(xpCap,book[key]*2)
  }
  for(const key of ['xp','cooking'])s.fishing[key]=Math.min(xpCap,s.fishing[key]*2)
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

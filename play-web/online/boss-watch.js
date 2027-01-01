// Only compare living, damaged bosses within one uninterrupted replay.
// Report symptoms for investigation. Never modify combat or penalize a pilot.
export function observeBoss(game){
  const zone=game.zone
  if(!zone||game.fallen||game.s.hp<=0)return
  let before
  for(const e of zone.objects){
    if(!(e.boss||e.profile||e.native?.lair)||e.gone||!(e.hp>0&&e.hp<e.max))continue
    ;(before??=[]).push({e,hp:e.hp,max:e.max,x:e.x,y:e.y})
  }
  if(before)return {zone,before}
}
export function bossReset(game,sample,durationMs){
  if(!sample||game.zone!==sample.zone||game.fallen||game.s.hp<=0)return false
  for(const {e,hp,max,x,y} of sample.before){
    if(e.gone||e.hp<=0||e.max!==max)continue
    const current=game.zone.objects.includes(e)?e:e.id&&game.zone.objects.find(o=>o.id===e.id)
    if(!current||current.gone||current.max!==max||current.hp<=0)continue
    if(current.hp===max&&current.hp>hp)return true
    // Allow fast lunges and knockback. Normal fights can span a whole region.
    if(Math.hypot(current.x-x,current.y-y)>230+durationMs*.35)return true
  }
  return false
}

// Client navigation only. The host checks positions, range, bank safety
// and cooldown for every Wilderness hit, including the first one.
export function wildApproach(s,me,rival){
  if(!rival||s.zone!=='wilderness'||me.safe||rival.safe||rival.ally||me.id===rival.id)return
  const dx=rival.x-me.x,dy=rival.y-me.y,d=Math.hypot(dx,dy)
  if(d<=s.wildReach)return
  const step=1-(s.wildReach-8)/d
  if(s.mode!=='pvp'){
    // Stop short of a chase through the sanctuary. Entering the bank
    // should always mean the player has broken off combat.
    const {x,y,radius}=s.bank
    const u=Math.max(0,Math.min(step,((x-me.x)*dx+(y-me.y)*dy)/(d*d)))
    if(Math.hypot(me.x+dx*u-x,me.y+dy*u-y)<=radius)return
  }
  return {x:me.x+dx*step,y:me.y+dy*step}
}

export function wildRules(s){
  if(s.mode==='pvp')return 'Private PvP world. You can be attacked everywhere, including at banks. No skull or crown loss. Choose Village to leave.'
  const coins=s.me.bag.coin
  return 'The mint bank ring is safe. Outside it, choose a rival and press Attack to approach and fire. Every hit, even in retaliation, gives you a skull for one hour. City guards attack marked pilots outside banks. '+
    'Defeat costs 10% of carried crowns ('+Math.floor(coins/10)+'), or 25% with a skull ('+Math.floor(coins/4)+'). Your vault is safe. Choose Village to exit anytime.'
}

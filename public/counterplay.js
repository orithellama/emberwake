import {regalia,regaliaGear} from './regalia.js'

// Only worn clothing counts. Keeping other weapons ready never stacks bonuses.
const outfits=new Map(regaliaGear.map(item=>[item.id,regalia[item.uniform]]))
export const counterTraits={
  knight:'Expose the attacker for 1.6 s.',
  mage:'Restore 24 mana.',
  ranger:'Refresh your dodge and recover 16 stamina.',
  gunner:'Your counter deals 70% extra damage instead of 40%.',
  space:'Restore 8% health and 10 oxygen.'
}
export function counterStyle(s){
  const equipped=s.armory?.equipped
  const styles=new Set()
  for(const slot of ['helmet','armor','legs']){
    const style=outfits.get(equipped?.[slot])?.style
    if(!style)continue
    if(styles.has(style))return style
    styles.add(style)
  }
}

export const rollWindow=.24
export function perfectRoll(game,boss,wave){
  // A roll can cross several overlapping attacks. Only one earns a counter.
  if(wave.rollAt==null||wave.rollAt!==game.counterReadyAt||game.time-wave.rollAt>.35)return
  delete game.counterReadyAt
  game.specialCD=0
  game.counterUntil=game.time+3
  const s=game.s,a=s.adventure,style=counterStyle(s)
  game.counterFactor=style==='gunner'?1.7:1.4
  if(style==='knight')boss.exposed=Math.max(boss.exposed||0,game.time+1.6)
  if(style==='mage')a.mana=Math.min(game.maxMana,a.mana+24)
  if(style==='ranger'){
    game.dashCD=0
    a.stamina=Math.min(100,a.stamina+16)
  }
  if(style==='space'){
    a.oxygen=Math.min(100,a.oxygen+10)
    if(s.hp<game.max)game.heal(Math.min(game.max-s.hp,Math.ceil(game.max*.08)))
  }
  game.fx.push({x:s.x,y:s.y-6,color:'#89fff0',nova:38,ttl:.32,life:.32})
  game.pop(s,'Perfect roll!','#89fff0')
  game.sound('mine')
}

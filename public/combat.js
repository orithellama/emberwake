import {activeTool,selected,tempo,disciplines,specialMove,preparedSpell} from './disciplines.js'
import {distance,monsters} from './world.js'
import {target,spend,colors} from './adventure.js'
import {ignites} from './gear.js'
import {clearGallery} from './caverns.js'

const byDistance=origin=>(a,b)=>distance(a,origin)-distance(b,origin)
const hostile=e=>!e.gone&&monsters.includes(e.kind)
export function attackRange(s){
  return s.slot===1||s.slot===2?39:selected(s).range
}

export function attack(game,preferred,special=false,quickCast=false){
  if(game.fallen||game.victory||(special?game.specialCD:game.cd)>0)return
  const {s}=game
  const gathering=!special&&!quickCast&&(s.slot===1||s.slot===2)
  const move=special?specialMove(s):null
  const tool=quickCast?'staff':move?.tool||activeTool(s)
  const art=quickCast?preparedSpell(s):move?.art||(gathering?disciplines.sword[0]:selected(s,tool))
  if(!art)return game.emit('toast','Prepare a spell in the fighting book')
  const range=special?art.radius:art.range
  const near=game.zone.objects.filter(o=>!o.gone&&distance(o,s)<range+(!special&&o.boss?10:0)).sort(byDistance(s))
  if(gathering&&!preferred){
    const material=near.find(o=>!o.story&&(s.slot===1?['tree','log'].includes(o.kind):o.kind==='ore'))
    if(material){game.gather(material);game.cd=Math.max(.31,game.cd);return}
  }
  const {cavern}=game.zone
  const foes=near.filter(o=>hostile(o)&&(!cavern||clearGallery(cavern,s.x,s.y,o.x,o.y)))
  const enemy=special?foes[0]:foes.includes(preferred)?preferred:target(game,foes)
  if((special||quickCast)&&!enemy)return game.emit('toast','No foes in range')
  const {delay,speed}=tempo(s,art)
  if(enemy&&!spend(game,tool,special,art))return
  game.cd=special?Math.max(game.cd,.4):delay
  const grip=gathering?(s.slot===1?'axe':'pick'):tool
  game.gesture(grip,enemy,special?.4:delay*.92,special)
  game.swing.weapon=gathering?grip:art.id
  const element=tool==='staff'?(art.element==='cycle'?game.castElement||'frost':art.element):''
  game.swing.element=element
  if(tool==='staff')game.swing.art=art
  const color=colors[element]||({bow:'#90f8ff',sword:'#ffe078',gun:'#ffb34e',staff:'#83f8ff'})[tool]
  const burn=!gathering&&(art.burn||ignites(s,tool))
  // Keep a cast's sound with its projectile. The player can change their
  // weapon or prepared spell while the previous shot is still travelling.
  const cue={combat:gathering?grip:art.school||art.id,rank:art.rank||1,
    wand:tool==='staff'&&s.armory?.equipped?.wand!=null,special}
  const cast={tool,art,element,cue,color:burn&&!art.school?'#ff773d':color,speed,special,burn,heal:special?art.specialHeal:art.heal}
  const damage=game.damageFor(tool,art,gathering)
  game.sound(cue)
  if(special){
    game.specialCD=s.upgrades.core>=3?2.5:5
    game.fx.push({x:s.x,y:s.y-8,nova:range,color,life:.5,ttl:.5})
    for(const foe of foes.slice(0,art.limit))launch(game,cast,s,foe,Math.round(damage*art.mult))
  }else if(enemy){
    launch(game,cast,s,enemy,damage)
    if(art.chain){
      const extra=foes.filter(e=>e!==enemy&&distance(e,enemy)<(art.chainRadius??55)).sort(byDistance(enemy)).slice(0,art.chain)
      if(tool==='gun')for(const e of extra)launch(game,cast,s,e,Math.ceil(damage/2))
      else cast.chain=extra
    }
  }else{
    const [dx,dy]=game.face
    const reach=speed?range:range*.72
    launch(game,cast,s,{x:s.x+dx*reach,y:s.y+dy*reach},0)
  }
}

function launch(game,cast,from,to,damage){
  if(!cast.speed){
    game.strike(to.x,to.y)
    Object.assign(game.fx.at(-1),{blade:cast.art.id,color:cast.color,special:cast.special})
    if(damage)impact(game,cast,to,damage)
    return
  }
  // The target may move during flight. The original cast, rather than the
  // hotbar at impact, determines mastery, cost, damage and element.
  const length=distance(from,to)||1
  const ttl=length/cast.speed+1
  game.fx.push({shot:cast,to,damage,x:from.x,y:from.y,ox:from.x,oy:from.y,bounce:from!==game.s,
    dx:(to.x-from.x)/length,dy:(to.y-from.y)/length,life:ttl,ttl})
}
function impact(game,cast,e,damage){
  if(e.gone)return
  const {art,special,tool,element,color}=cast
  if(e.boss&&!game.p.dungeon)return game.hit(e,damage,tool,element)
  // A volley striking several targets at once needs one impact. Spaced
  // chain bounces still make their own sound, on the side they land.
  if(cast.cue&&game.time>=(cast.nextImpact??0)){
    cast.nextImpact=game.time+.06
    game.sound({...cast.cue,hit:true,side:Math.sign(e.x-game.s.x)})
  }
  const stun=special?art.specialStun:art.stun
  if(stun)e.stunned=Math.max(e.stunned||0,stun)
  if(art.chill&&!special)e.chilledUntil=Math.max(e.chilledUntil||0,game.time+art.chill)
  const restored=cast.heal?Math.min(cast.heal,game.max-game.s.hp):0
  if(cast.heal){
    if(restored>0)game.heal(restored)
    cast.heal=0
  }
  if(cast.speed){
    const ttl=art.school?(special?.52:.38):(special?.31:.18)
    game.fx.push({x:e.x,y:e.y-9,color,element,art,weapon:art.id,special,restored,nova:special?22:tool==='staff'?14:7,life:ttl,ttl})
  }
  game.hit(e,damage,tool,element,cast.burn)
  if(cast.chain){
    const chain=cast.chain
    cast.chain=null
    // Allow ten pixels of drift while the initial shot is in flight.
    for(const next of chain)if(!next.gone&&game.zone.objects.includes(next)&&distance(e,next)<(art.chainRadius??55)+10){
      launch(game,cast,e,next,Math.ceil(damage/2))
    }
  }
}

// Repeated hits refresh a single burn without delaying its next tick.
// Periodic damage never spends ammo, trains mastery or triggers a new burn.
export function advanceBurns(game,dt){
  for(const e of game.zone.objects){
    if(!e.burn||e.gone)continue
    const burn=e.burn
    burn.next-=Math.min(dt,burn.remaining)
    burn.remaining-=dt
    while(burn.next<=1e-8&&!e.gone){
      burn.next++
      e.hp-=5
      game.pop(e,'−5','#ff9252')
      if(e.hp<=0)game.defeat(e)
    }
    if(e.gone||burn.remaining<=1e-8)delete e.burn
    if(game.victory)break
  }
}

export function advanceShots(game,dt){
  // Defer newly spawned chain bolts until the next simulation step.
  const fx=game.fx
  for(let i=fx.length-1;i>=0;i--){
    const f=fx[i]
    if(!f.shot||f.life<=0)continue
    const {to,damage,shot}=f
    if(to.gone||damage&&!game.zone.objects.includes(to)){
      f.life=0
      continue
    }
    const length=distance(f,to),step=dt*shot.speed
    // A moving foe can slip behind a pillar after launch. Test only the
    // segment travelled this frame, including the final step and chain arcs.
    const cavern=game.zone?.cavern
    const ratio=length<=step?1:step/length
    const x=f.x+(to.x-f.x)*ratio,y=f.y+(to.y-f.y)*ratio
    if(cavern&&!clearGallery(cavern,f.x,f.y,x,y)){
      f.life=0
      continue
    }
    if(length<=step){
      f.life=0
      if(damage)impact(game,shot,to,damage)
      if(game.victory)return
    }else{
      f.dx=(to.x-f.x)/length
      f.dy=(to.y-f.y)/length
      f.x=x
      f.y=y
    }
  }
}

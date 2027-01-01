import {rollStrike,wound,tickWound} from './bloodsteel.js'
import {mythicFor} from './mythics.js'
import {applyDamage} from './delves.js'
import {activeTool,selected,tempo,disciplines,specialMove,preparedSpell,unlocked} from './disciplines.js'
import {distance,monsters} from './world.js'
import {target,spend,colors,engage} from './adventure.js'
import {drawnStyle,ignites,wieldingWand} from './gear.js'
import {clearGallery} from './caverns.js'

const byDistance=origin=>(a,b)=>distance(a,origin)-distance(b,origin)
const hostile=e=>!e.gone&&monsters.includes(e.kind)
export function attackRange(s){
  if(s.slot===1||s.slot===2)return 39
  const art=selected(s)
  return art.range*(mythicFor(s,activeTool(s))?.id===7207?2:1)
}

export function attack(game,preferred,special=false,quickCast=false){
  if(game.fallen||game.victory||(special?game.specialCD:game.cd)>0)return
  const {s}=game
  const gathering=!special&&!quickCast&&(s.slot===1||s.slot===2)
  const move=special?specialMove(s):null
  const tool=quickCast?'staff':move?.tool||activeTool(s)
  const art=quickCast?(quickCast===true?preparedSpell(s):unlocked(s,'staff',quickCast)):
    move?.art||(gathering?disciplines.sword[0]:selected(s,tool))
  if(!art)return game.emit('toast','Prepare a spell in the fighting book')
  const weapon=drawnStyle(s)===tool&&mythicFor(s,tool)
  const relic=weapon?weapon.id-7204:-1
  const range=special?art.radius:art.range*(relic===3?2:1)
  const near=game.zone.objects.filter(o=>!o.gone&&distance(o,s)<range+(!special&&o.boss?10:0)).sort(byDistance(s))
  if(gathering&&!preferred){
    const material=near.find(o=>!o.story&&(s.slot===1?['tree','log'].includes(o.kind):o.kind==='ore'))
    if(material){game.gather(material);game.cd=Math.max(.31,game.cd);return}
  }
  const {cavern}=game.zone
  const foes=near.filter(o=>hostile(o)&&(!cavern||clearGallery(cavern,s.x,s.y,o.x,o.y)))
  // Only an open-PvP server can provide a pilot target. Keep gathering
  // tools dedicated to resources even when another pilot is nearby.
  const pilot=!gathering&&game.openCombat?.target(range,special)
  const enemy=pilot||(special?foes[0]:foes.includes(preferred)?preferred:target(game,foes))
  if((special||quickCast)&&!enemy)return game.emit('toast','No foes in range')
  const {delay,speed}=tempo(s,art)
  if(enemy){
    const cost=special?24:art.cost
    if(relic===7&&s.adventure.mana<cost&&s.hp>cost){
      // Borrow only for this cast. Do not lose the mana already in the bar.
      s.hp-=cost;s.adventure.mana+=cost
      game.pop(s,'−'+cost+' HP','#ff698b')
    }
    if(!spend(game,tool,special,art))return
    // Start combat on release, even if the target dodges the projectile.
    engage(game)
  }
  game.cd=special?Math.max(game.cd,.4):delay
  const grip=gathering?(s.slot===1?'axe':'pick'):tool
  game.gesture(grip,enemy,special?.4:delay*.92,special)
  game.swing.weapon=gathering?grip:art.id
  const element=tool==='staff'?(art.element==='cycle'?game.castElement||'frost':art.element):''
  game.swing.element=element
  if(tool==='staff')game.swing.art=art
  const color=weapon?.color||colors[element]||({bow:'#90f8ff',sword:'#ffe078',gun:'#ffb34e',staff:'#83f8ff'})[tool]
  const burn=relic===4?'infernal':!gathering&&(ignites(s,tool)||art.burn||special&&(relic===3||relic===6))
  // Keep a cast's sound with its projectile. The player can change their
  // weapon or prepared spell while the previous shot is still travelling.
  const cue={combat:gathering?grip:art.school||art.id,rank:art.rank||1,
    wand:tool==='staff'&&wieldingWand(s),special}
  const cast={relic,tool,art,element,cue,color:burn&&!art.school?'#ff773d':color,speed,special,burn,heal:special?art.specialHeal:art.heal}
  cast.roll=gathering?{}:rollStrike(game,tool,enemy,special)
  if(pilot)s.adventure.stealth=false
  let damage=game.damageFor(tool,art,gathering)
  if(cast.roll.crit)damage=Math.ceil(damage*1.5)
  if(enemy&&!pilot&&!special&&(relic===11||relic===12)){
    const period=relic===11?4:7
    const beats=game.relicBeats??={}
    beats[relic]=((beats[relic]||0)+1)%period
    if(!beats[relic]){
      if(relic===11)queue(game,cast,enemy,Math.ceil(damage/2),.18)
      else damage*=3
    }
  }
  game.sound(cue)
  if(special){
    if(game.counterUntil>game.time){
      damage=Math.ceil(damage*game.counterFactor)
      game.counterUntil=0
      game.pop(s,'Counter!','#89fff0')
    }
    game.specialCD=s.upgrades.core>=3?2.5:5
    game.fx.push({x:s.x,y:s.y-8,nova:range,color,release:tool,life:.5,ttl:.5})
    if(art.relic===7){
      const blood=Math.min(30,s.hp-1)
      s.hp-=blood;damage=Math.ceil(damage*(1+blood/60))
    }
    // Affect one player per cast. No chaining, multi-hit echoes or loot.
    if(pilot)return launch(game,cast,s,pilot,Math.round(damage*art.mult))
    const targets=foes.slice(0,art.limit)
    const repeats=art.relic===1?6:[9,12].includes(art.relic)?3:targets.length
    for(let i=0;i<repeats;i++){
      const foe=targets[i%targets.length],n=Math.round(damage*art.mult)
      if(i>=targets.length)queue(game,cast,foe,n,i*.105)
      else launch(game,cast,s,foe,n)
    }
  }else if(enemy){
    launch(game,cast,s,enemy,damage)
    if(pilot)return
    const chains=Math.max(art.chain||0,[0,5,10].includes(relic)?2:0)
    if(chains){
      const extra=foes.filter(e=>e!==enemy&&distance(e,enemy)<(art.chainRadius??55)).sort(byDistance(enemy)).slice(0,chains)
      if(tool==='gun'||!speed)for(const e of extra)launch(game,cast,s,e,Math.ceil(damage/2))
      else cast.chain=extra
    }
  }else{
    const [dx,dy]=game.face
    const reach=speed?range:range*.72
    launch(game,cast,s,{x:s.x+dx*reach,y:s.y+dy*reach},0)
  }
}

// Echoes are simulation events, so pausing or leaving an area cannot land
// a delayed hit in the next fight. Each echo remembers its original weapon.
function queue(game,cast,to,damage,wait){
  game.fx.push({echo:{...cast,chain:null,heal:0},to,x:to.x,y:to.y,damage,wait,ttl:wait+1,life:wait+1})
}
function launch(game,cast,from,to,damage){
  if(!cast.speed){
    game.strike(to.x,to.y)
    const swing=game.swing
    Object.assign(game.fx.at(-1),{blade:cast.art.id,color:cast.color,special:cast.special,
      combo:swing.combo,contact:!!damage,nightfire:cast.burn,hitTime:swing.hitTime})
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
function impact(game,cast,e,damage,flight){
  if(e.gone)return
  const {art,special,tool,element,color}=cast
  if(e.kind==='pilot')return game.openCombat?.strike(e,cast.roll?.miss?0:damage,element)
  if(e.boss&&!game.p.dungeon)return game.hit(e,damage,tool,element)
  // A volley striking several targets at once needs one impact. Spaced
  // chain bounces still make their own sound, on the side they land.
  if(cast.cue&&game.time>=(cast.nextImpact??0)){
    cast.nextImpact=game.time+.06
    game.sound({...cast.cue,hit:true,side:Math.sign(e.x-game.s.x)})
  }
  if(cast.roll?.miss){
    e.alert=game.time+3.4
    game.pop(e,'Miss','#b7c3dd')
    return
  }
  if(e.elite?.name==='Ironhide'&&e.state==='windup'&&!(e.stunned>0))damage=Math.ceil(damage*.7)
  const stun=special?art.specialStun:art.stun
  if(stun)e.stunned=Math.max(e.stunned||0,stun)
  if(art.chill&&!special)e.chilledUntil=Math.max(e.chilledUntil||0,game.time+art.chill)
  const restored=cast.heal?Math.min(cast.heal,game.max-game.s.hp):0
  if(cast.heal){
    if(restored>0)game.heal(restored)
    cast.heal=0
  }
  if(cast.speed){
    const ttl=art.school?(special?.58:.45):(special?.36:.25)
    game.fx.push({x:e.x,y:e.y-9,color,element,art,weapon:art.id,special,restored,
      dx:flight.dx,dy:flight.dy,nova:special?22:tool==='staff'?14:7,life:ttl,ttl})
  }
  const {relic}=cast
  if(relic===1&&((e.facing===1&&game.s.x<e.x)||(e.facing===3&&game.s.x>e.x)))damage=Math.ceil(damage*1.35)
  if(relic===6&&(e.plating??e.profile))damage=Math.ceil(damage*1.3)
  if(relic===2||relic===8||art.relic===11)e.chilledUntil=game.time+(relic===8?2:relic===2?4:6)
  if(art.relic===10&&!e.profile&&!e.native?.lair){
    const s=game.s,x=e.x+(s.x-e.x)*.65,y=e.y+(s.y-e.y)*.65
    if(game.clearDropSpot(x,y)){e.x=x;e.y=y}
  }
  const dealt=game.hit(e,damage,tool,element,cast.burn,special)
  if(dealt&&cast.roll){
    if(cast.roll.crit)game.pop({...e,y:e.y-20},'Critical!','#ffe577')
    wound(game,e,cast.roll,dealt)
  }
  if(dealt&&relic===9)game.heal(Math.ceil(dealt*.08))
  if(dealt&&art.relic!=null){
    game.fx.push({sigil:relic,x:e.x,y:e.y-5,life:.55,ttl:.55,color:mythicFor(game.s,tool)?.color||color})
  }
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
    if(e.venom&&!e.gone)tickWound(game,e,'venom',dt)
    if(e.bleed&&!e.gone)tickWound(game,e,'bleed',dt)
    if(game.victory)break
    if(!e.burn||e.gone)continue
    const burn=e.burn
    burn.next-=Math.min(dt,burn.remaining)
    burn.remaining-=dt
    while(burn.next<=1e-8&&!e.gone){
      burn.next++
      engage(game)
      const loss=applyDamage(game,e,burn.power||5)
      if(loss)game.pop(e,'−'+loss,'#ff9252',true)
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
    if(f.echo&&f.life>0&&(f.wait-=dt)<=0){
      f.life=0
      const cave=game.zone.cavern
      if(!f.to.gone&&game.zone.objects.includes(f.to)&&(!cave||clearGallery(cave,game.s.x,game.s.y,f.to.x,f.to.y)))impact(game,f.echo,f.to,f.damage,{dx:0,dy:-1})
      if(game.victory)return
    }
    if(!f.shot||f.life<=0)continue
    const {to,damage,shot}=f
    if(to.gone||damage&&to.kind!=='pilot'&&!game.zone.objects.includes(to)){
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
      if(damage)impact(game,shot,to,damage,f)
      if(game.victory)return
    }else{
      f.dx=(to.x-f.x)/length
      f.dy=(to.y-f.y)/length
      f.x=x
      f.y=y
    }
  }
}

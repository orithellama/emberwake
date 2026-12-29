import {clearGallery} from '../public/caverns.js'

function notice(player,text){
  if(player.events.length>=50)player.events.shift()
  player.events.push({kind:'notice',text})
}

// Bound only on private PvP worlds. A request can use an ordinary attack
// input, never a victim id, player position, attack range or damage number.
export function createOpenCombat({players,frontier,people}){
  const changed=new WeakMap(),protection=new WeakMap()
  function available(p){
    const g=p.game,s=g?.s
    return s?.hp>0&&!g.fallen&&!g.victory&&!s.inOrbit&&!s.enteringOrbit&&!s.overflight&&!frontier.active(p.id)
  }
  function reachable(p,q,range){
    if(q===p||!available(q)||people.hidden(p,q))return false
    const a=p.game.s,b=q.game.s
    if(a.seed!==b.seed||a.r!==b.r||a.frontier!==b.frontier||a.i!==b.i||a.j!==b.j||a.inside!==b.inside)return false
    if(!(Math.hypot(a.x-b.x,a.y-b.y)<range))return false
    const cave=p.game.zone.cavern
    return !cave||clearGallery(cave,a.x,a.y,b.x,b.y)
  }
  return function bind(player,game,onDamage){
    player.game=game
    protection.set(game,performance.now()+Math.max(0,game.hurt||0)*1000)
    changed.set(player,onDamage)
    const targets=new WeakMap()
    game.openCombat={
      target(range,special){
        if(!available(player))return
        let best=Infinity,choice
        for(const [key,peer] of players){
          if(!reachable(player,peer,range))continue
          const {x,y}=peer.game.s,dx=x-game.s.x,dy=y-game.s.y
          const d=Math.hypot(dx,dy),aim=(dx*game.face[0]+dy*game.face[1])/(d||1)
          if(!special&&d>16&&aim<(game.walking?.22:-.03))continue
          const score=special?d:d*(1.4-.7*aim)
          if(score>=best)continue
          best=score
          choice={x,y,kind:'pilot'}
          targets.set(choice,{key,range,zone:game.zone})
        }
        return choice
      },
      strike(target,damage,element){
        const token=targets.get(target)
        if(!token||!Number.isFinite(damage)||damage<0)return
        targets.delete(target)
        const peer=players.get(token.key)
        if(!peer||game.zone!==token.zone||!available(player)||!reachable(player,peer,token.range))return
        const victim=peer.game,before=victim.s.hp
        // A ranged shot aims at the point occupied at release. A player
        // can sidestep it while it flies, and cannot be hit in a new room.
        const missed=!damage||Math.hypot(target.x-victim.s.x,target.y-victim.s.y)>16
        // An open menu pauses campaign ticks. Cap the remaining protection
        // in wall time as well, so leaving a menu open cannot prolong it.
        const now=performance.now()
        if(now>=protection.get(victim)&&victim.hurt)victim.hurt=0
        const fell=!missed&&victim.takeHit(damage,{kind:'pilot',x:game.s.x,y:game.s.y,element})
        if(victim.s.hp<before)protection.set(victim,now+1000*victim.hurt)
        const loss=before-victim.s.hp
        const result=loss>0?'−'+loss+' HP':missed?'miss':victim.s.hp>before?'second chance':'blocked'
        notice(player,fell?'You defeated '+peer.name:peer.name+' · '+result)
        notice(peer,fell?'Defeated by '+player.name:player.name+' attacked · '+result)
        onDamage()
        changed.get(peer)()
      }
    }
  }
}

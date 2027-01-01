import {W,H} from '../public/world.js'
import {areaKey,nearbyAreas,population,activateSpawns,sharedSpawn,setAbsent,observe,setWorldBoss} from '../public/living.js'
import {eventSchedule} from '../public/world-event.js'
import {huntDelay} from '../public/respawn.js'
import {harvestSeconds} from '../public/regrowth.js'

// One authority per leased world, shared by all of its campaign simulations.
// Never accept an object ID, damage claim or resource timer from the socket.
export function overworld(initial,clock=Date.now,announce=()=>{}){
  const rooms=new Map(),subscribers=new Set()
  let dirty=false,nextSweep=0,revision=0,nextExpiry=Infinity
  function room(area){
    if(!rooms.has(area))rooms.set(area,{area,timers:new Map(),foes:new Map(),last:clock(),revision:++revision})
    return rooms.get(area)
  }
  // Coalesce by tile for each socket. A pilot spending a long time in a
  // separate activity can catch up with one sparse snapshot on return.
  function changed(r){
    r.revision=++revision
    dirty=true
    for(const sub of subscribers)if(!sub.full){
      sub.keys.add(r.area)
      if(sub.keys.size>=256){sub.full=true;sub.keys.clear()}
    }
  }
  for(const [area,id,until] of initial||[]){
    if(!Number.isFinite(until)||until<=clock())continue
    // Old pursuers sometimes died one tile over. Their generated ID still
    // names the spawn tile, even if the saved timer used the player's tile.
    const home=/^(\d+:-?\d+:-?\d+:)[#@]/.exec(id)?.[1]
    const key=home&&area.endsWith(':')?area.split(':',2).join(':')+':'+home:area
    const timers=room(key).timers
    timers.set(id,Math.max(until,timers.get(id)||0))
    nextExpiry=Math.min(nextExpiry,until)
    if(key!==area)dirty=true
  }
  function expire(r,t){
    for(const [id,end] of r.timers){
      if(end>t){nextExpiry=Math.min(nextExpiry,end);continue}
      r.timers.delete(id)
      changed(r)
    }
  }
  function expireWorld(t){
    if(t<nextExpiry)return
    nextExpiry=Infinity
    for(const r of rooms.values())if(r.timers.size)expire(r,t)
  }
  function sweep(t=clock()){
    if(t<nextSweep)return
    nextSweep=t+60000
    for(const [area,r] of rooms){
      expire(r,t)
      if(t-r.last>90000){
        for(const [id,f] of r.foes)if(!(f.until>t))r.foes.delete(id)
        if(!r.timers.size&&!r.foes.size)rooms.delete(area)
      }
    }
  }
  function snapshot(){
    const data=[],t=clock()
    for(const [area,r] of rooms){
      expire(r,t)
      for(const [id,end] of r.timers)data.push([area,id,end])
    }
    dirty=false
    return data
  }
  function seat(player,active,assist){
    let game,lastSent,center,neighbors,adjacent
    const sub={full:true,keys:new Set()}
    subscribers.add(sub)
    function depletion(consume){
      if(!sub.full&&!sub.keys.size)return
      const areas={}
      for(const key of sub.full?rooms.keys():sub.keys){
        const timers=rooms.get(key)?.timers
        if(timers?.size)areas[key]=[...timers.keys()]
        else if(!sub.full)areas[key]=[]
      }
      const result={full:sub.full,areas}
      if(consume){sub.full=false;sub.keys.clear()}
      return result
    }
    const previews=new WeakMap()
    // Collision checks at a seam run before the destination is active.
    // Read the existing room without spawning a second AI or claiming it.
    function preview(g,z){
      const r=rooms.get(areaKey(g,z))
      if(r?.timers.size)expire(r,clock())
      if(previews.get(z)===r?.revision)return
      for(const [id,spawn] of population(g,z))setAbsent(g,z,spawn,!!r?.timers.has(id))
      previews.set(z,r?.revision)
    }
    function refresh(g,playing=true){
      const area=areaKey(g),r=room(area),t=clock()
      expire(r,t)
      r.last=t
      const event=eventSchedule(t)
      g.starfall=!g.s.inside&&event.active
      setWorldBoss(g,event.active?event.wave:undefined)
      previews.set(g.zone,r.revision)
      for(const [id,f] of r.foes)if(f.until<=t)r.foes.delete(id)
      for(const [id,spawn] of population(g)){
        const {o}=spawn
        const until=r.timers.get(id)
        // Restored worlds can contain older, longer resource timers. Only
        // shorten them on first sight, while the node is still intact.
        if(until!==undefined&&!spawn.mob&&!spawn.down){
          const limit=t+harvestSeconds(g.s,o)*1000
          if(until>limit){r.timers.set(id,limit);nextExpiry=Math.min(nextExpiry,limit);dirty=true}
        }
        setAbsent(g,g.zone,spawn,until!==undefined)
        if(spawn.down||!spawn.mob)continue
        refreshFoe(g,o,r,t,playing)
      }
      for(const o of g.pursuers||[])acquire(g,o.roam.origin,o,playing)
      return r
    }
    function refreshFoe(g,o,r,t,playing){
      const {id}=o,{dx=0,dy=0}=o.roam||{}
      let foe=r.foes.get(id)
      if(!foe){
        foe={x:o.x-dx,y:o.y-dy,hp:o.max,contributors:new Map()}
        if(o.worldBoss)foe.until=eventSchedule(t).until
        r.foes.set(id,foe)
      }
      // Prefer a nearby target, with hysteresis to prevent two pilots
      // stealing every other tick. Finish an attack on the same target.
      const d=Math.hypot(g.s.x-foe.x-dx,g.s.y-foe.y-dy)
      const committed=foe.action?.state==='windup'||foe.action?.state==='rush'
      if(playing&&(!foe.owner||foe.owner===player.id||t-foe.seen>450||!committed&&d+18<foe.range)){
        foe.owner=player.id;foe.seen=t;foe.range=d
      }
      observe(o,g.time,foe.owner===player.id?null:foe.action||{})
      if(foe.hp<o.hp)o.hit=.15
      o.hp=foe.hp;o.x=foe.x+dx;o.y=foe.y+dy
      o.guarded=foe.guarded||0
    }
    function acquire(g,z,o,playing=true){
      const spawn=population(g,z).get(o.id)
      if(spawn?.o!==o)return
      const t=clock(),r=room(areaKey(g,z))
      r.last=t
      if(r.timers.size)expire(r,t)
      setAbsent(g,z,spawn,r.timers.has(o.id))
      if(!spawn.down&&o.roam)refreshFoe(g,o,r,t,playing)
    }
    // Check live coordinates, since a monster may have walked out of
    // its original cell on another pilot's simulation.
    function locate(g,z){
      const r=rooms.get(areaKey(g,z))
      const spawns=population(g,z)
      if(!r?.foes.size)return
      for(const [id,f] of r.foes){
        const o=spawns.get(id)?.o
        if(o&&!o.roam&&!o.gone){o.x=f.x;o.y=f.y}
      }
    }
    function assistKill(area,id){
      if(!game||!active()||game.s.hp<=0)return
      const borrowed=areaKey(game)!==area
      const z=borrowed?[...game.pursuers||[]].find(o=>o.id===id)?.roam.origin:game.zone
      if(!z||areaKey(game,z)!==area)return
      const s=population(game,z).get(id)
      if(!s?.mob||s.down||s.o.gone)return
      const f=room(area).foes.get(id)
      const {dx=0,dy=0}=s.o.roam||{}
      if(!f||Math.hypot(f.x+dx-game.s.x,f.y+dy-game.s.y)>300)return
      s.o.x=f.x+dx;s.o.y=f.y+dy
      assist(game,s.o)
      setAbsent(game,z,s,true)
    }
    const hooks={
      shared:sharedSpawn,preview,acquire,locate,flush:after,
      visiting(g,key,x,y,reach){
        const r=rooms.get(areaKey(g,{key}))
        if(r)for(const f of r.foes.values())if(Math.hypot(x-f.x,y-f.y)<=reach)return true
        return false
      },
      enter(g){activateSpawns(g);refresh(g)},
      hit(g,o){
        const z=o.roam?.origin||g.zone
        if(population(g,z).get(o.id)?.o!==o)return
        const f=room(areaKey(g,z)).foes.get(o.id)
        if(!f||f.hp<=o.hp)return
        f.hp=Math.max(0,o.hp)
        f.contributors.set(player.id,{at:clock(),assistKill})
      },
      retire(g,o,{guard=false}={}){
        const z=o.roam?.origin||g.zone
        const spawn=population(g,z).get(o.id)
        if(spawn?.o!==o)return false
        const area=areaKey(g,z),r=room(area),t=clock()
        if(r.timers.has(o.id))return true
        const seconds=spawn.mob?huntDelay:harvestSeconds(g.s,o)
        const end=o.worldBoss?eventSchedule(t).until:t+seconds*1000
        r.timers.set(o.id,end)
        nextExpiry=Math.min(nextExpiry,end)
        changed(r)
        const foe=r.foes.get(o.id)
        if(foe){
          if(o.worldBoss)announce(player.name+' and the hunters defeated '+o.native.name+'!',player.id)
          if(!guard)for(const [id,tag] of foe.contributors)if(id!==player.id&&t-tag.at<=20000)tag.assistKill(area,o.id)
          r.foes.delete(o.id)
        }
        setAbsent(g,z,spawn,true)
        return true
      }
    }
    function before(g){
      if(game!==g)activateSpawns(g)
      game=g
      g.living=hooks
      refresh(g)
    }
    function* combatants(g){
      for(const s of population(g).values())if(s.mob&&!s.down)yield s.o
      for(const o of g.pursuers||[])if(!o.gone)yield o
    }
    function after(g){
      if(game!==g)before(g)
      const r=room(areaKey(g)),t=clock()
      const patrol=g.patrol
      for(const o of combatants(g)){
        const f=(o.roam?rooms.get(areaKey(g,o.roam.origin)):r)?.foes.get(o.id)
        if(!f)continue
        if(o.gone){hooks.retire(g,o);continue}
        // Faction fights can also take health. Only a pilot or their
        // companion hit can tag the foe for a personal reward.
        if(o.hp<f.hp)f.hp=o.hp
        if(f.owner!==player.id)continue
        f.seen=t;f.range=Math.hypot(g.s.x-o.x,g.s.y-o.y)
        f.x=o.x-(o.roam?.dx||0);f.y=o.y-(o.roam?.dy||0)
        f.guarded=o.guarded
        const warning=o.state==='windup'||o.state==='rush'
        // A rush starts after the warning. Its animation clock runs only for the leap.
        const duration=o.state==='rush'?o.duration:o.state==='windup'?o.until-o.windup:0
        f.action={facing:o.facing,pose:o.pose,state:o.state,aim:warning?o.aim:undefined,
          remaining:warning?Math.max(0,o.until-g.time):0,duration}
        if(patrol?.enemy===o)f.action.patrol=patrol.guards
      }
    }
    function foeRow(id,f){
      const row=[id,f.hp,Math.round(f.x*10)/10,Math.round(f.y*10)/10]
      if(f.owner!==player.id)row.push(f.action||{})
      if(f.guarded)row[5]=f.guarded
      return row
    }
    function neighborhood(area,t){
      if(area!==center){
        center=area
        adjacent=nearbyAreas(area)
        neighbors=nearbyAreas(area,2)
      }
      const nearby={}
      for(const key of neighbors){
        const r=rooms.get(key)
        if(!r?.foes.size)continue
        const near=adjacent.has(key),foes=[]
        let invasion
        for(const [id,f] of r.foes){
          if(f.until<=t)continue
          // Only roaming foes can be relevant two tiles from their spawn.
          if(!near&&Math.abs(f.x)<W/2&&Math.abs(f.y)<H/2)continue
          if(f.until)invasion=eventSchedule(t).wave
          foes.push(foeRow(id,f))
        }
        if(!foes.length)continue
        r.last=t
        nearby[key]={foes,invasion}
      }
      return nearby
    }
    function sync(forCorrection=false){
      if(!game||!active())return
      const area=areaKey(game),r=refresh(game,false)
      const foes=[]
      for(const [id,f] of r.foes){
        const s=population(game).get(id)
        if(!s||s.down)continue
        foes.push(foeRow(id,f))
      }
      const t=clock()
      expireWorld(t)
      const nearby=neighborhood(area,t)
      const packet={area,down:[...r.timers.keys()],foes,starfall:game.starfall}
      if(game.zone.invasion)packet.invasion=game.zone.invasion.wave
      // A late correction can be discarded by prediction. It must not
      // suppress the next ordinary update on the roster channel.
      if(forCorrection)return {...packet,nearby,depleted:depletion(false)}
      const stamp=JSON.stringify(packet),surround=JSON.stringify(nearby)
      const refreshAll=area!==sentArea||t-sentAt>=2500
      const depleted=depletion(true)
      if(!depleted&&stamp===lastSent&&surround===lastNearby&&!refreshAll)return
      if(depleted)packet.depleted=depleted
      if(refreshAll||surround!==lastNearby)packet.nearby=nearby
      if(refreshAll)sentAt=t
      lastSent=stamp;lastNearby=surround;sentArea=area
      return packet
    }
    let sentAt=0,lastNearby,sentArea
    return {before,after,sync,leave(){
      game=null
      subscribers.delete(sub)
      for(const r of rooms.values())for(const f of r.foes.values()){
        f.contributors.delete(player.id)
        if(f.owner===player.id)delete f.owner
      }
    }}
  }
  function cleared(seed,{r,i,j},wave){
    const key=[r,i,j,''].join(':')
    const area=[seed,'home',key].join(':')
    return rooms.get(area)?.timers.get(key+'#starfall-'+wave)>clock()
  }
  return {seat,snapshot,sweep,cleared,get dirty(){return dirty}}
}

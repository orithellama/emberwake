import { flightStats } from './upgrades.js'

// Fixed playfield coordinates keep hazards, movement and hit boxes identical
// on desktop and rotated phones. The canvas can show extra sky on either side.
export const vault={x:337,y:109}
export const plates=[{x:126,y:60},{x:248,y:152}]
export const walls=[
  {x:118,y:80,w:16,h:106},
  {x:240,y:34,w:16,h:97},
]
export const gate={x:302,y:35,w:6,h:151}
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const closed=(x,y,r,w)=>x>w.x-r&&x<w.x+w.w+r&&y>w.y-r&&y<w.y+w.h+r
const escortHP=7, flagshipHP=20, droneHP=3
const purse=34

export function sortie(realm,seed=1,deck=false,upgrades,bonus) {
  return startRun(realm,seed,deck,flightStats(upgrades,bonus))
}

function startRun(realm,seed,deck,systems){
  const hp=deck?5:systems.interceptHull
  const foes=deck ?
    [78,184,275].map((x,i)=>({x,y:100,type:'drone',i,hp:droneHP,max:droneHP,r:9,cd:2+i*.6})):
    [0,1,2].map(i=>{
      const max=i===2?flagshipHP:escortHP
      return {type:i===2?'captain':'escort',i,x:[239,270,331][i],y:[60,160,110][i],hp:max,max,r:i===2?22:12,cd:1.75+i*.76}
    })
  return {
    realm,seed,deck,systems,phase:deck?'deck':'flight',time:0,waiting:true,
    pilot:{x:deck?42:66,y:110,vx:0,vy:0,dir:1,cd:0,immune:0,dash:0,dashCD:0,hp,max:hp},
    foes,bolts:[],bursts:[],sounds:[],cometCount:0,nextRock:.8,lit:[false,false],
    comets:deck?[]:[{x:179,y:56,vx:-90,vy:6,r:8},{x:353,y:168,vx:-120,vy:-9,r:10}],
    prize:{coin:purse+realm*5,darkMatter:1},claimed:false,
  }
}

export function proceed(b){
  if(b.phase==='disabled'||b.phase==='defeat'){
    const deck=b.phase==='disabled'||b.deck
    Object.assign(b,startRun(b.realm,b.seed,deck,b.systems))
    return true
  }
  return false
}

// Only the treasure contact can arm a payout. Repeated frames, retries,
// quitting early and collecting an already opened chest cannot pay again.
export function collect(b,game){
  if(b.phase!=='treasure'||b.claimed)return false
  b.claimed=true
  const s=game.s
  const day=Math.floor(s.minutes/1440)
  if(s.drops?.raidDay===day)b.prize={coin:4,darkMatter:0}
  if(s.drops)s.drops.raidDay=day
  s.bag.coin=Math.min(1e9,s.bag.coin+b.prize.coin)
  s.money.darkMatter=Math.min(1e9,s.money.darkMatter+b.prize.darkMatter)
  game.sound('loot')
  game.emit('save')
  return true
}

const locked=b=>!b.lit.every(Boolean)
const blocked=(b,x,y,r=0)=>walls.some(w=>closed(x,y,r,w))||locked(b)&&closed(x,y,r,gate)

function burst(b,o,tint,count=9){
  for(let i=0;i<count;i++){
    const a=2.4*i+b.time,speed=18+i%7*10
    b.bursts.push({x:o.x,y:o.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,
      size:1+i%3,tint:i%3===0?'#fff5b4':tint,life:.17+i%8*.04})
  }
}

function hit(b){
  const p=b.pilot
  if(p.immune>0)return
  p.hp--
  p.immune=1.12
  burst(b,p,'#ff7063')
  b.sounds.push('hurt')
  if(p.hp<=0)b.phase='defeat'
}

function shoot(b,from,angle,speed,hostile){
  b.bolts.push({x:from.x,y:from.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,hostile,life:5})
}

function control(b,dt,input){
  const p=b.pilot,dx=input.x||0,dy=input.y||0
  const len=Math.max(1,Math.hypot(dx,dy))
  p.cd-=dt;p.immune-=dt;p.dash-=dt;p.dashCD-=dt
  if(input.dash&&p.dashCD<=0){
    p.dash=.16;p.dashCD=b.deck?1.45:b.systems.dash;p.immune=Math.max(.4,p.immune)
    p.dx=dx||dy?dx/len:1;p.dy=dy/len
    b.sounds.push('bow')
    burst(b,p,'#80e4ff')
  }
  if(dx||dy)p.dir=Math.abs(dx)>Math.abs(dy)?dx<0?3:1:dy<0?2:0
  const speed=b.deck?85:121,blend=b.deck?1:1-Math.exp(-dt*17)
  p.vx+=(speed*dx/len-p.vx)*blend
  p.vy+=(speed*dy/len-p.vy)*blend
  const x=p.x+(p.dash>0?p.dx*267:p.vx)*dt
  const y=p.y+(p.dash>0?p.dy*267:p.vy)*dt
  if(b.deck){
    if(!blocked(b,x,p.y,6))p.x=clamp(x,25,358)
    if(!blocked(b,p.x,y,6))p.y=clamp(y,45,172)
    for(let i=0;i<plates.length;i++){
      if(b.lit[i]||distance(p,plates[i])>19)continue
      b.lit[i]=true
      burst(b,plates[i],'#79ffde',16)
      b.sounds.push(locked(b)?'ui':'level')
    }
    if(!locked(b)&&distance(p,vault)<19){
      b.phase='treasure'
      burst(b,vault,'#ffcb64',35)
      return
    }
  }else{
    p.x=clamp(x,25,197);p.y=clamp(y,39,180)
  }
  if(p.cd>0||!input.fire)return
  let angle=0
  if(b.deck){
    const nearest=b.foes.filter(o=>o.hp>0).sort((a,c)=>distance(a,p)-distance(c,p))[0]
    angle=nearest?Math.atan2(nearest.y-p.y,nearest.x-p.x):[Math.PI/2,0,-Math.PI/2,Math.PI][p.dir]
    p.dir=Math.abs(Math.cos(angle))>.7?Math.cos(angle)<0?3:1:Math.sin(angle)<0?2:0
    p.cd=.22
  }else{
    // Narrow aim assist still requires steering to track high and low escorts.
    const target=b.foes.filter(o=>o.hp>0&&o.x>p.x)
      .sort((a,c)=>Math.abs(a.y-p.y)-Math.abs(c.y-p.y))[0]
    if(target)angle=clamp(Math.atan2(target.y-p.y,target.x-p.x),-.095,.095)
    p.cd=.14/b.systems.fireRate
  }
  shoot(b,p,angle,312,false)
  b.sounds.push('gun')
}

function enemies(b,dt){
  const t=b.time,p=b.pilot
  for(const o of b.foes){
    if(o.hp<=0)continue
    o.hit=Math.max(0,(o.hit||0)-dt)
    const big=o.type==='captain'
    if(b.deck){
      o.y=108+54*Math.sin(t*1.35+o.i*2)
      o.x=[78,184,275][o.i]+Math.cos(t*2)*8
    }else{
      o.x=[239,270,331][o.i]+Math.sin(t*1.25+o.i)*[25,22,12][o.i]
      o.y=[60,157,110][o.i]+[22,22,50][o.i]*Math.sin(t*[1.45,1.3,.91][o.i]+o.i*2.7)
    }
    if(distance(o,p)<o.r+6)hit(b)
    o.cd-=dt
    if(o.cd<=0){
      const a=Math.atan2(p.y-o.y,p.x-o.x)
      for(const offset of big?[-.23,0,.23]:[0])shoot(b,o,a+offset,b.deck?65:81+b.realm*5,true)
      o.cd=b.deck?2.45:big?1.86:2.1
      b.sounds.push('swipe')
    }
  }
}

function rocks(b,dt){
  const p=b.pilot
  if(b.time>=b.nextRock){
    const i=b.cometCount++,m=Math.abs(Math.sin(b.seed%187+i*12.23))
    b.comets.push({x:403,y:i%3===1?p.y:37+141*m,vx:-107-31*m,vy:12*Math.sin(i),r:8+i%4})
    b.nextRock+=1.34-b.realm*.08
  }
  b.comets=b.comets.filter(o=>{
    o.x+=dt*o.vx;o.y+=dt*o.vy
    if(distance(o,p)<o.r+9){
      hit(b);burst(b,o,'#ff9b40')
      return false
    }
    return o.x>-18
  })
}

function step(b,input,dt){
  b.time+=dt
  control(b,dt,input)
  if(b.phase==='treasure')return
  enemies(b,dt)
  if(!b.deck)rocks(b,dt)
  b.bolts=b.bolts.filter(o=>{
    o.x+=o.vx*dt;o.y+=o.vy*dt;o.life-=dt
    if(o.life<=0||o.y<28||o.y>190||o.x<0||o.x>384)return false
    if(b.deck&&blocked(b,o.x,o.y))return false
    if(o.hostile){
      if(distance(o,b.pilot)<(b.deck?8:11)){hit(b);return false}
    }else for(const foe of b.foes){
      if(foe.hp<=0||distance(o,foe)>foe.r+2)continue
      foe.hp--;foe.hit=.12
      if(!foe.hp){
        burst(b,foe,'#ff9453',26)
        b.sounds.push('mine')
      }else burst(b,o,'#ff967d',4)
      return false
    }
    return true
  })
  if(!b.deck&&b.phase!=='defeat'&&b.foes.every(o=>o.hp<=0)){
    b.phase='disabled'
    b.sounds.push('level')
  }
}

export function advance(b,input,seconds){
  if(!['flight','deck'].includes(b.phase))return
  if(b.waiting&&!(input.x||input.y||input.fire||input.dash))return
  b.waiting=false
  // Substeps keep a fast laser from passing clean through a drone at low FPS.
  for(let left=Math.min(.1,seconds);left>1e-8;left-=1/120){
    step(b,input,Math.min(left,1/120))
    if(!['flight','deck'].includes(b.phase))break
  }
  b.bursts=b.bursts.filter(o=>{
    o.x+=o.vx*seconds;o.y+=o.vy*seconds;o.life-=seconds
    return o.life>0
  })
}

export function flightPages(){
  const page=(id,name,category,art,description,stats,related)=>({
    id:'flight-'+id,name,category,art,description,stats,related,
    source:['board','drone','treasury'].includes(id)?'Red Pennant · Treasury deck':'Warp lanes between worlds',
  })
  return [
    page('pirate','Red Pennant pirates','Creatures',['entity','corsair',0,1],
      'Two fighters screen the pirate flagship. Track them vertically while holding fire. The flagship fires a fan of three shots. Disable all three ships for a chance to board.',
      {'Escort HP':escortHP,'Flagship HP':flagshipHP,'Pilot hull':'8 base, 14 with full plating',Cannons:'Up to 45% faster fire',Volley:'3 shots every 1.86 seconds',Threat:'Aimed fire and falling comets'},
      ['flight-escort','flight-comet','flight-board','upgrade-plating','upgrade-cannons']),
    page('escort','Pirate escort fighter','Ships',['entity','raider',0,1],
      'One fighter sweeps the upper lane while its partner patrols below. Follow their rise and fall. A gold flash at the nose warns of an incoming shot.',
      {Hull:escortHP,Formation:'2 escorts',Interval:'2.1 seconds',Speed:'81–96 px/s per shot'},
      ['flight-pirate','flight-comet']),
    page('comet','Comet stream','Places',['entity','comet',0,1],
      'Hot fragments streak across the warp lanes. Move above or below the trails, or dash through a fragment. Your guns only hit pirate craft.',
      {Damage:'1 hull',Interval:'1.10–1.34 seconds',Dash:'0.4 seconds of protection',Recovery:'1.45 s base, 1 s with full thrusters'},
      ['flight-pirate','flight-escort','upgrade-thrusters']),
    page('board','Board the Red Pennant','Quests',['icon','gun'],
      'Board after the intercept. Cross the upper relay, then the lower relay, to unlock the hold. Your sidearm aims at the nearest drone. Reach the gold chest to collect its contents.',
      {Relays:plates.length,Guards:'3 patrol drones','Drone HP':droneHP,Retry:'Resume on the same stage or land without loot'},
      ['flight-pirate','flight-drone','flight-treasury']),
    page('drone','Pirate security drone','Creatures',['entity','drone',0,1],
      'Three sentries sweep the boarding deck. Watch the red lens turn gold, then slip behind a bulkhead to stop the bolt. Hold fire as you approach the next relay.',
      {HP:droneHP,Patrol:'3 drones',Damage:'1 suit point per hit',Speed:'65 px/s per bolt',Interval:'2.45 seconds',Suit:'5 health on entry'},
      ['flight-board','flight-treasury']),
    page('treasury','Pirate treasury','Treasures',['entity','chest',0,1],
      'The gold chest is behind the energy gate on the far right of the pirate deck. The first capture each day pays in full. Later raids pay just four crowns. Landing without boarding leaves the treasure behind.',
      {Crowns:purse+'–'+(purse+15)+' by destination','Dark Matter':1},
      ['flight-board','flight-drone','currency-darkMatter']),
  ]
}

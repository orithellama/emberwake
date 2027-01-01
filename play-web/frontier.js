// Shared server simulation. Every mutation runs synchronously on the host.
// Motion is transient. Inventories, escrow, guilds, territory and raid progress
// are written together so an interrupted exchange cannot credit just one side.
import { worldStore } from './world-store.js'

const resources = [
  // Official worlds share these timers. Friends hosts keep their original
  // per-player cooldowns so existing local co-op saves remain compatible.
  {kind:'tree',x:65,y:159,item:'wood',amount:1,delay:120000},
  {kind:'ore',x:448,y:157,item:'ore',amount:1,delay:120000},
  {kind:'shroom',x:142,y:238,item:'tonic',amount:1,delay:60000},
]
const projects = [
  {kind:'well',name:'Well',x:87,y:83,cost:{wood:4,ore:1},need:2,help:'+20 health for every pilot.'},
  {kind:'market',name:'Market',x:207,y:87,cost:{wood:3,ore:1,coin:2},need:3,help:'Open a shop and sell goods while away.'},
  {kind:'forge',name:'Forge',x:324,y:83,cost:{ore:2,shard:1,coin:6},need:4,help:'Upgrade your weapon with raid shards.'},
  {kind:'inn',name:'Inn',x:426,y:87,cost:{wood:5,coin:9},need:4,help:'Each raid victory restores 20 health.'},
]
const labels = {coin:'crowns',wood:'Quay oak',ore:'Tide iron',tonic:'tonics',shard:'shards'}
const banks = {
  village:{x:249,y:186,radius:44},
  wilderness:{x:249,y:220,radius:40}
}
const guards = [{x:148,y:169},{x:350,y:169}]
const wildReach=96, skullDuration=3600000, strikeDelay=600
const guardDamage=p=>24+3*(p.courierLevel||p.level)
const inBank=a=>!!banks[a.zone]&&distance(a,banks[a.zone])<=banks[a.zone].radius
const territories = [
  {id:'spring',name:'Tidewell',x:93,y:155,radius:46,perk:'+15 HP per tonic'},
  {id:'beacon',name:'Beacon',x:250,y:119,radius:52,perk:'+2 crowns per bounty'},
  {id:'forge',name:'Redoubt',x:407,y:155,radius:46,perk:'+3 raid damage'},
]
const validQty = n => Number.isInteger(n) && n>0 && n<=999
const stallName=value=>typeof value==='string'&&/^[\p{L}\p{N} ._-]{3,24}$/u.test(value)&&!!value.trim()
const marketTax=n=>Math.floor(n/20)
const week=7*86400000
const currentWeek=t=>Math.floor((t+3*86400000)/week)
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const available = (p,bill) => Object.entries(bill).every(([k,n])=>p.bag[k]>=n)
const pay = (p,bill) => {for(const [k,n] of Object.entries(bill))p.bag[k]-=n}
const same = (a,b) => a && a===b
const fail = (status,message) => { throw Object.assign(new Error(message),{status}) }
// Starter supplies must never be transferable income for newly created identities.
const newPilot=()=>({bag:{coin:0,wood:0,ore:0,tonic:0,shard:0},hp:80,power:0,wins:0,defeats:0,level:1,exp:0,sequence:0,guild:null,ready:{}})
const halls=[{wood:6,ore:3,coin:12},{wood:12,ore:6,coin:30,shard:2},{wood:20,ore:12,coin:60,shard:5}]
const forgeBill=rank=>({ore:3+rank,shard:1+rank,coin:16+9*rank})
function wave(number){
  const foes=[['guardian',380,140,330+Math.min(number,10)*24],['slime',211,85,42],['demon',235,216,62]]
  return {number,until:0,foes:foes.map(([kind,x,y,hp],i)=>({
    id:i,kind,x,y,hp,max:hp,ready:0,warning:null,damage:{},
  }))}
}
// One continuous, host-owned expedition. Each circuit raises enemy health
// and damage up to a cap so late arrivals can still join a veteran group.
const sectors=[
  {name:'Ashfall',guards:['demon','crawler'],hint:'Break both sentries, then dodge the double blast.',radius:43,delay:1100},
  {name:'Rime Shelf',guards:['wraith','bat'],hint:'The frost ring spreads wide. Keep moving.',radius:77,delay:1400},
  {name:'Sunken Vault',guards:['crawler','slime'],hint:'Leave the green pool before it drains your life.',radius:56,delay:1000},
  {name:'Starless Spire',guards:['bat','demon','wraith'],hint:'Each hunter draws a star strike. Spread out.',radius:48,delay:1050},
]
const sector=run=>sectors[run.number%sectors.length]
const tier=run=>Math.min(12,Math.floor(run.number/4))
const shielded=run=>run.foes.some(e=>e.id!==0&&e.hp>0)
function expedition(number){
  const run=wave(number),site=sector(run),depth=tier(run)
  run.foes=[run.foes[0],...site.guards.map((kind,i)=>({...run.foes[1],damage:{},id:i+1,kind,x:i===2?325:215,y:[77,210,139][i]}))]
  for(const e of run.foes)e.hp=e.max=e.id?70+depth*9:420+number%4*40+depth*75
  return run
}
// A party owns one live three-floor instance. Only its rewards are
// persisted. If the entire crew leaves or wipes, the next run starts fresh.
const eclipseSites=[
  {name:'Glass Gate',hint:'Break the sentries. Dodge diagonally to escape the cross.',radius:45,delay:1150},
  {name:'Mirror Lake',hint:'Spread out. Each hit heals the mirror guardian.',radius:58,delay:1100},
  {name:'Black Sun',hint:'Spread out. At half health the guardian adds a fast cross blast.',radius:48,delay:1050},
]
function eclipseFloor(number,size){
  const run=expedition(number)
  const factor=1+.55*(size-1)
  for(const e of run.foes)e.hp=e.max=Math.round(factor*(e.id?100+number*30:620+number*230))
  return run
}
function approach(actor,destination,step) {
  const d=distance(actor,destination)
  if(d<.1)return false
  const factor=Math.min(1,step/d)
  actor.x+=(destination.x-actor.x)*factor
  actor.y+=(destination.y-actor.y)*factor
  return true
}

// Validate the entire snapshot before exposing inventories or escrow. An
// order with a missing owner is unsafe even if the JSON parses perfectly.
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const count=n=>Number.isSafeInteger(n)&&n>=0
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)
function validWave(run,known){
  return count(run?.number)&&Number.isFinite(run.until)&&Array.isArray(run.foes)&&run.foes.length>0&&
    run.foes.every((e,i)=>{
      if(!point(e)||e.id!==i||typeof e.kind!=='string'||!count(e.hp)||!count(e.max)||!e.max||e.hp>e.max||
        !Number.isFinite(e.ready)||!record(e.damage))return false
      const w=e.warning
      if(w!=null&&(!point(w)||!Number.isFinite(w.until)||!Number.isFinite(w.radius)||
        w.extra!=null&&(!Array.isArray(w.extra)||!w.extra.every(point))))return false
      return Object.entries(e.damage).every(([id,d])=>known(id)&&count(d?.n)&&Number.isFinite(d.at))
    })
}
const good=(exchange,item)=>typeof item==='string'&&(Object.hasOwn(labels,item)||!!exchange?.name(item))
const stock=(exchange,ledger)=>record(ledger)&&Object.entries(ledger).every(([item,n])=>good(exchange,item)&&count(n))
function validWorld(world,exchange){
  if(world?.version!==1||!count(world.next)||!world.next||!record(world.people)||
    !Array.isArray(world.plots)||world.plots.length!==projects.length||
    !world.plots.every((n,i)=>count(n)&&n<=projects[i].need)||
    !Array.isArray(world.guilds)||!Array.isArray(world.orders))return false
  // Duel standings are independent of Beacon Hill kills and campaign gear.
  if(world.duels!==undefined&&(!record(world.duels)||!Object.values(world.duels).every(row=>
    record(row)&&[row.duels,row.losses,row.draws].every(count)&&record(row.rematches)&&
    Object.values(row.rematches).every(count))))return false
  const known=id=>typeof id==='string'&&Object.hasOwn(world.people,id)
  if(world.regrow!==undefined&&(!record(world.regrow)||!Object.entries(world.regrow).every(([k,v])=>
    resources.some(o=>o.item===k)&&count(v))))return false
  const groups=new Map()
  const unique=(list,test)=>Array.isArray(list)&&new Set(list).size===list.length&&list.every(test)
  const identifier=id=>count(id)&&id>0&&id<world.next
  for(const g of world.guilds){
    if(g?.banner!==undefined&&(!count(g.banner)||g.banner>5))return false
    if(!identifier(g?.id)||groups.has(g.id)||typeof g.name!=='string'||!unique(g.members,known)||
      !g.members.includes(g.leader)||!unique(g.invites,known))return false
    if(g.hall!=null&&(!count(g.hall)||g.hall>halls.length)||g.raids!=null&&!count(g.raids)||
      g.captured!=null&&typeof g.captured!=='boolean')return false
    if(g.vault!==undefined&&!stock(exchange,g.vault)||g.expeditions!==undefined&&!count(g.expeditions)||
      g.donors!==undefined&&(!unique(g.donors,known)||g.donors.length>2)||
      g.ledger!==undefined&&(!Array.isArray(g.ledger)||g.ledger.length>8||!g.ledger.every(o=>o&&
        known(o.member)&&good(exchange,o.item)&&validQty(Math.abs(o.qty))&&count(o.at))))return false
    groups.set(g.id,g)
  }
  const group=id=>groups.has(id)
  for(const g of groups.values()){
    if(!unique(g.allies,group)||!unique(g.requests,group)||
      !g.members.every(id=>world.people[id]?.guild===g.id))return false
  }
  for(const [id,p] of Object.entries(world.people)){
    if(p?.shop!==undefined&&!stallName(p.shop))return false
    if(!stock(exchange,p?.bag)||!Object.keys(labels).every(k=>count(p.bag[k]))||
      ![p.hp,p.power,p.level,p.wins,p.defeats,p.exp,p.sequence].every(count)||p.level<1||p.level>12||p.power>5||
      !record(p.ready)||!Object.values(p.ready).every(Number.isFinite)||
      p.guild!=null&&!groups.get(p.guild)?.members.includes(id))return false
    if(p.payouts!=null&&![p.payouts.boss,p.payouts.minion,p.payouts.until].every(count))return false
    if(p.eclipseClears!=null&&!count(p.eclipseClears)||p.eclipseBlade!=null&&p.eclipseBlade!==true)return false
    if(p.expeditions!=null&&(!count(p.expeditions)||!count(p.deepest)))return false
    for(const field of ['skullUntil','strikeReady','guardReady','courierLevel','storyXP','cup','titles','bountyReady','bounties'])
      if(p[field]!==undefined&&!count(p[field]))return false
    if(p.vault!==undefined&&(!record(p.vault)||!Object.keys(labels).every(k=>count(p.vault[k]))))return false
  }
  if(world.owners!=null&&(!record(world.owners)||!Object.values(world.owners).every(id=>id==null||group(id))))return false
  if(world.owner!=null&&!group(world.owner))return false
  if(world.week!==undefined&&!count(world.week))return false
  if(world.sales!==undefined&&(!Array.isArray(world.sales)||world.sales.length>160||
    !world.sales.every(s=>s&&good(exchange,s.item)&&s.item!=='coin'&&validQty(s.qty)&&validQty(s.price)&&count(s.at))))return false
  const orders=new Set()
  for(const o of world.orders){
    if(!identifier(o?.id)||group(o.id)||orders.has(o.id)||!known(o.owner)||o.buyer!==null&&!known(o.buyer)||
      !good(exchange,o.item)||!good(exchange,o.want)||o.item===o.want||
      !validQty(o.qty)||!validQty(o.price)||!Number.isFinite(o.until))return false
    if(o.auction!==undefined&&(o.auction!==true||o.buyer!==null||o.want!=='coin'||
      o.bidder!=null&&(!known(o.bidder)||o.bidder===o.owner)))return false
    if(o.bidder!=null&&!o.auction)return false
    orders.add(o.id)
  }
  return validWave(world.raid,known)&&(world.expedition===undefined||validWave(world.expedition,known))
}

export function createFrontier({mode='official',dir,seed,now=Date.now,records,hidden,initialState,onSave,tickMs=0,exchange,roll=Math.random,online,announce=()=>{},notice=()=>{}}) {
  const store=worldStore(dir,seed,'frontier',s=>validWorld(s,exchange),1)
  const live=new Map()
  if(initialState!=null&&!validWorld(initialState,exchange))throw Error('Invalid Frontier checkpoint.')
  const world=initialState??store.value??{version:1,next:1,people:{},plots:[0,0,0,0],guilds:[],orders:[],owners:{},raid:wave(0)}
  // Keep the original single-beacon claim when the host upgrades.
  world.owners??={beacon:world.owner}
  delete world.owner
  world.expedition??=expedition(0)
  world.sales??=[]
  world.week??=currentWeek(now())
  if(exchange)world.regrow??={}
  const goodsName=key=>labels[key]||exchange?.name(key)
  // Adventure goods are sparse. Do not allocate a zero for every design.
  function adjust(ledger,item,delta){
    const next=(ledger[item]??0)+delta
    if(!next&&!Object.hasOwn(labels,item))delete ledger[item]
    else ledger[item]=next
  }
  // Rank on a clear, then filter for the requesting pilot at snapshot time.
  let standings
  function leaderboard(id){
    standings??=Object.keys(world.people).filter(key=>pilot(key).expeditions)
      .sort((a,b)=>pilot(b).expeditions-pilot(a).expeditions||pilot(b).deepest-pilot(a).deepest)
    const top=[]
    for(const key of standings){
      if(seen(id,key))top.push({name:name(key),clears:pilot(key).expeditions,best:pilot(key).deepest})
      if(top.length===5)break
    }
    return top
  }
  const claims=new Map()
  let dirty=false, halted=false, last=now(), lastSave=last
  const seen = (a,b) => records.has(b) && (a===b || !hidden(records.get(a),records.get(b)))
  const name = id => records.get(id)?.name || 'Pilot'
  const pilot = id => world.people[id]
  const guild = id => world.guilds.find(g=>g.id===id)
  const allies = (a,b) => same(a,b) || !!guild(a)?.allies.includes(b)
  const holds = (p,id) => allies(p.guild,world.owners[id])
  const ready = index => world.plots[index] >= projects[index].need
  const maximum = p => 80 + (ready(0)?20:0) + (p.level-1)*5 + (guild(p.guild)?.donors?.length===2?10:0)
  const attack = (p,arena=false) => 12 + p.power*4 + p.level-1+(arena?0:(p.eclipseBlade?8:0)+(holds(p,'forge')?3:0)+2*(guild(p.guild)?.hall||0)+(guild(p.guild)?.expeditions>=4?2:0))
  const tonic = p => 40+(holds(p,'spring')?15:0)
  const active = id => (live.get(id)?.last ?? -Infinity)>now()-4000
  const present=id=>online?online(id):active(id)
  const wanted=(p,t)=>p.skullUntil>t&&!(p.bountyReady>t)
  const leaders=()=>Object.keys(world.people).filter(id=>pilot(id).cup)
    .sort((a,b)=>pilot(b).cup-pilot(a).cup||a.localeCompare(b))
  function season(t){
    if(currentWeek(t)<=world.week)return
    const [winner]=leaders()
    if(winner){
      const p=pilot(winner)
      p.bag.coin+=25
      p.titles=(p.titles||0)+1
      announce(name(winner)+' won the weekly raid cup · 25 crowns',winner)
    }
    for(const p of Object.values(world.people))delete p.cup
    world.week=currentWeek(t)
    dirty=true
  }
  function save() {
    if(!dirty)return
    if(dir)try {
      store.save(world)
    } catch {
      halted=true
      fail(503,'Lantern Quay is paused. The host could not save progress.')
    }
    onSave?.(world)
    dirty=false
    lastSave=now()
  }
  function report(id,message,kind) {
    const a=live.get(id)
    if(a){a.notice=message;a.serial++}
    else notice(id,message,kind)
  }
  function travel(a,zone) {
    if(zone!=='eclipse')delete a.run
    delete a.lastAttacker
    const hunt=zone==='raid'||zone==='expedition'||zone==='eclipse'
    const x=hunt?64:249,y=hunt?145:zone==='arena'?238:banks[zone].y
    Object.assign(a,{zone,x,y,dest:null,walking:false,firing:false,target:null,slash:null,pvpAt:0})
    if(zone==='village')pilot(a.id).hp=maximum(pilot(a.id))
    dirty=true
  }
  function damage(a,n,attacker=null) {
    const p=pilot(a.id)
    p.hp=Math.max(0,p.hp-n)
    dirty=true
    a.hit=now()
    if(p.hp>0)return
    p.defeats++
    // Only the explicitly opted-in Wilderness risks carried Quay currency.
    // The bank, equipment and campaign inventory never enter the calculation.
    const lost=a.zone==='wilderness'&&mode!=='pvp'?Math.floor(p.bag.coin/(p.skullUntil>now()?4:10)):0
    if(lost)p.bag.coin-=lost
    if(attacker) {
      // Prevent two pilots farming the public duel board by taking turns
      // respawning. The victim cooldown survives disconnects and restarts.
      const counts=!onSave||!(p.nextRankedDuel>now())
      if(counts){
        pilot(attacker.id).wins++
        if(onSave)p.nextRankedDuel=now()+120000
      }
      report(attacker.id,counts?'Territory duel won':'Duel won · Recent defeat, unranked')
    }
    travel(a,'village')
    p.recover=now()+4500
    report(a.id,lost?'Back at the bank · Lost '+lost+' carried crowns. Your vault is safe.':'Back at the bank · Rest for a moment. You kept your supplies.')
  }
  // Wilderness attacks require a named target. Never redirect a shot to
  // someone else when the target leaves, takes shelter or becomes an ally.
  function wilderness(a,t){
    const p=pilot(a.id),target=live.get(a.target)
    if(mode==='pvp'){
      if(!a.firing||a.input<t-750||p.strikeReady>t||a.cool>t||!target||target===a||
        target.zone!==a.zone||target.run!==a.run||!seen(a.id,target.id)||allies(p.guild,pilot(target.id).guild)||
        pilot(target.id).recover>t||p.recover>t||distance(a,target)>wildReach)return
      p.strikeReady=a.cool=t+strikeDelay
      a.slash={x:target.x,y:target.y,at:t}
      damage(target,Math.ceil(attack(p,true)*.75))
      return
    }
    if(inBank(a))delete a.lastAttacker
    if(!a.firing)return
    if(a.input<t-750||!target||target===a||target.zone!=='wilderness'||!seen(a.id,target.id)||
       allies(p.guild,pilot(target.id).guild)||inBank(a)||inBank(target)){
      a.firing=false
      a.target=null
      return
    }
    if(p.strikeReady>t||a.cool>t||distance(a,target)>wildReach)return
    const fresh=!(p.skullUntil>t)
    p.skullUntil=t+skullDuration
    p.strikeReady=a.cool=t+strikeDelay
    a.slash={x:target.x,y:target.y,at:t}
    if(fresh){
      delete p.guardReady
      report(a.id,'Skulled for 1 hour · City guards will attack outside the bank.')
    }
    // A posted bounty is paid once per hour, even if the same outlaw
    // immediately returns to the Wilderness and renews their skull.
    const outlaw=pilot(target.id)
    const posted=wanted(outlaw,t)&&(!a.user.party||a.user.party!==target.user.party)
    // For the victim's target picker only. A hit never starts a counterattack.
    target.lastAttacker={id:a.id,at:t}
    damage(target,Math.ceil(attack(p,true)*.75))
    if(target.zone==='village'&&posted){
      outlaw.bountyReady=t+skullDuration
      p.bounties=(p.bounties||0)+1
      p.bag.coin+=12
      report(a.id,'Bounty claimed · 12 crowns')
    }else if(target.zone==='village')report(a.id,name(target.id)+' returned to the bank.')
    if(fresh||target.zone==='village')save()
  }
  function watch(a,t){
    const p=pilot(a.id)
    if(!(p.skullUntil>t)||inBank(a)||p.guardReady>t)return
    if(!p.guardReady){
      p.guardReady=t+1400
      dirty=true
      report(a.id,'Guard warning · Get inside the bank ring!')
      return
    }
    const guard=guards[a.x<249?0:1]
    a.guardShot={x:a.x,y:a.y,at:t,from:guard}
    p.guardReady=t+1600
    const hit=guardDamage(p)
    report(a.id,'City guard · −'+hit+' HP · Take cover at the bank!')
    damage(a,hit)
  }
  function loot(e,t,run) {
    const boss=e.id===0,deep=run===world.expedition,eclipse=!!run.stamps
    const eligible=Object.keys(e.damage).filter(id=>e.damage[id].at>=t-30000&&(!eclipse||live.get(id)?.run===run))
    if(boss){
      const crews=new Map()
      for(const id of eligible){
        const g=guild(pilot(id).guild)
        if(g)crews.set(g,(crews.get(g)||0)+1)
      }
      for(const [g,size] of crews)if(size>=2){
        g.raids=(g.raids||0)+1
        if(deep)g.expeditions=(g.expeditions||0)+1
        if(g.raids===1)for(const member of g.members)report(member,'Guild achievement · Shoulder to shoulder')
      }
    }
    const top=Math.max(...eligible.map(id=>e.damage[id].n))
    for(const id of eligible) {
      const p=pilot(id)
      if(!p.payouts||p.payouts.until<=t)p.payouts={boss:3,minion:6,until:t+600000}
      const key=boss?'boss':'minion'
      const paid=p.payouts[key]>0
      if(paid)p.payouts[key]--
      if(boss&&paid)p.cup=(p.cup||0)+(eclipse?3:deep?2:1)
      if(deep&&boss){
        p.expeditions=(p.expeditions||0)+1
        p.deepest=run.number+1
        standings=null
      }
      let prize=''
      if(eclipse&&boss){
        const mask=(run.stamps.get(id)||0)|(1<<run.number)
        run.stamps.set(id,mask)
        if(mask===7){
          p.eclipseClears=(p.eclipseClears||0)+1
          prize=p.eclipseClears===1?' · Sunbreaker title & corona':' · Eclipse clear '+p.eclipseClears
          if(!p.eclipseBlade&&(p.eclipseClears>=10||roll()<.125)){
            p.eclipseBlade=true
            prize+=' · Nightglass Edge equipped (+8 raid damage)'
            announce(name(id)+' recovered Nightglass Edge from Eclipse!',id)
          }
        }else if(run.number===2)prize=' · Hit all three guardians for the relic roll'
      }
      const reward=paid?(boss?(deep?22:14):2)+(holds(p,'beacon')?2:0):0
      const shards=boss&&paid?(e.damage[id].n===top?2:1):0
      p.bag.coin+=reward
      p.bag.shard+=shards
      p.exp+=boss?(deep?60:36):8
      if(p.exp>=p.level*32&&p.level<12){p.exp-=p.level*32;p.level++}
      if(ready(3))p.hp=Math.min(maximum(p),p.hp+20)
      report(id,(boss?'Guardian down':'Foe down')+(paid?' · +'+reward+' crowns'+(shards?' · +'+shards+' shards':''):' · XP only. Bounties return soon.')+prize)
    }
    e.damage={}
    if(run.foes.every(o=>!o.hp))run.until=t+(eclipse?6500:deep?12000:18000)
    dirty=true
    save()
  }
  function fight(a,target,t) {
    const p=pilot(a.id)
    a.cool=t+450
    a.slash={x:target.x,y:target.y,at:t}
    if(a.zone==='arena') {
      damage(target,Math.ceil(attack(p,true)*.75),a)
      target.pvpAt=a.pvpAt=t
    } else {
      target.hp=Math.max(0,target.hp-attack(p))
      target.damage[a.id]={n:(target.damage[a.id]?.n||0)+attack(p),at:t}
      target.hit=t
      dirty=true
      if(!target.hp)loot(target,t,a.run??world[a.zone])
    }
  }
  function hunt(zone,actors,t,dt,run=world[zone]) {
    const eclipse=zone==='eclipse',deep=eclipse||zone==='expedition'
    const site=eclipse?eclipseSites[run.number]:deep&&sector(run)
    for(const enemy of run.foes) {
      if(!enemy.hp)continue
      const hunters=actors.filter(a=>a.zone===zone&&(!eclipse||a.run===run))
      if(!hunters.length){enemy.warning=null;continue}
      const boss=enemy.id===0,warden=deep&&boss
      if(warden&&shielded(run))continue
      const target=hunters.sort((a,b)=>distance(enemy,a)-distance(enemy,b))[0]
      const d=distance(enemy,target)
      if(enemy.warning) {
        const w=enemy.warning
        if(t>=w.until) {
          for(const a of hunters)if([w,...(w.extra||[])].some(point=>distance(a,point)<=w.radius)){
            const amount=(boss?24:9)+(eclipse?6+run.number*4:deep?tier(run)+3:0)
            damage(a,amount)
            if(warden&&(site===sectors[2]||site===eclipseSites[1]))enemy.hp=Math.min(enemy.max,enemy.hp+Math.ceil(amount/2))
          }
          enemy.warning=null;enemy.ready=t+(boss?1700:1150)
        }
      } else if(d>(boss?73:30)) {
        approach(enemy,target,Math.min(dt*(boss?31:40),d))
      } else if(enemy.ready<=t) {
        const enraged=warden&&eclipse&&run.number===2&&enemy.hp*2<=enemy.max
        const duration=enraged?820:warden?site.delay:boss?1250:720
        const w=enemy.warning={x:target.x,y:target.y,duration,until:t+duration,radius:warden?site.radius:boss?52:33}
        if(warden&&site===sectors[0])w.extra=[{x:target.x+(target.x<250?68:-68),y:target.y}]
        if(warden&&(site===sectors[3]||eclipse&&run.number>0))w.extra=hunters.slice(1).map(({x,y})=>({x,y}))
        if(warden&&(site===eclipseSites[0]||enraged)){
          w.extra??=[]
          for(const [dx,dy] of [[72,0],[-72,0],[0,72],[0,-72]])w.extra.push({x:w.x+dx,y:w.y+dy})
        }
      }
    }
  }
  function battle(t,dt) {
    for(const zone of ['raid','expedition']){
      const run=world[zone]
      if(run.until && run.until<=t) {
        world[zone]=(zone==='raid'?wave:expedition)(run.number+1)
        dirty=true
      }
    }
    const actors=[...live.values()]
    const instances=new Set()
    for(const a of actors)if(a.run){
      if(a.run.party&&!a.run.party.has(a.user)){
        travel(a,'village')
        report(a.id,'You left your party and returned to the Quay.')
      }else instances.add(a.run)
    }
    for(const run of instances)if(run.until&&run.until<=t){
      const team=actors.filter(a=>a.run===run)
      if(run.number===2){
        for(const a of team)travel(a,'village')
        instances.delete(run)
      }else{
        Object.assign(run,eclipseFloor(run.number+1,team.length))
        for(const a of team){
          travel(a,'eclipse')
          report(a.id,eclipseSites[run.number].hint)
        }
      }
    }
    const arena=actors.filter(a=>a.zone==='arena')
    for(const a of actors) {
      const moving=a.dest && a.input>t-3000
      a.walking=!!moving&&approach(a,a.dest,dt*102)
      if(mode==='pvp'&&a.target)continue
      if(!a.firing||a.input<t-750||a.cool>t||a.zone==='village'||a.zone==='wilderness')continue
      const run=a.run??world[a.zone]
      const ward=(a.run||a.zone==='expedition')&&shielded(run)
      const targets=a.zone!=='arena'?run.foes.filter(o=>o.hp>0&&(!ward||o.id)):
        arena.filter(b=>b.zone==='arena'&&b!==a&&seen(a.id,b.id)&&!allies(pilot(a.id).guild,pilot(b.id).guild))
      const target=targets.sort((x,y)=>distance(a,x)-distance(a,y))[0]
      if(target&&distance(a,target)<=96)fight(a,target,t)
    }
    // Resolve bank protection after all movement for this tick.
    for(const a of actors){
      if(mode==='pvp'||a.zone==='wilderness'&&mode!=='pve')wilderness(a,t)
      else if(a.zone==='village')watch(a,t)
    }
    hunt('raid',actors,t,dt)
    hunt('expedition',actors,t,dt)
    for(const run of instances)hunt('eclipse',actors,t,dt,run)
    for(const point of territories) {
      const ring=arena.filter(a=>a.zone==='arena'&&distance(a,point)<=point.radius)
      const holding=ring.map(a=>pilot(a.id).guild)
      const contender=holding.find(g=>g&&!allies(g,world.owners[point.id]))
      const claim=claims.get(point.id)
      if(!contender||holding.some(g=>!allies(g,contender)))claims.delete(point.id)
      else if(!claim||claim.guild!==contender)claims.set(point.id,{guild:contender,seconds:0})
      else if((claim.seconds+=dt)>=8) {
        world.owners[point.id]=contender
        guild(contender).captured=true
        claims.delete(point.id)
        dirty=true
        for(const a of ring)report(a.id,point.name+' captured · '+point.perk+' for your alliance')
        save()
      }
    }
  }
  function sale(order,t){
    const buying=order.item==='coin'
    world.sales.unshift({item:buying?order.want:order.item,qty:buying?order.price:order.qty,
      price:buying?order.qty:order.price,at:t})
    if(world.sales.length>160)world.sales.pop()
  }
  function settle(order,t){
    if(!order.bidder)return cancel(order)
    adjust(pilot(order.bidder).bag,order.item,order.qty)
    const proceeds=order.price-marketTax(order.price)
    pilot(order.owner).bag.coin+=proceeds
    report(order.bidder,'Auction won · +'+order.qty+' '+goodsName(order.item))
    report(order.owner,'Auction closed · +'+proceeds+' crowns after tax')
    sale(order,t)
    world.orders.splice(world.orders.indexOf(order),1)
    dirty=true
  }
  function cancel(order) {
    if(order.bidder)pilot(order.bidder).bag.coin+=order.price
    adjust(pilot(order.owner).bag,order.item,order.qty)
    world.orders.splice(world.orders.indexOf(order),1)
    dirty=true
  }
  function tick(t) {
    season(t)
    // In crowded worlds, group requests for the same simulation frame.
    if(t-last<tickMs)return
    for(const [id,a] of live)if(!active(id))live.delete(id)
    if(!live.size)claims.clear()
    if(t>last && live.size)battle(t,Math.min(.4,(t-last)/1000))
    last=t
    for(const o of [...world.orders]){
      if(o.buyer&&!seen(o.owner,o.buyer))cancel(o)
      else if(o.until<=t)settle(o,t)
    }
    if(dirty&&t-lastSave>=1200)save()
  }

  function market(id,c,t,fund) {
    const p=pilot(id)
    if(c.kind==='shop'){
      if(!stallName(c.name)||!stallName(c.name.trim()))return 'Use 3–24 letters, numbers or spaces.'
      p.shop=c.name.trim()
      return 'Shop named '+p.shop
    }
    if(c.kind==='list'||c.kind==='auction') {
      const auction=c.kind==='auction'
      const {item,qty,want,price,buyer}=c
      if(!good(exchange,item)||!good(exchange,want)||
        item===want || !validQty(qty)||!validQty(price))return 'Choose different goods and whole amounts from 1 to 999.'
      if(auction&&(buyer!==null||want!=='coin'))return 'Auctions sell supplies for crowns.'
      if(buyer!==null) {
        if(typeof buyer!=='string'||buyer===id||!present(buyer)||!seen(id,buyer))return 'Choose an online pilot.'
      } else if(!exchange&&!ready(1)||want!=='coin'&&item!=='coin')return 'Build the market before opening a shop.'
      if(world.orders.filter(o=>o.owner===id).length>=4)return 'Cancel a listing first. Four offers per pilot.'
      if((p.bag[item]??0)<qty&&!(buyer&&fund(item,qty)))return 'Not enough '+goodsName(item)+'.'
      if(!buyer) {
        if(p.bag.coin<2+(item==='coin'?qty:0))return 'Set aside 2 crowns for the listing fee.'
        p.bag.coin-=2
      }
      adjust(p.bag,item,-qty)
      world.orders.push({id:world.next++,owner:id,buyer,item,qty,want,price,
        ...(auction?{auction:true}:{}),until:t+(auction?600000:86400000)})
      if(auction)return 'Bidding open for ten minutes.'
      if(item==='coin'&&!buyer)return 'Buy order posted. Crowns reserved for one day.'
      if(buyer)report(buyer,name(id)+' sent a trade offer. Open Players → Review trade.','trade')
      return buyer?'Offer sent. Goods held until traded or returned.':'Stock listed for one day.'
    }
    const order=world.orders.find(o=>o.id===c.order)
    if(!order||!seen(id,order.owner)||(order.buyer&&id!==order.buyer&&id!==order.owner))return 'Offer unavailable.'
    if(c.kind==='cancel') {
      if(order.bidder)return 'Bids are binding until the auction ends.'
      if(order.owner!==id&&order.buyer!==id)return 'Only a participant can cancel.'
      cancel(order)
      return 'Offer closed. Goods returned to their owner.'
    }
    if(id===order.owner)return 'You own this stock.'
    if(order.until<=t)return 'Offer expired.'
    if(order.auction){
      if(c.kind!=='bid'||!validQty(c.amount)||c.amount<order.price+(order.bidder?1:0))return 'Choose a higher bid, up to 999 crowns.'
      if(order.bidder===id)return 'You already hold the highest bid.'
      if(p.bag.coin<c.amount)return 'Insufficient crowns.'
      if(order.bidder){
        pilot(order.bidder).bag.coin+=order.price
        report(order.bidder,'Outbid · '+order.price+' crowns returned')
      }
      p.bag.coin-=c.amount
      order.bidder=id
      order.price=c.amount
      return 'High bid · '+c.amount+' crowns held'
    }
    if(c.kind!=='take')return 'Choose a listing to trade.'
    if((p.bag[order.want]??0)<order.price&&!(order.buyer&&fund(order.want,order.price)))return 'Insufficient '+goodsName(order.want)+'.'
    const earned=(item,n)=>item==='coin'&&!order.buyer?n-marketTax(n):n
    const ownerNet=earned(order.want,order.price),buyerNet=earned(order.item,order.qty)
    adjust(p.bag,order.want,-order.price)
    adjust(pilot(order.owner).bag,order.want,ownerNet)
    adjust(p.bag,order.item,buyerNet)
    world.orders.splice(world.orders.indexOf(order),1)
    if(!order.buyer)sale(order,t)
    report(order.owner,'Trade filled · +'+ownerNet+' '+goodsName(order.want))
    return 'Trade complete · +'+buyerNet+' '+goodsName(order.item)
  }

  function society(id,c) {
    const p=pilot(id), g=guild(p.guild), other=guild(c.group)
    if(c.kind==='found') {
      if(g)return 'Leave your guild first.'
      if(typeof c.name!=='string'||!/^[\p{L}\p{N} ._-]{3,20}$/u.test(c.name.trim()))return 'Use 3–20 letters, numbers or spaces.'
      const value=c.name.trim()
      if(world.guilds.some(a=>a.name.toLowerCase()===value.toLowerCase()))return 'Guild name already taken.'
      const created={id:world.next++,name:value,leader:id,members:[id],invites:[],allies:[],requests:[]}
      world.guilds.push(created)
      p.guild=created.id
      return 'Guild founded · '+value
    }
    if(c.kind==='joinGuild') {
      if(g||!other?.invites.includes(id)||!seen(id,other.leader))return 'An invitation is needed.'
      if(other.members.length>=16)return 'That guild is full.'
      p.guild=other.id
      other.members.push(id)
      for(const a of world.guilds)a.invites=a.invites.filter(u=>u!==id)
      return 'Joined '+other.name
    }
    if(!g)return 'Found or join a guild in the village.'
    if(c.kind==='banner'){
      if(!g.hall)return 'Build your guild hall first.'
      if(g.leader!==id||!count(c.banner)||c.banner>5)return 'Only the leader can set the hall banner.'
      g.banner=c.banner
      return 'Hall redecorated.'
    }
    if(c.kind==='guildDeposit'||c.kind==='guildGrant'){
      const grant=c.kind==='guildGrant'
      const {item,qty}=c
      if(!good(exchange,item)||!validQty(qty))return 'Choose a supply and a whole amount from 1 to 999.'
      if(grant&&(id!==g.leader||!g.members.includes(c.to)||!seen(id,c.to)))return 'Only the leader may distribute supplies to members.'
      const vault=g.vault??={}
      const member=grant?c.to:id
      const [from,to]=grant?[vault,pilot(member).bag]:[p.bag,vault]
      if((from[item]??0)<qty||!count((to[item]??0)+qty))return 'Insufficient supplies.'
      adjust(from,item,-qty)
      adjust(to,item,qty)
      const events=g.ledger??=[]
      events.unshift({member,item,qty:grant?-qty:qty,at:Math.floor(now())})
      if(events.length>8)events.pop()
      if(!grant){
        const donors=g.donors??=[]
        if(donors.length<2&&!donors.includes(id))donors.push(id)
      }else report(member,'Guild grant · +'+qty+' '+goodsName(item))
      return (grant?'Granted to '+name(member):'Deposited in guild bank')+' · '+qty+' '+goodsName(item)
    }
    if(c.kind==='hall'){
      const cost=halls[g.hall||0]
      if(!cost)return 'The hall is complete.'
      if(!available(p,cost))return 'Gather the supplies shown in Guild hall.'
      pay(p,cost)
      g.hall=(g.hall||0)+1
      return 'Guild hall level '+g.hall+' · +'+g.hall*2+' raid damage'
    }
    if(c.kind==='leaveGuild') {
      if(g.members.length===1&&Object.values(g.vault||{}).some(n=>n>0))return 'Empty the guild bank before disbanding.'
      g.members=g.members.filter(u=>u!==id)
      p.guild=null
      p.hp=Math.min(p.hp,maximum(p))
      if(g.leader===id)g.leader=g.members[0]
      if(!g.members.length) {
        world.guilds=world.guilds.filter(v=>v!==g)
        for(const a of world.guilds)for(const k of ['allies','requests'])a[k]=a[k].filter(v=>v!==g.id)
        for(const point of territories)if(world.owners[point.id]===g.id)delete world.owners[point.id]
      }
      return 'Left '+g.name
    }
    if(g.leader!==id)return 'Only a guild leader can do that.'
    if(c.kind==='invite') {
      if(!active(c.to)||!seen(id,c.to)||pilot(c.to).guild||g.invites.includes(c.to))return 'Choose an unaffiliated pilot.'
      g.invites.push(c.to)
      report(c.to,'Guild invitation · '+g.name)
      return 'Invitation sent.'
    }
    if(!other||other===g||!seen(id,other.leader))return 'Choose another guild.'
    if(c.kind==='break') {
      for(const [a,b] of [[g,other],[other,g]])for(const key of ['requests','allies'])a[key]=a[key].filter(u=>u!==b.id)
      return 'Pact withdrawn.'
    }
    if(allies(g.id,other.id))return 'Already allied.'
    if(g.requests.includes(other.id)) {
      g.requests=g.requests.filter(k=>k!==other.id)
      g.allies.push(other.id);other.allies.push(g.id)
      return 'Allied with '+other.name
    }
    if(!other.requests.includes(g.id))other.requests.push(g.id)
    return 'Alliance proposed.'
  }
  function command(a,c,t,fund) {
    const id=a.id,p=pilot(id)
    if(c.kind==='travel') {
      if(mode==='pve'&&['arena','wilderness'].includes(c.zone))return 'PvP is disabled here.'
      if(!['village','raid','expedition','eclipse','arena','wilderness'].includes(c.zone))return 'Unknown destination.'
      if((c.zone==='arena'||c.zone==='wilderness')&&c.optIn!==true)return 'Confirm PvP before crossing.'
      if(c.zone===a.zone)return 'Already here.'
      if(c.zone!=='village'&&p.recover>t)return 'Recover in the village for a few seconds.'
      if(c.zone==='eclipse'){
        if(!p.expeditions)return 'Clear one Expedition guardian to unlock Eclipse.'
        const party=a.user.party
        const group=party&&[...live.values()].find(b=>b.run?.party===party)
        a.run=group?.run??{...eclipseFloor(0,party?.size||1),party,stamps:new Map()}
        travel(a,c.zone)
        return eclipseSites[a.run.number].hint
      }
      travel(a,c.zone)
      if(c.zone==='expedition')return sector(world.expedition).hint
      if(mode==='pvp'&&c.zone!=='arena')return 'Open PvP · Tap a rival to target them, even at banks.'
      if(c.zone==='wilderness')return 'Safe at the bank · Cross the ring for PvP · Village to exit'
      if(c.zone==='village'&&p.skullUntil>t)return 'Skulled · Stay inside the bank ring to avoid guards.'
      return c.zone==='arena'?'Territory PvP · Return to the village to leave.':c.zone==='raid'?'Fight together. Move out of red circles.':'Welcome to Lantern Quay.'
    }
    if(c.kind==='deposit'||c.kind==='withdraw'){
      if(!inBank(a))return 'Stand inside a bank ring first.'
      const {item}=c
      if(typeof item!=='string'||!Object.hasOwn(labels,item))return 'Choose a supply.'
      p.vault??=Object.fromEntries(Object.keys(labels).map(k=>[k,0]))
      const [from,to]=c.kind==='deposit'?[p.bag,p.vault]:[p.vault,p.bag]
      const qty=from[item]
      if(!qty||!count(to[item]+qty))return 'No supplies to transfer.'
      to[item]+=qty
      from[item]=0
      return (c.kind==='deposit'?'Deposited ':'Withdrew ')+qty+' '+labels[item]
    }
    if(c.kind==='aid'){
      const ally=live.get(c.to),q=ally&&pilot(ally.id)
      if(!ally||ally===a||!active(ally.id)||!a.user.party||a.user.party!==ally.user.party||
        a.zone!==ally.zone||a.run!==ally.run||distance(a,ally)>120||!seen(id,ally.id))return 'Move within 120 px of a party member.'
      if(!p.bag.tonic||q.hp>=maximum(q))return 'No tonic needed or available.'
      const hp=Math.min(tonic(p),maximum(q)-q.hp)
      p.bag.tonic--
      q.hp+=hp
      report(ally.id,name(id)+' restored '+hp+' HP.')
      return 'Restored '+hp+' HP to '+name(ally.id)+'.'
    }
    if(c.kind==='tonic') {
      if(!p.bag.tonic||p.hp>=maximum(p))return 'No tonic needed or available.'
      p.bag.tonic--
      p.hp=Math.min(maximum(p),p.hp+tonic(p))
      return 'Tonic used · Up to '+tonic(p)+' HP restored.'
    }
    if(a.zone!=='village')return 'Return to the village first.'
    if(c.kind==='gather') {
      const node=resources.find(o=>o.item===c.item)
      if(!node||distance(a,node)>48)return 'Walk closer to the resource.'
      const timers=world.regrow??p.ready
      if(timers[node.item]>t)return 'Wait a moment for more supplies.'
      timers[node.item]=Math.ceil(t+node.delay)
      p.bag[node.item]+=node.amount
      return '+'+node.amount+' '+labels[node.item]
    }
    if(c.kind==='build') {
      const i=projects.findIndex(o=>o.kind===c.project), plan=projects[i]
      if(!plan||ready(i))return 'Project unavailable.'
      if(!available(p,plan.cost))return 'Gather more building supplies.'
      pay(p,plan.cost);world.plots[i]++
      if(i===0&&ready(i))for(const m of Object.values(world.people))m.hp=maximum(m)
      return ready(i)?plan.name+' complete!':plan.name+' · Bundle donated.'
    }
    if(c.kind==='upgrade') {
      const bill=forgeBill(p.power)
      if(!ready(2)||p.power>=5||!available(p,bill))return 'Check the forge for upgrade costs. Maximum rank 5.'
      pay(p,bill);p.power++
      return 'Weapon tempered · +4 damage'
    }
    if(['list','cancel','take','auction','bid','shop'].includes(c.kind))return market(id,c,t,fund)
    if(['hall','banner','found','joinGuild','leaveGuild','invite','pact','break','guildDeposit','guildGrant'].includes(c.kind))return society(id,c)
    return 'Unknown activity.'
  }
  function incoming(id){
    const t=now()
    return world.orders.filter(o=>o.buyer===id&&o.until>t&&seen(id,o.owner))
      .map(o=>({id:o.owner,name:name(o.owner),order:o.id}))
  }
  function listings(id,target){
    return world.orders.filter(o=>(!target||o.buyer&&(o.buyer===target||o.owner===target))&&
      (!o.buyer||o.buyer===id||o.owner===id)&&seen(id,o.owner)&&(!o.buyer||seen(id,o.buyer)))
      .map(({bidder,...o})=>({...o,leading:bidder===id,hasBid:!!bidder,name:name(o.owner),
        shop:pilot(o.owner).shop,recipient:o.buyer?name(o.buyer):null}))
  }
  function board(id,t=now(),party){
    season(t)
    return {until:(world.week+1)*week-3*86400000,score:pilot(id)?.cup||0,titles:pilot(id)?.titles||0,
      standings:leaders().filter(key=>seen(id,key)).slice(0,8).map(key=>({name:name(key),score:pilot(key).cup})),
      wanted:mode!=='official'?[]:[...live.values()].filter(a=>a.id!==id&&a.zone==='wilderness'&&
        active(a.id)&&!party?.has(a.user)&&seen(id,a.id)&&wanted(pilot(a.id),t)&&!allies(pilot(id)?.guild,pilot(a.id).guild))
        .map(a=>({name:name(a.id),until:pilot(a.id).skullUntil}))}
  }
  function snapshot(id,t,trade) {
    const p=pilot(id), me=live.get(id)
    const players=[...live.values()].filter(a=>seen(id,a.id)&&a.run===me.run).map(a=>{
      const q=pilot(a.id)
      return {id:a.id,name:name(a.id),sunbreaker:!!q.eclipseClears,zone:a.zone,x:a.x,y:a.y,walking:a.walking,hit:a.hit,slash:a.slash,
        attacker:me.lastAttacker?.id===a.id&&me.lastAttacker.at>t-8000&&a.zone==='wilderness'&&
          !inBank(a)&&!inBank(me)&&!allies(q.guild,p.guild),
        hp:q.hp,max:maximum(q),guild:q.guild,ally:allies(q.guild,p.guild),wanted:wanted(q,t)&&!me.user?.party?.has(a.user),
        party:!!me.user?.party&&me.user.party===a.user?.party,
        skulled:q.skullUntil>t,safe:mode!=='pvp'&&inBank(a),atBank:inBank(a),guardShot:a.guardShot?.at>t-300?a.guardShot:null}
    })
    const guilds=world.guilds.filter(g=>seen(id,g.leader)||g.members.includes(id)).map(g=>({
      hall:g.hall||0,banner:g.banner||0,cost:halls[g.hall||0],raids:g.raids||0,captured:!!g.captured,
      ...(p.guild===g.id?{vault:g.vault||{},donors:g.donors?.length||0,expeditions:g.expeditions||0,
        ledger:(g.ledger||[]).filter(e=>seen(id,e.member)).map(e=>({...e,member:name(e.member)}))}:{}),
      id:g.id,name:g.name,leader:seen(id,g.leader)?g.leader:null,invited:g.invites.includes(id),
      members:g.members.filter(u=>seen(id,u)).map(u=>({id:u,name:name(u)})),allies:g.allies,
      seeking:g.requests.includes(p.guild),incoming:!!guild(p.guild)?.requests.includes(g.id),
    }))
    const orders=listings(id)
    const areas=territories.map(point=>{
      const claim=claims.get(point.id)
      return {...point,owner:guild(world.owners[point.id])?.name,allied:holds(p,point.id),
        claim:claim&&{seconds:claim.seconds,name:guild(claim.guild)?.name}}
    })
    const run=me.run??(me.zone==='expedition'?world.expedition:world.raid)
    const site=me.run?eclipseSites[run.number]:sector(world.expedition)
    const pvp=me.zone==='arena'||me.zone==='wilderness'
    return {id,t,mode,players,exchange:!!exchange,me:{...p,ready:world.regrow??p.ready,max:maximum(p),attack:attack(p,pvp),tonic:tonic(p),upgradeCost:forgeBill(p.power)},notice:me.notice,serial:me.serial,
      bank:banks[me.zone],watch:me.zone==='village'?{guards,damage:guardDamage(p)}:undefined,wildReach,
      zone:me.zone,resources,projects:projects.map((o,i)=>({...o,count:world.plots[i]})),guilds,orders,sales:me.zone==='village'?world.sales.slice(0,trade?160:12):[],
      territories:areas,owner:areas[1].owner,claim:areas[1].claim,
      expedition:{name:site.name,hint:site.hint,ward:shielded(me.run??world.expedition),leaders:leaderboard(id)},
      raid:{number:run.number,until:run.until,foes:run.foes.map(({damage,...o})=>o)}}
  }
  function leave(id){live.delete(id);save()}
  function handle(user,body,campaign) {
    if(halted)fail(503,'Lantern Quay paused by host.')
    const {id}=user,t=now(),remote=body.op==='exchange'
    if(remote&&(!exchange||!campaign||active(id)))fail(409,'Finish your current activity first.')
    if(body.exit===true){leave(id);return {}}
    // Cancel held fire before the next tick can resolve another shot.
    const previous=live.get(id)
    if(!remote&&previous?.zone==='wilderness'&&body.attack===false)previous.firing=false
    tick(t)
    if(!remote&&!live.has(id)) {
      if(!world.people[id]){world.people[id]=newPilot();dirty=true}
      const a={id,serial:0,last:t}
      travel(a,'village')
      live.set(id,a)
      save()
    }
    const a=remote?{id,zone:'village'}:live.get(id),p=pilot(id)
    if(!p)fail(409,'Join a world first.')
    a.user=user
    a.last=t
    if(body.move!=null) {
      const {x,y}=body.move
      if(!Number.isFinite(x)||!Number.isFinite(y))fail(400,'Invalid waypoint.')
      a.dest={x:Math.min(484,Math.max(16,x)),y:Math.min(262,Math.max(a.zone==='village'?100:48,y))}
    }else if(body.stop===true)a.dest=null
    a.firing=body.attack===true&&(mode==='pvp'||!inBank(a))
    a.target=a.firing&&typeof body.target==='string'?body.target:null
    a.input=t
    // Explicit first press can resolve in this reply. The same range,
    // cooldown and sanctuary checks apply to held fire on later ticks.
    if(!remote&&a.zone==='wilderness'&&mode!=='pve'&&body.quickStrike===true&&a.firing)wilderness(a,t)
    const c=body.command
    let exchangeDelta,notice
    // Only a validated direct order can draw the exact shortfall shown by
    // the client. No campaign mutation before all order checks have passed.
    function fund(item,qty){
      const missing=qty-(p.bag[item]??0)
      if(c.fromPack!==true||c.packQty!==missing||!campaign||!exchange?.name(item)||a.zone!=='village')return false
      const delta={item,qty:-missing}
      if(!exchange.move(campaign,delta))return false
      adjust(p.bag,item,missing)
      exchangeDelta=delta
      return true
    }
    function transfer(){
      if(!exchange||!campaign||a.zone!=='village')return 'Visit the Quay Exchange in town on an official world.'
      const {item,qty}=c
      if(!exchange.name(item)||!validQty(qty))return 'Choose a tradeable stack and a whole amount from 1 to 999.'
      const collect=c.kind==='collect'
      const delta={item,qty:collect?qty:-qty}
      if(!count((p.bag[item]??0)-delta.qty))return 'Not enough stock at the exchange.'
      if(!exchange.move(campaign,delta))return collect?'Make space in your backpack.':'You need more spare items in your backpack.'
      adjust(p.bag,item,-delta.qty)
      exchangeDelta=delta
      return (collect?'To backpack':'To exchange')+' · '+qty+' '+goodsName(item)
    }
    if(c&&Number.isSafeInteger(c.sequence)&&c.sequence===p.sequence+1) {
      p.sequence=c.sequence
      if(c.kind==='consign'||c.kind==='collect')notice=transfer()
      else if(remote)notice=['list','cancel','take','auction','bid','shop'].includes(c.kind)?market(id,c,t,fund):'Choose an exchange action.'
      else notice=command(a,c,t,fund)
      if(!remote)report(id,notice)
      dirty=true
      save()
    }
    // A live two-player trade doesn't need a world roster or price history.
    const target=typeof body.tradeTarget==='string'?body.tradeTarget:null
    const result=remote?{id,t,notice,me:{sequence:p.sequence,bag:p.bag,shop:p.shop},exchange:true,
      players:(target?[target]:[...records.keys()]).filter(key=>present(key)&&seen(id,key)).map(key=>({id:key,name:name(key)})),
      orders:listings(id,target),sales:target?[]:world.sales.slice(),pack:exchange.pack(campaign)}:snapshot(id,t,body.trade===true)
    if(exchangeDelta)result.exchangeDelta=exchangeDelta
    if(!remote&&body.trade===true&&target&&seen(id,target)&&present(target))
      result.tradeTarget={id:target,name:name(target)}
    if(!remote&&exchange&&campaign&&body.trade===true&&a.zone==='village')result.pack=exchange.pack(campaign)
    return result
  }
  function cancelBetween(a,b){
    for(const o of [...world.orders]){
      if(o.owner===a&&o.buyer===b||o.owner===b&&o.buyer===a)cancel(o)
    }
    save()
  }
  function nearby(a,b,radius){
    const first=live.get(a),second=live.get(b)
    return active(a)&&active(b)&&first.zone===second.zone&&first.run===second.run&&distance(first,second)<=radius
  }
  // Keep the character's level and verified gains attached to their server
  // record. The activity kit is balanced separately for group encounters.
  function courier(id,s,earned=0){
    const p=world.people[id]??=newPilot()
    if(p.courierLevel!==s.level||earned||s.skullUntil>(p.skullUntil||0)){
      p.courierLevel=s.level
      p.storyXP=(p.storyXP||0)+earned
      if(s.skullUntil>(p.skullUntil||0))p.skullUntil=s.skullUntil
      dirty=true
    }
    return {skullUntil:p.skullUntil,xp:p.exp+16*p.level*(p.level-1)}
  }
  function recordDuels(standings){
    world.duels=standings
    dirty=true
  }
  return {handle,leave,active,save,cancelBetween,nearby,recordDuels,courier,board,incoming}
}

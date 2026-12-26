// Private server simulation. Every mutation runs synchronously on the host.
// Motion is transient. Inventories, escrow, guilds, territory and raid progress
// are written together so an interrupted exchange cannot credit just one side.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const resources = [
  {kind:'tree',x:65,y:159,item:'wood',amount:2,delay:14000},
  {kind:'ore',x:448,y:157,item:'ore',amount:1,delay:24000},
  {kind:'shroom',x:142,y:238,item:'tonic',amount:1,delay:60000},
]
const projects = [
  {kind:'well',name:'Well',x:87,y:83,cost:{wood:4,ore:1},need:2,help:'+20 health for every pilot.'},
  {kind:'market',name:'Market',x:207,y:87,cost:{wood:3,ore:1,coin:2},need:3,help:'Open a shop and sell goods while away.'},
  {kind:'forge',name:'Forge',x:324,y:83,cost:{ore:2,shard:1,coin:6},need:4,help:'Upgrade your weapon with raid shards.'},
  {kind:'inn',name:'Inn',x:426,y:87,cost:{wood:5,coin:9},need:4,help:'Each raid victory restores 20 health.'},
]
const labels = {coin:'crowns',wood:'timber',ore:'ore',tonic:'tonics',shard:'shards'}
const territories = [
  {id:'spring',name:'Tidewell',x:93,y:155,radius:46,perk:'+15 HP per tonic'},
  {id:'beacon',name:'Beacon',x:250,y:119,radius:52,perk:'+2 crowns per bounty'},
  {id:'forge',name:'Redoubt',x:407,y:155,radius:46,perk:'+3 raid damage'},
]
const validQty = n => Number.isInteger(n) && n>0 && n<=999
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const available = (p,bill) => Object.entries(bill).every(([k,n])=>p.bag[k]>=n)
const pay = (p,bill) => {for(const [k,n] of Object.entries(bill))p.bag[k]-=n}
const same = (a,b) => a && a===b
const fail = (status,message) => { throw Object.assign(new Error(message),{status}) }
// Starter supplies must never be transferable income for newly created identities.
const newPilot=()=>({bag:{coin:0,wood:0,ore:0,tonic:0,shard:0},hp:80,power:0,wins:0,defeats:0,level:1,exp:0,sequence:0,guild:null,ready:{}})
const forgeBill=rank=>({ore:3+rank,shard:1+rank,coin:16+9*rank})
function wave(number){
  const foes=[['guardian',380,140,330+Math.min(number,10)*24],['slime',211,85,42],['demon',235,216,62]]
  return {number,until:0,foes:foes.map(([kind,x,y,hp],i)=>({
    id:i,kind,x,y,hp,max:hp,ready:0,warning:null,damage:{},
  }))}
}
function approach(actor,destination,step) {
  const d=distance(actor,destination)
  if(d<.1)return false
  const factor=Math.min(1,step/d)
  actor.x+=(destination.x-actor.x)*factor
  actor.y+=(destination.y-actor.y)*factor
  return true
}

export function createFrontier({dir,seed,now=Date.now,records,hidden}) {
  const file=dir&&join(dir,'frontier-'+seed+'.json')
  const live=new Map()
  let world={version:1,next:1,people:{},plots:[0,0,0,0],guilds:[],orders:[],owners:{},raid:wave(0)}
  if(file) {
    mkdirSync(dir,{mode:0o700,recursive:true})
    try {
      world=JSON.parse(readFileSync(file,'utf8'))
      if(world.version!==1)throw Error('Unsupported frontier save')
    } catch(err) {if(err.code!=='ENOENT')throw err}
  }
  // Keep the original single-beacon claim when the host upgrades.
  world.owners??={beacon:world.owner}
  delete world.owner
  const claims=new Map()
  let dirty=false, halted=false, last=now(), lastSave=last
  const seen = (a,b) => records.has(b) && (a===b || !hidden(records.get(a),records.get(b)))
  const name = id => records.get(id)?.name || 'Pilot'
  const pilot = id => world.people[id]
  const guild = id => world.guilds.find(g=>g.id===id)
  const allies = (a,b) => same(a,b) || !!guild(a)?.allies.includes(b)
  const holds = (p,id) => allies(p.guild,world.owners[id])
  const ready = index => world.plots[index] >= projects[index].need
  const maximum = p => 80 + (ready(0)?20:0) + (p.level-1)*5
  const attack = (p,arena=false) => 12 + p.power*4 + p.level-1+(!arena&&holds(p,'forge')?3:0)
  const tonic = p => 40+(holds(p,'spring')?15:0)
  const active = id => (live.get(id)?.last ?? -Infinity)>now()-4000
  function save() {
    if(!dirty)return
    if(file)try {
      writeFileSync(file+'.tmp',JSON.stringify(world),{mode:0o600})
      renameSync(file+'.tmp',file)
    } catch {
      halted=true
      fail(503,'The frontier is paused. The host could not save progress.')
    }
    dirty=false
    lastSave=now()
  }
  function report(id,message) {
    const a=live.get(id)
    if(a){a.notice=message;a.serial++}
  }
  function travel(a,zone) {
    const x=zone==='raid'?64:249,y=zone==='raid'?145:zone==='arena'?238:186
    Object.assign(a,{zone,x,y,dest:null,walking:false,firing:false,slash:null,pvpAt:0})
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
    if(attacker) {
      pilot(attacker.id).wins++
      report(attacker.id,'Territory duel won')
    }
    travel(a,'village')
    p.recover=now()+4500
    report(a.id,'Back at the well · Rest for a moment. You kept your supplies.')
  }
  function loot(e,t) {
    const boss=e.id===0
    const eligible=Object.keys(e.damage).filter(id=>e.damage[id].at>=t-30000)
    const top=Math.max(...eligible.map(id=>e.damage[id].n))
    for(const id of eligible) {
      const p=pilot(id)
      if(!p.payouts||p.payouts.until<=t)p.payouts={boss:3,minion:6,until:t+600000}
      const key=boss?'boss':'minion'
      const paid=p.payouts[key]>0
      if(paid)p.payouts[key]--
      const reward=paid?(boss?14:2)+(holds(p,'beacon')?2:0):0
      const shards=boss&&paid?(e.damage[id].n===top?2:1):0
      p.bag.coin+=reward
      p.bag.shard+=shards
      p.exp+=boss?36:8
      if(p.exp>=p.level*32&&p.level<12){p.exp-=p.level*32;p.level++}
      if(ready(3))p.hp=Math.min(maximum(p),p.hp+20)
      report(id,(boss?'Guardian down':'Foe down')+(paid?' · +'+reward+' crowns'+(shards?' · +'+shards+' shards':''):' · XP only. Bounties return soon.'))
    }
    e.damage={}
    if(world.raid.foes.every(o=>!o.hp))world.raid.until=t+18000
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
      if(!target.hp)loot(target,t)
    }
  }
  function battle(t,dt) {
    if(world.raid.until && world.raid.until<=t) {
      world.raid=wave(world.raid.number+1)
      dirty=true
    }
    const actors=[...live.values()]
    const arena=actors.filter(a=>a.zone==='arena')
    for(const a of actors) {
      const moving=a.dest && a.input>t-3000
      a.walking=!!moving&&approach(a,a.dest,dt*102)
      if(!a.firing||a.input<t-750||a.cool>t||a.zone==='village')continue
      const targets=a.zone==='raid'?world.raid.foes.filter(o=>o.hp>0):
        arena.filter(b=>b.zone==='arena'&&b!==a&&seen(a.id,b.id)&&!allies(pilot(a.id).guild,pilot(b.id).guild))
      const target=targets.sort((x,y)=>distance(a,x)-distance(a,y))[0]
      if(target&&distance(a,target)<=96)fight(a,target,t)
    }
    for(const enemy of world.raid.foes) {
      if(!enemy.hp)continue
      const hunters=actors.filter(a=>a.zone==='raid')
      if(!hunters.length){enemy.warning=null;continue}
      const target=hunters.sort((a,b)=>distance(enemy,a)-distance(enemy,b))[0]
      const d=distance(enemy,target), boss=enemy.id===0
      if(enemy.warning) {
        const w=enemy.warning
        if(t>=w.until) {
          for(const a of hunters)if(distance(a,w)<=w.radius)damage(a,boss?24:9)
          enemy.warning=null;enemy.ready=t+(boss?1700:1150)
        }
      } else if(d>(boss?73:30)) {
        approach(enemy,target,Math.min(dt*(boss?31:40),d))
      } else if(enemy.ready<=t) {
        enemy.warning={x:target.x,y:target.y,until:t+(boss?1250:720),radius:boss?52:33}
      }
    }
    for(const point of territories) {
      const ring=arena.filter(a=>a.zone==='arena'&&distance(a,point)<=point.radius)
      const holding=ring.map(a=>pilot(a.id).guild)
      const contender=holding.find(g=>g&&!allies(g,world.owners[point.id]))
      const claim=claims.get(point.id)
      if(!contender||holding.some(g=>!allies(g,contender)))claims.delete(point.id)
      else if(!claim||claim.guild!==contender)claims.set(point.id,{guild:contender,seconds:0})
      else if((claim.seconds+=dt)>=8) {
        world.owners[point.id]=contender
        claims.delete(point.id)
        dirty=true
        for(const a of ring)report(a.id,point.name+' captured · '+point.perk+' for your alliance')
        save()
      }
    }
  }
  function cancel(order) {
    pilot(order.owner).bag[order.item]+=order.qty
    world.orders.splice(world.orders.indexOf(order),1)
    dirty=true
  }
  function tick(t) {
    for(const [id,a] of live)if(!active(id))live.delete(id)
    if(!live.size)claims.clear()
    if(t>last && live.size)battle(t,Math.min(.4,(t-last)/1000))
    last=t
    for(const o of [...world.orders])if(o.until<=t||o.buyer&&!seen(o.owner,o.buyer))cancel(o)
    if(dirty&&t-lastSave>=1200)save()
  }

  function market(id,c,t) {
    const p=pilot(id)
    if(c.kind==='list') {
      const {item,qty,want,price,buyer}=c
      if(typeof item!=='string'||!Object.hasOwn(labels,item)||typeof want!=='string'||!Object.hasOwn(labels,want)||
        item===want || !validQty(qty)||!validQty(price))return 'Choose different goods and whole amounts from 1 to 999.'
      if(buyer!==null) {
        if(typeof buyer!=='string'||buyer===id||!active(buyer)||!seen(id,buyer))return 'Choose an online pilot.'
      } else if(!ready(1)||want!=='coin')return 'Build the market before opening a shop.'
      if(world.orders.filter(o=>o.owner===id).length>=4)return 'Cancel a listing first. Four offers per pilot.'
      if(p.bag[item]<qty)return 'Not enough '+labels[item]+'.'
      if(!buyer) {
        if(p.bag.coin<2)return 'Public listings cost 2 crowns.'
        p.bag.coin-=2
      }
      p.bag[item]-=qty
      world.orders.push({id:world.next++,owner:id,buyer,item,qty,want,price,until:t+86400000})
      if(buyer)report(buyer,name(id)+' sent a trade offer.')
      return buyer?'Offer sent. Goods held until traded or returned.':'Stock listed for one day.'
    }
    const order=world.orders.find(o=>o.id===c.order)
    if(!order||!seen(id,order.owner)||(order.buyer&&id!==order.buyer&&id!==order.owner))return 'Offer unavailable.'
    if(c.kind==='cancel') {
      if(order.owner!==id&&order.buyer!==id)return 'Only a participant can cancel.'
      cancel(order)
      return 'Offer closed. Goods returned to their owner.'
    }
    if(id===order.owner)return 'You own this stock.'
    if(p.bag[order.want]<order.price)return 'Insufficient '+labels[order.want]+'.'
    p.bag[order.want]-=order.price
    pilot(order.owner).bag[order.want]+=order.price
    p.bag[order.item]+=order.qty
    world.orders.splice(world.orders.indexOf(order),1)
    report(order.owner,'Trade filled · +'+order.price+' '+labels[order.want])
    return 'Trade complete · +'+order.qty+' '+labels[order.item]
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
    if(c.kind==='leaveGuild') {
      g.members=g.members.filter(u=>u!==id)
      p.guild=null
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
  function command(a,c,t) {
    const id=a.id,p=pilot(id)
    if(c.kind==='travel') {
      if(!['village','raid','arena'].includes(c.zone))return 'Unknown destination.'
      if(c.zone==='arena'&&c.optIn!==true)return 'Confirm PvP before crossing.'
      if(c.zone===a.zone)return 'Already here.'
      if(c.zone!=='village'&&p.recover>t)return 'Recover in the village for a few seconds.'
      travel(a,c.zone)
      return c.zone==='arena'?'PvP enabled here only. Return to the village to leave.':c.zone==='raid'?'Fight together. Move out of red circles.':'Welcome to Lantern Quay.'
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
      if(p.ready[node.item]>t)return 'Wait a moment for more supplies.'
      p.ready[node.item]=t+node.delay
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
    if(['list','cancel','take'].includes(c.kind))return market(id,c,t)
    if(['found','joinGuild','leaveGuild','invite','pact','break'].includes(c.kind))return society(id,c)
    return 'Unknown frontier command.'
  }
  function snapshot(id,t) {
    const p=pilot(id), me=live.get(id)
    const players=[...live.values()].filter(a=>seen(id,a.id)).map(a=>{
      const q=pilot(a.id)
      return {id:a.id,name:name(a.id),zone:a.zone,x:a.x,y:a.y,walking:a.walking,hit:a.hit,slash:a.slash,
        hp:q.hp,max:maximum(q),guild:q.guild,ally:allies(q.guild,p.guild)}
    })
    const guilds=world.guilds.filter(g=>seen(id,g.leader)||g.members.includes(id)).map(g=>({
      id:g.id,name:g.name,leader:seen(id,g.leader)?g.leader:null,invited:g.invites.includes(id),
      members:g.members.filter(u=>seen(id,u)).map(u=>({id:u,name:name(u)})),allies:g.allies,
      seeking:g.requests.includes(p.guild),incoming:!!guild(p.guild)?.requests.includes(g.id),
    }))
    const orders=world.orders.filter(o=>(!o.buyer||o.buyer===id||o.owner===id)&&seen(id,o.owner)&&(!o.buyer||seen(id,o.buyer)))
      .map(o=>({...o,name:name(o.owner),recipient:o.buyer?name(o.buyer):null}))
    const areas=territories.map(point=>{
      const claim=claims.get(point.id)
      return {...point,owner:guild(world.owners[point.id])?.name,allied:holds(p,point.id),
        claim:claim&&{seconds:claim.seconds,name:guild(claim.guild)?.name}}
    })
    return {id,t,players,me:{...p,max:maximum(p),attack:attack(p,me.zone==='arena'),tonic:tonic(p),upgradeCost:forgeBill(p.power)},notice:me.notice,serial:me.serial,
      zone:me.zone,resources,projects:projects.map((o,i)=>({...o,count:world.plots[i]})),guilds,orders,
      territories:areas,owner:areas[1].owner,claim:areas[1].claim,
      raid:{number:world.raid.number,until:world.raid.until,foes:world.raid.foes.map(({damage,...o})=>o)}}
  }
  function leave(id){live.delete(id);save()}
  function handle(user,body) {
    if(halted)fail(503,'Frontier paused by host.')
    const {id}=user,t=now()
    if(body.exit===true){leave(id);return {}}
    tick(t)
    if(!live.has(id)) {
      if(!world.people[id])world.people[id]=newPilot()
      const a={id,serial:0,last:t}
      travel(a,'village')
      live.set(id,a)
      save()
    }
    const a=live.get(id),p=pilot(id)
    a.last=t
    if(body.move!=null) {
      const {x,y}=body.move
      if(!Number.isFinite(x)||!Number.isFinite(y))fail(400,'Invalid waypoint.')
      a.dest={x:Math.min(484,Math.max(16,x)),y:Math.min(262,Math.max(a.zone==='village'?100:48,y))}
    }else if(body.stop===true)a.dest=null
    a.firing=body.attack===true
    a.input=t
    const c=body.command
    if(c) {
      if(!Number.isSafeInteger(c.sequence)||c.sequence!==p.sequence+1)return snapshot(id,t)
      p.sequence=c.sequence
      report(id,command(a,c,t))
      dirty=true
      save()
    }
    return snapshot(id,t)
  }
  return {handle,leave,active}
}
